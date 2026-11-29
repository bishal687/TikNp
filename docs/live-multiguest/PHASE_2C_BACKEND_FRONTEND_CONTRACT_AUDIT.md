# TIKNP LIVE Phase 2C — Backend-Frontend Contract Audit

**Date:** 2026-11-27
**Phase:** 2C — Real-Time Multi-Guest LIVE Participant Synchronization (Frontend)
**Mode:** STRICT AUDIT ONLY — no application code modified
**Source of truth:** Backend implementation (`backend/src/live/live.gateway.ts`, `backend/src/live/dto/participant.dto.ts`, `backend/src/live/controllers/live.controller.ts`)

---

## Executive Summary

The backend Phase 2B implementation defines a complete set of participant events (7 emission events + 3 client-to-server subscription events) delivered via Socket.IO namespace `/live` to participant rooms (`live:participants:{sessionId}`). The frontend currently handles **zero** of these participant events. All participant synchronization is REST-only (poll on mount). The viewer event contract (Phase 1) is fully implemented on the frontend and must be preserved.

---

## Authorization & Room Model

### Authorization

| Aspect | Backend Behavior |
|--------|-----------------|
| Socket auth | JWT from `handshake.auth.token` or `handshake.query.token`, verified via `jwtService.verifyAsync` with `auth.jwtAccessSecret`. Missing/invalid token → disconnect. (`live.gateway.ts:148-161`) |
| Participant room access | `participant:room.join` verifies session exists via `live.getSession()`. No participant-role check — any authenticated socket in a LIVE session can join the participant room. |
| Participant mutations (HTTP) | `JwtAuthGuard` required. Role-based: host/co-host/moderator can add/remove/update any participant. Self can update own media state. Host cannot be removed by others. |

### Room Model

| Room | Purpose | Events |
|------|---------|--------|
| `live:${sessionId}` | Viewer room (Phase 1) | `live.session.joined`, `live.viewer.count.updated`, `live.chat.message`, `live.session.updated`, `live.participant.*` (Phase 1 viewer events) |
| `live:participants:{sessionId}` | Participant room (Phase 2B) | `participant:joined`, `participant:left`, `participant:updated`, `participant:media-state`, `participant:role-changed`, `participant:capacity-reached`, `participant:snapshot` |

**Note:** Phase 1 viewer participant events (`live.participant.joined`, `live.participant.left`, `live.participant.updated`) and Phase 2B participant room events (`participant:joined`, `participant:left`, etc.) are **separate event names on separate rooms**. Both must coexist.

---

## Event Contract Details

### 1. `participant:joined` (Participant Room — Emission)

| Field | Detail |
|-------|--------|
| **Event name** | `participant:joined` |
| **Room** | `live:participants:{sessionId}` (Socket.IO room) |
| **Emitted by** | `LiveGateway.emitParticipantJoinedV2()` → called from `LiveController.addParticipant()` when `data.newlyCreated === true` |
| **Payload type** | `ParticipantResponse` (see type definition below) |
| **Required fields** | `id`, `publicId`, `userId`, `role`, `mediaState`, `state`, `joinedAt`, `leftAt`, `isHost` |
| **Optional fields** | `newlyCreated` (always `true` when this event fires), `previousMediaState`, `previousRole` |
| **When fired** | Only when a new participant is created (not on duplicate join — `newlyCreated` gates emission) |
| **Frontend consumer** | `ParticipantList` / participant state context — add participant to list |
| **Frontend currently handles** | NO — not implemented |
| **Contract match** | N/A (frontend missing entirely) |

### 2. `participant:left` (Participant Room — Emission)

| Field | Detail |
|-------|--------|
| **Event name** | `participant:left` |
| **Room** | `live:participants:{sessionId}` |
| **Emitted by** | `LiveGateway.emitParticipantLeftV2()` → called from termination methods (`stopOrEnd`, `forceTerminateSession`, `cancelSession`) and `LiveController.removeParticipant()` |
| **Payload** | `{ participantId: string, userId: string }` — **NOT** a full `ParticipantResponse`. Only IDs. |
| **Required fields** | `participantId`, `userId` |
| **When fired** | Participant removed or session terminated |
| **Frontend consumer** | Participant state context — remove participant from list by `publicId` |
| **Frontend currently handles** | NO — not implemented |
| **Contract mismatch** | Frontend `LiveParticipant` type has no matching event shape; would need to handle `{participantId, userId}` |

