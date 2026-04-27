"""Token usage and session analytics.

Aggregates data from real Hermes sessions (~/.hermes/sessions/*.jsonl).
"""

import json
from datetime import datetime, timedelta
from typing import Any

from .config import DATA_DIR, ensure_data_dir
from .sessions import list_sessions


CACHE_PATH = DATA_DIR / "analytics_cache.json"


def calculate_analytics() -> dict[str, Any]:
    """Compute analytics from real session data."""
    sessions = list_sessions()

    total_tokens = sum(int(s.get("tokens", 0)) for s in sessions)
    total_messages = sum(int(s.get("message_count", 0)) for s in sessions)
    total_tool_calls = sum(int(s.get("tool_calls", 0)) for s in sessions)
    active_sessions = [s for s in sessions if s.get("status") == "running"]

    by_platform: dict[str, dict[str, int]] = {}
    for s in sessions:
        platform = s.get("platform", "unknown")
        entry = by_platform.setdefault(platform, {"sessions": 0, "tokens": 0, "messages": 0, "tool_calls": 0})
        entry["sessions"] += 1
        entry["tokens"] += int(s.get("tokens", 0))
        entry["messages"] += int(s.get("message_count", 0))
        entry["tool_calls"] += int(s.get("tool_calls", 0))

    now = datetime.now()
    week_ago = now - timedelta(days=7)
    recent = []
    for s in sessions:
        created = s.get("created_at", "")
        if created:
            try:
                dt = datetime.fromisoformat(created)
                if dt >= week_ago:
                    recent.append(s)
            except ValueError:
                pass

    today_prefix = now.date().isoformat()
    today_sessions = [s for s in sessions if (s.get("created_at") or "").startswith(today_prefix)]
    today_tokens = sum(int(s.get("tokens", 0)) for s in today_sessions)
    today_messages = sum(int(s.get("message_count", 0)) for s in today_sessions)
    today_tool_calls = sum(int(s.get("tool_calls", 0)) for s in today_sessions)
    today_sessions_count = len(today_sessions)

    today_by_platform: dict[str, dict[str, int]] = {}
    for s in today_sessions:
        p = s.get("platform", "unknown")
        e = today_by_platform.setdefault(p, {"tokens": 0, "messages": 0, "tool_calls": 0})
        e["tokens"] += int(s.get("tokens", 0))
        e["messages"] += int(s.get("message_count", 0))
        e["tool_calls"] += int(s.get("tool_calls", 0))

    return {
        "session_count": len(sessions),
        "active_session_count": len(active_sessions),
        "recent_session_count": len(recent),
        "total_tokens": total_tokens,
        "total_messages": total_messages,
        "total_tool_calls": total_tool_calls,
        "by_platform": by_platform,
        "today_tokens": today_tokens,
        "today_messages": today_messages,
        "today_tool_calls": today_tool_calls,
        "today_sessions": today_sessions_count,
        "today_by_platform": today_by_platform,
    }


def get_analytics(use_cache: bool = True) -> dict[str, Any]:
    """Get analytics, optionally from cache."""
    ensure_data_dir()
    if use_cache and CACHE_PATH.exists():
        try:
            with CACHE_PATH.open("r", encoding="utf-8") as file:
                return json.load(file)
        except (json.JSONDecodeError, OSError):
            pass
    return refresh_cache()


def refresh_cache() -> dict[str, Any]:
    """Recalculate and cache analytics."""
    ensure_data_dir()
    analytics = calculate_analytics()
    with CACHE_PATH.open("w", encoding="utf-8") as file:
        json.dump(analytics, file, indent=2)
    return analytics