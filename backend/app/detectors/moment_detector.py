import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.logging import get_logger
from app.models.metrics import ChatMetric
from app.models.moments import DetectedMoment, MomentScore
from app.scoring.vms import calculate_vms

logger = get_logger(__name__)

# Maximum gap between windows to consider them part of the same moment
MERGE_GAP_SECONDS = 30
# Clip time buffers around peak for optimal video context
CLIP_LEAD_SECONDS = 15
CLIP_TAIL_SECONDS = 25


def ensure_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=UTC)
    return dt


class MomentDetector:
    """Detects, merges consecutive spikes, and scores viral moments using VMS."""

    def __init__(self, min_z_threshold: float = 1.8) -> None:
        self.min_z_threshold = min_z_threshold

    def cluster_anomalies(self, metrics: list[ChatMetric]) -> list[dict]:
        """Cluster adjacent anomaly windows into aggregated candidate moments."""
        candidates = [
            m for m in metrics if m.is_anomaly or m.z_score >= self.min_z_threshold
        ]
        if not candidates:
            return []

        # Sort by window_start
        candidates.sort(key=lambda m: ensure_utc(m.window_start))

        clusters: list[list[ChatMetric]] = []
        current_cluster: list[ChatMetric] = [candidates[0]]

        for win in candidates[1:]:
            prev_win = current_cluster[-1]
            gap = (ensure_utc(win.window_start) - ensure_utc(prev_win.window_end)).total_seconds()
            if gap <= MERGE_GAP_SECONDS:
                current_cluster.append(win)
            else:
                clusters.append(current_cluster)
                current_cluster = [win]

        if current_cluster:
            clusters.append(current_cluster)

        summaries: list[dict] = []
        for cluster in clusters:
            first_win = cluster[0]
            last_win = cluster[-1]
            peak_win = max(cluster, key=lambda w: w.message_count)
            peak_time = ensure_utc(peak_win.window_start) + timedelta(
                seconds=peak_win.window_size_seconds / 2
            )
            start_time = ensure_utc(first_win.window_start) - timedelta(seconds=CLIP_LEAD_SECONDS)
            end_time = ensure_utc(last_win.window_end) + timedelta(seconds=CLIP_TAIL_SECONDS)
            duration_seconds = int((end_time - start_time).total_seconds())

            total_messages = sum(w.message_count for w in cluster)
            total_laughs = sum(w.laugh_count for w in cluster)
            total_hypes = sum(w.hype_count for w in cluster)
            total_clips = sum(w.clip_request_count for w in cluster)
            total_bits = sum(w.cheer_bits or 0 for w in cluster)
            max_users = max(w.unique_chatters_count for w in cluster)
            avg_participation = sum(w.user_participation_ratio for w in cluster) / len(cluster)
            peak_mps = max(w.messages_per_second for w in cluster)

            summaries.append(
                {
                    "start_time": start_time,
                    "end_time": end_time,
                    "peak_time": peak_time,
                    "peak_z_score": peak_win.z_score,
                    "peak_mps": peak_mps,
                    "total_messages": total_messages,
                    "unique_users": max_users,
                    "participation_ratio": avg_participation,
                    "laugh_count": total_laughs,
                    "hype_count": total_hypes,
                    "clip_request_count": total_clips,
                    "cheer_bits": total_bits,
                    "duration_seconds": duration_seconds,
                    "cluster_windows": cluster,
                }
            )
        return summaries

    async def detect_moments(
        self,
        channel_id: uuid.UUID,
        db: AsyncSession,
        limit_windows: int = 100,
    ) -> list[DetectedMoment]:
        """Scan recent metric windows, cluster spikes, compute VMS, and persist moments."""
        # Query candidate anomaly windows
        stmt = (
            select(ChatMetric)
            .where(
                ChatMetric.channel_id == channel_id,
                (ChatMetric.is_anomaly.is_(True)) | (ChatMetric.z_score >= self.min_z_threshold),
            )
            .order_by(ChatMetric.window_start.asc())
            .limit(limit_windows)
        )
        res = await db.execute(stmt)
        candidates = res.scalars().all()

        if not candidates:
            return []

        # Cluster consecutive candidate windows
        clusters: list[list[ChatMetric]] = []
        current_cluster: list[ChatMetric] = [candidates[0]]

        for win in candidates[1:]:
            prev_win = current_cluster[-1]
            gap = (ensure_utc(win.window_start) - ensure_utc(prev_win.window_end)).total_seconds()
            if gap <= MERGE_GAP_SECONDS:
                current_cluster.append(win)
            else:
                clusters.append(current_cluster)
                current_cluster = [win]

        if current_cluster:
            clusters.append(current_cluster)

        detected_moments: list[DetectedMoment] = []

        for cluster in clusters:
            moment = await self._process_cluster(channel_id, cluster, db)
            if moment:
                detected_moments.append(moment)

        return detected_moments

    async def _process_cluster(
        self,
        channel_id: uuid.UUID,
        cluster: list[ChatMetric],
        db: AsyncSession,
    ) -> DetectedMoment | None:
        first_win = cluster[0]
        last_win = cluster[-1]

        # Find peak window in cluster
        peak_win = max(cluster, key=lambda w: w.message_count)
        peak_time = ensure_utc(peak_win.window_start) + timedelta(
            seconds=peak_win.window_size_seconds / 2
        )

        # Context boundaries for clip generation
        start_time = ensure_utc(first_win.window_start) - timedelta(seconds=CLIP_LEAD_SECONDS)
        end_time = ensure_utc(last_win.window_end) + timedelta(seconds=CLIP_TAIL_SECONDS)
        duration_seconds = int((end_time - start_time).total_seconds())

        # Check for duplicate moment overlapping same peak_time
        dup_stmt = select(DetectedMoment).where(
            DetectedMoment.channel_id == channel_id,
            DetectedMoment.start_time <= peak_time,
            DetectedMoment.end_time >= peak_time,
        )
        dup_res = await db.execute(dup_stmt)
        existing = dup_res.scalar_one_or_none()
        if existing:
            return None

        # Aggregate cluster totals
        total_messages = sum(w.message_count for w in cluster)
        total_laughs = sum(w.laugh_count for w in cluster)
        total_hypes = sum(w.hype_count for w in cluster)
        total_clips = sum(w.clip_request_count for w in cluster)
        total_bits = sum(w.cheer_bits or 0 for w in cluster)
        max_users = max(w.unique_chatters_count for w in cluster)
        avg_participation = sum(w.user_participation_ratio for w in cluster) / len(cluster)
        peak_mps = max(w.messages_per_second for w in cluster)

        # Categorize
        if total_laughs > total_hypes and total_laughs >= total_clips:
            primary_cat = "laugh"
            label = f"😂 Momento Divertido ({total_laughs} risas)"
        elif total_hypes >= total_laughs and total_hypes >= total_clips:
            primary_cat = "hype"
            label = f"🔥 Momento Épico / Hype ({total_hypes} reacciones)"
        elif total_clips > 0:
            primary_cat = "clip_request"
            label = f"🎬 Petición de Clip Popular ({total_clips} solicitudes)"
        else:
            primary_cat = "highlight"
            label = f"⭐ Pico de Actividad ({total_messages} msgs)"

        # Calculate VMS
        breakdown = calculate_vms(
            peak_z_score=peak_win.z_score,
            total_messages=total_messages,
            unique_users=max_users,
            participation_ratio=avg_participation,
            laugh_count=total_laughs,
            hype_count=total_hypes,
            clip_requests=total_clips,
            cheer_bits=total_bits,
            duration_seconds=duration_seconds,
        )

        moment = DetectedMoment(
            channel_id=channel_id,
            stream_id=peak_win.stream_id,
            start_time=start_time,
            end_time=end_time,
            peak_time=peak_time,
            duration_seconds=duration_seconds,
            total_messages=total_messages,
            unique_users=max_users,
            peak_mps=peak_mps,
            primary_category=primary_cat,
            summary_label=label,
            status="detected",
        )
        score = MomentScore(
            vms_score=breakdown.vms_score,
            classification=breakdown.classification,
            m_score=breakdown.m_score,
            u_score=breakdown.u_score,
            r_score=breakdown.r_score,
            s_score=breakdown.s_score,
            p_score=breakdown.p_score,
        )
        moment.score = score
        db.add(moment)
        await db.commit()
        await db.refresh(moment)
        return moment
