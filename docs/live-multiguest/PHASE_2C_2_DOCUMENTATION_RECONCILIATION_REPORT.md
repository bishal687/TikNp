# TIKNP LIVE Phase 2C.2 — Documentation Reconciliation Report

**Date:** 2026-11-27
**Stage:** 2C.2 — Frontend Socket Listener Refactoring (Testability)
**Mode:** DOCUMENTATION RECONCILIATION ONLY — no application code modified

---

## 1. Files Inspected

| File | Purpose |
|------|---------|
| `backend/src/live/live.gateway.ts` | Backend Socket.IO gateway — all participant event emitters |
| `backend/src/live/services/live-participant.service.ts` | Backend participant service — `toResponse()`, `toSnapshotEntry()`, `getSnapshot()` |
| `apps/user/src/features/live/hooks/useLiveSocket.ts` | Frontend socket hook — `setupLiveSocketListeners()`, event listener registration, payload forwarding |
| `apps/user/test/live-socket-integration.test.ts` | Frontend integration tests — 17 tests, mock socket methodology |
| `apps/user/src/features/live/types/live.types.ts` | Frontend types — `LiveParticipant`, `LiveParticipantSnapshotEntry`, `LiveParticipantSnapshotPayload` |
| `apps/user/src/features/live/contexts/LiveParticipantContext.tsx` | Frontend context provider — `setParticipants`, `setCapacity`, `upsertParticipant`, `removeParticipant` |
| `apps/user/src/features/live/contexts/liveParticipantReducer.ts` | Frontend reducer — `SET_PARTICIPANTS` dedupes by `publicId` |
| `docs/live-multiguest/PHASE_2C_2_IMPLEMENTATION_REPORT.md` | Prior implementation report (being corrected) |
| `docs/live-multiguest/PHASE_2C_2_TEST_RESULTS.md` | Prior test results report (being corrected) |

---

## 2. Actual Event Payload Contracts

Derived from source code inspection of `live.gateway.ts` and `live-participant.service.ts`.

### Backend emitters and payloads

| Event | Backend emitter method | File:Line | Actual payload structure | Identifier field | Value type |
|-------|----------------------|-----------|-------------------------|------------------|------------|
| `participant:joined` | `emitParticipantJoinedV2` | `live.gateway.ts:324-326` | `{ sessionId, id, publicId, userId, role, mediaState, state, joinedAt, leftAt, isHost, newlyCreated?, previousMediaState?, previousRole? }` | `publicId` | publicId |
| `participant:left` | `emitParticipantLeftV2` | `live.gateway.ts:328-330` | `{ sessionId, participantId, userId }` | `participantId` | publicId value |
| `participant:updated` | `emitParticipantUpdatedV2` | `live.gateway.ts:332-334` | `{ sessionId, participantId, ...patch }` | `participantId` | publicId value |
| `participant:media-state` | `emitParticipantMediaState` | `live.gateway.ts:336-338` | `{ sessionId, participantId, userId, mediaState }` | `participantId` | publicId value |
| `participant:role-changed` | `emitParticipantRoleChanged` | `live.gateway.ts:340-342` | `{ sessionId, participantId, userId, previousRole, newRole }` | `participantId` | publicId value |
| `participant:capacity-reached` | `emitCapacityReachedV2` | `live.gateway.ts:344-346` | `{ sessionId, count, capacity }` | (none) | N/A |
| `participant:snapshot` | `handleParticipantRoomJoin` | `live.gateway.ts:251-257` | `{ sessionId, participants[], activeParticipantCount, maxVideoParticipants, serverTime }` | `publicId` (in each entry) | publicId |
| `participant:snapshot` | `handleParticipantSnapshotRequest` | `live.gateway.ts:283-289` | Same as above | `publicId` (in each entry) | publicId |
| `participant:snapshot` | `emitParticipantSnapshot` | `live.gateway.ts:350-356` | Same as above | `publicId` (in each entry) | publicId |

### Snapshot entry structure

From `toSnapshotEntry()` in `live-participant.service.ts:312-322`:
```
{ publicId: string, userId: string, role: string, mediaState: {video, audio}|null, state: string, joinedAt: Date|null, isHost: boolean }
```
**No `id` field** — only `publicId`. Any `id: publicId` compatibility mapping belongs to the frontend snapshot mapper in Phase 2C.3, not to Phase 2C.2.

### Frontend types

From `live.types.ts`:
- `LiveParticipantSnapshotEntry` (line 144-152): `publicId`, `userId`, `role`, `mediaState`, `state`, `joinedAt`, `isHost` — **no `id` field**
- `LiveParticipantJoinedPayload` (line 3-17): has `id`, `publicId`, `userId`, `role`, `mediaState`, `state`, `joinedAt`, `leftAt`, `isHost`, `newlyCreated?`, `previousMediaState?`, `previousRole?`

### Snapshot emission scope

`handleParticipantRoomJoin` at `live.gateway.ts:251` uses `client.emit('participant:snapshot', ...)` — emitted to the joining client only, **not broadcast** to all participants in the room.

