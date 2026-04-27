"""Session history and log reader.

Reads from the real Hermes agent data:
  - ~/.hermes/sessions/*.jsonl   (structured session transcripts)
  - ~/.hermes/logs/agent.log     (plain-text agent log)
"""

import json
import os
from pathlib import Path
from typing import Any

from .config import SESSIONS_DIR, LOG_PATH, ensure_data_dir, DATA_DIR


# Dashboard-local session cache (for any dashboard-specific session metadata)
SESSIONS_CACHE_PATH = DATA_DIR / "sessions_cache.json"


def _read_json(path: Path, fallback: Any) -> Any:
    ensure_data_dir()
    if not path.exists():
        return fallback
    with path.open("r", encoding="utf-8") as file:
        return json.load(file)


def _write_json(path: Path, data: Any) -> Any:
    ensure_data_dir()
    with path.open("w", encoding="utf-8") as file:
        json.dump(data, file, indent=2)
    return data


def _parse_session_file(path: Path) -> dict[str, Any] | None:
    """Parse a single .jsonl session file into a summary dict."""
    try:
        lines = path.read_text(encoding="utf-8").strip().splitlines()
        if not lines:
            return None

        # First line is usually session_meta
        meta = json.loads(lines[0])
        session_id = path.stem  # e.g. "20260424_135657_0fdaa9ff"

        # Count messages by role
        user_msgs = 0
        assistant_msgs = 0
        tool_calls = 0
        total_tokens = 0
        first_ts = None
        last_ts = None

        _CHARS_PER_TOKEN = 4

        for line in lines:
            try:
                msg = json.loads(line)
            except json.JSONDecodeError:
                continue

            role = msg.get("role", "")
            ts = msg.get("timestamp", "")

            if ts:
                if first_ts is None:
                    first_ts = ts
                last_ts = ts

            if role == "user":
                user_msgs += 1
            elif role == "assistant":
                assistant_msgs += 1
                if msg.get("tool_calls"):
                    tool_calls += len(msg["tool_calls"])
            elif role == "tool":
                tool_calls += 1

            # Extract token usage; fall back to content-based estimation
            usage = msg.get("usage", {})
            if usage:
                total_tokens += usage.get("total_tokens", 0)
            else:
                content = msg.get("content", "") or ""
                total_tokens += len(content) // _CHARS_PER_TOKEN

        # Extract session key / platform info from meta
        session_key = meta.get("session_key", session_id)
        # Platform can be directly in meta or derived from session_key
        platform = meta.get("platform", "unknown")
        if platform == "unknown" and ":" in session_key:
            parts = session_key.split(":")
            # Typical format: agent:main:telegram:dm:12345
            if len(parts) >= 3:
                platform = parts[2]

        return {
            "session_id": session_id,
            "session_key": session_key,
            "platform": platform,
            "created_at": first_ts or meta.get("created_at", ""),
            "last_activity": last_ts or "",
            "message_count": user_msgs + assistant_msgs,
            "user_messages": user_msgs,
            "assistant_messages": assistant_msgs,
            "tool_calls": tool_calls,
            "tokens": total_tokens,
            "status": "completed",
            "file": str(path),
        }
    except Exception as e:
        return {
            "session_id": path.stem,
            "error": str(e),
            "status": "error",
            "file": str(path),
        }


def _parse_json_session(path: Path) -> dict[str, Any] | None:
    """Parse a .json session file (newer format with a messages array)."""
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (json.JSONDecodeError, OSError):
        return None

    session_id = path.stem
    messages: list[dict[str, Any]] = data if isinstance(data, list) else data.get("messages", [])
    if not messages:
        return None

    user_msgs = 0
    assistant_msgs = 0
    tool_calls = 0
    total_tokens = 0
    first_ts = None
    last_ts = None

    _CHARS_PER_TOKEN = 4

    for msg in messages:
        role = msg.get("role", "")
        ts = msg.get("timestamp", "")
        if ts:
            if first_ts is None:
                first_ts = ts
            last_ts = ts

        if role == "user":
            user_msgs += 1
        elif role == "assistant":
            assistant_msgs += 1
            if msg.get("tool_calls"):
                tool_calls += len(msg["tool_calls"])
        elif role == "tool":
            tool_calls += 1

        usage = msg.get("usage", {})
        if usage:
            total_tokens += usage.get("total_tokens", 0)
        else:
            content = msg.get("content", "") or ""
            total_tokens += len(content) // _CHARS_PER_TOKEN

    session_data = data if isinstance(data, dict) else {}
    return {
        "session_id": session_id,
        "session_key": session_data.get("session_id", session_id),
        "platform": session_data.get("platform", "unknown"),
        "created_at": first_ts or session_data.get("session_start", ""),
        "last_activity": last_ts or session_data.get("last_updated", ""),
        "message_count": user_msgs + assistant_msgs,
        "user_messages": user_msgs,
        "assistant_messages": assistant_msgs,
        "tool_calls": tool_calls,
        "tokens": total_tokens,
        "status": "completed",
        "file": str(path),
    }


def list_sessions() -> list[dict[str, Any]]:
    """List all sessions from ~/.hermes/sessions/*.jsonl and session_*.json files."""
    if not SESSIONS_DIR.exists():
        return []

    sessions = []
    for f in sorted(SESSIONS_DIR.glob("*.jsonl"), reverse=True):
        parsed = _parse_session_file(f)
        if parsed:
            sessions.append(parsed)

    for f in sorted(SESSIONS_DIR.glob("session_*.json"), reverse=True):
        parsed = _parse_json_session(f)
        if parsed:
            sessions.append(parsed)

    return sessions


def append_session(session: dict[str, Any]) -> dict[str, Any]:
    """Append a session to the dashboard-local cache."""
    cached = _read_json(SESSIONS_CACHE_PATH, {"sessions": []})
    sessions = cached.get("sessions", []) if isinstance(cached, dict) else []
    sessions.append(session)
    _write_json(SESSIONS_CACHE_PATH, {"sessions": sessions})
    return session


def read_logs(limit: int = 200) -> list[dict[str, str]]:
    """Read agent logs from ~/.hermes/logs/agent.log."""
    logs: list[dict[str, str]] = []

    if LOG_PATH.exists():
        try:
            raw_lines = LOG_PATH.read_text(encoding="utf-8").splitlines()[-limit:]
            for line in raw_lines:
                # Parse log format: "2026-04-24 23:58:04,400 INFO [session_id] component: message"
                parts = line.split(" ", 3)
                if len(parts) >= 4:
                    date_str = parts[0]
                    time_str = parts[1]
                    level = parts[2].lower()
                    remainder = parts[3]

                    # Extract session ID if present
                    session_id = ""
                    if remainder.startswith("["):
                        bracket_end = remainder.find("]")
                        if bracket_end > 0:
                            session_id = remainder[1:bracket_end]
                            remainder = remainder[bracket_end + 1:].strip()
                            if remainder.startswith(":"):
                                remainder = remainder[1:].strip()

                    logs.append({
                        "time": f"{date_str} {time_str}",
                        "level": level,
                        "session": session_id,
                        "agent": "hermes",
                        "message": remainder,
                    })
                else:
                    logs.append({
                        "time": "",
                        "level": "info",
                        "agent": "hermes",
                        "message": line,
                    })
        except Exception:
            pass

    return logs[-limit:]
