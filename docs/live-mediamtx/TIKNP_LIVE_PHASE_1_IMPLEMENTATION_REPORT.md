# TIKNP LIVE Phase 1 — Implementation Report

**Date:** 2026-11-27
**Scope:** P1-01 through P1-06 (participant + capacity foundation for 16-person interactive rooms)
**Environment:** Staging only. No production changes.
**Status:** IMPLEMENTATION COMPLETE — awaiting Phase 2 approval

## Summary

Phase 1 implements the participant and capacity foundation for interactive LIVE rooms, supporting up to 16 concurrent video participants per session. All work is additive: new entity, new service, new routes, new frontend components, and an additive database migration. No existing functionality was modified except non-breaking column additions to `live_sessions`.

## P1-01 — Database Schema + LiveParticipant Entity

### Changes
- **New entity:** `backend/src/live/entities/live-participant.entity.ts`
  - `LiveParticipant` entity with fields: `id` (bigint identity), `public_id` (uuid), `live_session_id` (bigint FK), `user_id` (bigint FK), `role` (guest/co-host/host), `media_state` (jsonb), `state` (active/left), `joined_at`, `left_at`, `sfu_identity_at`, `created_at`, `updated_at`, `version`
- **Modified entity:** `backend/src/live/entities/live-session.entity.ts`
  - Added `max_video_participants` (int, default 16)
  - Added `sfu_room_id` (varchar, nullable)
- **New migration:** `backend/src/database/migrations/20261127083000000-add-live-participants.ts`
  - Additive migration: adds columns to `live_sessions`, creates `live_participants` table with FKs to `live_sessions` and `users`, creates indexes, adds CHECK constraint (1–16)
  - `down()` is additive-safe (only drops CHECK constraint; no table/column drops)
- **Migration applied:** Confirmed applied against staging PostgreSQL database (`tiknp` on `localhost:5432`)

### Scope boundaries
- No LiveKit/mediasoup integration (SFU room ID column reserved for future use)
- No TURN/WebRTC media path
- Host counts toward the 16-person capacity

## P1-02 — LiveParticipantService + DTOs + Routes

### Changes
- **New service:** `backend/src/live/services/live-participant.service.ts`
  - `addParticipant(sessionPublicId, actorUserId, { userId, role })` — host adds a participant; duplicate active join is idempotent; guest cannot add others; capacity enforced atomically
  - `getParticipants(sessionPublicId)` — returns list + capacity metadata
  - `removeParticipant(sessionPublicId, participantPublicId, actorUserId)` — host-only; cannot remove non-active
  - `updateMediaState(sessionPublicId, participantPublicId, actorUserId, { mediaState, role })` — self media update; host-only role change
  - `issueMediaToken(sessionPublicId, participantPublicId, actorUserId)` — host issues SFU media token
  - `assertCapacity(sessionPublicId)` — returns remaining + atCapacity
  - `setCapacity(sessionPublicId, maxVideoParticipants, actorUserId)` — host-only; range 1–16; cannot reduce below active count
- **New DTO:** `backend/src/live/dto/participant.dto.ts`
  - `AddParticipantDto`, `ParticipantResponseDto`, `ParticipantsListDto`, `UpdateMediaStateDto`, `IssueMediaTokenDto`, `SetCapacityDto`, `CapacityAssertionDto`
- **New enums:** `backend/src/live/enums/live.enums.ts`
  - `LiveParticipantRole` (guest, co-host, host), `LiveParticipantState` (active, left)
- **Controller routes** (`backend/src/live/controllers/live.controller.ts`)
  - `POST /live/sessions/:sessionId/participants`
  - `GET /live/sessions/:sessionId/participants`
  - `DELETE /live/sessions/:sessionId/participants/:participantId`
  - `PATCH /live/sessions/:sessionId/participants/:participantId/media`
  - `POST /live/sessions/:sessionId/participants/:participantId/media-token`
  - `POST /live/sessions/:sessionId/capacity`
