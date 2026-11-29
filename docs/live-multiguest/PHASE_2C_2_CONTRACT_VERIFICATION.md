# TIKNP LIVE Phase 2C.2 — Contract Verification

**Date:** 2026-11-27
**Stage:** 2C.2 — Socket Participant-Room Integration (Frontend)
**Mode:** AUDIT-ONLY — no application code modified

---

## Contract Verification Summary

| Event | Backend Payload Verified | Frontend Interface Matches | Identifier Safe to Map? | Verdict |
|-------|-------------------------|---------------------------|------------------------|---------|
| `participant:joined` (V2) | YES | NO — field name mismatch | YES (participantId → publicId) | PARTIAL |
| `participant:left` (V2) | YES | YES | YES | PASS |
| `participant:updated` (V2) | YES | YES | YES | PASS |
| `participant:media-state` | YES | YES | YES | PASS |
| `participant:role-changed` | YES | YES | YES | PASS |
| `participant:capacity-reached` | YES | YES | N/A | PASS |
| `participant:snapshot` | YES | YES | YES | PASS |

---

## Detailed Contract Verification

### 1. `participant:joined` (V2) — PARTIAL (Contract Mismatch)

**Backend emitter:**
- File: `backend/src/live/live.gateway.ts:324-326`
- Method: `emitParticipantJoinedV2(sessionId, participant)`
- Emits: `this.server?.to(\`live:participants:${sessionId}\`).emit('participant:joined', { sessionId, ...participant })`

**Backend caller:**
- File: `backend/src/live/controllers/live.controller.ts:230-233`
- Call: `this.gateway.emitParticipantJoinedV2(id, { participantId: data.publicId, userId: data.userId, role: data.role, isHost: data.isHost })`
- Only emitted when `data.newlyCreated === true` (line 230)

**Actual V2 payload:**
```json
{
  "sessionId": "sess-1",
  "participantId": "pub-1",
  "userId": "user-1",
  "role": "guest",
  "isHost": false
}
```

**Frontend interface:**
- File: `apps/user/src/features/live/hooks/useLiveSocket.ts:3-17`
- Interface: `LiveParticipantJoinedPayload`
- Expects: `sessionId, id, publicId, userId, role, mediaState, state, joinedAt, leftAt, isHost, newlyCreated?, previousMediaState?, previousRole?`

**Mismatch details:**

| Field | Backend Sends | Frontend Expects | Match? |
|-------|--------------|-----------------|--------|
| `sessionId` | Yes | Yes | PASS |
| `participantId` | Yes (value = publicId) | No (expects `publicId`) | FAIL — field name mismatch |
| `publicId` | No | Yes | FAIL — field not sent |
| `id` | No | Yes | FAIL — field not sent |
| `userId` | Yes | Yes | PASS |
| `role` | Yes | Yes | PASS |
| `isHost` | Yes | Yes | PASS |
| `mediaState` | No | Yes | FAIL — field not sent |
| `state` | No | Yes | FAIL — field not sent |
| `joinedAt` | No | Yes | FAIL — field not sent |
| `leftAt` | No | Yes | FAIL — field not sent |
| `newlyCreated` | No | Yes (optional) | FAIL — field not sent |
| `previousMediaState` | No | Yes (optional) | FAIL — field not sent |
| `previousRole` | No | Yes (optional) | FAIL — field not sent |

**Identifier safety:** The `participantId` VALUE equals `publicId` (from `ParticipantResponse.publicId` at `live-participant.service.ts:298`). Safe 1:1 mapping possible at caller layer.

**Frontend hook behavior:** `useLiveSocket.ts:161` passes raw payload `p` to `events.onParticipantJoined?.(p)` without accessing any fields. No unsafe casting in hook.

**Verdict:** PARTIAL — Hook implementation is correct. Contract mismatch exists between backend payload and frontend interface. Must be resolved at caller integration layer (Stage 2C.5+) before `upsertParticipant` can be called with correct `publicId`.

---

### 2. `participant:left` (V2) — PASS

**Backend emitter:**
- File: `backend/src/live/live.gateway.ts:328-330`
- Method: `emitParticipantLeftV2(sessionId, participantId, userId)`
- Emits: `{ sessionId, participantId, userId }`

**Backend caller:**
- File: `backend/src/live/controllers/live.controller.ts:273` (removeParticipant)
- File: `live.controller.ts:88,100,112,124` (termination methods)
- All callers pass `p.publicId` or `participantId` URL param as `participantId` argument
- Service `removeParticipant` (live-participant.service.ts:119): `where: { public_id: participantId, ... }` confirms URL param = `public_id`

**Actual V2 payload:**
```json
{
  "sessionId": "sess-1",
  "participantId": "pub-1",
  "userId": "user-1"
}
```

**Frontend interface:**
- File: `apps/user/src/features/live/hooks/useLiveSocket.ts:19-23`
- Interface: `LiveParticipantLeftPayload`
- Expects: `sessionId, participantId: string, userId: string`

