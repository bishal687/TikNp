# TIKNP LIVE Phase 2C.3 — Implementation Checklist (FINAL CORRECTION)

**Date:** 2026-11-27
**Stage:** 2C.3 — Snapshot and Reconnection Architecture
**Mode:** IMPLEMENTATION PLAN (no code modified yet)
**Verdict:** READY WITH CONDITIONS

---

## Pre-Implementation Checks (Complete Before Writing Code)

- [ ] Confirm `LiveRoomPage` route location: `App.tsx:62` — `<Route path="/live/:id" element={<LiveRoomPage />} />`
- [ ] Confirm `useEffect` in `useLiveSocket` depends on `[sessionId]` only (line 220) — socket.io auto-reconnects internally without effect re-run
- [ ] Confirm `setupLiveSocketListeners` registers listeners once per socket (lines 121-124, `registered` array)
- [ ] Confirm `useLiveSocket` cleanup removes listeners individually via `socket.off(event, handler)` (lines 173-175), NOT broad `removeAllListeners`
- [ ] Confirm `LiveParticipantContext` throws when `useLiveParticipant` called outside provider (lines 21-26)
- [ ] Confirm backend `handleParticipantRoomJoin` auto-emits `participant:snapshot` (lines 249-257) — NO `snapshot.request` needed
- [ ] Confirm snapshot payload has NO connection ID, generation, or provenance metadata (lines 250-257, 282-289)
- [ ] Confirm `LiveParticipant.id` unused in live feature components (verified via grep)
- [ ] Confirm `LiveParticipantRole = 'host' | 'guest' | 'co-host' | 'moderator'` (line 127)

---

## Issue 1 — Connection Generation Design: Findings

### How the frontend detects a new socket connection
| Mechanism | File:Line | Detail |
|-----------|-----------|--------|
| `useEffect` runs | `useLiveSocket.ts:188` | Depends on `[sessionId]`; runs on mount and session change |
| New socket created | `useLiveSocket.ts:204` | `io(`${base}/live`, {...})` |
| `connect` event | `setupLiveSocketListeners.ts:127` | Fires on successful socket.io connection |

### How it detects disconnection
| Mechanism | File:Line | Detail |
|-----------|-----------|--------|
| `disconnect` event | `setupLiveSocketListeners.ts:134` | Calls `setConnected(false)` |
| `connect_error` event | `setupLiveSocketListeners.ts:138` | Calls `setConnected(false)` for auth errors |
| Cleanup function | `setupLiveSocketListeners.ts:169` | Calls `socket.disconnect()`, `setConnected(false)` |

### Whether `LiveRoomPage` remains mounted during reconnection
**YES.** `useLiveSocket` is called at `LiveRoomPage.tsx:88`. Socket.io has `reconnection: true` (line 207), so on network loss, socket.io auto-reconnects on the same socket object without the component unmounting. The `connect` event fires again on the same socket. The `useEffect` does NOT re-run during reconnection (same `sessionId`).

### Whether listener is registered once or recreated
**Once per socket.** `setupLiveSocketListeners` is called once per socket (line 214). On effect re-run (sessionId change), previous socket's listeners are removed via `removeAllListeners()` + `disconnect()` (lines 198-200), then new socket with new listeners. Cleanup removes each listener individually via `socket.off(event, handler)` (lines 173-175).

### How a snapshot is associated with the socket connection
**It is NOT.** The snapshot payload (`LiveParticipantSnapshotPayload`) has fields: `sessionId`, `participants`, `activeParticipantCount`, `maxVideoParticipants`, `serverTime`. There is NO connection ID, generation, socket ID, or any provenance metadata. The frontend cannot tell which socket connection a snapshot came from.

### Whether an old snapshot can be delivered after a new connection is established
**YES.** Socket.io does not guarantee ordering across connections. A snapshot from connection A could be delayed and arrive after connection B is established. The backend emits snapshot immediately after join (line 250), but network delay can cause late delivery.

### Conclusion: Connection generation tracking is NOT possible
A `connectionGenerationRef` cannot establish snapshot provenance because:
- Snapshots carry no connection identifier
- Socket.io reconnection happens on the same socket object (no new effect run)
- There is no way to tag a snapshot with its originating connection

**Do NOT claim `connectionGenerationRef` provides stale-snapshot protection.** It does not.

---

## Issue 2 — Truthful Snapshot Lifecycle

### Backend behavior (verified)

| Event | Handler | Behavior |
|-------|---------|----------|
| `participant:room.join` | `handleParticipantRoomJoin` (`live.gateway.ts:234-261`) | Idempotent per socket (checks `participantRooms` Set, line 239-240). Always emits `participant:snapshot` after successful join (lines 249-257). |
| `participant:snapshot.request` | `handleParticipantSnapshotRequest` (`live.gateway.ts:276-293`) | Also emits `participant:snapshot`. Redundant if join already triggered one. |
| Failed join | `handleParticipantRoomJoin` catch (line 258-260) | Emits `live.error`, NOT `participant:snapshot`. |

