# TIKNP LIVE Phase 2C.3 — Architecture Correction Report (FINAL)

**Date:** 2026-11-27
**Stage:** 2C.3 — Snapshot and Reconnection Architecture
**Mode:** AUDIT AND DOCUMENTATION ONLY — no application code changes

---

## Executive Summary

This report corrects the previous Stage 2C.3 architecture. Two critical flaws were identified and fixed:

1. **`connectionGenerationRef` cannot establish snapshot provenance.** Snapshot payloads contain no connection ID, generation, or any provenance metadata. Socket.io reconnection happens on the same socket object without effect re-run. A `connectionGenerationRef` cannot reject stale snapshots from previous connections. This claim is **removed**.

2. **`participant:snapshot.request` must NOT be emitted.** Backend `handleParticipantRoomJoin` already emits `participant:snapshot` automatically. Emitting `snapshot.request` causes duplicate snapshots. This is **removed** from scope.

The corrected approach uses only `snapshotAppliedRef` (first snapshot per connection) with full acknowledgment that this does NOT protect against cross-connection stale snapshots.

---

## Issue 1 — Connection Generation Design: Truthful Findings

### Source files inspected
- `apps/user/src/features/live/hooks/useLiveSocket.ts`
- `apps/user/src/features/live/pages/LiveRoomPage.tsx`
- `apps/user/src/features/live/contexts/LiveParticipantContext.tsx`
- `backend/src/live/live.gateway.ts`

### 1. How the frontend detects a new socket connection

| Mechanism | File:Line | Detail |
|-----------|-----------|--------|
| `useEffect` execution | `useLiveSocket.ts:188` | Depends on `[sessionId]`; runs on mount and when `sessionId` changes |
| New Socket.IO socket | `useLiveSocket.ts:204` | `io(`${base}/live`, {...})` with `reconnection: true` |
| Socket `connect` event | `setupLiveSocketListeners.ts:127` | Fires on successful connection; handler emits join events |

### 2. How it detects disconnection

| Mechanism | File:Line | Detail |
|-----------|-----------|--------|
| Socket `disconnect` event | `setupLiveSocketListeners.ts:134-136` | Calls `setConnected(false)` |
| Socket `connect_error` event | `setupLiveSocketListeners.ts:138-144` | Calls `setConnected(false)` for auth/CORS errors |
| Cleanup function | `setupLiveSocketListeners.ts:169-178` | Calls `socket.disconnect()` and `setConnected(false)` |

### 3. Whether `LiveRoomPage` remains mounted during reconnection

**YES.** `useLiveSocket` is called at `LiveRoomPage.tsx:88`. Socket.io is configured with `reconnection: true` (`useLiveSocket.ts:207`), so on network loss, socket.io auto-reconnects on the same socket object. The React component does NOT unmount. The `useEffect` inside `useLiveSocket` does NOT re-run during reconnection because its dependency is `[sessionId]` only (`useLiveSocket.ts:220`), and `sessionId` does not change.

### 4. Whether the socket listener is registered once or recreated

**Once per socket object.** `setupLiveSocketListeners` is called once per socket (`useLiveSocket.ts:214`). The `on()` helper tracks `[event, handler]` pairs in a `registered` array (lines 121-124). On effect re-run (sessionId change), previous socket listeners are removed via `removeAllListeners()` + `disconnect()` (lines 198-200). On cleanup, each listener is removed individually via `socket.off(event, handler)` (lines 173-175).

### 5. How a snapshot is associated with the socket connection

**It is NOT associated.** The `LiveParticipantSnapshotPayload` interface (`useLiveSocket.ts:62-68`) has fields: `sessionId`, `participants`, `activeParticipantCount`, `maxVideoParticipants`, `serverTime`. There is NO connection ID, socket ID, generation, or any provenance metadata. The backend snapshot emission (`live.gateway.ts:250-257` and `live.gateway.ts:282-289`) also includes no connection identifier. The frontend cannot determine which socket connection a snapshot arrived on.

### 6. Whether an old snapshot can be delivered after a new connection is established

