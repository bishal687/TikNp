# Phase 2.2 — Interest Profile Implementation Report

## Phase 2.1 preflight

Verified in source + live DB: `post_events` table exists, `event_id UNIQUE`, partial unique indexes `UQ_post_views_auth_session`/`UQ_post_views_anon_session` applied, atomic `ON CONFLICT ... GREATEST` upserts in `recordFeedEvents`, view updates filtered to newly-inserted event_ids. **Foundation: SAFE.**

## Files changed

- `src/feed/entities/user-interest-score.entity.ts` — NEW
- `src/feed/interest.service.ts` — NEW
- `src/feed/feed.service.ts` — inject InterestService; apply scores inside event transaction
- `src/feed/feed.module.ts` — register entity + provider
- `src/database/migrations/20261129030000000-user-interest-scores.ts` — NEW

## Design

- **Dims:** `hashtag` (canonical: lowercase, no `#`, from `post_hashtags→hashtags.name`) + `creator` (internal user_id). **Category/language SKIPPED — no such columns exist in post schema** (verified; not fabricated).
- **Weights:** complete≥90% +3.0; complete 50–90% +1.5×watchRatio; replay +1.0; skip<10% −1.5; not_interested −5.0. Progress/impression = 0 (no per-tick reward). Like/share/save/comment/follow weights defined; `recordInteraction()` API ready but **not yet wired into posts/follows services** — documented gap.
- **Idempotency:** scores applied inside the same DB transaction as event inserts, only for `insertedEventIds` — a duplicate event can never re-score.
- **Decay:** lazy, in-statement — `score * 0.98^(elapsed_days) + weight` on upsert; read path applies same decay without writing. Repeated reads can't double-decay.
- **Anon:** `user_id NULL` events skipped — no profiles for anonymous.
- **Cold start:** empty profile until ≥1 valid signal; `getUserInterests` returns [] — ranking phase can detect cold start by row count.

## Tests / verification

- `tsc --noEmit`: clean; `nest build`: clean
- Weight verification via compiled dist (project uses custom `test/unit/run-tests.js` harness requiring dist, not jest):
  - complete 95% → +3.0 ✅
  - complete 60% @50% watch → +0.75 ✅
  - skip 5% → −1.5 ✅; skip 50% → no score ✅
  - not_interested → −5.0 ✅
  - anonymous → no score ✅
  - progress/impression → no score ✅
- DB migration: queued (auto-runs on next backend boot); table not yet verified in psql
- Concurrency/retry integration tests: **NOT RUN**

## Known limitations

- `recordInteraction` not wired to like/save/share/comment/follow endpoints yet
- Category/language dims unavailable (schema gap)
- No runtime DB verification of score persistence yet
- Rebuild/reconciliation operation not implemented (not required yet)

## Approval gate

**APPROVED WITH LIMITATIONS** — core engine correct and verified at unit level; interaction wiring + runtime DB verification outstanding.
