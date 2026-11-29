# TIKNP LIVE Phase 2A — Realtime Audit Report

**Date:** 2026-11-27
**Scope:** Phase 2A audit and design only — NO CODE CHANGES
**Status:** AUDIT COMPLETE — awaiting approval before Phase 2B implementation

## Executive Summary

The existing LIVE infrastructure has a Socket.IO gateway on the `/live` namespace with JWT auth, participant CRUD via REST, and gateway emit helpers for participant events. However, there is **no real-time participant event synchronization**: the frontend polls participant data via REST instead of listening to Socket.IO events, the gateway emit helpers are underutilized (updated/capacity events are never sent), there is no Socket.IO Redis adapter (single-instance in-memory only), no participant snapshot mechanism, no duplicate join/leave protection at the socket level, and no separation of audience/viewer presence from video participant presence.

All Phase 2 work must preserve existing LIVE and MediaMTX functionality, not introduce LiveKit/mediasoup, and not implement 16-person media forwarding.

---

## 1. Current Architecture Inventory

### 1.1 Backend

| Component | File | Role |
|-----------|------|------|
| LiveGateway | `backend/src/live/live.gateway.ts` | Socket.IO gateway on `/live` namespace; JWT auth; viewer join/leave/heartbeat/chat; participant emit helpers |
| LiveParticipantService | `backend/src/live/services/live-participant.service.ts` | Server-side participant CRUD with transactional capacity enforcement |
| LiveSessionsService | `backend/src/live/services/live-sessions.service.ts` | Session lifecycle (prepare/start/end), viewer join/heartbeat/leave |
| LiveController | `backend/src/live/controllers/live.controller.ts` | REST endpoints including participant mutations; calls gateway emit helpers |
| LiveModule | `backend/src/live/live.module.ts` | Registers entities, services, controllers, gateway |
| LiveRedisModule | `backend/src/live/live-redis.module.ts` | Provides `LIVE_REDIS` ioredis client (lazyConnect, maxRetriesPerRequest: 2) |
| DTOs | `backend/src/live/dto/participant.dto.ts` | AddParticipantDto, UpdateParticipantDto, UpdateCapacityDto, response types |
| Enums | `backend/src/live/enums/live.enums.ts` | LiveParticipantRole, LiveParticipantState |

### 1.2 Frontend

| Component | File | Role |
|-----------|------|------|
| useLiveSocket | `apps/user/src/features/live/hooks/useLiveSocket.ts` | Single Socket.IO connection per session; JWT auth; viewer events only; no participant listeners |
| ParticipantList | `apps/user/src/features/live/components/ParticipantList.tsx` | REST polling via `liveApi.listParticipants`; no socket listeners |
| ParticipantTile | `apps/user/src/features/live/components/ParticipantTile.tsx` | Presentational tile; media toggle; remove (host only) |
| LayoutSelector | `apps/user/src/features/live/components/LayoutSelector.tsx` | Layout dropdown (2, 4, 6, 9, 16); calls `liveApi.updateCapacity` indirectly via onChange (currently no-op) |
| LiveRoomPage | `apps/user/src/features/live/pages/LiveRoomPage.tsx` | Renders ParticipantList; uses `useLiveSocket` for viewer count/chat/session state only; participant props are no-ops |
| liveApi | `apps/user/src/features/live/api/liveApi.ts` | REST client for participant CRUD |
| live.types.ts | `apps/user/src/features/live/types/live.types.ts` | Frontend type definitions |

### 1.3 Infrastructure

| Item | Status |
|------|--------|
| Socket.IO Redis adapter | **Not configured** (`createAdapter`/`RedisAdapter` not used anywhere) |
| Redis client | `LIVE_REDIS` ioredis instance for presence/count only (not Socket.IO adapter) |
| Gateway namespaces | Single `/live` namespace (in-memory rooms) |
| Backend instances | Single instance currently; no multi-instance deployment configured |
| Docker containers | `tiknp-backend`, `tiknp-postgres`, `tiknp-mediamtx`, `tiknp-redis` — all healthy |

---

## 2. Gap Analysis

### 2.1 Socket.IO Connection Reuse

