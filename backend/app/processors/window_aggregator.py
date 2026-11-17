import math
import uuid
from datetime import datetime, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.logging import get_logger
from app.models.chat import ChatMessage
from app.models.metrics import ChatMetric
from app.processors.reaction_analyzer import analyze_message_reactions

logger = get_logger(__name__)

DEFAULT_WINDOW_SECONDS = 10
ANOMALY_Z_THRESHOLD = 2.0


class WindowAggregator:
    """Aggregates chat messages into discrete time buckets, computing sentiment and anomalies."""

    def __init__(self, window_size_seconds: int = DEFAULT_WINDOW_SECONDS) -> None:
        self.window_size_seconds = window_size_seconds

    async def aggregate_window(
        self,
        channel_id: uuid.UUID,
        window_start: datetime,
        window_end: datetime,
        db: AsyncSession,
        stream_id: uuid.UUID | None = None,
    ) -> ChatMetric:
        """Compute aggregated metrics for a single time bucket."""
        stmt = (
            select(ChatMessage)
            .where(
                ChatMessage.channel_id == channel_id,
                ChatMessage.sent_at >= window_start,
                ChatMessage.sent_at < window_end,
            )
            .order_by(ChatMessage.sent_at.asc())
        )
        res = await db.execute(stmt)
        messages = res.scalars().all()

        message_count = len(messages)
        duration_s = max((window_end - window_start).total_seconds(), 1.0)
        mps = round(message_count / duration_s, 2)

        unique_chatters = {m.chatter_user_id for m in messages}
        unique_chatters_count = len(unique_chatters)
        participation_ratio = (
            round(unique_chatters_count / message_count, 3) if message_count > 0 else 0.0
        )

        laugh_count = 0
        hype_count = 0
        clip_count = 0
        total_emotes = 0
        total_bits = 0

        for m in messages:
            analysis = analyze_message_reactions(m.message_text, m.emotes)
            if analysis.has_laugh:
                laugh_count += 1
            if analysis.has_hype:
                hype_count += 1
            if analysis.has_clip_request:
                clip_count += 1
            total_emotes += analysis.emote_count
            total_bits += m.bits

        # Calculate rolling baseline (past 20 metrics for this channel)
        baseline_mean, baseline_std = await self._calculate_baseline(channel_id, window_start, db)
        denominator = max(baseline_std, 1.0)
        z_score = round((message_count - baseline_mean) / denominator, 2)
        is_anomaly = bool(z_score >= ANOMALY_Z_THRESHOLD and message_count >= 5)

        metric = ChatMetric(
            channel_id=channel_id,
            stream_id=stream_id,
            window_start=window_start,
            window_end=window_end,
            window_size_seconds=int(duration_s),
            message_count=message_count,
            messages_per_second=mps,
            unique_chatters_count=unique_chatters_count,
            user_participation_ratio=participation_ratio,
            laugh_count=laugh_count,
            hype_count=hype_count,
            clip_request_count=clip_count,
            emote_count=total_emotes,
            cheer_bits=total_bits,
            baseline_mean=baseline_mean,
            baseline_std=baseline_std,
            z_score=z_score,
            is_anomaly=is_anomaly,
        )

        db.add(metric)
        await db.commit()
        await db.refresh(metric)
        return metric

    async def _calculate_baseline(
        self, channel_id: uuid.UUID, before: datetime, db: AsyncSession
    ) -> tuple[float, float]:
        """Compute rolling mean and standard deviation from recent historical windows."""
        stmt = (
            select(ChatMetric.message_count)
            .where(
                ChatMetric.channel_id == channel_id,
                ChatMetric.window_end <= before,
            )
            .order_by(ChatMetric.window_end.desc())
            .limit(20)
        )
        res = await db.execute(stmt)
        counts = [row[0] for row in res.all()]

        if not counts:
            return 0.0, 0.0

        n = len(counts)
        mean = sum(counts) / n
        if n < 2:
            return round(mean, 2), 0.0

        variance = sum((x - mean) ** 2 for x in counts) / (n - 1)
        std = math.sqrt(variance)
        return round(mean, 2), round(std, 2)

    async def compute_range(
        self,
        channel_id: uuid.UUID,
        start_time: datetime,
        end_time: datetime,
        db: AsyncSession,
        stream_id: uuid.UUID | None = None,
    ) -> list[ChatMetric]:
        """Partition a continuous time range into discrete buckets and compute metrics for each."""
        step = timedelta(seconds=self.window_size_seconds)
        current = start_time
        metrics: list[ChatMetric] = []

        while current < end_time:
            next_window = min(current + step, end_time)
            metric = await self.aggregate_window(
                channel_id=channel_id,
                window_start=current,
                window_end=next_window,
                db=db,
                stream_id=stream_id,
            )
            metrics.append(metric)
            current = next_window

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
