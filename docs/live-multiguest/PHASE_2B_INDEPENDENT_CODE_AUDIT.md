# TIKNP LIVE Phase 2B — Independent Code Audit

**Date:** 2026-11-27
**Mode:** STRICT AUDIT ONLY — no code modifications
**Scope:** Backend Phase 2B implementation
**Verdict Basis:** Direct source code inspection of all changed files

---

## 1. Files Inspected

| File | Purpose |
|------|---------|
| `backend/src/live/live.gateway.ts` | Socket.IO gateway, Redis adapter, participant handlers, event emitters |
| `backend/src/live/live.module.ts` | Module registration, dependency injection |
| `backend/src/live/services/live-participant.service.ts` | Participant CRUD, snapshot, cleanup, transactional locking |
| `backend/src/live/services/live-sessions.service.ts` | Session termination lifecycle (END/CANCEL/STOP/force-terminate) |
| `backend/src/live/controllers/live.controller.ts` | REST controllers, gateway emitter calls |
| `backend/src/live/dto/participant.dto.ts` | DTOs including ParticipantSnapshotResponse |
| `backend/package.json` | Dependency declarations |
| `backend/test/unit/live-phase2b-service-tests.ts` | Phase 2B service unit tests |
| `backend/test/unit/live-phase2b-gateway-tests.ts` | Phase 2B gateway unit tests |
| `backend/test/unit/live-participant-tests.ts` | Existing participant tests |
| `backend/test/unit/live-sessions-tests.ts` | Existing session regression tests |

---

## 2. Redis Socket.IO Adapter Lifecycle Audit

### 2.1 Dependency Installation

| Check | Result | Evidence |
|-------|--------|----------|
| `@socket.io/redis-adapter` installed | PASS | `package.json` line 36: `"@socket.io/redis-adapter": "^7.2.0"` |
| Compatible with socket.io 4.8.4 | PASS | `package.json` line 48: `"socket.io": "^4.8.4"`; adapter v7.x supports socket.io v4.x |
| Import present in source | PASS | `live.gateway.ts` line 14: `import { createAdapter } from '@socket.io/redis-adapter'` |

### 2.2 Lifecycle Integration

| Check | Result | Evidence |
|-------|--------|----------|
| `OnModuleInit`/`OnModuleDestroy` implemented | PASS | `live.gateway.ts` line 37: class implements both |
| `this.server` available in `onModuleInit()` | PASS | NestJS sets `@WebSocketServer` properties before lifecycle hooks; `this.server.adapter()` called at line 78 |
| Adapter attached to actual Socket.IO server | PASS | Line 78: `this.server.adapter(createAdapter(this.socketIoPubClient, this.socketIoSubClient))` |
| No race with gateway creation | PASS | NestJS calls `onModuleInit()` after provider instantiation and `@WebSocketServer` injection |
| Publisher/subscriber independently created | PASS | Lines 62-70: `socketIoPubClient` + `socketIoSubClient.duplicate()` |
| Separate from LIVE_REDIS | PASS | Distinct clients; `LIVE_REDIS` (from `live-redis.module.ts`) used only for presence/count |
| Error handling on connections | PASS | Lines 72-73: `on('error')` handlers on both clients |
| Graceful shutdown | PASS | `onModuleDestroy()` lines 92-102: `.quit()` on both clients |

### 2.3 Failure Behavior

| Check | Result | Evidence |
|-------|--------|----------|
| Redis init failure caught | PASS | Lines 81-89: try/catch around adapter init |
| Production startup does NOT fail | PARTIAL | Lines 83-88: logs error but continues; `adapterInitialized = false`; application keeps running in in-memory mode |
| Development fallback logged | PASS | Line 87: explicit warning about in-memory mode |
| `adapterInitialized` stays true after Redis disconnect post-init | FAIL | Lines 72-73: error handlers only log warnings; `adapterInitialized` is never set to `false` on disconnect after successful init |
| No runtime health check for adapter | PARTIAL | No endpoint or periodic check to validate adapter connectivity after init |

### 2.4 Adapter Verdict

