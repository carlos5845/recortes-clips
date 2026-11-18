import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import JSON, DateTime, Float, ForeignKey, Integer, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin

if TYPE_CHECKING:
    from app.models.twitch import Channel, Stream


class DetectedMoment(Base, TimestampMixin):
    """Viral moment identified by statistical spike analysis and collective reaction."""

    __tablename__ = "detected_moments"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid, primary_key=True, default=uuid.uuid4
    )
    channel_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("channels.id", ondelete="CASCADE"), nullable=False, index=True
    )
    stream_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("streams.id", ondelete="SET NULL"), nullable=True, index=True
    )

    start_time: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), index=True, nullable=False
    )
    end_time: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), index=True, nullable=False
    )
    peak_time: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    duration_seconds: Mapped[int] = mapped_column(Integer, default=30, nullable=False)

    total_messages: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    unique_users: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    peak_mps: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)

    primary_category: Mapped[str] = mapped_column(String(50), default="highlight", nullable=False)
    secondary_category: Mapped[str | None] = mapped_column(String(50), nullable=True)
    summary_label: Mapped[str | None] = mapped_column(String(255), nullable=True)
    status: Mapped[str] = mapped_column(String(50), default="detected", nullable=False)

    laugh_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    hype_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    shock_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    clip_request_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    peak_z_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    top_keywords: Mapped[list | None] = mapped_column(JSON, nullable=True)
    sample_messages: Mapped[list | None] = mapped_column(JSON, nullable=True)

    channel: Mapped["Channel"] = relationship("Channel")
    stream: Mapped["Stream | None"] = relationship("Stream")
    score: Mapped["MomentScore | None"] = relationship(
        "MomentScore",
        back_populates="moment",
        cascade="all, delete-orphan",
        uselist=False,
        lazy="selectin",
    )


class MomentScore(Base, TimestampMixin):
    """Viral Moment Score (VMS) calculation breakdown for a detected moment."""

    __tablename__ = "moment_scores"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid, primary_key=True, default=uuid.uuid4
    )
    moment_id: Mapped[uuid.UUID] = mapped_column(
        Uuid,
        ForeignKey("detected_moments.id", ondelete="CASCADE"),
        unique=True,
        index=True,
        nullable=False,
    )

    vms_score: Mapped[float] = mapped_column(Float, nullable=False, index=True)
    classification: Mapped[str] = mapped_column(String(50), nullable=False)

    # Component sub-scores (0-100)
    m_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)  # Mensajes (30%)
    u_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)  # Usuarios (20%)
    r_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)  # Reacciones (20%)
    s_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)  # Semántica (20%)
    p_score: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)  # Persistencia (10%)

    moment: Mapped[DetectedMoment] = relationship("DetectedMoment", back_populates="score")
