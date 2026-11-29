# TIKNP_LIVE_PHASE_0_SYSTEM_AUDIT.md

**TikNP LIVE — Phase 0: Complete System Audit**
**Status:** Audit only — no application code, configuration, migrations, or infrastructure changed.
**Inspected at:** `C:\Users\Bishal\OneDrive\Desktop\Projects\TikNP` (project root)
**Classification key:** Implemented & Verified | Implemented but not runtime verified | Partially implemented | Missing | Broken | Unknown

---

## 1. Repository and architecture (Task A)

### 1.1 Project root and layout
- **Project root:** `C:\Users\Bishal\OneDrive\Desktop\Projects\TikNP` (git repo). Git metadata reports `C:/Users/Bishal` as `rev-parse --show-toplevel`; all paths in this audit treat the `TikNP` folder as the application root.
- **Monorepo:** npm workspaces (`apps/*`, `packages/*`) in root `package.json` (concurrently dev tooling only).
- **`apps/user`:** React 19 + TypeScript 5.6 + Vite 6 + Tailwind 4 user-facing SPA. Entry `apps/user/src/main.tsx`; dual route trees exist (`apps/user/src/App.tsx` and `apps/user/src/app/App.tsx`) — a maintenance risk, but both are LIVE-aware in `apps/user/src/app/App.tsx` (see 1.3).
- **`apps/admin`:** React + Vite + TypeScript admin dashboard (separate build).
- **`packages/shared`:** shared package (package.json + src); limited LIVE reuse observed.
- **`backend`:** NestJS 12 + TypeORM + PostgreSQL + Redis + Socket.IO.
- **`infrastructure/`:** docker compose, kubernetes, terraform skeletons, MediaMTX config, scripts.
- **`docs/`:** documentation, including extensive prior LIVE audits under `docs/live-mediamtx/` (65 files) and `docs/live-infrastructure/` (26 files).
- **`tools/stage2-2-harness/`:** browser harness + evidence JSONs for single-publisher WebRTC verification (not part of app runtime).

### 1.2 Frontend applications
| App | Location | Role | LIVE status |
|-----|----------|------|-------------|
| user | `apps/user` | Creator/viewer SPA | LIVE feature present under `apps/user/src/features/live/`; routes `/live`, `/live/studio`, `/live/:id` |
| admin | `apps/admin` | Admin dashboard | No LIVE-specific routes/pages observed; moderation surfaces are generic (`ContentModeration`, `ReportsAppeals`, `AuditLog`) |

### 1.3 Backend services
| Service/module | Location | Registered | LIVE status |
|----------------|----------|------------|-------------|
| Auth | `backend/src/auth` | yes | JWT access/refresh, guards, decorators |
| Live | `backend/src/live` | yes | Session lifecycle, gateway, MediaMTX hooks |
| MediaMTX | `backend/src/mediamtx` | yes | Client, config, service, exceptions |
| Gifts | `backend/src/gifts` | yes | Catalog-only (`listGifts`); no live settlement |
| Wallet | `backend/src/wallet` | yes | Coin/wallet, payment providers (Khalti, eSewa) |
| Earnings | `backend/src/earnings` | yes | Creator earnings sources |
| Messaging | `backend/src/messaging` | yes | Socket.IO `/chat` namespace, 1:1 conversations |
| Notifications | `backend/src/notifications` | yes | Notification module (no LIVE integration observed) |
| Health | `backend/src/health` | yes | Health endpoints |
| Observability/Metrics | `backend/src/observability` | yes | Metrics module |

