# 06_BACKEND_IMPLEMENTATION_PLAN.md

**Date:** 2026-11-14  
**Backend:** Existing NestJS (`backend/`, prefix `api/v1`, TypeORM/Postgres, Redis, Socket.IO).  
**Constraint:** Real DB-backed logic only; enforce auth/authz; no fake responses; no modifications to existing auth/wallet/payment behavior or financial records.

## 1. Existing conventions to follow

- Modules under `backend/src/<domain>` with controllers/services/DTOs/entities; config via `src/config/index.ts` namespaces.
- Guards/strategies: JWT auth (`auth` module), role/permission checks where applicable.
- Realtime: `MessagingGateway` pattern (JWT on handshake, namespaced rooms, Redis-coordinated presence) — extend with dedicated LIVE namespace.
- Persistence: TypeORM entities + additive migrations; `migrationsRun:true`.
- Financial ops: transactional, idempotent (wallet ledger, earnings, gifts) — reuse patterns.

## 2. Proposed module structure (adapt to repo conventions)

```text
backend/src/live/
  live.module.ts
  live.controller.ts                 # session discovery/read (public/auth as defined)
  live.gateway.ts                    # realtime: room join/leave, chat, counts, state events
  sessions/
    live-sessions.controller.ts
    live-sessions.service.ts
  broadcasting/
    broadcasting.controller.ts
    broadcasting.service.ts           # start/stop, publish credentials, state transitions
  viewers/
    viewers.controller.ts
    viewers.service.ts               # join/leave, heartbeats, viewer sessions
  streaming-nodes/
    streaming-nodes.controller.ts    # internal/admin: register, heartbeat
    streaming-nodes.service.ts
  stream-assignment/
    stream-assignment.service.ts
  authorization/
    stream-auth.controller.ts        # internal: MediaMTX auth hooks (verified contract)
    stream-auth.service.ts           # token issuance/verification, path/session binding
  chat/
    live-chat.service.ts
  gifts/
    live-gifts.controller.ts
    live-gifts.service.ts            # wraps transactional gift send + room event
  moderation/
    live-moderation.controller.ts
    live-moderation.service.ts
  analytics/
    live-analytics.controller.ts
    live-analytics.service.ts
  monitoring/
    live-monitoring.service.ts       # node/stream health aggregation
  dto/
  entities/
```

(Exact split may be simplified/merged to match existing style; keep boundaries clear.)

## 3. Core services and responsibilities

| Component | Responsibility |
|---|---|
| **Sessions** | Create/update/end sessions, lifecycle state (`created/preparing/live/interrupted/ended/failed`), ownership, visibility, metadata |
| **Broadcasting** | Issue publish endpoint/token, validate ingest readiness, coordinate start/stop with node/auth, prevent duplicate active publishers per session |
| **Authorization** | Mint/verify short-lived publish & playback credentials; serve MediaMTX auth hook decisions (IP/path/action/token) per verified integration |
| **Nodes/Assignment** | Register nodes, heartbeat/capacity, select healthy origin for session, drain/disable routing, persist assignments |
| **Viewers** | Authorized join/leave, viewer session records, heartbeats, counts (Redis realtime + persisted snapshots/analytics) |
| **Chat** | Persist messages, moderation/rate limits, WS fanout to session room, system events |
| **Gifts** | Idempotent transactional send (wallet debit/ledger/credit/earnings hooks as applicable), realtime events, reconciliation-safe |
| **Moderation** | Reports, mute/kick/ban/end, permissions (host/mod/admin), audit trail, enforcement on chat/access |
| **Analytics** | Real-time and aggregated metrics (viewers, duration, gifts, errors) from DB/Redis/events |
| **Monitoring** | Poll/receive node health & stream stats (MediaMTX API/metrics), alertable status for control decisions |

## 4. API specification (planned, authz enforced)

| Endpoint (illustrative) | Method | Auth | Purpose |
|---|---|---|---|
| `/live/sessions` | GET | public/optional | Discover/list live sessions (filters, pagination) |
| `/live/sessions/:id` | GET | public/optional | Session details/state |
| `/live/sessions` | POST | user (creator) | Create session |
| `/live/sessions/:id/start` | POST | owner | Request/start broadcasting (issue publish info) |
| `/live/sessions/:id/stop` | POST | owner/mod/admin | Stop/end session |
| `/live/sessions/:id/join` | POST | user (policy) | Authorize join, create viewer session, return playback options |
| `/live/sessions/:id/leave` | POST | user | Leave/end viewer session |
| `/live/sessions/:id/playback` | GET | user (policy) | Get/refresh playback endpoints (WebRTC/HLS, recommended mode) |
| `/live/sessions/:id/viewers/count` | GET | public/limited | Current viewer count (cached/realtime-derived) |
| `/live/sessions/:id/chat/messages` | GET/POST | auth as defined | History/send (POST may be WS-preferred) |
| `/live/sessions/:id/gifts` | POST | user | Send gift (idempotent, transactional) |
| `/live/sessions/:id/analytics` | GET | owner/admin | Session analytics |
| `/live/sessions/:id/report` | POST | user | Report session/user/content |
| `/live/sessions/:id/moderation/actions` | POST | mod/admin/owner (scoped) | Mute/kick/ban/end etc. |
| `/internal/live/mediamtx/auth` | POST/GET | internal (verified) | MediaMTX publish/read authorization hook |
| `/internal/live/nodes/register` | POST | internal/node auth | Register/update node |
| `/internal/live/nodes/:id/heartbeat` | POST | internal/node auth | Health/capacity report |

