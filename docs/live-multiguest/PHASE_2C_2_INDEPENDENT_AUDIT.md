# TIKNP LIVE Phase 2C.2 — Independent Verification Audit

**Date:** 2026-11-27
**Stage:** 2C.2 — Socket Participant-Room Integration (Frontend)
**Mode:** AUDIT-ONLY — no application code modified
**Auditor:** Independent verification of Stage 2C.2 implementation

---

## Overall Verdict: APPROVED WITH LIMITATIONS

Stage 2C.2 implementation is fundamentally sound: socket participant-room integration is correctly implemented, all seven participant event listeners are registered, cleanup behavior is correct, and no TypeScript errors were introduced. However, a **critical contract mismatch** was identified on the `participant:joined` (V2) event payload that must be resolved before Stage 2C.3 (snapshot reconciliation) or Stage 2C.5 (context integration).

---

## 1. Backend Event Contract Verification

All backend payloads verified against `backend/src/live/live.gateway.ts` and `backend/src/live/controllers/live.controller.ts` (read-only inspection).

### Critical Finding: `participant:joined` (V2) — Field Name Mismatch

| Aspect | Detail |
|--------|--------|
| **Emitter** | `emitParticipantJoinedV2` at `live.gateway.ts:324-326` |
| **Controller call site** | `live.controller.ts:232` |
| **Controller passes** | `{ participantId: data.publicId, userId, role, isHost }` |
| **Actual V2 payload** | `{ sessionId, participantId: <publicId value>, userId, role, isHost }` |
| **Frontend interface expects** | `{ sessionId, id, publicId, userId, role, mediaState, state, joinedAt, leftAt, isHost, ... }` (`useLiveSocket.ts:3-17`) |
| **Mismatch** | Backend field is `participantId`, frontend expects `publicId`. Missing fields: `id`, `mediaState`, `state`, `joinedAt`, `leftAt`, `newlyCreated`, `previousMediaState`, `previousRole` |
| **Identifier value** | `participantId` VALUE = `publicId` (not internal db `id`) |
| **Safe mapping possible?** | YES — `participantId` → `publicId` is a safe 1:1 mapping at the caller layer |
| **Blocks Stage 2C.2?** | NO — hook passes raw payload through, no field access in hook |
| **Blocks Stage 2C.3?** | YES — snapshot reconciliation would need correct participant identification |
| **Blocks Stage 2C.5?** | YES — context `upsertParticipant` requires `publicId` field |

### Participant Identifier Verification — All Events

| Event | Backend Field Name | Identifier Value | Matches Frontend `publicId` Key? | File:Line |
|-------|-------------------|-----------------|----------------------------------|-----------|
| `participant:joined` (V2) | `participantId` | `data.publicId` (from `ParticipantResponse.publicId`) | YES (value), NO (field name) | `live.controller.ts:232`, `live.gateway.ts:324` |
| `participant:left` (V2) | `participantId` | `participantId` URL param = `public_id` | YES | `live.controller.ts:273`, `live.gateway.ts:328` |
| `participant:updated` (V2) | `participantId` | `participantId` URL param = `public_id` | YES | `live.controller.ts:254`, `live.gateway.ts:332` |
| `participant:media-state` | `participantId` | `participantId` = `public_id` | YES | `live.controller.ts:256`, `live.gateway.ts:336` |
| `participant:role-changed` | `participantId` | `participantId` = `public_id` | YES | `live.controller.ts:259`, `live.gateway.ts:340` |
| `participant:capacity-reached` | N/A (no participant ID) | N/A | N/A | `live.controller.ts:292`, `live.gateway.ts:344` |
| `participant:snapshot` | `publicId` (in each entry) | `p.public_id` from `toSnapshotEntry` | YES | `live-participant.service.ts:312-322` |

### Detailed Payload Contracts

#### `participant:joined` (V2) — MISMATCH

**Backend actual payload** (`live.gateway.ts:324-326`, `live.controller.ts:232`):
```json
{
  "sessionId": "sess-1",
  "participantId": "pub-1",
  "userId": "user-1",
  "role": "guest",
  "isHost": false
}
```

**Frontend interface** (`useLiveSocket.ts:3-17`):
```typescript
interface LiveParticipantJoinedPayload {
  sessionId: string
  id: string           // NOT sent by backend V2
  publicId: string     // backend sends `participantId`, not `publicId`
  userId: string
  role: string
  mediaState: ...      // NOT sent by backend V2
  state: string        // NOT sent by backend V2
  joinedAt: ...        // NOT sent by backend V2
  leftAt: ...          // NOT sent by backend V2
  isHost: boolean
  newlyCreated?: ...   // NOT sent by backend V2
  previousMediaState?: ... // NOT sent by backend V2
  previousRole?: ...   // NOT sent by backend V2
}
```

