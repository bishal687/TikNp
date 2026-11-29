# TIKNP LIVE — Frontend/Backend Integration Audit

**Audit type:** Audit-only, evidence-based (no application code modified)  
**Date:** 2026-11-15  
**Workspace:** `C:\Users\Bishal\OneDrive\Desktop\Projects\TikNP`  
**Method:** Static source inspection of frontend, backend, infra/config, migrations, tests, and docs; limited safe local checks (tool versions, Docker availability, file inventory, static marker scan). No runtime integration tests were executed.

## Executive determination
- **Frontend ↔ backend genuinely integrated (end-to-end, verified): NO.** Core LIVE scaffolding exists (real REST/Socket.IO/WebRTC client code and real backend session/control-plane logic), but live pages are **not registered in app routing**, major features are missing or schema-only, MediaMTX external-auth/deployment wiring is not provable from committed config, and no runtime streaming/integration tests were executed.
- **Partially integrated in code:** session create/start/stop lifecycle, playback descriptor generation, basic viewer presence/count, basic chat (REST/WS), creator studio publish/verify flow, MediaMTX control-plane adapter/config plumbing.
- **Not integrated / missing:** routable live UI entry, HLS playback + automatic WebRTC/HLS selection in frontend, viewer list, live gifts/animations, live wallet/earnings flow, live notifications, moderation runtime, stream analytics runtime/queries, verified end-to-end MediaMTX/WebRTC/HLS operation.

## Phase 1 — Repository discovery

### Stack & architecture
| Area | Evidence |
|---|---|
| Monorepo | `package.json` workspaces `apps/*`,`packages/*`; scripts for `apps/user`, `apps/admin`, `backend`. |
| Frontend | React + Vite TypeScript: `apps/user`, `apps/admin`. LIVE feature: `apps/user/src/features/live/**`. |
| Backend | NestJS TypeScript (`backend/src/**`), TypeORM entities/migrations, `JwtAuthGuard`, Socket.IO `/live`. |
| Database | PostgreSQL 16 (`docker-compose.yml`), migrations in `backend/src/database/migrations/*live*`,`*wallet*`,`*gifts*`,`*creator-earnings*`. |
| Cache/realtime | Redis 7 (`docker-compose.yml`), optional `LIVE_REDIS` (`backend/src/live/live-redis.module.ts`). |
| Streaming | MediaMTX configs/infra `infrastructure/**/mediamtx*`, adapter `backend/src/mediamtx/*`. |
| Storage | MinIO in root compose (not audited as LIVE media path). |

### LIVE inventory (key paths)
- Frontend: `apps/user/src/features/live/{api/liveApi.ts,types/live.types.ts,pages/{LiveDiscoveryPage,LiveRoomPage,LiveCreatorStudioPage}.tsx,hooks/{useLiveSessions,useLiveSession,useLiveSocket}.ts,utils/{liveFormatting,liveErrors}.ts,webrtc/{webrtc-publisher,webrtc-player,ice-configuration,media-device-manager,webrtc-types,connection-state}.ts}`.
- Notable absence: `apps/user/src/components/live/**` not found; **no LIVE routes/imports** in `apps/user/src/App.tsx` or `apps/user/src/app/App.tsx`.
- Backend live: `backend/src/live/{live.module.ts,live-redis.module.ts,live.gateway.ts,controllers/{live.controller.ts,live-internal.controller.ts},services/{live-sessions.service.ts,streaming-nodes.service.ts,stream-assignment.service.ts},dto/*,enums/live.enums.ts,entities/*}`.
- Backend mediamtx: `backend/src/mediamtx/{mediamtx.module.ts,config,client,service,types}.ts`.
- Migrations: `1700000000007-add-live.ts`, `1700000000010-add-live-moderation.ts`, `1700000000015-live-stage2-session-management.ts`, `20261115014033264-live-streaming-infra.ts` (+ wallet/gifts/earnings related).
- Infra: `docker-compose.yml` (no MediaMTX), `infrastructure/docker-compose.yml`, `infrastructure/docker-compose.live.yml`, `infrastructure/docker/mediamtx/mediamtx.yml`, `infrastructure/mediamtx/mediamtx.yml`, `infrastructure/kubernetes/base/mediamtx-{deployment,service}.yaml`.
- Tests/docs: `backend/test/unit/{mediamtx-tests.ts,live-sessions-tests.ts}`; `docs/live-mediamtx/*`, `docs/live-infrastructure/*`, `docs/live-removal/*`.

