from datetime import UTC, datetime

from app.collectors.eventsub import parse_eventsub_chat_message


def test_parse_eventsub_chat_message_standard() -> None:
    payload = {
        "event": {
            "broadcaster_user_id": "12345",
            "chatter_user_id": "99999",
            "chatter_user_login": "super_fan",
            "chatter_user_name": "SuperFan",
            "message_id": "msg_abc_123",
            "message": {
                "text": "Hello world! LUL",
                "fragments": [
                    {"type": "text", "text": "Hello world! "},
                    {
                        "type": "emote",
                        "text": "LUL",
                        "emote": {"id": "425618", "owner_id": "twitch"},
                    },
                ],
            },
            "color": "#00FF7F",
            "badges": [{"set_id": "subscriber", "version": "12"}],
            "message_type": "text",
            "cheer": None,
        }
    }
    metadata = {
        "message_id": "event_notif_1",
        "message_type": "notification",
        "message_timestamp": "2026-11-17T12:00:00.123456Z",
    }

    parsed = parse_eventsub_chat_message(payload, metadata)

    assert parsed.twitch_message_id == "msg_abc_123"
    assert parsed.broadcaster_user_id == "12345"
    assert parsed.chatter_user_login == "super_fan"
    assert parsed.chatter_user_name == "SuperFan"
    assert parsed.message_text == "Hello world! LUL"
    assert parsed.color == "#00FF7F"
    assert parsed.is_cheer is False
    assert parsed.bits == 0
    assert len(parsed.emotes) == 1
    assert parsed.emotes[0]["id"] == "425618"
    assert parsed.emotes[0]["text"] == "LUL"
    assert parsed.sent_at == datetime(2026, 11, 17, 12, 0, 0, 123456, tzinfo=UTC)


def test_parse_eventsub_chat_message_cheer() -> None:
    payload = {
        "event": {
            "broadcaster_user_id": "12345",
            "chatter_user_id": "88888",
            "chatter_user_login": "donor",
            "chatter_user_name": "Donor",
            "message_id": "msg_cheer_500",
            "message": {"text": "Cheer500 great stream!", "fragments": []},
            "color": None,
            "badges": [],
            "message_type": "text",
            "cheer": {"bits": 500},
        }
    }
    metadata = {}

    parsed = parse_eventsub_chat_message(payload, metadata)

    assert parsed.twitch_message_id == "msg_cheer_500"
    assert parsed.is_cheer is True
    assert parsed.bits == 500
    assert isinstance(parsed.sent_at, datetime)
