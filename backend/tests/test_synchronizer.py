from datetime import UTC, datetime, timedelta

from app.clips.synchronizer import TemporalSynchronizer, ensure_utc


def test_temporal_synchronizer_standard() -> None:
    synchronizer = TemporalSynchronizer(
        default_latency_seconds=5.0,
        default_lead_seconds=15,
        default_tail_seconds=20,
    )
    start_time = datetime(2026, 11, 17, 12, 0, 0, tzinfo=UTC)
    # Peak at 12:10:00 (600 seconds into stream)
    peak_time = start_time + timedelta(seconds=600)

    timing = synchronizer.calculate_timing(
        stream_started_at=start_time,
        moment_peak_time=peak_time,
        moment_duration_seconds=30,
    )

    assert timing.stream_elapsed_seconds == 600
    # In-game event offset = 600 - 5 = 595
    assert timing.estimated_event_offset_seconds == 595
    # Start offset = 595 - 15 = 580
    assert timing.start_offset_seconds == 580
    # Duration = (595 + 20) - 580 = 35 seconds
    assert timing.duration_seconds == 35


def test_temporal_synchronizer_near_beginning() -> None:
    synchronizer = TemporalSynchronizer(
        default_latency_seconds=5.0,
        default_lead_seconds=15,
        default_tail_seconds=15,
    )
    start_time = datetime(2026, 11, 17, 12, 0, 0, tzinfo=UTC)
    # Peak at 12:00:03 (3 seconds into stream, less than latency)
    peak_time = start_time + timedelta(seconds=3)

    timing = synchronizer.calculate_timing(
        stream_started_at=start_time,
        moment_peak_time=peak_time,
    )

    assert timing.stream_elapsed_seconds == 3
    assert timing.estimated_event_offset_seconds == 0
    assert timing.start_offset_seconds == 0
    # Min clip duration clamp (10s)
    assert timing.duration_seconds >= 10


def test_temporal_synchronizer_duration_clamping() -> None:
    synchronizer = TemporalSynchronizer(
        min_clip_duration=10,
        max_clip_duration=60,
    )
    start_time = datetime(2026, 11, 17, 12, 0, 0, tzinfo=UTC)
    peak_time = start_time + timedelta(seconds=500)

    # Huge requested moment duration: 120s
    timing = synchronizer.calculate_timing(
        stream_started_at=start_time,
        moment_peak_time=peak_time,
        moment_duration_seconds=120,
    )
    assert timing.duration_seconds == 60


def test_ensure_utc_helper() -> None:
    naive = datetime(2026, 11, 17, 10, 0, 0)
    aware = ensure_utc(naive)
    assert aware.tzinfo == UTC
