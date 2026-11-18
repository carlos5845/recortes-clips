import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import JSON, Boolean, DateTime, Float, ForeignKey, Integer, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin

if TYPE_CHECKING:
    from app.models.twitch import Channel, Stream


class ChatMetric(Base, TimestampMixin):
    """Aggregated statistical chat metrics per time window (default 10s)."""

    __tablename__ = "chat_metrics"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid, primary_key=True, default=uuid.uuid4
    )
    channel_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("channels.id", ondelete="CASCADE"), nullable=False, index=True
    )
    stream_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("streams.id", ondelete="SET NULL"), nullable=True, index=True
    )

    window_start: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), index=True, nullable=False
    )
    window_end: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), index=True, nullable=False
    )
    window_size_seconds: Mapped[int] = mapped_column(Integer, default=10, nullable=False)

    message_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    messages_per_second: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    unique_chatters_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    user_participation_ratio: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)

    laugh_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    hype_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    clip_request_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    emote_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    cheer_bits: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    shock_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    avg_intensity: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    reaction_ratio: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    top_keywords: Mapped[list | None] = mapped_column(JSON, nullable=True)

    baseline_mean: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    baseline_std: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    z_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    is_anomaly: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)

    channel: Mapped["Channel"] = relationship("Channel")
    stream: Mapped["Stream | None"] = relationship("Stream")
