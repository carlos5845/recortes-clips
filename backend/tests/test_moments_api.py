from datetime import UTC, datetime, timedelta

from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.metrics import ChatMetric
from app.models.twitch import Channel, TwitchAccount


async def test_moments_api_endpoints(
    client: AsyncClient, test_db: AsyncSession
) -> None:
    account = TwitchAccount(
        twitch_user_id="streamer_moments_1",
        twitch_login="streamer_moments_1",
        display_name="StreamerMoments",
        access_token_enc="enc_a",
        refresh_token_enc="enc_r",
        token_expires_at=datetime.now(UTC),
        scopes=[],
    )
    test_db.add(account)
    await test_db.flush()

    channel = Channel(
        twitch_account_id=account.id,
        twitch_channel_id="streamer_moments_1",
        broadcaster_login="streamer_moments_1",
        broadcaster_name="StreamerMoments",
        is_monitored=True,
    )
    test_db.add(channel)
    await test_db.commit()

    now = datetime.now(UTC)
    # Add an anomaly metric window
    metric = ChatMetric(
        channel_id=channel.id,
        window_start=now - timedelta(seconds=20),
        window_end=now - timedelta(seconds=10),
        window_size_seconds=10,
        message_count=45,
        messages_per_second=4.5,
        unique_chatters_count=30,
        user_participation_ratio=0.8,
        laugh_count=40,
        hype_count=5,
        clip_request_count=3,
        z_score=4.8,
        is_anomaly=True,
    )
    test_db.add(metric)
    await test_db.commit()

    # Trigger detection
    detect_res = await client.post(f"/api/v1/channels/{channel.id}/moments/detect")
    assert detect_res.status_code == 201
    detected = detect_res.json()
    assert len(detected) == 1
    moment_id = detected[0]["id"]
    assert detected[0]["primary_category"] == "laugh"
    assert detected[0]["score"]["vms_score"] > 60

    # Fetch channel moments
    list_res = await client.get(f"/api/v1/channels/{channel.id}/moments")
    assert list_res.status_code == 200
    moments = list_res.json()
    assert len(moments) == 1
    assert moments[0]["id"] == moment_id

    # Fetch moment details
    detail_res = await client.get(f"/api/v1/moments/{moment_id}")
    assert detail_res.status_code == 200
    moment_detail = detail_res.json()
    assert moment_detail["id"] == moment_id
    assert moment_detail["score"]["classification"] is not None
