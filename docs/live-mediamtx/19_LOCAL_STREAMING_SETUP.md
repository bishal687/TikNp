# 19 — Local Streaming Setup (Prompt 2)

**Date:** 2026-11-14  
**Applies to:** additive `infrastructure/docker-compose.yml` live foundation. Root `docker-compose.yml` remains the primary dev stack for existing app services.

## 1. Prerequisites
- Docker Desktop / Docker Engine with Compose v2 (`docker compose`)
- Repo root: `C:\Users\Bishal\OneDrive\Desktop\Projects\TikNP` (adjust paths for shell)
- No cloud services, no real credentials required

## 2. Configuration
1. Review `infrastructure/.env.example` (no secrets required for basic config validation; change placeholder passwords if exposing services).
2. MediaMTX config: `infrastructure/docker/mediamtx/mediamtx.yml` (mounted read-only). API/metrics remain internal by default.
3. Backend integration env (when running backend against MediaMTX): `MEDIAMTX_API_URL=http://mediamtx:9997` inside compose network.

## 3. Build and start (additive live infra)
```powershell
# From repo root
docker compose -f infrastructure/docker-compose.yml --env-file infrastructure/.env.example config
docker compose -f infrastructure/docker-compose.yml --env-file infrastructure/.env.example up -d --build
```
Optional monitoring overlay (after base network exists):
```powershell
docker compose -f infrastructure/docker-compose.yml -f infrastructure/docker-compose.monitoring.yml --env-file infrastructure/.env.example up -d
```
Optional TURN placeholder (not production-ready):
```powershell
docker compose -f infrastructure/docker-compose.yml --env-file infrastructure/.env.example --profile turn up -d coturn
```
Alias form (if supported): `docker compose -f infrastructure/docker-compose.live.yml --env-file infrastructure/.env.example up -d`

## 4. Stop / remove
```powershell
docker compose -f infrastructure/docker-compose.yml --env-file infrastructure/.env.example down
# Remove volumes only if you intend to delete recordings/data:
docker compose -f infrastructure/docker-compose.yml --env-file infrastructure/.env.example down -v
```

## 5. Inspect logs and status
```powershell
docker compose -f infrastructure/docker-compose.yml --env-file infrastructure/.env.example ps
docker compose -f infrastructure/docker-compose.yml --env-file infrastructure/.env.example logs -f mediamtx
docker compose -f infrastructure/docker-compose.yml --env-file infrastructure/.env.example logs -f backend
docker inspect --format='{{json .State.Health}}' tiknp-mediamtx
```

## 6. Check service health
- **MediaMTX container health:** based on internal API probe (`wget http://127.0.0.1:9997/v3/config/global/get` inside container).
- **Backend general:** `GET http://localhost:3001/api/v1/health`
- **Backend streaming integration:** `GET http://localhost:3001/api/v1/health/streaming` (requires backend running and able to reach `MEDIAMTX_API_URL`; DB connectivity required for full app boot in this codebase)

Example (PowerShell):
```powershell
Invoke-RestMethod http://localhost:3001/api/v1/health/streaming | ConvertTo-Json -Depth 6
```

## 7. Local connection verification (Prompt 2 expectations)
| Check | How | Status in this environment |
|---|---|---|
| Docker config valid | `docker compose ... config --quiet` | **PASS** (validated for live infra) |
| MediaMTX starts & healthy | `up -d mediamtx` + container health | **NOT TESTED** (runtime) |
| NestJS reaches MediaMTX | backend up with `MEDIAMTX_API_URL` + `/api/v1/health/streaming` | **NOT TESTED** (requires backend+deps runtime) |
| NestJS detects failure | stop mediamtx or bad URL then query health endpoint | **NOT TESTED** (runtime) |
| Unauthorized publishing rejected | external auth integration + publish attempt | **NOT IMPLEMENTED** |
| Authorized publishing configured | control-plane tokens/hooks + publisher client | **NOT IMPLEMENTED** |
| WebRTC/HLS config valid | config review + runtime probe + client test | **PARTIAL** (config present; runtime/client **NOT TESTED**) |
| Browser WebRTC publish test | real browser/client flow | **PENDING** (not yet implemented/verified) |

## 8. Diagnosing WebRTC problems
- Confirm 8889/tcp reachable for signaling and 8189/udp for ICE; check firewall/NAT.
- Verify browser secure context/TLS requirements for production-like tests.
- Inspect MediaMTX logs for ICE/publish errors: `docker logs tiknp-mediamtx`.
- If clients behind strict NAT, configure and validate TURN (`coturn` profile is placeholder only).
- Ensure public ICE candidates/hosts are configured for non-localhost networks (not set in foundation config).
- HLS issues: verify `http://localhost:8888/<path>/index.m3u8` availability once a real path is published (publishing flow **NOT IMPLEMENTED**).

## 9. Integration with existing root stack
- Root compose provides Postgres/Redis/MinIO; additive stack does not. To run backend container from additive stack successfully, provide valid `DATABASE_URL`/`REDIS_*`/storage env pointing to reachable services (e.g. attach networks or run unified composition) — **environment-specific, not automated here**.
---
## Prompt 8 status update (2026-11-15) — Monitoring, Security, Recovery (evidence-backed)
- **Implemented (code/config):** Prometheus scrape/alerting artifacts (`infrastructure/docker/monitoring/prometheus.yml`, `alerts/tiknp-alerts.yml`, `alertmanager/alertmanager.yml`, monitoring compose with Alertmanager), Grafana dashboards (`tiknp-application.json`, `tiknp-live-streaming.json`, `tiknp-live-social.json`) and Loki datasource/provisioning, centralized logging overlay configs (`infrastructure/docker-compose.logging.yml`, Loki/Promtail configs), backup/restore scripts (`infrastructure/scripts/backup-postgres.ps1`, `restore-postgres.ps1`).
- **Backend implemented:** `/api/v1/metrics` + metrics registry/service/interceptor, request-id and security headers middleware, global exception filter (sanitized 5xx), body limits/CORS hardening/shutdown hooks, liveness/readiness/streaming health separation with safer exposure (`/health/live`, `/health/ready`, restricted `/health/streaming`), internal hook-secret enforcement in production.
- **Partially implemented:** WS/gift/chat/notification/live recovery metric emission across all runtime paths, per-route rate limiting and full abuse controls, structured JSON/OTel tracing, DB pool/queue/exporter metrics, container/node/exporter dashboards, comprehensive secret-redaction audit.
- **Blocked/Not tested:** runtime stack validation (Prometheus/Grafana/Alertmanager/Loki), alert firing/external notifications, integration/security/failure simulations (MediaMTX/Redis/PostgreSQL/TURN/HLS/CDN/WS reconnect), restore test, verified MediaMTX/TURN metric names and allocation checks. Build/unit checks passed (`tsc`, `nest build`, existing + mediamtx + live-sessions tests).
- **Evidence:** `docs/live-mediamtx/PROMPT_8_SECURITY_RELIABILITY_GAP_CHECKLIST.md`, `docs/live-mediamtx/PROMPT_8_MONITORING_SECURITY_RECOVERY_REPORT.md`.
