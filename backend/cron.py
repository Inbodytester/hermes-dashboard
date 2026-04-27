import json
from typing import Any

from .config import CRON_PATH, ensure_data_dir


def _job_to_summary(job: dict[str, Any]) -> dict[str, Any]:
    return {
        "name": job.get("name", "unknown"),
        "schedule": job.get("schedule_display", "") or str(job.get("schedule", "")),
        "prompt": job.get("prompt", ""),
        "enabled": job.get("enabled", False),
        "next": _format_next(job.get("next_run_at", "")),
        "last_status": job.get("last_status", ""),
        "job_id": job.get("id", ""),
    }


def _format_next(ts: str) -> str:
    if not ts:
        return "never"
    try:
        from datetime import datetime
        dt = datetime.fromisoformat(ts.replace("Z", "+00:00"))
        return dt.strftime("%Y-%m-%d %H:%M")
    except Exception:
        return ts[:16] if len(ts) >= 16 else ts


def list_jobs() -> list[dict[str, Any]]:
    if CRON_PATH.exists():
        try:
            with CRON_PATH.open("r", encoding="utf-8") as f:
                data = json.load(f)
            jobs = data if isinstance(data, list) else data.get("jobs", [])
            return [_job_to_summary(j) for j in jobs]
        except (json.JSONDecodeError, OSError):
            pass
    return []


def upsert_job(job: dict[str, Any]) -> dict[str, Any]:
    raise NotImplementedError("Cron job creation reads from the real Hermes cron source and cannot be modified via the dashboard.")