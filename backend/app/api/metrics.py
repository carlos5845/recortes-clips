import uuid
from datetime import UTC, datetime, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_db
from app.detectors.config import load_engine_config
from app.models.twitch import Channel
from app.processors.window_aggregator import WindowAggregator
from app.schemas.metrics import ChatMetricResponse, ComputeMetricsRequest

router = APIRouter(prefix="/api/v1", tags=["metrics"])


def get_aggregator() -> WindowAggregator:
    return WindowAggregator()


@router.get("/channels/{channel_id}/metrics", response_model=list[ChatMetricResponse])
async def list_channel_metrics(
    channel_id: uuid.UUID,
    limit: Annotated[int, Query(ge=1, le=200)] = 60,
    db: AsyncSession = Depends(get_db),
    aggregator: WindowAggregator = Depends(get_aggregator),
) -> list[ChatMetricResponse]:
    """Fetch time-series aggregated metrics for plotting chat frequency and emotion spikes."""
    chan_stmt = select(Channel).where(Channel.id == channel_id)
    chan_res = await db.execute(chan_stmt)
    if not chan_res.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Channel not found")

    metrics = await aggregator.get_channel_metrics(
        channel_id=channel_id, db=db, limit=limit, only_anomalies=False
    )
    return [ChatMetricResponse.model_validate(m) for m in metrics]


@router.get("/channels/{channel_id}/anomalies", response_model=list[ChatMetricResponse])
async def list_channel_anomalies(
    channel_id: uuid.UUID,
    limit: Annotated[int, Query(ge=1, le=50)] = 20,
    db: AsyncSession = Depends(get_db),
    aggregator: WindowAggregator = Depends(get_aggregator),
) -> list[ChatMetricResponse]:
    """Retrieve statistical anomaly windows (Z-score >= 2.0)."""
    chan_stmt = select(Channel).where(Channel.id == channel_id)
    chan_res = await db.execute(chan_stmt)
    if not chan_res.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Channel not found")

    metrics = await aggregator.get_channel_metrics(
        channel_id=channel_id, db=db, limit=limit, only_anomalies=True
    )
    return [ChatMetricResponse.model_validate(m) for m in metrics]


@router.post(
    "/channels/{channel_id}/metrics/compute",
    response_model=list[ChatMetricResponse],
    status_code=status.HTTP_201_CREATED,
)
async def compute_channel_metrics(
    channel_id: uuid.UUID,
    payload: ComputeMetricsRequest,
    db: AsyncSession = Depends(get_db),
) -> list[ChatMetricResponse]:
    """Aggregate captured chat messages over the past N minutes into statistical metric buckets."""
    chan_stmt = select(Channel).where(Channel.id == channel_id)
    chan_res = await db.execute(chan_stmt)
    if not chan_res.scalar_one_or_none():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Channel not found")

    now = datetime.now(UTC)
    start_time = now - timedelta(minutes=payload.minutes_back)

    cfg = await load_engine_config(db)
    aggregator = WindowAggregator(window_size_seconds=payload.window_size_seconds, config=cfg)
    metrics = await aggregator.compute_range(
        channel_id=channel_id,
        start_time=start_time,
        end_time=now,
        db=db,
    )
    return [ChatMetricResponse.model_validate(m) for m in metrics]
