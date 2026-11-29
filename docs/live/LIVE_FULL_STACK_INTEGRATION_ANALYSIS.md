# TikNP LIVE — Full-Stack Integration Analysis & Mobile/Desktop Upgrade Plan

Date: 2026-11-28 · Scope: `apps/user` LIVE feature ↔ `backend` LIVE module ↔ MediaMTX infra

---

## 1. Architecture Overview

```
Browser (React SPA, apps/user)
  │  HTTPS/HTTP REST  →  NestJS backend :3001  (/api/v1/live/*, JWT auth)
  │  WSS              →  NestJS gateway    (/socket.io, namespace /live)
  │  SDP POST/PATCH   →  MediaMTX         :8889  (WHIP publish / WHEP playback)
  │                        │  authMethod: http
  │                        ▼
  │                  mediamtx-auth-proxy :3002  (injects x-mediamtx-hook-secret)
  │                        │
  │                        ▼
  │                  backend /api/v1/internal/live/mediamtx/auth
  │
  └─ runOnOnline/runOnOffline hooks (curl) → backend /internal/live/mediamtx/publish
```

### Key files

| Layer | File |
|---|---|
| Quick-start publish flow | `apps/user/src/features/live/pages/LiveQuickStartPage.tsx` |
| Studio (multi-guest) | `apps/user/src/features/live/pages/LiveCreatorStudioPage.tsx` |
| Room/watch | `apps/user/src/features/live/pages/LiveRoomPage.tsx` |
| REST client | `apps/user/src/features/live/api/liveApi.ts` + `apps/user/src/services/api.ts` |
| WebRTC publish | `apps/user/src/features/live/webrtc/webrtc-publisher.ts` |
| WebRTC playback | `apps/user/src/features/live/webrtc/webrtc-player.ts` |
| Shared publisher owner | `apps/user/src/features/live/webrtc/broadcastManager.ts` |
| ICE/STUN config | `apps/user/src/features/live/webrtc/ice-configuration.ts` |
| Camera/mic | `apps/user/src/features/live/webrtc/media-device-manager.ts` |
| Realtime | `apps/user/src/features/live/hooks/useLiveSocket.ts`, `backend/src/live/live.gateway.ts` |
| Session lifecycle | `backend/src/live/services/live-sessions.service.ts` |
| MediaMTX auth/hook endpoints | `backend/src/live/controllers/live-internal.controller.ts` |
| MediaMTX client | `backend/src/mediamtx/mediamtx.{service,client,config}.ts` |
| MediaMTX config | `infrastructure/docker/mediamtx/mediamtx.yml` |
| Auth relay | `infrastructure/docker/mediamtx/auth-proxy.cjs` |

---

## 2. End-to-End Flows

### 2.1 Go LIVE (quick start)

1. `getUserMediaSafe({video:{facingMode:'user'}, audio:true})` — camera/mic.
2. `POST /live/sessions` → 409 if an active session exists → fallback `GET /live/creator/me` reuses it.
3. Title → `PATCH /live/sessions/:id` → `POST /live/sessions/:id/prepare`.
   - Backend generates `token = randomBytes(24).hex`, stores **SHA-256 hash** + 1h expiry, status → `PREPARING`, assigns ingest node, returns `{whipUrl, whepUrl, hlsUrl, token, iceServers}`.
4. `WebRtcPublisher.start()` → `RTCPeerConnection` + `createOffer` → `POST {whipUrl}?token=…` with `Authorization: Bearer` + `Content-Type: application/sdp`.
5. MediaMTX → auth proxy → backend `authorizePublish(path, token)` → hash compare + state check → `{allowed:true}`.
6. `runOnOnline` hook → `confirmPublishingState` → `isPathPublishing` → `LIVE`.
7. Frontend polls `POST /live/sessions/:id/publisher/verify` (12 × 1.5s) → on verified, `broadcastManager.register(...)` → `navigate(/live/:id)`.

### 2.2 Watch

