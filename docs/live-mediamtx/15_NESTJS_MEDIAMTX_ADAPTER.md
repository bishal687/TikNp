# 15 — NestJS MediaMTX Adapter (Prompt 2)

**Date:** 2026-11-14  
**Scope:** Dedicated integration layer for MediaMTX connectivity/config/health in NestJS. No LIVE session business APIs implemented.

## 1. Implementation
| Path | Responsibility |
|---|---|
| `backend/src/mediamtx/mediamtx.module.ts` | Nest module; exports config and service |
| `backend/src/mediamtx/mediamtx.config.ts` | Typed config resolution/validation (`ConfigService` namespace `mediamtx`), endpoint config, auth header helper, timeout bounds |
| `backend/src/mediamtx/mediamtx.client.ts` | HTTP client to MediaMTX API with timeout/abort, status handling, safe logging (no credentials) |
| `backend/src/mediamtx/mediamtx.service.ts` | Health check classification, endpoint config exposure, service-info retrieval hook |
| `backend/src/mediamtx/mediamtx.types.ts` | Typed health/endpoint models |
| `backend/src/mediamtx/exceptions/mediamtx.exception.ts` | Typed errors: configuration, authentication, unavailable, timeout |

## 2. App integration
- Config namespace registered: `mediamtxConfig` in `backend/src/config/index.ts` and `ConfigModule.forRoot` load list in `backend/src/app.module.ts`.
- `MediaMtxModule` imported in `AppModule` (and `HealthModule`) for DI.

## 3. Environment variables (validated/used)
- `MEDIAMTX_ENABLED` (default `true`)
- `MEDIAMTX_API_URL` (internal management URL, required when enabled)
- `MEDIAMTX_API_USERNAME`, `MEDIAMTX_API_PASSWORD` (optional, must be paired)
- `MEDIAMTX_METRICS_URL` (documented/configured; collection/verification not implemented)
- `MEDIAMTX_REQUEST_TIMEOUT_MS` (bounded)
- `MEDIAMTX_PUBLIC_WEBRTC_BASE_URL`, `MEDIAMTX_PUBLIC_HLS_BASE_URL`, `MEDIAMTX_PUBLIC_PLAYBACK_BASE_URL`, `MEDIAMTX_PUBLISH_BASE_URL`
- `MEDIAMTX_EXTERNAL_AUTH_ENABLED` (flag only; hook integration **NOT IMPLEMENTED**)

Added to: `backend/.env.example`, root `.env.example`, `infrastructure/.env.example`.

## 4. Behavior and error handling
- **Disabled:** returns `disabled`/healthy-not-required status (integration off).
- **Configuration error:** missing/invalid API URL or mismatched credentials → `configuration_error` (degraded).
- **Authentication failure:** HTTP 401/403 from MediaMTX API → `authentication_failure`.
- **Timeout:** abort/timeout → `network_timeout`.
- **Unavailable:** connection failures or other non-OK API responses → `unavailable`.
- **Reachable:** successful probe to `/v3/config/global/get` (v3 path used as baseline for pinned v1.15.0; **verify against actual running version**) → `healthy/reachable`.
- Credentials never logged; logs include status/latency/message context only.

## 5. Supported API interactions (current)
- **Probe/GET:** `/v3/config/global/get` for reachability/config-read check (read-only). No write/control operations.
- **Not implemented:** path/session CRUD, auth hook callbacks, metrics scraping/parsing, playback/publish orchestration (Prompt 3+).

## 6. Tests
- Unit tests added: `backend/test/unit/mediamtx-tests.ts` (mocked config/client) covering disabled, config error, auth failure, reachable, endpoint config.
- Execution: **NOT TESTED** in this environment here if TypeScript/ts-node tooling not invoked for this file; include in test run as documented in completion report. Existing test suites not modified.

## 7. Limitations
- Assumes MediaMTX Control API enabled and reachable at configured internal URL; endpoint path availability must be verified for v1.15.0.
- No retry/circuit-breaker/backoff policy beyond single request timeout.
- No caching of health results; each check performs a live probe.

## Prompt 5 status update (2026-11-15)
- **Frontend:** Added real WebRTC modules pps/user/src/features/live/webrtc/{webrtc-types,ice-configuration,media-device-manager,connection-state,webrtc-publisher,webrtc-player}.ts; Creator Studio implements getUserMedia preview/device select/mute/camera toggle, WHIP publish flow, backend publisher verification polling, connection/status/duration UI (pps/user/src/features/live/pages/LiveCreatorStudioPage.tsx); Viewer room implements WHEP playback, autoplay/unmute/fullscreen/retry/cleanup/end-state handling (pps/user/src/features/live/pages/LiveRoomPage.tsx).
- **Backend:** Publish/playback descriptors now include WHIP/WHEP/HLS URLs, ICE servers, transport metadata; added POST /api/v1/live/sessions/:id/publisher/verify, GET /api/v1/live/sessions/:id/connection-status, POST /api/v1/live/sessions/:id/report-connection (ackend/src/live/controllers/live.controller.ts, services/live-sessions.service.ts, dto/session-actions.dto.ts); ICE config/env parsing (ackend/src/config/index.ts, mediamtx/mediamtx.config.ts, mediamtx.service.ts, mediamtx.types.ts).
- **Status:** **PARTIALLY IMPLEMENTED / NOT TESTED** for real browser↔MediaMTX streaming (no runtime Docker+DB+Redis+MediaMTX E2E executed here). Unit/build checks PASS (see Prompt 5 report).