**PARTIAL** — Adapter is correctly installed, imported, and attached to the Socket.IO server at the right lifecycle point. However:
- Production startup continues in in-memory mode when Redis init fails (does not fail-closed)
- `adapterInitialized` remains `true` even if Redis disconnects after successful initialization, potentially claiming multi-instance support when the adapter is non-functional
- No runtime health check or re-validation of adapter state

---

## 3. Participant Room Authorization and Snapshot Audit

### 3.1 Authentication

| Check | Result | Evidence |
|-------|--------|----------|
| Socket identity from validated JWT | PASS | `handleConnection` lines 104-117: `jwtService.verifyAsync()`, `client.userId` set from payload |
| Client-supplied user IDs not trusted | PASS | All handlers use `client.userId`, never `data.userId` |
| Client-supplied roles not trusted | PASS | Roles derived from `actorRole()` in service, which checks `session.creator_id` and `LiveParticipant` record |

### 3.2 Room Join Authorization

| Check | Result | Evidence |
|-------|--------|----------|
| Session existence verified | PASS | `handleParticipantRoomJoin` line 200: `await this.live.getSession(data.sessionId, client.userId)` |
| Private-session access checked | PASS | Delegates to `live.getSession()` which enforces visibility rules |
| Ended/cancelled sessions rejected | PARTIAL | Depends on `live.getSession()` implementation; test mock throws for 'ended-session' but real enforcement not verified in this audit |
| Duplicate room joins safe | PASS | Line 196: `if (client.participantRooms.has(data.sessionId)) return` |
| Leaving participant room preserves viewer room | PASS | `handleParticipantRoomLeave` lines 220-230: only leaves `live:participants:{sessionId}`, never `live:{sessionId}` |

### 3.3 Snapshot Authorization

| Check | Result | Evidence |
|-------|--------|----------|
| Snapshot request access verified | PASS | `handleParticipantSnapshotRequest` line 237: `await this.live.getSession(data.sessionId, client.userId)` |
| Snapshot from PostgreSQL | PASS | `getSnapshot()` line 90-104: queries `participants` repository |
| Snapshot excludes internal IDs | PASS | `toSnapshotEntry()` lines 292-302: returns only `publicId, userId, role, mediaState, state, joinedAt, isHost` |
| Snapshot excludes credentials/secrets | PASS | No `media_token_hash`, `media_token_expires_at`, `id`, `live_session_id`, `user_id` in snapshot |
| Reconnect obtains fresh snapshot | PASS | `handleParticipantRoomJoin` line 206: calls `this.participants.getSnapshot()` after joining |

### 3.4 Authorization Verdict

**PASS** — Socket identity is properly derived from JWT, client-supplied data is never trusted for identity/roles, session access is delegated to the existing authorization service, and snapshot payloads exclude sensitive fields. The only uncertainty is whether `live.getSession()` properly rejects ended/cancelled sessions (delegated to existing code, not modified in Phase 2B).

---

## 4. Event Emission Against Real Mutation Paths

### 4.1 Controller-to-Emitter Wiring

| Operation | Events Emitted | Connected to Mutation Path? |
|-----------|---------------|----------------------------|
| `addParticipant` | `live.participant.joined` + `participant:joined` | YES (lines 234-235) |
| `removeParticipant` | `live.participant.left` + `participant:left` | YES (lines 268-269) |
| `updateParticipant` (media/role) | `live.participant.updated` + `participant:updated` | YES (lines 255-256) |
| `updateCapacity` (to full) | `live.capacity.reached` + `participant:capacity-reached` | YES (lines 286-289) |
| Session stop/end/cancel/force-terminate | `participant:left` (V2 only) | YES (lines 88-90, 101-103, 114-116, 127-129) |

### 4.2 Event Type Specificity (CRITICAL GAP)

