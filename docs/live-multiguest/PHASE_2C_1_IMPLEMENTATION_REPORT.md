# TIKNP LIVE Phase 2C.1 — Implementation Report

**Date:** 2026-11-27
**Stage:** 2C.1 — Shared Participant State and TypeScript Contracts
**Mode:** IMPLEMENTATION (Stage 2C.1 ONLY — no later stages started)

---

## 1. Files Created

| File | Purpose |
|------|---------|
| `apps/user/src/features/live/contexts/liveParticipantReducer.ts` | Pure reducer logic: state shape, actions, `validateCapacity`, `liveParticipantReducer`, `initialParticipantState` |
| `apps/user/src/features/live/contexts/LiveParticipantContext.tsx` | React Context, `LiveParticipantProvider`, `useLiveParticipant` hook |
| `apps/user/test/live-participant-context.test.ts` | Unit tests for reducer logic and capacity validation |

## 2. Files Modified

| File | Change |
|------|--------|
| `apps/user/src/features/live/types/live.types.ts` | Added `newlyCreated?`, `previousMediaState?`, `previousRole?` to `LiveParticipant`. Added `LiveParticipantSnapshotEntry` and `LiveParticipantSnapshot` interfaces. |

## 3. Participant Identifier Used as Context Key

**Key: `publicId`**

Evidence for this choice:
- Backend `ParticipantResponse` (`backend/src/live/dto/participant.dto.ts:32`): `publicId: string` — always present
- Backend `ParticipantSnapshotResponse.participants[]` (`participant.dto.ts:54`): `publicId: string` — always present in snapshot entries
- Backend entity `live_participants.public_id`: UUID with `gen_random_uuid()` default — always populated
- `publicId` is distinct from `id` (database internal ID) and `userId` (user identifier) — these are NOT interchangeable per the task requirement

**Identifier distinction confirmed:**
| Identifier | Meaning | Source |
|------------|---------|--------|
| `id` | Database internal participant ID | `ParticipantResponse.id` only (NOT in snapshot entries) |
| `publicId` | Participant public UUID | Both `ParticipantResponse` and snapshot entries |
| `userId` | User identifier | Both `ParticipantResponse` and snapshot entries |

## 4. Exact Type Changes

### `LiveParticipant` (extended, existing fields preserved)

| Field | Type | Change |
|-------|------|--------|
| `id` | `string` | Unchanged |
| `publicId` | `string` | Unchanged |
| `userId` | `string` | Unchanged |
| `role` | `LiveParticipantRole` | Unchanged |
| `mediaState` | `{ video: boolean; audio: boolean } \| null` | Unchanged |
| `state` | `string` | Unchanged |
| `joinedAt` | `string \| null` | Unchanged (optional) |
| `leftAt` | `string \| null` | Unchanged (optional) |
| `isHost` | `boolean` | Unchanged |
| `newlyCreated` | `boolean` | **ADDED** (optional) |
| `previousMediaState` | `{ video: boolean; audio: boolean } \| null` | **ADDED** (optional) |
| `previousRole` | `string` | **ADDED** (optional) |

### New Types

```ts
export interface LiveParticipantSnapshotEntry {
  publicId: string
  userId: string
  role: LiveParticipantRole
  mediaState: { video: boolean; audio: boolean } | null
  state: string
  joinedAt: string | null
  isHost: boolean
}

export interface LiveParticipantSnapshot {
  sessionId: string
  participants: LiveParticipantSnapshotEntry[]
  activeParticipantCount: number
  maxVideoParticipants: number
  serverTime: string
}
```

All existing types and exported names preserved. No `any` types introduced.

## 5. Context API and Behavior

### `LiveParticipantContextValue`

| Member | Type | Behavior |
|--------|------|----------|
| `participants` | `LiveParticipant[]` | Current participant list, sorted by `joinedAt` ascending (nulls last) |
| `capacity` | `number` | Current max video participants (1–16) |
| `upsertParticipant(participant)` | `(p: LiveParticipant) => void` | Inserts new or updates existing by `publicId`. No duplication. |
| `removeParticipant(publicId)` | `(id: string) => void` | Removes only the matching participant. No-op if not found. |
| `setParticipants(participants)` | `(ps: LiveParticipant[]) => void` | Full replacement. Deduplicates by `publicId`. Removes absent participants. |
| `setCapacity(capacity)` | `(n: number) => void` | Validates integer 1–16. Throws on invalid. |
| `clear()` | `() => void` | Resets to `participants: []`, `capacity: 16`. |

