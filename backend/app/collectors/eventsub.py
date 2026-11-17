import asyncio
import json
from collections.abc import Callable, Coroutine
from datetime import UTC, datetime
from typing import Any

import websockets

from app.core.logging import get_logger

logger = get_logger(__name__)

TWITCH_EVENTSUB_WS_URL = "wss://eventsub.wss.twitch.tv/ws"


class ParsedChatMessage:
    def __init__(
        self,
        twitch_message_id: str,
        broadcaster_user_id: str,
        chatter_user_id: str,
        chatter_user_login: str,
        chatter_user_name: str,
        message_text: str,
        message_type: str,
        emotes: list[dict[str, Any]],
        badges: list[dict[str, Any]],
        color: str | None,
        is_cheer: bool,
        bits: int,
        sent_at: datetime,
    ) -> None:
        self.twitch_message_id = twitch_message_id
        self.broadcaster_user_id = broadcaster_user_id
        self.chatter_user_id = chatter_user_id
        self.chatter_user_login = chatter_user_login
        self.chatter_user_name = chatter_user_name
        self.message_text = message_text
        self.message_type = message_type
        self.emotes = emotes
        self.badges = badges
        self.color = color
        self.is_cheer = is_cheer
        self.bits = bits
        self.sent_at = sent_at

    def to_dict(self) -> dict[str, Any]:
        return {
            "twitch_message_id": self.twitch_message_id,
            "broadcaster_user_id": self.broadcaster_user_id,
            "chatter_user_id": self.chatter_user_id,
            "chatter_user_login": self.chatter_user_login,
            "chatter_user_name": self.chatter_user_name,
            "message_text": self.message_text,
            "message_type": self.message_type,
            "emotes": self.emotes,
            "badges": self.badges,
            "color": self.color,
            "is_cheer": self.is_cheer,
            "bits": self.bits,
            "sent_at": self.sent_at.isoformat(),
        }


def parse_eventsub_chat_message(
    payload: dict[str, Any], metadata: dict[str, Any]
) -> ParsedChatMessage:
    """Extract and normalize chat message data from Twitch EventSub notification payload."""
    event = payload.get("event", {})
    message_data = event.get("message", {})

    message_text = message_data.get("text", "")
    fragments = message_data.get("fragments", [])

    # Extract emotes
    emotes: list[dict[str, Any]] = []
    for frag in fragments:
        if frag.get("type") == "emote":
            emote_info = frag.get("emote", {})
            emotes.append(
                {
                    "id": emote_info.get("id"),
                    "text": frag.get("text"),
                    "owner_id": emote_info.get("owner_id"),
                }
            )

    cheer_data = event.get("cheer")
    is_cheer = bool(cheer_data)
    bits = cheer_data.get("bits", 0) if cheer_data else 0

    # Parse timestamp
    timestamp_raw = metadata.get("message_timestamp")
    if timestamp_raw:
        try:
            sent_at = datetime.fromisoformat(timestamp_raw.replace("Z", "+00:00"))
        except ValueError:
            sent_at = datetime.now(UTC)
    else:
        sent_at = datetime.now(UTC)

    return ParsedChatMessage(
        twitch_message_id=event.get("message_id", f"msg_{int(sent_at.timestamp())}"),
        broadcaster_user_id=event.get("broadcaster_user_id", ""),
        chatter_user_id=event.get("chatter_user_id", ""),
        chatter_user_login=event.get("chatter_user_login", "anonymous"),
        chatter_user_name=event.get("chatter_user_name", "Anonymous"),
        message_text=message_text,
        message_type=event.get("message_type", "text"),
        emotes=emotes,
        badges=event.get("badges", []),
        color=event.get("color"),
        is_cheer=is_cheer,
        bits=bits,
        sent_at=sent_at,
    )


MessageHandler = Callable[[ParsedChatMessage], Coroutine[Any, Any, None]]
SessionWelcomeHandler = Callable[[str], Coroutine[Any, Any, None]]


class EventSubClient:
    """Manages resilient WebSocket connection to Twitch EventSub."""

    def __init__(
        self,
        on_message: MessageHandler,
        on_session_welcome: SessionWelcomeHandler | None = None,
        ws_url: str = TWITCH_EVENTSUB_WS_URL,
    ) -> None:
        self.on_message = on_message
        self.on_session_welcome = on_session_welcome
        self.ws_url = ws_url
        self.session_id: str | None = None
        self._is_running = False
        self._reconnect_url: str | None = None
        self.messages_count = 0
        self.last_message_at: datetime | None = None
        self.connected_at: datetime | None = None
        self.status: str = "disconnected"

    async def start(self) -> None:
        """Start listening loop with auto-reconnect and backoff."""
        self._is_running = True
        backoff = 1

        while self._is_running:
            url = self._reconnect_url or self.ws_url
            self._reconnect_url = None
            try:
                self.status = "connecting"
                logger.info("eventsub_connecting", url=url)
                async with websockets.connect(url, ping_interval=20, ping_timeout=20) as ws:
                    self.status = "connected"
                    self.connected_at = datetime.now(UTC)
                    backoff = 1
                    logger.info("eventsub_connected")

                    while self._is_running:
                        raw = await ws.recv()
                        await self._handle_frame(raw)

            except asyncio.CancelledError:
                logger.info("eventsub_listener_cancelled")
                self.status = "disconnected"
                break
            except Exception as exc:
                self.status = "reconnecting"
                logger.warning("eventsub_connection_lost", error=str(exc), next_retry_in=backoff)
                if not self._is_running:
                    break
                await asyncio.sleep(backoff)
                backoff = min(backoff * 2, 60)

        self.status = "disconnected"

    def stop(self) -> None:
        """Stop the listener loop."""
        self._is_running = False
        self.status = "disconnected"

    async def _handle_frame(self, raw_message: str | bytes) -> None:
        """Process incoming Twitch EventSub WebSocket frame."""
        try:
            payload = json.loads(raw_message)
        except Exception:
            return

        metadata = payload.get("metadata", {})
        msg_type = metadata.get("message_type")

        if msg_type == "session_welcome":
            session = payload.get("payload", {}).get("session", {})
            self.session_id = session.get("id")
            logger.info("eventsub_session_welcome", session_id=self.session_id)
            if self.on_session_welcome and self.session_id:
                await self.on_session_welcome(self.session_id)

        elif msg_type == "session_keepalive":
            logger.debug("eventsub_keepalive_received")

        elif msg_type == "session_reconnect":
            reconnect_url = payload.get("payload", {}).get("session", {}).get("reconnect_url")
            if reconnect_url:
                logger.info("eventsub_reconnect_requested", reconnect_url=reconnect_url)
                self._reconnect_url = reconnect_url

        elif msg_type == "notification":
            sub_type = payload.get("payload", {}).get("subscription", {}).get("type")
            if sub_type == "channel.chat.message":
                event_payload = payload.get("payload", {})
                parsed = parse_eventsub_chat_message(event_payload, metadata)
                self.messages_count += 1
                self.last_message_at = datetime.now(UTC)
                await self.on_message(parsed)
