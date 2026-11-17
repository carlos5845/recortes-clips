import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict


class ChatMessageResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    channel_id: uuid.UUID
    stream_id: uuid.UUID | None = None
    twitch_message_id: str
    chatter_user_id: str
    chatter_user_login: str
    chatter_user_name: str
    message_text: str
    message_type: str
    emotes: list[dict[str, Any]] = []
    badges: list[dict[str, Any]] = []
    color: str | None = None
    is_cheer: bool = False
    bits: int = 0
    sent_at: datetime
    created_at: datetime


class ChatStatusResponse(BaseModel):
    status: str
    connected_at: str | None = None
    monitored_channels: int
    total_messages_received: int
    total_messages_persisted: int
    messages_per_second: float
    last_message_at: str | None = None


class SimulateChatRequest(BaseModel):
    count: int = 5
    scenario: str = "laugh"  # "laugh", "hype", "clip", "random"
    custom_text: str | None = None