**Finding:** The frontend creates one Socket.IO connection per `useLiveSocket` hook invocation, keyed by `sessionId`. When `LiveRoomPage` mounts, it creates one connection for the session room. There is no shared connection pool across multiple sessions (not needed — one room per page). The socket is cleaned up on unmount.

**Verdict:** One shared connection per session is acceptable. No duplicate gateway needed.

### 2.2 Room Join/Leave Correctness

**Finding:** The gateway's `handleJoin` calls `client.join('live:${sessionId}')` and sets `client.liveSessionId`. On disconnect, `handleDisconnect` calls `this.live.leave()` and emits `live.viewer.left`. The frontend cleanup emits `live.session.leave`.

**Gap:** Participant join/leave (video participants, distinct from viewers) is NOT handled by the gateway at all. The REST controller calls `gateway.emitParticipantJoined`/`emitParticipantLeft` after DB mutation, but there is no socket-level "participant join room" concept separate from viewer join. A participant who joins via REST is not subscribed to participant-specific events unless they are already in the viewer room.

**Risk:** If a participant joins via REST but never opens a socket viewer connection, they won't receive participant events. Conversely, socket disconnect doesn't mark the video participant as `left` in the DB — only viewer presence is cleaned up.

### 2.3 Server-Side Authorization of Participant Events

**Finding:** The REST endpoints are guarded by `JwtAuthGuard` and the service checks `actorRole` (host/co-host/moderator can manage; guests can only self-update media). The Socket.IO gateway has NO participant mutation handlers — all participant changes go through REST.

**Gap:** If Phase 2 adds Socket.IO client-to-server participant mutation events (e.g., `participant:update-media`), there is no existing authorization middleware on those events. Authorization would need to be implemented per-event using `client.userId` (set during `handleConnection`).

### 2.4 Reconnect State Restoration

**Finding:** The frontend socket auto-reconnects (`reconnection: true, reconnectionAttempts: 5`). On reconnect, `handleConnection` re-authenticates and `connect` handler emits `live.session.join`. The backend `handleJoin` re-joins the room and re-registers viewer presence.

**Gap:** Participant state is NOT restored on reconnect. There is no `participant:snapshot` event. A reconnecting client must poll `/live/sessions/:id/participants` via REST to rebuild participant state. Missed events during disconnect are lost.

**Risk:** Frontend state can become stale after missed events (e.g., a participant left while the client was disconnected).

### 2.5 Duplicate Join/Leave Protection

**Finding:** The service layer has duplicate-join prevention: `addParticipant` checks if the user already has an active participant record and returns it idempotently. `removeParticipant` checks `state !== 'active'` and throws.

**Gap:** At the Socket.IO level, there is no deduplication. If a client sends `participant:join` twice (e.g., double-click, reconnect retry), the gateway would process both. The service layer's idempotency protects the DB, but the gateway would emit duplicate `participant:joined` events to the room.

### 2.6 Redis Adapter Support

**Finding:** **No Socket.IO Redis adapter is configured.** `createAdapter` is not called anywhere. `RedisAdapter`/`@socket.io/redis-adapter` is not installed. The `LIVE_REDIS` ioredis client exists but is used only for presence/count, not for Socket.IO broadcast synchronization.

**Impact:** Multiple backend instances cannot synchronize Socket.IO events. A participant event emitted on instance A will not reach clients connected to instance B.

**Constraint:** Phase 2 must either add the Redis Socket.IO adapter (if `socket.io-redis` or `@socket.io/redis-adapter` is available) or document that participant events are single-instance only.

### 2.7 Out-of-Order Events

**Finding:** Socket.IO guarantees in-order delivery per connection for emitted events, but across multiple connections (e.g., host on instance A, guest on instance B), events from different backend instances cannot be ordered without a shared adapter.

**Gap:** Without Redis adapter, there is no cross-instance ordering. With REST-driven mutations, the DB is authoritative but clients may receive events out of order if they poll at different times.

### 2.8 Stale Frontend State

**Finding:** `ParticipantList` polls via REST on mount only (`useEffect(() => { void refresh() }, [refresh])`). It does not listen to any Socket.IO participant events. The `useLiveSocket` hook has no participant event listeners wired.