- **Module:** `backend/src/live/live.module.ts` — registered `LiveParticipant` entity and `LiveParticipantService`
- **Gateway:** `backend/src/live/live.gateway.ts` — added participant event emitters

### Auth model
- `forbidNonWhitelisted: true` on ValidationPipe — `maxVideoParameters` stripped by `updateSession`, so dedicated `setCapacity` method used instead of overloading `updateSession`
- Host is identified by `session.creator_id`; host counts toward capacity
- Guests cannot add, remove, or modify other participants; cannot change role or capacity

## P1-03 — Atomic Capacity Enforcement

- Capacity check uses `dataSource.transaction()` with pessimistic write lock on `LiveSession`
- Counts active participants within the transaction; rejects 17th participant with HTTP 409 `capacity_exceeded`
- Host counts toward the 16-person capacity limit
- `setCapacity` validates range (1–16) and refuses reduction below active participant count

## P1-04 — Media Token Issue

- `issueMediaToken` endpoint on `LiveParticipantService` and controller
- Host-only; returns `participantId`, `token`, `expiresAt`
- Token expiry is 1 hour from issue time

## P1-05 — Frontend Components

### New components
- `apps/user/src/features/live/components/ParticipantTile.tsx` — individual participant tile with role badge, media state indicators
- `apps/user/src/features/live/components/ParticipantList.tsx` — list view with capacity summary and participant tiles
- `apps/user/src/features/live/components/LayoutSelector.tsx` — grid layout selector (1x1, 2x2, 3x3, 4x4)
- `apps/user/src/features/live/types/live.types.ts` — added `LiveParticipant`, `ParticipantRole`, `ParticipantState`, `LiveRoomLayout` types
- `apps/user/src/features/live/api/liveApi.ts` — added participant API methods (add, get, remove, update media, issue token, set capacity, assert capacity)

### Modified
- `apps/user/src/features/live/pages/LiveRoomPage.tsx` — integrated `ParticipantList` into the live room UI

### Scope boundaries
- No Socket.IO Redis adapter
- No battles/games/gifts/moderation
- UI is presentational; API integration wired but not connected to a running backend in this environment

## P1-06 — Tests

- **New test:** `backend/test/unit/live-participant-tests.ts` — 19 tests, all PASS
  - addParticipant: host adds guest, duplicate idempotency, guest-cannot-add-others, capacity 409
  - getParticipants: list + capacity
  - removeParticipant: host removes guest, guest-cannot-remove, cannot-remove-non-active
  - updateMediaState: self media update, guest-cannot-update-other, host role change, guest-cannot-change-role
  - issueMediaToken: host issues, guest cannot issue
  - assertCapacity: remaining + atCapacity
  - setCapacity: valid range, out-of-range rejection, cannot-reduce-below-active, guest-cannot-change
  - requireSession: not found
- **Pre-existing test:** `backend/test/unit/live-sessions-tests.ts` — PASS (unhandled rejection fix applied separately, see below)

## Pre-existing Bug Fix

Fixed an unhandled promise rejection in `backend/src/live/services/live-sessions.service.ts` (`getOrCreateTerminationPromise`): `promise.finally()` created a secondary promise that rejected when the factory rejected, and nobody handled it. Added `.catch(() => {})` to the `finally()` call. This was a pre-existing bug exposed by Phase 1 test 7 (ownership rejection through `endSession` → `stopOrEnd` → `getOrCreateTerminationPromise`).

## Verification
- Backend `npx nest build`: PASS, 0 errors
- Frontend `npx tsc --noEmit`: PASS, 0 errors
- `live-participant-tests.ts`: 19/19 PASS, exit code 0
- `live-sessions-tests.ts`: PASS, exit code 0 (after fix)
- Docker compose config: valid
- Staging PostgreSQL: connected, migration applied successfully

## What is NOT included (deferred to Phase 2)
- LiveKit / mediasoup SFU integration (sfu_room_id column reserved)
- TURN server deployment
- Real WebRTC media path
- Socket.IO Redis adapter
- Battles, games, gifts, moderation
- Production deployment