| Expected Event | Emitted For | Evidence |
|---------------|-------------|----------|
| `participant:joined` | Participant added | YES — `emitParticipantJoinedV2` called in controller |
| `participant:left` | Participant removed/terminated | YES — `emitParticipantLeftV2` called in controller |
| `participant:updated` | Participant media/role changed | YES — `emitParticipantUpdatedV2` called in controller |
| `participant:media-state` | Audio/video state changed | **NO** — `emitParticipantMediaState` exists (line 292) but is never called from any controller or service |
| `participant:role-changed` | Role changed | **NO** — `emitParticipantRoleChanged` exists (line 296) but is never called from any controller or service |
| `participant:capacity-reached` | Capacity transitions to full | YES — `emitCapacityReachedV2` called in controller |
| `participant:snapshot` | Room join / snapshot request | YES — emitted in `handleParticipantRoomJoin` and `handleParticipantSnapshotRequest` |

**FAIL** — `emitParticipantMediaState` and `emitParticipantRoleChanged` gateway methods exist but are **dead code**: they are never connected to real mutation paths. When media state or role changes via REST, only the generic `participant:updated` event is emitted, not the specific `participant:media-state` or `participant:role-changed` events.

### 4.3 Idempotent Operation Events

| Operation | Idempotent Case | Event Emitted? | Issue |
|-----------|----------------|----------------|-------|
| `addParticipant` | Duplicate active user | YES — `participant:joined` still emitted | Controller calls emitters after `addParticipant` returns, even when it returns the existing participant without creating a new one |
| `removeParticipant` | Already-left participant | N/A — throws ConflictException before emit | No event emitted (correct) |

**FAIL** — Idempotent duplicate join emits `participant:joined` even though no state changed, creating a misleading duplicate event.

### 4.4 Capacity-Reached Event

| Check | Result | Evidence |
|-------|--------|----------|
| Emitted only on transition to full | PARTIAL | Controller line 286: `if (data.activeCount >= data.maxVideoParticipants)` — fires on every `setCapacity` call where already full, not just on transition from not-full to full |
| Failed mutations don't emit | PASS | Service throws before controller reaches emit calls |

### 4.5 Event Room Targeting

| Check | Result | Evidence |
|-------|--------|----------|
| Participant events target `live:participants:{sessionId}` | PASS | All V2 emit methods use `live:participants:${sessionId}` |
| Existing `live.*` events unchanged | PASS | Original emit methods still target `live:${sessionId}` |

### 4.6 Event Wiring Verdict

**PARTIAL** — Join/left/updated/capacity-reached/snapshot events are correctly wired. However, `participant:media-state` and `participant:role-changed` emitters are defined but never called from mutation paths, and idempotent duplicate joins emit misleading `participant:joined` events.

---

## 5. Session Termination Consistency Audit

### 5.1 Termination Paths Traced

| Path | Service Method | Participant Cleanup | Controller Events |
|------|---------------|---------------------|-------------------|
| STOP | `stopSession` → `stopOrEnd` | `cleanupParticipantsOnSessionEnd` (line 416) | `participant:leftV2` for each pre-termination participant |
| END | `endSession` → `stopOrEnd` | `cleanupParticipantsOnSessionEnd` (line 416) | `participant:leftV2` for each pre-termination participant |
| CANCEL | `cancelSession` | `cleanupParticipantsOnSessionEnd` (line 346) | `participant:leftV2` for each pre-termination participant |
| FORCE TERMINATE | `forceTerminateSession` | `cleanupParticipantsOnSessionEnd` (line 292) | `participant:leftV2` for each pre-termination participant |

### 5.2 Critical Consistency Defects

