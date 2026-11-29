# TIKNP LIVE Phase 2C.3 — Final Preflight Gate

**Date:** 2026-11-27
**Stage:** 2C.3 — Snapshot and Reconnection Architecture (Frontend)
**Mode:** AUDIT AND DOCUMENTATION ONLY — no application code changes

---

## FINAL VERDICT: READY WITH CONDITIONS

Phase 2C.3 is **READY WITH CONDITIONS** to begin implementation. The following conditions must be met during implementation. If any condition cannot be met, the stage must be re-audited.

---

## 1. What Is Technically Verified

### Source-code verification (complete)

| Item | Finding | Evidence |
|------|---------|----------|
| Backend `participant:room.join` auto-emits `participant:snapshot` | VERIFIED | `backend/src/live/live.gateway.ts:249-257` |
| Backend snapshot payload uses `publicId` field name | VERIFIED | `backend/src/live/services/live-participant.service.ts:312-322` (`toSnapshotEntry`) |
| Backend `handleParticipantRoomJoin` is idempotent per socket | VERIFIED | `live.gateway.ts:239-240` (checks `participantRooms` Set) |
| Backend failed join emits `live.error`, NOT `participant:snapshot` | VERIFIED | `live.gateway.ts:258-260` |
| Frontend `useLiveSocket` registers `participant:snapshot` listener | VERIFIED | `apps/user/src/features/live/hooks/useLiveSocket.ts:167` |
| Frontend `useLiveSocket` emits `participant:room.join` on connect | VERIFIED | `useLiveSocket.ts:131` |
| Frontend `useLiveSocket` cleanup removes listeners individually via `socket.off()` | VERIFIED | `useLiveSocket.ts:173-175` |
| `LiveParticipantContext` throws when used outside provider | VERIFIED | `LiveParticipantContext.tsx:21-26` |
| `LiveParticipant.id` unused in live feature components | VERIFIED | Grep of `apps/user/src/features/live/` — zero references to `participant.id` |
| `LiveParticipantRole = 'host' \| 'guest' \| 'co-host' \| 'moderator'` | VERIFIED | `live.types.ts:127` |
| Reducer `SET_PARTICIPANTS` deduplicates by `publicId` | VERIFIED | `liveParticipantReducer.ts:68-81` |
| Route renders `LiveRoomPage` directly at `App.tsx:62` | VERIFIED | `App.tsx:62` |

### Unit test verification (complete)

| Suite | Result |
|-------|--------|
| `test/live-socket-integration.test.ts` (17 tests) | 17/17 PASS |
| Full frontend suite (`test/*.test.ts`) | 114/114 PASS, 24 suites |
| `npx tsc -b` (Stage 2C.2 files) | No errors in changed files |

---

## 2. What Remains a Known Limitation

### Limitation L01: Snapshot provenance cannot be established

| Detail | Explanation |
|--------|-------------|
| Snapshot payload fields | `sessionId`, `participants`, `activeParticipantCount`, `maxVideoParticipants`, `serverTime` |
| Missing metadata | No connection ID, socket ID, generation, or any provenance field |
| Consequence | Frontend cannot tell which socket connection a snapshot came from |
| Impact | A delayed snapshot from connection A can arrive after connection B is established and overwrite newer state |
| Mitigation | None possible without backend changes (out of scope) |
| Honest assessment | `snapshotAppliedRef` prevents double-apply within a connection but does NOT protect against cross-connection stale snapshots |

### Limitation L02: No real Socket.IO runtime verification

| Detail | Explanation |
|--------|-------------|
| Test environment | Node.js with mock socket objects |
| Missing | Real Socket.IO server connection, browser rendering, multi-instance Redis |
| Impact | Unit tests verify hook logic, not real-time event delivery |
| Deferral | Browser verification belongs to Stage 2C.7 |

### Limitation L03: `participant:joined` contract mismatch (CM-01)

| Detail | Explanation |
|--------|-------------|
| Backend V2 payload | `{ sessionId, participantId: <publicId value>, userId, role, isHost }` |
| Frontend interface expects | `{ sessionId, id, publicId, userId, role, mediaState, state, joinedAt, leftAt, isHost, ... }` |
| Mismatch | Field name `participantId` vs expected `publicId`; missing fields `id`, `mediaState`, `state`, `joinedAt`, `leftAt` |
| Impact | Blocks `upsertParticipant` wiring in Stage 2C.5 |
| Does NOT block | Stage 2C.3 (snapshot entries correctly use `publicId`) |

---

## 3. Can Snapshot Provenance Be Established?

**NO.** With the current event contract, snapshot provenance cannot be established.

| Evidence | Source |
|----------|--------|
| `LiveParticipantSnapshotPayload` has no connection/generation field | `useLiveSocket.ts:62-68` |
| Backend snapshot emission includes no connection metadata | `live.gateway.ts:250-257`, `live.gateway.ts:282-289` |
| Socket.io reconnection happens on same socket object (no new effect run) | `useLiveSocket.ts:207`, `useLiveSocket.ts:220` |
| No backend revision/version field exists | `live-participant.service.ts:312-322` (`toSnapshotEntry`) |

**Do not implement `connectionGenerationRef` for stale-snapshot rejection.** It cannot work without snapshot provenance metadata. This claim from the previous architecture is **retracted**.

---

## 4. Is the Proposed Frontend Lifecycle Safe Enough to Implement?

**CONDITIONALLY YES.** The lifecycle is safe to implement with the following honest assessment:

