import json
from typing import Any

from .config import DATA_DIR, ensure_data_dir


CRON_PATH = DATA_DIR / "cron.json"
DEFAULT_JOBS = [
    {"name": "nightly-evals", "schedule": "0 2 * * *", "target": "hermes eval run --suite smoke", "enabled": True, "next": "02:00"},
    {"name": "session-rollup", "schedule": "*/15 * * * *", "target": "analytics.refresh_cache", "enabled": True, "next": "10:15"},
]


def list_jobs() -> list[dict[str, Any]]:
    ensure_data_dir()
    if not CRON_PATH.exists():
        save_jobs(DEFAULT_JOBS)
    with CRON_PATH.open("r", encoding="utf-8") as file:
        return json.load(file)


def save_jobs(jobs: list[dict[str, Any]]) -> list[dict[str, Any]]:
    ensure_data_dir()
    with CRON_PATH.open("w", encoding="utf-8") as file:
        json.dump(jobs, file, indent=2)
    return jobs


def upsert_job(job: dict[str, Any]) -> dict[str, Any]:
    jobs = list_jobs()
    for index, existing in enumerate(jobs):
        if existing["name"] == job["name"]:
            jobs[index] = {**existing, **job}
            save_jobs(jobs)
            return jobs[index]
    jobs.append(job)
    save_jobs(jobs)
    return job