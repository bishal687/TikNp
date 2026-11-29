# 08_API_SPECIFICATION.md

**Date:** 2026-11-14  
**Base path:** `/api/v1` (existing NestJS prefix).  
**Status:** Specification only (not implemented). All endpoints must return real DB/service-backed results when implemented; no hardcoded responses.

## 1. Conventions

- **Auth:** JWT bearer (existing) for user endpoints unless explicitly public; admin/mod endpoints require appropriate roles/permissions.
- **Authorization:** resource-level checks (host/owner, moderator, viewer eligibility, bans/visibility).
- **IDs:** public UUIDs in API; internal BIGINTs never exposed.
- **Errors:** consistent error envelope/status codes; validation via DTOs/pipes.
- **Pagination:** cursor/limit for lists (align with existing patterns).
- **Idempotency:** required for `start`, `gift`, and critical state transitions (via `Idempotency-Key` header or body token as designed).

## 2. Session lifecycle & discovery

| Endpoint | Method | Auth | Description | Request (key fields) | Response (key fields) |
|---|---|---|---|---|---|
| `/live/sessions` | GET | public/optional | Discover/list sessions | `status`, `hostId`, `cursor`, `limit`, `q` | `items[]` (session summary, host, viewerCount, thumbnails, status), `nextCursor` |
| `/live/sessions/:sessionId` | GET | public/optional | Session detail | — | session, host profile, status, playback availability, counts |
| `/live/sessions` | POST | user | Create session | `title`, `description?`, `visibility`, `category?` | session (created/preparing), assigned metadata |
| `/live/sessions/:sessionId/start` | POST | owner | Start broadcasting / obtain publish info | `idempotencyKey?`, device hints? | `publish` (protocol, url, token/expiresAt, streamPath ref), session state |
| `/live/sessions/:sessionId/stop` | POST | owner/mod/admin | Stop/end session | `reason?` | session state ended/ending, summary |
| `/live/sessions/:sessionId` | PATCH | owner/mod | Update metadata/settings (limited) | editable fields | updated session |

**State rule:** session becomes `live` only after verified ingest/publish active signal (hook/health), not on start click alone.

## 3. Playback & viewers

| Endpoint | Method | Auth | Description | Request | Response |
|---|---|---|---|---|---|
| `/live/sessions/:sessionId/playback` | GET/POST | policy-based | Get playback endpoint(s) | `preferredMode?` (webrtc/hls), client caps? | `options[]` (type, url, protocol, expiresAt, iceServers/turn creds ref if applicable), `recommended` |
| `/live/sessions/:sessionId/join` | POST | user (policy) | Join as viewer (authorize + create viewer session) | `mode?` | `viewerSessionId`, playback descriptor, ws token/info |
| `/live/sessions/:sessionId/leave` | POST | user | Leave viewer session | `viewerSessionId?` | ack |
| `/live/sessions/:sessionId/heartbeat` | POST | user/viewer session | Viewer heartbeat/presence | `viewerSessionId`, stats? | ack, counts/state hints |
| `/live/sessions/:sessionId/viewers` | GET | owner/mod/admin | Viewer list (paginated) | `cursor`, `limit` | viewers, presence, moderation flags |
| `/live/sessions/:sessionId/viewers/count` | GET | public/limited | Current viewer count | — | `count`, `updatedAt` (realtime-derived) |

## 4. Chat (REST complement; realtime preferred)

| Endpoint | Method | Auth | Description | Request | Response |
|---|---|---|---|---|---|
| `/live/sessions/:sessionId/chat/messages` | GET | policy-based | Fetch recent/history | `cursor`, `limit` | messages |
| `/live/sessions/:sessionId/chat/messages` | POST | user | Send message (if not WS-only) | `text`, `clientMessageId?` | message (persisted) |

**WebSocket (namespace `/live`):** `join_room`, `leave_room`, `chat:send`, events `chat:message`, `viewer:count`, `session:state`, `gift:sent`, `moderation:action` (exact names finalized in implementation).

## 5. Gifts & monetization

| Endpoint | Method | Auth | Description | Request | Response |
|---|---|---|---|---|---|
| `/gifts` | GET | public/auth | Gift catalog (existing) | — | gifts (existing behavior preserved/extended compatibly) |
| `/live/sessions/:sessionId/gifts` | POST | user | Send gift in LIVE context | `giftId` (public), `quantity?`, `idempotencyKey` | receipt, balances/ledger refs, earnings ingestion status (as applicable) |