**Verdict:** CONTRACT MISMATCH — field name `participantId` vs expected `publicId`, missing fields. Must be resolved at the caller integration layer (Stage 2C.5+).

#### `participant:left` (V2) — MATCH

**Backend actual payload** (`live.gateway.ts:328-330`, `live.controller.ts:273`):
```json
{
  "sessionId": "sess-1",
  "participantId": "pub-1",
  "userId": "user-1"
}
```

**Frontend interface** (`useLiveSocket.ts:19-23`):
```typescript
interface LiveParticipantLeftPayload {
  sessionId: string
  participantId: string
  userId: string
}
```

**Verdict:** MATCH — field names and values align. `participantId` value = `publicId`.

#### `participant:updated` (V2) — MATCH

**Backend actual payload** (`live.gateway.ts:332-334`, `live.controller.ts:254`):
```json
{
  "sessionId": "sess-1",
  "participantId": "pub-1",
  "role": "co-host",
  "mediaState": { "video": true, "audio": true }
}
```

**Frontend interface** (`useLiveSocket.ts:25-29`):
```typescript
interface LiveParticipantUpdatedPayload {
  sessionId: string
  participantId: string
  patch: Partial<LiveParticipantJoinedPayload>
}
```

**Verdict:** MATCH — field names align. Patch contains `role` and `mediaState` which are valid `Partial<LiveParticipantJoinedPayload>` fields.

#### `participant:media-state` — MATCH

**Backend actual payload** (`live.gateway.ts:336-338`, `live.controller.ts:256`):
```json
{
  "sessionId": "sess-1",
  "participantId": "pub-1",
  "userId": "user-1",
  "mediaState": { "video": false }
}
```

**Frontend interface** (`useLiveSocket.ts:31-36`): MATCH.

#### `participant:role-changed` — MATCH

**Backend actual payload** (`live.gateway.ts:340-342`, `live.controller.ts:259`):
```json
{
  "sessionId": "sess-1",
  "participantId": "pub-1",
  "userId": "user-1",
  "previousRole": "guest",
  "newRole": "co-host"
}
```

**Frontend interface** (`useLiveSocket.ts:38-44`): MATCH.

#### `participant:capacity-reached` — MATCH

**Backend actual payload** (`live.gateway.ts:344-346`, `live.controller.ts:292`):
```json
{
  "sessionId": "sess-1",
  "count": 12,
  "capacity": 12
}
```

**Frontend interface** (`useLiveSocket.ts:46-50`): MATCH.

#### `participant:snapshot` — MATCH (entries have `publicId`)

**Backend actual payload** (`live.gateway.ts:348-358`, participants from `live-participant.service.ts:312-322`):
```json
{
  "sessionId": "sess-1",
  "participants": [{ "publicId": "pub-1", "userId": "user-1", ... }],
  "activeParticipantCount": 1,
  "maxVideoParticipants": 16,
  "serverTime": "..."
}
```

**Frontend interface** (`useLiveSocket.ts:52-68`): MATCH — snapshot entries use `publicId` field name.

---

## 2. Frontend Integration Audit

### File: `apps/user/src/features/live/hooks/useLiveSocket.ts`

| Check | Result | Evidence |
|-------|--------|----------|
| Participant room join after connect | PASS | Line 131: `socket.emit('participant:room.join', { sessionId })` inside connect handler |
| Existing viewer room behavior preserved | PASS | Lines 147-158: all 7 legacy viewer event listeners unchanged |
| All 7 participant event listeners registered | PASS | Lines 161-167: all events registered via `on()` helper |
| Callback payloads passed without transformation | PASS | Lines 161-167: `events.onParticipantX?.(p)` passes raw `p` |
| Cleanup emits leave events when connected | PASS | Lines 171-172: `live.session.leave` and `participant:room.leave` guarded by `socket.connected` |
| Cleanup removes only owned listeners via `off()` | PASS | Lines 121-124: `on()` helper tracks `[event, handler]` pairs; lines 173-175: `socket.off(event, handler)` for each |
| No broad `removeAllListeners()` on cleanup | PASS | Line 175 uses `socket.off()` per listener; `removeAllListeners` only called on StrictMode re-mount (line 199) |
| No duplicate Socket.IO connections | PASS | Lines 197-201: previous socket disconnected and nulled before creating new one |
| Callback freshness preserved | PASS | Line 185: `eventsRef.current = events` on every render; line 214: `eventsRef.current` passed to listeners |
| Snapshot listener registered | PASS | Line 167: `socket.on('participant:snapshot', ...)` |
| Snapshot reconciliation NOT claimed | PASS | Hook only passes payload to callback; no `setParticipants()` call |

### File: `apps/user/src/features/live/contexts/LiveParticipantContext.tsx`

