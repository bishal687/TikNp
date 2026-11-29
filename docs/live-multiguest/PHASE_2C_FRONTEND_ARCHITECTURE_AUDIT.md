# TIKNP LIVE Phase 2C — Frontend Architecture Audit

**Date:** 2026-11-27
**Phase:** 2C — Real-Time Multi-Guest LIVE Participant Synchronization (Frontend)
**Mode:** STRICT AUDIT ONLY — no application code modified
**Scope:** `apps/user/src/features/live/` and related Socket.IO usage

---

## Executive Summary

The frontend LIVE implementation is solid for Phase 1 (viewer broadcast: WHEP playback, WHIP publishing, chat, viewer presence) but has **no participant synchronization infrastructure**. Zero participant socket events are handled. The participant room (`live:participants:{sessionId}`) is never joined. Participant state exists only as local component state refreshed via REST polling on mount. No shared source of truth exists for participant state across components.

---

## Socket Connection Architecture

### F01 — Single Socket Per Session (Implemented Correctly)

| Aspect | Detail |
|--------|--------|
| File | `apps/user/src/features/live/hooks/useLiveSocket.ts:25-95` |
| Existing behavior | One Socket.IO connection per `sessionId` to namespace `/live`. Socket ref cleaned up on unmount/session change. StrictMode double-mount guarded by disconnecting previous socket. |
| Required behavior | Same — one connection per session is correct. |
| Severity | LOW |
| Risk | None. Pattern is sound. |

### F02 — Duplicate Connections Across Components (Not Present, But Risk Exists)

| Aspect | Detail |
|--------|--------|
| File | `useLiveSocket.ts` |
| Existing behavior | `LiveRoomPage` calls `useLiveSocket(id, ...)` once. `ParticipantList` does NOT create its own socket. `LiveCreatorStudioPage` does NOT use `useLiveSocket`. |
| Required behavior | Ensure no other component instantiates a separate `/live` socket for the same session. |
| Severity | MEDIUM |
| Risk | If Phase 2C adds socket usage to `ParticipantList` or `LiveCreatorStudioPage` without coordination, duplicate connections could occur. |

### F03 — Chat Socket Coexistence (Implemented Correctly)

| Aspect | Detail |
|--------|--------|
| File | `apps/user/src/contexts/SidebarDataContext.tsx:142-172` |
| Existing behavior | Separate `/chat` namespace socket for sidebar unread counts. Independent from `/live`. |
| Required behavior | Preserve. Phase 2C must not merge or conflict with chat socket. |
| Severity | LOW |
| Risk | None. |

---

## Participant Room Membership

### F04 — Participant Room Never Joined (CRITICAL GAP)

| Aspect | Detail |
|--------|--------|
| File | `useLiveSocket.ts` |
| Existing behavior | Joins viewer room `live:${sessionId}` via `live.session.join`. Never emits `participant:room.join`. Never joins `live:participants:${sessionId}`. |
| Required behavior | Frontend must join participant room to receive `participant:joined`/`left`/`updated`/`media-state`/`role-changed`/`capacity-reached`/`snapshot` events. |
| Severity | CRITICAL |
| Evidence | `useLiveSocket.ts:56-78` registers only viewer event listeners. No participant room join. |
| Recommended correction | Add `participant:room.join` emission after viewer join, and register participant event listeners. |

### F05 — Participant Room Not Left on Unmount (CRITICAL GAP)

| Aspect | Detail |
|--------|--------|
| File | `useLiveSocket.ts:85-91` |
| Existing behavior | Cleanup emits `live.session.leave` and disconnects. No `participant:room.leave` emission. |
| Required behavior | Emit `participant:room.leave` before disconnect to cleanly leave participant room. |
| Severity | HIGH |
| Risk | Socket disconnect handles room cleanup server-side, but explicit leave is cleaner and avoids stale presence. |

---

## Event Listener Registration

### F06 — Viewer Events Only (Implemented)