**Rules:** transactional, idempotent, sufficient balance checks, no modification of historical financial records; integrates with existing wallet/ledger/earnings services.

## 6. Analytics, moderation, reporting

| Endpoint | Method | Auth | Description | Request | Response |
|---|---|---|---|---|---|
| `/live/sessions/:sessionId/analytics` | GET | owner/admin | Session analytics | `range?` | viewers, peaks, duration, gifts/coins, chat counts, health summary |
| `/live/sessions/:sessionId/report` | POST | user | Report session/content/user | `category`, `details`, `target?` | report id/status |
| `/live/sessions/:sessionId/moderation/actions` | POST | mod/admin/owner (scoped) | Moderation action | `action`, `targetUserId?`, `duration?`, `reason` | action record, enforcement result |
| `/live/sessions/:sessionId/moderation/actions` | GET | mod/admin | Action/audit list | pagination | actions |

## 7. Internal / node & MediaMTX integration (private)

| Endpoint | Method | Auth | Description | Request | Response |
|---|---|---|---|---|---|
| `/internal/live/mediamtx/auth` | POST | internal verified (hook secret/mTLS/network) | Authorize publish/read per MediaMTX external auth contract (v1.15.0 verified) | action, path, ip, user/token/query (per hook) | allow/deny (+ reason) |
| `/internal/live/nodes/register` | POST | node/service auth | Register node | node identity, region, capabilities, endpoints | node id, config hints |
| `/internal/live/nodes/:nodeId/heartbeat` | POST | node/service auth | Heartbeat & capacity/health | load, streams, viewers, bw | ack, drain/assignment hints |
| `/internal/live/sessions/:sessionId/events` | POST | internal verified | Optional ingest state callbacks (if used) | event type, path, stats | ack |

**Security:** never exposed publicly; strict auth, replay protection where applicable, rate limits, audit logging.

## 8. Authorization matrix (summary)

| Action | Allowed roles/conditions |
|---|---|
| Create/start/stop own session | authenticated creator/owner |
| Join/playback | authenticated users meeting visibility/ban/policy rules |
| Viewer list/mod actions | host, assigned moderators, admins (scoped) |
| Analytics | host/owner, admins |
| Node/register/heartbeat, auth hooks | internal service/node identities only |

## 9. Error and resilience behaviors

- `401/403` for auth/authz failures; `404` unknown session; `409` invalid state/duplicate active session/conflict; `429` rate limits; `503` no healthy node/capacity (when applicable).
- Token/endpoint expiry returns actionable errors prompting refresh.
- Idempotent replay of gift/start returns prior result when safe.

## 10. Versioning and compatibility

- New endpoints additive; existing `/gifts`, wallet, auth, notifications APIs remain compatible.
- Final contract adjusted to verified MediaMTX hook payloads and chosen WS event schema during implementation.

## 11. Implementation status (Prompt 3 / Stage 1 foundation — 2026-11-14)

| Requirement | Frontend | Backend | Database | Tests | Status |
|---|---|---|---|---|---|
| `GET /api/v1/live/sessions` (list) | N/A | `backend/src/live/controllers/live.controller.ts` | reads `live_sessions` | `tsc/build` PASS; runtime NOT TESTED | **PARTIALLY IMPLEMENTED** (basic status/limit; no full filters/cursor/host/profile enrichment) |
| `GET /api/v1/live/sessions/:id` | N/A | live controller/service | `live_sessions` | PASS compile | **PARTIALLY IMPLEMENTED** |
| `POST /api/v1/live/sessions` (auth create) | N/A | live controller/service (JWT, one active per creator guard) | `live_sessions` | PASS compile | **PARTIALLY IMPLEMENTED** |
| `POST /api/v1/live/sessions/:id/start` (owner, token/path/endpoint issuance) | N/A | live controller/service | `live_sessions`, `live_stream_endpoints` | PASS compile | **PARTIALLY IMPLEMENTED** (idempotency key DTO accepted but not persisted/enforced; ingest not verified) |
| `POST /api/v1/live/sessions/:id/stop` (owner) | N/A | live controller/service | `live_sessions`, endpoint deactivation | PASS compile | **PARTIALLY IMPLEMENTED** (owner/mod/admin scope not fully enforced) |
| `GET /api/v1/live/sessions/:id/playback` | N/A | live controller/service + `MediaMtxService` endpoint config | `live_sessions` | PASS compile | **PARTIALLY IMPLEMENTED** (config-derived URLs; authz/signing/TURN/real node selection not implemented) |
| `POST /api/v1/live/sessions/:id/join` (auth) | N/A | live controller/service | `live_viewer_sessions` | PASS compile | **PARTIALLY IMPLEMENTED** (policy/ban/visibility checks minimal) |
| `POST /api/v1/live/sessions/:id/leave` (auth) | N/A | live controller/service | `live_viewer_sessions` | PASS compile | **PARTIALLY IMPLEMENTED** |
| `GET /api/v1/live/sessions/:id/viewers/count` | N/A | live controller/service | `live_viewer_sessions` | PASS compile | **PARTIALLY IMPLEMENTED** (DB count; Redis realtime not implemented) |
| `POST /api/v1/internal/live/mediamtx/auth` (internal hook) | N/A | `backend/src/live/controllers/live-internal.controller.ts` | `live_sessions` lookup/token hash verify | `npx tsx test/unit/live-sessions-tests.ts` PASS (service-level auth decisions) | **PARTIALLY IMPLEMENTED / BLOCKED** (optional shared secret header; exact MediaMTX hook contract unverified) |
| Chat/gifts/moderation/analytics/reporting/heartbeat/node-register/viewer-list/WS `/live` namespace | N/A | — | — | — | **NOT IMPLEMENTED** |

