import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy.ext.asyncio import AsyncSession

from app.detectors.moment_detector import MomentDetector
from app.models.metrics import ChatMetric


async def test_detect_and_cluster_consecutive_windows(test_db: AsyncSession) -> None:
    channel_id = uuid.uuid4()
    now = datetime.now(UTC)

    # Insert 3 consecutive anomaly windows (00:00, 00:10, 00:20)
    for i in range(3):
        t_start = now - timedelta(seconds=(3 - i) * 10)
        t_end = t_start + timedelta(seconds=10)
        win = ChatMetric(
            channel_id=channel_id,
            window_start=t_start,
            window_end=t_end,
            window_size_seconds=10,
            message_count=30 + (i * 10),
            messages_per_second=3.0 + i,
            unique_chatters_count=20,
            user_participation_ratio=0.7,
            laugh_count=25 + i,
            hype_count=5,
            clip_request_count=2,
            z_score=4.0 + i,
            is_anomaly=True,
        )
        test_db.add(win)
    await test_db.commit()

    detector = MomentDetector(min_z_threshold=2.0)
    moments = await detector.detect_moments(channel_id=channel_id, db=test_db)

    # 3 consecutive windows within 30s must cluster into 1 single continuous moment!
    assert len(moments) == 1
    moment = moments[0]
    assert moment.total_messages == 30 + 40 + 50
    assert moment.primary_category == "laugh"
    assert moment.score is not None
    assert moment.score.vms_score > 60.0
    assert moment.score.classification in ("Excelente", "Extraordinario", "Muy interesante")
