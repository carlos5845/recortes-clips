from functools import lru_cache

from redis.asyncio import Redis

from app.core.config import get_settings


@lru_cache
def get_redis() -> Redis:
    settings = get_settings()
    return Redis.from_url(
        settings.redis_url,
        decode_responses=True,
        socket_connect_timeout=settings.health_check_timeout,
        socket_timeout=settings.health_check_timeout,
    )


async def check_redis() -> None:
    """Raise an exception if Redis is not reachable."""
    await get_redis().ping()


async def close_redis() -> None:
    if get_redis.cache_info().currsize:
        await get_redis().aclose()
