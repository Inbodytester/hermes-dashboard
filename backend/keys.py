import base64
import json
import os
from typing import Any

from cryptography.fernet import Fernet
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC

from .config import DATA_DIR, ensure_data_dir


KEYS_PATH = DATA_DIR / "keys.json"


def _get_fernet() -> Fernet:
    secret = os.getenv("HERMES_KEYS_SECRET")
    if not secret:
        raise ValueError(
            "HERMES_KEYS_SECRET environment variable not set. "
            "Generate one with: python -c \"from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())\""
        )
    kdf = PBKDF2HMAC(algorithm=hashes.SHA256(), length=32, salt=b"hermes-dashboard-v1", iterations=480000)
    key = kdf.derive(secret.encode("utf-8"))
    return Fernet(base64.urlsafe_b64encode(key))


def _seal(value: str) -> str:
    fernet = _get_fernet()
    return fernet.encrypt(value.encode("utf-8")).decode("ascii")


def _open(sealed: str) -> str:
    fernet = _get_fernet()
    return fernet.decrypt(sealed.encode("ascii")).decode("utf-8")


def _mask(sealed: str) -> str:
    try:
        value = _open(sealed)
    except Exception:
        return "sk-...hidden"
    return f"sk-...{value[-4:]}" if len(value) > 4 else "sk-...hidden"


def _read() -> list[dict[str, Any]]:
    ensure_data_dir()
    if not KEYS_PATH.exists():
        return []
    with KEYS_PATH.open("r", encoding="utf-8") as file:
        return json.load(file)


def _write(keys: list[dict[str, Any]]) -> list[dict[str, Any]]:
    ensure_data_dir()
    with KEYS_PATH.open("w", encoding="utf-8") as file:
        json.dump(keys, file, indent=2)
    return keys


def list_keys() -> list[dict[str, str]]:
    return [
        {
            "provider": key["provider"],
            "name": key["name"],
            "status": "active",
            "masked": _mask(key["sealed_value"]),
        }
        for key in _read()
    ]


def add_key(provider: str, name: str, value: str) -> dict[str, str]:
    keys = [key for key in _read() if key["name"] != name]
    keys.append({"provider": provider, "name": name, "sealed_value": _seal(value)})
    _write(keys)
    return {"provider": provider, "name": name, "status": "stored"}