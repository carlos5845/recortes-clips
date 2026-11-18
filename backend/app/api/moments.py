import uuid
from datetime import UTC, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.db import get_db
from app.detectors.config import load_engine_config
from app.detectors.moment_detector import MomentDetector
from app.models.clips import Clip
from app.models.moments import DetectedMoment
from app.models.twitch import Channel
from app.schemas.moments import DetectedMomentResponse

router = APIRouter(prefix="/api/v1", tags=["moments"])


def get_detector() -> MomentDetector:
    return MomentDetector()


@router.get("/channels/{channel_id}/moments", response_model=list[DetectedMomentResponse])
async def list_channel_moments(
    channel_id: uuid.UUID,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    db: AsyncSession = Depends(get_db),
) -> list[DetectedMomentResponse]:
    """List all detected viral moments for a channel, with their VMS score and category."""
    chan_stmt = select(Channel).where(Channel.id == channel_id)
    chan_res = await db.execute(chan_stmt)
    if not chan_res.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Channel not found")

    stmt = (
        select(DetectedMoment)
        .options(selectinload(DetectedMoment.score))
        .where(DetectedMoment.channel_id == channel_id)
        .order_by(DetectedMoment.start_time.desc())
        .limit(limit)
    )
    res = await db.execute(stmt)
    moments = res.scalars().all()

    # Pre-fetch any existing clips for these moments
    moment_ids = [m.id for m in moments]
    clip_map: dict[uuid.UUID, Clip] = {}
    if moment_ids:
        clip_stmt = select(Clip).where(Clip.moment_id.in_(moment_ids))
        clip_res = await db.execute(clip_stmt)
        for c in clip_res.scalars().all():
            if c.moment_id:
                clip_map[c.moment_id] = c

    response_items: list[DetectedMomentResponse] = []
    for m in moments:
        item = DetectedMomentResponse.model_validate(m)
        associated_clip = clip_map.get(m.id)
        if associated_clip:
            item.has_clip = True
            item.clip_id = associated_clip.id
            item.clip_url = associated_clip.url
            item.status = "clipped"
        response_items.append(item)

    return response_items


@router.get("/moments/{moment_id}", response_model=DetectedMomentResponse)
async def get_moment_detail(
    moment_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
) -> DetectedMomentResponse:
    """Get full details of a specific detected moment, including its VMS score breakdown."""
    stmt = (
        select(DetectedMoment)
        .options(selectinload(DetectedMoment.score))
        .where(DetectedMoment.id == moment_id)
    )
    res = await db.execute(stmt)
    moment = res.scalar_one_or_none()
    if not moment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Moment not found")

    item = DetectedMomentResponse.model_validate(moment)
    clip_res = await db.execute(select(Clip).where(Clip.moment_id == moment.id))
    associated_clip = clip_res.scalar_one_or_none()
    if associated_clip:
        item.has_clip = True
        item.clip_id = associated_clip.id
        item.clip_url = associated_clip.url
        item.status = "clipped"

    return item


@router.post(
    "/channels/{channel_id}/moments/detect",
    response_model=list[DetectedMomentResponse],
    status_code=status.HTTP_201_CREATED,
)
async def trigger_moment_detection(
    channel_id: uuid.UUID,
    minutes_back: Annotated[int, Query(ge=1, le=240)] = 60,
    db: AsyncSession = Depends(get_db),
) -> list[DetectedMomentResponse]:
    """Scan recent metric windows, cluster anomalies, and compute VMS for newly detected moments."""
    chan_stmt = select(Channel).where(Channel.id == channel_id)
    chan_res = await db.execute(chan_stmt)
    if not chan_res.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Channel not found")

    from app.processors.window_aggregator import WindowAggregator

    cfg = await load_engine_config(db)
    now = datetime.now(UTC)
    start_time = now - timedelta(minutes=minutes_back)

    aggregator = WindowAggregator(config=cfg)
    await aggregator.compute_range(
        channel_id=channel_id,
        start_time=start_time,
        end_time=now,
        db=db,
    )

    detector = MomentDetector(config=cfg, lookback_minutes=minutes_back)
    detected = await detector.detect_moments(channel_id=channel_id, db=db)
    # Re-fetch with loaded score relationship
    if not detected:
        return []

    ids = [m.id for m in detected]
    fetch_stmt = (
        select(DetectedMoment)
        .options(selectinload(DetectedMoment.score))
        .where(DetectedMoment.id.in_(ids))
        .order_by(DetectedMoment.start_time.desc())
    )
    res = await db.execute(fetch_stmt)
    results = res.scalars().all()
    return [DetectedMomentResponse.model_validate(m) for m in results]
