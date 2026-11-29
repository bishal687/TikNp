# TIKNP LIVE Phase 2B — Event Wiring Audit

**Date:** 2026-11-27
**Mode:** STRICT AUDIT ONLY — no code modifications
**Scope:** Controller→service→gateway event emission wiring for participant events

---

## 1. Executive Verdict

**PARTIAL** — Join, left, updated, capacity-reached, and snapshot events are correctly wired from REST mutations to gateway emitters. However, `participant:media-state` and `participant:role-changed` gateway emitter methods exist but are **dead code** — never called from any controller or service. Additionally, idempotent duplicate join operations emit misleading `participant:joined` events despite no state change.

---

## 2. Event Emitter Inventory

### 2.1 Gateway Emitter Methods

**File:** `backend/src/live/live.gateway.ts:262-314`

| Emitter Method | Event Name | Target Room | Called From Controller? |
|---------------|------------|-------------|------------------------|
| `emitParticipantJoined` | `live.participant.joined` | `live:{sessionId}` | YES (addParticipant) |
| `emitParticipantLeft` | `live.participant.left` | `live:{sessionId}` | YES (removeParticipant) |
| `emitParticipantUpdated` | `live.participant.updated` | `live:{sessionId}` | YES (updateParticipant) |
| `emitCapacityReached` | `live.capacity.reached` | `live:{sessionId}` | YES (updateCapacity) |
| `emitParticipantJoinedV2` | `participant:joined` | `live:participants:{sessionId}` | YES (addParticipant) |
| `emitParticipantLeftV2` | `participant:left` | `live:participants:{sessionId}` | YES (removeParticipant + termination) |
| `emitParticipantUpdatedV2` | `participant:updated` | `live:participants:{sessionId}` | YES (updateParticipant) |
| `emitParticipantMediaState` | `participant:media-state` | `live:participants:{sessionId}` | **NO** — dead code |
| `emitParticipantRoleChanged` | `participant:role-changed` | `live:participants:{sessionId}` | **NO** — dead code |
| `emitCapacityReachedV2` | `participant:capacity-reached` | `live:participants:{sessionId}` | YES (updateCapacity) |
| `emitParticipantSnapshot` | `participant:snapshot` | Direct client emit | YES (room join + snapshot request) |

### 2.2 Controller Wiring by Operation

**File:** `backend/src/live/controllers/live.controller.ts`

| Operation | Service Call | Gateway Emitters Called | Lines |
|-----------|-------------|------------------------|-------|
| `addParticipant` | `this.participants.addParticipant()` | `emitParticipantJoined`, `emitParticipantJoinedV2` | 234-235 |
| `removeParticipant` | `this.participants.removeParticipant()` | `emitParticipantLeft`, `emitParticipantLeftV2` | 268-269 |
| `updateParticipant` | `this.participants.updateMediaState()` | `emitParticipantUpdated`, `emitParticipantUpdatedV2` | 255-256 |
| `updateCapacity` | `this.participants.setCapacity()` | `emitCapacityReached`, `emitCapacityReachedV2` | 286-289 |
| `stop` | `this.live.stopSession()` | `emitParticipantLeftV2` (for each pre-termination participant) | 88-90 |
| `end` | `this.live.endSession()` | `emitParticipantLeftV2` (for each pre-termination participant) | 101-103 |
| `cancel` | `this.live.cancelSession()` | `emitParticipantLeftV2` (for each pre-termination participant) | 114-116 |
| `forceTerminate` | `this.live.forceTerminateSession()` | `emitParticipantLeftV2` (for each pre-termination participant) | 127-129 |

---

## 3. Event Type Specificity Gaps

### 3.1 `participant:media-state` — NOT EMITTED

**Expected:** When a participant's audio/video state changes via `updateParticipant` PATCH, the controller should emit `participant:media-state` with the specific media state.

**Actual:** The controller calls `emitParticipantUpdated` and `emitParticipantUpdatedV2` with a combined patch `{ role: data.role, mediaState: data.mediaState }` (line 255-256). The dedicated `emitParticipantMediaState` method (gateway line 292-294) exists but is never called.

**Impact:** Clients listening specifically for `participant:media-state` will never receive it. They only get the generic `participant:updated` event.

### 3.2 `participant:role-changed` — NOT EMITTED

**Expected:** When a participant's role changes via `updateParticipant` PATCH, the controller should emit `participant:role-changed` with previous and new roles.

**Actual:** The controller calls `emitParticipantUpdated` and `emitParticipantUpdatedV2` with a combined patch. The dedicated `emitParticipantRoleChanged` method (gateway line 296-298) exists but is never called. Additionally, the controller does not have access to the `previousRole` — it only has the updated `data.role` from the service response.

**Impact:** Clients listening specifically for `participant:role-changed` will never receive it. The previous role is not available in the controller's emit call.

---

## 4. Idempotent Operation Event Issues

### 4.1 Duplicate Join Emits Misleading Event

