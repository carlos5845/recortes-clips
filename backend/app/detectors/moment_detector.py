import uuid
from collections import Counter
from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.logging import get_logger
from app.detectors.config import EngineConfig
from app.models.chat import ChatMessage
from app.models.metrics import ChatMetric
from app.models.moments import DetectedMoment, MomentScore
from app.processors.reaction_analyzer import analyze_message_reactions
from app.scoring.vms import calculate_vms

logger = get_logger(__name__)

# Maximum gap between windows to consider them part of the same moment
MERGE_GAP_SECONDS = 30
# Clip time buffers around peak for optimal video context
CLIP_LEAD_SECONDS = 15
CLIP_TAIL_SECONDS = 25
# Default lookback for detection scans
DEFAULT_LOOKBACK_MINUTES = 60
# Share of reactions under which a spike is just "activity" with no clear emotion
MIN_EMOTION_SHARE = 0.12

CATEGORY_META = {
    "laugh": ("😂", "Momento gracioso"),
    "hype": ("🔥", "Momento épico / hype"),
    "shock": ("😱", "Sorpresa / caos"),
    "clip_request": ("🎬", "El chat pide clip"),
    "highlight": ("⚡", "Pico de actividad"),
}


def ensure_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=UTC)
    return dt


def classify_emotions(
    laugh: int, hype: int, shock: int, clips: int, total: int
) -> tuple[str, str | None]:
    """Return (primary, secondary) category based on reaction shares."""
    # clip requests are rarer but a much stronger signal -> weighted x3
    scores = {"laugh": laugh, "hype": hype, "shock": shock, "clip_request": clips * 3}
    ranked = sorted(scores.items(), key=lambda kv: kv[1], reverse=True)
    top_cat, top_val = ranked[0]
    if top_val <= 0 or (top_val / max(total, 1)) < MIN_EMOTION_SHARE:
        return "highlight", None
    second_cat, second_val = ranked[1]
    secondary = second_cat if second_val > 0 and second_val >= 0.6 * top_val else None
    return top_cat, secondary


def build_label(primary: str, secondary: str | None, keywords: list[str], total: int) -> str:
    icon, name = CATEGORY_META.get(primary, CATEGORY_META["highlight"])
    label = f"{icon} {name}"
    if secondary:
        label += f" + {CATEGORY_META[secondary][1].split(' /')[0].lower()}"
    if keywords:
        label += " · " + ", ".join(f"\u201c{k}\u201d" for k in keywords[:3])
    else:
        label += f" · {total} mensajes"
    return label[:255]


