# Phase 3.1 — For You: Existing-System Audit

## Backend — verified source

**`GET /feed/for-you`** (`feed.controller.ts:14` → `feed.service.ts:61`):
- Optional-auth (`viewerId` nullable); anonymous gets unpersonalized feed.
- Candidates: ALL posts passing `applyPostVisibility` — **no follow restriction** (correct for For You).
- Ordering: `published_at DESC, id DESC` — **pure chronological, no ranking**.
- Cursor: base64 `{p: publishedAt, i: id}` timestamp pagination — not snapshot-based.
- Cache: `feed:for-you:{viewerId}:{cursor}` Redis, TTL 60s, best-effort — **caches rendered items incl. signed URLs** (see risks).
- Hydration: batch media/likes/saves; `isFollowing` via followedIds array; `sharesCount` hardcoded 0.
- **Bugs/limitations observed:** media loaded WITHOUT `processing_status` filter (may serve pending media); `mediaByPost` keyed by `m.post_id` (bigint→string) vs `p.id` (number) — same latent mismatch fixed in Following feed; no video-only eligibility; no not-interested/block re-check beyond visibility; signed-URL caching means expired signatures possible.

**Shared infra (reusable):** `applyPostVisibility` (blocks, privacy, follow-gated visibility), `post_events`/`post_views`/`user_interest_scores`/`interest_jobs` (all live, verified), `InterestService` (weights, decay, outbox), Redis client pattern, `PostsService.getFollowingFeed` ranking approach (pool→score→diversity→snapshot cursor→per-page revalidation) as the proven template.

## Frontend — verified

`Feed.tsx`: `loadForYouFeed` exists (stub→backend), `useFeedTracking` emits impression/progress/complete/replay/skip/not_interested with stable eventIds + retry queue. Following tab now does cursor infinite-scroll (Phase 2.3). For You tab has **no cursor pagination wired** — loads once.

## Database — verified

- `posts`: status/visibility/published_at/likes|comments|views_count — sufficient for eligibility+freshness+engagement.
- `post_media.processing_status='completed'` + `media_type='video'` — playable-media eligibility available.
- `post_hashtags`/`hashtags` — topic dims (composite PK, fixed).
- `post_views` (session-scoped, monotonic), `post_events` (event_id UNIQUE ledger), `user_interest_scores` (hashtag/creator, decay), `interest_jobs` (outbox) — all present.
- `post_events` impression rows enable "recently shown" suppression.
- **Missing:** category/language post metadata; creator avg-watch-time aggregates; trending velocity index (computable from post_views.viewed_at but no index).

## Signal audit

| Signal | Status |
|---|---|
| Completion %, watch ratio, replay | Implemented (post_events/post_views), usable |
| Like/share/save/comment/follow | Implemented (interest_jobs outbox), usable |
| Hashtag/creator interest | Implemented (user_interest_scores + decay), usable |
| Skip <10%, not_interested | Implemented (negative weights), usable |
| Profile visits, hides, unfollow-attribution | Missing/unsafe — exclude |
| Reports/blocks | Safety layer, NOT ranking signals |
| Client watch_seconds | Untrusted input — bounded by plausibility checks already in place; treat as weak signal only |

## Risks identified

1. Signed-URL caching in 60s Redis TTL → expired signatures; For You snapshot must cache IDs not rendered items.
2. `post_id` bigint/string normalization required everywhere (proven bug class).
3. For You pool is unbounded (all posts) — needs hard candidate limits + indexes on `published_at`, `status`.
4. No `viewed_at` index on post_views → trending queries would seq-scan at scale.