### 1.4 Deployment / infrastructure config
- Root `docker-compose.yml`: backend (3001), postgres:16-alpine (5432), redis:7-alpine AOF (6379), minio (9000/9001), **mediamtx** (build from `infrastructure/docker/mediamtx`, image `tiknp-mediamtx:1.21.3-foundation`, ports 8889/8189/8888/8554/9997/9998), optional **coturn** profile (placeholder creds).
- `infrastructure/docker-compose.yml`: additive MediaMTX/streaming compose scaffolding (not wired into app runtime per prior audit).
- `infrastructure/docker/mediamtx/Dockerfile`: pins `ARG MEDIAMTX_VERSION=1.21.3`.
- `infrastructure/docker/mediamtx/mediamtx.yml`: WebRTC on 8889/8189, HLS on 8888 (LL-HLS), RTSP on 8554, API on 9997, metrics on 9998, external HTTP auth to backend.
- **Version conflict noted:** root `docker-compose.yml` builds/tagges `tiknp-mediamtx:1.21.3-foundation`; `docs/live-mediamtx/02_MEDIAMTX_CAPABILITY_AUDIT.md` references pinned `v1.15.0`. These conflict and require manual verification (Unknown which is authoritative/runtime).
- `.env` / `.env.example`: JWT secrets are placeholders (`change-in-production`); MediaMTX hook secret placeholder; TURN credentials empty; no secrets printed in this audit.

### 1.5 Duplicate / obsolete / conflicting implementations
- **Dual frontend route trees** (`App.tsx` vs `app/App.tsx`) — maintenance risk; only `app/App.tsx` registers LIVE routes.
- **Legacy live tables** `live_viewers` and `live_comments` (migration 0007) coexist with superseded `live_viewer_sessions` and `live_chat_messages` (infra migration). Legacy tables are not used by current entities/services.
- **MediaMTX version drift** between root compose (1.21.3) and infra docs (1.15.0).
- **`live_chat_messages` table** was created manually in runtime DB at one point despite migration record present (schema drift; documented in prior audit).
- **`provider` column drift** on `live_stream_nodes` was fixed by an additive migration (20261122120000000) per prior tracker.

---

## 2. Existing LIVE frontend (Task B)

Frontend LIVE feature lives under `apps/user/src/features/live/`:
- `pages/LiveDiscoveryPage.tsx` — LIVE discovery (browse, categories, search, featured/popular sections).
- `pages/LiveCreatorStudioPage.tsx` — Creator studio: metadata, device preview, WHIP publish, start/stop/end/cancel, device switching (replaceTrack), recovery UX, health metrics.
- `pages/LiveRoomPage.tsx` — Viewer room: WHEP playback, chat, viewer count, reconnection UI.
- `api/liveApi.ts` — REST client for all LIVE endpoints.
- `types/live.types.ts` — TS interfaces.
- `hooks/useLiveSessions.ts`, `useLiveSession.ts`, `useLiveSocket.ts` — data + Socket.IO `/live` client.
- `webrtc/` — `webrtc-publisher.ts` (WHIP), `webrtc-player.ts` (WHEP), `ice-configuration.ts`, `media-device-manager.ts`, `connection-state.ts`, `webrtc-types.ts`.
- `utils/liveFormatting.ts`, `liveErrors.ts`.

Route registration (`apps/user/src/app/App.tsx`):
- `/live` → `LiveDiscoveryPage`
- `/live/studio` → `ProtectedRoute` + `LiveCreatorStudioPage`
- `/live/:id` → `LiveRoomPage`

### 2.1 Classification of existing frontend LIVE features

