# TIKNP LIVE Phase 2C — Implementation Plan

**Date:** 2026-11-27
**Phase:** 2C — Real-Time Multi-Guest LIVE Participant Synchronization (Frontend)
**Mode:** PLAN ONLY — no application code modified in this task
**Prerequisite:** Phase 2B backend APPROVED WITH LIMITATIONS (no real Redis runtime verified)

---

## Plan Overview

Seven stages, each independently verifiable. No stage depends on code from a later stage. Each stage lists exact files, scope, dependencies, tests, acceptance criteria, and what must NOT change.

---

## Stage 2C.1 — Shared Participant State and TypeScript Contracts

**Objective:** Establish single source of truth for participant state and align TypeScript types with backend DTOs.

### Files Expected to Change

| File | Change |
|------|--------|
| `apps/user/src/features/live/types/live.types.ts` | Add `newlyCreated?`, `previousMediaState?`, `previousRole?` to `LiveParticipant`. Add `LiveParticipantSnapshot` interface. |
| `apps/user/src/features/live/contexts/LiveParticipantContext.tsx` | **NEW FILE.** React context with participant state (map by `publicId`), `addUpsert`, `remove`, `setCapacity`, `setSnapshot`, `clear` operations. |

### Scope

- Extend `LiveParticipant` type with optional backend fields
- Add `LiveParticipantSnapshot` type matching `ParticipantSnapshotResponse`
- Create `LiveParticipantContext` providing:
  - `participants: LiveParticipant[]` (array view)
  - `capacity: number`
  - `upsertParticipant(p: LiveParticipant)`
  - `removeParticipant(publicId: string)`
  - `setParticipants(participants: LiveParticipant[])` (snapshot replace)
  - `setCapacity(n: number)`
  - `clear()`

### Dependencies

- None (pure frontend, no backend changes)

### Tests

- TypeScript compiles (`tsc --noEmit` exit 0)
- Context provides correct initial state
- Upsert by `publicId` does not create duplicates
- Remove by `publicId` works
- Snapshot replace works

### Acceptance Criteria

- `tsc --noEmit` passes
- Context can be instantiated in isolation with correct add/remove/replace behavior
- Types match backend `ParticipantResponse` and `ParticipantSnapshotResponse`

### Must Not Change

- Backend DTOs or entities
- Existing `LiveLayout` type
- Existing viewer event types

---

## Stage 2C.2 — Socket Participant-Room Integration

**Objective:** Connect frontend Socket.IO to participant room, join on connect, leave on cleanup, register all participant event listeners.

### Files Expected to Change

| File | Change |
|------|--------|
| `apps/user/src/features/live/hooks/useLiveSocket.ts` | Extend `LiveWsEvents` with participant callbacks. Add `participant:room.join` on connect. Add `participant:room.leave` on cleanup. Register listeners for all 7 participant events. Wire to `LiveParticipantContext`. |

### Scope

- `LiveWsEvents`: add `onParticipantJoined`, `onParticipantLeft`, `onParticipantUpdated`, `onParticipantMediaState`, `onParticipantRoleChanged`, `onParticipantCapacityReached`, `onParticipantSnapshot`
- On socket `connect`: after `live.session.join`, emit `participant:room.join { sessionId }`
- On cleanup: emit `participant:room.leave { sessionId }` before disconnect
- Listeners call context methods:
  - `participant:joined` → `upsertParticipant` (only if not already present by `publicId`)
  - `participant:left` → `removeParticipant`
  - `participant:updated` → merge patch into existing participant
  - `participant:media-state` → update `mediaState` field
  - `participant:role-changed` → update `role` field
  - `participant:capacity-reached` → `setCapacity`
  - `participant:snapshot` → `setParticipants` + `setCapacity`

### Dependencies

- Stage 2C.1 (context must exist)

### Tests

- `tsc --noEmit` passes
- Context methods called correctly for each event type
- `participant:room.join` emitted on connect
- `participant:room.leave` emitted on cleanup
- Duplicate `participant:joined` for same `publicId` does not duplicate

### Acceptance Criteria

- All 7 participant event listeners registered
- Socket joins participant room on connect
- Socket leaves participant room on cleanup
- Existing viewer event listeners unchanged and still functional

### Must Not Change

- Existing viewer event names (`live.session.joined`, `live.viewer.count.updated`, `live.chat.message`, `live.session.updated`)
- Chat socket (`/chat` namespace) in `SidebarDataContext`