**Gap:** Participant additions, removals, media changes, and role changes are not reflected in real time. The UI only updates on page refresh or manual "Refresh status".

### 2.9 Multi-Instance Synchronization

**Finding:** No Redis Socket.IO adapter, no multi-instance deployment configured. Each backend instance has in-memory Socket.IO rooms.

**Impact:** Participant events (joined/left/updated) are local to the instance that processed the REST mutation. Clients on other instances never see them.

### 2.10 Audience vs. Video Participant Separation

**Finding:** The gateway tracks `viewerSessionId` and uses `LiveViewerSession` entity for audience/viewer presence. `LiveParticipant` entity tracks video participants. These are separate DB tables.

**Gap:** The Socket.IO room `live:{sessionId}` mixes viewers and participants in the same room. There is no separate room or event stream for video participant changes vs. audience count changes. The `live.viewer.count.updated` event conflates the two concepts.

---

## 3. Gateway Emit Helper Utilization

The gateway defines these participant emit helpers (lines 131-145):

| Method | Event | Called From |
|--------|-------|-------------|
| `emitParticipantJoined` | `live.participant.joined` | `LiveController.addParticipant` (line 218) |
| `emitParticipantLeft` | `live.participant.left` | `LiveController.removeParticipant` (line 249) |
| `emitParticipantUpdated` | `live.participant.updated` | **Never called** |
| `emitCapacityReached` | `live.capacity.reached` | **Never called** |

**Gap:** `updateParticipant` (PATCH participants/:id) and `updateCapacity` (POST capacity) do not emit Socket.IO events. Frontend has no listeners for participant events anyway.

---

## 4. Proposed Event Contract

### 4.1 Naming Convention

Adapt existing gateway conventions (`live.<domain>.<action>`) to participant events. Use the `participant:` prefix to distinguish from `live.*` session/viewer events.

### 4.2 Server-to-Client Events

| Event | Payload | Trigger | Authorization |
|-------|---------|---------|---------------|
| `participant:joined` | `{ sessionId, participantId, userId, role, mediaState, state, joinedAt, isHost }` | Participant added to session | All room members |
| `participant:left` | `{ sessionId, participantId, userId, leftAt }` | Participant removed or state set to left | All room members |
| `participant:updated` | `{ sessionId, participantId, userId, role?, mediaState? }` | Participant media/role changed | All room members |
| `participant:media-state` | `{ sessionId, participantId, userId, mediaState }` | Participant toggled video/audio | All room members (subset of updated) |
| `participant:role-changed` | `{ sessionId, participantId, userId, previousRole, newRole }` | Role changed by host/co-host | All room members |
| `participant:capacity-reached` | `{ sessionId, count, capacity }` | Active count hits capacity | All room members |
| `participant:snapshot` | `{ sessionId, participants: [...], count, capacity, serverTime }` | On join/reconnect request | All room members |

### 4.3 Client-to-Server Events

| Event | Payload | Handler | Authorization |
|-------|---------|---------|---------------|
| `participant:room.join` | `{ sessionId }` | Join socket room, subscribe to participant events | Authenticated user |
| `participant:room.leave` | `{ sessionId }` | Leave socket room | Authenticated user |
| `participant:snapshot.request` | `{ sessionId }` | Request full participant snapshot | Authenticated user |
| `participant:media.update` | `{ sessionId, participantId, mediaState }` | Update own media state | Self or host/co-host/moderator |

### 4.4 Event Ordering

All participant mutations flow through the REST API (server-authoritative). The gateway emits events after DB commit. Socket.IO guarantees per-connection ordering. For cross-instance ordering, Redis adapter is required.

---

## 5. Authorization Rules

| Action | Allowed Roles | Enforcement Point |
|--------|--------------|-------------------|
| Join participant room (subscribe) | Any authenticated user | Gateway `handleConnection` + event handler |
| Add participant | host, co-host, moderator | `LiveParticipantService.addParticipant` |
| Remove participant | host, co-host, moderator | `LiveParticipantService.removeParticipant` |
| Update own media state | Self | `LiveParticipantService.updateMediaState` |
| Update any media state | host, co-host, moderator | `LiveParticipantService.updateMediaState` |
| Change role | host only | `LiveParticipantService.updateMediaState` |
| Issue media token | host, co-host, moderator | `LiveParticipantService.issueMediaToken` |
| Set capacity | host, co-host, moderator | `LiveParticipantService.setCapacity` |
| Request snapshot | Any authenticated user | Gateway handler |