**YES.** Socket.io does not guarantee message ordering across separate connections. A `participant:snapshot` emitted by connection A could be delayed by the network and arrive after connection B is established. Since `handleParticipantRoomJoin` emits the snapshot synchronously after join (`live.gateway.ts:249-257`), the snapshot is sent immediately, but network delivery is asynchronous and unordered relative to subsequent connections.

### Conclusion: Connection generation tracking is NOT possible

A `connectionGenerationRef` cannot establish snapshot provenance because:
- Snapshots carry no connection identifier
- Socket.io reconnection happens on the same socket object (no new effect run, no new generation)
- There is no way to tag a snapshot with its originating connection

**Do NOT claim `connectionGenerationRef` provides stale-snapshot protection.** It does not. The previous architecture report's claim is **retracted**.

---

## Issue 2 — Truthful Snapshot Lifecycle

### Backend behavior (verified from source)

| Event | Handler | File:Line | Behavior |
|-------|---------|-----------|----------|
| `participant:room.join` | `handleParticipantRoomJoin` | `live.gateway.ts:234-261` | Idempotent per socket connection (checks `client.participantRooms` Set, line 239-240). On successful join, **always emits `participant:snapshot`** (lines 249-257). |
| `participant:snapshot.request` | `handleParticipantSnapshotRequest` | `live.gateway.ts:276-293` | Also emits `participant:snapshot`. Redundant if join already triggered one. |
| Failed join | `handleParticipantRoomJoin` catch | `live.gateway.ts:258-260` | Emits `live.error` with `message: 'participant_join_failed'`, NOT `participant:snapshot`. |

### Key findings

| Question | Answer | Evidence |
|----------|--------|----------|
| Does room join always produce a snapshot? | YES | `live.gateway.ts:249-257` — unconditional emission after successful join |
| Can explicit `snapshot.request` produce a duplicate? | YES | Both handlers independently emit `participant:snapshot`; emitting both consecutively causes two snapshots |
| Can responses arrive late or out of order? | YES | Socket.io does not guarantee cross-connection ordering |
| Can a snapshot overwrite participant events received after it was generated? | YES | `setParticipants()` replaces entire state |
| Is `serverTime` sufficient to order snapshots? | NO | ISO string, comparable but not monotonic; no revision/version field in backend |
| Reconnect while earlier snapshot in flight? | POSSIBLE | No way to detect or reject |
| Is `snapshot.request` needed on reconnect? | NO | New socket → new `participantRooms` Set → `handleParticipantRoomJoin` emits fresh snapshot |

### Corrected frontend lifecycle

```
1. Socket connects → connect event fires
2. Frontend emits: live.session.join { sessionId }
3. Frontend emits: participant:room.join { sessionId }
4. Server: handleParticipantRoomJoin → emits participant:snapshot (auto, always)
5. Frontend: participant:snapshot listener fires → onParticipantSnapshot(callback)
6. Frontend: applies snapshot ONCE per connection (snapshotAppliedRef guard)
7. Socket disconnects → reset snapshotAppliedRef
8. New connection (reconnect) → new participant:snapshot → apply again
```

### What the snapshot guard CAN and CANNOT do

| Can do | Cannot do |
|--------|-----------|
| Prevent applying a second snapshot during the same socket connection | Reject a delayed snapshot from a previous connection |
| Reset on disconnect so the next connection applies its snapshot | Distinguish old vs. current snapshot without provenance metadata |
| Skip snapshot application when join failed (server emits `live.error`, not `participant:snapshot`) | Guarantee stale-snapshot rejection across connections |

### Failed join handling

If `participant:room.join` fails:
- Server emits `live.error` with `message: 'participant_join_failed'` (`live.gateway.ts:259`)
- Frontend does NOT receive `participant:snapshot`
- Snapshot guard (`snapshotAppliedRef`) must NOT be marked as applied
- Frontend `onError` callback (`LiveWsEvents.onError`, `useLiveSocket.ts:75`) can handle this

