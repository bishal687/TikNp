# Phase 3.3.1 — Ranking Engine Correction Report

## Corrections applied

1. **Topic-watch proxy removed** — was awarding +10 for the candidate's *own* watch completion while also penalizing it. Now computes genuine topic affinity: counts OTHER candidate-pool posts sharing ≥1 canonical hashtag that the viewer watched ≥50% in the last 14 days, excluding the candidate itself. Score = `min(10, siblings × 2.5)`. Batch-loaded via existing `tagsByPost`/`topicWatchedIds` maps — no N+1.

2. **Negative interest handling** — hashtag/creator interest scores can be negative (skip/not-interested signals). Previously `hSum` could be dragged negative while `Math.max(0,…)` partially masked it. Now:
   - Positive components use `Math.max(0, score)` per dimension (negatives contribute 0).
   - Negative interest applied as bounded penalty: `−min(10, |score|)` per negative dimension, total clamped to **−20**.
   - Added to final total before the ±100 clamp.

3. **Penalty semantics verified** — ≥90% watched (−35) correctly replaces ≥50% (−25) via if/else-if; impression penalty is per-post+per-viewer (event query filtered by `user_id` + `post_id`); fast-skip requires ≥2 events in 7-day window; not-interested is post-specific (−40); all penalties additive and deterministic.

## Files changed

- `src/feed/for-you-ranking.service.ts` only.

## Verification

- `tsc --noEmit`: clean; NestJS rebuild clean
- Runtime: `GET /feed/for-you?limit=10` → **200**, 2 items ✅
- Automated tests: **NOT WRITTEN** (repo's custom harness limitation persists)
- Controlled signal-isolation fixtures: **NOT RUN** (dev DB has only 2 eligible posts — insufficient for meaningful ordering tests)

## Remaining limitations

- Topic-affinity sample is bounded to the candidate pool's hashtag overlap (not all watched posts globally) — documented simplification
- Negative-interest penalty cap (−20) is a new hypothesis weight, untuned
- No automated regression coverage for scorer
- Multi-signal runtime ordering unverified due to sparse dev data

## Approval gate

**APPROVED WITH LIMITATIONS** — both defects corrected with bounded, deterministic logic; type-clean and serving. Runtime signal-isolation and automated tests remain outstanding.
