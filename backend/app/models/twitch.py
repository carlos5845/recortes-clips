import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import JSON, Boolean, DateTime, ForeignKey, Integer, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin

if TYPE_CHECKING:
    from app.models.user import User


class TwitchAccount(Base, TimestampMixin):
    """Connected Twitch OAuth account with securely encrypted tokens."""

    __tablename__ = "twitch_accounts"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid, primary_key=True, default=uuid.uuid4
    )
    user_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    twitch_user_id: Mapped[str] = mapped_column(
        String(50), unique=True, index=True, nullable=False
    )
    twitch_login: Mapped[str] = mapped_column(String(100), index=True, nullable=False)
    display_name: Mapped[str] = mapped_column(String(100), nullable=False)
    email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    profile_image_url: Mapped[str | None] = mapped_column(String(500), nullable=True)

    access_token_enc: Mapped[str] = mapped_column(String(1000), nullable=False)
    refresh_token_enc: Mapped[str] = mapped_column(String(1000), nullable=False)
    token_expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    scopes: Mapped[list[str]] = mapped_column(JSON, default=list, nullable=False)

    user: Mapped["User | None"] = relationship("User", back_populates="twitch_accounts")
    channels: Mapped[list["Channel"]] = relationship(
        "Channel", back_populates="twitch_account", cascade="all, delete-orphan"
    )


class Channel(Base, TimestampMixin):
    """Twitch channel managed by a connected account."""

    __tablename__ = "channels"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid, primary_key=True, default=uuid.uuid4
    )
    twitch_account_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("twitch_accounts.id", ondelete="CASCADE"), nullable=False
    )
    twitch_channel_id: Mapped[str] = mapped_column(
        String(50), unique=True, index=True, nullable=False
    )
    broadcaster_login: Mapped[str] = mapped_column(String(100), index=True, nullable=False)
    broadcaster_name: Mapped[str] = mapped_column(String(100), nullable=False)
    broadcaster_language: Mapped[str | None] = mapped_column(String(10), nullable=True)
    game_id: Mapped[str | None] = mapped_column(String(50), nullable=True)
    game_name: Mapped[str | None] = mapped_column(String(100), nullable=True)
    title: Mapped[str | None] = mapped_column(String(255), nullable=True)
    is_monitored: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    twitch_account: Mapped[TwitchAccount] = relationship(
        "TwitchAccount", back_populates="channels"
    )
    streams: Mapped[list["Stream"]] = relationship(
        "Stream", back_populates="channel", cascade="all, delete-orphan"
    )


class Stream(Base, TimestampMixin):
    """Live stream broadcast instance of a monitored channel."""

    __tablename__ = "streams"

    id: Mapped[uuid.UUID] = mapped_column(
        Uuid, primary_key=True, default=uuid.uuid4
    )
    channel_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("channels.id", ondelete="CASCADE"), nullable=False
    )
    twitch_stream_id: Mapped[str] = mapped_column(
        String(50), unique=True, index=True, nullable=False
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    game_id: Mapped[str | None] = mapped_column(String(50), nullable=True)
    game_name: Mapped[str | None] = mapped_column(String(100), nullable=True)
    type: Mapped[str] = mapped_column(String(50), default="live", nullable=False)
    viewer_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    ended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    is_live: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    channel: Mapped[Channel] = relationship("Channel", back_populates="streams")
