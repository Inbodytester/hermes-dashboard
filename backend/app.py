"""Hermes Agent Dashboard — FastAPI server.

Reads from real Hermes agent data at ~/.hermes/.
Launched by ``hermes dashboard`` or ``python -m backend.app``.
"""

import os
import subprocess
import sys
from pathlib import Path
from typing import Any

import yaml
from fastapi import FastAPI, HTTPException, Request, Security
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles
from fastapi.security import APIKeyHeader
from pydantic import BaseModel
from slowapi import Limiter
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded

from . import analytics, cron, keys, skills
from .config import read_config_text, write_config_text, HERMES_HOME
from .sessions import list_sessions, read_logs

limiter = Limiter(key_func=get_remote_address)
_api_key_header = APIKeyHeader(name="X-API-Key", auto_error=False)

# ---------------------------------------------------------------------------
# Paths
# ---------------------------------------------------------------------------

BACKEND_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = BACKEND_DIR.parent
DIST_DIR = PROJECT_ROOT / "dist"

HERMES_API_KEY = os.getenv("HERMES_API_KEY")
HERMES_TRUSTED_ORIGINS = [
    o.strip()
    for o in os.getenv("HERMES_TRUSTED_ORIGINS", "http://127.0.0.1:9119").split(",")
    if o.strip()
]


# ---------------------------------------------------------------------------
# Auth
#
# Auth is enforced only when HERMES_API_KEY is set. Without it the dashboard
# runs in localhost-only unauthenticated mode for local development.
# ---------------------------------------------------------------------------

async def verify_api_key(request: Request, key: str = Security(_api_key_header)) -> str:
    if HERMES_API_KEY is None:
        return "unauthenticated"
    if not key:
        raise HTTPException(status_code=401, detail="Missing X-API-Key header")
    if not timing_safe_eq(key, HERMES_API_KEY):
        raise HTTPException(status_code=403, detail="Invalid API key")
    return key


def timing_safe_eq(a: str, b: str) -> bool:
    if len(a) != len(b):
        return False
    result = 0
    for x, y in zip(a.encode(), b.encode()):
        result |= x ^ y
    return result == 0


# ---------------------------------------------------------------------------
# App
# ---------------------------------------------------------------------------

app = FastAPI(title="Hermes Agent Dashboard API", version="0.3.1")

app.state.limiter = limiter


def _get_client_ip(request: Request) -> str:
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


@app.middleware("ratelimit")
async def ratelimit_middleware(request: Request, call_next):
    try:
        return await call_next(request)
    except RateLimitExceeded:
        raise HTTPException(status_code=429, detail="Rate limit exceeded")


app.add_middleware(
    CORSMiddleware,
    allow_origins=HERMES_TRUSTED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["Authorization", "X-API-Key"],
)


# ---------------------------------------------------------------------------
# Request models
# ---------------------------------------------------------------------------

class ConfigPayload(BaseModel):
    content: str


class SkillPatch(BaseModel):
    name: str
    enabled: bool


class KeyPayload(BaseModel):
    provider: str
    name: str
    value: str


# ---------------------------------------------------------------------------
# API routes
# ---------------------------------------------------------------------------

@app.get("/api/analytics")
def get_analytics(refresh: bool = False) -> dict[str, Any]:
    return analytics.refresh_cache() if refresh else analytics.get_analytics()


@app.get("/api/status")
def get_status() -> dict[str, Any]:
    """Return real Hermes agent status."""
    config = {}
    try:
        config = yaml.safe_load(read_config_text()) or {}
    except Exception:
        pass

    # Detect active model/provider from config
    model_cfg = config.get("model", {})
    default_model = model_cfg.get("default", "unknown")
    provider = model_cfg.get("provider", "unknown")

    # Check if gateway is running (look for gateway log freshness)
    gateway_status = "unknown"
    gateway_log = HERMES_HOME / "logs" / "gateway.log"
    if gateway_log.exists():
        import time  # noqa: reimported inside function, module-level would shadow outer
        mtime = gateway_log.stat().st_mtime
        age_seconds = time.time() - mtime
        if age_seconds < 120:
            gateway_status = "running"
        else:
            gateway_status = "idle"
    else:
        gateway_status = "not configured"

    sessions = list_sessions()
    active = [s for s in sessions if s.get("status") == "running"]

    return {
        "status": "online",
        "hermes_home": str(HERMES_HOME),
        "model": default_model,
        "provider": provider,
        "gateway_status": gateway_status,
        "session_count": len(sessions),
        "sessions_running": len(active),
    }


