# TIKNP LIVE Phase 2C.3 — Preflight Architecture (CORRECTED)

**Date:** 2026-11-27
**Stage:** 2C.3 — Snapshot and Reconnection Architecture (Frontend)
**Mode:** AUDIT ONLY — no application code modified
**Supersedes:** Previous PHASE_2C_3_PREFLIGHT_ARCHITECTURE.md (Option B with explicit snapshot.request)

---

## Executive Summary

**Corrected architecture:** Option B — Snapshot callback boundary with `LiveParticipantRoom` wrapper around `LiveRoomPage`. **Critical correction:** Do NOT emit `participant:snapshot.request` — backend `handleParticipantRoomJoin` already emits `participant:snapshot` automatically. Relying on auto-snapshot avoids duplicate emissions.

**Verdict:** READY WITH CONDITIONS

---

## 1. Component/Provider Hierarchy

### Current (Pre-2C.3)

```
BrowserRouter (App.tsx)
└── Routes
    └── Route path="/live/:id" element={<LiveRoomPage />}        [App.tsx:62]
        └── LiveRoomPage (page)
            ├── useLiveSocket(id, { ... })                        [line 88]
            └── ParticipantList (line 462-468)
                └── Own local state (NOT shared context)
```

### Target (Post-2C.3)

```
BrowserRouter (App.tsx)
└── Routes
    └── Route path="/live/:id" element={<LiveParticipantRoom />}   [CHANGED]
        └── LiveParticipantRoom (NEW wrapper)
            └── LiveParticipantProvider (contexts/LiveParticipantContext.tsx:29)
                └── LiveRoomPage (page)
                    ├── useLiveSocket(id, { ..., onParticipantSnapshot })
                    │   └── Socket connection; listener registered (2C.2)
                    └── ParticipantList (still local state — 2C.4)
```

---

## 2. Socket Hook Lifecycle (Unchanged from 2C.2)

### Connection Flow

| Step | Timing | Action | File:Line |
|------|--------|--------|-----------|
| 1 | Hook mount | `useEffect` runs | `useLiveSocket.ts:188` |
| 2 | Socket creation | `io(`${base}/live`, {...})` | `useLiveSocket.ts:204` |
| 3 | Listener registration | `setupLiveSocketListeners()` | `useLiveSocket.ts:214` |
| 4 | Socket connect | `connect` event fires | — |
| 5 | Room join | `socket.emit('live.session.join', { sessionId })` | `useLiveSocket.ts:130` |
| 6 | Participant room join | `socket.emit('participant:room.join', { sessionId })` | `useLiveSocket.ts:131` |
| 7 | **Auto-snapshot** | Server emits `participant:snapshot` after join | `live.gateway.ts:249-257` |
| 8 | Connected state | `setConnected(true)` | `useLiveSocket.ts:129` |

### Reconnection Flow

| Step | Timing | Action |
|------|--------|--------|
| 1 | Network loss | Socket.io `disconnect` event fires |
| 2 | Auto-reconnect | Socket.io attempts reconnection (5 attempts, 1s delay) |
| 3 | Reconnected | Socket.io `connect` event fires again |
| 4 | Re-join | `connect` handler re-emits `live.session.join` + `participant:room.join` |
| 5 | **Auto-snapshot** | New server socket → new `participantRooms` Set → fresh snapshot emitted |
| 6 | Connected state | `setConnected(true)` |

### What Changed from Previous Plan

| Item | Previous Plan | Corrected Plan | Reason |
|------|-------------|----------------|--------|
| `participant:snapshot.request` emission | YES — on connect after join | **NO — removed** | Backend auto-snapshot on join covers all cases; explicit request causes duplicates |
| Snapshot source | `snapshot.request` | Auto-snapshot from `room.join` | `handleParticipantRoomJoin` always emits snapshot (line 249-257) |

---

## 3. Backend Snapshot-on-Join Behavior (Verified)

**File:** `backend/src/live/live.gateway.ts:234-261`

| Line | Behavior |
|------|----------|
| 237-240 | Idempotent: returns early if already in participant room (no duplicate snapshot on same socket) |
| 244 | Session existence + authorization check |
| 246 | `client.join('live:participants:${sessionId}')` |
| 247 | `client.participantRooms.add(sessionId)` |
| 249-257 | **Unconditional `participant:snapshot` emission** with `getSnapshot()` result |

