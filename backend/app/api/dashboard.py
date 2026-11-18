from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_db
from app.models.chat import ChatMessage
from app.models.clips import Clip
from app.models.moments import DetectedMoment, MomentScore
from app.models.settings import SystemSetting
from app.models.twitch import Channel, Stream
from app.schemas.dashboard import (
    DashboardSummaryResponse,
    SystemSettingsResponse,
    UpdateSystemSettingsRequest,
)

router = APIRouter(prefix="/api/v1/dashboard", tags=["dashboard"])


@router.get("/summary", response_model=DashboardSummaryResponse)
async def get_dashboard_summary(
    db: AsyncSession = Depends(get_db),
) -> DashboardSummaryResponse:
    """Consolidated KPI metrics for the entire platform."""
    # 1. Connected channels count
    channels_count = (await db.execute(select(func.count(Channel.id)))).scalar() or 0

    # 2. Active streams
    streams_count = (
        await db.execute(select(func.count(Stream.id)).where(Stream.is_live.is_(True)))
    ).scalar() or 0

    # 3. Total messages
    messages_count = (await db.execute(select(func.count(ChatMessage.id)))).scalar() or 0

    # 4. Total moments
    moments_count = (await db.execute(select(func.count(DetectedMoment.id)))).scalar() or 0

    # 5. Total clips
    clips_count = (await db.execute(select(func.count(Clip.id)))).scalar() or 0

    # 6. Average VMS
    avg_vms = (await db.execute(select(func.avg(MomentScore.vms_score)))).scalar() or 0.0

    # 7. Category counts
    cat_query = select(
        DetectedMoment.primary_category,
        func.count(DetectedMoment.id),
    ).group_by(DetectedMoment.primary_category)
    cat_res = await db.execute(cat_query)
    category_counts = {row[0]: row[1] for row in cat_res.all()}

    return DashboardSummaryResponse(
        connected_channels=channels_count,
        active_streams=streams_count,
        total_messages=messages_count,
        detected_moments=moments_count,
        generated_clips=clips_count,
        average_vms=round(float(avg_vms), 1),
        category_counts=category_counts,
    )


async def _get_or_create_settings(db: AsyncSession) -> SystemSetting:
    res = await db.execute(select(SystemSetting).limit(1))
    settings = res.scalar_one_or_none()
    if not settings:
        settings = SystemSetting()
        db.add(settings)
        await db.commit()
        await db.refresh(settings)
    return settings


@router.get("/settings", response_model=SystemSettingsResponse)
async def get_settings_endpoint(
    db: AsyncSession = Depends(get_db),
) -> SystemSetting:
    """Retrieve current system configuration."""
    return await _get_or_create_settings(db)


@router.patch("/settings", response_model=SystemSettingsResponse)
async def update_settings_endpoint(
    payload: UpdateSystemSettingsRequest,
    db: AsyncSession = Depends(get_db),
) -> SystemSetting:
    """Update system sensitivity, thresholds and clip generation rules."""
    settings = await _get_or_create_settings(db)

    if payload.min_z_score is not None:
        settings.min_z_score = payload.min_z_score
    if payload.default_clip_duration is not None:
        settings.default_clip_duration = payload.default_clip_duration
    if payload.min_vms_score is not None:
        settings.min_vms_score = payload.min_vms_score
    if payload.lead_seconds is not None:
        settings.lead_seconds = payload.lead_seconds
    if payload.tail_seconds is not None:
        settings.tail_seconds = payload.tail_seconds
    if payload.auto_generate_clips is not None:
        settings.auto_generate_clips = payload.auto_generate_clips
    if payload.cooldown_seconds is not None:
        settings.cooldown_seconds = payload.cooldown_seconds
    if payload.min_unique_chatters is not None:
        settings.min_unique_chatters = payload.min_unique_chatters
    if payload.min_messages_per_window is not None:
        settings.min_messages_per_window = payload.min_messages_per_window
    if payload.emotion_burst_ratio is not None:
        settings.emotion_burst_ratio = payload.emotion_burst_ratio

    await db.commit()
    await db.refresh(settings)
    return settings
