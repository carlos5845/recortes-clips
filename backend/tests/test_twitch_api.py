from unittest.mock import AsyncMock

from httpx import AsyncClient

from app.api.twitch import get_twitch_service
from app.main import app
from app.services.twitch_service import TwitchService


async def test_twitch_login_json(client: AsyncClient) -> None:
    response = await client.get("/api/v1/auth/twitch/login")
    assert response.status_code == 200
    data = response.json()
    assert "auth_url" in data
    assert "state" in data
    assert "https://id.twitch.tv/oauth2/authorize" in data["auth_url"]


async def test_twitch_login_redirect(client: AsyncClient) -> None:
    response = await client.get("/api/v1/auth/twitch/login?redirect=true", follow_redirects=False)
    assert response.status_code == 307
    assert "location" in response.headers
    assert "https://id.twitch.tv/oauth2/authorize" in response.headers["location"]


async def test_twitch_callback_flow(client: AsyncClient) -> None:
    mock_service = AsyncMock(spec=TwitchService)
    mock_service.exchange_code.return_value = {
        "access_token": "mock_access_token_123",
        "refresh_token": "mock_refresh_token_123",
        "expires_in": 3600,
        "scope": ["user:read:chat", "clips:edit"],
    }
    mock_service.get_user_info.return_value = {
        "id": "777888",
        "login": "ibai",
        "display_name": "Ibai",
        "email": "ibai@twitch.tv",
        "profile_image_url": "https://example.com/ibai.png",
    }
    mock_service.get_channel_info.return_value = {
        "broadcaster_id": "777888",
        "broadcaster_login": "ibai",
        "broadcaster_name": "Ibai",
        "broadcaster_language": "es",
        "game_id": "33214",
        "game_name": "Fortnite",
        "title": "DIRECTO ESPECIAL",
    }

    app.dependency_overrides[get_twitch_service] = lambda: mock_service

    # Execute callback
    res = await client.get(
        "/api/v1/auth/twitch/callback?code=fake_code&state=fake_state",
        follow_redirects=False,
    )
    assert res.status_code == 307
    assert "connected=true&channel=ibai" in res.headers["location"]

    # Verify connected accounts endpoint
    accounts_res = await client.get("/api/v1/auth/twitch/accounts")
    assert accounts_res.status_code == 200
    accounts = accounts_res.json()
    assert len(accounts) == 1
    assert accounts[0]["twitch_login"] == "ibai"
    assert accounts[0]["display_name"] == "Ibai"
    account_id = accounts[0]["id"]

    # Verify channels endpoint
    channels_res = await client.get("/api/v1/channels")
    assert channels_res.status_code == 200
    channels = channels_res.json()
    assert len(channels) == 1
    assert channels[0]["broadcaster_login"] == "ibai"
    assert channels[0]["is_monitored"] is True
    channel_id = channels[0]["id"]

    # Toggle channel monitor
    toggle_res = await client.patch(
        f"/api/v1/channels/{channel_id}/monitor",
        json={"is_monitored": False},
    )
    assert toggle_res.status_code == 200
    assert toggle_res.json()["is_monitored"] is False

    # Check stream status when live
    mock_service.get_stream_info.return_value = {
        "id": "stream_live_123",
        "user_id": "777888",
        "title": "DIRECTO ESPECIAL",
        "game_name": "Fortnite",
        "game_id": "33214",
        "type": "live",
        "viewer_count": 55000,
        "started_at": "2026-11-17T12:00:00Z",
    }
    stream_res = await client.get(f"/api/v1/channels/{channel_id}/stream")
    assert stream_res.status_code == 200
    stream = stream_res.json()
    assert stream["is_live"] is True
    assert stream["viewer_count"] == 55000

    # Disconnect account
    mock_service.revoke_token.return_value = True
    del_res = await client.delete(f"/api/v1/auth/twitch/accounts/{account_id}")
    assert del_res.status_code == 204

    # Verify accounts are now empty
    empty_accs = await client.get("/api/v1/auth/twitch/accounts")
    assert empty_accs.json() == []

    app.dependency_overrides.pop(get_twitch_service, None)


async def test_add_and_delete_external_channel(client: AsyncClient) -> None:
    mock_service = AsyncMock(spec=TwitchService)
    mock_service.clean_channel_login.side_effect = lambda raw: raw.lower().strip()
    mock_service.exchange_code.return_value = {
        "access_token": "token_owner",
        "refresh_token": "token_refresh",
        "expires_in": 3600,
        "scope": ["user:read:chat", "clips:edit"],
    }
    mock_service.get_user_info.return_value = {
        "id": "owner_123",
        "login": "carlos_david2000",
        "display_name": "CarlosDavid",
        "email": "carlos@example.com",
    }
    mock_service.get_channel_info.return_value = {
        "broadcaster_id": "999888",
        "broadcaster_login": "rubius",
        "broadcaster_name": "Rubius",
        "title": "GTA V Roleplay",
        "game_name": "Grand Theft Auto V",
        "broadcaster_language": "es",
    }
    mock_service.get_user_by_login.return_value = {
        "id": "999888",
        "login": "rubius",
        "display_name": "Rubius",
    }
    mock_service.get_stream_info.return_value = {
        "id": "stream_rubius_1",
        "title": "GTA V Roleplay",
        "game_name": "Grand Theft Auto V",
        "type": "live",
        "viewer_count": 48000,
        "started_at": "2026-11-17T15:00:00Z",
    }

    app.dependency_overrides[get_twitch_service] = lambda: mock_service

    # First connect an account
    await client.get("/api/v1/auth/twitch/callback?code=mock_code")

    # Add external channel 'rubius'
    add_res = await client.post("/api/v1/channels", json={"broadcaster_login": "rubius"})
    assert add_res.status_code == 201
    added_channel = add_res.json()
    assert added_channel["broadcaster_login"] == "rubius"
    assert added_channel["is_monitored"] is True
    channel_id = added_channel["id"]

    # Delete external channel
    del_res = await client.delete(f"/api/v1/channels/{channel_id}")
    assert del_res.status_code == 204

    # Verify channels list no longer contains rubius
    list_res = await client.get("/api/v1/channels")
    assert not any(c["id"] == channel_id for c in list_res.json())

    app.dependency_overrides.pop(get_twitch_service, None)
