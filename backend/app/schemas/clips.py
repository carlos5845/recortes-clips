import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class ClipResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    channel_id: uuid.UUID
    stream_id: uuid.UUID | None = None
    moment_id: uuid.UUID | None = None
    twitch_clip_id: str | None = None
    title: str
    vod_id: str | None = None
    vod_offset_seconds: int
    start_offset_seconds: int
    duration_seconds: int
    url: str
    embed_url: str | None = None
    thumbnail_url: str | None = None
    download_url: str | None = None
    status: str
    error_message: str | None = None
    clip_type: str
    vms_score: float | None = None
    created_at: datetime
    updated_at: datetime


class CreateClipRequest(BaseModel):
    custom_title: str | None = None
    lead_seconds: int = 25
    tail_seconds: int = 35
    duration_seconds: int | None = None
    force: bool = False


class BatchClipRequest(BaseModel):
    min_vms_score: float = 70.0
    limit: int = 10
