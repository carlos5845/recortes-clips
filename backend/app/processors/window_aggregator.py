import math
import uuid
from collections import Counter
from collections.abc import Sequence
from datetime import UTC, datetime, timedelta
from statistics import median

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.logging import get_logger
from app.detectors.config import EngineConfig
from app.models.chat import ChatMessage
from app.models.metrics import ChatMetric
from app.processors.reaction_analyzer import analyze_message_reactions

logger = get_logger(__name__)

DEFAULT_WINDOW_SECONDS = 10
ANOMALY_Z_THRESHOLD = 2.0
BASELINE_WINDOWS = 30
MIN_BASELINE_WINDOWS = 6


def _utc(dt: datetime) -> datetime:
    return dt.replace(tzinfo=UTC) if dt.tzinfo is None else dt


def align_to_window(dt: datetime, window_seconds: int) -> datetime:
    """Floor a timestamp to the start of its fixed bucket (e.g. hh:mm:00, :10, :20 ...)."""
    dt = _utc(dt)
    epoch = int(dt.timestamp())
    return datetime.fromtimestamp(epoch - (epoch % window_seconds), tz=UTC)


def robust_baseline(counts: Sequence[int]) -> tuple[float, float]:
    """Median + scaled MAD (robust to previous spikes) with a Poisson noise floor."""
    if not counts:
        return 0.0, 1.0
    center = float(median(counts))
    mad = float(median([abs(c - center) for c in counts]))
    robust_std = 1.4826 * mad
    if len(counts) >= 2:
        mean = sum(counts) / len(counts)
        classic_std = math.sqrt(sum((c - mean) ** 2 for c in counts) / (len(counts) - 1))
        # MAD can collapse to 0 for very regular chats; blend with classic std
        robust_std = max(robust_std, 0.5 * classic_std)
    noise_floor = max(1.0, math.sqrt(center + 1.0))
    return round(center, 2), round(max(robust_std, noise_floor), 2)


