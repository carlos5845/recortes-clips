import uuid
from datetime import UTC, datetime

from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.twitch import Channel, TwitchAccount


async def test_chat_status_endpoint(client: AsyncClient) -> None:
    res = await client.get("/api/v1/chat/status")
    assert res.status_code == 200
    data = res.json()
    assert "status" in data
    assert "total_messages_received" in data
    assert "messages_per_second" in data


async def test_simulate_chat_and_fetch_messages(
    client: AsyncClient, test_db: AsyncSession
) -> None:
    # Setup test account and channel
    account = TwitchAccount(
        twitch_user_id="test_broadcaster_99",
        twitch_login="streamer_test",
        display_name="StreamerTest",
        access_token_enc="enc_acc",
        refresh_token_enc="enc_ref",
        token_expires_at=datetime.now(UTC),
        scopes=["user:read:chat"],
    )
    test_db.add(account)
    await test_db.flush()

    channel = Channel(
        twitch_account_id=account.id,
        twitch_channel_id="test_broadcaster_99",
        broadcaster_login="streamer_test",
        broadcaster_name="StreamerTest",
        is_monitored=True,
    )
    test_db.add(channel)
    await test_db.commit()

    # Simulate 5 laugh messages
    sim_res = await client.post(
        f"/api/v1/channels/{channel.id}/simulate",
        json={"count": 5, "scenario": "laugh"},
    )
    assert sim_res.status_code == 201
    messages = sim_res.json()
    assert len(messages) == 5
    for msg in messages:
        assert msg["channel_id"] == str(channel.id)
        assert len(msg["message_text"]) > 0

    # Retrieve channel messages
    get_res = await client.get(f"/api/v1/channels/{channel.id}/messages?limit=10")
    assert get_res.status_code == 200
    stored = get_res.json()
    assert len(stored) == 5


async def test_simulate_chat_channel_not_found(client: AsyncClient) -> None:
    fake_id = uuid.uuid4()
    res = await client.post(
        f"/api/v1/channels/{fake_id}/simulate",
        json={"count": 1, "scenario": "random"},
    )
    assert res.status_code == 404