**File:** `backend/src/live/live.gateway.ts:276-293`

| Line | Behavior |
|------|----------|
| 281-289 | `handleParticipantSnapshotRequest` also emits `participant:snapshot` |

### Key Findings

| Question | Answer | Evidence |
|----------|--------|----------|
| Does room join always produce a snapshot? | YES | `live.gateway.ts:249-257` |
| Can explicit `snapshot.request` produce duplicate? | YES | Both handlers independently emit `participant:snapshot` |
| Can responses arrive late/out of order? | YES | Socket.IO doesn't guarantee cross-event ordering |
| Can snapshot overwrite newer participant events? | YES | `setParticipants()` replaces entire state |
| Is `serverTime` sufficient for ordering? | PARTIALLY | ISO string comparable; no monotonic revision field |
| Reconnect while earlier snapshot in flight? | POSSIBLE | Needs connection-generation tracking |
| Is `snapshot.request` needed on reconnect? | NO | New socket connection → new `participantRooms` Set → auto-snapshot emitted |

---

## 4. Recommended Strategy: Auto-Snapshot Only

### Emission Strategy

| Event | Emit? | Reason |
|-------|-------|--------|
| `participant:room.join` | YES (already in 2C.2) | Triggers server auto-snapshot |
| `participant:snapshot.request` | **NO** | Redundant; causes duplicate snapshots |

### Stale-Event Protection (Two Layers)

| Layer | Mechanism | Purpose |
|-------|-----------|---------|
| 1 | `connectionGenerationRef` — incremented on each new connection | Rejects snapshots from previous connections that arrive late |
| 2 | `snapshotAppliedRef` — boolean, reset on new connection | Only first snapshot per connection is applied |

### Data Flow

```
1. Socket connects → connect handler fires
2. Emit live.session.join { sessionId }
3. Emit participant:room.join { sessionId }
4. Server handleParticipantRoomJoin → emits participant:snapshot (auto)
5. Frontend participant:snapshot listener → onParticipantSnapshot(payload)
6. LiveRoomPage callback: check generation, check snapshotAppliedRef, then setParticipants() + setCapacity()
7. Reducer SET_PARTICIPANTS: deduplicates by publicId, sorts by joinedAt
```

---

## 5. Snapshot Mapping: Backend Entry → Frontend LiveParticipant

### Backend Snapshot Entry (`live-participant.service.ts:312-322`)

```typescript
{ publicId, userId, role, mediaState, state, joinedAt, isHost }
```
Missing: `id`, `leftAt`, `newlyCreated`, `previousMediaState`, `previousRole`

### Frontend Type (`live.types.ts:129-142`)

Required: `id, publicId, userId, role, mediaState, state, joinedAt?, leftAt?, isHost`

### `LiveParticipant.id` Usage Verification

**Searched `apps/user/src/features/live/` — `participant.id` is NOT referenced anywhere:**

| Component | Uses `.id`? | Fields used |
|-----------|------------|-------------|
| `ParticipantTile.tsx` | NO | `publicId, userId, role, mediaState, state, isHost` |
| `ParticipantList.tsx` | NO | `publicId` (key), `userId, isHost, role` |
| `LiveRoomPage.tsx` | NO | — |
| `LiveParticipantContext.tsx` | NO | Passes through only |
| `liveParticipantReducer.ts` | NO | Uses `publicId` as map key |

### Mapping

```typescript
{
  id: entry.publicId,        // SAFE: id unused in live components; publicId unique
  publicId: entry.publicId,
  userId: entry.userId,
  role: entry.role as LiveParticipantRole,  // Cast with validation
  mediaState: entry.mediaState,
  state: entry.state,
  joinedAt: entry.joinedAt,
  leftAt: null,              // Not in snapshot entries
  isHost: entry.isHost,
}
```

---

## 6. Files Expected to Change in Stage 2C.3

| File | Change |
|------|--------|
| `apps/user/src/features/live/pages/LiveParticipantRoom.tsx` | **NEW** — wrapper component rendering `<LiveParticipantProvider><LiveRoomPage /></LiveParticipantProvider>` |
| `apps/user/src/app/App.tsx:62` | Route element: `<LiveRoomPage />` → `<LiveParticipantRoom />` |
| `apps/user/src/features/live/pages/LiveRoomPage.tsx` | Add `onParticipantSnapshot` callback, `snapshotAppliedRef`, `connectionGenerationRef`, snapshot mapping |

