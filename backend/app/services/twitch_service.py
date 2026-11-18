import urllib.parse
from typing import Any

import httpx

from app.core.config import get_settings
from app.core.logging import get_logger
from app.core.security import generate_oauth_state

logger = get_logger(__name__)

TWITCH_AUTH_BASE = "https://id.twitch.tv/oauth2"
TWITCH_HELIX_BASE = "https://api.twitch.tv/helix"


class TwitchAPIError(Exception):
    """Raised when a call to the Twitch API fails."""

    def __init__(self, message: str, status_code: int | None = None, response_body: Any = None):
        super().__init__(message)
        self.status_code = status_code
        self.response_body = response_body


class TwitchAuthError(TwitchAPIError):
    """Raised when authentication or token operations with Twitch fail."""


class TwitchService:
    def __init__(self, http_client: httpx.AsyncClient | None = None) -> None:
        self.settings = get_settings()
        self._client = http_client

    async def _get_client(self) -> httpx.AsyncClient:
        if self._client is not None:
            return self._client
        return httpx.AsyncClient(timeout=10.0)

    def get_authorization_url(self, state: str | None = None) -> tuple[str, str]:
        """Generate Twitch OAuth authorization URL and CSRF state."""
        state = state or generate_oauth_state()
        params = {
            "client_id": self.settings.twitch_client_id,
            "redirect_uri": self.settings.twitch_redirect_uri,
            "response_type": "code",
            "scope": self.settings.twitch_scopes,
            "state": state,
            "force_verify": "true",
        }
        url = f"{TWITCH_AUTH_BASE}/authorize?{urllib.parse.urlencode(params)}"
        return url, state

    async def exchange_code(self, code: str) -> dict[str, Any]:
        """Exchange an authorization code for access and refresh tokens."""
        client = await self._get_client()
        data = {
            "client_id": self.settings.twitch_client_id,
            "client_secret": self.settings.twitch_client_secret.get_secret_value(),
            "code": code,
            "grant_type": "authorization_code",
            "redirect_uri": self.settings.twitch_redirect_uri,
        }
        try:
            res = await client.post(f"{TWITCH_AUTH_BASE}/token", data=data)
        except Exception as exc:
            raise TwitchAuthError(f"Network error exchanging code: {exc}") from exc

        if res.status_code != 200:
            logger.error("twitch_token_exchange_failed", status=res.status_code, text=res.text)
            raise TwitchAuthError("Failed to exchange code for tokens", res.status_code, res.text)

        return res.json()  # type: ignore[no-any-return]

    async def refresh_access_token(self, refresh_token: str) -> dict[str, Any]:
        """Refresh an expired access token."""
        client = await self._get_client()
        data = {
            "client_id": self.settings.twitch_client_id,
            "client_secret": self.settings.twitch_client_secret.get_secret_value(),
            "grant_type": "refresh_token",
            "refresh_token": refresh_token,
        }
        try:
            res = await client.post(f"{TWITCH_AUTH_BASE}/token", data=data)
        except Exception as exc:
            raise TwitchAuthError(f"Network error refreshing token: {exc}") from exc

        if res.status_code != 200:
            logger.error("twitch_token_refresh_failed", status=res.status_code, text=res.text)
            raise TwitchAuthError("Failed to refresh Twitch token", res.status_code, res.text)

        return res.json()  # type: ignore[no-any-return]

    async def get_valid_token_for_account(
        self, account: Any, db: Any, force_refresh: bool = False
    ) -> str:
        """
        Return a valid access token for the given TwitchAccount.
        If the token is expired or within 5 minutes of expiring (or force_refresh=True),
        refresh it automatically via Twitch OAuth and persist the new credentials to the DB.
        """
        from datetime import UTC, datetime, timedelta
        from app.core.security import decrypt_token, encrypt_token

        now = datetime.now(UTC)
        is_expired = force_refresh
        if not is_expired:
            try:
                token_expires_at = account.token_expires_at
                if token_expires_at.tzinfo is None:
                    token_expires_at = token_expires_at.replace(tzinfo=UTC)
                is_expired = token_expires_at <= now + timedelta(minutes=5)
            except Exception:
                is_expired = True

        if not is_expired:
            try:
                return decrypt_token(account.access_token_enc)
            except Exception:
                is_expired = True

        try:
            refresh_token = decrypt_token(account.refresh_token_enc)
            tokens = await self.refresh_access_token(refresh_token)
            new_access_token = tokens["access_token"]
            account.access_token_enc = encrypt_token(new_access_token)
            if "refresh_token" in tokens and tokens["refresh_token"]:
                account.refresh_token_enc = encrypt_token(tokens["refresh_token"])
            expires_in = tokens.get("expires_in", 14400)
            account.token_expires_at = now + timedelta(seconds=expires_in)
            await db.commit()
            await db.refresh(account)
            logger.info("twitch_token_refreshed_successfully", account_id=str(account.id))
            return new_access_token
        except Exception as exc:
            logger.error("twitch_token_refresh_failed", account_id=str(account.id), error=str(exc))
            # Fallback to current token in case of transient refresh issue
            return decrypt_token(account.access_token_enc)

    async def revoke_token(self, token: str) -> bool:
        """Revoke an active access or refresh token."""
        client = await self._get_client()
        data = {
            "client_id": self.settings.twitch_client_id,
            "token": token,
        }
        try:
            res = await client.post(f"{TWITCH_AUTH_BASE}/revoke", data=data)
            return res.status_code == 200
        except Exception as exc:
            logger.warning("twitch_revoke_token_failed", error=str(exc))
            return False

    async def get_user_info(self, access_token: str) -> dict[str, Any]:
        """Fetch the authenticated Twitch user profile."""
        client = await self._get_client()
        headers = {
            "Client-Id": self.settings.twitch_client_id,
            "Authorization": f"Bearer {access_token}",
        }
        try:
            res = await client.get(f"{TWITCH_HELIX_BASE}/users", headers=headers)
        except Exception as exc:
            raise TwitchAPIError(f"Network error fetching user info: {exc}") from exc

        if res.status_code != 200:
            logger.error("twitch_get_user_failed", status=res.status_code, text=res.text)
            raise TwitchAPIError("Failed to get user info from Twitch", res.status_code, res.text)

        data = res.json().get("data", [])
        if not data:
            raise TwitchAPIError("Twitch returned empty user list", 404)
        return data[0]  # type: ignore[no-any-return]

    async def get_channel_info(
        self, broadcaster_id: str, access_token: str
    ) -> dict[str, Any] | None:
        """Fetch channel details (title, current category/game) from Twitch Helix."""
        client = await self._get_client()
        headers = {
            "Client-Id": self.settings.twitch_client_id,
            "Authorization": f"Bearer {access_token}",
        }
        try:
            res = await client.get(
                f"{TWITCH_HELIX_BASE}/channels",
                headers=headers,
                params={"broadcaster_id": broadcaster_id},
            )
        except Exception as exc:
            raise TwitchAPIError(f"Network error fetching channel info: {exc}") from exc

        if res.status_code != 200:
            logger.error("twitch_get_channel_failed", status=res.status_code, text=res.text)
            raise TwitchAPIError(
                "Failed to get channel info from Twitch", res.status_code, res.text
            )

        data = res.json().get("data", [])
        return data[0] if data else None

    async def get_stream_info(
        self, broadcaster_id: str, access_token: str
    ) -> dict[str, Any] | None:
        """Fetch live stream status. Accepts either numeric user_id or username login. Returns None if offline."""
        client = await self._get_client()
        headers = {
            "Client-Id": self.settings.twitch_client_id,
            "Authorization": f"Bearer {access_token}",
        }
        param_key = "user_id" if str(broadcaster_id).isdigit() else "user_login"
        try:
            res = await client.get(
                f"{TWITCH_HELIX_BASE}/streams",
                headers=headers,
                params={param_key: broadcaster_id},
            )
        except Exception as exc:
            raise TwitchAPIError(f"Network error fetching stream info: {exc}") from exc

        if res.status_code != 200:
            logger.error("twitch_get_stream_failed", status=res.status_code, text=res.text)
            raise TwitchAPIError("Failed to get stream info from Twitch", res.status_code, res.text)

        data = res.json().get("data", [])
        return data[0] if data else None

    @staticmethod
    def clean_channel_login(raw: str) -> str:
        """Extract clean Twitch username from raw input (supports plain login or full URL)."""
        clean = raw.strip()
        if "twitch.tv/" in clean:
            clean = clean.split("twitch.tv/")[-1].split("?")[0].split("/")[0]
        return clean.strip("@/ ").lower()

    async def get_user_by_login(
        self, login: str, access_token: str
    ) -> dict[str, Any] | None:
        """Fetch Twitch user profile by username / login."""
        client = await self._get_client()
        headers = {
            "Client-Id": self.settings.twitch_client_id,
            "Authorization": f"Bearer {access_token}",
        }
        try:
            res = await client.get(
                f"{TWITCH_HELIX_BASE}/users",
                headers=headers,
                params={"login": login},
            )
        except Exception as exc:
            raise TwitchAPIError(f"Network error fetching user by login: {exc}") from exc

        if res.status_code != 200:
            logger.error("twitch_get_user_by_login_failed", status=res.status_code, text=res.text)
            raise TwitchAPIError(
                "Failed to get user by login from Twitch", res.status_code, res.text
            )

        data = res.json().get("data", [])
        return data[0] if data else None

    async def create_chat_eventsub_subscription(
        self,
        session_id: str,
        broadcaster_user_id: str,
        user_user_id: str,
        access_token: str,
    ) -> dict[str, Any]:
        """Create a channel.chat.message EventSub subscription bound to a WebSocket session."""
        client = await self._get_client()
        headers = {
            "Client-Id": self.settings.twitch_client_id,
            "Authorization": f"Bearer {access_token}",
            "Content-Type": "application/json",
        }
        body = {
            "type": "channel.chat.message",
            "version": "1",
            "condition": {
                "broadcaster_user_id": broadcaster_user_id,
                "user_id": user_user_id,
            },
            "transport": {
                "method": "websocket",
                "session_id": session_id,
            },
        }
        try:
            res = await client.post(
                f"{TWITCH_HELIX_BASE}/eventsub/subscriptions",
                headers=headers,
                json=body,
            )
        except Exception as exc:
            raise TwitchAPIError(f"Network error creating EventSub subscription: {exc}") from exc

        if res.status_code not in (200, 202):
            logger.error("eventsub_sub_failed", status=res.status_code, body=res.text)
            raise TwitchAPIError(
                "Failed to subscribe to chat eventsub", res.status_code, res.text
            )

        return res.json()  # type: ignore[no-any-return]

    async def create_stream_clip(
        self, broadcaster_id: str, access_token: str
    ) -> dict[str, Any]:
        """Create a live clip on Twitch using Helix Clips API."""
        client = await self._get_client()
        headers = {
            "Client-Id": self.settings.twitch_client_id,
            "Authorization": f"Bearer {access_token}",
        }
        try:
            res = await client.post(
                f"{TWITCH_HELIX_BASE}/clips",
                headers=headers,
                params={"broadcaster_id": broadcaster_id},
            )
        except Exception as exc:
            raise TwitchAPIError(f"Network error creating clip: {exc}") from exc

        if res.status_code not in (200, 202):
            logger.error("twitch_create_clip_failed", status=res.status_code, text=res.text)
            raise TwitchAPIError("Failed to create clip on Twitch", res.status_code, res.text)

        data = res.json().get("data", [])
        if not data:
            raise TwitchAPIError("Twitch returned empty clip data", 500)
        return data[0]  # type: ignore[no-any-return]
