# TIKNP LIVE Phase 2C — Reconnection and State Audit

**Date:** 2026-11-27
**Phase:** 2C — Real-Time Multi-Guest LIVE Participant Synchronization (Frontend)
**Mode:** STRICT AUDIT ONLY — no application code modified
**Scope:** Socket reconnection, participant state reconciliation, session termination handling

---

## Socket Connection Lifecycle

### Current Socket Behavior (`useLiveSocket.ts`)

| Aspect | Detail |
|--------|--------|
| Connection | `io(`${base}/live`, { auth: { token }, transports: ['websocket', 'polling'], reconnection: true, reconnectionAttempts: 5, reconnectionDelay: 1000, timeout: 10000 })` |
| Reconnection | Socket.IO built-in reconnection (5 attempts, 1s delay) |
| Auth on reconnect | Token re-sent via `auth` on each connection attempt |
| Connect handler | Emits `live.session.join` on connect |
| Disconnect handler | Sets `connected = false` |
| connect_error | Disables reconnection for auth/CORS errors |
| Cleanup | Emits `live.session.leave`, `removeAllListeners`, `disconnect` |

### R01 — No Participant Room Re-Join on Reconnect (CRITICAL GAP)

| Aspect | Detail |
|--------|--------|
| File | `useLiveSocket.ts:56-91` |
| Existing behavior | On `connect`, only emits `live.session.join`. No `participant:room.join` emission. |
| Required behavior | On reconnect, re-join participant room and request snapshot. |
| Severity | CRITICAL |
| Risk | After reconnect, frontend misses all participant events that occurred during disconnect. Stale participant list. |
| Recommended correction | Add `participant:room.join` emission in connect handler; optionally emit `participant:snapshot.request`. |

### R02 — Snapshot Request on Reconnect Missing (CRITICAL GAP)

| Aspect | Detail |
|--------|--------|
| File | `useLiveSocket.ts` |
| Existing behavior | No `participant:snapshot.request` emission anywhere. |
| Required behavior | On reconnect (or participant room re-join), request snapshot to reconcile missed events. |
| Severity | CRITICAL |
| Risk | Events missed during disconnect are never recovered. Participant list diverges from server. |
| Recommended correction | Emit `participant:snapshot.request` after joining participant room on reconnect. |

---

## Participant State Reconciliation

### R03 — No Participant State Source of Truth (CRITICAL GAP)

| Aspect | Detail |
|--------|--------|
| File | `ParticipantList.tsx:32` (`useState<LiveParticipant[]>([])`) |
| Existing behavior | Local state only, loaded once via REST on mount. No shared state, no reconciliation logic. |
| Required behavior | Shared participant state that can be updated by socket events and reconciled via snapshot. |
| Severity | CRITICAL |
| Risk | No way to detect or correct missed/duplicate events. |
| Recommended correction | Introduce shared state (React context) with snapshot-based reconciliation. |

### R04 — No Duplicate Participant Detection (Gap)

| Aspect | Detail |
|--------|--------|
| File | `ParticipantList.tsx` |
| Existing behavior | `setParticipants(data.participants)` replaces entire array. No dedup by `publicId`. |
| Required behavior | On snapshot or joined events, check if participant `publicId` already exists before adding. |
| Severity | MEDIUM |
| Risk | Duplicate entries if `participant:joined` fires for already-present participant. |
| Recommended correction | Merge by `publicId`; upsert pattern. |

### R05 — No Event Sequencing / Ordering (Gap)

| Aspect | Detail |
|--------|--------|
| File | `ParticipantList.tsx` |
| Existing behavior | Socket events (when added) would be applied in arrival order. No sequence numbers, no last-event tracking. |
| Required behavior | Consider event ordering for rapid join/leave cycles. |
| Severity | MEDIUM |
| Risk | Out-of-order events could show wrong state (e.g., leave before join applied). |
| Recommended correction | Simple upsert by `publicId` handles most cases; snapshot reconciliation as backstop. |

### R06 — Stale REST Refetch After Socket Update (Risk)

| Aspect | Detail |
|--------|--------|
| File | `ParticipantList.tsx:56-75` |
| Existing behavior | `handleRemove` and `handleToggleMedia` call API then `refresh()` (full REST refetch). |
| Required behavior | After socket state established, avoid `refresh()` overwriting newer socket data. |
| Severity | MEDIUM |
| Risk | Rapid actions could revert socket-updated state to older REST snapshot. |
| Recommended correction | Optimistic updates + socket event application; use REST refresh only on reconnect/reconciliation. |

---

## Session Termination Handling

### R07 — Session End Detection (Implemented for Viewer)

| Aspect | Detail |
|--------|--------|
| File | `LiveRoomPage.tsx:230-241` |
| Existing behavior | When `session.status` is ENDED/FAILED/CANCELLED: stops playback, sets phase to ended, clears stats timer. |
| Missing | Does NOT clear participant state. Does NOT leave participant room. |
| Required behavior | On session end: clear participant state, leave participant room, stop all participant-related activity. |
| Severity | MEDIUM |
| Risk | Stale participant list displayed after session ends. |
| Recommended correction | Add participant state cleanup in session-ended effect. |

### R08 — Socket Disconnect on Session End (Partial)