### Files NOT Changed

| File | Reason |
|------|--------|
| `useLiveSocket.ts` | Already has `participant:snapshot` listener (2C.2); no `snapshot.request` emission |
| `ParticipantList.tsx` | Local state; context consumption deferred to 2C.4 |
| `ParticipantTile.tsx` | Presentational; no changes |
| `LayoutSelector.tsx` | Layout persistence deferred to 2C.5 |
| `liveParticipantReducer.ts` | Already has `SET_PARTICIPANTS` with dedup (2C.1) |
| `LiveParticipantContext.tsx` | Already complete (2C.1) |
| `live.types.ts` | Already has snapshot types (2C.1) |
| Any backend file | Read-only |

---

## 7. Implementation Sequence

1. Create `LiveParticipantRoom.tsx` wrapper component
2. Update `App.tsx:62` route to use `LiveParticipantRoom`
3. Add `onParticipantSnapshot` callback to `LiveRoomPage` — map entries, call `setParticipants()` + `setCapacity()`
4. Add `snapshotAppliedRef` — first snapshot per connection only
5. Add `connectionGenerationRef` — reject late snapshots from previous connections
6. Write unit tests for snapshot mapping, guard, generation tracking
7. Run `tsc -b` and full test suite
8. Get approval before Stage 2C.4

---

## 8. Test Cases Required

| ID | Test | Acceptance |
|----|------|------------|
| T01 | `participant:snapshot` invokes `onParticipantSnapshot` callback | Callback receives full payload |
| T02 | Snapshot entries mapped to `LiveParticipant[]` with `id` from `publicId` | Each mapped participant has `id === publicId` |
| T03 | Snapshot-once-per-connection guard: second snapshot ignored | `setParticipants` called only once for two snapshots |
| T04 | Snapshot guard resets on new connection | After reconnect simulation, new snapshot applied |
| T05 | Connection generation tracking rejects late snapshot from previous connection | Snapshot with old generation not applied |
| T06 | Viewer callbacks still work alongside snapshot callback | `onViewerCount` still invoked |
| T07 | No `participant:snapshot.request` emission (auto-snapshot only) | `emit` not called with `participant:snapshot.request` |

---

## 9. Scope Boundaries

### IN Scope for 2C.3

- Provider wrapper (`LiveParticipantRoom`)
- Route update (`App.tsx`)
- Snapshot callback wiring in `LiveRoomPage`
- Snapshot mapping (entries → `LiveParticipant[]`)
- Snapshot reconciliation (`setParticipants` + `setCapacity`)
- Stale-event protection (`snapshotAppliedRef` + `connectionGenerationRef`)
- Initial connection and reconnect snapshot recovery
- Unit tests for snapshot lifecycle

### OUT of Scope for 2C.3

- `participant:room.join` emission (already in 2C.2)
- `participant:snapshot.request` emission (NOT NEEDED — auto-snapshot covers it)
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

---

## 10. Known Limitations

| Limitation | Impact | Mitigation |
|------------|--------|------------|
| No monotonic revision/version in backend snapshot | Cannot do server-side ordering | Frontend generation guard + snapshot-once-per-connection |
| `participant:joined` contract mismatch (CM-01) | Blocks `upsertParticipant` wiring | Deferred to Stage 2C.5; does not block 2C.3 |
| Snapshot entries lack `id`, `leftAt` | `id` synthesized from `publicId`; `leftAt` set to `null` | Safe — `id` unused in live components (verified) |
| No real Socket.IO runtime verification | Tests use mock socket | Documented; browser verification in Stage 2C.7 |
| Route change in `App.tsx` | Single-line change | Minimal disruption |

---

## Final Verdict: READY WITH CONDITIONS

Conditions:
1. **Do NOT emit `participant:snapshot.request`** — auto-snapshot on join covers all cases
2. **Use `connectionGenerationRef` + `snapshotAppliedRef`** — two-layer stale-event defense
3. **Create `LiveParticipantRoom` wrapper** — provider must be ancestor of `LiveRoomPage`
4. **Change route at `App.tsx:62`** — point to `LiveParticipantRoom`
5. **Synthesize `id` from `publicId`** — safe; `LiveParticipant.id` unused in live components
6. **No backend changes** — read-only