### Frontend lifecycle (corrected)

```
1. Socket connects → connect event fires
2. Frontend emits: live.session.join { sessionId }
3. Frontend emits: participant:room.join { sessionId }
4. Server: handleParticipantRoomJoin → emits participant:snapshot (auto)
5. Frontend: participant:snapshot listener fires
6. Frontend: applies snapshot ONCE per connection
7. Socket disconnects → reset snapshot guard
8. New connection → new socket → new participant:snapshot → apply again
```

### What the guard CAN and CANNOT do

| Can do | Cannot do |
|--------|-----------|
| Prevent applying a second snapshot during the same connection | Reject a delayed snapshot from a previous connection |
| Reset on disconnect so next connection applies its snapshot | Distinguish old vs. current snapshot without provenance metadata |
| Skip snapshot if join failed (server emits `live.error`, not `participant:snapshot`) | Guarantee stale-snapshot rejection |

### Failed join handling

If `participant:room.join` fails:
- Server emits `live.error` with `message: 'participant_join_failed'` (line 259)
- Frontend does NOT receive `participant:snapshot`
- Snapshot guard should NOT be marked as applied (no snapshot received)
- Frontend `onError` callback can handle this (line 75, `LiveWsEvents.onError`)

### Do NOT emit `participant:snapshot.request`
- Redundant: `room.join` already triggers snapshot
- Causes duplicate snapshots (both handlers emit independently)
- Removed from scope

---

## Issue 3 — Pure Mapping Function

### Proposed mapping function (documentation only)

```
mapSnapshotEntry(entry: LiveParticipantSnapshotEntry): LiveParticipant | null

Input:  LiveParticipantSnapshotEntry { publicId, userId, role, mediaState, state, joinedAt, isHost }
Output: LiveParticipant | null
```

### Validation rules

| Field | Validation | Invalid action |
|-------|-----------|----------------|
| `publicId` | Must be non-empty string | Skip entry |
| `userId` | Must be non-empty string | Skip entry |
| `role` | Must be one of `'host' | 'guest' | 'co-host' | 'moderator'` | Skip entry (do NOT convert to 'guest') |
| `mediaState` | Must be `{ video: boolean; audio: boolean }` or `null` | Skip entry if invalid object |
| `state` | Must be non-empty string | Skip entry |
| `isHost` | Must be boolean | Skip entry |
| `joinedAt` | Must be string or null | Default to null if missing/invalid |
| `leftAt` | Not in snapshot entries | Always null |

### Entry-level behavior

| Scenario | Action |
|----------|--------|
| Entry missing `publicId` | Skip entry, continue with next |
| Entry has unknown role (e.g., `'admin'`) | Skip entry, do NOT convert to `'guest'` |
| Entry has valid fields but missing `joinedAt` | Map with `joinedAt: null` |
| Entry has `mediaState: null` | Map with `mediaState: null` |
| Entry has `mediaState: { video: true, audio: false }` | Map as-is |

### Snapshot-level behavior

| Scenario | Action |
|----------|--------|
| Payload is not an object | Discard entire snapshot, no state change |
| `participants` is not an array | Discard entire snapshot, no state change |
| All entries invalid | Result: empty participants array (valid state change) |
| Some entries valid, some invalid | Map valid entries only, skip invalid ones |
| Duplicate `publicId` in snapshot | First occurrence wins (dedup in reducer) |

### Mapping output

```typescript
{
  id: entry.publicId,           // Synthesized from publicId (safe: id unused in live components)
  publicId: entry.publicId,
  userId: entry.userId,
  role: validatedRole,          // Must match LiveParticipantRole union
  mediaState: entry.mediaState, // Preserved as-is (null or {video, audio})
  state: entry.state,
  joinedAt: entry.joinedAt ?? null,
  leftAt: null,                 // Not in snapshot entries
  isHost: entry.isHost,
}
```

---

## Issue 4 — Expanded Test Requirements

### Required test cases

| ID | Test | What it verifies |
|----|------|------------------|
| T01 | Snapshot callback receives actual backend payload shape | `onParticipantSnapshot` called with `{ sessionId, participants, activeParticipantCount, maxVideoParticipants, serverTime }` |
| T02 | Valid snapshot entries map correctly | Each entry → `LiveParticipant` with `id === publicId`, correct fields |
| T03 | Invalid role rejected safely | Entry with `role: 'admin'` skipped, not converted to `'guest'` |
| T04 | Malformed entry does not discard valid entries | Mixed valid/invalid entries → valid ones mapped, invalid skipped |
| T05 | Duplicate snapshots within one connection handled | Second snapshot ignored (guard) |
| T06 | Snapshot guard resets after disconnect | New connection applies fresh snapshot |
| T07 | New connection can apply fresh snapshot | After reset, snapshot applied again |
| T08 | Failed participant-room join does not mark snapshot as applied | `live.error` received, no `participant:snapshot`, guard not set |
| T09 | Viewer-count callbacks continue working | `onViewerCount` still invoked alongside snapshot |
| T10 | No explicit `participant:snapshot.request` emitted | `emit` never called with `'participant:snapshot.request'` |
| T11 | Test does not claim stale-snapshot protection | No assertion that old snapshots are rejected by provenance |

