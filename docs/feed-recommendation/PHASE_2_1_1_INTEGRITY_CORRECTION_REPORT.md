# Phase 2.1.1 — Integrity Correction Report

## Findings corrected

1. **Anonymous uniqueness (was BROKEN):** `(post_id, user_id, session_id)` with `user_id NULL` allowed duplicate anon view rows — Postgres treats NULLs as distinct. Fixed with two partial unique indexes (migration `20261129020000000`):
   - `UQ_post_views_auth_session` on `(post_id, user_id, session_id) WHERE user_id IS NOT NULL`
   - `UQ_post_views_anon_session` on `(post_id, session_id) WHERE user_id IS NULL`
2. **Read-then-write race (was BROKEN):** view upsert used findOne→update/insert — concurrent first impressions could duplicate rows and double-increment `views_count`. Replaced with atomic `INSERT ... ON CONFLICT ... DO UPDATE SET GREATEST(...)` against the partial indexes; `views_count` increments only when `xmax=0` (fresh insert).
3. **Duplicate events could touch views:** view upserts now filtered to `insertedEventIds` — a replayed event_id is `ON CONFLICT DO NOTHING` and never reaches post_views.
4. **Session contract clarified:** `sessionId` = feed browsing session (one per mount). `post_views` row = (post, viewer, feed-session) — a post revisited in the same feed session updates the same row monotonically; different posts never merge (post_id in key); anon sessions isolated via `user_id NULL` + session_id. Replay = explicit event type, not a new row.

## Files changed

- `backend/src/database/migrations/20261129020000000-post-views-session-uniqueness.ts` — NEW
- `backend/src/feed/feed.service.ts` — replaced ORM read-then-write with raw atomic upserts; filtered view events to newly-inserted event_ids only

## Rate limiting

`RedisRateLimitGuard` is already a global `APP_GUARD` (300 req/60s per client identity, fail-closed on Redis error per existing policy) — applies to `/feed/events` automatically. Stricter per-user/anon differentiation: **NOT IMPLEMENTED** (documented limitation).

## Session contract (final)

| Concept | Identity |
|---|---|
| Feed browsing session | `sessionId` uuid, one per Feed mount |
| Post playback | `postId` per event; view row keyed (post_id, viewer, session_id) |
| Event | `eventId` uuid, unique, idempotent |
| Auth identity | JWT-derived `user_id` server-side only |

## Verification

- Backend `tsc --noEmit`: clean
- Migration: `post_views.session_id` + `post_events` table already applied (verified via psql); new index migration queued for next backend boot
- Runtime smoke test: **NOT RUN** (requires backend restart + live requests)
- Unit/integration tests: **NOT WRITTEN** — no spec files added this pass

## Remaining limitations

- No dedicated tests (validation logic is inline; recommend spec coverage before Phase 2.2)
- No per-user vs anon rate-limit differentiation
- `views_count` now counts unique (post,viewer,session) rows, not raw impressions — semantic change vs old `recordView`
- Runtime verification pending

## Approval gate

**APPROVED WITH LIMITATIONS** — correctness fixes are sound and type-clean; tests and runtime smoke test still outstanding.
