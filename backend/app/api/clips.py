from __future__ import annotations

import re
import urllib.parse
import uuid

import httpx
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.clips.generator import ClipGenerator
from app.core.config import get_settings
from app.core.db import get_db
from app.models.clips import Clip
from app.models.moments import DetectedMoment
from app.models.twitch import TwitchAccount
from app.schemas.clips import BatchClipRequest, ClipResponse, CreateClipRequest
from app.services.twitch_service import TwitchService

router = APIRouter(prefix="/api/v1", tags=["clips"])


async def resolve_twitch_clip_mp4(slug: str) -> str | None:
    """Resolve direct high-definition MP4 download URL from Twitch GQL service."""
    gql_url = "https://gql.twitch.tv/gql"
    query = """
    query GetClip($slug: ID!) {
      clip(slug: $slug) {
        id
        title
        playbackAccessToken(params: {platform: "web", playerBackend: "mediaplayer", playerType: "site"}) {
          signature
          value
        }
        videoQualities {
          quality
          sourceURL
          frameRate
        }
      }
    }
    """
    headers = {"Client-Id": "kimne78kx3ncx6brgo4mv6wki5h1ko"}
    async with httpx.AsyncClient(timeout=10.0) as client:
        try:
            res = await client.post(
                gql_url, json={"query": query, "variables": {"slug": slug}}, headers=headers
            )
            if res.status_code != 200:
                return None
            data = res.json()
            clip_data = data.get("data", {}).get("clip")
            if not clip_data:
                return None
            token = clip_data.get("playbackAccessToken", {})
            sig = token.get("signature")
            val = token.get("value")
            qualities = clip_data.get("videoQualities", [])
            if not qualities or not sig or not val:
                return None
            best = qualities[0]
            src = best.get("sourceURL")
            if not src:
                return None
            return f"{src}?sig={sig}&token={urllib.parse.quote(val)}"
        except Exception:
            return None


@router.get("/channels/{channel_id}/clips", response_model=list[ClipResponse])
async def list_channel_clips(
    channel_id: uuid.UUID,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
) -> list[Clip]:
    """Retrieve all clips generated for a channel, most recently updated/created first."""
    stmt = (
        select(Clip)
        .where(Clip.channel_id == channel_id)
        .order_by(desc(Clip.updated_at), desc(Clip.created_at))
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


@router.post("/clips/{clip_id}/refresh-status", response_model=ClipResponse)
async def refresh_clip_status(
    clip_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
) -> Clip:
    """Query Twitch Helix to verify if a processing clip is ready, updating its canonical URL and thumbnail."""
    stmt = select(Clip).where(Clip.id == clip_id)
    res = await db.execute(stmt)
    clip = res.scalar_one_or_none()
    if not clip:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Clip not found")

    if not clip.twitch_clip_id or clip.clip_type == "twitch_api_simulated":
        return clip

    account_stmt = select(TwitchAccount).order_by(TwitchAccount.created_at.desc()).limit(1)
    acc_res = await db.execute(account_stmt)
    account = acc_res.scalar_one_or_none()
    if not account:
        return clip

    service = TwitchService()
    try:
        token = await service.get_valid_token_for_account(account, db)
    except Exception:
        token = None

    if not token:
        return clip

    settings = get_settings()
    async with httpx.AsyncClient(timeout=10.0) as client:
        headers = {
            "Authorization": f"Bearer {token}",
            "Client-Id": settings.twitch_client_id,
        }
        res_twitch = await client.get(
            "https://api.twitch.tv/helix/clips",
            headers=headers,
            params={"id": clip.twitch_clip_id},
        )
        if res_twitch.status_code == 200:
            items = res_twitch.json().get("data", [])
            if items:
                item = items[0]
                clip.url = item.get("url") or clip.url
                clip.thumbnail_url = item.get("thumbnail_url") or clip.thumbnail_url
                clip.embed_url = item.get("embed_url") or clip.embed_url
                clip.duration_seconds = int(round(float(item.get("duration", clip.duration_seconds))))
                clip.status = "completed"
                clip.error_message = None
                await db.commit()
                await db.refresh(clip)
            else:
                if clip.status == "processing":
                    clip.error_message = "Aún en codificación en Twitch. Intenta nuevamente en unos segundos."
                    await db.commit()
                    await db.refresh(clip)

    return clip


@router.get("/clips/{clip_id}/download")
async def download_clip_video(
    clip_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
):
    """Download the clip MP4 video directly with high quality from Twitch CDN."""
    stmt = select(Clip).where(Clip.id == clip_id)
    res = await db.execute(stmt)
    clip = res.scalar_one_or_none()
    if not clip:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Clip not found")

    if not clip.twitch_clip_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Este clip no tiene un ID de Twitch asociado para descarga directa.",
        )

    mp4_url = await resolve_twitch_clip_mp4(clip.twitch_clip_id)
    if not mp4_url:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No se pudo obtener el enlace MP4 de Twitch. El clip puede estar codificándose o no disponible.",
        )

    clean_name = re.sub(r"[^\w\s-]", "", clip.title)
    clean_name = re.sub(r"[-\s]+", "_", clean_name).strip("-_")
    ascii_name = clean_name.encode("ascii", "ignore").decode("ascii") or "twitch_clip"
    filename = f"{ascii_name[:40]}.mp4"

    client = httpx.AsyncClient(timeout=60.0)
    req = client.build_request("GET", mp4_url)
    resp = await client.send(req, stream=True)

    async def file_iterator():
        try:
            async for chunk in resp.aiter_bytes(chunk_size=65536):
                yield chunk
        finally:
            await resp.aclose()
            await client.aclose()

    headers = {
        "Content-Disposition": f'attachment; filename="{filename}"',
        "Content-Type": "video/mp4",
    }
    if "content-length" in resp.headers:
        headers["Content-Length"] = resp.headers["content-length"]

    return StreamingResponse(file_iterator(), headers=headers, media_type="video/mp4")


@router.get("/clips/{clip_id}/download-url")
async def get_clip_download_url(
    clip_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    """Retrieve direct MP4 CDN URL for external players or custom download managers."""
    stmt = select(Clip).where(Clip.id == clip_id)
    res = await db.execute(stmt)
    clip = res.scalar_one_or_none()
    if not clip:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Clip not found")

    if not clip.twitch_clip_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El clip no tiene un ID de Twitch asociado.",
        )

    mp4_url = await resolve_twitch_clip_mp4(clip.twitch_clip_id)
    if not mp4_url:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No se pudo resolver la URL directa del MP4 en Twitch.",
        )

    safe_title = re.sub(r'[\\/*?:"<>|]', "", clip.title).replace(" ", "_")[:50]
    return {"download_url": mp4_url, "filename": f"{safe_title}.mp4"}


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
            duration_seconds=req.duration_seconds,
            force=req.force,
        )
        return clip
    except ValueError as exc:
        err_msg = str(exc)
        status_code = status.HTTP_404_NOT_FOUND if "not found" in err_msg.lower() else status.HTTP_400_BAD_REQUEST
        raise HTTPException(status_code=status_code, detail=err_msg) from exc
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
