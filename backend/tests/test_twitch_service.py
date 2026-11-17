import httpx
import pytest

from app.services.twitch_service import TwitchAuthError, TwitchService


def test_get_authorization_url() -> None:
    service = TwitchService()
    url, state = service.get_authorization_url("custom_state_123")

    assert "id.twitch.tv/oauth2/authorize" in url
    assert "state=custom_state_123" in url
    assert "response_type=code" in url
    assert state == "custom_state_123"


async def test_exchange_code_success() -> None:
    async def handler(request: httpx.Request) -> httpx.Response:
        assert request.url.path == "/oauth2/token"
        return httpx.Response(
            200,
            json={
                "access_token": "mock_access_token",
                "refresh_token": "mock_refresh_token",
                "expires_in": 3600,
                "scope": ["user:read:chat"],
                "token_type": "bearer",
            },
        )

    transport = httpx.MockTransport(handler)
    async with httpx.AsyncClient(transport=transport) as client:
        service = TwitchService(http_client=client)
        result = await service.exchange_code("mock_code")

        assert result["access_token"] == "mock_access_token"
        assert result["refresh_token"] == "mock_refresh_token"


async def test_exchange_code_error() -> None:
    async def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(400, json={"error": "invalid_grant"})

    transport = httpx.MockTransport(handler)
    async with httpx.AsyncClient(transport=transport) as client:
        service = TwitchService(http_client=client)
        with pytest.raises(TwitchAuthError):
            await service.exchange_code("invalid_code")


async def test_get_user_info_success() -> None:
    async def handler(request: httpx.Request) -> httpx.Response:
        assert request.headers["authorization"] == "Bearer test_token"
        return httpx.Response(
            200,
            json={
                "data": [
                    {
                        "id": "12345678",
                        "login": "streamer_one",
                        "display_name": "StreamerOne",
                        "email": "streamer@example.com",
                        "profile_image_url": "https://example.com/avatar.png",
                    }
                ]
            },
        )

    transport = httpx.MockTransport(handler)
    async with httpx.AsyncClient(transport=transport) as client:
        service = TwitchService(http_client=client)
        user = await service.get_user_info("test_token")

        assert user["id"] == "12345678"
        assert user["login"] == "streamer_one"


async def test_get_stream_info_live() -> None:
    async def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json={
                "data": [
                    {
                        "id": "999888",
                        "user_id": "12345678",
                        "title": "Playing Valorant with viewers!",
                        "game_name": "Valorant",
                        "game_id": "516575",
                        "type": "live",
                        "viewer_count": 1420,
                        "started_at": "2026-11-17T12:00:00Z",
                    }
                ]
            },
        )

    transport = httpx.MockTransport(handler)
    async with httpx.AsyncClient(transport=transport) as client:
        service = TwitchService(http_client=client)
        stream = await service.get_stream_info("12345678", "test_token")

        assert stream is not None
        assert stream["id"] == "999888"
        assert stream["viewer_count"] == 1420


async def test_get_stream_info_offline() -> None:
    async def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"data": []})

    transport = httpx.MockTransport(handler)
    async with httpx.AsyncClient(transport=transport) as client:
        service = TwitchService(http_client=client)
        stream = await service.get_stream_info("12345678", "test_token")

        assert stream is None
