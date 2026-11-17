import os
from collections.abc import AsyncIterator

import pytest
from httpx import ASGITransport, AsyncClient

# Unreachable services by default: tests must never depend on real infrastructure.
os.environ.setdefault("DATABASE_URL", "postgresql+asyncpg://test:test@127.0.0.1:1/test")
os.environ.setdefault("REDIS_URL", "redis://127.0.0.1:1/0")
os.environ.setdefault("HEALTH_CHECK_TIMEOUT", "1")
os.environ.setdefault("CORS_ORIGINS", "http://localhost:3000")


@pytest.fixture(autouse=True)
async def reset_clients() -> AsyncIterator[None]:
    """Each test runs in its own event loop, so cached connections must not be shared."""
    from app.core import db, redis

    yield
    await db.dispose_engine()
    await redis.close_redis()
    db.get_engine.cache_clear()
    db.get_sessionmaker.cache_clear()
    redis.get_redis.cache_clear()


@pytest.fixture
async def client() -> AsyncIterator[AsyncClient]:
    from app.main import app

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