class MomentDetector:
    """Detects, merges consecutive spikes, and scores viral moments using VMS."""

    def __init__(
        self,
        min_z_threshold: float = 1.8,
        config: EngineConfig | None = None,
        lookback_minutes: int = DEFAULT_LOOKBACK_MINUTES,
    ) -> None:
        self.config = config
        self.min_z_threshold = config.min_z_score if config else min_z_threshold
        self.lead_seconds = config.lead_seconds if config else CLIP_LEAD_SECONDS
        self.tail_seconds = config.tail_seconds if config else CLIP_TAIL_SECONDS
        self.lookback_minutes = lookback_minutes

    # ------------------------------------------------------------------ #
    def _split_clusters(self, candidates: list[ChatMetric]) -> list[list[ChatMetric]]:
        candidates = sorted(candidates, key=lambda m: ensure_utc(m.window_start))
        clusters: list[list[ChatMetric]] = []
        current: list[ChatMetric] = []
        for win in candidates:
            if current:
                gap = (ensure_utc(win.window_start) - ensure_utc(current[-1].window_end)).total_seconds()
                if gap > MERGE_GAP_SECONDS:
                    clusters.append(current)
                    current = []
            current.append(win)
        if current:
            clusters.append(current)
        return clusters

    def _summarize(self, cluster: list[ChatMetric]) -> dict:
        first_win, last_win = cluster[0], cluster[-1]
        peak_win = max(cluster, key=lambda w: (w.z_score, w.message_count))
        peak_time = ensure_utc(peak_win.window_start) + timedelta(
            seconds=peak_win.window_size_seconds / 2
        )
        start_time = ensure_utc(first_win.window_start) - timedelta(seconds=self.lead_seconds)
        end_time = ensure_utc(last_win.window_end) + timedelta(seconds=self.tail_seconds)

        total_messages = sum(w.message_count for w in cluster)
        keywords: Counter[str] = Counter()
        for w in cluster:
            for item in w.top_keywords or []:
                try:
                    keywords[str(item[0])] += int(item[1])
                except (IndexError, TypeError, ValueError):
                    continue
        intensity = (
            sum((w.avg_intensity or 0.0) * w.message_count for w in cluster) / total_messages
            if total_messages
            else 0.0
        )
        baselines = [w.baseline_mean for w in cluster if w.baseline_mean]
        return {
            "start_time": start_time,
            "end_time": end_time,
            "peak_time": peak_time,
            "peak_window": peak_win,
            "peak_z_score": peak_win.z_score,
            "peak_mps": max(w.messages_per_second for w in cluster),
            "total_messages": total_messages,
            "unique_users": max(w.unique_chatters_count for w in cluster),
            "participation_ratio": sum(w.user_participation_ratio for w in cluster) / len(cluster),
            "laugh_count": sum(w.laugh_count for w in cluster),
            "hype_count": sum(w.hype_count for w in cluster),
            "shock_count": sum((w.shock_count or 0) for w in cluster),
            "clip_request_count": sum(w.clip_request_count for w in cluster),
            "cheer_bits": sum(w.cheer_bits or 0 for w in cluster),
            "duration_seconds": int((end_time - start_time).total_seconds()),
            "avg_intensity": intensity,
            "baseline_mean": (sum(baselines) / len(baselines)) if baselines else None,
            "window_count": len(cluster),
            "anomalous_windows": sum(1 for w in cluster if w.is_anomaly) or len(cluster),
            "top_keywords": [k for k, _ in keywords.most_common(6)],
            "cluster_windows": cluster,
        }

    def cluster_anomalies(self, metrics: list[ChatMetric]) -> list[dict]:
        """Cluster adjacent anomaly windows into aggregated candidate moments."""
        candidates = [m for m in metrics if m.is_anomaly or m.z_score >= self.min_z_threshold]
        if not candidates:
            return []
        return [self._summarize(c) for c in self._split_clusters(candidates)]

    # ------------------------------------------------------------------ #
    async def detect_moments(
        self,
        channel_id: uuid.UUID,
        db: AsyncSession,
        limit_windows: int = 500,
    ) -> list[DetectedMoment]:
        """Scan recent metric windows, cluster spikes, compute VMS, and persist moments."""
        since = datetime.now(UTC) - timedelta(minutes=self.lookback_minutes)
        stmt = (
            select(ChatMetric)
            .where(
                ChatMetric.channel_id == channel_id,
                ChatMetric.window_start >= since,
                (ChatMetric.is_anomaly.is_(True)) | (ChatMetric.z_score >= self.min_z_threshold),
            )
            .order_by(ChatMetric.window_start.desc())
            .limit(limit_windows)
        )
        candidates = list((await db.execute(stmt)).scalars().all())
        if not candidates:
            return []

        detected: list[DetectedMoment] = []
        for cluster in self._split_clusters(candidates):
            moment = await self._process_cluster(channel_id, cluster, db)
            if moment:
                detected.append(moment)
        return detected

    async def _sample_messages(
        self, channel_id: uuid.UUID, peak_time: datetime, db: AsyncSession, limit: int = 6
    ) -> list[dict]:
        """Representative reaction messages around the peak (distinct users)."""
        stmt = (
            select(ChatMessage)
            .where(
                ChatMessage.channel_id == channel_id,
                ChatMessage.sent_at >= peak_time - timedelta(seconds=12),
                ChatMessage.sent_at <= peak_time + timedelta(seconds=12),
            )
            .order_by(ChatMessage.sent_at.asc())
            .limit(400)
        )
        msgs = (await db.execute(stmt)).scalars().all()
        picked: list[dict] = []
        seen_users: set[str] = set()
        seen_texts: set[str] = set()
        for m in msgs:
            a = analyze_message_reactions(m.message_text, m.emotes)
            key = m.message_text.strip().lower()
            if not a.is_reaction or m.chatter_user_id in seen_users or key in seen_texts:
                continue
            seen_users.add(m.chatter_user_id)
            seen_texts.add(key)
            picked.append(
                {
                    "user": m.chatter_user_name,
                    "text": m.message_text[:140],
                    "color": m.color,
                    "sent_at": ensure_utc(m.sent_at).isoformat(),
                }
            )
            if len(picked) >= limit:
                break
        return picked

    async def _process_cluster(
        self,
        channel_id: uuid.UUID,
        cluster: list[ChatMetric],
        db: AsyncSession,
    ) -> DetectedMoment | None:
        s = self._summarize(cluster)

        if self.config and s["unique_users"] < self.config.min_unique_chatters:
            return None

        primary, secondary = classify_emotions(
            s["laugh_count"], s["hype_count"], s["shock_count"], s["clip_request_count"],
            s["total_messages"],
        )
        label = build_label(primary, secondary, s["top_keywords"], s["total_messages"])

        breakdown = calculate_vms(
            peak_z_score=s["peak_z_score"],
            total_messages=s["total_messages"],
            unique_users=s["unique_users"],
            participation_ratio=s["participation_ratio"],
            laugh_count=s["laugh_count"],
            hype_count=s["hype_count"],
            clip_requests=s["clip_request_count"],
            cheer_bits=s["cheer_bits"],
            duration_seconds=s["duration_seconds"],
            shock_count=s["shock_count"],
            baseline_mean=s["baseline_mean"],
            window_count=s["window_count"],
            avg_intensity=s["avg_intensity"],
            anomalous_windows=s["anomalous_windows"],
        )
        status = (
            "candidate"
            if self.config and breakdown.vms_score >= self.config.min_vms_score
            else "detected"
        )

        # Overlapping moment already stored -> grow/refresh it instead of duplicating
        overlap_stmt = (
            select(DetectedMoment)
            .where(
                DetectedMoment.channel_id == channel_id,
                DetectedMoment.start_time <= s["end_time"],
                DetectedMoment.end_time >= s["start_time"],
            )
            .order_by(DetectedMoment.start_time.desc())
        )
        existing = (await db.execute(overlap_stmt)).scalars().first()
        if existing:
            if s["total_messages"] <= existing.total_messages or existing.status == "clipped":
                return None
            moment = existing
        else:
            moment = DetectedMoment(channel_id=channel_id)
            db.add(moment)

        moment.stream_id = s["peak_window"].stream_id or moment.stream_id
        moment.start_time = min(s["start_time"], ensure_utc(moment.start_time)) if existing else s["start_time"]
        moment.end_time = max(s["end_time"], ensure_utc(moment.end_time)) if existing else s["end_time"]
        moment.peak_time = s["peak_time"]
        moment.duration_seconds = int((moment.end_time - moment.start_time).total_seconds())
        moment.total_messages = s["total_messages"]
        moment.unique_users = s["unique_users"]
        moment.peak_mps = s["peak_mps"]
        moment.peak_z_score = s["peak_z_score"]
        moment.primary_category = primary
        moment.secondary_category = secondary
        moment.summary_label = label
        moment.laugh_count = s["laugh_count"]
        moment.hype_count = s["hype_count"]
        moment.shock_count = s["shock_count"]
        moment.clip_request_count = s["clip_request_count"]
        moment.top_keywords = s["top_keywords"]
        moment.sample_messages = await self._sample_messages(channel_id, s["peak_time"], db)
        if not existing or existing.status in ("detected", "candidate"):
            moment.status = status

        score_fields = {
            "vms_score": breakdown.vms_score,
            "classification": breakdown.classification,
            "m_score": breakdown.m_score,
            "u_score": breakdown.u_score,
            "r_score": breakdown.r_score,
            "s_score": breakdown.s_score,
            "p_score": breakdown.p_score,
        }
        if existing and existing.score:
            for k, v in score_fields.items():
                setattr(existing.score, k, v)
        else:
            moment.score = MomentScore(**score_fields)

        await db.commit()
        await db.refresh(moment)
        return moment