### Do NOT emit `participant:snapshot.request`
- **Redundant:** `room.join` already triggers `participant:snapshot` automatically
- **Harmful:** Causes duplicate snapshots (both handlers emit independently)
- **Removed from scope:** Not part of Stage 2C.3 implementation

---

## Issue 3 — Correct Snapshot Mapping

### Pure mapping function (documentation only)

```
mapSnapshotEntry(entry: LiveParticipantSnapshotEntry): LiveParticipant | null
```

### Validation rules per field

| Field | Validation rule | Invalid action |
|-------|-----------------|----------------|
| `publicId` | Must be non-empty string | Skip entry |
| `userId` | Must be non-empty string | Skip entry |
| `role` | Must be one of `'host' \| 'guest' \| 'co-host' \| 'moderator'` | Skip entry — do NOT silently convert to `'guest'` |
| `mediaState` | Must be `{ video: boolean; audio: boolean }` or `null` | Skip entry if invalid |
| `state` | Must be non-empty string | Skip entry |
| `isHost` | Must be boolean | Skip entry |
| `joinedAt` | Must be string or null | Default to `null` if missing/invalid |
| `leftAt` | Not present in snapshot entries | Always map to `null` |
| `id` | Not present in snapshot entries | Synthesize from `publicId` |

### Entry-level behavior

| Scenario | Action |
|----------|--------|
| Entry missing `publicId` | Skip entry, continue with next entry |
| Entry has unknown role (e.g., `'admin'`) | Skip entry — do NOT convert to `'guest'` |
| Entry valid but missing `joinedAt` | Map with `joinedAt: null` |
| Entry has `mediaState: null` | Map with `mediaState: null` |
| Entry has `mediaState: { video: true, audio: false }` | Map as-is |

### Snapshot-level behavior

| Scenario | Action |
|----------|--------|
| Payload is not an object | Discard entire snapshot, no state change |
| `participants` is not an array | Discard entire snapshot, no state change |
| All entries invalid | Result: empty participants array (valid state change via reducer) |
| Some entries valid, some invalid | Map valid entries only; skip invalid ones |
| Duplicate `publicId` in snapshot | First occurrence wins (dedup handled by reducer `SET_PARTICIPANTS`) |

### Mapping output

```typescript
{
  id: entry.publicId,           // Synthesized from publicId — safe: LiveParticipant.id unused in live components
  publicId: entry.publicId,
  userId: entry.userId,
  role: validatedRole,          // Must match LiveParticipantRole: 'host' | 'guest' | 'co-host' | 'moderator'
  mediaState: entry.mediaState, // Preserved as-is (null or { video, audio })
  state: entry.state,
  joinedAt: entry.joinedAt ?? null,
  leftAt: null,                 // Not present in snapshot entries
  isHost: entry.isHost,
}
```

### `LiveParticipant.id` safety verification

Searched `apps/user/src/features/live/components/` and `apps/user/src/features/live/pages/LiveRoomPage.tsx` — `participant.id` is NOT referenced anywhere. The reducer uses `publicId` as the map key. All backend API calls use `publicId`. Assigning `id: publicId` is safe.

---

## Issue 4 — Correct and Expanded Test Requirements

### Required test cases

| ID | Test description | What it verifies |
|----|-----------------|------------------|
| T01 | Snapshot callback receives actual backend payload shape | `onParticipantSnapshot` called with `{ sessionId, participants[], activeParticipantCount, maxVideoParticipants, serverTime }` matching backend structure |
| T02 | Valid snapshot entries map correctly | Each valid entry → `LiveParticipant` with `id === publicId`, correct field mapping |
| T03 | Invalid role rejected safely | Entry with `role: 'admin'` skipped, NOT converted to `'guest'` |
| T04 | Malformed entry does not discard valid entries | Mixed valid/invalid entries → valid ones mapped, invalid skipped |
| T05 | Duplicate snapshots within one connection handled | Second snapshot ignored (snapshotAppliedRef guard) |
| T06 | Snapshot guard resets after disconnect | New connection applies fresh snapshot |
| T07 | New connection can apply fresh snapshot | After guard reset, snapshot applied again |
| T08 | Failed participant-room join does not mark snapshot as applied | `live.error` received, no `participant:snapshot`, guard not set |
| T09 | Viewer-count callbacks continue working | `onViewerCount` still invoked alongside snapshot callback |
| T10 | No explicit `participant:snapshot.request` emitted | `emit` never called with `'participant:snapshot.request'` |
| T11 | Test does not claim stale-snapshot protection | No assertion that old/delayed snapshots are rejected by provenance (cannot be verified) |

