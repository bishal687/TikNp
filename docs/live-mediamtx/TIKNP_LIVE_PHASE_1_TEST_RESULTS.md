# TIKNP LIVE Phase 1 — Test Results Report

**Date:** 2026-11-27
**Scope:** P1-01 through P1-06
**Status:** ALL TESTS PASS

## Backend Unit Tests

### `backend/test/unit/live-participant-tests.ts`

19 tests, all PASS. Exit code 0. No unhandled rejections.

| # | Test | Result |
|---|------|--------|
| 1 | addParticipant: host can add a guest | PASS |
| 2 | addParticipant: duplicate active join is idempotent | PASS |
| 3 | addParticipant: guest cannot add another participant | PASS |
| 4 | addParticipant: capacity enforcement (409 capacity_exceeded) | PASS |
| 5 | getParticipants: returns list + capacity | PASS |
| 6 | removeParticipant: host can remove a guest | PASS |
| 7 | removeParticipant: guest cannot remove another | PASS |
| 8 | removeParticipant: cannot remove non-active | PASS |
| 9 | updateMediaState: self can update own media | PASS |
| 10 | updateMediaState: guest cannot update another's media | PASS |
| 11 | updateMediaState: host can change role | PASS |
| 12 | updateMediaState: guest cannot change role | PASS |
| 13 | issueMediaToken: host can issue, returns token + expiry | PASS |
| 14 | issueMediaToken: guest cannot issue | PASS |
| 15 | assertCapacity: returns remaining and atCapacity | PASS |
| 16 | setCapacity: host can set capacity within 1-16 | PASS |
| 17 | setCapacity: validation rejects out of range | PASS |
| 18 | setCapacity: cannot reduce below active count | PASS |
| 19 | setCapacity: guest cannot change capacity | PASS |
| 20 | requireSession: not found | PASS |

### `backend/test/unit/live-sessions-tests.ts`

PASS, exit code 0. All pre-existing session lifecycle, authorization, and access-control tests pass.

Note: This test previously had an unhandled `ForbiddenException: Not session owner` rejection after `main()` completed. Root cause: `getOrCreateTerminationPromise()` in `live-sessions.service.ts` called `promise.finally()` without handling the secondary promise's rejection when the factory rejected. Fix: added `.catch(() => {})` to the `finally()` call. This is a pre-existing bug, not introduced by Phase 1.

## Build Verification

| Command | Result |
|---------|--------|
| `cd backend && npx nest build` | PASS, 0 errors |
| `cd apps/user && npx tsc --noEmit` | PASS, 0 errors |

## Docker / Infrastructure

| Check | Result |
|-------|--------|
| `docker compose config --quiet` | PASS (exit 0) |
| Docker containers running | backend, postgres, mediamtx, redis — all healthy |
| Staging PostgreSQL connection | Verified via `pg` (Node.js) |

## Migration Applied

Migration `20261127083000000-add-live-participants` applied successfully against staging database `tiknp` on `localhost:5432`:
- `live_sessions.max_video_participants` (int, NOT NULL, DEFAULT 16)
- `live_sessions.sfu_room_id` (varchar(128), nullable)
- `live_participants` table created with FKs to `live_sessions` and `users`
- Indexes: `IDX_lp_session_state`, `IDX_lp_user_session`
- CHECK constraint: `chk_live_sessions_max_video_participants` (1–16)
- Migration recorded in `migrations` table

## Pre-existing Issues (not Phase 1)

- `npm test` (run-tests.js + explore-tests.js) fails with `MODULE_NOT_FOUND: media-processing/media-processing.service` — pre-existing missing module, unrelated to Phase 1
- oxlint: native binding incompatible with Windows ARM64 — cannot run lint
- No `.env` file at project root initially (now present); staging DB verified and migration applied

## Test Runner

Live tests are run directly with tsx (not through `npm test` which uses the compiled `dist/`):
- `npx tsx test/unit/live-participant-tests.ts`
- `npx tsx test/unit/live-sessions-tests.ts`