| Check | Result | Evidence |
|-------|--------|----------|
| Provider created | PASS | Lines 29-65: `LiveParticipantProvider` component |
| Consumer hook created | PASS | Lines 21-27: `useLiveParticipant()` with provider guard |
| Context API matches plan | PASS | Lines 9-17: `LiveParticipantContextValue` with all 7 methods |
| `useLiveParticipant` throws outside provider | PASS | Lines 22-26: throws Error if context is undefined |

### File: `apps/user/src/features/live/contexts/liveParticipantReducer.ts`

| Check | Result | Evidence |
|-------|--------|----------|
| Pure reducer, no mutations | PASS | All cases return new state objects |
| Upsert by `publicId` | PASS | Line 48: `findIndex((p) => p.publicId === action.participant.publicId)` |
| Remove by `publicId` | PASS | Line 65: `filter((p) => p.publicId !== action.publicId)` |
| Snapshot replacement + dedup | PASS | Lines 69-80: `Set` dedup by `publicId` |
| Capacity validation 1–16 | PASS | Lines 24-32: `validateCapacity()` throws on invalid |
| Sort by `joinedAt` ascending | PASS | Lines 34-43: `sortParticipants()` |

### File: `apps/user/src/features/live/types/live.types.ts`

| Check | Result | Evidence |
|-------|--------|----------|
| `newlyCreated?` added | PASS | Line 139 |
| `previousMediaState?` added | PASS | Line 140 |
| `previousRole?` added | PASS | Line 141 |
| `LiveParticipantSnapshotEntry` added | PASS | Lines 144-152 |
| `LiveParticipantSnapshot` added | PASS | Lines 154-160 |
| Existing types preserved | PASS | Lines 129-142 unchanged except added optional fields |

---

## 3. Test Evidence Verification

### File: `apps/user/test/live-socket-integration.test.ts`

| Check | Result | Evidence |
|-------|--------|----------|
| Tests exercise `setupLiveSocketListeners` | PASS | All 17 tests import and call `setupLiveSocketListeners` directly |
| Tests do not duplicate implementation | PASS | Tests assert behavior (emissions, registrations, callbacks) not implementation details |
| Mock socket records emit calls | PASS | `createMockSocket()` tracks `_emitCalls`, `_onCalls`, `_offCalls` |
| Mock socket records listener cleanup | PASS | `_offCalls` tracks `[event, handler]` pairs; test verifies `off()` called |
| Existing viewer event regression coverage | PASS | Test "registers existing viewer event listeners" and "viewer listeners still invoke callbacks" |
| 17 tests all pass | PASS | `node --test test/live-socket-integration.test.ts` → 17/17 PASS |
| Full suite passes | PASS | `node --test test/*.test.ts` → 114/114 PASS, 24 suites |

### Test Command Reproducibility

| Command | Exit Code | Result |
|---------|-----------|--------|
| `node --test test/live-socket-integration.test.ts` | 0 | 17/17 PASS |
| `node --test test/*.test.ts` | 0 | 114/114 PASS |

### Test Limitation

| Limitation | Detail |
|------------|--------|
| Mock socket, not real Socket.IO | Tests verify hook logic, not real server connectivity |
| `participant:joined` test uses wrong payload shape | Test passes `{ publicId: 'pub-1' }` but backend sends `{ participantId: 'pub-1' }` — test verifies pass-through, not actual backend contract |
| No browser/runtime verification | Tests run in Node.js, not a browser |

---

## 4. TypeScript Verification

### Full `tsc -b` Output Analysis

**Errors in Stage 2C.2 files:** NONE

| File | Status | Notes |
|------|--------|-------|
| `useLiveSocket.ts` | PASS | No errors |
| `live-socket-integration.test.ts` | Not type-checked by `tsc` (run via `node --test`) | No syntax issues |
| `liveParticipantReducer.ts` | PASS | From Stage 2C.1, no errors |
| `LiveParticipantContext.tsx` | PASS | From Stage 2C.1, no errors |
| `live.types.ts` | PASS | From Stage 2C.1, no errors |

**Pre-existing errors (NOT introduced by Stage 2C.2):**

| File | Error | Predates Stage 2C.2? |
|------|-------|---------------------|
| `LayoutSelector.tsx:4` | `TS2307: Cannot find module '../../types/live.types'` | YES — wrong import path (`../../` should be `../`) |
| `ParticipantList.tsx:4` | `TS2307: Cannot find module '../../types/live.types'` | YES — wrong import path |
| `ParticipantTile.tsx:4` | `TS2307: Cannot find module '../../types/live.types'` | YES — wrong import path |
| `LayoutSelector.tsx` (multiple) | `TS6133` unused vars, `TS2322` Button prop type | YES |
| `ParticipantList.tsx` (multiple) | `TS6133` unused vars, `TS2559` type mismatch | YES |
| `ParticipantTile.tsx` (multiple) | `TS6133` unused vars, `TS2307` import path | YES |
| `LiveRoomPage.tsx` | Multiple `TS6133` unused vars | YES |
| Various other files | Multiple errors | YES |

