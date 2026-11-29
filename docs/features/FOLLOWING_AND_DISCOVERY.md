# Following Feed and Discovery

Consolidated reference for TikNP follow relationships, the following feed, and Explore discovery.

**Sources:** `docs/backend/FOLLOW_SYSTEM.md`, `docs/backend/pages/FOLLOWING_PAGE_API.md`, `docs/backend/pages/FOLLOWING_PAGE_BACKEND.md`, `docs/backend/pages/FOLLOWING_PAGE_TEST_REPORT.md`, `docs/backend/FOLLOWING_FEED_API.md`, `docs/following/FOLLOWING_PAGE_REAL_DATA_IMPLEMENTATION.md`, `docs/following/FOLLOWING_PAGE_REAL_DATA_AUDIT.md`, `docs/backend/EXPLORE_API.md`, `docs/backend/EXPLORE_CACHE_STRATEGY.md`.

All responses follow the envelope `{ success, message, data }`. Base path: `/api/v1`. Follow/feed endpoints require `Authorization: Bearer <token>` (JWT guard).

**Evidence/dates:** audit performed 2026-11-10; real-data implementation complete 2026-11-11. Tests: FollowsService 9/9 + AuthService 3/3 = 12/12 PASS; real-data run 33 backend + 5 frontend PASS, 0 failed. Migrations: `1700000000000-initial-schema.ts`, `1700000000019-add-follow-status-index.ts`.

## Table of Contents

