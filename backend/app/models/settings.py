from __future__ import annotations

import uuid

from sqlalchemy import Boolean, Float, Integer, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin


class SystemSetting(Base, TimestampMixin):
    __tablename__ = "system_settings"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    min_z_score: Mapped[float] = mapped_column(Float, default=2.5, nullable=False)
    default_clip_duration: Mapped[int] = mapped_column(Integer, default=30, nullable=False)
    min_vms_score: Mapped[float] = mapped_column(Float, default=70.0, nullable=False)
    lead_seconds: Mapped[int] = mapped_column(Integer, default=15, nullable=False)
    tail_seconds: Mapped[int] = mapped_column(Integer, default=20, nullable=False)
    auto_generate_clips: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    cooldown_seconds: Mapped[int] = mapped_column(Integer, default=30, nullable=False)
