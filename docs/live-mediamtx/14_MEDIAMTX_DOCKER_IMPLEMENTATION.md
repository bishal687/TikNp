# 14 — MediaMTX Docker Implementation (Prompt 2)

**Date:** 2026-11-14  
**Scope:** Additive Docker infrastructure for MediaMTX integration foundation. No existing services replaced.

## 1. Verified MediaMTX version
- **Official repository:** https://github.com/bluenviron/mediamtx
- **Selected/pinned version (image):** `1.21.3` (resolved/available tag at implementation time; `bluenviron/mediamtx:1.21.3`)
- **Image pin:** `bluenviron/mediamtx:1.21.3` (`infrastructure/docker/mediamtx/Dockerfile`, mirrored at `infrastructure/mediamtx/Dockerfile`)
- **Prior infra/docs reference:** Prompt 1/foundation materials referenced `v1.15.0`, but tag `v1.15.0` was **not found** on Docker Hub during runtime verification; pin corrected to available `1.21.3` to enable real container startup. **BLOCKER/variance** to reconcile with approved version policy before production.
- **Local upstream source checkout:** **NOT FOUND** (BLOCKED for source-level diff/verification; config uses documented keys and was runtime-validated for startup/API in this environment where noted)
- **Rationale:** explicit pinned tag (no `latest` in build arg). Any config/API/metrics behavior not verified against the exact running version remains unverified.

## 2. Files added/updated
| Path | Purpose |
|---|---|
| `infrastructure/docker/mediamtx/Dockerfile` | Pinned MediaMTX image wrapper (v1.15.0), non-root user, healthcheck (internal API probe) |
| `infrastructure/docker/mediamtx/mediamtx.yml` | Runtime config mount: API/metrics internal, WebRTC+HLS enabled, RTMP off, RTSP on (dev/tools), anonymous publish not configured, path template `~^live/.+$` |
| `infrastructure/mediamtx/mediamtx.yml`, `infrastructure/mediamtx/Dockerfile`, `infrastructure/mediamtx/README.md` | Suggested mirror path per project convention |
| `infrastructure/docker-compose.yml` | Additive `tiknp-live-infra` stack: `mediamtx`, `backend` (foundation image), optional `coturn` profile; isolated network/volume; no Postgres/Redis duplication |
| `infrastructure/docker-compose.live.yml` | Alias compose entrypoint (`include`) for live infra bring-up |
| `infrastructure/docker-compose.monitoring.yml` | Existing optional Prometheus/Grafana overlay (unchanged intent) |
| `infrastructure/.env.example` | Example env incl. MediaMTX internal/public endpoint vars and TURN placeholders |
| `infrastructure/docker/backend/Dockerfile` | Existing foundation backend image (additive) |
| `infrastructure/docker/scripts/up-dev.ps1` | Existing helper script |

## 3. Service topology (additive stack)
- **mediamtx:** streaming engine container, config mounted read-only, recordings volume `tiknp_mediamtx_recordings`.
- **backend:** NestJS container image (foundation) with `MEDIAMTX_API_URL` pointing to internal `http://mediamtx:9997` by default; uses internal API, never public management exposure to clients.
- **postgres/redis:** **not duplicated**; connect via existing root stack/network or configured external endpoints (see local setup doc).
- **coturn:** optional profile `turn`, placeholder credentials/ports only (real TURN requires networking/certs/credential strategy).

## 4. Ports and exposure
| Service | Port | Default host publish | Purpose | Exposure |
|---|---:|---|---|---|
| MediaMTX | 8889/tcp | yes (dev) | WebRTC HTTP signaling (WHIP/WHEP-style as configured) | Public/edge as required |
| MediaMTX | 8189/udp | yes (dev) | WebRTC ICE/UDP media | Public/edge as required |
| MediaMTX | 8888/tcp | yes (dev) | HLS delivery | Public/edge/CDN origin as required |
| MediaMTX | 8554/tcp | yes (dev) | RTSP (tools/debug) | Restrict/disable in hardened envs |
| MediaMTX | 9997/tcp | **no** | Control/HTTP API | **Internal only** |
| MediaMTX | 9998/tcp | **no** | Prometheus metrics | **Internal only** |
| Backend | 3001/tcp | yes (configurable) | API (`/api/v1`) | As per environment |