**Rule:** Never trust client-supplied participant counts or roles. All mutations validated server-side against `LiveSession.creator_id` and `LiveParticipant` records.

---

## 6. Redis Architecture

### 6.1 Current State

- `LIVE_REDIS` ioredis client exists (`live-redis.module.ts`)
- Used for: viewer presence TTL, viewer count caching
- NOT used as Socket.IO adapter
- `lazyConnect: true`, `maxRetriesPerRequest: 2`

### 6.2 Proposed: Socket.IO Redis Adapter

To support multiple backend instances, add `@socket.io/redis-adapter` (or `socket.io-redis` depending on Socket.IO version):

```typescript
// In LiveGateway or main.ts
import { createAdapter } from '@socket.io/redis-adapter'
import { Redis } from 'ioredis'
const pubClient = new Redis({...})
const subClient = pubClient.duplicate()
server.adapter(createAdapter(pubClient, subClient))
```

**Constraint:** Verify `@socket.io/redis-adapter` compatibility with Socket.IO v4.x (used by `@nestjs/platform-socket.io: ^4.8.4`).

### 6.3 Redis NOT Authoritative

Per constraints: "Do not make Redis the authoritative source of persistent participant records." PostgreSQL (`live_participants` table) remains the source of truth. Redis is used only for:
- Socket.IO broadcast synchronization (adapter)
- Optional: participant presence cache (short TTL, derived from DB)

---

## 7. Failure Scenarios

| Scenario | Impact | Mitigation |
|----------|--------|------------|
| Client disconnects during participant join | DB has active participant; socket room left | On reconnect, client requests `participant:snapshot`; stale participant cleaned by heartbeat/expiry |
| Duplicate `participant:join` from client | Service layer idempotency returns existing; gateway may emit duplicate | Gateway dedup by tracking last emitted participantId per socket |
| Backend instance A processes mutation, instance B clients don't receive | No Redis adapter → events siloed | Add Redis Socket.IO adapter; or document single-instance limitation |
| Redis unavailable | Socket.IO adapter fails → events not broadcast cross-instance | Fall back to in-memory (single-instance); log warning; REST still works |
| 17th participant attempts join | Service throws `ConflictException` (409 `capacity_exceeded`) | Gateway emits `live.error` to client |
| Client sends `participant:media.update` for another user | Service rejects with 403 | Gateway emits `live.error` |
| Room terminated | Participants remain `active` in DB | On session END/CANCELLED, gateway should emit `participant:left` for all active participants OR set all to `left` via service |
| Missed events during disconnect | Frontend state stale | `participant:snapshot` on reconnect restores authoritative state |

---

## 8. Implementation Plan (Phase 2B-2D, subject to approval)

### Phase 2B — Backend Event Implementation

1. **Add Socket.IO Redis adapter** (if `@socket.io/redis-adapter` compatible with Socket.IO v4.x) — or document single-instance
2. **Add participant socket event handlers** to `LiveGateway`:
   - `participant:room.join` — join `live:{sessionId}` room, subscribe
   - `participant:room.leave` — leave room
   - `participant:snapshot.request` — fetch participants via `LiveParticipantService.getParticipants`, emit `participant:snapshot`
   - `participant:media.update` — delegate to `LiveParticipantService.updateMediaState` with authorization
3. **Wire gateway emitters in `LiveController`**:
   - Call `emitParticipantUpdated` in `updateParticipant`
   - Call `emitCapacityReached` in `updateCapacity`
4. **Add `participant:snapshot` emission** on room termination (session end/cancel)
5. **Add duplicate protection** at gateway level (track in-flight participant operations per socket)

### Phase 2C — Frontend Synchronization

