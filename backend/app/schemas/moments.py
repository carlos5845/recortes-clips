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
    primary_category: str
    summary_label: str | None = None
    status: str
    score: MomentScoreResponse | None = None
    created_at: datetime
