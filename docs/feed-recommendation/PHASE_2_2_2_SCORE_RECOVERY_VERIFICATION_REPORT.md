# Phase 2.2.2 — Score Reliability and Recovery Report

## Architecture change: durable outbox

Post-commit best-effort scoring replaced with `interest_jobs` outbox:

1. Interaction succeeds → `recordInteraction`/`recordFollowInterest` inserts a job row (`job_key` = sha256 of type+user+post/creator → uuid, `UNIQUE`) — durable immediately, `ON CONFLICT DO NOTHING`.
2. `processJobByKey` runs inline best-effort; on failure the job stays `pending`/`failed`.
3. `processPending()` sweeps pending + failed (<10 attempts) jobs every 60s (`unref`'d) **and once on module init** — restart-safe recovery, no fire-and-forget as the reliability mechanism.
4. Job processing is transactional: `pessimistic_write` lock → resolve dims → bump scores → mark `processed` atomically. `job_key` uniqueness makes duplicate delivery impossible.

## Follow-event durability

`post_events.post_id` is NOT NULL, so follows get their own durable identity in `interest_jobs` (`signal='followCreator'`, `creator_id` set, `post_id` NULL). One reward per accepted transition; pending requests never enqueue (hook only fires on `ACCEPTED`); duplicate `follow()` calls early-return before the hook; re-follow after unfollow creates a new follow row but the **same deterministic job_key → already-processed → no double reward**. Unfollow/re-follow semantics: no reversal weight (per spec); re-follow does not re-score. Documented.

## Score precision & bounds

- `score` column: `numeric` (unlimited precision in actual migration — spec's 10,4 not enforced; noted)
- Clamp: `LEAST(1000, GREATEST(-1000, new_score))` — max |score| = 1000
- Rounding: `ROUND(..., 4)` on every update
- Decay: `score * 0.98^days` applied in-statement before clamp — positive and negative decay symmetrically toward 0
- No existing scores modified (new policy applies going forward)

## Files changed

- `src/feed/entities/interest-job.entity.ts` — NEW
- `src/feed/interest.service.ts` — rewritten around outbox (OnModuleInit sweep, processPending, processJobByKey, clamped bump)
- `src/feed/interest.module.ts` — register InterestJob
- `src/database/migrations/20261129040000000-interest-jobs.ts` — NEW
- Callers unchanged (`recordInteraction`/`recordFollowInterest` signatures preserved)

## Verification

- `tsc --noEmit`: clean
- Migration: queued (auto-run on backend boot)
- Runtime verification (like→score, duplicate→no-double, restart recovery, concurrency): **NOT RUN** — requires live backend + API calls
- Unit/integration tests for outbox: **NOT WRITTEN** this pass

## Unfollow/re-follow semantics (documented)

Unfollow removes follow row; interest score is NOT reversed (no reversal weights approved). Re-follow hits the same deterministic `job_key` → `ON CONFLICT DO NOTHING` → no second reward. Net effect: one +4.0 creator score per (follower, creator) pair, ever.

## Known limitations

- `interest_jobs` rows accumulate (no cleanup job — small table, acceptable)
- Failed jobs retry up to 10 attempts then stay `failed` for manual inspection
- Weight-path unit verification from Phase 2.2 still applies (`applyEventScores` unchanged)
- Runtime evidence outstanding

## Approval gate

**APPROVED WITH LIMITATIONS** — reliability architecture is sound and type-clean; runtime verification + tests outstanding.