### Safe checks executed
- `node -v` → `v24.14.0`; `npm -v` → `11.9.0`; `docker compose version` → `v5.6.1`.
- Inventory/static marker scan in live scopes (`Select-String` TODO/FIXME/placeholder/stub/mock). `rg` unavailable.

## Phase 2 — Frontend integration audit

| # | Feature | Evidence (key) | Status | Notes |
|---|---|---|---|---|
| 1 | LIVE discovery page | `LiveDiscoveryPage.tsx`, `useLiveSessions.ts`→`GET /live/sessions` | PARTIALLY IMPLEMENTED | UI+API wired; loading/error/empty; no realtime; **not routed**. |
| 2 | LIVE room page | `LiveRoomPage.tsx`, `useLiveSession.ts`, `useLiveSocket.ts`, `webrtc-player.ts` | PARTIALLY IMPLEMENTED | Join/playback(webrtc)/chat/heartbeat/presence wired; **not routed**; WebRTC-only, no HLS path, no viewer list/gifts/mod/report-block. |
| 3 | Creator Studio | `LiveCreatorStudioPage.tsx`, `webrtc-publisher.ts` | PARTIALLY IMPLEMENTED | Create/start(WHIP)/verify/stop/status/history wired; **not routed**; visibility hardcoded public; no mod/earnings/notifications. |
| 4 | Broadcasting dashboard | Embedded status panel in Creator Studio | PARTIALLY IMPLEMENTED | No separate dashboard/analytics telemetry. |
| 5 | Camera/mic permissions | `media-device-manager.ts` getUserMedia/enumerate | IMPLEMENTED — NOT TESTED | Browser API, studio-scoped. |
| 6 | Camera/mic selection | Device selects + exact constraints | IMPLEMENTED — NOT TESTED | Studio-scoped. |
| 7 | Stream start/stop | start/verify/stop/report APIs + publisher | PARTIALLY IMPLEMENTED | Depends on backend/MediaMTX runtime. |
| 8 | WebRTC publishing | `webrtc-publisher.ts` WHIP POST offer/token, retries | PARTIALLY IMPLEMENTED | Client wired; runtime unverified. |
| 9 | WebRTC playback | `webrtc-player.ts` WHEP, recvonly, retries | PARTIALLY IMPLEMENTED | Runtime unverified. |
| 10 | HLS playback | Types/hints only, no HLS player/src | NOT IMPLEMENTED | — |
| 11 | Automatic WebRTC/HLS delivery selection | Forced `mode:webrtc`, `recommended` unused | NOT IMPLEMENTED | — |
| 12 | Viewer count | Session/join/status payloads + socket count events | PARTIALLY IMPLEMENTED | Aggregate only. |
| 13 | Viewer list | No endpoint/UI | NOT IMPLEMENTED | — |
| 14 | LIVE chat | REST history/send + socket receive | PARTIALLY IMPLEMENTED | No pagination/attribution; some silent failures. |
| 15 | LIVE gifts | `totalGifts` type only | NOT IMPLEMENTED | — |
| 16 | Gift animations | None | NOT IMPLEMENTED | — |
| 17 | Wallet integration (LIVE) | None in live feature | NOT IMPLEMENTED | General wallet app exists. |
| 18 | Creator earnings (LIVE) | None in live feature | NOT IMPLEMENTED | — |
| 19 | LIVE notifications | None in live feature | NOT IMPLEMENTED | — |
| 20 | Stream settings | Title/desc create; `updateSession` unused | PARTIALLY IMPLEMENTED | Visibility forced public. |
| 21 | Moderation controls | None in live feature | NOT IMPLEMENTED | — |
| 22 | Report/block | `reportConnection` is telemetry only | NOT IMPLEMENTED | — |
| 23 | Connection status | Studio/room status + `connectionStatus` API | PARTIALLY IMPLEMENTED | — |
| 24 | Reconnection handling | Client backoff retries, retry UI; limited orchestration | PARTIALLY IMPLEMENTED | — |
| 25 | Responsive layouts | Tailwind breakpoints present | PARTIALLY IMPLEMENTED | Not device-verified. |

