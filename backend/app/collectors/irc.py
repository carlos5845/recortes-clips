import asyncio
from collections.abc import Callable, Coroutine
from datetime import UTC, datetime
from typing import Any

import websockets

from app.collectors.eventsub import ParsedChatMessage
from app.core.logging import get_logger

logger = get_logger(__name__)

TWITCH_IRC_WS_URL = "wss://irc-ws.chat.twitch.tv:443"
MessageHandler = Callable[[ParsedChatMessage], Coroutine[Any, Any, None]]


def parse_irc_tags(raw: str) -> dict[str, str]:
    tags: dict[str, str] = {}
    for part in raw.split(";"):
        if "=" in part:
            k, v = part.split("=", 1)
            tags[k] = v
    return tags


def parse_irc_privmsg(line: str) -> ParsedChatMessage | None:
    """Parse standard Twitch IRC PRIVMSG with tags into a ParsedChatMessage."""
    if not line.startswith("@") or " PRIVMSG #" not in line:
        return None

    try:
        parts = line[1:].split(" :", 1)
        if len(parts) != 2:
            return None
        tags_raw = parts[0]
        rest = parts[1]

        prefix_and_chan, message_text = rest.split(" :", 1)
        tags = parse_irc_tags(tags_raw)

        # Extract chatter login
        chatter_login = "anonymous"
        if "!" in prefix_and_chan:
            chatter_login = prefix_and_chan.split("!")[0]

        # Extract timestamp
        tmi_ts = tags.get("tmi-sent-ts")
        if tmi_ts:
            try:
                sent_at = datetime.fromtimestamp(int(tmi_ts) / 1000.0, tz=UTC)
            except Exception:
                sent_at = datetime.now(UTC)
        else:
            sent_at = datetime.now(UTC)

        room_id = tags.get("room-id", "")
        msg_id = tags.get("id", f"irc_{int(sent_at.timestamp())}")
        display_name = tags.get("display-name") or chatter_login
        color = tags.get("color")
        bits = int(tags.get("bits", 0)) if tags.get("bits") else 0

        # Parse emotes if present
        emotes_str = tags.get("emotes", "")
        emotes: list[dict[str, Any]] = []
        if emotes_str:
            for emote_group in emotes_str.split("/"):
                if ":" in emote_group:
                    e_id, ranges = emote_group.split(":", 1)
                    emotes.append({"id": e_id, "text": ""})

        return ParsedChatMessage(
            twitch_message_id=msg_id,
            broadcaster_user_id=room_id,
            chatter_user_id=tags.get("user-id", ""),
            chatter_user_login=chatter_login,
            chatter_user_name=display_name,
            message_text=message_text,
            message_type="text",
            emotes=emotes,
            badges=[],
            color=color,
            is_cheer=bits > 0,
            bits=bits,
            sent_at=sent_at,
        )
    except Exception as exc:
        logger.debug("irc_parse_error", error=str(exc), line=line[:60])
        return None


class TwitchIRCClient:
    """Connects to Twitch IRC via WebSocket to ingest chat messages with zero latency."""

    def __init__(
        self,
        on_message: MessageHandler,
        channels: list[str] | None = None,
        ws_url: str = TWITCH_IRC_WS_URL,
    ) -> None:
        self.on_message = on_message
        self.channels: set[str] = {c.lower() for c in (channels or [])}
        self.ws_url = ws_url
        self._ws: Any = None
        self._is_running = False
        self.status = "disconnected"
        self.connected_at: datetime | None = None

    def update_channels(self, channels: list[str]) -> None:
        new_set = {c.lower() for c in channels}
        to_join = new_set - self.channels
        to_part = self.channels - new_set
        self.channels = new_set

        if self._ws and self.status == "connected":
            for ch in to_join:
                asyncio.create_task(self._send_raw(f"JOIN #{ch}"))
            for ch in to_part:
                asyncio.create_task(self._send_raw(f"PART #{ch}"))

    async def _send_raw(self, line: str) -> None:
        if self._ws:
            try:
                await self._ws.send(line)
            except Exception as exc:
                logger.warning("irc_send_error", line=line, error=str(exc))

    async def start(self) -> None:
        self._is_running = True
        backoff = 1

        while self._is_running:
            try:
                self.status = "connecting"
                logger.info("irc_connecting", url=self.ws_url)
                async with websockets.connect(self.ws_url, ping_interval=30, ping_timeout=20) as ws:
                    self._ws = ws
                    self.status = "connected"
                    self.connected_at = datetime.now(UTC)
                    backoff = 1
                    logger.info("irc_connected")

                    # Request capabilities & authenticate anonymously
                    await ws.send("CAP REQ :twitch.tv/tags twitch.tv/commands twitch.tv/membership")
                    await ws.send("PASS SCHMOOPIIE")
                    await ws.send("NICK justinfan12345")

                    # Join all monitored channels
                    for chan in self.channels:
                        await ws.send(f"JOIN #{chan}")
                        logger.info("irc_joined_channel", channel=chan)

                    while self._is_running:
                        raw = await ws.recv()
                        text = raw if isinstance(raw, str) else raw.decode("utf-8")
                        lines = text.strip().split("\r\n")

                        for line in lines:
                            if line.startswith("PING"):
                                await ws.send("PONG :tmi.twitch.tv")
                                continue

                            parsed = parse_irc_privmsg(line)
                            if parsed:
                                await self.on_message(parsed)

            except asyncio.CancelledError:
                logger.info("irc_listener_cancelled")
                self.status = "disconnected"
                break
            except Exception as exc:
                self.status = "reconnecting"
                logger.warning("irc_connection_error", error=str(exc), retry_in=backoff)
                if not self._is_running:
                    break
                await asyncio.sleep(backoff)
                backoff = min(backoff * 2, 30)

        self.status = "disconnected"
        self._ws = None

    def stop(self) -> None:
        self._is_running = False
        self.status = "disconnected"
