import uuid
from datetime import UTC, datetime, timedelta

from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.moments import DetectedMoment, MomentScore
from app.models.twitch import Channel, Stream, TwitchAccount


async def test_clips_api_flow(
    client: AsyncClient, test_db: AsyncSession
) -> None:
    # 1. Setup account & channel
    account = TwitchAccount(
        twitch_user_id="streamer_clips_1",
        twitch_login="streamer_clips_1",
        display_name="StreamerClips",
        access_token_enc="enc_a",
        refresh_token_enc="enc_r",
        token_expires_at=datetime.now(UTC),
        scopes=[],
    )
    test_db.add(account)
    await test_db.flush()

    channel = Channel(
        twitch_account_id=account.id,
        twitch_channel_id="streamer_clips_1",
        broadcaster_login="streamer_clips_1",
        broadcaster_name="StreamerClips",
        is_monitored=True,
    )
    test_db.add(channel)
    await test_db.flush()

    now = datetime.now(UTC)
    stream = Stream(
        channel_id=channel.id,
        twitch_stream_id="stream_clip_999",
        title="Test Stream for Clips",
        viewer_count=500,
        started_at=now - timedelta(minutes=30),
        is_live=True,
    )
    test_db.add(stream)
    await test_db.flush()

    # Create a detected moment
    moment = DetectedMoment(
        channel_id=channel.id,
        stream_id=stream.id,
        start_time=now - timedelta(minutes=5),
        end_time=now - timedelta(minutes=4),
        peak_time=now - timedelta(minutes=4, seconds=30),
        duration_seconds=30,
        total_messages=60,
        unique_users=45,
        peak_mps=6.0,
        primary_category="laugh",
        status="candidate",
    )
    test_db.add(moment)
    await test_db.flush()

    score = MomentScore(
        moment_id=moment.id,
        vms_score=88.5,
        classification="Excelente",
        m_score=85.0,
        u_score=90.0,
        r_score=95.0,
        s_score=80.0,
        p_score=75.0,
    )
    test_db.add(score)
    moment.score = score
    await test_db.commit()

    # 2. Test create clip endpoint
    resp = await client.post(
        f"/api/v1/moments/{moment.id}/create-clip",
        json={"custom_title": "Mi Clip Épico", "lead_seconds": 10, "tail_seconds": 20},
    )
    assert resp.status_code == 201
    clip_data = resp.json()
    assert clip_data["title"] == "Mi Clip Épico"
    assert clip_data["vms_score"] == 88.5
    assert clip_data["duration_seconds"] >= 10
    assert "https://clips.twitch.tv/" in clip_data["url"]
    clip_id = clip_data["id"]

    # 3. Test duplicate create returns existing clip when duration is identical
    resp_dup = await client.post(
        f"/api/v1/moments/{moment.id}/create-clip",
        json={"custom_title": "Otro Titulo"},
    )
    assert resp_dup.status_code == 201
    assert resp_dup.json()["id"] == clip_id

    # 3b. Test requesting 60s recreates clip with duration 60
    resp_60 = await client.post(
        f"/api/v1/moments/{moment.id}/create-clip",
        json={"duration_seconds": 60},
    )
    assert resp_60.status_code == 201
    clip_60_data = resp_60.json()
    assert clip_60_data["duration_seconds"] == 60
    clip_id = clip_60_data["id"]

    # 4. Test list clips for channel
    resp_list = await client.get(f"/api/v1/channels/{channel.id}/clips")
    assert resp_list.status_code == 200
    clips_list = resp_list.json()
    assert len(clips_list) == 1
    assert clips_list[0]["id"] == clip_id

    # 5. Test get clip detail
    resp_detail = await client.get(f"/api/v1/clips/{clip_id}")
    assert resp_detail.status_code == 200
    assert resp_detail.json()["id"] == clip_id

    # 6. Test refresh clip status
    resp_refresh = await client.post(f"/api/v1/clips/{clip_id}/refresh-status")
    assert resp_refresh.status_code == 200
    assert resp_refresh.json()["id"] == clip_id

    # 7. Test delete clip
    resp_del = await client.delete(f"/api/v1/clips/{clip_id}")
    assert resp_del.status_code == 204

    # Confirm it's gone
    resp_detail_gone = await client.get(f"/api/v1/clips/{clip_id}")
    assert resp_detail_gone.status_code == 404


async def test_create_clip_not_found(client: AsyncClient) -> None:
    random_id = uuid.uuid4()
    resp = await client.post(f"/api/v1/moments/{random_id}/create-clip")
    assert resp.status_code == 404
