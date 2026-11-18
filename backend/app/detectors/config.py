"""Runtime configuration of the detection engine, loaded from ``system_settings``."""

from __future__ import annotations

from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.settings import SystemSetting


@dataclass(frozen=True)
class EngineConfig:
    min_z_score: float = 2.5
    min_vms_score: float = 70.0
    lead_seconds: int = 15
    tail_seconds: int = 20
    cooldown_seconds: int = 30
    auto_generate_clips: bool = False
    min_unique_chatters: int = 3
    min_messages_per_window: int = 5
    emotion_burst_ratio: float = 0.45


async def load_engine_config(db: AsyncSession) -> EngineConfig:
    """Read the persisted settings row; fall back to defaults when absent."""
    try:
        res = await db.execute(select(SystemSetting).limit(1))
        s = res.scalar_one_or_none()
    except Exception:
        s = None
    if not s:
        return EngineConfig()
    return EngineConfig(
        min_z_score=s.min_z_score,
        min_vms_score=s.min_vms_score,
        lead_seconds=s.lead_seconds,
        tail_seconds=s.tail_seconds,
        cooldown_seconds=s.cooldown_seconds,
        auto_generate_clips=s.auto_generate_clips,
        min_unique_chatters=s.min_unique_chatters,
        min_messages_per_window=s.min_messages_per_window,
        emotion_burst_ratio=s.emotion_burst_ratio,
    )
