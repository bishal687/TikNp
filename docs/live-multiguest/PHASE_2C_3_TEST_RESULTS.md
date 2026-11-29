# TIKNP LIVE Phase 2C.3 — Test Results

**Date:** 2026-11-27
**Stage:** 2C.3 — Snapshot and Reconnection Architecture (Frontend)
**Test file:** `apps/user/test/live-snapshot-integration.test.ts`
**Runner:** Node.js built-in test runner (`node --test`)
**Verdict:** ALL TESTS PASS

---

## Test Summary — Phase 2C.3 Focused Tests

| Metric | Value |
|--------|-------|
| Total tests | 36 |
| Passed | 36 |
| Failed | 0 |
| Skipped | 0 |
| Suites | 5 |
| Duration | ~424ms |

Command: `node --test test/live-socket-integration.test.ts test/live-snapshot-integration.test.ts` from `apps/user/`
Exit code: 0

---

## Individual Test Results

### Suite: `applySnapshot production logic` (10 tests)

| # | Test | Result |
|---|------|--------|
| 1 | first valid snapshot applies participants and capacity | PASS |
| 2 | second valid snapshot on same connection is ignored | PASS |
| 3 | invalid overall payload does not apply and does not mark guard | PASS |
| 4 | disconnect resets the guard (snapshotApplied = false) | PASS |
| 5 | reconnect accepts a new snapshot after guard reset | PASS |
| 6 | invalid overall payload does not update participants or capacity | PASS |
| 7 | skips malformed entries and preserves valid ones | PASS |
| 8 | deduplicates by publicId keeping first valid occurrence | PASS |
| 9 | invalid entries are skipped without discarding valid entries | PASS |
| 10 | backend sends no id field; frontend synthesizes id from publicId | PASS |

### Suite: `guard persistence regression (production callback wiring)` (7 tests)

| # | Test | Result |
|---|------|--------|
| 11 | first valid snapshot applies and sets guard to true | PASS |
| 12 | second snapshot is ignored and guard remains true | PASS |
| 13 | third snapshot is also ignored and guard remains true | PASS |
| 14 | invalid payload does not reset the guard | PASS |
| 15 | invalid payload does not reset guard after multiple duplicates | PASS |
| 16 | disconnect resets guard; first snapshot after reconnect applies | PASS |
| 17 | failed participant-room join does not reset the guard | PASS |

### Suite: `no snapshot request emission` (1 test)

| # | Test | Result |
|---|------|--------|
| 18 | socket join sequence does not emit participant:snapshot.request | PASS |

### Suite: `viewer event preservation` (1 test)

| # | Test | Result |
|---|------|--------|
| 19 | viewer count callbacks still work alongside snapshot | PASS |

### Suite: `setupLiveSocketListeners` (17 tests)

| # | Test | Result |
|---|------|--------|
| 20 | emits live.session.join and participant:room.join on connect | PASS |
| 21 | emits live.session.leave and participant:room.leave on cleanup | PASS |
| 22 | registers all seven participant event listeners | PASS |
| 23 | registers existing viewer event listeners | PASS |
| 24 | participant:joined invokes onParticipantJoined callback | PASS |
| 25 | participant:left invokes onParticipantLeft callback with publicId | PASS |
| 26 | participant:updated invokes onParticipantUpdated callback | PASS |
| 27 | participant:media-state invokes onParticipantMediaState callback | PASS |
| 28 | participant:role-changed invokes onParticipantRoleChanged callback | PASS |
| 29 | participant:capacity-reached invokes onParticipantCapacityReached callback | PASS |
| 30 | participant:snapshot invokes onParticipantSnapshot callback | PASS |

---

## Full Frontend Regression Suite

| Metric | Value |
|--------|-------|
| Total tests | 133 |
| Passed | 133 |
| Failed | 0 |
| Suites | 28 |

Command: `node --test test/*.test.ts` from `apps/user/`
Exit code: 0

No regressions from Phase 2C.3 changes.

---

## Test Methodology

- **Mapping function:** `mapSnapshotEntry` and `applySnapshot` tested directly — imported from production module `apps/user/src/features/live/utils/mapParticipantSnapshot.ts`. Tests execute the actual production code, not a duplicate.
- **Lifecycle guard:** `snapshotAppliedRef` guard logic exercised through the production `applySnapshot(payload, snapshotApplied, ...)` function. Tests verify: apply → ignore-duplicate → reset-on-disconnect → apply-after-reconnect → invalid-payload-does-not-mark-guard.
- **Guard persistence regression:** Tests simulate the production `onParticipantSnapshot` callback wiring (`LiveRoomPage.tsx:95-98`), verifying that an ignored duplicate snapshot never resets an already-true guard.
- **Mock objects:** No real Socket.IO, no browser, no React renderer.
- **Payload shapes:** Match actual backend contracts from `live.gateway.ts` and `live-participant.service.ts` (`toSnapshotEntry()`).
- **No `participant:snapshot.request`:** Verified that join sequence emits only `live.session.join` and `participant:room.join`.
- **Guard now checked in production:** `onParticipantSnapshot` delegates to `applySnapshot`, which checks `snapshotAppliedRef.current` before applying. The guard is only set to `true` on successful application (`result.applied === true`); ignored duplicates and invalid payloads leave the guard unchanged.

---

## Known Limitations (Testing)

- Mock socket only; no real Socket.IO server connection
- No browser/DOM rendering verification
- No multi-instance Redis adapter testing
- Browser reconnect and snapshot recovery deferred to Stage 2C.7
- Cross-connection snapshot provenance cannot be established frontend-only (no connection ID/generation metadata in snapshot payload)