`GET /live/sessions` (visibility-filtered) → room page → `POST /:id/join` (viewer session) → `GET /:id/playback?mode=webrtc` returns WHEP URL + **short-lived read JWT** (`purpose:'live-read'`, 30–300s) → `WebRtcPlayer` WHEP; HLS fallback `index.m3u8?token=…`. Socket `/live` for chat/participants/hearts/gifts/battles.

### 2.3 Session state machine

`CREATED → PREPARING → PUBLISHING → LIVE ⇄ INTERRUPTED → ENDING → ENDED`, plus `CANCELLED`, `FAILED`. `canTransition()` guards every change; LIVE is only reachable via verified ingest (`transitionToLiveIfVerified`).

---

## 3. Defects Found & Fixed (2026-11-28)

| # | Symptom | Root cause | Fix |
|---|---|---|---|
| 1 | WHIP `401` on every publish | `mediamtxAuth` **awaited** `markPublishingByPath` + `confirmPublishingState` → `isPathPublishing()` calls MediaMTX API *while MediaMTX is blocked on that same WHIP request* → auth response >5s → auth-proxy `upstream_timeout` → proxy 502 → MediaMTX 401 | `live-internal.controller.ts`: fire-and-forget the state transitions; respond `{allowed:true}` immediately after `authorizePublish` |
| 2 | `runOnOnline/Offline` hooks dead | hooks curled `http://backend:3001` but `tiknp-backend` container is exited (backend runs natively) | `mediamtx.yml` ×2: `backend` → `host.docker.internal` |
| 3 | Latent proxy fragility | `http.globalAgent` keep-alive pooling vs Docker Desktop host-gateway idle-socket drops | `auth-proxy.cjs`: `agent:false` on upstream request; timeout 5s→10s |

Verified after fix: `POST /live/:id/whip?token=…` now returns `400` (SDP rejection) in ~60ms instead of `401` — auth layer passes.

### Remaining known issues

- **`creator_left_room`**: `LiveRoomPage.handleLeaveRoom` ends the session when host navigates away during `PREPARING/PUBLISHING` — a stray navigation during setup kills the broadcast.
- **ICE/STUN timeout**: `webrtcICEServers2: []` in mediamtx.yml; LAN-only dev works with host candidates, but symmetric NAT / real mobile networks need TURN (`MEDIAMTX_TURN_*`, coturn profile exists but is not enabled).
- **`localhost` URLs**: `MEDIAMTX_PUBLIC_WEBRTC_BASE_URL=http://localhost:8889` and `VITE_API_BASE_URL=http://localhost:3001` only work on the dev machine/emulator. Physical phones need LAN-IP URLs + firewall rules + (for media) the ICE/TURN story above.
- **Token rotation**: every `prepare` call without `idempotencyKey` rotates `publish_token_hash`; a second tab/device preparing the same session invalidates the first publisher's token → 401 `invalid_token`.
- **Auth response shape**: MediaMTX sends `token:""` and the real token only inside `query`; backend relies on `extractToken(body.query)` fallback — works, but fragile if MediaMTX changes field semantics. MediaMTX also sends a `url` field that the DTO whitelist rejects with 400 when sent as form fields (JSON path is fine).
- **No presence of `PATCH`/DELETE WHIP handling issues** — `attemptIceRestart` PATCHes `resourceUrl` with `If-Match` etag; untested against this MediaMTX version end-to-end.

---

## 4. Frontend ↔ Backend Contract Audit

### API surface (`liveApi.ts`)

Sessions CRUD/prepare/start/stop/end/cancel, `publisher/verify`, `connection-status`, `report-connection`, `playback`, `join/leave/heartbeat`, viewers, chat, reactions, gifts, battles, participants/media-token, creator history — all envelope-unwrapped via `unwrap()`.

### Gaps / risks

