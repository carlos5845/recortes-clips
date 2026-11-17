import pytest

from app.core.security import decrypt_token, encrypt_token, generate_oauth_state


def test_encrypt_and_decrypt_token_roundtrip() -> None:
    secret = "oauth:secret-twitch-access-token-12345"
    encrypted = encrypt_token(secret)

    assert encrypted != secret
    assert isinstance(encrypted, str)

    decrypted = decrypt_token(encrypted)
    assert decrypted == secret


def test_encrypt_decrypt_empty() -> None:
    assert encrypt_token("") == ""
    assert decrypt_token("") == ""


def test_decrypt_corrupted_token_raises_value_error() -> None:
    with pytest.raises(ValueError, match="Failed to decrypt token"):
        decrypt_token("corrupted_invalid_token_string")


def test_generate_oauth_state() -> None:
    state1 = generate_oauth_state()
    state2 = generate_oauth_state()

    assert len(state1) >= 32
    assert state1 != state2
