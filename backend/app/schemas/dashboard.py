from pydantic import BaseModel, ConfigDict


class DashboardSummaryResponse(BaseModel):
    connected_channels: int
    active_streams: int
    total_messages: int
    detected_moments: int
    generated_clips: int
    average_vms: float
    category_counts: dict[str, int]


class SystemSettingsResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    min_z_score: float
    default_clip_duration: int
    min_vms_score: float
    lead_seconds: int
    tail_seconds: int
    auto_generate_clips: bool
    cooldown_seconds: int
    min_unique_chatters: int = 3
    min_messages_per_window: int = 5
    emotion_burst_ratio: float = 0.45


class UpdateSystemSettingsRequest(BaseModel):
    min_z_score: float | None = None
    default_clip_duration: int | None = None
    min_vms_score: float | None = None
    lead_seconds: int | None = None
    tail_seconds: int | None = None
    auto_generate_clips: bool | None = None
    cooldown_seconds: int | None = None
    min_unique_chatters: int | None = None
    min_messages_per_window: int | None = None
    emotion_burst_ratio: float | None = None
