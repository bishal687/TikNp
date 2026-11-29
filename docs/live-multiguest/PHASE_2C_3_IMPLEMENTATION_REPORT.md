# TIKNP LIVE Phase 2C.3 — Implementation Report

**Date:** 2026-11-27
**Stage:** 2C.3 — Snapshot and Reconnection Architecture (Frontend)
**Mode:** IMPLEMENTATION COMPLETE
**Verdict:** PASS

---

## Summary

Integrated `LiveParticipantContext` into the LIVE room route and implemented participant snapshot reconciliation with automatic backend snapshot emission, snapshot mapping/validation, reconnection guard, and failed-join handling. Zero backend changes.

---

## Files Created

| File | Purpose |
|------|---------|
| `apps/user/src/features/live/LiveParticipantRoom.tsx` | Wrapper component: `LiveParticipantProvider` → `LiveRoomPage` |
| `apps/user/src/features/live/utils/mapParticipantSnapshot.ts` | Pure `mapSnapshotEntry()` and `applySnapshot()` functions — backend snapshot entry → frontend `LiveParticipant`, with lifecycle guard and deduplication |
| `apps/user/test/live-snapshot-integration.test.ts` | 36 focused tests for snapshot mapping, lifecycle guard, guard persistence regression, and viewer preservation |

## Files Modified

| File | Change |
|------|--------|
| `apps/user/src/app/App.tsx:7` | Import changed from `LiveRoomPage` to `LiveParticipantRoom` |
| `apps/user/src/app/App.tsx:62` | Route element changed from `<LiveRoomPage />` to `<LiveParticipantRoom />` |
| `apps/user/src/features/live/pages/LiveRoomPage.tsx` | Snapshot integration: imports `applySnapshot` from `mapParticipantSnapshot.ts`, `onParticipantSnapshot` callback delegates to `applySnapshot` (guard checked), disconnect guard reset, `onError` handler |

---

## Provider Boundary

`LiveParticipantRoom.tsx` wraps `LiveRoomPage` inside `LiveParticipantProvider`:

```tsx
import { LiveParticipantProvider } from './contexts/LiveParticipantContext'
import { LiveRoomPage } from './pages/LiveRoomPage'

export function LiveParticipantRoom() {
  return (
    <LiveParticipantProvider>
      <LiveRoomPage />
    </LiveParticipantProvider>
  )
}
```

The `/live/:id` route at `App.tsx:62` now renders `LiveParticipantRoom` instead of `LiveRoomPage` directly. No second provider or unnecessary nesting.

---

## Snapshot Mapping

`mapSnapshotEntry()` (exported from `apps/user/src/features/live/utils/mapParticipantSnapshot.ts`) maps backend snapshot entries to frontend `LiveParticipant`:

| Backend field | Frontend mapping | Validation |
|--------------|-----------------|------------|
| `publicId` | `id` = `publicId`, `publicId` preserved | Non-empty string |
| `userId` | Preserved | Non-empty string |
| `role` | Preserved | Must be `host` \| `guest` \| `co-host` \| `moderator` |
| `mediaState` | Preserved | `null` or `{ video: boolean, audio: boolean }` |
| `state` | Preserved | Non-empty string |
| `isHost` | Preserved | Boolean |
| `joinedAt` | Preserved, `null` if missing/invalid | String or null |

- Backend sends NO `id` field — frontend synthesizes `id: publicId`
- Unknown roles are rejected, never silently converted to `guest`
- Invalid entries skipped without discarding valid entries
- Duplicate `publicId` deduplicated by reducer (first occurrence wins)
- Null/undefined/non-object input returns `null`

---

## Snapshot Application

`onParticipantSnapshot` callback delegates to `applySnapshot()` (exported from `apps/user/src/features/live/utils/mapParticipantSnapshot.ts`):

1. Validates payload shape (non-null object, `participants` is array)
2. Checks `snapshotAppliedRef.current` — if already applied on this connection, returns immediately (guard checked)
3. Maps and validates all entries via `mapSnapshotEntry()`; invalid entries skipped, valid entries preserved
4. Deduplicates by `publicId` (first valid occurrence wins)
5. Replaces participant state via `setParticipants(mapped)`
6. Synchronizes capacity via `setCapacity(maxVideoParticipants)` when provided
7. Sets `snapshotAppliedRef.current = true` only when `result.applied === true` — ignored duplicates and invalid payloads leave the guard unchanged

Invalid overall payload (non-object, non-array `participants`) does not replace state and does not mark the guard. A subsequent valid snapshot on the same connection can still be applied if guard is false (e.g., after reconnect reset).

Backend automatically emits `participant:snapshot` after successful `participant:room.join` (`live.gateway.ts:251-257`). No `participant:snapshot.request` emitted.

---

## Reconnection Guard

Ref-based guard (`snapshotAppliedRef`) prevents duplicate snapshot application within the same connection. The guard is **checked** in production via `applySnapshot()` before applying any snapshot:

| Scenario | Behavior |
|----------|----------|
| First valid snapshot on connection | Applied, guard set to true |
| Duplicate snapshot on same connection | Ignored — `applySnapshot` returns early when `snapshotAppliedRef.current === true` |
| Invalid snapshot payload | Guard NOT marked — early return before guard set |
| Failed participant-room join (`live.error: participant_join_failed`) | Guard NOT marked, snapshot callback not invoked |
| Socket disconnect | Guard explicitly reset to false |
| Socket reconnect (auto) | New snapshot can be applied |

Guard reset triggers on `connected` transitioning from `true` to `false` (actual disconnection), not on initial `false` (tracked via `everConnectedRef`).

**Known limitation:** Snapshot payloads carry no connection ID, generation, or revision metadata. Cross-connection stale-snapshot provenance cannot be established by frontend-only logic.

---

## Failed Join Handling

Backend `live.error` with `message: 'participant_join_failed'`:
- Does not invoke snapshot callback (backend emits `live.error`, not `participant:snapshot`)
- Does not mark snapshot guard as applied
- Does not clear existing participant state
- `onError` handler acknowledges the error without state mutation

---

## Scope Compliance

| Restriction | Status |
|-------------|--------|
| No backend files modified | PASS |
| No database migrations modified | PASS |
| `useLiveSocket.ts` not modified | PASS |
| `LiveParticipantContext.tsx` not modified | PASS |
| `liveParticipantReducer.ts` not modified | PASS |
| `live.types.ts` not modified | PASS |
| `ParticipantList.tsx` not modified | PASS |
| `ParticipantTile.tsx` not modified | PASS |
| `LayoutSelector.tsx` not modified | PASS |
| No new dependencies | PASS |
| No `participant:snapshot.request` emission | PASS |
| No `connectionGenerationRef` | PASS |
| No Phase 2C.4 work started | PASS |