### 3. `participant:updated` (Participant Room — Emission)

| Field | Detail |
|-------|--------|
| **Event name** | `participant:updated` |
| **Room** | `live:participants:{sessionId}` |
| **Emitted by** | `LiveGateway.emitParticipantUpdatedV2()` → called from `LiveController.updateParticipant()` |
| **Payload** | `{ participantId: string, patch: Partial<ParticipantResponse> }` |
| **Required fields** | `participantId`, `patch` |
| **When fired** | Participant media state or role updated via HTTP PATCH |
| **Frontend consumer** | Participant state context — merge patch into existing participant |
| **Frontend currently handles** | NO — not implemented |

### 4. `participant:media-state` (Participant Room — Emission)

| Field | Detail |
|-------|--------|
| **Event name** | `participant:media-state` |
| **Room** | `live:participants:{sessionId}` |
| **Emitted by** | `LiveGateway.emitParticipantMediaState()` → called from `LiveController.updateParticipant()` only when media state actually changed (`previousMediaState !== null`) |
| **Payload** | `{ participantId: string, userId: string, mediaState: { video?: boolean; audio?: boolean } }` |
| **Required fields** | `participantId`, `userId`, `mediaState` |
| **When fired** | Camera or microphone toggled |
| **Frontend consumer** | ParticipantTile — update video/audio off indicators |
| **Frontend currently handles** | NO — not implemented |
| **Contract match** | Frontend `LiveParticipant.mediaState` is `{ video: boolean; audio: boolean } \| null` — compatible |

### 5. `participant:role-changed` (Participant Room — Emission)

| Field | Detail |
|-------|--------|
| **Event name** | `participant:role-changed` |
| **Room** | `live:participants:{sessionId}` |
| **Emitted by** | `LiveGateway.emitParticipantRoleChanged()` → called from `LiveController.updateParticipant()` only when role actually changed (`previousRole !== null`) |
| **Payload** | `{ participantId: string, userId: string, previousRole: string, newRole: string }` |
| **Required fields** | `participantId`, `userId`, `previousRole`, `newRole` |
| **When fired** | Participant role changed (guest ↔ host ↔ co-host ↔ moderator) |
| **Frontend consumer** | ParticipantTile — update role badge; ParticipantList — update host/guest permissions |
| **Frontend currently handles** | NO — not implemented |

### 6. `participant:capacity-reached` (Participant Room — Emission)

| Field | Detail |
|-------|--------|
| **Event name** | `participant:capacity-reached` |
| **Room** | `live:participants:{sessionId}` |
| **Emitted by** | `LiveGateway.emitCapacityReachedV2()` → called from `LiveController.updateCapacity()` only on transition from not-full to full (`activeCount >= maxVideoParticipants && activeCount < previousMaxVideoParticipants`) |
| **Payload** | `{ count: number, capacity: number }` |
| **Required fields** | `count`, `capacity` |
| **When fired** | Capacity lowered below active count, making room full |
| **Frontend consumer** | ParticipantList — show "at capacity" alert, disable invite |
| **Frontend currently handles** | NO — not implemented |

### 7. `participant:snapshot` (Participant Room — Emission)

| Field | Detail |
|-------|--------|
| **Event name** | `participant:snapshot` |
| **Room** | Sent directly to client (not broadcast to room) |
| **Emitted by** | `LiveGateway.emitParticipantSnapshot()` → called from `handleParticipantRoomJoin` and `handleParticipantSnapshotRequest` |
| **Payload type** | `ParticipantSnapshotResponse` |
| **Required fields** | `sessionId`, `participants`, `activeParticipantCount`, `maxVideoParticipants`, `serverTime` |
| **Participants array items** | `{ publicId, userId, role, mediaState, state, joinedAt, isHost }` (subset of `ParticipantResponse` — no `id`, `leftAt`, `newlyCreated`, `previousMediaState`, `previousRole`) |
| **When fired** | On joining participant room, or on explicit `participant:snapshot.request` |
| **Frontend consumer** | Participant state context — initial load and reconnect reconciliation |
| **Frontend currently handles** | NO — not implemented |
| **Contract mismatch** | Snapshot participants lack `id`, `leftAt`, `newlyCreated` fields present in full `ParticipantResponse`. Frontend merge logic must handle partial objects. |