| Aspect | Detail |
|--------|--------|
| File | `useLiveSocket.ts:72-83` |
| Existing behavior | Listens to: `live.session.joined`, `live.viewer.count.updated`, `live.viewer.joined`, `live.viewer.left`, `live.chat.message`, `live.session.updated`, `live.error`, plus legacy snake_case names. |
| Required behavior | Preserve all existing viewer listeners. Add participant event listeners. |
| Severity | N/A |
| Risk | None. Viewer contract preserved. |

### F07 — Participant Event Listeners Missing (CRITICAL GAP)

| Aspect | Detail |
|--------|--------|
| File | `useLiveSocket.ts` |
| Existing behavior | Zero participant event listeners. `LiveWsEvents` interface (lines 4-10) has no participant callbacks. |
| Required behavior | Add listeners for: `participant:joined`, `participant:left`, `participant:updated`, `participant:media-state`, `participant:role-changed`, `participant:capacity-reached`, `participant:snapshot`. |
| Severity | CRITICAL |
| Risk | Phase 2B backend emits these events to participant room, but frontend never receives them. |
| Recommended correction | Extend `LiveWsEvents` interface and register socket listeners in `useEffect`. |

### F08 — Listener Cleanup on Unmount (Implemented for Viewer, Missing for Participant)

| Aspect | Detail |
|--------|--------|
| File | `useLiveSocket.ts:85-91` |
| Existing behavior | `socket.removeAllListeners()` cleans up all listeners on unmount. No participant-specific cleanup needed beyond socket disconnect. |
| Required behavior | Same pattern is sufficient if participant listeners are on the same socket. |
| Severity | LOW |
| Risk | None if all listeners use the same socket ref. |

### F09 — React Remount Listener Duplication (Guard Exists)

| Aspect | Detail |
|--------|--------|
| File | `useLiveSocket.ts:40-43` |
| Existing behavior | On re-run of effect, previous socket is disconnected and listeners removed before creating new socket. `cancelled` flag prevents stale callbacks. |
| Required behavior | Preserve this guard. |
| Severity | LOW |
| Risk | None. Pattern prevents duplication. |

---

## Frontend Participant State Management

### F10 — No Shared Participant State Source of Truth (CRITICAL GAP)

| Aspect | Detail |
|--------|--------|
| File | `ParticipantList.tsx:32` (`useState<LiveParticipant[]>([])`) |
| Existing behavior | `ParticipantList` owns local `participants` state. `LiveRoomPage` passes no participant state down. No context, no store, no shared state. |
| Required behavior | Single source of truth for participant state accessible to `ParticipantList`, `ParticipantTile`, and layout components. |
| Severity | CRITICAL |
| Risk | Multiple components could show divergent participant lists. Socket events would need to update each component independently. |
| Recommended correction | Introduce React context or lift state to `LiveRoomPage` and pass down. Do not add a new state library — use React context + `useReducer` or `useState`. |

### F11 — REST Polling Conflicts with Socket Updates (Not Yet a Conflict, Will Become One)

| Aspect | Detail |
|--------|--------|
| File | `ParticipantList.tsx:37-52` (`refresh` calls `liveApi.listParticipants` on mount only) |
| Existing behavior | `refresh()` called once on mount. After that, no polling. Socket updates would need to merge with local state. |
| Required behavior | If socket events update local state, `refresh()` should not overwrite newer socket data with stale REST data. |
| Severity | MEDIUM |
| Risk | REST refetch after socket update could revert to stale state. |
| Recommended correction | On socket update, apply incrementally. Avoid calling `refresh()` after socket state is established unless reconnecting. |

### F12 — Stale Data Overwrites Newer Events (Risk)

| Aspect | Detail |
|--------|--------|
| File | `ParticipantList.tsx:56-75` |
| Existing behavior | `handleRemove` and `handleToggleMedia` call API then `refresh()` (full REST refetch). No optimistic updates. |
| Required behavior | Apply socket events optimistically, then reconcile with REST. |
| Severity | MEDIUM |
| Risk | Rapid successive actions could race. |

---

## API Client Coverage

### F13 — Participant API Methods Exist (Implemented)