---

## Stage 2C.3 — Snapshot and Reconnect Reconciliation

**Objective:** On reconnect, re-join participant room and request snapshot to recover missed events.

### Files Expected to Change

| File | Change |
|------|--------|
| `apps/user/src/features/live/hooks/useLiveSocket.ts` | On reconnect (after `participant:room.join`), emit `participant:snapshot.request { sessionId }`. Context applies snapshot as full state replacement. |

### Scope

- `participant:snapshot` listener → `setParticipants(snapshot.participants)` + `setCapacity(snapshot.maxVideoParticipants)`
- On every connect (including reconnect): emit `participant:room.join`, then `participant:snapshot.request`
- Context `setParticipants` replaces entire state (reconciliation backstop)

### Dependencies

- Stage 2C.1, 2C.2

### Tests

- Snapshot event replaces local state completely
- Snapshot participants with missing fields (`id`, `leftAt`) handled gracefully
- Reconnect scenario: socket disconnect → reconnect → snapshot applied

### Acceptance Criteria

- Snapshot reconciliation restores correct participant state after simulated disconnect
- No duplicate participants after snapshot + joined events

### Must Not Change

- Snapshot event name (`participant:snapshot`)
- Snapshot payload structure (backend-defined)

---

## Stage 2C.4 — Participant Event Handling

**Objective:** Wire `ParticipantList` to consume shared context instead of local REST-only state. Apply socket events incrementally.

### Files Expected to Change

| File | Change |
|------|--------|
| `apps/user/src/features/live/components/ParticipantList.tsx` | Consume `LiveParticipantContext` instead of `useState` + `liveApi.listParticipants`. Remove local `refresh()`-only loading. Keep REST `listParticipants` as initial fallback only. |
| `apps/user/src/features/live/components/ParticipantTile.tsx` | No change required (already consumes `LiveParticipant` props). |
| `apps/user/src/features/live/components/LayoutSelector.tsx` | `onChange(layout)` calls `liveApi.updateCapacity(sessionId, layout)` instead of just `onChange(layout)`. |

### Scope

- `ParticipantList`: `participants` and `capacity` from context. REST `listParticipants` called once on mount as fallback if context empty.
- Socket events update context incrementally (no full refetch after socket active).
- `handleRemove` → API call + context remove (optimistic) — do NOT call `refresh()` after socket active.
- `handleToggleMedia` → API call + context update (optimistic) — do NOT call `refresh()` after socket active.
- `LayoutSelector`: `onChange` calls `updateCapacity` API.

### Dependencies

- Stage 2C.1, 2C.2, 2C.3

### Tests

- `tsc --noEmit` passes
- `ParticipantList` renders participants from context
- Socket `participant:joined` adds tile without REST refresh
- Socket `participant:left` removes tile without REST refresh
- Layout change calls `updateCapacity` API

### Acceptance Criteria

- Participant list updates in real-time via socket events
- No REST `refresh()` calls after socket is active (except initial fallback)
- Layout changes persisted to backend

### Must Not Change

