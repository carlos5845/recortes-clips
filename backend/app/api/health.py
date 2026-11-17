import asyncio
from collections.abc import Awaitable, Callable

from fastapi import APIRouter

from app.core import db, redis
from app.core.config import get_settings
from app.core.logging import get_logger

router = APIRouter(tags=["health"])
logger = get_logger(__name__)


async def _run_check(name: str, check: Callable[[], Awaitable[None]]) -> str:
    try:
        await asyncio.wait_for(check(), timeout=get_settings().health_check_timeout)
    except Exception as exc:  # noqa: BLE001 - any failure means the dependency is unhealthy
        logger.warning("health_check_failed", dependency=name, error=repr(exc))
        return "error"
    return "ok"


@router.get("/health")
async def health() -> dict[str, str]:
    db_status, redis_status = await asyncio.gather(
        _run_check("db", db.check_database),
        _run_check("redis", redis.check_redis),
    )
    status = "ok" if db_status == redis_status == "ok" else "degraded"
    return {"status": status, "db": db_status, "redis": redis_status}
