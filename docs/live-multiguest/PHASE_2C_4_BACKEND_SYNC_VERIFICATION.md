# TIKNP LIVE Phase 2C.4 — Backend Sync Verification

**Date:** 2026-11-27  
**Phase:** 2C.4 — Participant Action Backend Synchronization Audit & Correction  
**Status:** VERIFIED  
**Related:** `PHASE_2C_4_IMPLEMENTATION_REPORT.md`

---

## 1. Purpose

Phase 2C.4 originally replaced `ParticipantList`'s backend API operations with purely local shared-context operations. A local context update does **not** prove the backend received the action. This document records the backend-sync contracts, action ownership, success/failure behavior, tests, actual results, and remaining limitations.

---

## 2. Backend action contracts (read-only, audited — not modified)

### Participant removal

| Item | Value |
|------|-------|
| Endpoint | `DELETE /live/sessions/:id/participants/:participantId` |
| Controller | `LiveController.removeParticipant` (`backend/src/live/controllers/live.controller.ts:264`) |
| Guard | `JwtAuthGuard` + `SimpleRateLimitGuard` |
| Service | `LiveParticipantService.removeParticipant` (`backend/src/live/services/live-participant.service.ts:106`) |
| Authorization | Only host/co-host/moderator may remove; host cannot be removed by non-host |
| DB effect | Participant `state = 'left'`, `left_at = now` |
| Backend-emitted confirmation | `participant:left` `{sessionId, participantId, userId}` to participant room; `participant:leftV2` |
| Frontend API | `liveApi.removeParticipant(id, participantId)` (`apps/user/src/features/live/api/liveApi.ts:133`) |

### Media-state update

| Item | Value |
|------|-------|
| Endpoint | `PATCH /live/sessions/:id/participants/:participantId` |
| Controller | `LiveController.updateParticipant` (`backend/src/live/controllers/live.controller.ts:244`) |
| Guard | `JwtAuthGuard` + `SimpleRateLimitGuard` |
| Service | `LiveParticipantService.updateMediaState` (`backend/src/live/services/live-participant.service.ts:137`) |
| Authorization | Users may update their own media state; hosts/co-hosts/moderators may update any |
| DB effect | `media_state` updated (± role) |
| Backend-emitted confirmation | `participant:updated`, `participant:media-state` `{sessionId, participantId, userId, mediaState}` (if media changed), `participant:role-changed` (if role changed) |
| Frontend API | `liveApi.updateParticipant(id, participantId, body)` (`apps/user/src/features/live/api/liveApi.ts:129`) |

### Socket listener registration (frontend)

`useLiveSocket.ts` registers `participant:left` → `onParticipantLeft` and `participant:media-state` → `onParticipantMediaState`. Verified by `apps/user/test/live-socket-integration.test.ts` ("registers all seven participant event listeners", "participant:left invokes onParticipantLeft callback", "participant:media-state invokes onParticipantMediaState callback").

All `participantId` values in payloads are `publicId` (not internal DB id), consistent with the frontend `LiveParticipant` model.

---

## 3. Action ownership

| Action | Owner | What the owner does |
|--------|-------|---------------------|
| Participant removal | `ParticipantList` | Calls `liveApi.removeParticipant(sessionId, participantId)`; tracks pending per participant; does NOT mutate context locally. |
| Media-state update | `ParticipantList` | Calls `liveApi.updateParticipant(sessionId, participantId, { mediaState })`; tracks pending per participant; does NOT mutate context locally. |
| Removal confirmation | `LiveRoomPage` | `onParticipantLeft` → `context.removeParticipant(participantId)`. |
| Media-state confirmation | `LiveRoomPage` | `onParticipantMediaState` → `applyMediaStatePatch` → `context.upsertParticipant(patched)`. |
| Duplicate prevention | `ParticipantList` | Per-participant pending `Set` (via `liveParticipantActions.ts`) blocks repeat calls while one is in flight. |

**One clear owner:** `ParticipantList` owns both backend actions. `LiveRoomPage` no longer passes `onToggleMedia` (removed), so the parent cannot initiate a duplicate media-state request.

No second participant store and no second Socket.IO connection are introduced.

---

## 4. Success and failure behavior

### Participant removal

- **Success:** Frontend calls `liveApi.removeParticipant` → backend removes participant → emits `participant:left` → `LiveRoomPage` removes participant from shared context. Pending cleared.
- **Failure (e.g. 403 Forbidden):** Backend rejects; no `participant:left` emitted; shared context is **not** mutated; pending cleared; error `Alert` shown in `ParticipantList`.
- **Duplicate while pending:** Second call for the same `participantId` is a no-op (API called once). After the request completes, a new call is permitted.