**Evidence:** `backend/src/live/controllers/live.controller.ts`, `live-internal.controller.ts`, `services/live-sessions.service.ts`, DTOs; `npx tsc -p tsconfig.build.json --noEmit` PASS, `npm run build` PASS. Runtime API/integration **NOT TESTED**. No hardcoded success responses for implemented paths; real DB/service logic present (execution pending DB/runtime).


## 12. Prompt 5 implementation status (2026-11-15)

| Requirement | Frontend | Backend | Database | Tests | Status |
|---|---|---|---|---|---|
| Start session returns publish config (WHIP URL, token, expiry, stream path, ICE servers, assigned node metadata) | pps/user/src/features/live/pages/LiveCreatorStudioPage.tsx, pi/liveApi.ts | POST /api/v1/live/sessions/:id/start in ackend/src/live/controllers/live.controller.ts; LiveSessionsService.startSession/publishDescriptor in ackend/src/live/services/live-sessions.service.ts | live_sessions, live_stream_endpoints (migration additive, **not executed**) | backend 	sc/build PASS, unit suites PASS | **PARTIALLY IMPLEMENTED** (scoped short-lived token hash stored; token returned once for client signaling; TURN creds env-configured only) |
| Publisher verification / status | polls erifyPublisher | POST /api/v1/live/sessions/:id/publisher/verify, GET /api/v1/live/sessions/:id/connection-status via MediaMTX path probe isPathPublishing | session status transitions | unit tests PASS (service auth/state), runtime **NOT TESTED** | **PARTIALLY IMPLEMENTED** (best-effort MediaMTX API probe; does not mark LIVE from frontend signal alone) |
| Playback authorization/config | requests /playback?mode=webrtc and join | GET /api/v1/live/sessions/:id/playback, POST /api/v1/live/sessions/:id/join return WHEP/HLS options + ICE servers | viewer sessions | build PASS | **PARTIALLY IMPLEMENTED** (short-lived signed playback credentials beyond session/path token flow **NOT IMPLEMENTED**; no private management API exposed) |
| Report recoverable connection interruption | eportConnection calls on stop/leave | POST /api/v1/live/sessions/:id/report-connection (LiveSessionsService.reportConnection) | session/viewer updates | compile PASS | **PARTIALLY IMPLEMENTED** (best-effort telemetry/state hints) |
| Internal MediaMTX auth hook | — | POST /api/v1/internal/live/mediamtx/auth (LiveInternalController) validates publish token hash / read eligibility; optional hook secret | session token hash/path | live-sessions-tests PASS | **PARTIALLY IMPLEMENTED / BLOCKED** (contract aligned to query/user/pass/token fields but **not runtime-verified** against pinned MediaMTX 1.21.3 external auth config) |

**Verified protocol details (config/docs, NOT runtime-proven):** MediaMTX WebRTC HTTP server :8889 with browser WHIP publish POST /{streamPath}/whip and WHEP read POST /{streamPath}/whep (SDP offer/answer); token passed as query ?token= and/or hook fields; endpoints built from MEDIAMTX_PUBLIC_WEBRTC_BASE_URL. ICE servers supplied via env (MEDIAMTX_STUN_URLS, MEDIAMTX_TURN_URLS, MEDIAMTX_TURN_USERNAME/CREDENTIAL, MEDIAMTX_WEBRTC_ICE_SERVERS_JSON) and returned in publish/playback descriptors.
