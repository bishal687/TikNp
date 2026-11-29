# DOCKER_INFRASTRUCTURE.md

**Prompt:** 2 — Infrastructure Foundation  
**Date:** 2026-11-14  
**Status:** Foundation scaffolding created (local/dev-oriented). No cloud resources provisioned.

## 1. Existing Docker setup (inspected)

- **Root `docker-compose.yml`:** existing dev stack `backend`, `postgres:16-alpine`, `redis:7-alpine`, `minio` on `tiknp-network` with named volumes, healthchecks, host port mappings (3001/5432/6379/9000/9001). Backend mounts source/dist/node_modules and runs `node dist/main` (compose override). **Preserved unchanged.**
- **`backend/Dockerfile`:** dev-oriented (`node:20-alpine`, copies source, non-root user created, `npm run start:dev`). **Preserved unchanged.**
- **No root `.dockerignore`/dedicated infra compose found prior to Prompt 2.**

## 2. What was created

| Path | Purpose |
|---|---|
| `infrastructure/docker/backend/Dockerfile` | Multi-stage, production-oriented image foundation (pinned base `node:20.18.1-alpine3.21`, `npm ci`, build, runtime with prod deps only, non-root `app`, healthcheck, `node dist/main`). Build context documented as repo root. |
| `infrastructure/docker/mediamtx/Dockerfile` | Pinned MediaMTX runtime image (`bluenviron/mediamtx:v1.15.0` binaries copied into `alpine:3.21.3`), non-root `mediamtx`, config mounted at `/config/mediamtx.yml`, internal healthcheck via API. |
| `infrastructure/docker/mediamtx/mediamtx.yml` | Foundation MediaMTX config (mounted, not baked): API/metrics internal, WebRTC+HLS enabled, RTSP on, RTMP off, placeholder path policy `~^live/.+$`, no hardcoded public IPs/domains, **no anonymous production publishing** (control-plane auth integration deferred). |
| `infrastructure/docker/monitoring/prometheus.yml` | Basic scrape config (Prometheus, backend `/api/v1/metrics` placeholder, MediaMTX `:9998/metrics`); metric names must be verified against pinned version. |
| `infrastructure/docker/monitoring/grafana/**` | Provisioned Prometheus datasource, dashboard provider, basic foundation dashboard. |
| `infrastructure/docker/scripts/up-dev.ps1` | Convenience script for infra compose (optional monitoring overlay). |
| `infrastructure/docker-compose.yml` | Additive local infra stack: `backend` (built from infra Dockerfile), `mediamtx`, optional `coturn` (profile `turn`). Separate network/volumes; does not duplicate root Postgres/Redis/MinIO. |
| `infrastructure/docker-compose.monitoring.yml` | Optional overlay: Prometheus v2.55.1, Grafana 11.3.0 with persistent volumes, healthchecks. |
| `infrastructure/.env.example` | Placeholder-only env template for infra stack (no real secrets). |

## 3. Image and runtime security posture (foundation)

- **Pinned versions:** `node:20.18.1-alpine3.21`, `alpine:3.21.3`, `bluenviron/mediamtx:v1.15.0`, `prom/prometheus:v2.55.1`, `grafana/grafana:11.3.0`, `coturn/coturn:4.6.3-alpine`.
- **Non-root:** backend runtime user `app`; MediaMTX user `mediamtx`; official monitoring images run per upstream defaults (review/harden for production).
- **Healthchecks:** backend HTTP `/api/v1/health`; MediaMTX API `:9997`; Prometheus/Grafana `/-/healthy` and `/api/health`.
- **Secrets:** not in Dockerfiles; `.env.example` placeholders only; compose uses env interpolation.
- **Hardening flags:** `no-new-privileges`, `init`, `tmpfs /tmp` (backend), graceful stop periods.
- **Port exposure:** MediaMTX API/metrics **not published** to host by default; only signaling/HLS/RTSP mapped for local validation as configured.

## 4. Networks, volumes, persistence

- **Network:** `tiknp-live-infra` bridge (isolated). Root stack remains on `tiknp-network`.
- **Volumes:** `tiknp_mediamtx_recordings` (MediaMTX data path), `tiknp_prometheus_data`, `tiknp_grafana_data`. **`docker compose down` without `-v` preserves volumes.**
- **PostgreSQL/Redis:** not duplicated; infra backend expects external/compatible data services via env (`DATABASE_URL`, `REDIS_*`) per deployment guide.

## 5. Exposed ports (infra stack, defaults)

| Service | Port | Proto | Purpose | Public exposure guidance |
|---|---|---|---|---|
| backend | 3001 | TCP | NestJS API (`/api/v1`) | Via reverse proxy/TLS in non-dev; do not expose DB/Redis |
| mediamtx | 8889 | TCP | WebRTC HTTP signaling (WHIP/WHEP-style per MediaMTX) | Controlled ingress; TLS termination as designed |
| mediamtx | 8189 | UDP | WebRTC ICE/UDP media | Requires UDP-capable LB/firewall rules in cluster/cloud |
| mediamtx | 8888 | TCP | HLS (LL-HLS capable config) | Typically behind CDN/reverse proxy |
| mediamtx | 8554 | TCP | RTSP (optional/debug) | Disable/unpublish in hardened/prod environments |
| mediamtx | 9997 | TCP | Control API (internal) | **Never public** |
| mediamtx | 9998 | TCP | Prometheus metrics (internal) | **Never public**; scrape on internal network |
| coturn (profile) | 3478 | TCP/UDP | STUN/TURN | Expose only as required with proper auth/TLS/certs |
| prometheus (overlay) | 9090 | TCP | Metrics UI/API | Restrict access (admin/VPN) |
| grafana (overlay) | 3002→3000 | TCP | Dashboards | Restrict access; change admin creds |

## 6. Known gaps / limitations

- Infra backend image assumes compiled `dist/` (build stage runs `npm run build`); integration with root dev workflow (source mounts/hot reload) intentionally differs from root compose.
- Existing root compose still contains dev credentials/port exposures; unchanged per scope but should be hardened separately.
- MediaMTX auth hooks, TURN credential integration, multi-node routing, and CDN not implemented (future prompts).
- No automatic cloud provisioning, no Kubernetes runtime deployment performed.

## 7. Validation

- `docker compose -f infrastructure/docker-compose.yml --env-file infrastructure/.env.example config --quiet` → **PASS**
- `docker compose -f infrastructure/docker-compose.yml -f infrastructure/docker-compose.monitoring.yml --env-file infrastructure/.env.example config --quiet` → **PASS**
- Root `docker compose -f docker-compose.yml config --quiet` → **PASS** (no regression)
- Image builds / container runtime bring-up: **NOT TESTED** in this run (document as required).