| Feature | Classification | Evidence / notes |
|---------|----------------|------------------|
| LIVE discovery listing | Implemented & Verified (build/typecheck) | `LiveDiscoveryPage`, backend `listSessions` filtered to `LIVE` |
| Category filter / search | Implemented & Verified | Client-side category, debounced search |
| Creator studio metadata form | Implemented & Verified | Title/description/category/visibility, dirty tracking |
| Camera/mic permission + local preview | Implemented & Verified | `getUserMediaSafe`, local video element |
| Device selection / hot-swap | Implemented & Verified | `replaceTrack` during LIVE; track swap in preview |
| Audio level meter | Implemented & Verified | Web Audio API analyser, real RMS |
| Session create / prepare / start | Implemented but not runtime verified | Wired to backend; positive WHIP→LIVE not browser-verified in this phase |
| WHIP publisher | Implemented but not runtime verified | SDP offer/answer, ICE gathering, retry/backoff, DELETE cleanup |
| WHEP player | Implemented but not runtime verified | recvonly transceivers, track handling, retry/backoff, DELETE cleanup |
| ICE config (STUN only) | Implemented | Google STUN only; no TURN credentials |
| Reconnection / ICE restart | Partially implemented | Publisher: ICE restart + full reconnect. Player: `checkWhepRestartSupport()` returns `false` (full reconnect only) |
| Viewer join/heartbeat/leave | Implemented but not runtime verified | Socket join on mount, heartbeat 20s, leave on hide/unload |
| Real-time viewer count | Implemented but not runtime verified | Socket `live.viewer.count.updated` |
| Chat (REST history + socket realtime) | Implemented but not runtime verified | Loads 30 messages, sends via API, receives via socket |
| Session status gating (join only when LIVE) | Implemented & Verified (logic) | UI blocks join unless status LIVE |
| HLS playback in frontend | Missing | No HLS.js integration; only WebRTC/WHEP |
| Guest / co-host / participant UI | Missing | No 16-person layout, no guest join, no layout selector (2/4/6/9/16) |
| Gifts in LIVE room | Missing | GiftCatalog exists (VOD/posts context); no live gift panel or settlement UI |
| Moderation controls (mute/kick/ban/report) | Missing | No moderation toolbar or gateway events |
| Viewer list component | Missing | Backend tracks viewer sessions; no frontend list |
| Battle / team / game UI | Missing | No battle, team, or game interfaces |
| Analytics dashboard | Missing | `live_session_analytics` table exists; no UI |
| Mock data / hardcoded counts | Partially observed | Discovery featured sorting uses backend viewerCount; no obvious hardcoded participant counts found in LIVE pages reviewed |

**Mock/placeholder assessment:** The LIVE pages reviewed (`LiveRoomPage`, `LiveCreatorStudioPage`, `LiveDiscoveryPage`) are wired to real backend APIs and Socket.IO. No fake/mock backend integration was observed in these files. Broken API integrations: none observed in the reviewed LIVE pages, but positive end-to-end browser runtime is not verified in this phase.

---

## 3. Existing LIVE backend (Task C)

`backend/src/live/` is registered in `app.module.ts` and routes are active under `/api/v1/live` and `/api/v1/internal/live`.

### 3.1 Module layout
| File | Role | Classification |
|------|------|----------------|
| `live.module.ts` | Module wiring, TypeORM entities, imports/exports | Implemented & Verified (build passes, registered) |
| `live.gateway.ts` | Socket.IO `/live` namespace: auth, join/leave/chat/heartbeat, emitters | Implemented but not runtime verified (browser handshake not verified) |
| `controllers/live.controller.ts` | Public REST: CRUD, lifecycle, playback, join/leave/heartbeat/chat, creator me/history | Implemented & Verified (unit + route tests) |
| `controllers/live-internal.controller.ts` | MediaMTX auth hook (`/mediamtx/auth`), publish hook, node registry | Implemented but not runtime verified (hook allow-path not browser-verified) |
| `services/live-sessions.service.ts` | Core business logic: lifecycle, tokens, verification, presence, recovery | Implemented & Verified (unit tests pass) |
| `services/stream-assignment.service.ts` | Ingest node assignment | Implemented but not runtime verified (placeholder nodes) |
| `services/streaming-nodes.service.ts` | Node registry/heartbeat | Implemented but not runtime verified (placeholder) |
| `entities/*.ts` (8 files) | TypeORM entities | Implemented & Verified (migrations applied) |
| `enums/live.enums.ts` | Status enum, transition matrix, roles, endpoint types, viewer states | Implemented & Verified |
| `dto/*.ts` (4 files) | Request/response DTOs with class-validator | Implemented & Verified |