| Aspect | Detail |
|--------|--------|
| File | `useLiveSocket.ts:85-91` |
| Existing behavior | Cleanup emits `live.session.leave` and disconnects. |
| Missing | No `participant:room.leave` emission. |
| Required behavior | Emit `participant:room.leave` before disconnect. |
| Severity | MEDIUM |
| Risk | Server-side room cleanup handles disconnect, but explicit leave is cleaner. |
| Recommended correction | Add `participant:room.leave` to cleanup. |

---

## State Sources of Truth — Analysis

### Candidate 1: `ParticipantList` local state (Current)

| Pros | Cons |
|------|------|
| Simple, contained | Not accessible to other components |
| REST-based, straightforward | No socket integration |
| | No reconciliation |
| | No sharing |

**Verdict:** Insufficient for Phase 2C.

### Candidate 2: React Context at `LiveRoomPage` level

| Pros | Cons |
|------|------|
| Shared by `ParticipantList`, `ParticipantTile`, layout components | Requires new context file |
| Socket events update single source | Slightly more boilerplate |
| Snapshot reconciliation centralized | |
| No new library needed | |

**Verdict:** Recommended. Use `useState`/`useReducer` + `createContext`. No new state library.

### Candidate 3: External state library (Zustand, Redux, etc.)

| Pros | Cons |
|------|------|
| Robust, dev tools | Violates "do not introduce new state-management library unless genuinely required" |
| | Overkill for this scope |

**Verdict:** Not required. React context sufficient.

---

## Reconnection Flow (Required, Not Implemented)

```
1. Socket disconnects (network loss)
2. Socket.IO auto-reconnects (5 attempts, 1s delay)
3. On 'connect': emit live.session.join (existing)
4. On 'connect': emit participant:room.join { sessionId } (MISSING)
5. Server: joins room, emits participant:snapshot to client
6. Frontend: apply snapshot, reconcile with local state (upsert by publicId)
7. Resume listening to participant events
```

---

## Snapshots: Missing, Stale, Duplicated Participants

| Scenario | Detection | Correction |
|----------|-----------|------------|
| Participant joined while disconnected | Snapshot contains participant not in local state | Add from snapshot |
| Participant left while disconnected | Local state has participant not in snapshot | Remove from local state |
| Participant media changed while disconnected | Snapshot has different mediaState | Update from snapshot |
| Duplicate participant in local state | Two entries with same publicId | Dedup, keep latest joinedAt |
| Stale participant (state=left) in local state | Snapshot omits them or shows left | Remove or mark left |

**Reconciliation algorithm:**
1. Build map from snapshot by `publicId`
2. Remove local participants not in snapshot map
3. Upsert snapshot participants into local state
4. Apply any socket events that arrived after snapshot (by timestamp/sequence if available)

---

## Multiple Session Handling

| Aspect | Detail |
|--------|--------|
| Socket per session | `useLiveSocket` keyed by `sessionId`. Effect re-runs when `sessionId` changes, disconnecting old socket. |
| Participant state per session | Local state in `ParticipantList` keyed by `sessionId` prop. No cross-session contamination. |
| Required | When switching sessions, clear participant state, leave previous participant room. |

**Finding:** `useLiveSocket` correctly disconnects on session change. But `ParticipantList` does not clear state when `sessionId` changes (its `refresh` effect only depends on `sessionId` via `refresh` callback, but `useEffect(() => { void refresh() }, [refresh])` — `refresh` is recreated when `sessionId` changes, so it does re-fetch). However, old participant data may flash before new data loads.

**Severity:** LOW

---

## Security: Stale Connections and Outdated State

| Risk | Detail |
|------|--------|
| Stale socket after auth expiry | `connect_error` handler disables reconnection for 401/403. Good. |
| Stale participant display after leave | No participant state cleanup on session end. |
| Participant room access after session end | Socket disconnects on cleanup, leaving room. |
| Snapshot exposure | Snapshot contains participant publicId, userId, role, mediaState — no sensitive data. |

---

## Reconnection Summary

| ID | Severity | Finding |
|----|----------|---------|
| R01 | CRITICAL | No participant room re-join on socket reconnect |
| R02 | CRITICAL | No snapshot request on reconnect — missed events never recovered |
| R03 | CRITICAL | No shared participant state source of truth |
| R04 | MEDIUM | No duplicate participant detection |
| R05 | MEDIUM | No event sequencing / ordering |
| R06 | MEDIUM | REST refetch can overwrite socket state |
| R07 | MEDIUM | Session end doesn't clear participant state |
| R08 | MEDIUM | No `participant:room.leave` on disconnect |

---

## Recommended Reconciliation Approach

1. Create `LiveParticipantContext` with participant state (map by `publicId`)
2. `useLiveSocket` adds participant event listeners + `participant:room.join` + `participant:snapshot.request`
3. On snapshot: replace local state with snapshot participants (upsert by `publicId`)
4. On `participant:joined`: upsert participant
5. On `participant:left`: remove by `publicId`
6. On `participant:updated`/`media-state`/`role-changed`: merge patch
7. On `participant:capacity-reached`: update capacity
8. On session end or unmount: clear state, leave room
9. No new state library — React context + useState/useReducer