Frontend notes: `liveApi.ts` unwraps `{data}`; socket reads `tiknp_access_token`; `updateSession`/`viewerCount` helpers appear unused in UI; some cleanup catches swallowed.

## Phase 3 — Backend API & implementation audit

### REST (`LiveController`, `/live`)
| Method | Route | Guard/AuthZ | Service/real work | DB/Redis/External | Status |
|---|---|---|---|---|---|
| GET | `/sessions` | Public | `listSessions` | sessions find + viewer count (Redis/DB) | Implemented |
| GET | `/sessions/:id` | Public | `getSession` | session + count | Implemented |
| POST | `/sessions` | JWT | `createSession` | active check, create/save, Redis state | Implemented |
| PATCH | `/sessions/:id` | JWT+owner | `updateSession` | load/check/save | Implemented |
| POST | `/sessions/:id/start` | JWT+owner | `startSession` | token/hash/path/endpoints/assignment, state | Implemented (control-plane) |
| POST | `/sessions/:id/stop` | JWT+owner | `stopSession` | revoke, endpoints off, release, expire viewers | Implemented |
| POST | `/sessions/:id/publisher/verify` | JWT+owner | `verifyPublisher` | may promote LIVE, probes MediaMTX | Partial (best-effort) |
| GET | `/sessions/:id/connection-status` | JWT (owner branch) | `connectionStatus` | count, optional probe | Implemented |
| POST | `/sessions/:id/report-connection` | JWT | `reportConnection` | publisher transitions / viewer heartbeat | Implemented |
| GET | `/sessions/:id/playback` | Public | `playback` | descriptor WHIP/WHEP/HLS/ICE | Partial |
| POST | `/sessions/:id/join` | JWT | `join` | viewer session upsert, presence/count | Implemented |
| POST | `/sessions/:id/leave` | JWT | `leave` | mark LEFT, presence/count | Implemented |
| POST | `/sessions/:id/heartbeat` | JWT | `heartbeat` | last_seen, stale expiry, count | Implemented |
| GET | `/sessions/:id/viewers/count` | Public | `viewerCount` | expire stale + count | Implemented |
| GET | `/sessions/:id/chat/messages` | Public | `listChat` | chat find | Implemented |
| POST | `/sessions/:id/chat/messages` | JWT | `sendChat` | insert, total_comments++, Redis RL optional | Implemented (basic) |
| GET | `/creator/me` | JWT | `getCreatorMe` | active session | Implemented |
| GET | `/creator/me/history` | JWT | `getCreatorHistory` | history | Implemented |

### Internal (`/internal/live`)
| Route | Auth | Real work | Status |
|---|---|---|---|
| `POST /mediamtx/auth` | `x-mediamtx-hook-secret` (required prod; permissive if unset outside prod) | authorize publish/read by path+token hash+state, mark publishing/confirm | Partial / security-sensitive |
| `POST /nodes/register`, `POST /nodes/:id/heartbeat`, `GET /nodes` | hook secret | node registry/heartbeat/cache | Implemented |

### WebSocket (`/live`, `live.gateway.ts`)
- JWT verified on connect; disconnect attempts leave. Handlers: `live.session.join/leave/chat.send/viewer.heartbeat` delegate to `LiveSessionsService` (real DB/Redis effects) and emit join/count/chat/error events.
- `emitSessionState('live.session.updated')` exists but **no callers found** (lifecycle push unwired). FE hook supports WS but uses REST for chat/heartbeat.

