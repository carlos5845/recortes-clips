from __future__ import annotations

import uuid

from sqlalchemy import Float, ForeignKey, Integer, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class Clip(Base, TimestampMixin):
    __tablename__ = "clips"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    channel_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("channels.id", ondelete="CASCADE"), nullable=False, index=True
    )
    stream_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("streams.id", ondelete="SET NULL"), nullable=True, index=True
    )
    moment_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("detected_moments.id", ondelete="SET NULL"), nullable=True, index=True
    )

    twitch_clip_id: Mapped[str | None] = mapped_column(String(100), nullable=True, index=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    vod_id: Mapped[str | None] = mapped_column(String(100), nullable=True)

    vod_offset_seconds: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    start_offset_seconds: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    duration_seconds: Mapped[int] = mapped_column(Integer, nullable=False, default=30)

    url: Mapped[str] = mapped_column(String(500), nullable=False)
    embed_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    thumbnail_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    download_url: Mapped[str | None] = mapped_column(String(500), nullable=True)

    status: Mapped[str] = mapped_column(String(50), nullable=False, default="completed", index=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    clip_type: Mapped[str] = mapped_column(String(50), nullable=False, default="twitch_api")
    vms_score: Mapped[float | None] = mapped_column(Float, nullable=True)

    # Relationships
    channel = relationship("Channel", backref="clips")
    stream = relationship("Stream", backref="clips")
    moment = relationship("DetectedMoment", backref="clips")
