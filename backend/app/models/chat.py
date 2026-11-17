import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import JSON, Boolean, DateTime, ForeignKey, Integer, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin

if TYPE_CHECKING:
    from app.models.twitch import Channel, Stream


class ChatMessage(Base, TimestampMixin):
    """Stores incoming chat messages captured in real time via Twitch EventSub."""

    __tablename__ = "chat_messages"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid, primary_key=True, default=uuid.uuid4
    )
    channel_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("channels.id", ondelete="CASCADE"), nullable=False, index=True
    )
    stream_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("streams.id", ondelete="SET NULL"), nullable=True, index=True
    )

    twitch_message_id: Mapped[str] = mapped_column(
        String(100), unique=True, index=True, nullable=False
    )
    chatter_user_id: Mapped[str] = mapped_column(String(50), index=True, nullable=False)
    chatter_user_login: Mapped[str] = mapped_column(String(100), index=True, nullable=False)
    chatter_user_name: Mapped[str] = mapped_column(String(100), nullable=False)

    message_text: Mapped[str] = mapped_column(String(1500), nullable=False)
    message_type: Mapped[str] = mapped_column(String(50), default="text", nullable=False)

    emotes: Mapped[list[dict]] = mapped_column(JSON, default=list, nullable=False)
    badges: Mapped[list[dict]] = mapped_column(JSON, default=list, nullable=False)
    color: Mapped[str | None] = mapped_column(String(20), nullable=True)

    is_cheer: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    bits: Mapped[int] = mapped_column(Integer, default=0, nullable=False)

    sent_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True, nullable=False)

    channel: Mapped["Channel"] = relationship("Channel")
    stream: Mapped["Stream | None"] = relationship("Stream")


class ChatEvent(Base, TimestampMixin):
    """Special chat events (subscriptions, raids, bits) from EventSub."""

    __tablename__ = "chat_events"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid, primary_key=True, default=uuid.uuid4
    )
    channel_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("channels.id", ondelete="CASCADE"), nullable=False, index=True
    )
    stream_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("streams.id", ondelete="SET NULL"), nullable=True, index=True
    )

    event_type: Mapped[str] = mapped_column(String(50), index=True, nullable=False)
    event_data: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    occurred_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), index=True, nullable=False
    )

    channel: Mapped["Channel"] = relationship("Channel")
    stream: Mapped["Stream | None"] = relationship("Stream")
