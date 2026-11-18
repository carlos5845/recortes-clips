import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict


class MomentScoreResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    vms_score: float
    classification: str
    m_score: float
    u_score: float
    r_score: float
    s_score: float
    p_score: float


class DetectedMomentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    channel_id: uuid.UUID
    stream_id: uuid.UUID | None = None
    start_time: datetime
    end_time: datetime
    peak_time: datetime
    duration_seconds: int
    total_messages: int
    unique_users: int
    peak_mps: float
    peak_z_score: float = 0.0
    primary_category: str
    secondary_category: str | None = None
    summary_label: str | None = None
    status: str
    laugh_count: int = 0
    hype_count: int = 0
    shock_count: int = 0
    clip_request_count: int = 0
    top_keywords: list[str] | None = None
    sample_messages: list[dict] | None = None
    score: MomentScoreResponse | None = None
    created_at: datetime
    has_clip: bool = False
    clip_id: uuid.UUID | None = None
    clip_url: str | None = None