### Requested backend features
| Feature | Status | Evidence |
|---|---|---|
| Create session | VERIFIED in code | `createSession`, active-check, persist, Redis state |
| Start/stop broadcast | Partial/Verified (control-plane) | token/hash/path/endpoints/assignment/start; stop revokes/releases/expires; LIVE depends on hook/runtime verify (best-effort) |
| Get feed/details | VERIFIED (basic) | list/get/creator endpoints; no visibility enforcement/pagination |
| Assign MediaMTX node | Partial | DB ingest assignment + node registry/heartbeat; no proven dynamic runtime routing/capacity-aware scheduling |
| Publisher authentication | Partial | hashed token+expiry+hook validation; hook-secret permissive outside prod; hook wiring not proven |
| WebRTC publish/playback | Partial | WHIP/WHEP/HLS/ICE descriptors, path checks; media delegated to MediaMTX; not runtime-verified |
| HLS playback | Partial | URL/config exposure/recommendation; no backend HLS auth/cache control |
| Viewer presence/count | VERIFIED in code (caveats) | viewer sessions, stale expiry, Redis presence/count (drift/reconcile risks) |
| LIVE chat | VERIFIED (basic) | persisted messages, REST/WS, joinable check, optional Redis RL, `total_comments++` |
| LIVE gifts | NOT IMPLEMENTED (runtime) | schema/fields exist; no live send/settlement/increment flow found |
| Creator earnings | Partial (domain only) | earnings supports `liveSessionId`; no LIVE-triggered wiring found |
| Notifications | NOT IMPLEMENTED (LIVE) | global module exists; no live dispatch found |
| Moderation | BACKEND ONLY (schema-only) | moderation tables exist; no runtime enforcement/endpoints/events |
| Stream analytics | BACKEND ONLY (schema-only) | analytics/scaling tables/entities registered; no runtime writes/reads/endpoints |

## Phase 4 — API contract verification
### REST
- FE `liveApi.ts` ↔ BE `live.controller.ts`: **all listed routes/methods match** (sessions CRUD/start/stop/verify/status/report/playback/join/leave/heartbeat/viewers/count/chat/creator). Minor notes: `idempotencyKey` not explicitly used by service; `PATCH /sessions/:id` and `GET /viewers/count` defined in FE but unused by UI; response envelope `{data}` handled.
- Auth: protected calls align with `JwtAuthGuard`+ownership checks; public list/get/playback/chat-list/count endpoints unauthenticated on BE.

### WebSocket
- Connect `/live` with `auth.token` **matches** gateway JWT verification. `live.session.join/leave` and emitted `joined/viewer.joined-left/count.updated/chat.message/error` **match**.
- **Mismatch/unwired:** FE listens `live.session.updated` but `emitSessionState` has no callers. FE uses REST for chat/heartbeat though gateway supports `live.chat.send/viewer.heartbeat`. Legacy FE listeners have no BE emits. Hook does not persist returned `viewerSessionId`.

## Phase 5 — MediaMTX and WebRTC verification
| Item | Result | Evidence |
|---|---|---|
| Config/startup integration | Partial | `infrastructure/**/mediamtx.yml`, compose/k8s manifests+probes; image/version mismatch (docker 1.21.3 vs k8s 1.15.0); external auth hook not shown in yml; root compose lacks MediaMTX wiring |
| NestJS↔MediaMTX communication | Implemented in code (NOT TESTED) | `mediamtx.client/service/config`: `/v3/config/global/get`, `/v3/paths/*`, timeout/auth mapping |
| Publisher auth | Partial | hashed token issuance/validation, hook handler; secret permissive outside prod; hook wiring not proven |
| Stream path generation | Implemented | deterministic `live/{public_id}` |
| WebRTC publish/playback endpoints | Partial (NOT TESTED) | descriptors build WHIP/WHEP URLs; FE WHIP/WHEP clients present |
| ICE/STUN/TURN | Partial/incomplete | env parsing present; `webrtcICEServers2: []`, no additional hosts; coturn optional placeholder |
| Stream state verification | Partial | `isPathPublishing`/`confirmPublishingState` best-effort, no demotion on inconclusive check |
| Termination detection | Partial | explicit stop, interrupt helpers/report-based; no confirmed auto unpublish webhook path |
| Viewer disconnect/reconnect | Partial | join/leave/heartbeat/stale expiry, WS disconnect leave, Redis TTLs; limited orchestration |
| Unauthorized rejection | Partial | JWT/ownership/state/token-hash checks; coarse read/playback auth; public endpoints |
| No media proxying in backend | VERIFIED (static) | URL/API-only integration in inspected modules |
| Installed version/endpoints | NOT TESTED/BLOCKED | runtime not inspected |