| # | Question | Answer | Severity |
|---|----------|--------|----------|
| 1 | Can session become ENDED/CANCELLED while active participant rows remain active? | **YES** — if `cleanupParticipantsOnSessionEnd` throws, the catch block swallows the error (lines 417-419, 293-295, 347-349), session status is still set to ENDED/CANCELLED and saved, but participants remain `active` | CRITICAL |
| 2 | If participant cleanup fails, is the failure swallowed? | **YES** — try/catch only logs a warning, does not rethrow | CRITICAL |
| 3 | Can controller emit `participant:left` even though DB rows were not transitioned? | **YES** — controller reads participants BEFORE termination (`getParticipants` at lines 84, 97, 110, 123), then termination runs (cleanup may fail silently), then controller emits `participant:leftV2` for all pre-termination participants regardless of whether DB cleanup succeeded | CRITICAL |
| 4 | Are cleanup changes committed before leave events emitted? | **PARTIAL** — Service commits participant changes before returning (if cleanup succeeds). Controller then emits events. But if cleanup fails, no DB change occurs yet events are still emitted. | CRITICAL (on failure path) |
| 5 | Are repeated termination requests idempotent? | **YES** — terminal status check at line 368 returns early | PASS |
| 6 | Can concurrent termination requests produce duplicate events? | **PARTIAL** — `getOrCreateTerminationPromise` deduplicates concurrent termination (same operation type). However, controller reads participants before each termination call, so concurrent calls could each emit events for the same participants. | PARTIAL |
| 7 | Does cleanup preserve MediaMTX/viewer cleanup? | **YES** — existing cleanup code unchanged | PASS |

### 5.3 Termination Verdict

**FAIL** — Critical consistency defect: When `cleanupParticipantsOnSessionEnd` fails (e.g., database error), the error is swallowed, the session is still marked ENDED/CANCELLED, but active `LiveParticipant` rows remain `active` in the database. The controller then emits `participant:leftV2` events claiming those participants left, creating a direct contradiction between emitted events and database state. A client receiving `participant:left` would believe a participant is gone when the DB still shows them as active.

---

## 6. Transactional Capacity and Mutation Locking Audit

### 6.1 Locking Coverage

| Method | Transactional | Pessimistic Lock | Evidence |
|--------|--------------|------------------|----------|
| `addParticipant` | YES | YES (session row) | Line 36-73: `dataSource.transaction()` with `lock: { mode: 'pessimistic_write' }` |
| `removeParticipant` | YES | YES (session row) | Line 113-134: Added in Phase 2B |
| `updateMediaState` | YES | YES (session row) | Line 141-167: Added in Phase 2B |
| `setCapacity` | YES | YES (session row) | Line 220-235: Added in Phase 2B |
| `issueMediaToken` | NO | NO | Lines 170-198: No transaction, no lock |

### 6.2 Capacity Enforcement

| Check | Result | Evidence |
|-------|--------|----------|
| Concurrent joins serialized | PASS | `pessimistic_write` lock on session row serializes admissions |
| 17th participant rejected | PASS | Line 45-51: `ConflictException` with `capacity_exceeded` |
| Capacity range 1-16 | PASS | Line 216: `max < 1 || max > 16` validation; database CHECK constraint |
| Cannot reduce below active count | PASS | Line 228-229: `ConflictException` if `max < activeCount` |
| Audience doesn't consume capacity | PASS | `LiveViewerSession` separate from `LiveParticipant`; count only `state: 'active'` participants |

### 6.3 issueMediaToken Locking

| Check | Result | Reasoning |
|-------|--------|-----------|
| Needs locking? | PARTIAL | No transaction/lock. Two concurrent `issueMediaToken` calls for same participant would both generate tokens; second overwrites first's hash. Low risk since only host issues tokens and typically for different participants, but not strictly serializable. |

### 6.4 Locking Verdict

**PASS** — All four mutation methods that affect capacity or participant state now use pessimistic write locks within transactions. `issueMediaToken` lacks locking but is low-risk (host-only, single-use tokens).

---

## 7. Test Quality Audit

### 7.1 Test Coverage Analysis

| Test Area | Covered? | Evidence | Classification |
|-----------|----------|----------|----------------|
| Socket.IO adapter initialization with real server | NO | Gateway tests don't call `onModuleInit()` or test Redis | NOT TESTED |
| Redis connection failure/recovery | NO | No Redis in any test | NOT TESTED |
| Participant room join/leave authorization | PARTIAL | Handler logic tested with mocked `getSession` | UNIT TESTED (mocked) |
| Snapshot access control | PARTIAL | Handler logic tested with mocked `getSession` | UNIT TESTED (mocked) |
| Actual event-to-mutation wiring | NO | Controller→service→gateway integration not tested | NOT TESTED |
| Termination cleanup failure | NO | Service method tested in isolation; controller failure path not tested | NOT TESTED |
| Concurrent termination | NO | Not tested | NOT TESTED |
| Concurrent participant admission | PARTIAL | Sequential test (not truly concurrent) | UNIT TESTED (sequential) |
| Capacity transition event behavior | NO | Controller's `setCapacity` event emission not tested | NOT TESTED |
| Idempotent duplicate join event | NO | Not tested | NOT TESTED |
| `participant:media-state` / `participant:role-changed` events | NO | These emitters are never tested because they're never called | NOT TESTED |