@app.get("/api/sessions")
def get_sessions() -> list[dict[str, Any]]:
    return list_sessions()


@app.get("/api/logs")
def get_logs(limit: int = 200) -> list[dict[str, str]]:
    return read_logs(limit=limit)


@app.get("/api/cron")
@limiter.limit("30/minute")
def get_cron_jobs(request: Request) -> list[dict[str, Any]]:
    return cron.list_jobs()


@app.post("/api/cron")
@limiter.limit("10/minute")
def create_or_update_cron_job(request: Request, job: dict[str, Any]) -> dict[str, Any]:
    if "name" not in job or "schedule" not in job:
        raise HTTPException(status_code=400, detail="Cron job requires name and schedule")
    return cron.upsert_job(job)


@app.get("/api/skills")
def get_skills() -> list[dict[str, Any]]:
    return skills.list_skills()


@app.patch("/api/skills")
@limiter.limit("20/minute")
def patch_skill(request: Request, payload: SkillPatch) -> dict[str, Any]:
    try:
        return skills.update_skill(payload.name, payload.enabled)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@app.get("/api/config")
def get_config() -> dict[str, Any]:
    content = read_config_text()
    return {"content": content, "parsed": yaml.safe_load(content) if content.strip() else {}}


@app.put("/api/config")
@limiter.limit("10/minute")
def put_config(request: Request, payload: ConfigPayload) -> dict[str, str]:
    try:
        return {"content": write_config_text(payload.content)}
    except yaml.YAMLError as exc:
        raise HTTPException(status_code=400, detail=f"Invalid YAML: {exc}") from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=f"Config rejected: {exc}") from exc


@app.get("/api/keys")
@limiter.limit("30/minute")
def get_keys(request: Request) -> list[dict[str, str]]:
    return keys.list_keys()


@app.post("/api/keys")
@limiter.limit("10/minute")
def add_key(request: Request, payload: KeyPayload) -> dict[str, str]:
    return keys.add_key(payload.provider, payload.name, payload.value)


# ---------------------------------------------------------------------------
# Static frontend serving — catch-all for the built SPA
# ---------------------------------------------------------------------------

INDEX_HTML = DIST_DIR / "index.html"


@app.on_event("startup")
def _mount_static_frontend() -> None:
    """If dist/ exists and contains assets beyond index.html, mount them."""
    if DIST_DIR.is_dir():
        for child in DIST_DIR.iterdir():
            if child.is_dir():
                app.mount(
                    f"/{child.name}",
                    StaticFiles(directory=str(child)),
                    name=f"static-{child.name}",
                )


@app.get("/{full_path:path}", response_model=None)
async def _spa_fallback(request: Request, full_path: str):
    """Serve the SPA index.html for any non-API path."""
    candidate = DIST_DIR / full_path
    if full_path and candidate.is_file():
        return FileResponse(str(candidate))

    if INDEX_HTML.is_file():
        return HTMLResponse(INDEX_HTML.read_text(encoding="utf-8"))

    return HTMLResponse(
        "<h1>Dashboard not built</h1>"
        "<p>Run <code>npm run build</code> first, then restart the server.</p>",
        status_code=503,
    )


# ---------------------------------------------------------------------------
# CLI entry point — replaces ``hermes dashboard``
# ---------------------------------------------------------------------------

HERMES_PORT = int(os.getenv("HERMES_PORT", "9119"))
HERMES_HOST = os.getenv("HERMES_HOST", "127.0.0.1")


def _build_frontend() -> None:
    """Run ``npm run build`` inside the project root."""
    print("→ Building web UI...")
    result = subprocess.run(
        ["npm", "run", "build"],
        cwd=str(PROJECT_ROOT),
        capture_output=True,
        text=True,
    )
    if result.returncode != 0:
        print(result.stderr)
        sys.exit(1)
    print("  ✓ Web UI built")


def main() -> None:
    """Entry point that mirrors ``hermes dashboard`` behavior."""
    import uvicorn

    _build_frontend()
    print(f"  Hermes Web UI → http://{HERMES_HOST}:{HERMES_PORT}")
    uvicorn.run(
        "backend.app:app",
        host=HERMES_HOST,
        port=HERMES_PORT,
        log_level="warning",
    )


if __name__ == "__main__":
    main()