### Test design constraints

- Tests must use real event names: `participant:snapshot`, `participant:room.join`, `live.session.join`, `live.error`
- Tests must use real payload shapes matching `LiveParticipantSnapshotPayload`
- Tests must NOT claim `connectionGenerationRef` provides stale-snapshot protection
- Tests must NOT simulate actual socket.io reconnection (mock socket only)
- Tests must use mock socket objects, not real Socket.IO connections

---

## Files Expected to Change in Stage 2C.3

| File | Change |
|------|--------|
| `apps/user/src/features/live/pages/LiveParticipantRoom.tsx` | **NEW** — wrapper component rendering `<LiveParticipantProvider><LiveRoomPage /></LiveParticipantProvider>` |
| `apps/user/src/app/App.tsx:62` | Route element: `<LiveRoomPage />` → `<LiveParticipantRoom />`; add import |
| `apps/user/src/features/live/pages/LiveRoomPage.tsx` | Add `onParticipantSnapshot` callback, `snapshotAppliedRef`, snapshot mapping function |

### Files NOT Changed in Stage 2C.3

| File | Reason |
|------|--------|
| `useLiveSocket.ts` | Already has `participant:snapshot` listener (2C.2); no `snapshot.request` emission; no `connectionGenerationRef` |
| `ParticipantList.tsx` | Still uses local state; context consumption deferred to 2C.4 |
| `ParticipantTile.tsx` | Presentational; no changes needed |
| `LayoutSelector.tsx` | Layout persistence deferred to 2C.5 |
| `liveParticipantReducer.ts` | Already complete (Stage 2C.1) |
| `LiveParticipantContext.tsx` | Already complete (Stage 2C.1) |
| `live.types.ts` | Already has snapshot types (Stage 2C.1) |
| Any backend file | Read-only |

---

## Known Limitations (Truthful)

| Limitation | Impact | Mitigation |
|------------|--------|------------|
| Snapshot provenance cannot be established | High | Document limitation; no false claims of stale-snapshot protection |
| Delayed snapshot from previous connection can overwrite current state | High | `snapshotAppliedRef` prevents double-apply within a connection but NOT cross-connection stale snapshots |
| `participant:joined` contract mismatch (CM-01) | Blocks 2C.5 | Deferred to Stage 2C.5; does not block 2C.3 |
| No real Socket.IO runtime verification | Medium | Mock socket tests only; browser verification in Stage 2C.7 |
| Provider wrapper route change in `App.tsx` | Minimal | Single-line route change |

---

## Stage Boundaries

### IN Scope for 2C.3

- `LiveParticipantRoom.tsx` wrapper component
- `App.tsx` route change to use wrapper
- Snapshot callback integration in `LiveRoomPage.tsx`
- Snapshot mapping and validation function
- Snapshot lifecycle handling (guard, disconnect reset)
- Unit tests for snapshot lifecycle

### OUT of Scope for 2C.3

- `participant:snapshot.request` emission (NOT NEEDED — auto-snapshot on join)
- `connectionGenerationRef` for stale-snapshot rejection (CANNOT WORK)
- `participant:joined` → `upsertParticipant` (2C.4)
- `participant:left` → `removeParticipant` (2C.4)
- `participant:updated` context merge (2C.4)
- `participant:media-state` context merge (2C.4)
- `participant:role-changed` context merge (2C.4)
- `participant:capacity-reached` → `setCapacity` (2C.4)
- ParticipantList context consumption (2C.4)
- Layout persistence (2C.5)
- Host/guest controls (2C.6)
- Browser verification (2C.7)
- Backend changes (never)
- Database migrations (never)
- New dependencies (never)
