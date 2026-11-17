import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.chat import ChatMessage
from app.models.twitch import Channel, TwitchAccount
from app.processors.window_aggregator import WindowAggregator


async def test_aggregate_window(test_db: AsyncSession) -> None:
    account = TwitchAccount(
        twitch_user_id="b_123",
        twitch_login="streamer123",
        display_name="Streamer123",
        access_token_enc="enc_a",
        refresh_token_enc="enc_r",
        token_expires_at=datetime.now(UTC),
        scopes=[],
    )
    test_db.add(account)
    await test_db.flush()

    channel = Channel(
        twitch_account_id=account.id,
        twitch_channel_id="b_123",
        broadcaster_login="streamer123",
        broadcaster_name="Streamer123",
        is_monitored=True,
    )
    test_db.add(channel)
    await test_db.commit()

    now = datetime.now(UTC)
    w_start = now - timedelta(seconds=10)
    w_end = now

    # Add 4 messages in the window (2 laughing, 1 hype, 1 neutral)
    msgs = [
        ChatMessage(
            channel_id=channel.id,
            twitch_message_id=f"msg_{i}",
            chatter_user_id=f"user_{i}",
            chatter_user_login=f"user_{i}",
            chatter_user_name=f"User {i}",
            message_text="JAJAJAJA" if i < 2 else ("POGGERS" if i == 2 else "hello"),
            sent_at=w_start + timedelta(seconds=i * 2),
        )
        for i in range(4)
    ]
    test_db.add_all(msgs)
    await test_db.commit()

    aggregator = WindowAggregator(window_size_seconds=10)
    metric = await aggregator.aggregate_window(
        channel_id=channel.id,
        window_start=w_start,
        window_end=w_end,
        db=test_db,
    )

    assert metric.message_count == 4
    assert metric.unique_chatters_count == 4
    assert metric.laugh_count == 2
    assert metric.hype_count == 1
    assert metric.clip_request_count == 0
    assert metric.messages_per_second == 0.4


async def test_anomaly_detection_spike(test_db: AsyncSession) -> None:
    channel_id = uuid.uuid4()
    now = datetime.now(UTC)

    # Pre-populate historical baseline with low activity (avg ~2 msgs per window)
    from app.models.metrics import ChatMetric

    for i in range(10):
        t_start = now - timedelta(minutes=15) + timedelta(seconds=i * 10)
        test_db.add(
            ChatMetric(
                channel_id=channel_id,
                window_start=t_start,
                window_end=t_start + timedelta(seconds=10),
                window_size_seconds=10,
                message_count=2,
            )
        )
    await test_db.commit()

    # Now create a massive spike window with 25 messages
    w_start = now - timedelta(seconds=10)
    w_end = now
    spike_msgs = [
        ChatMessage(
            channel_id=channel_id,
            twitch_message_id=f"spike_{i}",
            chatter_user_id=f"viewer_{i}",
            chatter_user_login=f"viewer_{i}",
            chatter_user_name=f"Viewer {i}",
            message_text="LMAOOOO KEKW 😂",
            sent_at=w_start + timedelta(milliseconds=i * 300),
        )
        for i in range(25)
    ]
    test_db.add_all(spike_msgs)
    await test_db.commit()

    aggregator = WindowAggregator(window_size_seconds=10)
    metric = await aggregator.aggregate_window(
        channel_id=channel_id,
        window_start=w_start,
        window_end=w_end,
        db=test_db,
    )

    assert metric.message_count == 25
    assert metric.z_score >= 2.0
    assert metric.is_anomaly is True