class WindowAggregator:
    """Aggregates chat messages into fixed time buckets, computing emotions and anomalies."""

    def __init__(
        self,
        window_size_seconds: int = DEFAULT_WINDOW_SECONDS,
        config: EngineConfig | None = None,
    ) -> None:
        self.window_size_seconds = window_size_seconds
        self.config = config or EngineConfig(min_z_score=ANOMALY_Z_THRESHOLD)

    # ------------------------------------------------------------------ #
    async def aggregate_window(
        self,
        channel_id: uuid.UUID,
        window_start: datetime,
        window_end: datetime,
        db: AsyncSession,
        stream_id: uuid.UUID | None = None,
        messages: Sequence[ChatMessage] | None = None,
        existing: ChatMetric | None = None,
        baseline_history: list[int] | None = None,
        commit: bool = True,
    ) -> ChatMetric:
        """Compute (or update) aggregated metrics for a single time bucket."""
        if messages is None:
            stmt = (
                select(ChatMessage)
                .where(
                    ChatMessage.channel_id == channel_id,
                    ChatMessage.sent_at >= window_start,
                    ChatMessage.sent_at < window_end,
                )
                .order_by(ChatMessage.sent_at.asc())
            )
            messages = (await db.execute(stmt)).scalars().all()

        message_count = len(messages)
        duration_s = max((window_end - window_start).total_seconds(), 1.0)
        mps = round(message_count / duration_s, 2)

        unique_chatters_count = len({m.chatter_user_id for m in messages})
        participation_ratio = (
            round(unique_chatters_count / message_count, 3) if message_count > 0 else 0.0
        )

        laugh = hype = shock = clips = emotes = bits = reactions = 0
        intensity_sum = 0.0
        keywords: Counter[str] = Counter()
        for m in messages:
            a = analyze_message_reactions(m.message_text, m.emotes)
            laugh += a.has_laugh
            hype += a.has_hype
            shock += a.has_shock
            clips += a.has_clip_request
            reactions += a.is_reaction
            emotes += a.emote_count
            bits += m.bits or 0
            intensity_sum += a.intensity
            keywords.update(set(a.keywords))

        reaction_ratio = round(reactions / message_count, 3) if message_count else 0.0
        avg_intensity = round(intensity_sum / message_count, 3) if message_count else 0.0

        if baseline_history is not None:
            history = baseline_history
        else:
            history = await self._baseline_counts(channel_id, window_start, db)

        baseline_center, baseline_std = robust_baseline(history)
        z_score = round((message_count - baseline_center) / baseline_std, 2)
        is_anomaly = self._is_anomaly(
            z_score=z_score,
            message_count=message_count,
            unique_chatters=unique_chatters_count,
            reaction_ratio=reaction_ratio,
            has_history=len(history) >= MIN_BASELINE_WINDOWS,
        )

        if existing is None:
            existing = (
                await db.execute(
                    select(ChatMetric).where(
                        ChatMetric.channel_id == channel_id,
                        ChatMetric.window_start == window_start,
                        ChatMetric.window_size_seconds == int(duration_s),
                    )
                )
            ).scalars().first()

        metric = existing or ChatMetric(channel_id=channel_id, window_start=window_start)

        metric.stream_id = stream_id or metric.stream_id
        metric.window_end = window_end
        metric.window_size_seconds = int(duration_s)
        metric.message_count = message_count
        metric.messages_per_second = mps
        metric.unique_chatters_count = unique_chatters_count
        metric.user_participation_ratio = participation_ratio
        metric.laugh_count = laugh
        metric.hype_count = hype
        metric.shock_count = shock
        metric.clip_request_count = clips
        metric.emote_count = emotes
        metric.cheer_bits = bits
        metric.reaction_ratio = reaction_ratio
        metric.avg_intensity = avg_intensity
        metric.top_keywords = [[k, c] for k, c in keywords.most_common(8)]
        metric.baseline_mean = baseline_center
        metric.baseline_std = baseline_std
        metric.z_score = z_score
        metric.is_anomaly = is_anomaly

        if not existing:
            db.add(metric)
        if commit:
            await db.commit()
            await db.refresh(metric)
        else:
            await db.flush()
        return metric

    def _is_anomaly(
        self,
        *,
        z_score: float,
        message_count: int,
        unique_chatters: int,
        reaction_ratio: float,
        has_history: bool,
    ) -> bool:
        cfg = self.config
        if not has_history:
            return False
        if message_count < cfg.min_messages_per_window or unique_chatters < cfg.min_unique_chatters:
            return False
        # 1) Volume spike
        if z_score >= cfg.min_z_score:
            return True
        # 2) Emotional burst: moderate volume but chat is overwhelmingly reacting
        return z_score >= cfg.min_z_score * 0.6 and reaction_ratio >= cfg.emotion_burst_ratio

    async def _baseline_counts(
        self, channel_id: uuid.UUID, before: datetime, db: AsyncSession
    ) -> list[int]:
        """Message counts of recent *non-anomalous* windows (spikes must not inflate baseline)."""
        stmt = (
            select(ChatMetric.message_count)
            .where(
                ChatMetric.channel_id == channel_id,
                ChatMetric.window_end <= before,
                ChatMetric.is_anomaly.is_(False),
            )
            .order_by(ChatMetric.window_end.desc())
            .limit(BASELINE_WINDOWS)
        )
        return [row[0] for row in (await db.execute(stmt)).all()]

    async def _calculate_baseline(
        self, channel_id: uuid.UUID, before: datetime, db: AsyncSession
    ) -> tuple[float, float]:
        return robust_baseline(await self._baseline_counts(channel_id, before, db))

    # ------------------------------------------------------------------ #
    async def compute_range(
        self,
        channel_id: uuid.UUID,
        start_time: datetime,
        end_time: datetime,
        db: AsyncSession,
        stream_id: uuid.UUID | None = None,
    ) -> list[ChatMetric]:
        """Compute all *complete*, bucket-aligned windows in [start, end).

        Optimized with bulk message & metric prefetching for high-throughput scans.
        """
        step = timedelta(seconds=self.window_size_seconds)
        end_time = _utc(end_time)
        current = align_to_window(start_time, self.window_size_seconds)

        # 1. Bulk prefetch messages
        msg_stmt = (
            select(ChatMessage)
            .where(
                ChatMessage.channel_id == channel_id,
                ChatMessage.sent_at >= current,
                ChatMessage.sent_at < end_time,
            )
            .order_by(ChatMessage.sent_at.asc())
        )
        all_msgs = (await db.execute(msg_stmt)).scalars().all()
        buckets: dict[datetime, list[ChatMessage]] = {}
        for m in all_msgs:
            key = align_to_window(m.sent_at, self.window_size_seconds)
            buckets.setdefault(key, []).append(m)

        # 2. Bulk prefetch existing metrics in this interval
        met_stmt = (
            select(ChatMetric)
            .where(
                ChatMetric.channel_id == channel_id,
                ChatMetric.window_start >= current,
                ChatMetric.window_start < end_time,
            )
        )
        existing_metrics = {
            m.window_start: m for m in (await db.execute(met_stmt)).scalars().all()
        }

        # 3. Initial baseline history before 'current'
        baseline_history = await self._baseline_counts(channel_id, current, db)

        metrics: list[ChatMetric] = []
        while current + step <= end_time:
            msgs_in_window = buckets.get(current, [])
            ex = existing_metrics.get(current)

            # Skip empty inactive windows if neither messages nor existing metrics exist
            if not msgs_in_window and not ex:
                baseline_history.append(0)
                if len(baseline_history) > BASELINE_WINDOWS:
                    baseline_history.pop(0)
                current += step
                continue

            metric = await self.aggregate_window(
                channel_id=channel_id,
                window_start=current,
                window_end=current + step,
                db=db,
                stream_id=stream_id,
                messages=msgs_in_window,
                existing=ex,
                baseline_history=baseline_history,
                commit=False,
            )
            metrics.append(metric)

            if not metric.is_anomaly:
                baseline_history.append(metric.message_count)
                if len(baseline_history) > BASELINE_WINDOWS:
                    baseline_history.pop(0)

            current += step

        await db.commit()
        return metrics

    async def get_channel_metrics(
        self,
        channel_id: uuid.UUID,
        db: AsyncSession,
        limit: int = 50,
        only_anomalies: bool = False,
    ) -> list[ChatMetric]:
        """Fetch historical aggregated metrics for timeline visualization and analysis."""
        stmt = select(ChatMetric).where(ChatMetric.channel_id == channel_id)
        if only_anomalies:
            stmt = stmt.where(ChatMetric.is_anomaly.is_(True))
        stmt = stmt.order_by(ChatMetric.window_start.desc()).limit(limit)

        res = await db.execute(stmt)
        return list(reversed(res.scalars().all()))
