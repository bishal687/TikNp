# TikNP LIVE — Backend

## Table of Contents
- [Module layout](#module-layout)
- [Database design (10 entities)](#database-design-10-entities)
- [Redis keys](#redis-keys)
- [REST/internal API spec](#restinternal-api-spec)
- [Control-plane state machine](#control-plane-state-machine)
- [Node registry/assignment](#node-registryassignment)
- [Publisher verification before LIVE](#publisher-verification-before-live)
- [Teardown/kick](#teardownkick)
- [Historical status (superseded)](#historical-status-superseded)
- [Current status vs planned](#current-status-vs-planned)
- [Cross-links](#cross-links)

## Module layout

NestJS control plane `backend/src/live/*`:
- `controllers/live.controller.ts` — session lifecycle, playback, join/leave/heartbeat, viewer count, chat, creator me/history, publisher verify, connection status/report, force-terminate (admin).
- `controllers/live-internal.controller.ts` — `POST /internal/live/mediamtx/auth` (publish/read authorization hook).
- `services/live-sessions.service.ts` — `startSession`, `publishDescriptor`, `verifyPublisher`, `connectionStatus`, `reportConnection`, teardown.
- `dto/session-actions.dto.ts` — DTOs.
- Config: `backend/src/config/index.ts`, `mediamtx/mediamtx.config.ts`, `mediamtx.service.ts`, `mediamtx.types.ts`.
- Socket gateway for realtime viewer count/chat/session state (namespace `/live`).

## Database design (10 entities)

Postgres authoritative. Entities include (per `07_DATABASE_DESIGN.md` / `LIVE_DATABASE_ARCHITECTURE.md`):
- `LiveSession` — session lifecycle, host, title, visibility, category, status, timestamps, peakViewers, totalComments, totalGifts.
- `LiveStreamEndpoint` — stream path, assigned node, publish token hash, expiry, active flag.
- `LiveViewerSession` — viewer join/leave/heartbeat records.
- `LiveChatMessage` — persisted chat.
- `LiveGift` / gift receipts — transactional gift records.
- `LiveModerationAction` — moderation audit.
- `LiveReport` — reports.
- `LiveNode` — node registry.
- `LiveAnalytics` — session analytics aggregates.
- `LiveViewerPresence` (or presence-derived) — counts.

IDs: public UUIDs in API; internal BIGINTs never exposed. Additive migration strategy; migrations may be unexecuted in some environments (note: `live_stream_endpoints` migration additive, not executed in Prompt 5).

## Redis keys

- Presence with TTL (`live:presence:{sessionId}` etc.).
- Viewer counts realtime (`live:viewers:{sessionId}`).
- Locks for state transitions (`live:lock:{sessionId}`).
- Short-lived routing/capacity hints for node assignment.
- Reconstructable semantics; DB remains truth.

## REST/internal API spec

Base path `/api/v1`. Auth: JWT bearer; admin/mod require roles. Errors: 401/403 auth, 404 unknown, 409 invalid state/duplicate, 429 rate limit, 503 no healthy node. Idempotency for start/gift.

### Session lifecycle & discovery
| Endpoint | Method | Auth | Description |
|---|---|---|---|
| `/live/sessions` | GET | public/optional | Discover/list; `status`, `hostId`, `cursor`, `limit`, `q` |
| `/live/sessions/:sessionId` | GET | public/optional | Session detail |
| `/live/sessions` | POST | user | Create session (`title`, `description?`, `visibility`, `category?`) |
| `/live/sessions/:sessionId/start` | POST | owner | Start / obtain publish info (`idempotencyKey?`) |
| `/live/sessions/:sessionId/stop` | POST | owner/mod/admin | Stop/end session (`reason?`) |
| `/live/sessions/:sessionId` | PATCH | owner/mod | Update metadata |

State rule: session becomes `live` only after verified ingest/publish active signal.

### Playback & viewers
| Endpoint | Method | Auth | Description |
|---|---|---|---|
| `/live/sessions/:sessionId/playback` | GET/POST | policy | Playback descriptor (`preferredMode?`) → options[] (webrtc/hls), recommended |
| `/live/sessions/:sessionId/join` | POST | user | Join as viewer → `viewerSessionId`, playback descriptor |
| `/live/sessions/:sessionId/leave` | POST | user | Leave |
| `/live/sessions/:sessionId/heartbeat` | POST | viewer session | Heartbeat/presence |
| `/live/sessions/:sessionId/viewers` | GET | owner/mod/admin | Viewer list (paginated) |
| `/live/sessions/:sessionId/viewers/count` | GET | public/limited | Current viewer count |

### Chat
| Endpoint | Method | Auth | Description |
|---|---|---|---|
| `/live/sessions/:sessionId/chat/messages` | GET | policy | Fetch recent/history |
| `/live/sessions/:sessionId/chat/messages` | POST | user | Send message |

WS namespace `/live`: `join_room`, `leave_room`, `chat:send`; events `chat:message`, `viewer:count`, `session:state`, `gift:sent`, `moderation:action`.

### Gifts & monetization
| Endpoint | Method | Auth | Description |
|---|---|---|---|
| `/gifts` | GET | public/auth | Gift catalog (existing) |
| `/live/sessions/:sessionId/gifts` | POST | user | Send gift (`giftId`, `quantity?`, `idempotencyKey`) |

Rules: transactional, idempotent, sufficient balance, no modification of historical financial records; integrates with existing wallet/ledger/earnings.

### Analytics, moderation, reporting
| Endpoint | Method | Auth | Description |
|---|---|---|---|
| `/live/sessions/:sessionId/analytics` | GET | owner/admin | Session analytics |
| `/live/sessions/:sessionId/report` | POST | user | Report session/content/user |
| `/live/sessions/:sessionId/moderation/actions` | POST | mod/admin/owner | Moderation action |
| `/live/sessions/:sessionId/moderation/actions` | GET | mod/admin | Action/audit list |

### Internal / node & MediaMTX (private)
| Endpoint | Method | Auth | Description |
|---|---|---|---|
| `/internal/live/mediamtx/auth` | POST | internal (hook secret/mTLS/network) | Authorize publish/read per MediaMTX external auth contract |
| `/internal/live/nodes/register` | POST | node/service auth | Register node |
| `/internal/live/nodes/:nodeId/heartbeat` | POST | node/service auth | Heartbeat & capacity/health |
| `/internal/live/sessions/:sessionId/events` | POST | internal | Optional ingest state callbacks |

Security: never exposed publicly; strict auth, replay protection, rate limits, audit logging.

### Publisher verification endpoints (Prompt 5)
- `POST /api/v1/live/sessions/:id/publisher/verify`
- `GET /api/v1/live/sessions/:id/connection-status`
- `POST /api/v1/live/sessions/:id/report-connection`

## Control-plane state machine

`created/preparing` → (publish verified) → `live` → `ending/ended`. Session becomes `live` only after verified ingest/publish active signal (hook/health), not on start click. Stop/end/cancel fallback chain; teardown deactivates endpoints.

## Node registry/assignment

Nodes register with identity, region, capabilities, endpoints; heartbeats carry load, streams, viewers, bandwidth. NestJS tracks status in DB/Redis. Assignment prefers healthy capacity/region; draining nodes stop receiving new sessions; failures trigger reassignment/recovery. Multi-node pools and autoscaling are future (disabled until approved).

## Publisher verification before LIVE

Creator studio starts WHIP publish, then polls `publisher/verify` (12×1.5s). Backend probes MediaMTX path (`isPathPublishing`) and transitions to `live` only after verification. Best-effort probe; contract aligned to query/user/pass/token fields but not runtime-verified against pinned 1.21.3.

## Teardown/kick

`stop` endpoint (owner/mod/admin) deactivates endpoints, ends session, emits state. Admin force-terminate available. Kick/moderation actions propagate to realtime clients and stream access decisions.

## Historical status (superseded)

`08_API_SPECIFICATION.md` §11 (2026-11-14) marked chat/gifts/moderation/analytics/heartbeat/node-register/viewer-list/WS as "NOT IMPLEMENTED". Superseded for core lifecycle/playback/publisher-verify/chat/socket; gifts/moderation/analytics UI+backend remain partially absent. Treat as historical.

## Current status vs planned

- Implemented (code): lifecycle, playback, join/leave/heartbeat, viewer count, chat, publisher verify, connection status/report, internal auth hook.
- Partially implemented: idempotency not persisted/enforced; authz scope not fully enforced; playback signing/TURN/real node selection not implemented; Redis realtime counts not implemented (DB count).
- Not implemented: moderation, ops metrics, co-host, games, analytics summary, follow, node register/heartbeat at scale, gift transactional flow end-to-end.
- Stage 4 NOT APPROVED — see `LIVE_REMAINING_GAPS.md`.

## Cross-links

`LIVE_OVERVIEW.md`, `LIVE_ARCHITECTURE.md`, `LIVE_FRONTEND.md`, `LIVE_WEBRTC_AND_MEDIAMTX.md`, `LIVE_RECOVERY_AND_RELIABILITY.md`, `LIVE_SECURITY.md`, `LIVE_TESTING_AND_VERIFICATION.md`, `LIVE_REMAINING_GAPS.md`, `../architecture/SYSTEM_ARCHITECTURE.md`.
