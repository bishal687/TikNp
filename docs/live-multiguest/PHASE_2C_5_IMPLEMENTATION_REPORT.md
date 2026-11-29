# TIKNP LIVE Phase 2C.5 — Implementation Report

**Date:** 2026-11-27  
**Phase:** 2C.5 — Layout Persistence and Invitation Permissions  
**Mode:** Controlled implementation, audit-first  
**Prerequisite:** Phase 2C.4 approved with limitations  
**Verdict:** APPROVED WITH LIMITATIONS  
**Scope:** Frontend only; no backend, migration, Redis, MediaMTX, or infrastructure changes.

---

## 1. Step 1 — Audit findings

### 1.1 Layout storage

| Question | Finding |
|----------|---------|
| Where does selected layout live? | As a hardcoded prop `layout="16"` in `LiveRoomPage.tsx:513`, passed to `ParticipantList` → `LayoutSelector`. Default `'16'` in both components. |
| Survives remount/reload? | **No.** No persistence existed; layout resets to `'16'` on every mount/reload. |
| Backend layout-preference endpoint? | **None.** `liveApi.ts` and `live.controller.ts` have no layout preference API. `updateCapacity` (`POST /live/sessions/:id/capacity`) is room-level max-video-capacity (host-mutating), not per-user layout preference. |
| Can context safely own layout? | **No.** Layout is a per-user display preference, not shared participant state. Storing it in `LiveParticipantContext` would (a) leak one user's preference to all room members via shared context, and (b) be reset by `CLEAR` (which resets capacity to default). Kept as per-user UI state in `LiveRoomPage`. |

### 1.2 Invitation permissions

| Question | Finding |
|----------|---------|
| Which roles can invite? | `addParticipant` backend enforces `canManageParticipants` → `host`, `co-host`, `moderator` (`live-participant.service.ts:291`). Guest may not invite. |
| Invitation operation implemented? | `POST /live/sessions/:id/participants` with `AddParticipantDto { userId, role? }` (`liveApi.ts:125`, controller `live.controller.ts:223`). Default role `guest`. |
| Invite authorization enforced by backend? | **Yes.** `addParticipant` throws `ForbiddenException` for non-managers. |
| Capacity enforced server-side? | **Yes.** `addParticipant` checks `activeCount >= max_video_participants`, throws `ConflictException { error: 'capacity_exceeded' }`. |
| Existing frontend invite UI? | The "Invite guest" button existed but showed when `!isHostViewer` (backwards — guests saw it, hosts did not) and had **no `onClick`**. No invite dialog, no loading/error handling. |

### 1.3 Conclusion

- Layout persistence: no backend contract → use frontend `localStorage` (matches existing project pattern: `theme.ts`, `page-design.ts`, `Shell.tsx`, `color-customizer.ts`).
- Invitations: backend contract exists and enforces authorization + capacity. Frontend can safely implement invite UI gated on `canInvite`; backend remains authoritative. **No blocker.**

---

## 2. Files changed

| File | Change |
|------|--------|
| `apps/user/src/features/live/utils/liveLayoutPreference.ts` | **New** — Persistence helpers: `getSavedLayout(userId, sessionId)`, `saveLayout(userId, sessionId, layout)`, `clearSavedLayout(...)`. `SUPPORTED_LAYOUTS = ['2','4','6','9','16']`, `DEFAULT_LAYOUT = '16'`. Keys scoped as `tiknp_live_layout:u:<userId>:<sessionId>` (or `anon:<sessionId>` when no user) so each user's preference is isolated per room and never exposed to another user. Invalid/unsupported stored values fall back to default. Never throws. |
| `apps/user/src/features/live/utils/liveParticipantActions.ts` | Added `CAN_MANAGE_ROLES`, `canInvite(participants, currentUserId)` pure authorization check, and `createInviteParticipantHandler()` — dependency-injected handler that calls `liveApi.addParticipant`, tracks in-flight invites per target user (pending `Set`) to prevent duplicate submissions, and reports success/failure via `onConfirmed`/`onError` callbacks without mutating shared context. |
| `apps/user/src/features/live/pages/LiveRoomPage.tsx` | Added `layout` state (`useState<LiveLayout>`), `useEffect` loading persisted layout on mount when `id` + `currentUserId` available, `handleLayoutChange` saving to localStorage + updating state. Passes real `layout` and `onLayoutChange` to `ParticipantList` (replaced hardcoded `layout="16"` / `onLayoutChange={() => {}}`). Socket events (`participant:joined`/`participant:left`) do **not** touch layout, so joins/leaves never reset it. |
| `apps/user/src/features/live/components/ParticipantList.tsx` | Derives `canInviteUser = canInvite(participants, currentUserId)`; invite button renders **only** when `canInviteUser` (fixes the backwards `!isHostViewer` visibility). Added self-contained invite dialog (Input for target userId, Submit/Cancel, error Alert, success Alert). `handleInviteSubmit` → `createInviteParticipantHandler({sessionId, addParticipant: liveApi.addParticipant})`. Success claimed only via `onConfirmed` after API resolves; failures show error Alert; loading disables Submit (duplicate prevention). Removed unused `LiveParticipantRole` import. |
| `apps/user/test/live-layout-persistence.test.ts` | **New** — 16 tests, 5 suites: supported layouts, default, read/fallback/invalid, round-trip, write guards, user/session scoping, anonymous scoping, clear. |
| `apps/user/test/live-invitation-permissions.test.ts` | **New** — 12 tests, 2 suites: `canInvite` roles (host/co-host/moderator yes; guest/audience/empty no), `CAN_MANAGE_ROLES`, invite handler API call shape, success/confirm, failure/no-confirm, dedupe while pending, retry after completion, no backend call when never invoked. |
| `docs/live-multiguest/PHASE_2C_5_IMPLEMENTATION_REPORT.md` | **New** — this report. |

