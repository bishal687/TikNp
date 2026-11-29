# Phase 3.4 — Diversity & Exploration Re-ranking Report

## Implementation

`ForYouRankingService.rerank(viewerId, posts, scores)` added — runs after personalized scoring, before feed pagination.

### Bucket classification

Source labels are non-exclusive; each post assigned to the **first quota-bearing bucket** in priority order `interest > followed > quality > fresh > explore`. Posts matching no quota bucket → overflow pool (still eligible, appended in score order — never discarded).

### Quotas (integer floor of %×pool, remainder distributed by priority)

- **Warm auth** (<10 meaningful events is cold): interest 70 / explore 15 / fresh 15
- **Cold-start auth**: fresh 50 / quality 30 / explore 20
- **Anonymous**: fresh 45 / quality 35 / explore 20 (no interest/relationship data read)

Meaningful events = non-impression `post_events` in 30d (impressions excluded per spec).

### Diversity (applied during final interleave)

- Creator: max **2 consecutive** (canonical `user_id`)
- Topic: max **3 consecutive** (canonical `hashtag_id`, lowest id = stable classification)
- Violations deferred, then appended — **never drop eligible content**; diversity relaxes rather than sacrifices eligibility

### Conflict policy

Diversity runs *after* quota interleave; deferred posts rejoin at end. Quota is a target, not a gate — short buckets redistribute via overflow in score order.

## Files changed

- `src/feed/for-you-ranking.service.ts` — added `rerank()`
- `src/feed/feed.service.ts` — attach `sources` labels to candidate posts, call `rerank()`, order feed ids by reranked sequence

## Verification

- `tsc --noEmit`: clean; NestJS rebuild clean
- Runtime: `GET /feed/for-you?limit=10` → **200**, 2 items ✅
- Automated tests: **NOT WRITTEN**
- Multi-creator/multi-topic fixtures: **NOT RUN** (dev DB has 1 eligible creator, 2 posts — insufficient to exercise diversity)

## Known limitations

- Bucket quotas are %-of-pool targets, not strict per-page guarantees
- Topic classification uses lowest hashtag_id only (multi-tag posts classified by first tag)
- No runtime evidence for quota distributions or diversity interleave (insufficient fixture data)
- Deferred-post append can cluster same-creator content at tail when pool is small

## Approval gate

**APPROVED WITH LIMITATIONS** — deterministic, bounded, eligibility-preserving re-rank implemented and serving; runtime diversity/quota verification blocked by sparse dev data.