**File:** `backend/src/live/controllers/live.controller.ts:233-236`

```typescript
const data = await this.participants.addParticipant(id, String(user?.id || user?.sub), dto)
this.gateway.emitParticipantJoined(id, {...})
this.gateway.emitParticipantJoinedV2(id, {...})
```

When `addParticipant` encounters a duplicate active participant (line 57-59 of service), it returns the existing participant without creating a new one. However, the controller **still calls both emitters**, emitting `participant:joined` events even though no state changed.

**Impact:** Clients receive `participant:joined` for a participant who was already in the room, creating a misleading duplicate event.

---

## 5. Capacity-Reached Event Timing

### 5.1 Not Strictly Transition-Based

**File:** `backend/src/live/controllers/live.controller.ts:286`

```typescript
if (data.activeCount >= data.maxVideoParticipants) {
  this.gateway.emitCapacityReached(id, data.activeCount, data.maxVideoParticipants)
  this.gateway.emitCapacityReachedV2(id, data.activeCount, data.maxVideoParticipants)
}
```

This fires on **every** `setCapacity` call where `activeCount >= maxVideoParticipants`, not just on the transition from not-full to full. If capacity was already full and an admin calls `setCapacity` to the same value, the event is re-emitted.

**Impact:** Clients may receive multiple `participant:capacity-reached` events for the same state.

---

## 6. Failed Mutation Event Suppression

| Check | Result | Evidence |
|-------|--------|----------|
| Failed addParticipant doesn't emit | PASS | Service throws `ConflictException` before controller reaches emit calls |
| Failed removeParticipant doesn't emit | PASS | Service throws before controller reaches emit calls |
| Failed updateParticipant doesn't emit | PASS | Service throws before controller reaches emit calls |
| Failed setCapacity doesn't emit | PASS | Service throws before controller reaches emit calls |

---

## 7. Event Room Targeting

| Check | Result | Evidence |
|-------|--------|----------|
| V2 participant events target `live:participants:{sessionId}` | PASS | All V2 emitter methods use template literal `live:participants:${sessionId}` |
| Existing `live.*` events target `live:{sessionId}` | PASS | Original emitter methods unchanged |
| No cross-room leakage | PASS | Participant events only go to participant room; viewer events only go to viewer room |

---

## 8. Snapshot Event Wiring

| Check | Result | Evidence |
|-------|--------|----------|
| Snapshot emitted on room join | PASS | `handleParticipantRoomJoin` line 207: `client.emit('participant:snapshot', ...)` |
| Snapshot emitted on explicit request | PASS | `handleParticipantSnapshotRequest` line 239: `client.emit('participant:snapshot', ...)` |
| Snapshot data from PostgreSQL | PASS | `this.participants.getSnapshot()` queries DB |
| Snapshot excludes sensitive fields | PASS | `toSnapshotEntry()` returns only public fields |

---

## 9. Test Coverage for Event Wiring

| Test Area | Covered? | Evidence |
|-----------|----------|----------|
| Emitter methods called correctly | PARTIAL | Gateway tests call emitter methods directly (`emitParticipantJoinedV2`, etc.) but don't test controller→service→gateway integration |
| Controller calls emitters after service | NO | No test verifies that `addParticipant` controller calls `emitParticipantJoinedV2` |
| `participant:media-state` emitted on media change | NO | Not tested because emitter is never called |
| `participant:role-changed` emitted on role change | NO | Not tested because emitter is never called |
| Idempotent join doesn't emit duplicate | NO | Not tested |
| Capacity-reached on transition only | NO | Not tested |

---

## 10. Classification Summary

| Area | Classification | Key Finding |
|------|---------------|-------------|
| Join event wiring | PASS | `emitParticipantJoinedV2` called in `addParticipant` controller |
| Left event wiring | PASS | `emitParticipantLeftV2` called in `removeParticipant` and termination controllers |
| Updated event wiring | PASS | `emitParticipantUpdatedV2` called in `updateParticipant` controller |
| Media-state event wiring | FAIL | `emitParticipantMediaState` defined but never called |
| Role-changed event wiring | FAIL | `emitParticipantRoleChanged` defined but never called |
| Capacity-reached event wiring | PARTIAL | Wired but fires on every full-capacity setCapacity, not just transition |
| Snapshot event wiring | PASS | Emitted on room join and explicit request |
| Failed mutation suppression | PASS | Service throws before controller emits |
| Idempotent operation events | FAIL | Duplicate join emits `participant:joined` despite no state change |
| Room targeting | PASS | V2 events target `live:participants:{sessionId}`; existing events unchanged |

**Event Wiring Verdict: PARTIAL** — Core events (join, left, updated, capacity-reached, snapshot) are correctly wired. Two event types (`media-state`, `role-changed`) have emitters that are dead code. Idempotent duplicate joins emit misleading events. Capacity-reached may re-emit on repeated full-capacity calls.
