from functools import lru_cache
from pathlib import Path

from pydantic import SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]
ROOT_DIR = BACKEND_DIR.parent


class Settings(BaseSettings):
    """Centralized configuration. Values are read from environment variables or `.env`."""

    model_config = SettingsConfigDict(
        env_file=(ROOT_DIR / ".env", BACKEND_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "twitch-clips-ai"
    environment: str = "development"
    log_level: str = "INFO"
    cors_origins: str = "http://localhost:3000"
    frontend_url: str = "http://localhost:3000"

    database_url: str
    redis_url: str

    token_encryption_key: SecretStr = SecretStr("twitch-clips-ai-dev-secret-key-32chars-minimum!!")

    twitch_client_id: str = ""
    twitch_client_secret: SecretStr = SecretStr("")
    twitch_redirect_uri: str = "http://localhost:8000/api/v1/auth/twitch/callback"
    twitch_scopes: str = (
        "user:read:email user:read:chat channel:bot channel:read:subscriptions clips:edit"
    )

    health_check_timeout: float = 2.0

    @property
    def twitch_scope_list(self) -> list[str]:
        return [scope.strip() for scope in self.twitch_scopes.split(" ") if scope.strip()]

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    @property
    def sync_database_url(self) -> str:
        """URL with a synchronous driver (psycopg), used by tools that do not support asyncio."""
        return self.database_url.replace("+asyncpg", "+psycopg")


@lru_cache
def get_settings() -> Settings:
    return Settings()  # type: ignore[call-arg]