### 3.2 MediaMTX integration (`backend/src/mediamtx/`)
| File | Role | Classification |
|------|------|----------------|
| `mediamtx.module.ts` | Module registration | Implemented & Verified |
| `mediamtx.config.ts` | Config validation, ICE servers, env resolution, secure-env enforcement | Implemented & Verified |
| `mediamtx.client.ts` | HTTP client: probe, paths, health, WebRTC sessions | Implemented but not runtime verified |
| `mediamtx.service.ts` | Health check, `isPathPublishing`, `deletePath`, `getWebRTCSessions`, `kickWebRTCSession` | Implemented but not runtime verified |
| `mediamtx.types.ts` | Type definitions | Implemented & Verified |
| `exceptions/mediamtx.exception.ts` | Custom exceptions | Implemented & Verified |

### 3.3 Features implemented and verified (per unit tests + prior runtime evidence)
- Session CRUD (create/update/get/list) — rate-limited, UUID-parsed params on most paths.
- Session lifecycle: prepare → start (requires verified MediaMTX ingest before LIVE) → stop/end/cancel/force-terminate.
- Publisher token management: `randomBytes(24)` token, SHA-256 hash stored (never plaintext), 1-hour expiry, `publish_token_revoked_at`, new token per prepare, old revoked.
- MediaMTX publish/read authorization hook: `authorizePublish(path, token)` and `authorizeRead(path)`; deny paths tested (invalid token, read on non-LIVE).
- Verified ingest before LIVE: `startSession` calls `verifyPublisherPublishing` (MediaMTX `isPathPublishing`); 409 if not verified.
- Viewer join/heartbeat/leave with Redis TTL presence, `live_viewer_sessions` table, viewer count reconciliation (Redis set + presence + DB fallback).
- Chat persistence: `live_chat_messages`, rate limit (8 msg / 5s per user per session via Redis), block/suspended checks.
- Visibility enforcement: public / followers_only / private + follow + block + suspended checks.
- Startup/runtime recovery: `recoverRuntimeState()` (recovery lock, stuck ENDING completion, orphaned path cleanup, token revocation, viewer expiry, Redis count reconciliation).
- Rate limiting: `SimpleRateLimitGuard` on mutating/live-read endpoints with per-scope limits.
- Socket.IO gateway: JWT auth, rooms per session, join/leave/chat/heartbeat/count updates.

### 3.4 Missing / incomplete LIVE backend features
| Feature | Classification | Notes |
|---------|----------------|-------|
| Guest / participant entity (co-host, 15 guests) | Missing | No `live_participants` table; no role beyond creator/viewer |
| Room capacity enforcement (16 video participants) | Missing | No capacity field, no check, no 17th-reject |
| Battles (1v1, team) | Missing | No battle/team entities or controllers |
| Multiplayer games inside LIVE | Missing | No game session/state model |
| Participant permissions / moderation (mute/kick/ban) | Missing | `live_viewer_sessions.state` has KICKED/BANNED but no service/gateway enforcement |
| Gift settlement in LIVE | Missing | Gifts module catalog-only; `total_gifts` counter exists but no live gift send/ledger |
| Moderation events / audit for live | Missing | No live moderation service or gateway events |
| Analytics UI / rollup jobs | Missing | `live_session_analytics` table exists; no aggregation jobs or UI |
| Socket.IO Redis adapter (multi-instance) | Missing | Gateway uses in-memory `this.server` only; no `createAdapter`/Redis adapter found |
| HLS signed playback / auth | Partially implemented | Descriptors returned; HLS not integrated in frontend; no signed URL flow |
| Per-participant token issuance | Missing | One publish token per session (host only) |