---

### 8. `participant:room.join` (Client → Server — Subscription)

| Field | Detail |
|-------|--------|
| **Event name** | `participant:room.join` |
| **Direction** | Client → Server (`@SubscribeMessage`) |
| **Handler** | `LiveGateway.handleParticipantRoomJoin()` (`live.gateway.ts:234-261`) |
| **Payload** | `{ sessionId: string }` |
| **Server behavior** | Verifies session exists, joins socket to `live:participants:{sessionId}`, emits `participant:snapshot` back to client |
| **Frontend consumer** | `useLiveSocket` — emit after socket connect |
| **Frontend currently handles** | NO — not implemented |

### 9. `participant:room.leave` (Client → Server — Subscription)

| Field | Detail |
|-------|--------|
| **Event name** | `participant:room.leave` |
| **Direction** | Client → Server (`@SubscribeMessage`) |
| **Handler** | `LiveGateway.handleParticipantRoomLeave()` (`live.gateway.ts:263-274`) |
| **Payload** | `{ sessionId: string }` |
| **Server behavior** | Leaves socket from `live:participants:{sessionId}` |
| **Frontend consumer** | `useLiveSocket` — emit on unmount/session change |
| **Frontend currently handles** | NO — not implemented |

### 10. `participant:snapshot.request` (Client → Server — Subscription)

| Field | Detail |
|-------|--------|
| **Event name** | `participant:snapshot.request` |
| **Direction** | Client → Server (`@SubscribeMessage`) |
| **Handler** | `LiveGateway.handleParticipantSnapshotRequest()` (`live.gateway.ts:276-293`) |
| **Payload** | `{ sessionId: string }` |
| **Server behavior** | Verifies session, emits `participant:snapshot` to requesting client |
| **Frontend consumer** | `useLiveSocket` — emit on reconnect for reconciliation |
| **Frontend currently handles** | NO — not implemented |

---

## Viewer Events (Phase 1 — Must Be Preserved)

| Event name | Room | Frontend handles? | File |
|------------|------|-------------------|------|
| `live.session.joined` | `live:{sessionId}` | YES | `useLiveSocket.ts:72` |
| `live.viewer.count.updated` | `live:{sessionId}` | YES | `useLiveSocket.ts:73` |
| `live.viewer.joined` | `live:{sessionId}` | YES (legacy) | `useLiveSocket.ts:74` |
| `live.viewer.left` | `live:{sessionId}` | YES (legacy) | `useLiveSocket.ts:75` |
| `live.chat.message` | `live:{sessionId}` | YES | `useLiveSocket.ts:76` |
| `live.session.updated` | `live:{sessionId}` | YES | `useLiveSocket.ts:77` |
| `live.error` | direct | YES | `useLiveSocket.ts:78` |
| `live.participant.joined` | `live:{sessionId}` | NO | Backend emits; frontend doesn't listen |
| `live.participant.left` | `live:{sessionId}` | NO | Backend emits; frontend doesn't listen |
| `live.participant.updated` | `live:{sessionId}` | NO | Backend emits; frontend doesn't listen |
| `live.capacity.reached` | `live:{sessionId}` | NO | Backend emits; frontend doesn't listen |

**Critical:** Phase 1 viewer events must continue to work. Phase 2B participant room events are additive and separate. Do not remove or rename Phase 1 event listeners.

---

## TypeScript Type Compatibility

### Backend `ParticipantResponse` (`participant.dto.ts:30-43`)

```typescript
id: string
publicId: string
userId: string
role: string  // 'host' | 'guest' | 'co-host' | 'moderator'
mediaState: { video: boolean; audio: boolean } | null
state: string  // 'active' | 'left' | 'kicked' | 'banned' | 'expired'
joinedAt: string
leftAt: string | null
isHost: boolean
newlyCreated?: boolean
previousMediaState?: { video: boolean; audio: boolean } | null
previousRole?: string
```

