# Phase 1 — Implementation Roadmap

Incremental phases; each independently shippable. No demo data anywhere.

## Phase 2.1 — Event tracking (backend + client)

- **Backend:** `POST /posts/:id/events` batch endpoint; `post_views` upsert logic; `not-interested` endpoint; Redis event dedup.
- **Frontend:** `useVideoUpload`-style hook `useFeedTracking` — impression on mount, progress every 5s, complete/replay/skip detection, not-interested button in feed overflow menu.
- **DB:** verify `post_views` indexes; no schema change needed (fields exist).
- **API contract:** `{events:[{eventId,type,watchSeconds?,completionPct?,mediaDuration?}]}` → `{accepted: n}`.
- **Tests:** unit — upsert/dedup/validation; integration — event→post_views row.
- **Acceptance:** watch duration + completion populate `post_views` for real sessions.
- **Risk:** low. **Depends on:** nothing.

## Phase 2.2 — Interest profile

- **Backend:** `user_interest_scores` table + `InterestService.updateFromEvent()` called by event endpoint (async, fire-and-forget with retry); dimension extraction from post hashtags/categories/creator.
- **Frontend:** none.
- **DB:** new table + migration.
- **Acceptance:** after N events, `user_interest_scores` rows exist with expected sign (gaming watch → gaming score up).
- **Risk:** medium — weight tuning needs real data; ship conservative weights.

## Phase 2.3 — Following ranking upgrade

- **Backend:** `getFollowingFeed` — interaction-boosted ordering + watched-demotion; keep hard follow constraint.
- **Frontend:** wire `nextCursor` infinite scroll in Feed.tsx.
- **Acceptance:** only followed creators appear; new unwatched videos rank first; scroll loads page 2.
- **Risk:** low.

## Phase 2.4 — For You candidate generation + ranking

- **Backend:** `RecommendationService` in feed module — candidate union query, scoring function, diversification, watched-suppression; Redis candidate cache.
- **Frontend:** none (same endpoint contract).
- **DB:** read-only on existing + interest table.
- **Acceptance:** two users with different histories get measurably different feeds (test with seeded events); watched videos suppressed; creator diversity ≤2/page.
- **Risk:** medium-high — query perf; mitigate with candidate cap + Redis.

## Phase 2.5 — Quality measurement

- **Backend:** feed-quality endpoint or analytics: CTR (impression→like/share), completion avg per feed, exploration ratio actual.
- **Tests:** ranking unit tests with fixture scores.
- **Acceptance:** dashboard-able metrics exist.

## Cross-cutting

- **Files:** `backend/src/feed/{feed.service,feed.controller,recommendation.service,interest.service}.ts`, `posts/services/posts.service.ts` (events), `apps/user/src/pages/Feed.tsx`, new `apps/user/src/features/feed/useFeedTracking.ts`.
- **Do NOT touch:** live module, auth, storage.
- **Verification:** `tsc` both apps + targeted jest specs + manual two-account feed divergence test.

**STOP — awaiting approval to begin Phase 2.1.**
