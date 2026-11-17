import asyncio
import uuid

from app.core.db import get_sessionmaker
from app.core.logging import get_logger
from app.workers.celery_app import celery_app

logger = get_logger(__name__)


@celery_app.task(name="app.workers.tasks.ping")
def ping() -> str:
    """Smoke-test task to verify the broker and the worker are connected."""
    logger.info("ping_received")
    return "pong"


@celery_app.task(name="app.workers.tasks.generate_clip")
def generate_clip_task(moment_id_str: str, custom_title: str | None = None) -> dict[str, str]:
    """Background task to generate a clip from a detected moment."""
    from app.clips.generator import ClipGenerator

    async def _async_generate() -> dict[str, str]:
        moment_id = uuid.UUID(moment_id_str)
        session_factory = get_sessionmaker()
        generator = ClipGenerator()

        async with session_factory() as session:
            clip = await generator.create_clip_for_moment(
                db=session,
                moment_id=moment_id,
                custom_title=custom_title,
            )
            return {
                "clip_id": str(clip.id),
                "title": clip.title,
                "url": clip.url,
                "status": clip.status,
            }

    try:
        result = asyncio.run(_async_generate())
        logger.info("clip_generated_successfully", clip_id=result["clip_id"])
        return result
    except Exception as exc:
        logger.error("generate_clip_task_failed", error=str(exc))
        raise exc