**Verdict:** PASS — Field names and values align. `participantId` value = `publicId`. Safe to call `removeParticipant(publicId)` with `payload.participantId`.

---

### 3. `participant:updated` (V2) — PASS

**Backend emitter:**
- File: `backend/src/live/live.gateway.ts:332-334`
- Method: `emitParticipantUpdatedV2(sessionId, participantId, patch)`
- Emits: `{ sessionId, participantId, ...patch }`

**Backend caller:**
- File: `live.controller.ts:254`
- Call: `this.gateway.emitParticipantUpdatedV2(id, participantId, { role: data.role, mediaState: data.mediaState })`
- `participantId` is URL param = `public_id`

**Actual V2 payload:**
```json
{
  "sessionId": "sess-1",
  "participantId": "pub-1",
  "role": "co-host",
  "mediaState": { "video": true, "audio": true }
}
```

**Frontend interface:**
- File: `apps/user/src/features/live/hooks/useLiveSocket.ts:25-29`
- Interface: `LiveParticipantUpdatedPayload`
- Expects: `sessionId, participantId: string, patch: Partial<LiveParticipantJoinedPayload>`

**Verdict:** PASS — Field names align. `participantId` value = `publicId`. Patch fields (`role`, `mediaState`) are valid subsets of `LiveParticipantJoinedPayload`.

---

### 4. `participant:media-state` — PASS

**Backend emitter:**
- File: `backend/src/live/live.gateway.ts:336-338`
- Method: `emitParticipantMediaState(sessionId, participantId, userId, mediaState)`
- Emits: `{ sessionId, participantId, userId, mediaState }`

**Backend caller:**
- File: `live.controller.ts:256`
- Call: `this.gateway.emitParticipantMediaState(id, participantId, userId, data.mediaState)`
- Only when `data.previousMediaState` is truthy (line 255)

**Actual V2 payload:**
```json
{
  "sessionId": "sess-1",
  "participantId": "pub-1",
  "userId": "user-1",
  "mediaState": { "video": false }
}
```

**Frontend interface:**
- File: `apps/user/src/features/live/hooks/useLiveSocket.ts:31-36`
- Interface: `LiveParticipantMediaStatePayload`
- Expects: `sessionId, participantId: string, userId: string, mediaState: { video?: boolean; audio?: boolean }`

**Verdict:** PASS — Exact match.

---

### 5. `participant:role-changed` — PASS

**Backend emitter:**
- File: `backend/src/live/live.gateway.ts:340-342`
- Method: `emitParticipantRoleChanged(sessionId, participantId, userId, previousRole, newRole)`
- Emits: `{ sessionId, participantId, userId, previousRole, newRole }`

**Backend caller:**
- File: `live.controller.ts:259`
- Call: `this.gateway.emitParticipantRoleChanged(id, participantId, userId, data.previousRole, data.role)`
- Only when `data.previousRole !== null` (line 258)

**Actual V2 payload:**
```json
{
  "sessionId": "sess-1",
  "participantId": "pub-1",
  "userId": "user-1",
  "previousRole": "guest",
  "newRole": "co-host"
}
```

**Frontend interface:**
- File: `apps/user/src/features/live/hooks/useLiveSocket.ts:38-44`
- Interface: `LiveParticipantRoleChangedPayload`
- Expects: `sessionId, participantId: string, userId: string, previousRole: string, newRole: string`

**Verdict:** PASS — Exact match.

---

### 6. `participant:capacity-reached` — PASS

**Backend emitter:**
- File: `backend/src/live/live.gateway.ts:344-346`
- Method: `emitCapacityReachedV2(sessionId, count, capacity)`
- Emits: `{ sessionId, count, capacity }`

**Backend caller:**
- File: `live.controller.ts:292`
- Call: `this.gateway.emitCapacityReachedV2(id, data.activeCount, data.maxVideoParticipants)`
- Only on transition from not-full to full (line 290 condition)

**Actual V2 payload:**
```json
{
  "sessionId": "sess-1",
  "count": 12,
  "capacity": 12
}
```

**Frontend interface:**
- File: `apps/user/src/features/live/hooks/useLiveSocket.ts:46-50`
- Interface: `LiveParticipantCapacityReachedPayload`
- Expects: `sessionId: string, count: number, capacity: number`

**Verdict:** PASS — Exact match.

---

### 7. `participant:snapshot` — PASS

**Backend emitter:**
- File: `backend/src/live/live.gateway.ts:348-358`
- Method: `emitParticipantSnapshot(client, sessionId, participants, activeParticipantCount, maxVideoParticipants)`
- Emits: `{ sessionId, participants, activeParticipantCount, maxVideoParticipants, serverTime }`

**Snapshot entries source:**
- File: `backend/src/live/services/live-participant.service.ts:312-322`
- Method: `toSnapshotEntry(p)` returns `{ publicId, userId, role, mediaState, state, joinedAt, isHost }`
- `publicId` = `p.public_id` (database column)