1. **Extend `useLiveSocket`** with participant event listeners (`onParticipantJoined`, `onParticipantLeft`, `onParticipantUpdated`, `onParticipantMediaState`, `onParticipantRoleChanged`, `onParticipantCapacityReached`, `onParticipantSnapshot`)
2. **Add `participantState` management** in `LiveRoomPage` / `ParticipantList` — replace or supplement REST polling with socket-driven updates
3. **Add snapshot reconciliation** on connect/reconnect
4. **Prevent duplicate tiles** by keying on `publicId`
5. **Support layouts 2, 4, 6, 9, 16** via `LayoutSelector` (already defined in types)
6. **Preserve premium TikNP visual design** (existing CSS variables, components)

### Phase 2D — Verification

| # | Test | Method |
|---|------|--------|
| 1 | Host joins a room | Socket + REST |
| 2 | Guest joins | Socket + REST |
| 3 | Guest leaves | Socket + REST |
| 4 | Guest disconnects unexpectedly | Close socket; verify cleanup |
| 5 | Guest reconnects | Reconnect + snapshot request |
| 6 | Duplicate join event | Send twice; verify idempotency |
| 7 | Duplicate leave event | Send twice; verify idempotency |
| 8 | Unauthorized participant mutation | Guest attempts host action; expect 403 |
| 9 | 17th video participant rejected | Expect 409 `capacity_exceeded` |
| 10 | Audience joins without consuming capacity | Viewer join vs participant join |
| 11 | Participant snapshot restores state | Disconnect, reconnect, verify state |
| 12 | Two backend instances sync via Redis | Only if multi-instance configured |
| 13 | Existing one-host LIVE broadcast still works | Regression test |
| 14 | Room termination clears participant presence | End session; verify all participants `left` |

---

## 9. Files to Modify (Phase 2B)

| File | Changes |
|------|---------|
| `backend/src/live/live.gateway.ts` | Add participant socket handlers, snapshot, duplicate protection |
| `backend/src/live/controllers/live.controller.ts` | Wire `emitParticipantUpdated`, `emitCapacityReached` |
| `backend/src/live/services/live-participant.service.ts` | Possibly add `getSnapshot` method (or reuse `getParticipants`) |
| `backend/src/live/live.module.ts` | Add `@socket.io/redis-adapter` import if used |
| `backend/src/main.ts` | Configure Redis adapter (if applicable) |
| `apps/user/src/features/live/hooks/useLiveSocket.ts` | Add participant event listeners |
| `apps/user/src/features/live/components/ParticipantList.tsx` | Use socket events instead of/in addition to REST polling |
| `apps/user/src/features/live/pages/LiveRoomPage.tsx` | Wire participant state from socket |
| `apps/user/src/features/live/types/live.types.ts` | Add socket event types if needed |

---

## 10. Open Questions for Approval

1. **Redis Socket.IO adapter:** Should we add `@socket.io/redis-adapter` for multi-instance support, or accept single-instance in-memory for Phase 2?
2. **Participant socket room:** Should video participants join a separate socket room (e.g., `live:participants:{sessionId}`) from viewers (`live:{sessionId}`), or share the same room?
3. **Snapshot on every reconnect:** Should the frontend always request `participant:snapshot` on socket reconnect, or only when state might be stale?
4. **Capacity event:** Should `participant:capacity-reached` be emitted whenever count hits capacity, or only on transition (not-full → full)?

---

## 11. Definition of Done for Phase 2A

- [x] Audited `live.gateway.ts`, `live-participant.service.ts`, `live.module.ts`, `live.controller.ts`, DTOs, enums
- [x] Audited frontend `useLiveSocket.ts`, `ParticipantList.tsx`, `ParticipantTile.tsx`, `LayoutSelector.tsx`, `LiveRoomPage.tsx`, `liveApi.ts`, `live.types.ts`
- [x] Confirmed no Socket.IO Redis adapter configured
- [x] Confirmed gateway participant emit helpers exist but are underutilized
- [x] Confirmed frontend has no participant socket listeners
- [x] Confirmed audience/viewer and video participant are separate DB entities but share socket room
- [x] Proposed event contract, authorization rules, Redis architecture, failure scenarios
- [x] Identified implementation plan and open questions

**STOP.** Phase 2A is complete. Present this report for approval before proceeding to Phase 2B (no code changes made yet).