### Test design constraints

- Tests must use real event names: `participant:snapshot`, `participant:room.join`, `live.session.join`, `live.error`
- Tests must use real payload shapes matching `LiveParticipantSnapshotPayload`
- Tests must NOT claim `connectionGenerationRef` provides stale-snapshot protection (it cannot, per Issue 1)
- Tests must NOT simulate actual socket.io reconnection (mock socket only)

---

## Implementation Steps (In Order)

### Step 1: Create `LiveParticipantRoom.tsx` wrapper component

**File:** `apps/user/src/features/live/pages/LiveParticipantRoom.tsx` (NEW)

```tsx
import { LiveParticipantProvider } from '../contexts/LiveParticipantContext'
import { LiveRoomPage } from './LiveRoomPage'

export function LiveParticipantRoom() {
  return (
    <LiveParticipantProvider>
      <LiveRoomPage />
    </LiveParticipantProvider>
  )
}
```

### Step 2: Update route to use wrapper

**File:** `apps/user/src/app/App.tsx:62`

**Change:**
```tsx
<Route path="/live/:id" element={<LiveParticipantRoom />} />
```

Add import: `import { LiveParticipantRoom } from '../features/live/pages/LiveParticipantRoom'`

### Step 3: Add `onParticipantSnapshot` callback to `LiveRoomPage.tsx`

**File:** `apps/user/src/features/live/pages/LiveRoomPage.tsx`

**Changes:**
1. Import `useLiveParticipant` from contexts, `LiveParticipantRole` from types
2. Call `useLiveParticipant()` to get `setParticipants` and `setCapacity`
3. Add `snapshotAppliedRef` (`useRef(false)`) for snapshot-once-per-connection guard
4. Add `onParticipantSnapshot` callback to `useLiveSocket` events
5. Mapping function: validate each entry, skip invalid ones, synthesize `id` from `publicId`

**Key design decision:** Do NOT add `connectionGenerationRef` for stale-snapshot rejection — it cannot work without snapshot provenance metadata. The `snapshotAppliedRef` guard prevents double-apply within a connection but does NOT protect against delayed snapshots from previous connections.

---

## Definition of Done

| Criterion | Status |
|-----------|--------|
| `LiveParticipantRoom.tsx` wrapper created | ☐ |
| Route at `App.tsx:62` updated to `LiveParticipantRoom` | ☐ |
| `onParticipantSnapshot` callback wired to `useLiveParticipant().setParticipants()` + `setCapacity()` | ☐ |
| `snapshotAppliedRef` guard (first snapshot per connection only) | ☐ |
| Snapshot mapping function with validation | ☐ |
| Unit tests for all 11 test cases pass | ☐ |
| `tsc -b` no errors in changed files | ☐ |
| Full test suite passes with no regressions | ☐ |
| No backend, migration, or dependency changes | ☐ |
| No Stage 2C.4+ work started | ☐ |

---

## What Must NOT Change in Stage 2C.3

| Item | Reason |
|------|--------|
| Backend DTOs, entities, controllers, gateway | Read-only |
| `useLiveSocket.ts` — adding `participant:snapshot.request` | NOT NEEDED — auto-snapshot on join covers all cases |
| `connectionGenerationRef` for stale-snapshot rejection | Cannot work without snapshot provenance metadata |
| `ParticipantList.tsx` local state | Context consumption deferred to 2C.4 |
| `ParticipantTile.tsx` | Presentational; no changes needed |
| `LayoutSelector.tsx` | Layout persistence deferred to 2C.5 |
| `liveParticipantReducer.ts` | Already complete (Stage 2C.1) |
| `LiveParticipantContext.tsx` | Already complete (Stage 2C.1) |
| `live.types.ts` | Already has snapshot types (Stage 2C.1) |
| Chat socket (`/chat` namespace) | Separate concern |
| WHIP/WHEP/MediaMTX integration | Out of scope for 2C.3 |
| `participant:joined`/`left`/`updated`/`media-state`/`role-changed`/`capacity-reached` context wiring | Deferred to 2C.4 |

---

## Risks and Limitations (Truthful)

| Risk | Impact | Mitigation |
|------|--------|------------|
| Snapshot provenance cannot be established | High | Document limitation; no false claims of stale-snapshot protection |
| Delayed snapshot from previous connection can overwrite current state | High | `snapshotAppliedRef` prevents double-apply per connection but NOT cross-connection stale snapshots |
| `participant:joined` contract mismatch (CM-01) | Blocks 2C.5 | Deferred to Stage 2C.5; does not block 2C.3 |
| No real Socket.IO runtime verification | Medium | Mock socket tests only; browser verification in Stage 2C.7 |