- `ParticipantTile` component structure (it's a presentational component)
- REST API method signatures

---

## Stage 2C.5 — Participant Layouts and Responsive Behavior

**Objective:** Wire layout changes to backend, fix invite button logic, ensure grid responds to participant count.

### Files Expected to Change

| File | Change |
|------|--------|
| `apps/user/src/features/live/pages/LiveRoomPage.tsx` | Implement `onLayoutChange` → `liveApi.updateCapacity(sessionId, layout)`. Implement `onToggleMedia` → `liveApi.updateParticipant()`. Wire context provider. |
| `apps/user/src/features/live/components/ParticipantList.tsx` | Fix invite button: show only when viewer can manage participants (not `!isHostViewer`). |

### Scope

- `LiveRoomPage`: Provide `LiveParticipantContext` value. Implement `onLayoutChange` and `onToggleMedia` callbacks.
- `ParticipantList`: Invite button condition based on manage permission (host/co-host/moderator), not `!isHostViewer`.
- Grid column mapping unchanged (2→2, 4→2, 6→3, 9→3, 16→4).

### Dependencies

- Stage 2C.1, 2C.4

### Tests

- Layout change calls `updateCapacity` with correct value
- Invite button hidden for guests who cannot manage
- Invite button shown for host/co-host/moderator

### Acceptance Criteria

- Layout selection persists to backend
- Invite button permission logic correct

### Must Not Change

- `LiveLayout` type values
- Grid column mapping

---

## Stage 2C.6 — Host and Guest Interaction Integration

**Objective:** Connect host controls (remove, media toggle, capacity) and guest self-controls to socket-driven state.

### Files Expected to Change

| File | Change |
|------|--------|
| `apps/user/src/features/live/components/ParticipantTile.tsx` | No change (already has `onToggleMedia` and `onRemove` props). |
| `apps/user/src/features/live/components/ParticipantList.tsx` | Pass real `onToggleMedia` and `onRemove` from context/API. |
| `apps/user/src/features/live/pages/LiveRoomPage.tsx` | Wire `onToggleMedia` and `onRemove` to `liveApi` calls + context updates. |

### Scope

- Host can remove guest participants → API call + optimistic context remove
- Host/self can toggle media → API call + optimistic context update
- Guest sees own media controls (self-toggle)
- Role badge reflects current role from context

### Dependencies

- Stage 2C.4

### Tests

- Remove participant API called with correct IDs
- Media toggle API called with correct participantId and fields
- Optimistic update applied before API response

### Acceptance Criteria

- Host controls functional
- Guest self-controls functional
- State updates reflect immediately (optimistic)

### Must Not Change

- Backend authorization (frontend UI-gates, backend enforces)

---

## Stage 2C.7 — Browser-Level Verification and Regression Testing

**Objective:** Verify end-to-end in browser, confirm no regressions in Phase 1 functionality.

### Files Expected to Change

| File | Change |
|------|--------|
| Test files (if any exist) | Add browser-level tests for socket participant events |

### Scope

- Verify viewer events still work (chat, viewer count, session state)
- Verify participant events work (join, leave, media-state, role-changed, capacity-reached, snapshot)
- Verify reconnection recovers state via snapshot
- Verify session termination clears participant state
- Verify no duplicate socket connections

### Dependencies

- All stages 2C.1–2C.6

### Tests

- Manual browser verification
- `tsc --noEmit` passes
- `npx nest build` (backend, unchanged) passes
- Existing Phase 1 tests unaffected

### Acceptance Criteria

- No Phase 1 regressions
- Participant synchronization works in browser
- Reconnection recovery verified

### Must Not Change

- Backend code
- WHIP/WHEP media transport
- Chat functionality

---

## Stage Dependencies Summary

```
2C.1 (types + context)
    ↓
2C.2 (socket participant room)
    ↓
2C.3 (snapshot + reconnect)
    ↓
2C.4 (ParticipantList consumes context)
    ↓
2C.5 (layout persistence + invite fix)
    ↓
2C.6 (host/guest interaction)
    ↓
2C.7 (verification + regression)
```

---

## What Must Not Change Across All Stages

| Item | Reason |
|------|--------|
| Backend DTOs, entities, controllers, gateway | Read-only; backend is Phase 2B approved |
| Backend migrations, Docker config, production infrastructure | Out of scope |
| `live.session.joined`, `live.viewer.count.updated`, `live.chat.message`, `live.session.updated` | Phase 1 viewer events — must continue working |
| Chat socket (`/chat` namespace) in `SidebarDataContext` | Separate concern |
| WHIP publisher / WHEP player / MediaMTX integration | Phase 2C is participant sync, not media forwarding |
| `LiveLayout` type values (`'2' \| '4' \| '6' \| '9' \| '16'`) | Required layouts |
| Grid column mapping (2→2, 4→2, 6→3, 9→3, 16→4) | Existing layout behavior |
| No new state-management library | React context sufficient |
| No mock participant data as evidence | All verification must be real |

---

## Risks

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Backend participant events not emitted due to Redis adapter not verified | Medium | High | Frontend code handles events if they arrive; graceful degradation if socket doesn't receive them |
| `participant:left` payload is ID-only (not full object) | Low | Medium | Frontend handles ID-only removal by `publicId` |
| Snapshot participants partial (missing `id`, `leftAt`) | Low | Medium | Frontend merge handles partial objects |
| Duplicate socket connections if context added to multiple components | Low | Medium | Single `useLiveSocket` in `LiveRoomPage`; context distributes state |

---

## Exit Criteria for Plan

All 7 stages complete, `tsc --noEmit` passes, browser verification done, no Phase 1 regressions.
