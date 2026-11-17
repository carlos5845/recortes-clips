import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class TwitchAuthUrlResponse(BaseModel):
    auth_url: str
    state: str


class TwitchAccountResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    twitch_user_id: str
    twitch_login: str
    display_name: str
    email: str | None = None
    profile_image_url: str | None = None
    scopes: list[str] = []
    created_at: datetime


class ChannelResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    twitch_channel_id: str
    broadcaster_login: str
    broadcaster_name: str
    broadcaster_language: str | None = None
    game_id: str | None = None
    game_name: str | None = None
    title: str | None = None
    is_monitored: bool
    created_at: datetime


class ChannelUpdateMonitor(BaseModel):
    is_monitored: bool


class AddChannelRequest(BaseModel):
    broadcaster_login: str


class StreamResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    channel_id: uuid.UUID
    twitch_stream_id: str
    title: str
    game_name: str | None = None
    type: str = "live"
    viewer_count: int = 0
    started_at: datetime
    ended_at: datetime | None = None
    is_live: bool
