import os
from collections.abc import AsyncIterator

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.db import get_db
from app.models.base import Base

# Unreachable services by default: tests must never depend on real infrastructure.
os.environ.setdefault("DATABASE_URL", "postgresql+asyncpg://test:test@127.0.0.1:1/test")
os.environ.setdefault("REDIS_URL", "redis://127.0.0.1:1/0")
os.environ.setdefault("HEALTH_CHECK_TIMEOUT", "1")
os.environ.setdefault("CORS_ORIGINS", "http://localhost:3000")


@pytest.fixture
async def test_db() -> AsyncIterator[AsyncSession]:
    """In-memory SQLite database for testing database models and API routes."""
    engine = create_async_engine("sqlite+aiosqlite:///:memory:", echo=False)
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    sessionmaker = async_sessionmaker(engine, expire_on_commit=False, class_=AsyncSession)
    async with sessionmaker() as session:
        yield session

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
    await engine.dispose()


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
async def client(test_db: AsyncSession) -> AsyncIterator[AsyncClient]:
    from app.main import app

    app.dependency_overrides[get_db] = lambda: test_db
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac
    app.dependency_overrides.clear()
