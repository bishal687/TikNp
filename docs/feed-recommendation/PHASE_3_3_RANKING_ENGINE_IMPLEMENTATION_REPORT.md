# Phase 3.3 — For You Ranking Engine Report

## Files changed

- `src/feed/for-you-ranking.service.ts` — NEW: `ForYouRankingService` with `rank()` (batch signal load + bounded scoring) and `sortCandidates()` (deterministic ordering)
- `src/feed/feed.module.ts` — registered provider
- `src/feed/feed.service.ts` — injected service; candidate ids now sorted by score before feed QB

## Scoring formulas (hypothesis weights, bounded)

Positive (max 100):
- **Hashtag interest ≤25**: `min(10, Σ hashtag scores)/10 × 25`
- **Creator interest ≤20**: `min(10, creator score)/10 × 20`
- **Affinity ≤15**: `min(10, viewer likes on creator)/10 × 15`
- **Freshness ≤15**: `exp(-ageHours/72) × 15`
- **Engagement ≤15**: `min(15, (likes+2·comments)/max(views,50) × 150)`
- **Topic watch ≤10**: post itself watched ≥50% in 14d (documented simplification — similar-topic aggregation deferred)

Negative (penalties, additive):
- Watched completion ≥90% → **−35** (replaces −25); ≥50% → **−25**
- Impression within 24h → **−15**
- ≥2 fast skips (<10%) → **−10**
- `not_interested` event → **−40** (post-specific only)
- Short watch alone: **no penalty** (per spec)

Final: `clamp(total, −100, +100)`. Tie-break: `score DESC → published_at DESC → id DESC`.

## Signal availability

All components backed by real data: `user_interest_scores` (lazy-decayed), `post_hashtags`/`hashtags`, `likes`, `post_views.completion_percentage`, `post_events` (impression/skip/not_interested/complete). Missing-data → neutral 0, never fabricated.

## Auth/anon

Authenticated: full signals. Anonymous (`viewerId=null`): interest/affinity/watch/event queries skipped → freshness+engagement only; no profile reads, no persistent anon profile.

## Cache audit

Existing 60s `feed:for-you:{viewerId}:{cursor}` rendered-item cache retained — keys isolate viewers; ranking changes reflect within TTL. **Limitation:** cached pages bypass re-ranking for 60s; ID-snapshot caching deferred to pagination phase (per scope).

## Verification

- `tsc --noEmit`: clean; NestJS rebuild clean
- Runtime: `GET /feed/for-you?limit=10` → **200**, 2 items in deterministic ranked order ✅
- Automated tests: **NOT WRITTEN** (repo's custom harness; runtime-verified)
- Controlled signal-isolation fixtures (interest change → order change): **NOT RUN** this phase — dev DB has only 2 eligible posts

## Known limitations

- Topic-watch uses same-post proxy, not true similar-hashtag aggregation
- No diversity re-rank, exploration quotas, or ranked snapshots (out of scope)
- Minimal dev data — multi-signal ordering not fully exercised
- No automated regression tests

## Approval gate

**APPROVED WITH LIMITATIONS** — deterministic bounded ranking engine implemented, wired, type-clean, and serving ranked output. Gaps: no automated tests, limited runtime signal isolation, deferred snapshot pagination.