1. **Error shape inconsistency**: 409 detection in `LiveQuickStartPage` checks `e?.status === 409 || e?.statusCode === 409 || e?.response?.status === 409` — `api.ts` throws `ApiError{statusCode,status}`; the triple check is defensive but fragile. Centralize.
2. **`verifyPublisher` polling is the only LIVE gate** — if the socket is down, session can be LIVE with no realtime updates; conversely socket `live:` events should also drive status.
3. **No exponential backoff jitter** on verify polling (fixed 1.5s × 12 = 18s max; on slow networks ICE+DTLS may exceed this).
4. **Token in URL query** (`?token=`) — publish token (48 hex) and read JWT both travel in URLs → leaks into MediaMTX logs, browser history, proxies. WHIP spec allows `Authorization` header (already sent for publish); for WHEP/HLS the query param is the only option today — consider cookie-scoped or header-based auth at a reverse proxy.
5. **No device capability preflight**: `getUserMediaSafe` handles errors but there's no check for `RTCPeerConnection`, `mediaDevices`, secure context before starting; on old Android WebViews the flow fails late.
6. **No adaptive bitrate / simulcast / codec preference** — sender params are defaults; mobile uplink will suffer.
7. **`broadcastManager` is module-global** — works for SPA navigation, dies on full reload; no `beforeunload`/`pagehide` handler stops tracks/publisher → camera stays on / MediaMTX path lingers until hook timeout.
8. **Socket auth** uses `localStorage` token; on token refresh the socket isn't re-authenticated (known 401 socket issue class).
9. **Multi-tab**: two tabs can both publish; no `BroadcastChannel`/leader election for the camera.
10. **No HLS-first fallback UX on mobile**: `playback(mode)` lets server pick (`webrtc` if available) — no client-side capability probe to force HLS on weak devices.

### Backend gaps

1. Auth endpoint now non-blocking for publish — **read/play auth still does JWT verify + DB `assertCanViewSession` inline** (includes user/block/privacy lookups) — fine at current scale, cache later.
2. `authorizePublish` allows status `ENDING` — a publisher could re-publish while teardown runs; consider tightening.
3. Token TTL fixed 1h, no refresh endpoint for long streams — streams >1h lose publish ability on ICE restart/reconnect (new prepare needed, which requires owner action).
4. `recoverRuntimeState` watchdog reconciles on boot/interval — verify interval is configured in the running env.
5. Idempotency: `prepare` supports `idempotencyKey` but frontend never sends one — add one (e.g., `sessionId+attempt`) so retries don't rotate tokens.

---

## 5. Upgrade Plan — Mobile + Desktop

### Phase A — Correctness & resilience (do first)