## Phase 6 — HLS and hybrid delivery
- MediaMTX HLS/LL-HLS configured in yml; backend exposes `.../index.m3u8` and recommendation logic. **Frontend has no HLS player/fetch/fallback** and hardcodes WebRTC. No backend HLS auth/signing/cache/CDN controls evidenced. Runtime segments/access not tested. **Hybrid delivery not implemented end-to-end.**

## Phase 7 — Database and Redis audit
- **DB:** live sessions/nodes/assignments/endpoints/viewer_sessions/chat tables/entities in active use; moderation/analytics/scaling tables schema-only; legacy `live_viewers/live_comments` coexist (drift risk). Keys/indexes/FKs/partial unique active-creator index present in migrations. Public UUIDs used; no live soft-delete observed. Live ops mostly non-transactional (consistency risk); wallet crediting is transactional with locks.
- **Redis:** optional `LIVE_REDIS`; viewer count/per-user presence/session state keys with TTLs; chat RL (`INCR/EXPIRE`) when available; DB fallback for counts; stale-expiry cleanup in DB. Risks: no Socket.IO Redis adapter evidenced, counter reconciliation/drift, best-effort updates. Runtime behavior not verified.

## Phase 8 — Wallet and gift integration
- Existing wallet/ledger domain present (`wallets`, `payment_orders`, `wallet_ledger`, transactional credit/idempotency). **No separate live wallet.**
- LIVE gifts runtime **not implemented**: `gifts` module exposes listing only; `gift_sends` schema/entity exist but no send/debit/record flow or live wiring found; `total_gifts` not incremented in live runtime. Earnings domain can reference `liveSessionId` but not triggered by live. Live gift criteria (atomic debit, tx/earning records, idempotency, insufficient balance/concurrency/rollback, notifications) **NOT TESTED/NOT IMPLEMENTED for LIVE**. No real financial transactions executed.

## Phase 9 — Security audit
| Sev | ID | Finding | Evidence |
|---|---|---|---|
| High | SEC-01 | Committed MediaMTX config lacks explicit external auth-hook wiring; API/media/metrics unencrypted in config, permissive CORS | `infrastructure/**/mediamtx.yml` |
| High | SEC-02 | Internal hook secret required in prod but optional outside prod (unauthenticated hook/node calls possible if misconfigured) | `live-internal.controller.ts` |
| Medium | SEC-03 | ICE/TURN not effectively configured in committed config; coturn optional/placeholder | `mediamtx.yml`, compose, `mediamtx.config.ts` |
| Medium | SEC-04 | Public list/get/playback/chat-list/count endpoints without JWT; visibility not enforced | `live.controller.ts` |
| Medium | SEC-05 | Limited rate limiting on live HTTP/WS (chat basic Redis cap only) | controllers/gateway/service |
| Medium | SEC-06 | Coarse playback/read auth; no viewer-scoped playback token/signing evidenced | `live-sessions.service.ts` |
| Medium | SEC-07 | Live mutations mostly non-transactional + best-effort Redis (consistency risk) | `live-sessions.service.ts` |
| Low | SEC-08 | CORS/secret hardening env-dependent | `main.ts`, compose/config/examples |
| Info | SEC-09 | Positive: JWT+ownership on mutating/owner routes & socket, hashed publish tokens with expiry/revocation | controllers/gateway/service |

No secret values printed.

