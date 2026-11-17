from datetime import UTC, datetime, timedelta

from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.chat import ChatMessage
from app.models.twitch import Channel, TwitchAccount


async def test_metrics_api_endpoints(
    client: AsyncClient, test_db: AsyncSession
) -> None:
    account = TwitchAccount(
        twitch_user_id="streamer_metrics_1",
        twitch_login="streamer_metrics_1",
        display_name="StreamerMetrics",
        access_token_enc="enc_a",
        refresh_token_enc="enc_r",
        token_expires_at=datetime.now(UTC),
        scopes=[],
    )
    test_db.add(account)
    await test_db.flush()

    channel = Channel(
        twitch_account_id=account.id,
        twitch_channel_id="streamer_metrics_1",
        broadcaster_login="streamer_metrics_1",
        broadcaster_name="StreamerMetrics",
        is_monitored=True,
    )
    test_db.add(channel)
    await test_db.commit()

    now = datetime.now(UTC)
    # Add messages
    for i in range(12):
        test_db.add(
            ChatMessage(
                channel_id=channel.id,
                twitch_message_id=f"test_metric_{i}",
                chatter_user_id=f"user_{i}",
                chatter_user_login=f"user_{i}",
                chatter_user_name=f"User {i}",
                message_text="POGGERS LET'S GO" if i % 2 == 0 else "JAJAJAJA",
                sent_at=now - timedelta(seconds=100) + timedelta(seconds=i * 5),
            )
        )
    await test_db.commit()

    # Compute metrics
    compute_res = await client.post(
        f"/api/v1/channels/{channel.id}/metrics/compute",
        json={"minutes_back": 3, "window_size_seconds": 10},
    )
    assert compute_res.status_code == 201
    computed = compute_res.json()
    assert len(computed) > 0

    # Fetch metrics timeline
    metrics_res = await client.get(f"/api/v1/channels/{channel.id}/metrics")
    assert metrics_res.status_code == 200
    metrics = metrics_res.json()
    assert len(metrics) > 0
    assert "messages_per_second" in metrics[0]
    assert "laugh_count" in metrics[0]
    assert "hype_count" in metrics[0]

    # Fetch anomalies
    anomalies_res = await client.get(f"/api/v1/channels/{channel.id}/anomalies")
    assert anomalies_res.status_code == 200
    assert isinstance(anomalies_res.json(), list)