### Frontend `LiveParticipant` (`live.types.ts:129-139`)

```typescript
id: string
publicId: string
userId: string
role: LiveParticipantRole  // 'host' | 'guest' | 'co-host' | 'moderator'
mediaState: { video: boolean; audio: boolean } | null
state: string
joinedAt?: string | null
leftAt?: string | null
isHost: boolean
```

**Missing frontend fields:** `newlyCreated`, `previousMediaState`, `previousRole`
**Frontend optional where backend required:** `joinedAt`, `leftAt` (frontend marks optional, backend requires)

### Backend `ParticipantSnapshotResponse` (`participant.dto.ts:51-65`)

```typescript
sessionId: string
participants: [{ publicId, userId, role, mediaState, state, joinedAt, isHost }]
activeParticipantCount: number
maxVideoParticipants: number
serverTime: string
```

### Frontend — No Snapshot Type

**Missing:** `LiveParticipantSnapshot` interface entirely.

---

## Frontend Event Interface Gap

### Current `LiveWsEvents` (`useLiveSocket.ts:4-10`)

```typescript
export interface LiveWsEvents {
  onViewerCount?: (payload: { sessionId: string; count: number; updatedAt?: string }) => void
  onChatMessage?: (payload: any) => void
  onSessionState?: (payload: any) => void
  onJoined?: (payload: any) => void
  onError?: (payload: { message?: string }) => void
}
```

**Missing entirely:** `onParticipantJoined`, `onParticipantLeft`, `onParticipantUpdated`, `onParticipantMediaState`, `onParticipantRoleChanged`, `onParticipantCapacityReached`, `onParticipantSnapshot`

---

## Contract Mismatch Summary

| ID | Severity | Mismatch |
|----|----------|----------|
| C01 | CRITICAL | Frontend handles 0 of 7 participant emission events |
| C02 | CRITICAL | Frontend never emits `participant:room.join` — never joins participant room |
| C03 | CRITICAL | Frontend never emits `participant:room.leave` — no clean room exit |
| C04 | CRITICAL | Frontend never emits `participant:snapshot.request` — no reconnect reconciliation |
| C05 | HIGH | `participant:left` payload is `{participantId, userId}` not full ParticipantResponse — frontend must handle ID-only removal |
| C06 | HIGH | Snapshot participants are partial objects (no `id`, `leftAt`, `newlyCreated`) — frontend merge logic must handle partials |
| C07 | MEDIUM | Frontend `LiveParticipant` missing `newlyCreated`, `previousMediaState`, `previousRole` fields |
| C08 | MEDIUM | Frontend has no `LiveParticipantSnapshot` type |
| C09 | LOW | Phase 1 viewer participant events (`live.participant.*`) emitted by backend but not consumed by frontend — not blocking, preserve for future |
| C10 | LOW | Backend `participant:media-state` and `participant:role-changed` are conditional (only on change) — frontend must not expect them on every update |

---

## Authorization Assumptions (Frontend Must Respect)

| Assumption | Detail |
|------------|--------|
| JWT on socket connect | Frontend sends `tiknp_access_token` from `localStorage`. Socket disconnects on 401/403. |
| Participant room join | No role check — any authenticated socket can join. Frontend must not assume room membership implies permission to mutate. |
| Participant mutations via HTTP | Role-based enforcement on backend. Frontend should UI-gate invite/remove buttons but must handle 403 errors. |
| Host self-removal | Host cannot be removed by others; self-leave allowed. Frontend should not show remove button on host. |

---

## Preservation Requirements

| Contract | Status | Action |
|----------|--------|--------|
| `live.session.joined` | Implemented | Preserve listener |
| `live.viewer.count.updated` | Implemented | Preserve listener |
| `live.chat.message` | Implemented | Preserve listener |
| `live.session.updated` | Implemented | Preserve listener |
| `live.session.join` (subscribe) | Implemented | Preserve emission |
| `live.session.leave` (subscribe) | Implemented | Preserve emission |
| Chat socket (`/chat` namespace) | Separate | Preserve, do not merge |