| Aspect | Detail |
|--------|--------|
| File | `apps/user/src/features/live/api/liveApi.ts:121-144` |
| Existing behavior | `listParticipants`, `addParticipant`, `updateParticipant`, `removeParticipant`, `updateCapacity`, `issueMediaToken` all implemented. |
| Required behavior | Preserve. No changes needed. |
| Severity | N/A |
| Risk | None. |

### F14 — Missing Snapshot API Method (Gap)

| Aspect | Detail |
|--------|--------|
| File | `liveApi.ts` |
| Existing behavior | No method to request participant snapshot via REST. Snapshot is only available via WebSocket `participant:snapshot.request` / `participant:room.join`. |
| Required behavior | May need REST fallback for initial load if socket unavailable. |
| Severity | LOW |
| Risk | Initial participant load depends entirely on socket. |
| Recommended correction | Add `getParticipants` REST method (already exists as `listParticipants`) — sufficient fallback. |

---

## TypeScript Type Coverage

### F15 — Participant Type Missing Snapshot Fields (Gap)

| Aspect | Detail |
|--------|--------|
| File | `apps/user/src/features/live/types/live.types.ts:129-139` |
| Existing behavior | `LiveParticipant`: { id, publicId, userId, role, mediaState, state, joinedAt, leftAt, isHost }. Missing `newlyCreated`, `previousMediaState`, `previousRole` from backend `ParticipantResponse`. |
| Required behavior | Add optional fields matching backend DTO. |
| Severity | MEDIUM |
| Risk | TypeScript errors when consuming backend events with new fields. |
| Recommended correction | Add `newlyCreated?: boolean`, `previousMediaState?`, `previousRole?` to `LiveParticipant`. |

### F16 — No Participant Snapshot Type (Gap)

| Aspect | Detail |
|--------|--------|
| File | `live.types.ts` |
| Existing behavior | No `LiveParticipantSnapshot` type. Backend `ParticipantSnapshotResponse` has `{ sessionId, participants, activeParticipantCount, maxVideoParticipants, serverTime }`. |
| Required behavior | Add snapshot type for WebSocket snapshot event. |
| Severity | MEDIUM |
| Risk | No typed contract for snapshot reconciliation. |
| Recommended correction | Add `LiveParticipantSnapshot` interface. |

### F17 — Layout Type Complete (Implemented)

| Aspect | Detail |
|--------|--------|
| File | `live.types.ts:153` |
| Existing behavior | `LiveLayout = '2' | '4' | '6' | '9' | '16'`. Matches required layouts. |
| Required behavior | Preserve. |
| Severity | N/A |
| Risk | None. |

---

## Component-Level Audit

### F18 — ParticipantList: No Socket Integration (CRITICAL GAP)

| Aspect | Detail |
|--------|--------|
| File | `ParticipantList.tsx` |
| Existing behavior | Loads participants once via REST on mount. Local state only. No socket event handlers. |
| Required behavior | Accept participant state from parent or context. Apply socket events incrementally. |
| Severity | CRITICAL |
| Risk | Participant list never reflects real-time join/leave/media/role changes. |
| Recommended correction | Connect to socket participant events or receive state via props/context. |

### F19 — ParticipantList: `onLayoutChange` No-Op in LiveRoomPage (Gap)

| Aspect | Detail |
|--------|--------|
| File | `LiveRoomPage.tsx:466`, `LayoutSelector.tsx:22-25` |
| Existing behavior | `LayoutSelector` calls `onChange(layout)` which calls `liveApi.updateCapacity()`. `LiveRoomPage` passes `onLayoutChange={() => {}}` — layout changes are not persisted to backend. |
| Required behavior | Wire `onLayoutChange` to call `liveApi.updateCapacity(sessionId, layout)`. |
| Severity | HIGH |
| Risk | Layout changes lost on refresh; backend capacity not updated. |
| Recommended correction | Implement `onLayoutChange` in `LiveRoomPage` to call `updateCapacity`. |

### F20 — ParticipantList: Invite Button Logic Issue (MEDIUM)

