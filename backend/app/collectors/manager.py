import asyncio
import uuid
from collections import deque
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.collectors.eventsub import EventSubClient, ParsedChatMessage
from app.collectors.irc import TwitchIRCClient
from app.core.db import get_sessionmaker
from app.core.logging import get_logger
from app.core.security import decrypt_token
from app.models.chat import ChatMessage
from app.models.twitch import Channel, Stream, TwitchAccount
from app.services.twitch_service import TwitchService

logger = get_logger(__name__)


class ChatIngestionManager:
    """Orchestrates Twitch EventSub chat collection, channel subscriptions, and persistence."""

    def __init__(self, twitch_service: TwitchService | None = None) -> None:
        self.twitch_service = twitch_service or TwitchService()
        self.client = EventSubClient(
            on_message=self.handle_message,
            on_session_welcome=self.handle_session_welcome,
        )
        self.irc_client = TwitchIRCClient(
            on_message=self.handle_message,
        )
        self._task: asyncio.Task[None] | None = None
        self._irc_task: asyncio.Task[None] | None = None
        self._flush_task: asyncio.Task[None] | None = None
        self._detect_task: asyncio.Task[None] | None = None
        self._buffer: list[ChatMessage] = []
        self._buffer_lock = asyncio.Lock()

        # Cache broadcaster_user_id -> (channel_id, stream_id)
        self._channel_cache: dict[str, tuple[uuid.UUID, uuid.UUID | None]] = {}
        self._recent_timestamps: deque[datetime] = deque(maxlen=1000)
        self._seen_message_ids: deque[str] = deque(maxlen=2000)

        self.total_messages_received = 0
        self.total_messages_persisted = 0
        self.last_message_at: datetime | None = None
        self.status = "idle"

    async def start(self) -> None:
        """Start the background ingestion listener and batch flusher."""
        if self._task and not self._task.done():
            logger.info("ingestion_manager_already_running")
            return

        self.status = "running"
        await self.refresh_channel_cache()
        self._task = asyncio.create_task(self.client.start(), name="eventsub_listener")
        self._irc_task = asyncio.create_task(self.irc_client.start(), name="irc_listener")
        self._flush_task = asyncio.create_task(self._periodic_flush(), name="eventsub_flusher")
        self._detect_task = asyncio.create_task(
            self._periodic_detection(), name="auto_moment_detector"
        )
        logger.info("ingestion_manager_started")

    async def stop(self) -> None:
        """Stop listener and flush remaining messages."""
        self.status = "stopped"
        self.client.stop()
        self.irc_client.stop()
        if self._task:
            self._task.cancel()
        if self._irc_task:
            self._irc_task.cancel()
        if self._flush_task:
            self._flush_task.cancel()
        if self._detect_task:
            self._detect_task.cancel()
        await self.flush_buffer()
        logger.info("ingestion_manager_stopped")

    async def _load_cache_from_db(self, db: AsyncSession) -> None:
        stmt = select(Channel).where(Channel.is_monitored.is_(True))
        res = await db.execute(stmt)
        channels = res.scalars().all()

        monitored_logins: list[str] = []
        for chan in channels:
            monitored_logins.append(chan.broadcaster_login)
            stream_stmt = (
                select(Stream.id)
                .where(Stream.channel_id == chan.id, Stream.is_live.is_(True))
                .order_by(Stream.started_at.desc())
                .limit(1)
            )
            stream_res = await db.execute(stream_stmt)
            stream_id = stream_res.scalar_one_or_none()
            self._channel_cache[chan.twitch_channel_id] = (chan.id, stream_id)

        self.irc_client.update_channels(monitored_logins)

    async def refresh_channel_cache(self, db: AsyncSession | None = None) -> None:
        """Cache active monitored channels and live stream IDs from the database."""
        if db:
            await self._load_cache_from_db(db)
        else:
            sessionmaker = get_sessionmaker()
            async with sessionmaker() as session:
                await self._load_cache_from_db(session)

        logger.info("channel_cache_refreshed", channels_count=len(self._channel_cache))

    async def handle_session_welcome(self, session_id: str) -> None:
        """Subscribe to channel.chat.message for all monitored channels."""
        logger.info("subscribing_monitored_channels", session_id=session_id)
        sessionmaker = get_sessionmaker()
        async with sessionmaker() as db:
            stmt = (
                select(Channel, TwitchAccount)
                .join(TwitchAccount, Channel.twitch_account_id == TwitchAccount.id)
                .where(Channel.is_monitored.is_(True))
            )
            res = await db.execute(stmt)
            rows = res.all()

            for chan, acc in rows:
                try:
                    access_token = await self.twitch_service.get_valid_token_for_account(acc, db)
                    await self.twitch_service.create_chat_eventsub_subscription(
                        session_id=session_id,
                        broadcaster_user_id=chan.twitch_channel_id,
                        user_user_id=acc.twitch_user_id,
                        access_token=access_token,
                    )
                    logger.info("eventsub_subscribed_channel", channel=chan.broadcaster_login)
                except Exception as exc:
                    logger.error(
                        "eventsub_subscribe_failed",
                        channel=chan.broadcaster_login,
                        error=str(exc),
                    )

    async def handle_message(self, parsed: ParsedChatMessage) -> None:
        """Queue parsed message in memory buffer for batch writing."""
        # Deduplicate identical message ids from IRC and EventSub
        if parsed.twitch_message_id in self._seen_message_ids:
            return
        self._seen_message_ids.append(parsed.twitch_message_id)

        now = datetime.now(UTC)
        self.total_messages_received += 1
        self.last_message_at = now
        self._recent_timestamps.append(now)

        cache_entry = self._channel_cache.get(parsed.broadcaster_user_id)
        if not cache_entry:
            await self.refresh_channel_cache()
            cache_entry = self._channel_cache.get(parsed.broadcaster_user_id)

        if not cache_entry:
            return

        channel_id, stream_id = cache_entry

        db_msg = ChatMessage(
            channel_id=channel_id,
            stream_id=stream_id,
            twitch_message_id=parsed.twitch_message_id,
            chatter_user_id=parsed.chatter_user_id,
            chatter_user_login=parsed.chatter_user_login,
            chatter_user_name=parsed.chatter_user_name,
            message_text=parsed.message_text,
            message_type=parsed.message_type,
            emotes=parsed.emotes,
            badges=parsed.badges,
            color=parsed.color,
            is_cheer=parsed.is_cheer,
            bits=parsed.bits,
            sent_at=parsed.sent_at,
        )

        async with self._buffer_lock:
            self._buffer.append(db_msg)
            if len(self._buffer) >= 50:
                asyncio.create_task(self.flush_buffer())

    async def flush_buffer(self) -> None:
        """Flush buffered chat messages to PostgreSQL."""
        async with self._buffer_lock:
            if not self._buffer:
                return
            to_insert = list(self._buffer)
            self._buffer.clear()

        # Filter only messages for channels currently in _channel_cache
        valid_channel_ids = {chan_id for chan_id, _ in self._channel_cache.values()}
        to_insert_valid = [m for m in to_insert if m.channel_id in valid_channel_ids]
        if not to_insert_valid:
            return

        sessionmaker = get_sessionmaker()
        try:
            async with sessionmaker() as db:
                db.add_all(to_insert_valid)
                await db.commit()
                self.total_messages_persisted += len(to_insert_valid)
                logger.debug("chat_messages_persisted", count=len(to_insert_valid))
        except Exception as exc:
            logger.error("chat_flush_failed", count=len(to_insert_valid), error=str(exc))

    async def _periodic_flush(self) -> None:
        """Flush buffer every 1 second to ensure low-latency persistence."""
        while self.status == "running":
            await asyncio.sleep(1.0)
            await self.flush_buffer()

    async def sync_monitored_streams(self) -> None:
        """Background sync of live stream status and viewer counts from Twitch Helix."""
        sessionmaker = get_sessionmaker()
        async with sessionmaker() as db:
            acc_stmt = select(TwitchAccount).order_by(TwitchAccount.created_at.desc()).limit(1)
            acc_res = await db.execute(acc_stmt)
            account = acc_res.scalar_one_or_none()
            if not account:
                return

            try:
                token = await self.twitch_service.get_valid_token_for_account(account, db)
            except Exception:
                return

            chan_stmt = select(Channel).where(Channel.is_monitored.is_(True))
            chan_res = await db.execute(chan_stmt)
            channels = chan_res.scalars().all()

            now = datetime.now(UTC)
            for chan in channels:
                try:
                    stream_data = await self.twitch_service.get_stream_info(chan.twitch_channel_id, token)
                    if stream_data:
                        twitch_stream_id = stream_data["id"]
                        started_at = datetime.fromisoformat(stream_data["started_at"].replace("Z", "+00:00"))
                        if stream_data.get("title"):
                            chan.title = stream_data["title"]
                        if stream_data.get("game_name"):
                            chan.game_name = stream_data["game_name"]
                        if stream_data.get("game_id"):
                            chan.game_id = stream_data["game_id"]

                        st_stmt = select(Stream).where(Stream.twitch_stream_id == twitch_stream_id)
                        st_res = await db.execute(st_stmt)
                        stream = st_res.scalar_one_or_none()
                        if stream:
                            stream.title = stream_data.get("title", stream.title)
                            stream.viewer_count = stream_data.get("viewer_count", stream.viewer_count)
                            stream.game_id = stream_data.get("game_id", stream.game_id)
                            stream.game_name = stream_data.get("game_name", stream.game_name)
                            stream.is_live = True
                        else:
                            stream = Stream(
                                channel_id=chan.id,
                                twitch_stream_id=twitch_stream_id,
                                title=stream_data.get("title", "Live Stream"),
                                game_id=stream_data.get("game_id"),
                                game_name=stream_data.get("game_name"),
                                type=stream_data.get("type", "live"),
                                viewer_count=stream_data.get("viewer_count", 0),
                                started_at=started_at,
                                is_live=True,
                            )
                            db.add(stream)
                        await db.flush()
                        self._channel_cache[chan.twitch_channel_id] = (chan.id, stream.id)
                    else:
                        ended_stmt = select(Stream).where(Stream.channel_id == chan.id, Stream.is_live.is_(True))
                        ended_res = await db.execute(ended_stmt)
                        for st in ended_res.scalars().all():
                            st.is_live = False
                            st.ended_at = now
                        self._channel_cache[chan.twitch_channel_id] = (chan.id, None)
                except Exception as exc:
                    logger.debug("sync_channel_stream_failed", channel=chan.broadcaster_login, error=str(exc))

            await db.commit()

    async def _periodic_detection(self) -> None:
        """Periodically scan recent chat, compute metrics, sync streams, and detect viral moments."""
        from app.detectors.config import load_engine_config
        from app.detectors.moment_detector import MomentDetector
        from app.processors.window_aggregator import WindowAggregator
        from app.clips.generator import ClipGenerator
        from app.models.clips import Clip

        # Wait initial 5s to let collector establish connections
        await asyncio.sleep(5.0)

        cycle_count = 0
        while self.status == "running":
            cycle_count += 1
            # Sync live streams every ~60 seconds (every 3 cycles of 20s)
            if cycle_count % 3 == 1:
                try:
                    await self.sync_monitored_streams()
                except Exception as stream_err:
                    logger.debug("periodic_stream_sync_cycle_error", error=str(stream_err))

            try:
                now = datetime.now(UTC)
                start_time = now - timedelta(minutes=5)
                sessionmaker = get_sessionmaker()

                async with sessionmaker() as db:
                    cfg = await load_engine_config(db)
                    aggregator = WindowAggregator(config=cfg)
                    detector = MomentDetector(config=cfg, lookback_minutes=15)

                    chan_ids = list({cid for cid, _ in self._channel_cache.values()})
                    for cid in chan_ids:
                        try:
                            await aggregator.compute_range(
                                channel_id=cid,
                                start_time=start_time,
                                end_time=now,
                                db=db,
                            )
                            moments = await detector.detect_moments(channel_id=cid, db=db)

                            # Auto-generate clips for high-VMS moments if enabled
                            if cfg.auto_generate_clips and moments:
                                clip_gen = ClipGenerator()
                                for m in moments:
                                    if m.score and m.score.vms_score >= cfg.min_vms_score:
                                        existing_clip = (
                                            await db.execute(
                                                select(Clip).where(Clip.moment_id == m.id)
                                            )
                                        ).scalar_one_or_none()
                                        if not existing_clip:
                                            try:
                                                await clip_gen.create_clip_for_moment(
                                                    db=db,
                                                    moment_id=m.id,
                                                    lead_seconds=cfg.lead_seconds,
                                                    tail_seconds=cfg.tail_seconds,
                                                )
                                                logger.info("auto_clip_generated_for_moment", moment_id=str(m.id))
                                            except Exception as clip_err:
                                                logger.warning("auto_clip_failed", moment_id=str(m.id), error=str(clip_err))
                        except Exception as exc:
                            logger.debug(
                                "auto_detect_channel_failed",
                                channel_id=str(cid),
                                error=str(exc),
                            )
            except Exception as exc:
                logger.warning("periodic_detection_cycle_error", error=str(exc))

            await asyncio.sleep(20.0)

    def get_stats(self) -> dict[str, Any]:
        """Compute live telemetry metrics."""
        now = datetime.now(UTC)
        cutoff = now - timedelta(seconds=60)
        recent_count = sum(1 for ts in self._recent_timestamps if ts >= cutoff)
        mps = round(recent_count / 60.0, 2)

        if self.client.connected_at:
            conn_at = self.client.connected_at.isoformat()
        elif self.irc_client.connected_at:
            conn_at = self.irc_client.connected_at.isoformat()
        else:
            conn_at = None
        active_status = (
            "connected"
            if (self.client.status == "connected" or self.irc_client.status == "connected")
            else (self.client.status if self.status == "running" else self.status)
        )
        return {
            "status": active_status,
            "connected_at": conn_at,
            "monitored_channels": len(self._channel_cache),
            "total_messages_received": self.total_messages_received,
            "total_messages_persisted": self.total_messages_persisted,
            "messages_per_second": mps,
            "last_message_at": self.last_message_at.isoformat() if self.last_message_at else None,
        }

    async def simulate_message(
        self,
        broadcaster_user_id: str,
        chatter_login: str,
        chatter_name: str,
        text: str,
        emotes: list[dict[str, Any]] | None = None,
        db: AsyncSession | None = None,
    ) -> ChatMessage:
        """Inject a message directly for testing and algorithmic simulation."""
        now = datetime.now(UTC)
        cache_entry = self._channel_cache.get(broadcaster_user_id)
        if not cache_entry:
            await self.refresh_channel_cache(db=db)
            cache_entry = self._channel_cache.get(broadcaster_user_id)

        if not cache_entry:
            err_msg = f"No monitored channel found with broadcaster id {broadcaster_user_id}"
            raise ValueError(err_msg)

        channel_id, stream_id = cache_entry
        msg = ChatMessage(
            channel_id=channel_id,
            stream_id=stream_id,
            twitch_message_id=f"sim_{uuid.uuid4().hex[:12]}",
            chatter_user_id=f"user_{uuid.uuid4().hex[:8]}",
            chatter_user_login=chatter_login,
            chatter_user_name=chatter_name,
            message_text=text,
            message_type="text",
            emotes=emotes or [],
            badges=[],
            color="#9146FF",
            is_cheer=False,
            bits=0,
            sent_at=now,
        )

        if db:
            db.add(msg)
            await db.commit()
            await db.refresh(msg)
        else:
            sessionmaker = get_sessionmaker()
            async with sessionmaker() as session:
                session.add(msg)
                await session.commit()
                await session.refresh(msg)

        self.total_messages_received += 1
        self.total_messages_persisted += 1
        self.last_message_at = now
        self._recent_timestamps.append(now)
        return msg


# Global singleton manager instance
_manager: ChatIngestionManager | None = None


def get_ingestion_manager() -> ChatIngestionManager:
    global _manager
    if _manager is None:
        _manager = ChatIngestionManager()
    return _manager
