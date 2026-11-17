from app.core.logging import get_logger
from app.workers.celery_app import celery_app

logger = get_logger(__name__)


@celery_app.task(name="app.workers.tasks.ping")
def ping() -> str:
    """Smoke-test task to verify the broker and the worker are connected."""
    logger.info("ping_received")
    return "pong"
