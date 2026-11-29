# TIKNP LIVE Phase 2B — Implementation Report

**Date:** 2026-11-27
**Phase:** 2B — Real-Time Multi-Guest Participant Synchronization
**Scope:** Backend implementation only (no frontend changes)
**Status:** IMPLEMENTATION COMPLETE

---

## 1. Summary

Phase 2B implements the backend foundation for real-time synchronization of multi-guest LIVE participants, supporting up to 16 active video participants per room (1 host + 15 guests). All changes are backend-only: Redis Socket.IO adapter, participant socket room handlers, authoritative snapshots, event emission, transactional locking, and session termination cleanup. No frontend, LiveKit, mediasoup, or media forwarding changes.

---

## 2. Dependency Changes

| Package | Version | Purpose |
|---------|---------|---------|
| `@socket.io/redis-adapter` | 7.2.0 | Redis-backed Socket.IO adapter for multi-instance event synchronization |
| `socket.io` | 4.8.4 | Existing (unchanged) |
| `@nestjs/platform-socket.io` | 12.3.2 | Existing (unchanged) |
| `ioredis` | ^5.11.1 | Existing (unchanged) |

Installation: `npm install "@socket.io/redis-adapter@^7.1.0"` — resolved to 7.2.0, compatible with socket.io 4.8.4.

---

## 3. Changed Files

### 3.1 `backend/src/live/live.gateway.ts`

**Added:**
- `OnModuleInit`, `OnModuleDestroy` imports from `@nestjs/common`
- `createAdapter` import from `@socket.io/redis-adapter`
- `Redis` import from `ioredis`
- `LiveParticipantService` injection in constructor
- `AuthedSocket.participantRooms?: Set<string>` field
- `socketIoPubClient` / `socketIoSubClient` Redis clients (SEPARATE from `LIVE_REDIS`)
- `adapterInitialized` flag
- `onModuleInit()` — initializes Redis Socket.IO adapter with publisher/subscriber clients
- `onModuleDestroy()` — gracefully closes Redis connections
- `handleParticipantRoomJoin()` — `@SubscribeMessage('participant:room.join')`
- `handleParticipantRoomLeave()` — `@SubscribeMessage('participant:room.leave')`
- `handleParticipantSnapshotRequest()` — `@SubscribeMessage('participant:snapshot.request')`
- `emitParticipantJoinedV2()` — emits `participant:joined` to `live:participants:{sessionId}`
- `emitParticipantLeftV2()` — emits `participant:left` to `live:participants:{sessionId}`
- `emitParticipantUpdatedV2()` — emits `participant:updated` to `live:participants:{sessionId}`
- `emitParticipantMediaState()` — emits `participant:media-state` to `live:participants:{sessionId}`
- `emitParticipantRoleChanged()` — emits `participant:role-changed` to `live:participants:{sessionId}`
- `emitCapacityReachedV2()` — emits `participant:capacity-reached` to `live:participants:{sessionId}`
- `emitParticipantSnapshot()` — emits `participant:snapshot` to a specific client

**Preserved (unchanged):**
- All existing `live.*` event names and handlers (`live.session.join`, `live.session.leave`, `live.chat.send`, `live.viewer.heartbeat`)
- Existing emit helpers (`emitParticipantJoined`, `emitParticipantLeft`, `emitParticipantUpdated`, `emitCapacityReached`) still emit to `live:{sessionId}` viewer room

### 3.2 `backend/src/live/services/live-participant.service.ts`

**Added:**
- `getSnapshot(sessionId)` — returns authoritative `ParticipantSnapshotResponse` from PostgreSQL
- `cleanupParticipantsOnSessionEnd(sessionPublicId)` — transitions all active participants to `left` within a transaction

**Strengthened (transactional locking added):**
- `removeParticipant()` — now wrapped in `dataSource.transaction()` with pessimistic write lock on session row
- `updateMediaState()` — now wrapped in `dataSource.transaction()` with pessimistic write lock on session row
- `setCapacity()` — now wrapped in `dataSource.transaction()` with pessimistic write lock on session row

**Already transactional (unchanged):**
- `addParticipant()` — already used `dataSource.transaction()` with pessimistic write lock

### 3.3 `backend/src/live/dto/participant.dto.ts`

**Added:**
- `ParticipantSnapshotResponse` class with `sessionId`, `participants` (public fields only), `activeParticipantCount`, `maxVideoParticipants`, `serverTime`

### 3.4 `backend/src/live/controllers/live.controller.ts`

**Added:**
- `addParticipant` — now calls `emitParticipantJoinedV2` after existing `emitParticipantJoined`
- `updateParticipant` — now calls `emitParticipantUpdated` and `emitParticipantUpdatedV2`
- `removeParticipant` — now calls `emitParticipantLeftV2` after existing `emitParticipantLeft`
- `updateCapacity` — now calls `emitCapacityReached` and `emitCapacityReachedV2` when transitioning to full
- `stop`, `end`, `cancel`, `forceTerminate` — now fetch active participants before termination and emit `participant:leftV2` for each after successful commit

### 3.5 `backend/src/live/services/live-sessions.service.ts`

**Added:**
- `LiveParticipantService` injection in constructor
- Participant cleanup in `stopOrEnd()` — transitions all active participants to `left` after session ENDED
- Participant cleanup in `forceTerminateSession()` — transitions all active participants to `left` after session ENDED
- Participant cleanup in `cancelSession()` — transitions all active participants to `left` after session CANCELLED