### 3.5 Race conditions / security risks / incomplete business rules
- **Socket.IO connection auth**: `handleConnection` disconnects on invalid token but there is no connection-level rate limiting; repeated unauthenticated connection attempts not throttled at WS layer (HTTP rate limits exist but not WS).
- **Viewer count Redis/DB drift:** `activeViewerCountEntity` trusts Redis set/presence; if Redis is down it falls back to DB. Multi-instance correctness not validated.
- **`markPublishingByPath` / `confirmPublishingState`** are called in the auth hook but errors are swallowed (`try/catch {}`) — state desync risk if MediaMTX call fails.
- **Token in WHIP/WHEP query param** — standard for WHIP/WHEP but short-lived; logged URLs could leak tokens (no redaction observed).
- **`MEDIAMTX_ALLOW_INSECURE_HOOK_IN_DEV=true`** in dev compose — bypasses hook secret; must stay off in prod.
- **JWT_ACCESS_SECRET placeholder** `change-in-production` in config; gateway refuses if placeholder in secure env, but dev default is weak.
- **Malformed UUID → 500 residual:** prior audit noted some `:id` paths lack `ParseUUIDPipe`; reviewed `live.controller.ts` shows `ParseUUIDPipe({ version: '4' })` on all `:id` params, but this should be re-confirmed across all live routes.
- **No idempotency key enforcement** on create/prepare (DTO has optional `idempotencyKey` but service does not use it).
- **Guest capacity not enforced anywhere** — the 17th video participant cannot be rejected because no participant model exists.

---

## 4. Media infrastructure (Task D)

### 4.1 MediaMTX deployment (observed)
- Image: `bluenviron/mediamtx:1.21.3` (root compose build tag `tiknp-mediamtx:1.21.3-foundation`; docs reference `v1.15.0` — **conflict, Unknown which is runtime**).
- Ports: WebRTC HTTP 8889 (WHIP/WHEP signaling), WebRTC UDP/ICE 8189, HLS 8888 (LL-HLS), RTSP 8554, API 9997 (internal), metrics 9998 (internal).
- Config `mediamtx.yml`: `webrtc: yes`, `hls: yes` (lowLatency, 1s segments, 200ms parts), `rtsp: yes`, `rtmp: no`, `authMethod: http`, `authHTTPAddress: http://backend:3001/api/v1/internal/live/mediamtx/auth`, path template `~^live/.+$` source:publisher record:no.
- `webrtcICEServers2: []` (empty) — ICE servers provided by backend config (`MEDIAMTX_STUN_URLS=stun:stun.l.google.com:19302`); TURN empty.
- API/metrics exposed to docker network (not localhost-only) per root compose.
- coturn optional profile with placeholder `change-me` credentials — **not configured for production**.

### 4.2 Media capabilities relevant to 16-person interactive rooms
MediaMTX is a media server / relay (WebRTC media server), **not a multi-party conferencing SFU**:
- Each `path` has one source (publisher) and multiple readers.
- WHIP publishes one stream to one path; WHEP reads one path.
- No native selective forwarding, simulcast, layered forwarding, or client-side mixing orchestration for 16 upstream publishers in one room.
- A single interactive room with 16 publishers would require 16 separate paths (one per participant) and each participant subscribing to up to 15 WHEP reads = up to 240 WebRTC peer connections per room — not viable on MediaMTX without a client-side SFU/mixer layer, which MediaMTX does not provide.
- MediaMTX supports large audiences via HLS (LL-HLS) fan-out + CDN, but that is one-way broadcast, not interactive.

### 4.3 STUN/TURN / ICE
- STUN: `stun:stun.l.google.com:19302` only (Google public STUN).
- TURN: not configured (`MEDIAMTX_TURN_URLS` empty; coturn placeholder creds).
- ICE candidates: backend `getIceServers()` builds STUN list + optional TURN from env.
- **NAT traversal for restrictive networks will fail without TURN.** (High severity.)

### 4.4 Reconnection / ICE restart
- Publisher: ICE restart via PATCH trickle-ice to WHIP resource URL; full reconnect fallback.
- Player: `checkWhepRestartSupport()` returns `false` → full reconnect only (WHEP ICE restart not supported by client).
- MediaMTX WebRTC sessions API supports kick (`/v3/webrtc/sessions/kick/{id}`) used by backend for publisher termination on session end.

### 4.5 Docker networking / dependencies
- backend depends_on postgres, redis (service_healthy).
- mediamtx depends_on backend (service_healthy) — media container waits on backend health.
- mediamtx healthcheck: `wget -qO- http://127.0.0.1:9997/v3/config/global/get`.
- All services on `tiknp-network` bridge.
- Backend mounts `./backend/src` etc. (dev live-reload) — not a production build pattern.

---