**Notes:** Final paths/methods aligned to existing API conventions; internal endpoints protected by network policy + shared secret/mTLS/signature as designed. WebSocket events complement REST for chat, counts, state changes.

## 5. Realtime design

- **Namespace:** e.g. `/live` (separate from `/chat`) with JWT auth and session-room membership checks.
- **Events (examples):** `session:state`, `viewer:count`, `chat:message`, `gift:sent`, `moderation:action`, `stream:health`.
- **Scaling:** plan for Redis adapter/pub-sub for multi-instance gateways (implementation-stage decision) without impacting messaging.

## 6. Integration with existing domains

- **Users/auth:** reuse identity and guards; add LIVE-specific permissions/roles as needed.
- **Notifications:** emit LIVE notifications via existing notification pipeline.
- **Wallet/gifts/earnings:** reuse transactional services/entities; ensure idempotency keys and ledger correctness; preserve historical data.
- **Follows/profiles:** discovery ranking and host metadata.

## 7. Validation, resilience, idempotency

- DTO validation for all inputs; rate limiting on join/chat/gift/report/token endpoints.
- Idempotency keys for create/start/gift operations where retries possible.
- Explicit state machine transitions; reject invalid transitions (e.g. `live` without confirmed ingest).
- Graceful handling of Redis/MediaMTX/node transient failures with retries/circuit breaking as appropriate.

## 8. Testing strategy (backend, implementation stage)

- Unit tests for state machine, token issuance/verification, assignment selection, idempotent gift flows.
- Integration tests with test DB/Redis and mocked/real MediaMTX auth hooks.
- E2E: create→auth publish→start→join→playback descriptor→chat→gift→moderate→stop.
- Security tests: unauthorized publish/read, token expiry/reuse, hook spoofing, rate limits.

## 9. Migration and compatibility

- Additive migrations only; reconcile with historical live tables/columns (`0007/0010/0015`, `gift_sends.session_id`, `creator_earnings_sources.live_session_id`) per approved data plan.
- No changes to wallet/payment logic semantics; no deletion of financial records.

## 11. Implementation status (Prompt 3 / Stage 1 foundation — 2026-11-14)

| Requirement | Frontend | Backend | Database | Tests | Status |
|---|---|---|---|---|---|
| LIVE module structure & registration (`backend/src/live/*`, `AppModule`) | N/A | `backend/src/live/live.module.ts`, `backend/src/live/controllers/*`, `backend/src/live/services/live-sessions.service.ts`, `backend/src/live/dto/*`, `backend/src/live/enums/live.enums.ts`, `backend/src/app.module.ts` | N/A | `cd backend; npx tsc -p tsconfig.build.json --noEmit` PASS; `npm run build` PASS | **PARTIALLY IMPLEMENTED** |
| Session lifecycle APIs (create/list/get/start/stop) with auth/ownership/state checks | N/A | `POST/GET /api/v1/live/sessions`, `GET/POST /api/v1/live/sessions/:id`, `/start`, `/stop` in `live.controller.ts` + `live-sessions.service.ts` | Uses existing `live_sessions` (+ additive cols) | Unit logic covered indirectly via auth/read tests; runtime E2E NOT TESTED | **PARTIALLY IMPLEMENTED** |
| Publish credential issuance (hashed token metadata, stream path, endpoint descriptors) | N/A | `startSession`, `ensureDefaultEndpoints` in `live-sessions.service.ts` | `live_stream_endpoints`, reconciled `live_sessions` token/hash fields | `tsc/build` PASS | **PARTIALLY IMPLEMENTED** (contract/token issuance; verified MediaMTX hook contract/runtime publish NOT VERIFIED) |
| Internal MediaMTX auth hook endpoint (publish/read allow/deny, token verify) | N/A | `POST /api/v1/internal/live/mediamtx/auth` in `live-internal.controller.ts` | N/A | `backend/test/unit/live-sessions-tests.ts` PASS (5 assertions: allow/deny/expiry/read states) | **PARTIALLY IMPLEMENTED / BLOCKED** (code path present; exact upstream hook payload/mechanism for pinned version NOT VERIFIED; no runtime MediaMTX callback test) |
| Viewer join/leave/playback/count APIs | N/A | `/playback`, `/join`, `/leave`, `/viewers/count` in `live.controller.ts` + service | `live_viewer_sessions` (additive) | `tsc/build` PASS; runtime NOT TESTED | **PARTIALLY IMPLEMENTED** |
| Node registry/assignment/heartbeat APIs & selection | N/A | — | Schema/entities added (`live_stream_nodes`, `live_stream_assignments`) | — | **NOT IMPLEMENTED** |
| Realtime LIVE gateway/chat/gifts/moderation/analytics services | N/A | — | `live_session_analytics` table/entity not added; chat/moderation reuse historical tables only | — | **NOT IMPLEMENTED** |
| Redis coordination/presence/rate limits for LIVE | N/A | — | N/A | — | **NOT IMPLEMENTED** |

**Evidence:** backend build/typecheck PASS; existing unit suite `node test/unit/run-tests.js` PASS (21/0); `npx tsx test/unit/mediamtx-tests.ts` PASS (5/0); `npx tsx test/unit/live-sessions-tests.ts` PASS. **No DB migrations executed** in this environment; **no runtime E2E** with live DB/Redis/MediaMTX/browser. Session marked LIVE on auth-hook path is best-effort and **not** confirmed-ingest verified per production requirement. No auth/wallet/payment/financial code or historical financial records modified.