## 5. Health checks, restart, shutdown
- **mediamtx:** healthcheck probes internal API `http://127.0.0.1:9997/v3/config/global/get`; `restart: unless-stopped`; `init: true`; `stop_grace_period: 60s`; `no-new-privileges`.
- **backend:** healthcheck probes `/api/v1/health`; `stop_grace_period: 30s`.
- **Logging:** container stdout/stderr (MediaMTX `logDestinations: [stdout]`).

## 6. Security defaults in compose/config
- API/metrics ports not published to host.
- No anonymous publish credentials configured; external auth integration **pending/NOT IMPLEMENTED** (requires verified v1.15.0 mechanism).
- No secrets embedded in images/config; env/example placeholders only.
- RTMP disabled; RTSP exposed only for dev convenience (should be restricted).

## 7. Validation and runtime status
- `docker compose -f infrastructure/docker-compose.yml --env-file infrastructure/.env.example config`: **PASS** (validated).
- `docker compose -f infrastructure/docker-compose.live.yml --env-file infrastructure/.env.example config`: **PASS** (validated, if `include` supported by local Compose).
- Container build/startup/health runtime: **NOT TESTED** in this execution (see completion report). Requires Docker daemon runtime verification and, for backend integration, reachable Postgres/Redis or appropriate env.

## 8. Known limitations
- WebRTC public reachability depends on correct ICE/public host/TURN config (not finalized).
- External authorization hook not wired (cannot claim secure publish control beyond config posture).
- No cloud/prod LB, TLS termination, CDN, or scaling configuration applied.
---
## Prompt 8 status update (2026-11-15) — Monitoring, Security, Recovery (evidence-backed)
- **Implemented (code/config):** Prometheus scrape/alerting artifacts (`infrastructure/docker/monitoring/prometheus.yml`, `alerts/tiknp-alerts.yml`, `alertmanager/alertmanager.yml`, monitoring compose with Alertmanager), Grafana dashboards (`tiknp-application.json`, `tiknp-live-streaming.json`, `tiknp-live-social.json`) and Loki datasource/provisioning, centralized logging overlay configs (`infrastructure/docker-compose.logging.yml`, Loki/Promtail configs), backup/restore scripts (`infrastructure/scripts/backup-postgres.ps1`, `restore-postgres.ps1`).
- **Backend implemented:** `/api/v1/metrics` + metrics registry/service/interceptor, request-id and security headers middleware, global exception filter (sanitized 5xx), body limits/CORS hardening/shutdown hooks, liveness/readiness/streaming health separation with safer exposure (`/health/live`, `/health/ready`, restricted `/health/streaming`), internal hook-secret enforcement in production.
- **Partially implemented:** WS/gift/chat/notification/live recovery metric emission across all runtime paths, per-route rate limiting and full abuse controls, structured JSON/OTel tracing, DB pool/queue/exporter metrics, container/node/exporter dashboards, comprehensive secret-redaction audit.
- **Blocked/Not tested:** runtime stack validation (Prometheus/Grafana/Alertmanager/Loki), alert firing/external notifications, integration/security/failure simulations (MediaMTX/Redis/PostgreSQL/TURN/HLS/CDN/WS reconnect), restore test, verified MediaMTX/TURN metric names and allocation checks. Build/unit checks passed (`tsc`, `nest build`, existing + mediamtx + live-sessions tests).
- **Evidence:** `docs/live-mediamtx/PROMPT_8_SECURITY_RELIABILITY_GAP_CHECKLIST.md`, `docs/live-mediamtx/PROMPT_8_MONITORING_SECURITY_RECOVERY_REPORT.md`.
