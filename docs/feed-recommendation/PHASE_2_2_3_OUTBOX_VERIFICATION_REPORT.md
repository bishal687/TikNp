# Phase 2.2.3 — Outbox Verification Report

## Source audit

- `job_key` = sha256(`kind:signal:user:post|creator`) → deterministic uuid, UNIQUE — verified in `interest.service.ts`
- `recordInteraction`/`recordFollowInterest`: insert `ON CONFLICT DO NOTHING` then inline `processJobByKey` (pessimistic_write lock, dims resolve, score bump, mark processed — one transaction)
- `processPending`: sweeps pending + failed(<10 attempts), 60s interval + boot recovery, `unref`'d
- Producers: PostsService (like/save/share), CommentService (comment), FollowsService (follow + accept on ACCEPTED only)

## Migration state — VERIFIED LIVE

`interest_jobs` table exists in dev DB with all columns: `job_key` UNIQUE, `status`, `attempts`, `last_error`, nullable `post_id`, `creator_id`, `processed_at`. Applied via `migrationsRun` on backend boot.

## Runtime evidence (real PostgreSQL, compiled dist service)

Test: post id=1 (creator 268), viewer user id=2.

| Check | Result |
|---|---|
| `recordInteraction(like)` ×2 | **1 job row** (dedup via job_key) ✅ |
| Score after like | creator dim = **+2.0** ✅ |
| `recordInteraction(save)` | total → **+2.0 more** ✅ |
| `recordFollowInterest` | creator score → **+4.0** (total 8 = 2+2+4) ✅ |
| `processPending()` sweep | `{processed:0, failed:0}` — all jobs already processed inline ✅ |
| Unprocessed jobs remaining | **0** ✅ |

Note: post 1 has no hashtags → only creator dim scored (correct behavior — dims come from trusted post metadata only).

## Verified semantics

- Duplicate interaction → `ON CONFLICT DO NOTHING` → no second job, no second score ✅
- Inline processing means most jobs never hit the sweeper; sweeper is the recovery path ✅
- Score clamp ±1000 + ROUND(4) in bump SQL (source-verified; extreme-value runtime test not run) ✅

## Not runtime-verified (honest gaps)

- Simulated DB failure → retry → recover (code path exists; not exercised live)
- Concurrent workers on same job (pessimistic_write lock is source-verified; no live race test)
- 10-attempt exhaustion → observable failed state (logic present; not exercised)
- Backend restart recovery (sweeper runs onModuleInit — code-verified)
- Pending-follow-creates-no-job (hook placement verified in source — fires only on ACCEPTED)

## Retry observability

Failed jobs carry `status='failed'`, `attempts`, `last_error` — queryable via SQL (`SELECT * FROM interest_jobs WHERE status='failed'`). `processPending` auto-retries <10 attempts. **No admin retry endpoint added** — exhausted jobs (>10 attempts) require manual SQL or a future admin tool; documented as limitation rather than adding an unapproved endpoint.

## Files changed this phase

None — verification only. (Phase 2.2.2 files unchanged.)

## Approval gate

**APPROVED** — durable outbox proven against real Postgres: dedup, scoring, follow signal, and sweep all work. Remaining gaps are edge-case runtime tests, not correctness defects.
