# Hermes Agent Dashboard

A replacement control plane for Hermes agent frameworks and OpenClaw-style
browser workflows. Ships as a Vite/React SPA served by a FastAPI backend —
launched with a single command, just like the original.

## Quick Start (mirrors `hermes dashboard`)

```bash
# Install frontend dependencies
npm install

# Launch — builds the UI, then serves everything on port 9119
python -m backend.app
```

Output:

```
→ Building web UI...
  ✓ Web UI built
  Hermes Web UI → http://127.0.0.1:9119
```

Open **http://127.0.0.1:9119** in your browser.

## Development

Run the frontend dev server and backend separately for hot-reload:

```bash
# Terminal 1 — frontend (Vite HMR on :5173)
npm run dev

# Terminal 2 — backend (FastAPI on :9119)
pip install -r backend/requirements.txt
uvicorn backend.app:app --host 127.0.0.1 --port 9119 --reload
```

## Environment Variables

Copy `.env.example` → `.env` and fill in your values.

| Variable | Default | Purpose |
| --- | --- | --- |
| `HERMES_PORT` | `9119` | Port for the dashboard server |
| `HERMES_HOST` | `127.0.0.1` | Bind address (localhost only by default) |
| `HERMES_CONFIG_PATH` | `./config.yaml` | Path to agent config file |
| `HERMES_DATA_DIR` | `./data` | Sessions, analytics cache, cron, skills, keys |
| `HERMES_LOG_PATH` | `$DATA_DIR/hermes.log` | Override log file location |
| `HERMES_ROOT_DIR` | parent of `backend/` | Project root fallback |
| `HERMES_KEYS_SECRET` | **required** | Secret for sealing API keys at rest |
| `HERMES_API_KEY` | (none) | API key for authenticating requests |
| `HERMES_TRUSTED_ORIGINS` | `http://127.0.0.1:9119` | Allowed CORS origins (comma-separated) |

## API Endpoints

| Endpoint | Method | Purpose |
| --- | --- | --- |
| `/api/analytics` | GET | Token usage, sessions, and API call stats |
| `/api/status` | GET | Runtime status summary |
| `/api/sessions` | GET | List all sessions with metadata |
| `/api/logs` | GET | Agent activity logs (tailable) |
| `/api/cron` | GET / POST | List, create, or update cron jobs |
| `/api/skills` | GET / PATCH | List skills, enable or disable them |
| `/api/config` | GET / PUT | Read or update `config.yaml` |
| `/api/keys` | GET / POST | Manage API keys (encrypted storage) |

All other paths serve the SPA — client-side routing handles `/terminal`, etc.

## Security

### API Key Storage
API keys are sealed at rest using **Fernet** (AES-128-CBC with HMAC) derived from `HERMES_KEYS_SECRET` via PBKDF2-HMAC-SHA256 (480k iterations). The default secret is intentionally removed — the app refuses to start without it.

Generate a secret:
```bash
python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```

### Request Authentication
Set `HERMES_API_KEY` to protect all `/api/*` endpoints. Pass it as the `X-API-Key` header on every request:

```bash
curl -H "X-API-Key: your-api-key" http://127.0.0.1:9119/api/status
```

Without this env var, the dashboard runs in **localhost-only unauthenticated mode** — suitable for local development only.

### CORS
Origins are controlled by `HERMES_TRUSTED_ORIGINS` (default: `http://127.0.0.1:9119`). Wildcards are not allowed. Credentials are enabled only for explicitly listed origins.

### Rate Limiting
Sensitive write endpoints are rate-limited:

| Endpoint | Limit |
| --- | --- |
| `POST /api/keys` | 10/min |
| `PUT /api/config` | 10/min |
| `POST /api/cron` | 10/min |
| `PATCH /api/skills` | 20/min |
| `GET /api/cron` | 30/min |
| `GET /api/keys` | 30/min |

### Config Validation
The config editor blocks dangerous keys and patterns including: `api_key`, `secret`, `password`, `token`, `exec:`, `command:`, `shell:`, `__import__`, `subprocess`, `eval:`, and API key-like strings (`sk-...`). API keys must be stored via `/api/keys`, not embedded in config.

## Predictive Drift Radar

The PulseBoard includes a **Predictive Drift Radar** that estimates Hermes' operational autonomy confidence. The algorithm uses a 24-hour stabilization model:

- **Post-update risk**: Confidence starts lower immediately after a Hermes update (72%), reflecting the higher risk of new issues.
- **Stabilization phase** (0–24 hours): Confidence rises smoothly using a S-curve (smoothstep) toward the target (98%) as the system proves stable.
- **Degradation phase** (24+ hours): After full stabilization, confidence degrades slowly at 0.3% per hour, modeling natural drift over time.
- **Refresh penalty**: Dashboard refresh age has minimal impact — at most a 4% penalty, preventing stale data from significantly affecting confidence.

This means updates are not punished — the system recovers confidence over 24 hours of stable operation.

## Auto-Refresh

The dashboard auto-refreshes every **30 minutes** if the user hasn't manually refreshed within that window. The last manual refresh time is persisted in `localStorage` (`hermes-dashboard:lastManualRefresh`), so the interval resets on user interaction and survives page reloads. A countdown timer in the UI shows when the next auto-refresh is due.

## File Structure

```
hermes-dashboard/
├── backend/
│   ├── app.py              # FastAPI server + CLI entry point
│   ├── config.py           # Config loader with schema validation
│   ├── analytics.py        # Token/session analytics
│   ├── sessions.py         # Session history and log reader
│   ├── skills.py           # Skills enable/disable
│   ├── cron.py             # Cron job management
│   ├── keys.py             # Fernet-encrypted API key storage
│   └── requirements.txt    # Python dependencies
├── src/                    # React/Vite frontend source
├── dist/                   # Built SPA (generated by npm run build)
├── data/                   # Runtime data (sessions, cache, keys)
├── config.yaml             # Hermes agent configuration
├── .env.example            # Environment variable template
└── README.md
```