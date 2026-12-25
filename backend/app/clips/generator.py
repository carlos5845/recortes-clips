from __future__ import annotations

import asyncio
import logging
import uuid
from datetime import UTC, datetime
from typing import Any

import httpx
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.clips.synchronizer import TemporalSynchronizer
from app.core.config import get_settings
from app.core.db import get_sessionmaker
from app.core.security import decrypt_token
from app.models.clips import Clip
from app.models.moments import DetectedMoment
from app.models.twitch import Channel, Stream, TwitchAccount
from app.services.twitch_service import TwitchService

logger = logging.getLogger(__name__)


class ClipGenerator:
    """
    Handles clip generation using Twitch Helix API or simulated fallback.
    """

    def __init__(self, synchronizer: TemporalSynchronizer | None = None) -> None:
        self.synchronizer = synchronizer or TemporalSynchronizer()

    def generate_clip_title(self, moment: DetectedMoment, channel_name: str) -> str:
        score_val = moment.score.vms_score if moment.score else 75.0
        cat_labels = {
            "laugh": "😂 Risas Épicas",
            "hype": "🔥 Momento Hype",
            "clip_request": "🎬 Clip Reclamado por Chat",
            "anomaly": "⚡ Reacción Masiva",
        }
        cat_str = cat_labels.get(moment.primary_category, "⚡ Momento Destacado")
        return f"{cat_str} en {channel_name} [VMS {score_val:.0f}]"

    async def create_clip_for_moment(
        self,
        db: AsyncSession,
        moment_id: uuid.UUID,
        user_token: str | None = None,
        custom_title: str | None = None,
        lead_seconds: int = 25,
        tail_seconds: int = 35,
        duration_seconds: int | None = None,
        force: bool = False,
    ) -> Clip:
        # 1. Fetch moment with channel & stream
        res = await db.execute(select(DetectedMoment).where(DetectedMoment.id == moment_id))
        moment = res.scalar_one_or_none()
        if not moment:
            raise ValueError(f"Moment {moment_id} not found")

        # Resolve duration and timing buffers
        if duration_seconds is not None:
            clamped_dur = max(5, min(60, int(duration_seconds)))
            lead_seconds = max(5, int(clamped_dur * 0.4))
            tail_seconds = clamped_dur - lead_seconds

        target_duration = duration_seconds if duration_seconds is not None else (lead_seconds + tail_seconds)

        # Check if clip already exists for this moment
        existing_clip_res = await db.execute(select(Clip).where(Clip.moment_id == moment_id))
        existing_clip = existing_clip_res.scalar_one_or_none()
        if existing_clip:
            is_different_duration = (
                duration_seconds is not None and abs(existing_clip.duration_seconds - target_duration) >= 5
            )
            should_recreate = force or existing_clip.status in ("restricted", "error", "failed") or is_different_duration

            if should_recreate:
                await db.delete(existing_clip)
                await db.commit()
            else:
                # Refresh updated_at timestamp so it appears at top of library
                existing_clip.updated_at = datetime.now(UTC)
                moment.status = "clipped"
                await db.commit()
                await db.refresh(existing_clip)
                return existing_clip

        # Fetch channel
        channel_res = await db.execute(select(Channel).where(Channel.id == moment.channel_id))
        channel = channel_res.scalar_one_or_none()
        if not channel:
            raise ValueError(f"Channel {moment.channel_id} not found")

        # Fetch or resolve stream
        stream: Stream | None = None
        if moment.stream_id:
            stream_res = await db.execute(select(Stream).where(Stream.id == moment.stream_id))
            stream = stream_res.scalar_one_or_none()

        # Stream started_at reference
        started_at = stream.started_at if stream else moment.start_time

        # 2. Calculate timing with synchronizer
        timing = self.synchronizer.calculate_timing(
            stream_started_at=started_at,
            moment_peak_time=moment.peak_time,
            moment_duration_seconds=moment.duration_seconds,
            lead_seconds=lead_seconds,
            tail_seconds=tail_seconds,
        )

        effective_duration = duration_seconds if duration_seconds is not None else timing.duration_seconds

        title = custom_title or self.generate_clip_title(moment, channel.broadcaster_name)
        vms_val = moment.score.vms_score if moment.score else None

        # Fetch user token from account if not provided
        resolved_token = user_token
        if not resolved_token and channel.twitch_account_id:
            acc_res = await db.execute(
                select(TwitchAccount).where(TwitchAccount.id == channel.twitch_account_id)
            )
            acc = acc_res.scalar_one_or_none()
            if not acc:
                latest_acc_res = await db.execute(
                    select(TwitchAccount).order_by(TwitchAccount.created_at.desc()).limit(1)
                )
                acc = latest_acc_res.scalar_one_or_none()
            if acc:
                try:
                    resolved_token = await TwitchService().get_valid_token_for_account(acc, db)
                except Exception:
                    try:
                        resolved_token = decrypt_token(acc.access_token_enc)
                    except Exception:
                        resolved_token = None

        # 3. Call Twitch Helix API or generate clip record
        clip_data: dict[str, Any] = {}
        if resolved_token and channel.twitch_channel_id:
            try:
                clip_data = await self._call_twitch_helix_create_clip(
                    broadcaster_id=channel.twitch_channel_id,
                    broadcaster_login=channel.broadcaster_login,
                    user_token=resolved_token,
                    duration_seconds=effective_duration,
                )
            except Exception as exc:
                logger.warning(
                    "Twitch Clips API call failed or offline; falling back to simulated clip: %s", exc
                )

        # Fallback / deterministic clip info if Twitch API didn't return (offline/mock mode)
        if not clip_data:
            clip_slug = f"clip_{moment.id.hex[:12]}"
            clip_data = {
                "id": clip_slug,
                "url": f"https://clips.twitch.tv/{clip_slug}",
                "embed_url": f"https://clips.twitch.tv/embed?clip={clip_slug}&parent=localhost",
                "thumbnail_url": (
                    f"https://static-cdn.jtvnw.net/previews-ttv/live_user_"
                    f"{channel.broadcaster_login}-480x272.jpg"
                ),
                "duration_seconds": effective_duration,
                "clip_type": "twitch_api_simulated",
                "status": "completed",
            }

        now_dt = datetime.now(UTC)
        duration_val = clip_data.get("duration_seconds", timing.duration_seconds)
        clip = Clip(
            channel_id=channel.id,
            stream_id=stream.id if stream else None,
            moment_id=moment.id,
            twitch_clip_id=clip_data.get("id"),
            title=title,
            vod_id=stream.twitch_stream_id if stream else None,
            vod_offset_seconds=timing.estimated_event_offset_seconds,
            start_offset_seconds=timing.start_offset_seconds,
            duration_seconds=duration_val,
            url=clip_data["url"],
            embed_url=clip_data.get("embed_url"),
            thumbnail_url=clip_data.get("thumbnail_url"),
            status=clip_data.get("status", "completed"),
            error_message=clip_data.get("error_message"),
            clip_type=clip_data.get("clip_type", "twitch_api"),
            vms_score=vms_val,
            created_at=now_dt,
            updated_at=now_dt,
        )

        moment.status = "clipped"
        db.add(clip)
        await db.commit()
        await db.refresh(clip)

        # Trigger background poll if clip is encoding on Twitch
        if clip_data.get("needs_background_poll") and clip.twitch_clip_id and resolved_token:
            asyncio.create_task(
                self._background_poll_clip(
                    clip_id=clip.id,
                    twitch_clip_id=clip.twitch_clip_id,
                    user_token=resolved_token,
                )
            )

        return clip

    async def _call_twitch_helix_create_clip(
        self,
        broadcaster_id: str,
        broadcaster_login: str,
        user_token: str,
        duration_seconds: int | float = 60,
    ) -> dict[str, Any]:
        """Calls Helix POST /clips to trigger a clip, returning immediately with status."""
        settings = get_settings()
        clamped_duration = max(5, min(60, int(round(duration_seconds or 60))))
        url = (
            f"https://api.twitch.tv/helix/clips?broadcaster_id={broadcaster_id}"
            f"&has_delay=false&duration={clamped_duration}"
        )
        preview_thumb = f"https://static-cdn.jtvnw.net/previews-ttv/live_user_{broadcaster_login}-480x272.jpg"

        async with httpx.AsyncClient(timeout=10.0) as client:
            headers = {
                "Authorization": f"Bearer {user_token}",
                "Client-Id": settings.twitch_client_id,
            }
            res = await client.post(url, headers=headers)

            if res.status_code == 403:
                err_data = res.json() if res.headers.get("content-type", "").startswith("application/json") else {}
                raw_msg = err_data.get("message", res.text)
                user_msg = (
                    "El streamer restringe los clips a seguidores o suscriptores."
                    if "not authorized" in raw_msg.lower()
                    else "El streamer tiene desactivada la creación de clips en su canal."
                    if "not clippable" in raw_msg.lower()
                    else f"Twitch rechazó la creación del clip (403): {raw_msg}"
                )
                return {
                    "id": f"restricted_{uuid.uuid4().hex[:10]}",
                    "url": f"https://www.twitch.tv/{broadcaster_login}",
                    "embed_url": f"https://www.twitch.tv/{broadcaster_login}",
                    "thumbnail_url": preview_thumb,
                    "clip_type": "twitch_restricted",
                    "status": "restricted",
                    "duration_seconds": clamped_duration,
                    "error_message": f"{user_msg} Puedes abrir el stream en Twitch y recortar con Alt+X.",
                }

            if res.status_code == 404:
                return {
                    "id": f"offline_{uuid.uuid4().hex[:10]}",
                    "url": f"https://www.twitch.tv/{broadcaster_login}",
                    "embed_url": f"https://www.twitch.tv/{broadcaster_login}",
                    "thumbnail_url": preview_thumb,
                    "clip_type": "twitch_offline",
                    "status": "restricted",
                    "duration_seconds": clamped_duration,
                    "error_message": "El canal no se encuentra transmitiendo en vivo actualmente en Twitch.",
                }

            if res.status_code in (200, 202):
                data = res.json()
                items = data.get("data", [])
                if not items:
                    raise RuntimeError("Twitch no devolvió información del clip creado.")

                item = items[0]
                clip_id = item.get("id")
                edit_url = item.get("edit_url") or f"https://clips.twitch.tv/{clip_id}/edit"

                return {
                    "id": clip_id,
                    "url": edit_url,
                    "embed_url": edit_url,
                    "thumbnail_url": preview_thumb,
                    "clip_type": "twitch_api",
                    "status": "processing",
                    "duration_seconds": clamped_duration,
                    "error_message": f"Codificando fragmento ({clamped_duration}s) en Twitch (10-20 segundos)...",
                    "needs_background_poll": True,
                }

            raise RuntimeError(f"Twitch clips API returned status {res.status_code}: {res.text}")

    async def _background_poll_clip(
        self, clip_id: uuid.UUID, twitch_clip_id: str, user_token: str
    ) -> None:
        """Background task that polls Twitch until transcoding finishes, updating canonical metadata."""
        settings = get_settings()
        async with httpx.AsyncClient(timeout=10.0) as client:
            headers = {
                "Authorization": f"Bearer {user_token}",
                "Client-Id": settings.twitch_client_id,
            }
            for attempt in range(6):
                await asyncio.sleep(4.0)
                try:
                    res = await client.get(
                        "https://api.twitch.tv/helix/clips",
                        headers=headers,
                        params={"id": twitch_clip_id},
                    )
                    if res.status_code == 200:
                        items = res.json().get("data", [])
                        if items:
                            meta = items[0]
                            async with get_sessionmaker()() as bg_db:
                                c = await bg_db.get(Clip, clip_id)
                                if c:
                                    c.url = meta.get("url") or c.url
                                    c.thumbnail_url = meta.get("thumbnail_url") or c.thumbnail_url
                                    c.embed_url = meta.get("embed_url") or c.embed_url
                                    c.duration_seconds = int(round(float(meta.get("duration", c.duration_seconds))))
                                    c.status = "completed"
                                    c.error_message = None
                                    await bg_db.commit()
                            logger.info("Background poll completed for clip %s: %s", twitch_clip_id, meta.get("url"))
                            return
                except Exception as exc:
                    logger.debug("Background poll attempt %s for %s error: %s", attempt, twitch_clip_id, exc)