### 7.2 Test Nature

| Test File | Type | What It Actually Tests |
|-----------|------|----------------------|
| `live-phase2b-service-tests.ts` | Unit (mocked repos) | Service logic: snapshot, cleanup, capacity, concurrency (sequential) |
| `live-phase2b-gateway-tests.ts` | Unit (mocked socket/server) | Gateway handler logic and emitter methods in isolation |
| `live-participant-tests.ts` | Unit (mocked repos) | Existing participant service tests (regression) |
| `live-sessions-tests.ts` | Unit (mocked deps) | Existing session tests (regression) |

All tests use mock repositories and services. No integration tests, no real database, no real Redis, no real Socket.IO server.

### 7.3 Test Verdict

**PARTIAL** — Unit tests verify service and handler logic in isolation with mocks. However, no integration tests verify the controller→service→gateway event wiring, no Redis adapter tests, no multi-instance tests, and no termination failure-path tests. The fact that `participant:media-state` and `participant:role-changed` are never emitted is not caught by any test because those emitters are never called.

---

## 8. Regression and Security Review

### 8.1 Regression

| Area | Status | Evidence |
|------|--------|----------|
| Viewer join/leave/heartbeat | PASS | Handlers unchanged (`live.gateway.ts` lines 139-188) |
| LIVE chat events | PASS | `handleChat` unchanged (lines 167-177) |
| WHIP/WHEP | PASS | Not modified |
| MediaMTX termination/cleanup | PASS | Unchanged in `stopOrEnd`, `cancelSession`, `forceTerminateSession` |
| Authentication | PASS | `handleConnection` unchanged (lines 104-117) |
| Participant REST API contracts | PASS | Same endpoints, same request/response shapes; additional event emission is additive |

### 8.2 Security Gaps

| Gap | Risk | Evidence |
|-----|------|----------|
| No rate limiting on Socket.IO participant events | Repeated `participant:room.join`, `participant:room.leave`, `participant:snapshot.request` could be abused | `@SubscribeMessage` handlers have no `SimpleRateLimitGuard` (unlike REST endpoints) |
| Socket event handlers lack authentication re-verification | Relies on `handleConnection` setting `client.userId`; no per-event re-auth | Handlers check `client.userId` but don't re-verify token per event |
| `adapterInitialized` may be stale | Clients may believe multi-instance sync is active when Redis is down | No runtime health check |

### 8.3 Security Verdict

**PARTIAL** — Core authorization is correct (JWT auth, role-based access control, server-derived identity). However, no rate limiting on socket event handlers creates an abuse vector, and the stale `adapterInitialized` flag could mislead clients about multi-instance availability.

---

## 9. Summary Classification

| Area | Classification | Key Findings |
|------|---------------|--------------|
| Redis Socket.IO adapter | PARTIAL | Installed, attached correctly, but production doesn't fail-closed; `adapterInitialized` stale after disconnect |
| Participant room auth & snapshots | PASS | JWT identity, server-derived roles, session access checks, clean snapshot payloads |
| Event emission wiring | PARTIAL | Join/left/updated/capacity/snapshot wired; `media-state` and `role-changed` emitters are dead code; idempotent join emits misleading events |
| Session termination consistency | FAIL | Cleanup failure swallowed; events contradict DB state on failure path |
| Transactional capacity locking | PASS | All four mutation methods use pessimistic write locks |
| Test quality | PARTIAL | Unit tests pass but no integration tests; emitter wiring not tested; failure paths not tested |
| Regression | PASS | Existing functionality preserved |
| Security | PARTIAL | Auth correct; no rate limiting on socket events; stale adapter flag |