## 5. Media architecture comparison (summary; full analysis in doc 2)

| Criterion | MediaMTX (existing) | LiveKit | mediasoup |
|-----------|---------------------|---------|-----------|
| Architecture | Media server / relay (one source per path) | Full SFU (selective forwarding, simulcast) | SFU library (Node/C++), selective forwarding |
| 16 interactive publishers in one room | **Not natively supported** (16 paths + 240 reads impractical) | Supported natively (SFU selective forwarding) | Supported natively (SFU) |
| Large audience delivery | HLS + CDN (one-way) | RTMP/HLS egress or external CDN; WebRTC for small interactive | External HLS/RTMP egress needed for large audience |
| Integration effort with existing NestJS | Low (already integrated) | Medium-High (new control plane, replace MediaMTX) | High (custom SFU integration, signaling, SFU infra) |
| Operational complexity | Low (single binary) | Medium (room/session service, Redis, NAT) | High (self-managed SFU nodes, scaling) |
| Scalability (interactive) | Limited (per-connection state) | High (SFU scales participants) | High (SFU scales participants) |
| Cost | Low (self-hosted) | Medium (managed option) / self-hosted | Self-hosted (ops cost) |
| Migration risk | None (existing) | High (replace media plane, re-auth, re-signaling) | High (custom build) |
| Recommendation | Keep for HLS broadcast / single-publisher live | Recommended for interactive multi-guest rooms | Alternative if team has SFU expertise |

**No media replacement selected or installed in Phase 0.**

---

## 6. Realtime infrastructure (Task E)

### 6.1 Socket.IO namespaces
| Namespace | Location | Purpose | Redis adapter? |
|-----------|----------|---------|----------------|
| `/live` | `backend/src/live/live.gateway.ts` | LIVE join/leave/chat/heartbeat, session state/count events | No — in-memory `this.server` only |
| `/chat` | `backend/src/messaging/messaging.gateway.ts` | 1:1 messaging, typing, read receipts, presence | No — in-memory `connections` Map |

### 6.2 Redis usage
- Redis used directly by services (`ioredis`) for: LIVE viewer presence TTL, viewer count, chat rate limiting, messaging presence, feed, auth, notifications, media-processing jobs.
- **No Socket.IO Redis adapter** (`createAdapter`/`RedisAdapter`) found anywhere. Socket.IO is single-instance only; horizontal scaling of backend would break socket room/presence consistency.

### 6.3 Existing LIVE Socket.IO events (`live.gateway.ts`)
- Client→server: `live.session.join`, `live.session.leave`, `live.chat.send`, `live.viewer.heartbeat`
- Server→client: `live.session.joined`, `live.session.updated`, `live.viewer.joined`, `live.viewer.left`, `live.viewer.count.updated`, `live.chat.message`, `live.chat.ack`, `live.error`
- Legacy compat names: `live.viewer_count`, `live.chat_message`, `live.session_state`

### 6.4 Missing realtime events
- Participant join/leave (guests), participant media state (mic/cam on/off), layout change, participant invited/accepted/rejected, battle events, game events, gift events, moderation events (mute/kick/ban), co-host transfer, hand raise.
- Duplicate-event handling / idempotency at WS layer: none specific beyond HTTP rate limits.
- Reconnection recovery for LIVE socket: client `reconnection: true` (5 attempts); server `handleDisconnect` calls `leave`. No server-side replay of missed events on reconnect.

---

## 7. Database and domain model (Task F)

### 7.1 Live-related tables (migrations applied)
- `live_sessions` (0007 + infra migration): creator_id, title, status, stream_path, publish_token_hash/expires/revoked, visibility, config(jsonb), peak_viewers, total_comments, total_gifts, version column.
- `live_viewer_sessions` (infra migration): live_session_id, user_id, joined/left/last_seen, playback_mode, state (ACTIVE/LEFT/KICKED/BANNED/EXPIRED), client_meta(jsonb).
- `live_chat_messages` (infra migration): session_id, user_id, content, type, status, metadata(jsonb).
- `live_stream_nodes` / `live_stream_assignments` / `live_stream_endpoints` (infra migration): streaming node assignment model.
- `live_session_analytics` / `live_scaling_events` (infra migration): analytics/scaling.
- Legacy (superseded): `live_viewers`, `live_comments`.