### Implementation Details

- **Map key:** `publicId` (verified consistent across backend response types)
- **Upsert:** Finds existing by `publicId`; updates in place if found, appends if not. Always re-sorts.
- **Remove:** `filter` by `publicId`; no-op if absent.
- **Snapshot replacement:** Deduplicates by `publicId` (first occurrence wins), then replaces entire collection. Sorts by `joinedAt` ascending.
- **Sorting:** `joinedAt` ascending (ISO strings compare lexicographically). Null `joinedAt` sorts to end.
- **Immutability:** No mutation of input state, arrays, or participant objects. Always creates new arrays.
- **Capacity validation:** `validateCapacity()` throws `Error` for non-integer or out-of-range (1–16) values.
- **Consumer hook:** `useLiveParticipant()` throws `Error('useLiveParticipant must be used within a LiveParticipantProvider')` when used outside provider.

### Provider Integration Boundary

The `LiveParticipantProvider` component wraps the LIVE room component tree. For Stage 2C.1, it is created but **not integrated** into `LiveRoomPage` or `useLiveSocket`. Integration is planned for Stage 2C.2+.

The provider is capable of wrapping the complete LIVE room component tree so every future consumer (`ParticipantList`, `ParticipantTile`, layout components) accesses the same state instance.

## 6. Backend/Frontend Contract Mismatches Discovered

| # | Mismatch | Detail |
|---|----------|--------|
| M01 | `joinedAt`/`leftAt` type | Backend: `Date \| null`. Frontend: `string \| null` (ISO string). Frontend types correctly reflect the serialized API format. |
| M02 | `role` type | Backend: `string`. Frontend: `LiveParticipantRole` union (`'host' \| 'guest' \| 'co-host' \| 'moderator'`). Frontend is more strict. |
| M03 | Snapshot participants are partial | Backend snapshot entries lack: `id`, `leftAt`, `newlyCreated`, `previousMediaState`, `previousRole`. Frontend `LiveParticipantSnapshotEntry` type reflects this (no `id`, `leftAt`). |
| M04 | `ParticipantResponse.id` not in snapshot | Backend `ParticipantResponse.id` exists but snapshot participants omit it. Frontend `LiveParticipantSnapshotEntry` has no `id` field. |

These mismatches are documented but do not block Stage 2C.1. They will be handled during Socket.IO integration (Stage 2C.2–2C.3) when mapping backend events to frontend state.

## 7. Known Limitations

| Limitation | Impact |
|------------|--------|
| No Socket.IO integration yet | Context exists but receives no real-time events. Integration begins in Stage 2C.2. |
| Not integrated into `LiveRoomPage` | Provider not yet mounted. Integration planned for Stage 2C.2+. |
| Hook-outside-provider error not browser-tested | Tested via reducer logic only. Runtime provider/consumer verification requires browser testing (Stage 2C.7). |
| Contract mismatches M01–M04 unresolved | Will be handled during event mapping in Stage 2C.2–2C.3. |

## 8. Verification Commands and Results

| Command | Result |
|---------|--------|
| `node --test test/live-participant-context.test.ts` | 20/20 PASS, exit 0 |
| `node --test test/*.test.ts` (full suite) | 97/97 PASS, 23 suites, exit 0 |
| `npx tsc -b` (TypeScript) | No errors in new/modified files. Pre-existing errors in unrelated files unchanged. |

**Not tested:** Browser runtime, provider/consumer integration, Socket.IO event handling.

## 9. Scope Compliance

Confirmed NOT done:
- No backend files modified
- No database entities or migrations modified
- `useLiveSocket.ts` not modified
- `ParticipantList.tsx` not modified
- `LiveRoomPage.tsx` not modified
- `LayoutSelector.tsx` not modified
- `ParticipantTile.tsx` not modified
- No Socket.IO listeners or emitters added
- No WHIP, WHEP, MediaMTX, viewer events, or chat changes
- No Stage 2C.2 or later started
- No new state-management library installed
- No mock data in application runtime code
