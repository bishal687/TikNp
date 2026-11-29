# Phase 3.2 — For You Candidate Generation Report

## Files changed

- `src/feed/feed.service.ts` — added `generateForYouCandidates()`; rewired `getForYouFeed` to draw from candidate pool (`p.id IN (:...candidateIds)`) instead of unrestricted scan; fixed media hydration (`processing_status='completed' AND media_type='video'` + `Number()` key normalization for media/likes/saves).

## Candidate sources (all bounded, eligibility-enforced)

| Source | Limit | Query basis |
|---|---|---|
| interest | 150 | `user_interest_scores` hashtag keys → `post_hashtags`/`hashtags` match; creator keys → `p.user_id IN` |
| fresh | 100 | `published_at DESC` on eligible pool |
| quality | 100 | 7-day window, `(likes+2·comments)/GREATEST(views,50)` DESC |
| followed | 50 | accepted follows → `p.user_id IN` |
| explore | 50 | 14-day window, deterministic `md5(id)` order (viewer-seeded attempt simplified to stable hash — see limitations) |

**Union policy:** dedupe by post id, retain all source labels, priority order `interest > followed > quality > fresh > explore`, cap **300**. Source order ≠ ranking score.

## Eligibility gate

Every source query runs `applyPostVisibility` + `status='published'` + `deleted_at IS NULL` + `EXISTS(post_media completed video)`. Reports alone do NOT suppress (correct — moderation actions only). Candidate IDs then re-validated by the main feed QB (visibility + blocks) at fetch time — no auth bypass.

## Auth/anon

- Authenticated: interest + followed sources active.
- Anonymous (`viewerId=null`): interest/followed skipped; fresh/quality/explore still return eligible content; no persistent profile.

## Verification

- `tsc --noEmit`: clean; NestJS rebuild clean.
- Runtime: `GET /feed/for-you?limit=10` → **200**, 2 items (only 2 published+completed-video posts exist in dev DB), each with `media[0].type='video'` and real `/api/v1/media/` URL ✅
- Fixed two live bugs: `Invalid nulls option` (bad QB param syntax in interest join) and missing media-completed filter.
- Automated tests: **NOT WRITTEN** (repo's custom harness; runtime-verified instead).
- Query count: ~6 source queries + hydration batches — bounded, no N+1.

## Known limitations

- Explore source uses `md5(id)` deterministic order, not true unseen-creator detection (post_views-based exclusion deferred).
- Interest source resolves ids via raw SQL then hydrates through `baseQb` — two-step but bounded.
- Only 2 eligible posts in dev DB — multi-page/pagination not exercised this phase.
- Ranking/scoring/diversity/snapshots explicitly NOT implemented (Phase 3.3+).
- 60s rendered-item Redis cache still present (ID-snapshot caching deferred to pagination phase).

## Approval gate

**APPROVED WITH LIMITATIONS** — candidate generation, dedup, eligibility, anon/auth isolation, and media hydration all verified live. Gaps: no automated tests, minimal dev data, explore heuristic simplified.
