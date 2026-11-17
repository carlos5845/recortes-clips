from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.benchmark import router as benchmark_router
from app.api.chat import router as chat_router
from app.api.clips import router as clips_router
from app.api.dashboard import router as dashboard_router
from app.api.health import router as health_router
from app.api.metrics import router as metrics_router
from app.api.moments import router as moments_router
from app.api.twitch import router as twitch_router
from app.core.config import get_settings
from app.core.db import dispose_engine
from app.core.logging import configure_logging, get_logger
from app.core.redis import close_redis


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    logger = get_logger(__name__)
    logger.info("startup", environment=get_settings().environment)
    yield
    await dispose_engine()
    await close_redis()
    logger.info("shutdown")


def create_app() -> FastAPI:
    settings = get_settings()
    configure_logging(settings.log_level, json_logs=settings.environment == "production")

    app = FastAPI(title=settings.app_name, lifespan=lifespan)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    app.include_router(health_router)
    app.include_router(twitch_router)
    app.include_router(chat_router)
    app.include_router(metrics_router)
    app.include_router(moments_router)
    app.include_router(clips_router)
    app.include_router(dashboard_router)
    app.include_router(benchmark_router)
    return app


app = create_app()