### 7.2 Missing domain models (needed for Phase 0 target)
| Domain | Status | Required for |
|--------|--------|--------------|
| `live_participants` / room participants | Missing | 16 video participants (host + 15 guests) |
| Participant role & permissions | Missing | host / guest / co-host / moderator |
| Room capacity (max 16 video) | Missing | Capacity enforcement, 17th reject |
| Participant media state (mic/cam) | Missing | Layout rendering, moderation |
| Invitations (guest invite/accept/reject) | Missing | Multi-guest room flow |
| Battles / battle participants / teams | Missing | 1v1 & team battles |
| Game sessions / game state / moves | Missing | Multiplayer games inside LIVE |
| Gift sends linked to live session | Missing (`gift_sends.session_id` historical column exists) | Monetization in LIVE |
| Moderation events (mute/kick/ban/report) | Missing (`live_viewer_sessions.state` has KICKED/BANNED but no events table) | Safety |
| Live audit history | Missing | Moderation/admin traceability |

No migrations were created or modified in this phase.

---

## 8. Games and battles (Task G)

No game or battle code exists in the codebase (grep for battle/guest/participant in LIVE returned only messaging `participant` for 1:1 conversations and CRM "Active participants").

### 8.1 Recommended game engine architecture (recommendation only, no implementation)
- Server-authoritative game engine: each game session is a state machine running in backend (NestJS) or a dedicated game worker.
- State stored in Redis (short-lived) + PostgreSQL (persisted result); moves validated server-side via Socket.IO room per game.
- Deterministic lockstep for turn-based games (Chess, Ludo, Carrom, Tic Tac Toe, Checkers, Quiz); authoritative frame reconciliation for real-time (Pool/8 Ball).
- Anti-cheat: server validates move legality, turn order, timing; no client-authoritative state.
- Games first: **Tic Tac Toe** (simplest, validates engine), **Quiz battles** (reuses chat/quiz infra), **Chess** (well-defined, turn-based). Real-time games (Pool, Carrom, Ludo) later after SFU and sync layer proven.

---

## 9. Security and production readiness (Task H)

| Area | Classification | Findings |
|------|----------------|----------|
| JWT auth | Implemented but not runtime verified | Access + refresh secrets; placeholder `change-in-production` in config/.env.example |
| Host/guest permissions | Missing | No guest model; host = creator only |
| Room capacity enforcement | Missing | Not implemented anywhere |
| Token expiry & revocation | Implemented & Verified | SHA-256 hash, 1h expiry, revoked_at, new token per prepare |
| Rate limiting | Implemented & Verified | `SimpleRateLimitGuard` HTTP; chat Redis 8/5s; no WS connection rate limit |
| Input validation | Implemented & Verified | class-validator DTOs, global ValidationPipe (whitelist, forbidNonWhitelisted) |
| WebSocket authorization | Implemented but not runtime verified | JWT on handshake; no connection rate limit |
| Replay / duplicate handling | Partially implemented | Termination dedup map (`terminationInProgress`); idempotent end/cancel; no WS event idempotency |
| Moderation permissions | Missing | No live moderation service/events |
| Payment/wallet safety | Implemented (wallet domain) | Wallet/ledger/earnings exist; no live gift settlement tied to them |
| Secret management | Breaking risk | Placeholders in `.env.example`; hook secret placeholder; TURN creds empty |
| Logging/monitoring | Partially implemented | Structured logs, health endpoints, metrics module; no LIVE-specific dashboards/alerts |
| Recovery after restarts | Implemented but not runtime verified | `recoverRuntimeState()` on module init; Redis/DB/MediaMTX degradation handling; not tested after real restart |

**Security-critical gaps:** no capacity enforcement, no TURN credentials, placeholder JWT/hook secrets, no Socket.IO Redis adapter (single-instance), no WS rate limiting, no per-participant tokens, no live moderation enforcement.