### Safe aspects

| Aspect | Safety |
|--------|--------|
| `snapshotAppliedRef` prevents double-apply within a connection | SAFE — verified logic |
| Snapshot guard resets on disconnect (new hook mount) | SAFE — new `useRef(false)` per effect run |
| Failed join does not mark snapshot as applied | SAFE — server emits `live.error`, not `participant:snapshot` |
| Invalid entries skipped, valid entries preserved | SAFE — mapping function handles per-entry validation |
| No `participant:snapshot.request` emission | SAFE — avoids duplicate snapshots |
| Provider wrapper does not break existing behavior | SAFE — `LiveParticipantProvider` only adds context value |

### Unsafe aspects (documented, accepted)

| Aspect | Risk | Acceptance rationale |
|--------|------|---------------------|
| Cross-connection stale snapshot overwrite | HIGH | Cannot be mitigated without backend changes; accepted as known limitation |
| `id: publicId` synthesis | LOW | Verified `LiveParticipant.id` unused in live components |
| Role cast from `string` to `LiveParticipantRole` | MEDIUM | Invalid roles skipped, not silently converted |

---

## 5. Exact Files Allowed to Change During Implementation

### Allowed to create

| File | Purpose |
|------|---------|
| `apps/user/src/features/live/pages/LiveParticipantRoom.tsx` | Wrapper component: `<LiveParticipantProvider><LiveRoomPage /></LiveParticipantProvider>` |

### Allowed to modify

| File | Allowed changes |
|------|-----------------|
| `apps/user/src/app/App.tsx` | Line 62: change route element from `<LiveRoomPage />` to `<LiveParticipantRoom />`; add import |
| `apps/user/src/features/live/pages/LiveRoomPage.tsx` | Add `onParticipantSnapshot` callback, `snapshotAppliedRef` (`useRef(false)`), snapshot mapping function; import `useLiveParticipant` and `LiveParticipantRole` |

### NOT allowed to change

| File | Reason |
|------|--------|
| `apps/user/src/features/live/hooks/useLiveSocket.ts` | Already has `participant:snapshot` listener; NO `participant:snapshot.request` emission; NO `connectionGenerationRef` |
| `apps/user/src/features/live/components/ParticipantList.tsx` | Context consumption deferred to 2C.4 |
| `apps/user/src/features/live/components/ParticipantTile.tsx` | Presentational; no changes needed |
| `apps/user/src/features/live/components/LayoutSelector.tsx` | Layout persistence deferred to 2C.5 |
| `apps/user/src/features/live/contexts/LiveParticipantContext.tsx` | Already complete (2C.1) |
| `apps/user/src/features/live/contexts/liveParticipantReducer.ts` | Already complete (2C.1) |
| `apps/user/src/features/live/types/live.types.ts` | Already has snapshot types (2C.1) |
| Any file under `backend/` | Read-only |
| Any migration or Docker file | Out of scope |
| `package.json` or dependency files | No new dependencies |

---

## 6. Conditions for Implementation Approval

| # | Condition | Verification method |
|---|-----------|---------------------|
| C1 | No `participant:snapshot.request` emission in `useLiveSocket.ts` | Code review — search for `'participant:snapshot.request'` |
| C2 | `snapshotAppliedRef` prevents double-apply within a connection | Unit test T05 |
| C3 | Snapshot guard resets on new connection | Unit test T06/T07 |
| C4 | `LiveParticipantRoom` wrapper wraps `LiveRoomPage` in provider | Code review — component hierarchy |
| C5 | Route at `App.tsx:62` uses `LiveParticipantRoom` | Code review — route config |
| C6 | Snapshot mapping validates role against `LiveParticipantRole` union | Unit test T03 |
| C7 | Invalid entries skipped, valid entries preserved | Unit test T04 |
| C8 | Viewer callbacks continue working alongside snapshot | Unit test T09 |
| C9 | No `connectionGenerationRef` for stale-snapshot rejection | Code review — confirm absent |
| C10 | `tsc -b` passes on changed files | Build command |
| C11 | Full test suite passes with no regressions | `node --test test/*.test.ts` |

---

## 7. Files Created/Modified in This Preflight Task

### Created

| File | Purpose |
|------|---------|
| `docs/live-multiguest/PHASE_2C_3_ARCHITECTURE_CORRECTION_REPORT.md` | Full correction analysis for Issues 1-4 |
| `docs/live-multiguest/PHASE_2C_3_PREFLIGHT_ARCHITECTURE.md` | Corrected architecture (Option B, auto-snapshot only) |
| `docs/live-multiguest/PHASE_2C_3_IMPLEMENTATION_CHECKLIST.md` | Corrected implementation checklist |
| `docs/live-multiguest/PHASE_2C_3_FINAL_PREFLIGHT_GATE.md` | This document — final verdict |

### Modified

| File | Change |
|------|--------|
| None | No application code modified in this task |

---

## 8. Approval Decision

**READY WITH CONDITIONS**

Phase 2C.3 may proceed to implementation subject to all 11 conditions (C1–C11) being met. The implementation must NOT:
- Emit `participant:snapshot.request`
- Implement `connectionGenerationRef` for stale-snapshot protection
- Modify `useLiveSocket.ts` beyond what already exists
- Modify any backend file
- Begin Stage 2C.4 or later

The known limitation L01 (snapshot provenance cannot be established) must be accepted as a permanent constraint unless backend changes are made in a future phase.
