from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime


def ensure_utc(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=UTC)
    return dt.astimezone(UTC)


@dataclass
class ClipTiming:
    stream_started_at: datetime
    moment_peak_time: datetime
    stream_elapsed_seconds: int
    estimated_event_offset_seconds: int
    start_offset_seconds: int
    duration_seconds: int
    latency_compensation_seconds: float
    lead_seconds: int
    tail_seconds: int


class TemporalSynchronizer:
    """
    Synchronizes chat event timestamps with video / VOD timeline.
    Compensates for broadcast ingestion & player delivery latency.
    """

    def __init__(
        self,
        default_latency_seconds: float = 4.5,
        default_lead_seconds: int = 25,
        default_tail_seconds: int = 35,
        min_clip_duration: int = 10,
        max_clip_duration: int = 60,
    ) -> None:
        self.default_latency_seconds = default_latency_seconds
        self.default_lead_seconds = default_lead_seconds
        self.default_tail_seconds = default_tail_seconds
        self.min_clip_duration = min_clip_duration
        self.max_clip_duration = max_clip_duration

    def calculate_timing(
        self,
        stream_started_at: datetime,
        moment_peak_time: datetime,
        moment_duration_seconds: int = 30,
        latency_seconds: float | None = None,
        lead_seconds: int | None = None,
        tail_seconds: int | None = None,
    ) -> ClipTiming:
        started_utc = ensure_utc(stream_started_at)
        peak_utc = ensure_utc(moment_peak_time)

        latency = latency_seconds if latency_seconds is not None else self.default_latency_seconds
        lead = lead_seconds if lead_seconds is not None else self.default_lead_seconds
        tail = tail_seconds if tail_seconds is not None else self.default_tail_seconds

        elapsed = max(0, int((peak_utc - started_utc).total_seconds()))

        # Compensate for chat reaction lag: event happened latency seconds before chat spike
        estimated_event_offset = max(0, int(elapsed - latency))

        # Start of clip gives lead seconds before the event
        start_offset = max(0, estimated_event_offset - lead)

        # Total duration spans from start_offset to event + tail
        # or bounded between min and max
        raw_duration = (estimated_event_offset + tail) - start_offset
        # Also account for moment's own detected anomaly span if larger
        if moment_duration_seconds > raw_duration:
            raw_duration = moment_duration_seconds

        duration = max(self.min_clip_duration, min(self.max_clip_duration, raw_duration))

        return ClipTiming(
            stream_started_at=started_utc,
            moment_peak_time=peak_utc,
            stream_elapsed_seconds=elapsed,
            estimated_event_offset_seconds=estimated_event_offset,
            start_offset_seconds=start_offset,
            duration_seconds=duration,
            latency_compensation_seconds=latency,
            lead_seconds=lead,
            tail_seconds=tail,
        )
