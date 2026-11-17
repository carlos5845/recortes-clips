import base64
import hashlib
import secrets
from functools import lru_cache

from cryptography.fernet import Fernet, InvalidToken

from app.core.config import get_settings


@lru_cache
def _get_fernet() -> Fernet:
    settings = get_settings()
    raw_key = settings.token_encryption_key.get_secret_value()
    # Ensure key is deterministically converted into a valid 32-byte url-safe base64 string
    digest = hashlib.sha256(raw_key.encode("utf-8")).digest()
    fernet_key = base64.urlsafe_b64encode(digest)
    return Fernet(fernet_key)


def encrypt_token(token: str) -> str:
    """Encrypt a plaintext OAuth token for secure database storage."""
    if not token:
        return ""
    fernet = _get_fernet()
    return fernet.encrypt(token.encode("utf-8")).decode("utf-8")


def decrypt_token(encrypted_token: str) -> str:
    """Decrypt a database-stored OAuth token back to plaintext."""
    if not encrypted_token:
        return ""
    fernet = _get_fernet()
    try:
        return fernet.decrypt(encrypted_token.encode("utf-8")).decode("utf-8")
    except InvalidToken as exc:
        raise ValueError("Failed to decrypt token: invalid key or corrupted data") from exc


def generate_oauth_state() -> str:
    """Generate a cryptographically secure random state parameter for OAuth CSRF prevention."""
    return secrets.token_urlsafe(32)