---

## 10. Testing and existing evidence (Task I)

### 10.1 Existing tests
- `backend/test/unit/live-sessions-tests.ts` — session lifecycle, auth, viewer, chat, visibility, transitions: **PASS** (per prior tracker, 33/33 backend unit tests).
- `backend/test/unit/mediamtx-tests.ts` — config/client/health/endpoint: **PASS** (5/5).
- `backend/test/*.verify.ts` — integration (auth, feed, explore, messaging, wallet, gifts, moderation, etc.); **no `live.verify.ts`** in current source.
- `tools/stage2-2-harness/` — browser harness + evidence JSONs for single-publisher WebRTC (WHIP→LIVE→WHEP→heartbeat→leave→cleanup) verified 2026-11-22.
- Build/typecheck: backend `nest build` PASS, `tsc --noEmit` PASS (TS5107 deprecation warning only); frontend `tsc -b` PASS, `npm run build` PASS.

### 10.2 Evidence classification
- **Implemented & Verified:** unit tests, build, typecheck, single-publisher E2E harness evidence (WHIP publish, MediaMTX active publisher, backend LIVE transition, WHEP playback, heartbeat, leave, session end/cleanup).
- **Implemented but not runtime verified:** Socket.IO `/live` browser handshake, authenticated join/heartbeat/leave via browser, MediaMTX hook positive allow-path in browser, multi-instance viewer count.
- **Missing / not tested:** 16-participant tests, battle/game tests, real WebRTC multi-publisher room tests, load tests, recovery tests after backend/Redis/MediaMTX restart, browser tests for participant layouts.

### 10.3 Tests eventually needed for 16-person requirement
- **Simulated clients:** API-level tests (create 16 sessions, capacity reject, token validation), Socket.IO simulated participants (no WebRTC), unit/service tests for capacity enforcement, battle/game state-machine tests.
- **Real WebRTC participants:** browser harness launching 16 real `RTCPeerConnection` publishers + readers against MediaMTX/SFU, verifying selective forwarding, layout selection (2/4/6/9/16), 17th reject, ICE restart, reconnection, TURN fallback, CPU/bandwidth per node.
- Clearly separate simulated (Socket.IO/HTTP only) from real WebRTC participants in test evidence.

---

## 11. Source-code references
- Backend live module: `backend/src/live/`
- Backend mediamtx module: `backend/src/mediamtx/`
- Live controller: `backend/src/live/controllers/live.controller.ts:1`
- Live internal controller (auth hook): `backend/src/live/controllers/live-internal.controller.ts:1`
- Live sessions service: `backend/src/live/services/live-sessions.service.ts:1`
- Live gateway: `backend/src/live/live.gateway.ts:1`
- Entities: `backend/src/live/entities/*.ts`
- Migrations: `backend/src/database/migrations/1700000000007-add-live.ts`, `20261115014033264-live-streaming-infra.ts`
- MediaMTX config: `infrastructure/docker/mediamtx/mediamtx.yml`
- Docker compose: `docker-compose.yml` (root)
- Frontend LIVE: `apps/user/src/features/live/`
- Frontend routes: `apps/user/src/app/App.tsx` (lines 90-92)
- Unit tests: `backend/test/unit/live-sessions-tests.ts`, `mediamtx-tests.ts`
- Harness evidence: `tools/stage2-2-harness/evidence/*.json`

---

## 12. Overall audit conclusion (Phase 0)
The existing TikNP LIVE implementation is a **single-publisher broadcast** system: one host publishes via WHIP to MediaMTX; viewers play back via WHEP/HLS; chat and viewer presence run over Socket.IO `/live` with Redis TTL presence. It is **not** a multi-party interactive platform.

**The current architecture cannot support 16 simultaneous video participants.** There is no participant/guest model, no room capacity, no SFU, and MediaMTX is not a conferencing SFU. All multi-guest, battle, game, moderation, and gift-settlement features are missing.

No application code, configuration, migration, or infrastructure was changed during this audit.
