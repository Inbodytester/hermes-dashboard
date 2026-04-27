"""Configuration loader / saver.

Reads the real Hermes config from ~/.hermes/config.yaml.
Dashboard-specific state (analytics cache, keys) stays in the local data/ dir.
"""

import os
import re
from pathlib import Path
from typing import Any

import yaml


# ---------------------------------------------------------------------------
# Paths
# ---------------------------------------------------------------------------

def _hermes_home() -> Path:
    """Return the Hermes home directory (~/.hermes or HERMES_HOME env)."""
    return Path(os.getenv("HERMES_HOME", os.path.expanduser("~/.hermes"))).resolve()


HERMES_HOME = _hermes_home()

# The real Hermes config file
CONFIG_PATH = HERMES_HOME / "config.yaml"

# Real Hermes data directories
SESSIONS_DIR = HERMES_HOME / "sessions"
LOGS_DIR = HERMES_HOME / "logs"
SKILLS_DIR = HERMES_HOME / "skills"
CRON_PATH = HERMES_HOME / "cron" / "jobs.json"

# Dashboard-local data dir (analytics cache, encrypted keys, cron state)
# Can be overridden with HERMES_DATA_DIR env var
PROJECT_ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = Path(
    os.getenv("HERMES_DATA_DIR", str(PROJECT_ROOT / "data"))
).resolve()

# Log file path (real hermes agent log)
LOG_PATH = Path(
    os.getenv("HERMES_LOG_PATH", str(LOGS_DIR / "agent.log"))
).resolve()


# ---------------------------------------------------------------------------
# Config schema validation
# ---------------------------------------------------------------------------

DANGEROUS_PATTERNS = [
    re.compile(r"api[_-]?key", re.IGNORECASE),
    re.compile(r"secret", re.IGNORECASE),
    re.compile(r"password", re.IGNORECASE),
    re.compile(r"token", re.IGNORECASE),
    re.compile(r"credential", re.IGNORECASE),
    re.compile(r"private[_-]?key", re.IGNORECASE),
    re.compile(r"exec\s*[:=]", re.IGNORECASE),
    re.compile(r"command\s*[:=]", re.IGNORECASE),
    re.compile(r"shell\s*[:=]", re.IGNORECASE),
    re.compile(r"system\s*[:=]", re.IGNORECASE),
    re.compile(r"eval\s*[:=]", re.IGNORECASE),
    re.compile(r"__import__"),
    re.compile(r"subprocess"),
    re.compile(r"os\.system"),
    re.compile(r"os\.popen"),
    re.compile(r"pickle\.load"),
    re.compile(r"yaml\.unsafe"),
    re.compile(r"base64\.b64decode"),
]


def _validate_config(config: dict[str, Any], path_prefix: str = "") -> list[str]:
    violations = []
    if not isinstance(config, dict):
        return violations
    for key, value in config.items():
        full_key = f"{path_prefix}.{key}" if path_prefix else key
        for pattern in DANGEROUS_PATTERNS:
            if pattern.search(key):
                violations.append(f"Dangerous key '{full_key}' is not editable through the dashboard")
        if isinstance(value, dict):
            violations.extend(_validate_config(value, full_key))
        elif isinstance(value, str):
            if re.search(r"sk-[a-zA-Z0-9]{20,}", value):
                violations.append(f"API key-like value detected under '{full_key}' — set via /api/keys instead")
            for pattern in DANGEROUS_PATTERNS:
                if pattern.search(value) and pattern.pattern.startswith(r"(exec|command|shell|system|eval|__import__|subprocess|os\."):
                    violations.append(f"Dangerous string value under '{full_key}'")
    return violations


def ensure_data_dir() -> None:
    """Ensure the dashboard-local data directory exists."""
    DATA_DIR.mkdir(parents=True, exist_ok=True)


def load_config() -> dict[str, Any]:
    """Load and parse the real Hermes config.yaml."""
    if not CONFIG_PATH.exists():
        return {}
    with CONFIG_PATH.open("r", encoding="utf-8") as file:
        return yaml.safe_load(file) or {}


def save_config(config: dict[str, Any]) -> dict[str, Any]:
    """Write config back to the real Hermes config.yaml."""
    CONFIG_PATH.parent.mkdir(parents=True, exist_ok=True)
    with CONFIG_PATH.open("w", encoding="utf-8") as file:
        yaml.safe_dump(config, file, sort_keys=False)
    return config


def read_config_text() -> str:
    """Return raw config.yaml text."""
    if not CONFIG_PATH.exists():
        return ""
    return CONFIG_PATH.read_text(encoding="utf-8")


def write_config_text(content: str) -> str:
    """Validate and write raw YAML config text."""
    parsed = yaml.safe_load(content) if content.strip() else {}
    if parsed:
        violations = _validate_config(parsed)
        if violations:
            raise ValueError("; ".join(violations))
    CONFIG_PATH.parent.mkdir(parents=True, exist_ok=True)
    CONFIG_PATH.write_text(content, encoding="utf-8")
    return content
