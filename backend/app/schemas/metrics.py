import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class ChatMetricResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    channel_id: uuid.UUID
    stream_id: uuid.UUID | None = None
    window_start: datetime
    window_end: datetime
    window_size_seconds: int
    message_count: int
    messages_per_second: float
    unique_chatters_count: int
    user_participation_ratio: float
    laugh_count: int
    hype_count: int
    clip_request_count: int
    emote_count: int
    cheer_bits: int
    shock_count: int = 0
    avg_intensity: float = 0.0
    reaction_ratio: float = 0.0
    top_keywords: list | None = None
    baseline_mean: float
    baseline_std: float
    z_score: float
    is_anomaly: bool
    created_at: datetime


class ComputeMetricsRequest(BaseModel):
    minutes_back: int = 5
    window_size_seconds: int = 10
