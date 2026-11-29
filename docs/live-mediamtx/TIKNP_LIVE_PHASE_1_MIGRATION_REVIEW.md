# TIKNP LIVE Phase 1 — Migration Review

**Date:** 2026-11-27
**Migration:** `backend/src/database/migrations/20261127083000000-add-live-participants.ts`
**Status:** REVIEWED AND APPLIED against staging database

## Migration Summary

Additive migration that introduces participant and capacity support for LIVE sessions. No existing tables or columns are dropped or modified destructively. All changes are backward-compatible.

### Changes Applied

#### 1. `live_sessions` table — add columns

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| `max_video_participants` | `int` | NO | `16` | Capacity limit, CHECK constrained to 1–16 |
| `sfu_room_id` | `varchar(128)` | YES | NULL | Reserved for future SFU integration |

Guard: Column only added if not already present (`findColumnByName` check).

#### 2. `live_participants` table — new table

| Column | Type | Nullable | Default | Notes |
|--------|------|----------|---------|-------|
| `id` | `bigint` | NO (PK) | generated identity | Primary key |
| `public_id` | `uuid` | NO (UNIQUE) | `gen_random_uuid()` | Public-facing identifier |
| `live_session_id` | `bigint` | NO | — | FK → `live_sessions.id` (CASCADE) |
| `user_id` | `bigint` | NO | — | FK → `users.id` (CASCADE) |
| `role` | `varchar(20)` | NO | `'guest'` | guest / co-host / host |
| `media_state` | `jsonb` | YES | NULL | `{ video, audio }` |
| `state` | `varchar(20)` | NO | `'active'` | active / left |
| `joined_at` | `timestamptz` | YES | NULL | |
| `left_at` | `timestamptz` | YES | NULL | |
| `sfu_identity_at` | `timestamptz` | YES | NULL | Reserved for SFU |
| `created_at` | `timestamptz` | NO | `now()` | |
| `updated_at` | `timestamptz` | NO | `now()` | |
| `version` | `int` | NO | — | Optimistic locking |

Guard: Table only created if `users` table exists (throws if not).

#### 3. Foreign Keys

| FK | Column | References | On Delete |
|----|--------|------------|-----------|
| `FK_55560e596cb08e7e6f5f4a37377` | `live_session_id` | `live_sessions.id` | CASCADE |
| `FK_3910db2a8be76f4a903a458f273` | `user_id` | `users.id` | CASCADE |

#### 4. Indexes

| Index | Columns | Purpose |
|-------|---------|---------|
| `IDX_lp_session_state` | `(live_session_id, state)` | Query active participants per session |
| `IDX_lp_user_session` | `(user_id, live_session_id)` | Query a user's participation in a session |

#### 5. CHECK Constraint

| Constraint | Expression | Purpose |
|------------|------------|---------|
| `chk_live_sessions_max_video_participants` | `max_video_participants >= 1 AND max_video_participants <= 16` | Enforce capacity range at DB level |

### `down()` Method

The `down()` method is **additive-safe**:
- Only drops the CHECK constraint (with `catch(() => {})` for idempotency)
- Does NOT drop tables, columns, or indexes
- If reversal is required, it must be done via a separate approved migration

This aligns with the project policy: "additive migrations only."

## Verification Against Staging Database

Migration was executed via TypeORM `runMigrations()` against `postgresql://tiknp:tiknp_password@localhost:5432/tiknp`. All 18 SQL statements executed successfully within a single transaction:
1. `ALTER TABLE live_sessions ADD max_video_participants` ✅
2. `ALTER TABLE live_sessions ADD sfu_room_id` ✅
3. `CREATE TABLE live_participants` ✅
4. `ALTER TABLE live_participants ADD FK live_session_id` ✅
5. `ALTER TABLE live_participants ADD FK user_id` ✅
6. `CREATE INDEX IDX_lp_session_state` ✅
7. `CREATE INDEX IDX_lp_user_session` ✅
8. `ALTER TABLE live_sessions ADD CHECK constraint` ✅
9. `INSERT INTO migrations` ✅

Migration recorded in `migrations` table as `AddLiveParticipants20261127083000000`.

## Risk Assessment

| Risk | Level | Mitigation |
|------|-------|------------|
| Column already exists | Low | `findColumnByName` guard prevents duplicate column errors |
| Table already exists | Low | TypeORM `createTable(..., true)` with `ifNotExists` |
| FK references missing table | Low | Guard checks `users` table exists before creating |
| CHECK constraint conflict | Low | Default 16 is within range; application validates 1–16 |
| Data loss on rollback | None | `down()` does not drop any data |

## Scope Boundaries

- No media server integration (sfu_room_id reserved for future Phase 2)
- No data migration of existing rows (new table, new columns with defaults)
- No breaking changes to existing schema