All cleanup calls are wrapped in try/catch — failure does not fail session termination.

---

## 4. Event Contract

### Server-to-Client (Phase 2B, participant room `live:participants:{sessionId}`)

| Event | Payload | Trigger |
|-------|---------|---------|
| `participant:joined` | `{ sessionId, participantId, userId, role, isHost }` | Participant added via REST |
| `participant:left` | `{ sessionId, participantId, userId }` | Participant removed or session terminated |
| `participant:updated` | `{ sessionId, participantId, role, mediaState }` | Participant media/role changed via REST |
| `participant:media-state` | `{ sessionId, participantId, userId, mediaState }` | Audio/video state changed |
| `participant:role-changed` | `{ sessionId, participantId, userId, previousRole, newRole }` | Role changed by host/co-host |
| `participant:capacity-reached` | `{ sessionId, count, capacity }` | Capacity transitions to full |
| `participant:snapshot` | `{ sessionId, participants[], activeParticipantCount, maxVideoParticipants, serverTime }` | Room join or snapshot request |

### Existing Events (preserved unchanged, viewer room `live:{sessionId}`)

| Event | Payload |
|-------|---------|
| `live.participant.joined` | `{ sessionId, ...participant }` |
| `live.participant.left` | `{ sessionId, participantId, userId }` |
| `live.participant.updated` | `{ sessionId, participantId, ...patch }` |
| `live.capacity.reached` | `{ sessionId, count, capacity }` |

---

## 5. Authorization Rules

| Action | Allowed Roles | Enforcement |
|--------|--------------|-------------|
| Connect to `/live` namespace | Any valid JWT | `handleConnection` verifies JWT |
| Join participant room | Any user authorized to view session | `handleParticipantRoomJoin` calls `live.getSession()` |
| Leave participant room | Any user in the room | `handleParticipantRoomLeave` |
| Request snapshot | Any user authorized to view session | `handleParticipantSnapshotRequest` calls `live.getSession()` |
| Add participant | host, co-host, moderator | `LiveParticipantService.addParticipant` |
| Remove participant | host, co-host, moderator | `LiveParticipantService.removeParticipant` |
| Update own media state | Self | `LiveParticipantService.updateMediaState` |
| Update any media state | host, co-host, moderator | `LiveParticipantService.updateMediaState` |
| Change role | host, co-host, moderator | `LiveParticipantService.updateMediaState` |
| Set capacity | host, co-host, moderator | `LiveParticipantService.setCapacity` |
| Issue media token | host, co-host, moderator | `LiveParticipantService.issueMediaToken` |

**Never trusted from client:** user IDs, roles, participant counts, capacity values. All validated server-side against PostgreSQL.

---

## 6. Redis Adapter Architecture

- **Publisher client:** Dedicated Redis connection for Socket.IO pub/sub publishing
- **Subscriber client:** Dedicated Redis connection (duplicate of publisher) for Socket.IO pub/sub subscribing
- **Separation:** These clients are SEPARATE from `LIVE_REDIS` (used for viewer presence/count caching)
- **Adapter:** `createAdapter(pubClient, subClient)` applied to Socket.IO server in `onModuleInit()`
- **Failure behavior:**
  - Production (`NODE_ENV=production`): logs error, adapter unavailable, multi-instance sync disabled
  - Development: logs warning, falls back to single-instance in-memory mode
  - Never silently claims multi-instance support without Redis adapter active
- **Shutdown:** `onModuleDestroy()` gracefully quits both Redis connections

---

## 7. Database Integrity

| Method | Transactional | Pessimistic Lock | Capacity Check |
|--------|--------------|------------------|----------------|
| `addParticipant` | Yes | Yes (session row) | Yes |
| `removeParticipant` | Yes | Yes (session row) | N/A |
| `updateMediaState` | Yes | Yes (session row) | N/A |
| `setCapacity` | Yes | Yes (session row) | Yes (1–16, not below active) |
| `issueMediaToken` | No | No | N/A |
| `cleanupParticipantsOnSessionEnd` | Yes | N/A | N/A |

- Concurrent joins serialized via `SELECT ... FOR UPDATE` on session row
- 17th participant rejected with `ConflictException` `capacity_exceeded`
- Audience/viewers (`LiveViewerSession`) separate from video participants (`LiveParticipant`)
- Capacity enforced at both application and database (CHECK constraint) levels

---

## 8. Session Termination Cleanup

- On `endSession`, `cancelSession`, `forceTerminateSession`: all active `LiveParticipant` records transitioned to `state: 'left'` with `left_at` timestamp
- Changes committed to PostgreSQL within the same service method
- Idempotent: repeated termination calls return early (session already terminal), no duplicate events
- `participant:leftV2` events emitted after successful commit in controller
- Existing MediaMTX publisher termination, viewer presence cleanup, and session lifecycle preserved

---

## 9. What Is NOT Included (Phase 2C+)

- Frontend participant listeners or state management
- Participant tile redesign or layout UI changes
- LiveKit or mediasoup integration
- Multi-party media forwarding (16-person video communication)
- Multi-instance deployment testing (single instance only in this environment)
- Socket.IO Redis adapter runtime verification with two backend instances