### Media-state update

- **Success:** Frontend calls `liveApi.updateParticipant` → backend updates `media_state` → emits `participant:media-state` → `LiveRoomPage` merges patch and upserts into shared context. Pending cleared.
- **Failure:** Backend rejects; no `participant:media-state` emitted; shared context is **not** mutated (no incorrect state); pending cleared; error `Alert` shown in `ParticipantList`.
- **Duplicate while pending:** Second call for the same `participantId` is a no-op. After completion, a new call is permitted.

### Unauthorized removal

- Frontend only wires the Remove button when `isHostViewer && participant.role !== 'host'`. Unauthorized participants never receive `onRemove`, so the handler is never invoked and the backend is never called.
- Backend independently enforces authorization and returns 403 for unauthorized removal attempts.

---

## 5. Tests and actual results

### `apps/user/test/live-participant-actions.test.ts` (new)

**14 tests, 3 suites, 14 passed, exit code 0**

| Requirement | Test |
|-------------|------|
| Successful participant removal reaches the backend | `calls the removal API with sessionId and participantId on success` |
| Failed removal preserves shared state / propagates error | `reports the error and does not confirm when removal fails` (onConfirmed not called; onError called; handler never mutates context) |
| Unauthorized removal does not call the backend | `does not call the backend when the handler is never invoked (unauthorized participant)` |
| Successful media-state update reaches the backend | `calls the media-state update API with the requested patch on success` |
| Failed media-state update does not leave incorrect context state | `reports the error and does not confirm when media-state update fails` (handler never mutates context) |
| Repeated clicks do not cause duplicate requests | `does not issue duplicate removal requests while one is pending`; `does not issue duplicate media-state requests while one is pending` |
| Existing rendering/roles/capacity/media-state intact | Covered by `live-participant-list-integration.test.ts` (29 tests) + reducer tests |

### Regression suites

| Suite | Result |
|-------|--------|
| `live-participant-list-integration.test.ts` | 29/29 pass |
| `live-socket-integration.test.ts` | 21/21 pass |
| `live-snapshot-integration.test.ts` | 36/36 pass |
| `live-participant-context.test.ts` | reducer tests pass |
| Full suite `node --test test/*.test.ts` | **176/176 pass, 38 suites, exit code 0** |

### TypeScript

| | Baseline | After |
|---|----------|-------|
| `npx tsc -b` error count | 148 | 148 |
| New errors introduced | — | 0 |

All 148 errors are pre-existing project-wide issues (unrelated files). Zero new diagnostics from `liveParticipantActions.ts`, `ParticipantList.tsx`, `LiveRoomPage.tsx`, or `live-participant-actions.test.ts`.

---

## 6. Remaining limitations

1. **No optimistic update** — Shared context reflects removal/media-state only after the backend's socket confirmation (`participant:left` / `participant:media-state`). There is a brief window between the API call and confirmation where the UI has not yet updated. This is deliberate (server-authoritative).
2. **Lost socket confirmation** — If the confirmation event is dropped after a successful API call, shared context may be briefly stale; a fresh `participant:snapshot` on reconnect reconciles state.
3. **No component rendering tests** — The project lacks `@testing-library/react`/`jsdom`; `node --test` cannot load `.tsx`. Behavior is verified through pure handler tests + reducer tests.
4. **Staging DB / migration not verified** — Additive migration `20261127083000000-add-live-participants.ts` not applied against a confirmed staging database. Backend contracts audited read-only here; no backend changes were made.
5. **TypeScript project-wide errors** — 148 pre-existing errors remain; zero new ones from this phase.
6. **Cross-connection snapshot provenance** — Inherited Phase 2C.3 limitation (no connection ID/generation metadata in snapshots).
7. **Phase 2C.5 not started.**

---

## 7. Verification commands and exit codes

```
# Backend-sync action handler tests
node --test test/live-participant-actions.test.ts
=> 14 tests, 3 suites, 14 passed, 0 failed, exit code 0

# ParticipantList context integration tests
node --test test/live-participant-list-integration.test.ts
=> 29 tests, 7 suites, 29 passed, 0 failed, exit code 0

# Full frontend regression suite
node --test test/*.test.ts
=> 176 tests, 38 suites, 176 passed, 0 failed, exit code 0

# TypeScript check
npx tsc -b
=> Exit code 2 (148 pre-existing errors; 0 new errors from this phase)
```

All commands run from `apps/user/`.
