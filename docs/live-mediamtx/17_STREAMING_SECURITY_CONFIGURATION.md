# 17 — Streaming Security Configuration (Prompt 2)

**Date:** 2026-11-14  
**Status:** Secure-by-default foundation posture; external auth and production hardening **PARTIAL/NOT IMPLEMENTED**.

## 1. Applied defaults
- **Anonymous publishing:** not enabled by default config (no publish user/pass; path template requires publisher). **However**, enforceable publish authorization via NestJS external hook is **NOT IMPLEMENTED** pending verified MediaMTX v1.15.0 mechanism.
- **Internal management APIs:** MediaMTX `api` and `metrics` exposed inside container/network only; host port publishing removed by default in `infrastructure/docker-compose.yml`.
- **Secrets:** no real credentials committed; env/example placeholders only; backend does not log MediaMTX credentials.
- **Container hardening:** `no-new-privileges`, non-root MediaMTX user, read-only config mount, init, graceful stop periods.
- **RTMP:** disabled. **RTSP:** enabled for dev/tools; must be restricted/disabled in hardened environments.
- **Postgres/Redis:** not exposed by this additive stack; root compose remains dev-scoped and must not be publicly exposed.

## 2. Authentication and authorization (required, pending)
- **External authorization (NestJS control plane):** **NOT IMPLEMENTED**. Must use a **verified supported** MediaMTX v1.15.0 mechanism (HTTP/external auth actions/hooks per official docs) to allow/deny publish/read per session/token.
- **Internal endpoint protection:** future hooks must use network policy + strong shared secret/HMAC/mTLS/signature and idempotency; not yet implemented.
- **Token/stream key handling:** no issuance/verification implemented; when added, store hashes/metadata only with short TTL and binding to session/user/path/node.

## 3. Network security
- Separate internal management (`MEDIAMTX_API_URL`, metrics) from public media endpoints; never return internal URLs/credentials to browser clients.
- Apply firewall/security groups per `16_STREAMING_NETWORK_CONFIGURATION.md`.
- TLS termination required for production public signaling/HLS/APIs.

## 4. Endpoint exposure controls
| Component | Public? | Control |
|---|---|---|
| MediaMTX API 9997 | No | No host publish; private network only |
| MediaMTX metrics 9998 | No | No host publish; scrape internally |
| WebRTC 8889/8189 | Yes (scoped) | AuthZ required (pending), firewall/TLS |
| HLS 8888 | Yes (scoped) | CDN/tokenization later, firewall/TLS |
| RTSP 8554 | Dev only | Disable/restrict in prod |
| Backend `/api/v1/health/streaming` | Internal/admin intent | **Exposed on backend API in current implementation**; does not leak credentials but reveals reachability/status — restrict behind auth/network in production hardening (follow-up) |

## 5. Configuration validation
- Env validation in adapter: enabled flag, URL format, paired credentials, bounded timeout.
- Compose/Mediamtx config syntax: **PASS** via `docker compose config` (not a guarantee of runtime semantic correctness for all v1.15.0 keys).

## 6. Outstanding security actions (before production/live enablement)
1. Verify and implement MediaMTX external auth integration for publish/read.
2. Remove/restrict public access to RTSP and streaming health endpoint as appropriate.
3. Add TLS, TURN credentials, signed HLS/WebRTC access, rate limiting, and audit logging.
4. Security review/pen-test of hooks, token flows, and media endpoints. Not performed.

## Prompt 5 status update (2026-11-15)
- **Frontend:** Added real WebRTC modules pps/user/src/features/live/webrtc/{webrtc-types,ice-configuration,media-device-manager,connection-state,webrtc-publisher,webrtc-player}.ts; Creator Studio implements getUserMedia preview/device select/mute/camera toggle, WHIP publish flow, backend publisher verification polling, connection/status/duration UI (pps/user/src/features/live/pages/LiveCreatorStudioPage.tsx); Viewer room implements WHEP playback, autoplay/unmute/fullscreen/retry/cleanup/end-state handling (pps/user/src/features/live/pages/LiveRoomPage.tsx).
- **Backend:** Publish/playback descriptors now include WHIP/WHEP/HLS URLs, ICE servers, transport metadata; added POST /api/v1/live/sessions/:id/publisher/verify, GET /api/v1/live/sessions/:id/connection-status, POST /api/v1/live/sessions/:id/report-connection (ackend/src/live/controllers/live.controller.ts, services/live-sessions.service.ts, dto/session-actions.dto.ts); ICE config/env parsing (ackend/src/config/index.ts, mediamtx/mediamtx.config.ts, mediamtx.service.ts, mediamtx.types.ts).
- **Status:** **PARTIALLY IMPLEMENTED / NOT TESTED** for real browser↔MediaMTX streaming (no runtime Docker+DB+Redis+MediaMTX E2E executed here). Unit/build checks PASS (see Prompt 5 report).

---
## Prompt 8 status update (2026-11-15) — Monitoring, Security, Recovery (evidence-backed)
- **Implemented (code/config):** Prometheus scrape/alerting artifacts (`infrastructure/docker/monitoring/prometheus.yml`, `alerts/tiknp-alerts.yml`, `alertmanager/alertmanager.yml`, monitoring compose with Alertmanager), Grafana dashboards (`tiknp-application.json`, `tiknp-live-streaming.json`, `tiknp-live-social.json`) and Loki datasource/provisioning, centralized logging overlay configs (`infrastructure/docker-compose.logging.yml`, Loki/Promtail configs), backup/restore scripts (`infrastructure/scripts/backup-postgres.ps1`, `restore-postgres.ps1`).
- **Backend implemented:** `/api/v1/metrics` + metrics registry/service/interceptor, request-id and security headers middleware, global exception filter (sanitized 5xx), body limits/CORS hardening/shutdown hooks, liveness/readiness/streaming health separation with safer exposure (`/health/live`, `/health/ready`, restricted `/health/streaming`), internal hook-secret enforcement in production.
- **Partially implemented:** WS/gift/chat/notification/live recovery metric emission across all runtime paths, per-route rate limiting and full abuse controls, structured JSON/OTel tracing, DB pool/queue/exporter metrics, container/node/exporter dashboards, comprehensive secret-redaction audit.
- **Blocked/Not tested:** runtime stack validation (Prometheus/Grafana/Alertmanager/Loki), alert firing/external notifications, integration/security/failure simulations (MediaMTX/Redis/PostgreSQL/TURN/HLS/CDN/WS reconnect), restore test, verified MediaMTX/TURN metric names and allocation checks. Build/unit checks passed (`tsc`, `nest build`, existing + mediamtx + live-sessions tests).
- **Evidence:** `docs/live-mediamtx/PROMPT_8_SECURITY_RELIABILITY_GAP_CHECKLIST.md`, `docs/live-mediamtx/PROMPT_8_MONITORING_SECURITY_RECOVERY_REPORT.md`.
