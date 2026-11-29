# 16 — Streaming Network Configuration (Prompt 2)

**Date:** 2026-11-14  
**Status:** Foundation configuration/documentation. Production values (public IPs, DNS, TLS, TURN, CDN) **NOT CONFIGURED**.

## 1. Internal vs public addressing
| Purpose | Variable | Scope | Notes |
|---|---|---|---|
| Backend → MediaMTX management API | `MEDIAMTX_API_URL` | Internal only | Must resolve inside Docker/K8s/private network (e.g. `http://mediamtx:9997`) |
| Metrics scrape target | `MEDIAMTX_METRICS_URL` | Internal only | Do not expose publicly |
| WebRTC signaling (clients) | `MEDIAMTX_PUBLIC_WEBRTC_BASE_URL` | Public/authorized | Frontend receives only authorized config in future stages |
| HLS playback (clients) | `MEDIAMTX_PUBLIC_HLS_BASE_URL` | Public/authorized/CDN | Prefer CDN/front domain in prod |
| Playback descriptor base | `MEDIAMTX_PUBLIC_PLAYBACK_BASE_URL` | Public/authorized | Optional aggregate/base |
| Publish endpoint base | `MEDIAMTX_PUBLISH_BASE_URL` | Authorized publishers only | Issued via control plane in future stages |
| TURN | `TURN_SERVER_URL` + coturn config | Public relay + internal control | Requires credential strategy; placeholder only |

## 2. Port/protocol table (MediaMTX v1.15.0 foundation)
| Port | Proto | Service | Required for | Default exposure (dev) |
|---:|---|---|---|---|
| 9997 | TCP | Control API | Backend health/control (verified endpoints) | **Internal only** |
| 9998 | TCP | Metrics | Prometheus scrape | **Internal only** |
| 8889 | TCP | WebRTC HTTP | WHIP/WHEP-style signaling (per MediaMTX config) | Published |
| 8189 | UDP | WebRTC ICE | Media (ICE candidates) | Published |
| 8888 | TCP | HLS | LL-HLS playback segments/manifest | Published (CDN in prod) |
| 8554 | TCP | RTSP | Tools/debug (optional) | Published in dev; restrict/disable prod |
| 1935 | TCP | RTMP | Ingest (disabled in foundation) | Not exposed |

## 3. WebRTC networking requirements
- HTTP signaling port alone is **insufficient** for functional WebRTC media; UDP ICE connectivity (8189 and/or ephemeral ranges per environment) and reachable candidates are required.
- **NAT traversal:** configure public/advertised ICE candidates/hosts (`webrtcAdditionalHosts`/IPs as per v1.15.0 verified config) and deploy **TURN** (coturn) for restrictive networks. **Not finalized/NOT IMPLEMENTED.**
- **STUN:** optional for dev discovery; production typically requires TURN.
- **TLS:** required for browser WebRTC in secure contexts in production (terminate at proxy/LB/CDN as appropriate).

## 4. HLS networking requirements
- HTTP delivery over 8888 (or fronted URL); CDN recommended for scale.
- LL-HLS settings in config are baseline; tune/verify with real clients and CDN caching behavior.

## 5. Firewall / security group guidance (to apply per environment)
- Allow inbound: 8889/tcp, 8189/udp, 8888/tcp (and TURN ports if used) only where needed.
- Deny inbound/public: 9997/tcp, 9998/tcp, 5432/tcp (Postgres), 6379/tcp (Redis), internal node ports.
- Allow backend egress to MediaMTX 9997/9998 on private network only.
- Restrict RTSP 8554 or disable when unused.

## 6. Docker Compose networking
- Additive stack uses bridge network `tiknp-live-infra`; backend reaches MediaMTX by service name `mediamtx`.
- Existing root stack uses `tiknp-network`; cross-stack integration requires explicit network attachment or unified compose (documented, not auto-wired).

## 7. Verification status
- Compose port mappings: **PASS** (config validation).
- End-to-end WebRTC/HLS media flow: **NOT TESTED** (requires runtime, correct ICE/TURN, and client/publisher tooling).
- TURN functional validation: **NOT IMPLEMENTED/NOT TESTED**.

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
