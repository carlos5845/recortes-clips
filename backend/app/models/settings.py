from __future__ import annotations

import uuid

from sqlalchemy import Boolean, Float, Integer, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin


class SystemSetting(Base, TimestampMixin):
    __tablename__ = "system_settings"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    min_z_score: Mapped[float] = mapped_column(Float, default=2.5, nullable=False)
    default_clip_duration: Mapped[int] = mapped_column(Integer, default=60, nullable=False)
    min_vms_score: Mapped[float] = mapped_column(Float, default=70.0, nullable=False)
    lead_seconds: Mapped[int] = mapped_column(Integer, default=25, nullable=False)
    tail_seconds: Mapped[int] = mapped_column(Integer, default=35, nullable=False)
    auto_generate_clips: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    cooldown_seconds: Mapped[int] = mapped_column(Integer, default=30, nullable=False)
    min_unique_chatters: Mapped[int] = mapped_column(Integer, default=3, nullable=False)
    min_messages_per_window: Mapped[int] = mapped_column(Integer, default=5, nullable=False)
    emotion_burst_ratio: Mapped[float] = mapped_column(Float, default=0.45, nullable=False)