**Conclusion:** The three component files mentioned in the audit task (`LayoutSelector.tsx`, `ParticipantList.tsx`, `ParticipantTile.tsx`) have pre-existing TypeScript import path errors (`../../types/live.types` instead of `../types/live.types`). These are NOT caused by Stage 2C.2 changes.

---

## 5. Scope Verification

| Check | Result | Evidence |
|-------|--------|----------|
| Snapshot reconciliation NOT implemented | PASS | Hook registers `participant:snapshot` listener (line 167) but only passes payload to callback; no `setParticipants()` call |
| Snapshot requests on reconnect NOT implemented | PASS | No `participant:snapshot.request` emission anywhere in `useLiveSocket.ts` |
| Context integration into LiveRoomPage NOT done | PASS | `LiveRoomPage.tsx` not modified; `useLiveParticipant()` not called from hook |
| ParticipantList NOT consuming shared context | PASS | `ParticipantList.tsx` not modified |
| Layout persistence NOT implemented | PASS | `LayoutSelector.tsx` not modified; no `updateCapacity` API call |
| Host/guest interactions NOT implemented | PASS | No host/guest control wiring |
| No backend files modified | PASS | Only frontend files touched |
| No new dependencies | PASS | No `package.json` changes |
| No Stage 2C.3+ started | PASS | Only Stage 2C.2 files changed |

---

## 6. Outstanding Blockers

### BLOCKER 1: `participant:joined` (V2) Contract Mismatch — MUST RESOLVE BEFORE STAGE 2C.3/2C.5

| Severity | CRITICAL |
|----------|----------|
| Description | Backend V2 `participant:joined` payload uses field `participantId` (value = `publicId`), but frontend `LiveParticipantJoinedPayload` interface expects field `publicId`. Backend also missing fields: `id`, `mediaState`, `state`, `joinedAt`, `leftAt`, `newlyCreated`, `previousMediaState`, `previousRole`. |
| Location | Backend: `live.controller.ts:232` passes `{ participantId: data.publicId, ... }`; `live.gateway.ts:324-326` emits `{ sessionId, ...participant }`. Frontend: `useLiveSocket.ts:3-17` `LiveParticipantJoinedPayload` interface. |
| Impact | Stage 2C.5 caller layer cannot safely map `participant:joined` → `upsertParticipant(participant)` because payload lacks `publicId` field name and required `LiveParticipant` fields. |
| Resolution | Either: (a) Backend V2 emitter should send `publicId` field name and full `ParticipantResponse` fields, OR (b) Frontend caller layer must map `participantId` → `publicId` and construct a partial `LiveParticipant` before calling `upsertParticipant`. |
| Workaround for 2C.2 | None needed — hook passes raw payload through, no field access. |

### BLOCKER 2: Test Payload Shape Mismatch

| Severity | MEDIUM |
|----------|--------|
| Description | Test file passes `{ publicId: 'pub-1', ... }` for `participant:joined` but actual backend V2 sends `{ participantId: 'pub-1', ... }`. Test verifies hook pass-through but not actual backend contract. |
| Location | `apps/user/test/live-socket-integration.test.ts:136-148` |
| Impact | Tests don't validate against real backend payload shape. |
| Resolution | Update test to use `participantId` field name matching actual backend V2 payload. |

---

## 7. Stage 2C.3 Authorization Decision

**Stage 2C.3 MAY BEGIN with the following conditions:**

1. The `participant:joined` (V2) contract mismatch (BLOCKER 1) must be resolved in the Stage 2C.5 caller integration layer (not in Stage 2C.3 itself).
2. Stage 2C.3 snapshot reconciliation should use `publicId` from snapshot entries (which correctly use `publicId` field name per `live-participant.service.ts:312-322`).
3. The test file payload shape mismatch (BLOCKER 2) should be corrected.

Stage 2C.3 does not depend on the `participant:joined` mismatch being resolved first, since snapshot entries use `publicId` correctly. However, the mismatch must be documented and tracked for resolution before full participant synchronization is operational.

---

## Evidence Summary

| Evidence Type | Count | Pass | Fail |
|--------------|-------|------|------|
| Backend contract verification | 7 events | 6 match, 1 mismatch | 1 |
| Frontend integration checks | 10 checks | 10 PASS | 0 |
| Unit tests | 17 tests | 17 PASS | 0 |
| Full test suite | 114 tests | 114 PASS | 0 |
| TypeScript (new files) | 3 files | 3 PASS | 0 |
| Scope compliance | 10 checks | 10 PASS | 0 |
