from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.clips.generator import ClipGenerator
from app.core.db import get_db
from app.models.clips import Clip
from app.models.moments import DetectedMoment
from app.schemas.clips import BatchClipRequest, ClipResponse, CreateClipRequest

router = APIRouter(prefix="/api/v1", tags=["clips"])


@router.get("/channels/{channel_id}/clips", response_model=list[ClipResponse])
async def list_channel_clips(
    channel_id: uuid.UUID,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
) -> list[Clip]:
    """Retrieve all clips generated for a channel."""
    stmt = (
        select(Clip)
        .where(Clip.channel_id == channel_id)
        .order_by(desc(Clip.created_at))
        .limit(limit)
    )
    result = await db.execute(stmt)
    return list(result.scalars().all())


@router.get("/clips/{clip_id}", response_model=ClipResponse)
async def get_clip_detail(
    clip_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
) -> Clip:
    """Retrieve details of a single clip."""
    stmt = select(Clip).where(Clip.id == clip_id)
    result = await db.execute(stmt)
    clip = result.scalar_one_or_none()
    if not clip:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Clip not found")
    return clip


@router.post(
    "/moments/{moment_id}/create-clip",
    response_model=ClipResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_clip_from_moment(
    moment_id: uuid.UUID,
    payload: CreateClipRequest | None = None,
    db: AsyncSession = Depends(get_db),
) -> Clip:
    """Generate a clip from a detected moment."""
    req = payload or CreateClipRequest()
    generator = ClipGenerator()
    try:
        clip = await generator.create_clip_for_moment(
            db=db,
            moment_id=moment_id,
            custom_title=req.custom_title,
            lead_seconds=req.lead_seconds,
            tail_seconds=req.tail_seconds,
        )
        return clip
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to generate clip: {exc}",
        ) from exc


@router.post("/channels/{channel_id}/auto-generate-clips", response_model=list[ClipResponse])
async def auto_generate_clips(
    channel_id: uuid.UUID,
    payload: BatchClipRequest | None = None,
    db: AsyncSession = Depends(get_db),
) -> list[Clip]:
    """Batch generate clips for all unclipped moments with VMS score >= threshold."""
    req = payload or BatchClipRequest()
    # Find moments with score >= min_vms_score that do not already have clips
    stmt = (
        select(DetectedMoment)
        .where(DetectedMoment.channel_id == channel_id)
        .order_by(desc(DetectedMoment.created_at))
    )
    res = await db.execute(stmt)
    moments = res.scalars().all()

    generator = ClipGenerator()
    created_clips: list[Clip] = []

    for moment in moments:
        if len(created_clips) >= req.limit:
            break
        if not moment.score or moment.score.vms_score < req.min_vms_score:
            continue

        # Check existing clip
        c_stmt = select(Clip).where(Clip.moment_id == moment.id)
        c_res = await db.execute(c_stmt)
        if c_res.scalar_one_or_none():
            continue

        clip = await generator.create_clip_for_moment(
            db=db,
            moment_id=moment.id,
        )
        created_clips.append(clip)

    return created_clips


@router.delete("/clips/{clip_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_clip(
    clip_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
) -> None:
    """Delete a clip record."""
    stmt = select(Clip).where(Clip.id == clip_id)
    res = await db.execute(stmt)
    clip = res.scalar_one_or_none()
    if not clip:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Clip not found")

    await db.delete(clip)
    await db.commit()