| Aspect | Detail |
|--------|--------|
| File | `ParticipantList.tsx:94-98` |
| Existing behavior | `!isHostViewer && <Button ...>Invite guest</Button>` — shows invite button to non-host viewers. Only host/co-host/moderator should be able to add participants. |
| Required behavior | Show invite button only when viewer can manage participants (host/co-host/moderator). |
| Severity | MEDIUM |
| Risk | Guests see a button they cannot use. |
| Recommended correction | Change condition to check manage permission. |

### F21 — ParticipantTile: No Video Track Rendering (Gap)

| Aspect | Detail |
|--------|--------|
| File | `ParticipantTile.tsx` |
| Existing behavior | Shows avatar placeholder with `src={null}`. No actual video stream rendering for participants. |
| Required behavior | Phase 2C does not require 16-person media forwarding (MediaMTX limitation). Tile can show avatar + status indicators. |
| Severity | LOW |
| Risk | None for Phase 2C scope. |
| Recommended correction | Defer video track integration to later phase. |

### F22 — LiveRoomPage: ParticipantList Props All No-Op (Gap)

| Aspect | Detail |
|--------|--------|
| File | `LiveRoomPage.tsx:462-468` |
| Existing behavior | `ParticipantList` receives `layout="16"`, `onLayoutChange={() => {}}`, `onToggleMedia={() => {}}`. All callbacks are no-ops. |
| Required behavior | Wire `onLayoutChange` and `onToggleMedia` to real API calls. |
| Severity | HIGH |
| Risk | Layout and media toggle non-functional. |
| Recommended correction | Implement callbacks. |

---

## Session Termination Handling

### F23 — Session Ended Detection (Implemented for Viewer)

| Aspect | Detail |
|--------|--------|
| File | `LiveRoomPage.tsx:230-241` |
| Existing behavior | When `session.status` is ENDED/FAILED/CANCELLED, playback stops, phase set to ended. |
| Required behavior | Also stop participant-related activity (leave participant room, clear participant state). |
| Severity | MEDIUM |
| Risk | Participant state stale after session ends. |
| Recommended correction | Clear participant state and leave participant room on session end. |

---

## Single Source of Truth Recommendation

**Recommended:** React Context + `useReducer` (or `useState` with dispatcher) at `LiveRoomPage` level, providing participant state to `ParticipantList` and `ParticipantTile`. No new state-management library.

Files to create/modify:
- New: `apps/user/src/features/live/contexts/LiveParticipantContext.tsx`
- Modified: `useLiveSocket.ts` (add participant listeners)
- Modified: `LiveRoomPage.tsx` (wire context, layout change, media toggle)
- Modified: `ParticipantList.tsx` (consume context, remove local state)
- Modified: `types/live.types.ts` (add snapshot fields)

---

## Summary of Findings

| ID | Severity | Finding |
|----|----------|---------|
| F04 | CRITICAL | Participant room never joined |
| F07 | CRITICAL | No participant event listeners |
| F10 | CRITICAL | No shared participant state source of truth |
| F18 | CRITICAL | ParticipantList has no socket integration |
| F05 | HIGH | Participant room not left on unmount |
| F19 | HIGH | Layout changes not persisted (`onLayoutChange` no-op) |
| F22 | HIGH | LiveRoomPage participant callbacks are no-ops |
| F02 | MEDIUM | Duplicate connection risk if socket added elsewhere |
| F11 | MEDIUM | REST/socket state conflict risk |
| F12 | MEDIUM | Stale data overwrite risk |
| F15 | MEDIUM | Participant type missing backend fields |
| F16 | MEDIUM | No snapshot type |
| F20 | MEDIUM | Invite button shown to non-managing viewers |
| F01 | LOW | Single socket per session (correct) |
| F03 | LOW | Chat socket coexistence (correct) |
| F06 | LOW | Viewer events implemented (correct) |
| F08 | LOW | Listener cleanup (correct) |
| F09 | LOW | Remount guard (correct) |
| F13 | LOW | Participant API methods exist (correct) |
| F14 | LOW | No snapshot REST method (acceptable fallback) |
| F17 | LOW | Layout type complete (correct) |
| F21 | LOW | No video track in tile (deferred) |
| F23 | MEDIUM | Session termination doesn't clear participant state |