## Phase 10 — Real integration testing (safe)
| Area | Result | Reason |
|---|---|---|
| Versions/Docker | Executed | node v24.14.0, npm 11.9.0, compose v5.6.1 |
| Inventory/static scans | Executed | file/config/test/doc inventory, marker scan |
| Health, DB/Redis/MediaMTX connectivity | NOT TESTED | no running stack/connection attempts |
| Session create/retrieve (runtime) | NOT TESTED | needs running app+migrated DB+auth |
| Publishing/playback/termination/reconnect (runtime) | NOT TESTED | needs MediaMTX/clients/network/HTTPS/TURN |
| Viewer presence/count/chat persistence (runtime) | NOT TESTED | needs running services |
| Gift tx logic / notifications / auth failures E2E | NOT TESTED | live gift flow missing or runtime/stateful; unit-logic evidence only for some auth cases |

## Phase 11 — Integration completeness matrix
| Feature | Frontend | API/WS | Backend | DB/Redis | External | Test | Status |
|---|---|---|---|---|---|---|---|
| LIVE discovery | Partial (no route) | Match | Basic impl | DB+Redis read | — | NOT TESTED | PARTIALLY IMPLEMENTED |
| LIVE session | Partial | Mostly match | Control-plane impl | sessions/endpoints/assignments | MediaMTX config | NOT TESTED | PARTIALLY IMPLEMENTED |
| Broadcasting | Partial (studio) | Match | Control-plane/verify best-effort | DB+Redis state | MediaMTX runtime | NOT TESTED | PARTIALLY IMPLEMENTED |
| WebRTC publishing | WHIP client | Match/contract | Partial | token/hash/state | MediaMTX WHIP/hook | NOT TESTED | PARTIALLY IMPLEMENTED |
| WebRTC playback | WHEP client | Match (webrtc-only) | Partial | viewer sessions+presence | MediaMTX WHEP | NOT TESTED | PARTIALLY IMPLEMENTED |
| HLS playback | Missing | HLS URL exposed | Partial | — | MediaMTX HLS | NOT TESTED | PARTIALLY IMPLEMENTED |
| Hybrid delivery | Missing | recommended unused | Recommendation only | — | MediaMTX | NOT TESTED | PARTIALLY IMPLEMENTED |
| Viewer presence | Basic | Match | Impl (best-effort) | viewer sessions+Redis | — | NOT TESTED | PARTIALLY IMPLEMENTED |
| LIVE chat | Basic | Mostly match | Basic impl | chat table+RL | — | NOT TESTED | PARTIALLY IMPLEMENTED |
| LIVE gifts | Missing | None | Runtime missing | schema exists | — | NOT TESTED | NOT IMPLEMENTED |
| Wallet (live) | Missing | None | Domain exists | wallet/ledger domain | provider | NOT TESTED | BACKEND ONLY (domain) |
| Creator earnings (live) | Missing | None | Domain partial | earnings schema | — | NOT TESTED | PARTIALLY IMPLEMENTED |
| Notifications (live) | Missing | None | Global only | domain exists | — | NOT TESTED | NOT IMPLEMENTED |
| Moderation | Missing | None | Schema-only | tables exist | — | NOT TESTED | BACKEND ONLY (schema-only) |
| Analytics | Missing | None | Schema-only | tables exist | — | NOT TESTED | BACKEND ONLY (schema-only) |

## Primary evidence
Frontend `apps/user/src/features/live/**`, routing `apps/user/src/App.tsx`,`apps/user/src/app/App.tsx`; Backend `backend/src/live/**`,`backend/src/mediamtx/**`,`backend/src/wallet/**`,`backend/src/gifts/**`,`backend/src/earnings/**`; Infra `docker-compose.yml`,`infrastructure/docker-compose*.yml`,`infrastructure/**/mediamtx.yml`,`infrastructure/kubernetes/base/mediamtx-*`; Migrations `1700000000007/0010/0015/20261115014033264` + related wallet/gifts/earnings; Tests/docs `backend/test/unit/mediamtx-tests.ts`,`live-sessions-tests.ts`,`docs/live-{mediamtx,infrastructure,removal}/*`.