### V1 vs V2 event separation

Backend emits both:
- **V1 events** (`live.participant.joined`, `live.participant.left`, etc.) → viewer room `live:${sessionId}` (lines 307-321)
- **V2 events** (`participant:joined`, `participant:left`, etc.) → participant room `live:participants:${sessionId}` (lines 324-346)

Frontend `useLiveSocket.ts` listens to V2 event names only (lines 161-167).

### Frontend forwarding

`useLiveSocket.ts` lines 161-167 forward all backend payloads unchanged to `LiveWsEvents` callbacks. No transformation occurs.

---

## 3. Differences Between Old and Revised Reports

### Implementation report corrections

| Section | Old (incorrect) | Revised (accurate) |
|---------|----------------|---------------------|
| Identifier field for `participant:left` | `publicId` | `participantId` (holds publicId value) |
| Identifier field for `participant:updated` | `publicId` | `participantId` (holds publicId value) |
| Identifier field for `participant:media-state` | `publicId` | `participantId` (holds publicId value) |
| Identifier field for `participant:role-changed` | `publicId` | `participantId` (holds publicId value) |
| Identifier field for `participant:capacity-reached` | (implied one exists) | No identifier field |
| Snapshot entry `id` field | (implied exists) | Backend `toSnapshotEntry()` has NO `id`; frontend `LiveParticipantSnapshotEntry` has NO `id` |
| Snapshot emission scope | (not specified) | Joining client only (`client.emit`), not broadcast |
| V1 vs V2 events | (not distinguished) | Backend emits both; frontend listens to V2 names |

### Test results report corrections

| Section | Old | Revised |
|---------|-----|---------|
| Full frontend suite | Claimed 114/114 without re-verification | Verified 114/114 PASS, 24 suites via `node --test test/*.test.ts` on 2026-11-27 |
| Contract table | Absent | Added full backend-to-frontend contract reconciliation table |

---

## 4. Corrections Made

1. **`PHASE_2C_2_IMPLEMENTATION_REPORT.md`**:
   - Replaced the "Payload Format Verification" section with an accurate table showing varying identifier field names per event
   - Added backend payload structures derived from actual source code
   - Documented snapshot emission scope (joining client only, not broadcast)
   - Documented V1 vs V2 event separation
   - Corrected the Event Listeners table to show accurate identifier field names

2. **`PHASE_2C_2_TEST_RESULTS.md`**:
   - Marked "Full frontend suite: 114/114 PASS" as verified by execution
   - Added "Contract Reconciliation" section with full backend-to-frontend event contract table
   - Documented all discrepancies between prior reports and actual source

3. **Created**: `PHASE_2C_2_DOCUMENTATION_RECONCILIATION_REPORT.md` (this document)

---

## 5. Verification Evidence Retained

| Evidence | Status |
|----------|--------|
| 17/17 live-socket-integration tests PASS | Verified via `node --test` on 2026-11-27 |
| Full frontend suite 114/114 PASS, 24 suites | Verified via `node --test test/*.test.ts` on 2026-11-27 |
| Backend event payload contracts | Verified via source inspection of `live.gateway.ts` and `live-participant.service.ts` |
| Frontend payload forwarding (unchanged) | Verified via source inspection of `useLiveSocket.ts` lines 161-167 |
| `setupLiveSocketListeners` export and cleanup behavior | Verified via source inspection of `useLiveSocket.ts` lines 112-179 |

---

## 6. Remaining Uncertainty

The following verification boundaries apply to Phase 2C.2:

- **Source-code contract verification:** Completed — all backend event payloads and frontend listener registrations were inspected against source code.
- **Mock-socket unit testing:** Completed — 17/17 `setupLiveSocketListeners` tests pass using mock socket objects.
- **Real Socket.IO runtime delivery:** Not tested — no real Socket.IO server connection was established.
- **Browser-level participant synchronization:** Not tested — no browser/DOM rendering or multi-client synchronization was verified.
- **Redis multi-instance synchronization:** Not tested — no multi-instance Redis adapter deployment was exercised.
- **Browser reconnect and snapshot recovery:** Deferred — socket.io auto-reconnect behavior and cross-connection snapshot recovery are deferred to later verification stages (Phase 2C.7).

Cross-connection snapshot provenance remains an acknowledged limitation — snapshots carry no connection ID or generation metadata, so delayed snapshots from previous connections cannot be rejected by the frontend alone.

---

## 7. Confirmation

**No application code was modified during this reconciliation.** Only documentation files were updated:
- `docs/live-multiguest/PHASE_2C_2_IMPLEMENTATION_REPORT.md` — corrected
- `docs/live-multiguest/PHASE_2C_2_TEST_RESULTS.md` — corrected
- `docs/live-multiguest/PHASE_2C_2_DOCUMENTATION_RECONCILIATION_REPORT.md` — created

No backend files, test files, migrations, dependencies, Docker files, or infrastructure configuration were changed.

Phase 2C.4 has not been started.