1. **Frontend**: pass `idempotencyKey` to `prepareSession`; reuse it across retries of the same Go-LIVE attempt.
2. **Frontend**: increase verify window (e.g., 20 × 2s) and add jitter; treat socket `session.status` events as an additional LIVE signal.
3. **Frontend**: add `pagehide`/`visibilitychange` handler → `broadcastManager.stop()` or at least stop tracks when the quick-start/room unmounts unexpectedly (careful: don't kill publish on tab switch — use `pagehide` only).
4. **Backend**: tighten `authorizePublish` states (drop `ENDING`), add publish-token refresh endpoint (`POST /sessions/:id/publish-token/refresh`) for >1h streams.
5. **Infra**: keep `agent:false` + 10s timeout in auth-proxy; document that backend must be reachable at `MEDIAMTX_AUTH_UPSTREAM_URL` (host.docker.internal for native dev, `backend:3001` for compose).

### Phase B — Mobile publishing quality

6. **Adaptive sender params**: `RTCRtpSender.setParameters` — cap `maxBitrate` (~2.5 Mbps), `degradationPreference:'maintain-framerate'`, prefer H.264 baseline for iOS Safari compatibility (`codecPreferences` on transceiver), `contentHint='motion'`/`'detail'`.
7. **Device preflight screen**: enumerate cameras/mics (`enumerateDevices`), let user pick front/back + mic, show permission-denied recovery (iOS requires user gesture; PWA vs Safari differences).
8. **Screen-share / camera-switch**: `replaceTrack` exists — wire device-switch UI; handle iOS `devicechange` quirks.
9. **Orientation/locks**: lock portrait for quick-start; release on unmount; handle `resize` for sender re-negotiation not needed (track replace only).
10. **Backgrounding**: on `visibilitychange→hidden`, optionally pause video sender (`sender.track.enabled=false`) to save battery/data; resume on visible. Show "you're live" persistent notification where supported.
11. **Network resilience**: ICE restart already implemented — surface phase to UI (`connection-state.ts` phases) instead of silent spinner; add `reportConnection` calls on phase transitions (endpoint exists, publisher doesn't call it).

### Phase C — Mobile viewing quality

12. **HLS-first on cellular/weak devices**: detect `navigator.connection.effectiveType`/`saveData`, offer quality picker; WHEP for good connections.
13. **AVPlayer fallback**: `<video>` HLS on iOS Safari (native HLS), MSE/hls.js elsewhere; already have hlsUrl — wire a player component with retry.
14. **Socket reconnection**: exponential backoff + rejoin with `viewerSessionId` resume; heartbeat already exists — ensure it survives backgrounding (use `setInterval` throttled by OS — consider `navigator.sendBeacon` on hide).
15. **Touch UX**: double-tap heart already? verify gesture handling doesn't conflict with scroll; add haptic where available.

### Phase D — Desktop & production hardening

16. **Multi-guest studio**: `LiveCreatorStudioPage` + participants/media-token flow exists — verify WHIP per-participant path (`/p/:participantId`) auth path in `authorizeParticipantPublish`; add capacity UX.
17. **Observability**: emit `live:` socket events + Prometheus metrics already scraped (`:9998`) — add auth-deny reason counters, publish latency histogram, per-session viewer counts to Grafana dashboards (`infrastructure/docker/monitoring/grafana/dashboards/tiknp-live-streaming.json`).
18. **TURN for real networks**: enable coturn profile, populate `MEDIAMTX_TURN_URLS/USERNAME/CREDENTIAL`, generate short-lived TURN creds server-side (next step: `issueMediaToken`-style endpoint returning ICE servers incl. TURN).
19. **HTTPS**: WHIP/WHEP + getUserMedia require secure context — put a TLS-terminating reverse proxy (Caddy/nginx) in front of :3001/:8889 for LAN/production; `webrtcEncryption` stays off behind proxy or enable with certs.
20. **Config externalization**: replace hardcoded `host.docker.internal` hook URLs with env-substituted values per environment (compose `${MEDIAMTX_BACKEND_INTERNAL_URL:-http://backend:3001}`); document in `docs/live-mediamtx/19_LOCAL_STREAMING_SETUP.md`.

### Phase E — Testing

21. Add Playwright/mobile-emulation E2E: quick-start → prepare → publish (use `chrome://webrtc-internals` dumps) → verify LIVE → join as second client → chat/gift → leave/end → assert token revoked & MediaMTX path deleted.
22. Chaos tests: kill backend mid-publish (expect INTERRUPTED→recover), drop network 10s (ICE restart), rotate publish token mid-stream.
23. Load test: N viewers WHEP + HLS mix against one publisher; watch `:9998` metrics + auth-proxy p99.

---

## 6. Environment Checklist (current dev box)

- [x] Postgres `tiknp-postgres`, Redis `tiknp-redis`, MinIO `tiknp-minio` — up
- [x] MediaMTX `tiknp-mediamtx` (:8889 WHIP/WHEP, :8888 HLS, :9997 API) — up, config reloaded
- [x] `tiknp-mediamtx-auth-proxy` :3002 — up, `agent:false`, 10s upstream timeout, upstream `host.docker.internal:3001`
- [x] Backend native on :3001 (compose `tiknp-backend` intentionally exited) — health ok
- [x] `MEDIAMTX_HOOK_SECRET` identical in `backend/.env`, root `.env`, proxy env
- [ ] coturn / TURN — not enabled
- [ ] HTTPS / LAN-IP URLs for physical devices — not configured
- [ ] `VITE_API_BASE_URL` — confirm it points to the right host for the device under test
