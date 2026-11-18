from __future__ import annotations

import logging
import uuid
from datetime import UTC, datetime
from typing import Any

import httpx
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.clips.synchronizer import TemporalSynchronizer
from app.core.config import get_settings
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
        lead_seconds: int = 15,
        tail_seconds: int = 20,
    ) -> Clip:
        # 1. Fetch moment with channel & stream
        res = await db.execute(select(DetectedMoment).where(DetectedMoment.id == moment_id))
        moment = res.scalar_one_or_none()
        if not moment:
            raise ValueError(f"Moment {moment_id} not found")

        # Check if clip already exists for this moment
        existing_clip_res = await db.execute(select(Clip).where(Clip.moment_id == moment_id))
        existing_clip = existing_clip_res.scalar_one_or_none()
        if existing_clip:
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
                    user_token=resolved_token,
                )
            except Exception as exc:
                logger.warning(
                    "Twitch Clips API call failed; falling back to simulated clip: %s", exc
                )

        # Fallback / deterministic clip info if Twitch API didn't return (or offline mode)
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
                "clip_type": "twitch_api_simulated",
            }

        now_dt = datetime.now(UTC)
        clip = Clip(
            channel_id=channel.id,
            stream_id=stream.id if stream else None,
            moment_id=moment.id,
            twitch_clip_id=clip_data.get("id"),
            title=title,
            vod_id=stream.twitch_stream_id if stream else None,
            vod_offset_seconds=timing.estimated_event_offset_seconds,
            start_offset_seconds=timing.start_offset_seconds,
            duration_seconds=timing.duration_seconds,
            url=clip_data["url"],
            embed_url=clip_data.get("embed_url"),
            thumbnail_url=clip_data.get("thumbnail_url"),
            status="completed",
            clip_type=clip_data.get("clip_type", "twitch_api"),
            vms_score=vms_val,
            created_at=now_dt,
            updated_at=now_dt,
        )

        db.add(clip)
        await db.commit()
        await db.refresh(clip)
        return clip

    async def _call_twitch_helix_create_clip(
        self, broadcaster_id: str, user_token: str
    ) -> dict[str, Any]:
        """Calls Helix POST /clips to trigger a clip."""
        settings = get_settings()
        url = f"https://api.twitch.tv/helix/clips?broadcaster_id={broadcaster_id}&has_delay=false"
        async with httpx.AsyncClient(timeout=10.0) as client:
            headers = {
                "Authorization": f"Bearer {user_token}",
                "Client-Id": settings.twitch_client_id,
            }
            res = await client.post(url, headers=headers)
            if res.status_code in (200, 202):
                data = res.json()
                items = data.get("data", [])
                if items:
                    item = items[0]
                    return {
                        "id": item.get("id"),
                        "url": f"https://clips.twitch.tv/{item.get('id')}",
                        "embed_url": item.get("edit_url"),
                        "clip_type": "twitch_api",
                    }
            raise RuntimeError(f"Twitch clips API returned status {res.status_code}: {res.text}")