**Actual V2 payload:**
```json
{
  "sessionId": "sess-1",
  "participants": [{ "publicId": "pub-1", "userId": "user-1", "role": "guest", "mediaState": { "video": true, "audio": true }, "state": "active", "joinedAt": "2026-...", "isHost": false }],
  "activeParticipantCount": 1,
  "maxVideoParticipants": 16,
  "serverTime": "2026-..."
}
```

**Frontend interface:**
- File: `apps/user/src/features/live/hooks/useLiveSocket.ts:52-68`
- Interface: `LiveParticipantSnapshotPayload`
- Expects: `sessionId, participants: LiveParticipantSnapshotEntry[], activeParticipantCount, maxVideoParticipants, serverTime`
- `LiveParticipantSnapshotEntry` (live.types.ts:144-152): `publicId, userId, role, mediaState, state, joinedAt, isHost`

**Verdict:** PASS — Snapshot entries correctly use `publicId` field name. Safe for snapshot reconciliation in Stage 2C.3.

---

## Client-to-Server Events

### `participant:room.join`

| Aspect | Detail |
|--------|--------|
| Backend handler | `live.gateway.ts:234-261`, `handleParticipantRoomJoin` |
| Payload | `{ sessionId: string }` |
| Frontend emission | `useLiveSocket.ts:131`: `socket.emit('participant:room.join', { sessionId })` |
| Verdict | PASS |

### `participant:room.leave`

| Aspect | Detail |
|--------|--------|
| Backend handler | `live.gateway.ts:263-274`, `handleParticipantRoomLeave` |
| Payload | `{ sessionId: string }` |
| Frontend emission | `useLiveSocket.ts:172`: `socket.emit('participant:room.leave', { sessionId })` |
| Verdict | PASS |

### `participant:snapshot.request` (NOT implemented in Stage 2C.2)

| Aspect | Detail |
|--------|--------|
| Backend handler | `live.gateway.ts:276-293`, `handleParticipantSnapshotRequest` |
| Payload | `{ sessionId: string }` |
| Frontend emission | NOT implemented — deferred to Stage 2C.3 |
| Verdict | NOT TESTED (deferred) |

---

## Viewer Events (Preserved)

| Event | Backend | Frontend | Verdict |
|-------|---------|----------|---------|
| `live.session.joined` | `live.gateway.ts:191` | `useLiveSocket.ts:147` | PASS |
| `live.viewer.count.updated` | `live.gateway.ts:168,228` | `useLiveSocket.ts:148` | PASS |
| `live.viewer.joined` | `live.gateway.ts:192` | `useLiveSocket.ts:149` | PASS |
| `live.viewer.left` | `live.gateway.ts:167,206` | `useLiveSocket.ts:150` | PASS |
| `live.chat.message` | `live.gateway.ts:216` | `useLiveSocket.ts:151` | PASS |
| `live.session.updated` | `live.gateway.ts:296` | `useLiveSocket.ts:152` | PASS |
| `live.error` | `live.gateway.ts:195,219,259,291` | `useLiveSocket.ts:153` | PASS |

---

## Contract Mismatch Register

| ID | Severity | Event | Mismatch | Resolution Required Before |
|----|----------|-------|----------|---------------------------|
| CM-01 | CRITICAL | `participant:joined` (V2) | Backend sends `participantId` field; frontend interface expects `publicId`. Missing fields: `id`, `mediaState`, `state`, `joinedAt`, `leftAt`. | Stage 2C.5 (context integration) — caller must map `participantId` → `publicId` |
| CM-02 | MEDIUM | Test payload shape | Test file passes `{ publicId }` but backend sends `{ participantId }` | Stage 2C.2 (test correction) — update test to match backend |

---

## Evidence Locations

| Evidence | File:Line |
|----------|-----------|
| Backend `emitParticipantJoinedV2` | `backend/src/live/live.gateway.ts:324-326` |
| Backend controller `addParticipant` V2 call | `backend/src/live/controllers/live.controller.ts:232` |
| Backend `emitParticipantLeftV2` | `backend/src/live/live.gateway.ts:328-330` |
| Backend controller `removeParticipant` V2 call | `backend/src/live/controllers/live.controller.ts:273` |
| Backend `toSnapshotEntry` (publicId source) | `backend/src/live/services/live-participant.service.ts:312-322` |
| Frontend `LiveParticipantJoinedPayload` | `apps/user/src/features/live/hooks/useLiveSocket.ts:3-17` |
| Frontend `LiveParticipantLeftPayload` | `apps/user/src/features/live/hooks/useLiveSocket.ts:19-23` |
| Frontend participant room join emission | `apps/user/src/features/live/hooks/useLiveSocket.ts:131` |
| Frontend participant room leave emission | `apps/user/src/features/live/hooks/useLiveSocket.ts:172` |
| Frontend per-listener cleanup via `off()` | `apps/user/src/features/live/hooks/useLiveSocket.ts:173-175` |
| Frontend callback freshness via `eventsRef` | `apps/user/src/features/live/hooks/useLiveSocket.ts:185,214` |
| Stage 2C.1 context `upsertParticipant` key | `apps/user/src/features/live/contexts/liveParticipantReducer.ts:48` |
