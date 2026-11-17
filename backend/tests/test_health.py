import pytest
from httpx import AsyncClient
from pydantic import ValidationError

from app.core import db, redis
from app.core.config import Settings


async def _ok() -> None:
    return None


async def test_health_ok(client: AsyncClient, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(db, "check_database", _ok)
    monkeypatch.setattr(redis, "check_redis", _ok)

    response = await client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "db": "ok", "redis": "ok"}


async def test_health_reports_unreachable_dependencies(client: AsyncClient) -> None:
    response = await client.get("/health")

    assert response.status_code == 200
    assert response.json() == {"status": "degraded", "db": "error", "redis": "error"}


async def test_health_reports_only_redis_down(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(db, "check_database", _ok)

    response = await client.get("/health")

    assert response.json() == {"status": "degraded", "db": "ok", "redis": "error"}


async def test_cors_allows_frontend_origin(client: AsyncClient) -> None:
    response = await client.options(
        "/health",
        headers={"Origin": "http://localhost:3000", "Access-Control-Request-Method": "GET"},
    )

    assert response.headers["access-control-allow-origin"] == "http://localhost:3000"


def test_settings_fail_without_required_variables(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("DATABASE_URL", raising=False)
    monkeypatch.delenv("REDIS_URL", raising=False)

    with pytest.raises(ValidationError) as exc_info:
        Settings(_env_file=None)  # type: ignore[call-arg]

    missing = {error["loc"][0] for error in exc_info.value.errors()}
    assert missing == {"database_url", "redis_url"}