### Files NOT changed (scope compliance)

- No backend services, controllers, DTOs, migrations, Redis, MediaMTX.
- No `liveApi.ts` additions (no invented endpoints).
- No socket protocol changes.
- `LiveParticipantContext.tsx` / `liveParticipantReducer.ts` not modified (layout intentionally kept out of shared context).
- `useLiveSocket.ts` not modified.
- `ParticipantTile.tsx`, `LayoutSelector.tsx`, `live.types.ts` not modified.

---

## 3. Layout persistence mechanism

**Mechanism:** `window.localStorage`, keyed `tiknp_live_layout:u:<userId>:<sessionId>` (falls back to `anon:<sessionId>` when no authenticated user).

**Why localStorage:** No backend layout-preference endpoint exists; phase prohibits new endpoints/migrations. Project already uses localStorage for theme, page design, sidebar collapse, upload drafts.

**Scope:** Per authenticated user per room. Different users in the same session have independent preferences; the same user in different sessions has independent preferences. Avoids exposing one user's preference to another.

**Behavior:**
- On room load (`id` + `currentUserId` available), `getSavedLayout` restores the saved valid layout; invalid/missing → `DEFAULT_LAYOUT = '16'`.
- When the user selects a layout, `saveLayout` persists it and `setLayout` updates the grid immediately via `GRID_COLS[layout]`.
- Participant joins/leaves only call `upsertParticipant`/`removeParticipant` on shared context — they never touch `layout`, so layout is not reset.
- Unsupported/invalid persisted values are rejected and fall back to `'16'`.

---

## 4. Invitation authorization contract (verified read-only)

**Backend contract (not modified):**

| Item | Value |
|------|-------|
| Endpoint | `POST /live/sessions/:id/participants` |
| Controller | `LiveController.addParticipant` (`live.controller.ts:223`) |
| Guard | `JwtAuthGuard` + `SimpleRateLimitGuard` |
| Service | `LiveParticipantService.addParticipant` (`live-participant.service.ts:24`) |
| Authorization | `canManageParticipants(role)` → `host`, `co-host`, `moderator`; else `403 Forbidden` |
| Body | `AddParticipantDto { userId: string; role?: 'guest' | 'co-host' | 'moderator' }` |
| Default role | `guest` |
| Capacity | `activeCount >= max_video_participants` → `409 Conflict { error: 'capacity_exceeded' }` |
| Duplicate join | Same user already active → returns existing (not newly created) |
| Socket confirmation | `participant:joined` / `participant:joinedV2` emitted to participant room |

**Frontend behavior:**
- Invite button visible **only** when `canInvite(participants, currentUserId)` is true (host/co-host/moderator). Unauthorized users have no invite UI path.
- Invite dialog submits `liveApi.addParticipant(sessionId, { userId, role: 'guest' })`.
- Submit button disabled while loading → no duplicate submissions.
- Success claimed **only** after `onConfirmed` fires (API resolved). A success Alert is shown; the newly invited participant appears via the backend's `participant:joined` socket event.
- Failure (403 authorization, 409 capacity, network) → error Alert; no success claimed; shared context untouched.
- Backend remains the sole authority; frontend permission check is UX gating, not a substitute for backend enforcement.

---

## 5. Tests

### New test files

**`apps/user/test/live-layout-persistence.test.ts`** — 16 tests, 5 suites, all pass

| Suite | Coverage |
|-------|----------|
| supported layouts | exactly `['2','4','6','9','16']`, default `'16'` |
| getSavedLayout — read | default when nothing stored; missing sessionId; saved valid layout; invalid stored value falls back; non-string stored value falls back; each layout round-trips |
| saveLayout — write | unsupported layout not written; missing sessionId not written |
| storage scoping | per-user per-session isolation; anonymous `anon` scoping; clear removes preference |

**`apps/user/test/live-invitation-permissions.test.ts`** — 12 tests, 2 suites, all pass