- [Follow System](#follow-system)
- [Follow States](#follow-states)
- [Follow Business Rules](#follow-business-rules)
- [Following Feed](#following-feed)
- [Following Page — Real Data Implementation (2026-11-11)](#following-page---real-data-implementation-2026-11-11)
- [Contract Resolution: FOLLOWING_FEED_API vs pages/FOLLOWING_PAGE_API](#contract-resolution-following_feed_api-vs-pagesfollowing_page_api)
- [Explore](#explore)
- [Explore Cache Strategy](#explore-cache-strategy)
- [Current Status vs Planned](#current-status-vs-planned)
- [Known Issues / Limitations](#known-issues--limitations)
- [Cross-References](#cross-references)

## Follow System

### Schema — follows table

| Column | Type | Description |
|---|---|---|
| id | BIGINT | Primary key (identity) |
| follower_id | BIGINT | FK → users.id (the user who follows) |
| following_id | BIGINT | FK → users.id (the user being followed) |
| status | VARCHAR(30) | `pending` / `accepted` / `blocked` (default: `accepted`) |
| created_at | TIMESTAMPTZ | Creation timestamp |

**Indexes:** `IDX_follows_follower_following` (unique, prevents duplicates); `IDX_follows_following_id`; `IDX_follows_follower_id`. The following-feed implementation additionally added `IDX_follows_follower_id_status` (`follower_id, status`) via migration `1700000000019-add-follow-status-index.ts` and `@Index(['follower_id', 'status'])` on the `Follow` entity.

## Follow States

| Status | Description |
|---|---|
| pending | Follow request sent, awaiting approval (private accounts only) |
| accepted | Follow relationship is active |
| blocked | Block relationship exists |

## Follow Business Rules

1. Self-follow prevention (400).
2. Block enforcement: users cannot follow or be followed by blocked users (403, both directions).
3. Duplicate prevention via unique constraint on `(follower_id, following_id)`.
4. Private accounts: follow creates a `pending` request requiring approval.
5. Public accounts: follow is `accepted` immediately.
6. Idempotency: repeated follow/unfollow requests are safe and return current state.
7. Request ownership: only the account owner can accept/reject incoming requests; only the requester can cancel a pending request.

## Follow Endpoints (7)

| # | Method | Endpoint | Purpose | Auth |
|---|--------|----------|---------|------|
| 1 | `POST` | `/users/:userId/follow` | Follow user (accepted immediately for public; pending for private) | Required |
| 2 | `DELETE` | `/users/:userId/follow` | Unfollow / cancel follow relationship | Required |
| 3 | `GET` | `/users/:userId/follow-status` | Check follow status vs target user | Required |
| 4 | `GET` | `/users/me/follow-requests` | List pending follow requests received by the authenticated user | Required |
| 5 | `POST` | `/users/me/follow-requests/:requestId/accept` | Accept a follow request | Required (owner) |
| 6 | `POST` | `/users/me/follow-requests/:requestId/reject` | Reject a follow request | Required (owner) |
| 7 | `DELETE` | `/users/:userId/follow-request` | Cancel a pending follow request sent by the authenticated user | Required (requester) |

Follow (1) body: `{ userId: "target-public-uuid" }`. Responses: follow → `{ status: "accepted" }`; unfollow → `{ status: "unfollowed" }` or `{ status: "not_following" }`; accept/reject/cancel → `{ status: "accepted" \| "rejected" \| "cancelled" }`. Follow-status → `{ status, is_following/isFollowing, is_private/isPrivate, is_blocked/isBlocked }`. Follow-requests → list of `{ id, follower_id, follower_username, follower_display_name, follower_avatar_url, created_at }`.

Errors: 400 cannot follow yourself; 403 cannot follow a blocked user; 404 target user not found.

## Following Feed

`GET /feed/following?cursor=&limit=&since=` — authenticated. Retrieve paginated posts from accounts the authenticated user follows (accepted follows only).

| Parameter | Type | Default | Description |
|---|---|---|---|
| cursor | string | null | Pagination cursor (base64 JSON `{p: publishedAt, i: id}`) |
| limit | number | 20 | Max posts per page; clamped 1–50 |
| since | string | null | Optional refresh timestamp |

Response: `{ success, message, data: { posts[], pagination: { nextCursor, hasMore } } }`. Ordering: `published_at DESC, id DESC` (stable tie-break); `take(limit + 1)` for `hasMore` detection.

**Feed business rules:** only posts from followed users (`status = accepted`); only published posts (`status = published`, `deleted_at IS NULL`); excludes drafts; excludes posts from users who blocked the viewer or whom the viewer blocked; public account posts visible to all followers; private account posts visible only with an accepted follow; no duplicate posts; newest first.

Tables used: `users`, `follows`, `posts`, `post_media`, `blocks`. Base migration `1700000000000-initial-schema.ts` creates all tables with foreign keys, indexes, and `pgcrypto`.

## Following Page — Real Data Implementation (2026-11-11)

**Status:** complete — builds pass, tests pass, ready for review (2026-11-11). Monorepo: `apps/user` (React/Vite frontend) + `backend` (NestJS API).

**Phase 1 — Mock-data removal:** orphaned `apps/user/src/pages/Following.tsx` deleted (6 hardcoded creators, hardcoded posts, fixed engagement counts; not imported or routed anywhere — confirmed by grep). `demoPosts` fallback removed from the following branch of `apps/user/src/pages/Feed.tsx`; the following branch now renders real API data only or a premium empty state. Remaining `demoPosts` references are confined to the for-you branch and unrelated pages (`Explore.tsx`, `Search.tsx`, `FeedOld.tsx`, root `App.tsx`) — out of scope. No fake API responses or hardcoded sample content remain in the production Following page.

**Phase 2 — Backend:** no new controller; reuses `GET /feed/following` (`JwtAuthGuard` → `PostsService.getFollowingFeed`). Changes to `posts.service.ts`: `FeedPost` interface gains `sharesCount`, `savesCount`; `getFollowingFeed` batch-loads share counts (`Share` repo) and save count + viewer save status (`Save` repo, single query); filters `PostMedia` to `processing_status = 'completed'`; `getPostById` returns `sharesCount`/`savesCount` for consistency. New migration `1700000000019-add-follow-status-index.ts` adds `IDX_follows_follower_id_status`; `Follow` entity gained `@Index(['follower_id', 'status'])`. No new endpoint required.

**Phase 3 — Interaction endpoints reused:** like/unlike, save/unsave, share, follow/unfollow, view (all `JwtAuthGuard`); comments (`GET/POST /posts/:postId/comments`, optional/Jwt); creator profile (`GET /users/:username`). LIVE gifts, wallet, chat, creator analytics intentionally not touched.

**Phase 4 — Frontend integration** (`Feed.tsx` following branch only; for-you branch untouched): calls `GET /feed/following?limit=20&cursor=<base64>` with bearer token (`tiknp_access_token`); cursor pagination with append, id dedupe, stop when `hasMore === false`; `AbortController` cancellation; per-request sequence id to ignore stale responses; `inflightRef` to block concurrent fetches for the same page; pagination reset on authenticated user change; 401 → login-required experience; manual retry; optimistic like/save/follow with rollback; counts synced from API; view recorded once per post per session (`viewedPostsRef`); double-tap routes to like in following mode; comment navigates to `/post/:id`; creator profile navigates to `/profile/:username`; sound info displayed but no sound-page route exists (documented limitation, not fabricated).

**Phase 5–7 — UI/states:** premium dark glassmorphism (design tokens `#0B0C10` / `#14161C` / `#1C1F27` / `#F23868`, glass classes); following-empty, following-skeleton, following-header, video-card-wrap; `prefers-reduced-motion` disables animation; loading/empty/error/"all caught up" pagination states.

**Phase 9 — Tests:** backend `run-tests.js` + `explore-tests.js`: 21 following-feed tests + 12 explore tests = 33 total, 0 failed; existing explore/hashtag suites unchanged and passing. Frontend `apps/user/test/feed-utils.test.ts` (Node `node:test`): 5 tests (creator/media mapping, missing-data handling, id dedupe, cursor append + hasMore, empty-page hasMore=false), all pass. Logic extracted to `apps/user/src/lib/feed-utils.ts` (`normalizePost`, `dedupeById`, `appendPage`).

**Builds:** backend `npm run build` PASS; backend tests 33 passed, 0 failed; `apps/user` `npm run build` (`tsc -b && vite build`) PASS (typecheck clean; one chunk-size warning only); `apps/user` tests 5 passed, 0 failed.

**Regression:** for-you/home feed, video playback, profile navigation, existing interactions, authentication untouched. Unrelated pages not modified (`FollowingList.tsx`, `Followers.tsx`, `Comments.tsx`, data files).

**Remaining limitations:** media-serving route missing (`/api/v1/media/:storage_key` URLs generated but no `@Controller('media')` — pre-existing, affects For You equally); no sound-page route; `pages/Comments.tsx` still mock-based; `toggleShare` always creates a record (no server-side dedupe); time-sensitive `computeHashtagTrendingScore` can be flaky around `Date.now()` boundaries (pre-existing, unrelated).

**Files changed:** backend `posts.service.ts`, `follows/entities/follow.entity.ts`, migration `1700000000019-add-follow-status-index.ts`, `test/unit/run-tests.js`; frontend `pages/Feed.tsx`, `lib/feed-utils.ts`, `test/feed-utils.test.ts`, `src/index.css`; `pages/Following.tsx` deleted.

## Contract Resolution: FOLLOWING_FEED_API vs pages/FOLLOWING_PAGE_API

**Conflict:** `docs/backend/FOLLOWING_FEED_API.md` specifies `GET /feed/following` with query `cursor`, `limit` (default 10, max 20) and response `{ data: { items[], nextCursor, hasMore } }`. `docs/backend/pages/FOLLOWING_PAGE_API.md` and `docs/backend/pages/FOLLOWING_PAGE_BACKEND.md` specify `limit` default 20, max 50, and response `{ data: { posts[], pagination: { nextCursor, hasMore } } }`.

**Resolution:** the pages contract is authoritative for the following feed: **default 20, max 50, response key `posts[]`**. `FOLLOWING_FEED_API.md` (default 10/max 20/items[]) is a stale stub and is superseded. The real-data implementation (2026-11-11) uses `GET /feed/following?cursor=&limit=` with limit clamped 1–50 and the `posts[]` shape, consistent with `FOLLOWING_PAGE_BACKEND.md`.

## Explore

| # | Method | Endpoint | Purpose |
|---|--------|----------|---------|
| 1 | `GET` | `/explore` | Explore overview: featured, trending videos, popular creators, trending hashtags, categories |
| 2 | `GET` | `/explore/trending` | Trending videos, cursor-paginated (filters: `category`, `period`) |
| 3 | `GET` | `/explore/creators` | Popular creators, cursor-paginated |
| 4 | `GET` | `/explore/hashtags` | Trending hashtags, cursor-paginated (filter: `period`) |
| 5 | `GET` | `/explore/categories` | Available discovery categories |

All Explore endpoints require JWT auth. Query params: `cursor` (optional), `limit` (optional, default 20, max 50); trending/hashtags also accept `period` (`1h`, `24h`, `7d`, `30d`, `all`). Cursor-based pagination; cursor is base64-encoded JSON with sort key + item ID.

**DTOs:** `TrendingVideoDto` (id, caption, publishedAt, viewsCount, likesCount, commentsCount, trendingScore, creator, media, hashtags); `TrendingHashtagDto` (id, name, usageCount, trendingScore, postCount); `PopularCreatorDto` (id, username, displayName, avatarUrl, isVerified, followerCount, postCount, trendingScore); `ExploreCategoryDto` (id, name, description, postCount).

**Categories:** the source `EXPLORE_API.md` defines 6 categories (music, dance, comedy, food, travel, tech), each with `postCount: 0`. The figure of 8 categories could not be verified in the source — [UNKNOWN/discrepancy].

**Privacy:** private account posts visible only to followers; blocked users excluded both directions; suspended/deleted accounts excluded; only published non-deleted posts in trending; unauthenticated users see only public posts when auth is bypassed.

**Trending scoring** uses the shared algorithm: `score = (views × 1 + likes × 5 + comments × 10) × decay` (half-life 24h), creator cap 3 posts per creator; hashtag and creator trending formulas as in `TRENDING_ALGORITHM.md`.

## Explore Cache Strategy

**Status: planned only — not yet used.** Redis is configured in the Docker Compose stack but is not used for Explore Page caching.

**Cache keys** (all include viewer `userId` to prevent personalized-content leakage):
- `tiknp:explore:overview:{userId}`
- `tiknp:explore:trending:{userId}:{category}:{period}:{cursor}`
- `tiknp:explore:creators:{userId}:{cursor}`
- `tiknp:explore:hashtags:{userId}:{period}:{cursor}`

**TTL:** explore overview 60s; trending videos 120s; popular creators 300s; trending hashtags 180s.

**Invalidation:** new post published / post deleted or hidden / follow or unfollow / block or unblock / like or comment added — invalidate affected explore entries. Pattern-based invalidation via Redis `SCAN` considered.

**Safe to cache:** trending video lists, trending hashtags, popular creators, discovery categories (static). **Personalized (user-specific keys):** explore overview, isLiked status, isFollowing status. **NOT to cache:** individual post content, real-time engagement counts.

**Implementation:** cache-aside — check cache first, fall back to database, populate on miss using Redis `SET`/`SETEX` with `EX`; invalidation via `DEL`/`UNLINK`.

## Current Status vs Planned

| Area | Status |
|---|---|
| Follow system (7 endpoints, pending/accepted/blocked) | Implemented |
| Follow requests accept/reject/cancel | Implemented |
| Follow states + business rules | Implemented |
| Following feed (`posts[]`, default 20/max 50) | Implemented (per pages contract; stub `FOLLOWING_FEED_API.md` superseded) |
| Real-data following page (2026-11-11) | Implemented; mock removed; 33 backend + 5 frontend tests PASS |
| Migration `1700000000019-add-follow-status-index.ts` | Implemented |
| Follow index `IDX_follows_follower_id_status` | Implemented |
| Explore (5 endpoints, DTOs, categories) | Implemented |
| Explore cache strategy | Planned only — Redis configured, not used |
| Following feed Redis cache | Not implemented (per 2026-11-10 audit) |
| Media-serving `@Controller('media')` route | Not implemented (pre-existing, app-wide) |

## Known Issues / Limitations

- **Contract conflict resolved:** `FOLLOWING_FEED_API.md` (default 10/max 20/`items[]`) vs `pages/FOLLOWING_PAGE_API.md` (default 20/max 50/`posts[]`) — pages contract wins; stub superseded.
- **Media-serving route missing:** no `@Controller('media')` in the backend; `/api/v1/media/:storage_key` URLs depend on an external proxy/CDN outside this repo. Pre-existing, affects For You and Explore equally.
- **Explore cache not implemented:** strategy documented but unused; no cache invalidation on interactions.
- **Following feed not cached:** per the 2026-11-10 audit, `getFollowingFeed` does not cache (for-you first page is cached per-user, TTL 60s).
- **Share dedupe:** `toggleShare` always creates a share record (no server-side dedupe); client displays returned `shareCount`.
- **View dedupe:** no deduplication at the view API level (see `VIDEO_POSTS_AND_FEED.md` for the cross-doc contradiction).
- **Comments page:** `pages/Comments.tsx` still uses mock data; not wired to the backend comment API (out of scope).
- **Sound page:** no sound-page route exists in the app; sound is displayed but not wired to a dedicated page.
- **Test environment:** PostgreSQL/Redis not available in tests; mocked repositories used; no E2E tests against a real database.
- **Orphaned mock page:** `apps/user/src/pages/Following.tsx` deleted in the real-data implementation (was 100% mock, not routed).

## Cross-References

- `VIDEO_POSTS_AND_FEED.md` — post draft/publish lifecycle, engagement, For You feed, trending, hashtags, media processing, upload page redesign.
- `../infrastructure/STORAGE_AND_MEDIA_PROCESSING.md` — storage/media infrastructure (referenced; target not yet written).
- `../architecture/DATABASE_ARCHITECTURE.md` — database architecture (referenced; target not yet written).
- `../quality/KNOWN_ISSUES.md` — project-wide known issues register (referenced; target not yet written).