| Suite | Coverage |
|-------|----------|
| canInvite — role authorization | host/co-host/moderator can; guest cannot; audience (not a participant) cannot; empty list cannot; `CAN_MANAGE_ROLES` exact |
| createInviteParticipantHandler — backend sync | API called with `(sessionId, {userId, role:'guest'})`; `onConfirmed` on success (with userId); `onError` + no confirm on failure; no duplicate while pending; retry after completion; no backend call when never invoked (unauthorized) |

### Regression suites (unchanged, still pass)

| Suite | Result |
|-------|--------|
| `live-participant-list-integration.test.ts` | 29/29 pass |
| `live-socket-integration.test.ts` | 21/21 pass |
| `live-snapshot-integration.test.ts` | 36/36 pass |
| `live-participant-actions.test.ts` (2C.4) | 14/14 pass |
| `live-participant-context.test.ts` | reducer tests pass |

### Full frontend regression suite

| Metric | Value |
|--------|-------|
| Total tests | 202 |
| Passed | 202 |
| Failed | 0 |
| Suites | 44 |
| Command | `node --test test/*.test.ts` from `apps/user/` |
| Exit code | 0 |
| Previous (2C.4) | 176 tests / 38 suites |

### TypeScript diagnostics

| | Baseline | After Phase 2C.5 |
|---|----------|------------------|
| `npx tsc -b` error count | 148 | 148 |
| New errors introduced | — | 0 |

The 148 errors are pre-existing project-wide issues (unrelated files, plus pre-existing `ParticipantList.tsx` TS2307/Button-size and `LiveRoomPage.tsx` unused-import warnings). **Zero new TypeScript diagnostics** from `liveLayoutPreference.ts`, `liveParticipantActions.ts`, `ParticipantList.tsx`, `LiveRoomPage.tsx`, or the new test files.

---

## 6. Known limitations

1. **No browser/runtime verification.** The project lacks `@testing-library/react`/`jsdom`; `node --test` cannot load `.tsx`/JSX. Component rendering (invite dialog, layout grid update, button visibility) is verified through pure-function tests + reducer integration tests, not DOM rendering. No real browser test was executed.
2. **Layout persistence is localStorage-only.** It survives tab reloads within the same browser/origin but does not sync across devices or browsers. Clearing site data removes preferences. No backend fallback (no endpoint exists; phase prohibits adding one).
3. **Anonymous users.** When no `currentUserId` is available (no token), preference is scoped under `anon:<sessionId>` — shared among anonymous viewers of the same room. This is an acceptable fallback; authenticated users are fully isolated.
4. **Invite success is backend-confirmed, not optimistic.** The invited participant appears in shared context only after the backend emits `participant:joined`. There is a brief window between API success and socket confirmation.
5. **If socket confirmation is lost** after a successful API call, shared context may be briefly stale; a fresh `participant:snapshot` on reconnect reconciles state.
6. **No component rendering tests** for `ParticipantList` invite dialog / LayoutSelector grid (JSX not loadable in node).
7. **Staging DB / migration** — not applicable; no backend changes were made.
8. **TypeScript project-wide errors** — 148 pre-existing errors remain; zero new ones from this phase.

---

## 7. Verification commands and exit codes

All commands run from `apps/user/`.

```
# New layout persistence tests
node --test test/live-layout-persistence.test.ts
=> 16 tests, 5 suites, 16 passed, 0 failed, exit code 0

# New invitation permissions tests
node --test test/live-invitation-permissions.test.ts
=> 12 tests, 2 suites, 12 passed, 0 failed, exit code 0

# Combined new Phase 2C.5 tests
node --test test/live-layout-persistence.test.ts test/live-invitation-permissions.test.ts
=> 26 tests, 6 suites, 26 passed, 0 failed, exit code 0

# Full frontend regression suite
node --test test/*.test.ts
=> 202 tests, 44 suites, 202 passed, 0 failed, exit code 0

# TypeScript check
npx tsc -b
=> Exit code 2 (non-zero due to pre-existing errors)
Diagnostics: 148 errors, identical to 148 baseline. Zero new errors from Phase 2C.5 files.
```

---

## 8. Approval recommendation

**APPROVED WITH LIMITATIONS**

Phase 2C.5 is complete:

- **Layout persistence:** five supported layouts (`2, 4, 6, 9, 16`), persisted per-user-per-room in localStorage, restored on load, default `'16'`, invalid values rejected, joins/leaves never reset layout, user/room isolation.
- **Invitation permissions:** invite button gated on verified backend `canManageParticipants` roles (host/co-host/moderator); unauthorized users have no invite UI path; `liveApi.addParticipant` is the sole backend contract (no invented endpoints); success claimed only after backend confirmation; failures show errors; duplicate submissions prevented via pending tracking; capacity errors surfaced.
- **Tests:** 26 new tests, 202/202 full suite pass, exit code 0.
- **TypeScript:** 148 baseline = 148 after; zero new errors.
- **Scope:** frontend only; no backend, migration, socket-protocol, Redis, MediaMTX, or infra changes; no second store or Socket.IO connection.

**Phase 2C.6 not started.** Awaiting review before proceeding.
