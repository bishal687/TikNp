# TikNP Following Page — Real Data Audit

**Project:** TikNP (monorepo: `apps/user` React frontend, `backend` NestJS API, `packages/shared`)
**Audited area:** Following page / feed (`/following`)
**Date:** 2026-11-10
**Auditor:** Kilo (software engineering agent)

---

## 1. Objective summary

Upgrade the Following page from mock data to real authenticated user data from the NestJS backend, with a premium dark glassmorphism UI, real cursor-paginated posts from followed creators, real interactions, and correct privacy/block enforcement.

---

## 2. Frontend — routed "Following page"

### 2.1 Route resolution

`main.tsx` renders `src/app/App.tsx` (NOT the stale duplicate at `src/App.tsx`).

In `src/app/App.tsx:90`:

```tsx
<Route path="/following" element={<Feed initialFeed="following" />} />
<Route path="/following/:id?" element={<FollowingList />} />
```

react-router v6 static routes outrank parametric ones, so:

| Path | Component | Purpose |
|------|-----------|---------|
| `/` | `Feed` (`initialFeed="forYou"`) | Home / For You |
| `/following` | `Feed` (`initialFeed="following"`) | **Following feed (production page)** |
| `/following/:id?` | `FollowingList` | Followed-users list of a profile |

**Conclusion:** the production Following page is `apps/user/src/pages/Feed.tsx` in `following` mode. `pages/Following.tsx` exists but is **not imported or routed anywhere** — it is orphaned dead code containing hardcoded mock creators/posts (pravatar.cc avatars, picsum.photos thumbnails, fixed engagement counts).

### 2.2 `src/pages/Feed.tsx` — current behavior (following mode)

- Calls `GET /feed/following?limit=10` via `api` (`src/services/api.ts`, base `VITE_API_BASE_URL ?? http://localhost:3001/api/v1`, token from `localStorage.tiknp_access_token`).
- **Mock fallback:** on *any* error or empty/`undefined` response it falls back to `demoPosts` from `src/data/demo.ts` (hardcoded post array with fake views/likes/shares/saves and `https://interactive-examples.mdn.mozilla.net` video URLs). This violates the no-mock-data requirement.
- No cursor pagination: single `limit=10` request, no `nextCursor`, no load-more.
- `postIndex`-based single-video cinematic player (prev/next). `post.media[0].url` used directly as `<video src>`.
- Interactions are local-only (`setIsLiked`, `setIsSaved`) — nothing is persisted to the backend.
- Follow button is a no-op comment (`/* follow logic */`).
- Double-tap sets local `isLiked` only.
- Auth: `useRequireAuth()` opens the auth modal for protected actions; 401 responses are silently swallowed for the following branch (`if (!(e?.statusCode === 401 ...)) setApiError(...)`), then demoPosts fallback renders.

### 2.3 API client (`src/services/api.ts`)

- `tiknp_access_token` in localStorage, sent as `Authorization: Bearer`.
- Dispatches `tiknp:unauthorized` window event on 401; `AuthContext` listens and clears the session.
- **No AbortController/cancellation support.**
- **No retry/refresh logic.** `AuthContext.refreshSession()` exists but is not wired into failed requests.
- Methods: `get`, `post`, `delete`, `patch`.

### 2.4 Auth (`src/contexts/AuthContext.tsx`)

- Reads `tiknp_access_token` + `tiknp_user` from localStorage on mount; validates JWT expiry client-side.
- `login`, `logout`, `setAuth`, `refreshSession` (POST `/auth/refresh`).
- `isAuthenticated = !!token`.

### 2.5 UI components available (`src/components/ui.tsx`)

`Avatar`, `Button` (primary/secondary/outline/ghost/danger), `IconButton`, `VerifiedBadge`, `FollowButton`, `EmptyState`, `Skeleton`, `Toast`, `Dialog`, `Input`, `FollowListItem`. Design tokens in `src/index.css` (`--color-bg #0B0C10`, `--color-surface #14161C`, `--color-brand #F23868`, glass classes `.glass-card`, `.glass-nav`, `.glass-elevated`, `.ambient-glow`, focus-visible ring).

### 2.6 Mock data sources found in/around the Following page

| Source | File | Content |
|--------|------|---------|
| `creators` array | `pages/Following.tsx:11-18` | 6 hardcoded creators with pravatar.cc avatars, fixed follower counts |
| `suggested` / `trending` / `topics` | `pages/Following.tsx:20-27` | Hardcoded lists |
| `PostCard` mock mapping | `pages/Following.tsx:29-142` | `thumb`, `time: 'now'`, `shares: 0`, `saves: 0`, fake avatar fallback |
| `demoPosts` fallback | `pages/Feed.tsx:57,63` | `src/data/demo.ts` — 12 hardcoded posts, used on error/empty for both feeds |
| `users` / `suggestedUsers` / `trendingHashtags` | `pages/Feed.tsx:255-321` | Mock right-panel cards (used by for-you branch; not part of following feed output) |
| Right panel in `pages/Following.tsx:416-473` | `pages/Following.tsx` | Suggested creators/trending/topics — all hardcoded |

### 2.7 Other components reviewed

- `components/PostInteractions.tsx` — reusable cinematic like/comment/save/share/mute controls with double-tap detection and animated heart; not currently wired to Feed.
- `components/CinematicVideoCard.tsx` — standalone demo card (unsused in routes).
- `pages/Comments.tsx` — mock comments (`seedComments`, pravatar avatars); backend comment API exists at `POST/GET posts/:postId/comments` but the page is not wired to it.
- `pages/Profile.tsx` — real API patterns: `GET /users/:username`, `GET /users/:id/follow-status`, follow/unfollow via `POST/DELETE /users/:userId/follow`.

---

## 3. Backend audit

### 3.1 Following feed endpoint (already exists)

`GET /feed/following` — `src/feed/feed.controller.ts:27-36`
- Guard: `JwtAuthGuard` (authenticated only — correct).
- Handler calls `PostsService.getFollowingFeed(user.id, cursor, limit)`.
- Response shape: `{ success, message, data: { items, nextCursor, hasMore } }`.

`PostsService.getFollowingFeed` — `src/posts/services/posts.service.ts:149-368`
Already enforces server-side:
- Authenticated viewer (guard).
- Accepted follow relationships (`innerJoin Follow ... follower_id = viewerId AND status = accepted`).
- Account status: `user.account_status = 'active'` (excludes suspended/deleted).
- Post status: `published`, `deleted_at IS NULL`.
- Visibility: `public` or `followers_only` (followers_only is reachable because the viewer already follows the creator).
- Blocks: excludes users blocked by the viewer or blocking the viewer (both directions).
- Creator info: `public_id`, `username`, `full_name`, `avatar_storage_key` (signed via `generateMediaUrl`), `is_verified`.
- Engagement: `likes_count`, `comments_count`, `views_count` from post counters; `isLiked` batched from `likes` table.
- Ordering: `post.published_at DESC, post.id DESC` (stable tie-break).
- Pagination: cursor-based (base64 JSON `{p, i}`), `take(limit + 1)` for hasMore detection, limit clamped to 1..50.
- Batch loading: media, likes, hashtags, mentions (no N+1 on the main query).
- Response interface: `FeedPost` / `FollowingFeedResponse`.

**Gaps identified vs. requirements:**

| Requirement | Status | Gap |
|-------------|--------|-----|
| Share count | ❌ Missing | `FeedPost` has no `sharesCount`; `Share` entity + `toggleShare` exist but count isn't returned. |
| Save status | ❌ Missing | `FeedPost` has no `isSaved`; `toggleSave` exists but save state isn't returned. |
| Unavailable/deleted media restriction | ⚠ Partial | `PostMedia` has no `deleted_at`; media is returned regardless of `processing_status` (pending/failed media would produce unplayable URLs). |
| Follow index for `(follower_id, status)` | ⚠ Partial | Follow entity indexes: `unique(follower_id, following_id)`, `(following_id)`, `(follower_id)`. The following-feed join filters on `status = accepted` with no status index. |
| Media-serving route | ❌ Missing | All services generate `/api/v1/media/:storage_key` URLs, but **no `@Controller('media')` route exists** in `src/`. Media playback depends on an external proxy/CDN not present in this repo. Pre-existing app-wide condition (affects For You equally). |

### 3.2 Interaction endpoints (already exist)

| Interaction | Endpoint | Guard | Notes |
|-------------|----------|-------|-------|
| Like | `POST posts/:postId/like` | JwtAuthGuard | `toggleLike` returns `{ liked, likesCount }`; creates like notification |
| Unlike | `DELETE posts/:postId/like` | JwtAuthGuard | Same service method (toggle) |
| Save | `POST posts/:postId/save` | JwtAuthGuard | `toggleSave` returns `{ saved, saveCount }` |
| Unsavе | `DELETE posts/:postId/save` | JwtAuthGuard | Toggle |
| Share | `POST posts/:postId/share` | JwtAuthGuard | `toggleShare` returns `{ shared, shareCount }` (always creates; no dedupe) |
| View | `POST posts/:postId/view` | JwtAuthGuard | `recordView` returns `{ recorded, viewCount }`; no dedupe in service |
| Follow | `POST users/:userId/follow` | JwtAuthGuard | `FollowsService.follow`; private accounts create PENDING request |
| Unfollow | `DELETE users/:userId/follow` | JwtAuthGuard | |
| Follow status | `GET users/:userId/follow-status` | JwtAuthGuard | `{ isFollowing, isPrivate, isBlocked, status }` |
| Comments | `GET/POST posts/:postId/comments` | Optional/Jwt | Cursor-paginated comments |

### 3.3 Entities relevant to the following feed

- `Post` (`id`, `public_id`, `user_id`, `caption`, `visibility`, `status`, `likes_count`, `comments_count`, `views_count`, `published_at`, `deleted_at`) — indexes on `user_id`, `status`, `visibility`, `published_at`.
- `PostMedia` (`post_id`, `media_type`, `storage_key`, `thumbnail_key`, `processing_status`, `duration_seconds`, `display_order`) — index on `post_id`, unique `post_id + display_order`.
- `User` (`public_id`, `username`, `full_name`, `avatar_storage_key`, `is_verified`, `is_private`, `account_status`, `deleted_at`).
- `Follow` (`follower_id`, `following_id`, `status`, `created_at`).
- `Block` (`blocker_id`, `blocked_id`).
- `Like`, `Save`, `Share`, `PostView`, `Hashtag`, `PostHashtag`, `Mention`.

Database: TypeORM + Postgres, `synchronize: false`, migrations run on startup. One migration present (`1700000000005-AddWalletTables.ts`; initial schema migration file exists at `1700000000000-initial-schema.ts`).

### 3.4 Redis caching

`FeedService.getForYouFeed` caches per-user first page (60s). `getFollowingFeed` (in PostsService) does **not** cache. No cache invalidation on interactions.

---

## 4. Endpoint to use

**`GET /feed/following?cursor=<base64>&limit=<1..50>`** (auth required)

Already implements everything required for the following feed except `sharesCount` and `isSaved` in the response and filtering out non-completed media. No new endpoint is required; only additions to `PostsService.getFollowingFeed` + one DB index.

---

## 5. Authentication architecture

- Access token in `localStorage.tiknp_access_token`; user profile in `localStorage.tiknp_user`.
- `AuthProvider` restores session on mount, validates JWT `exp`, listens to `tiknp:unauthorized` and clears session.
- `refreshSession()` posts to `/auth/refresh`.
- All feed/interaction/follow endpoints require the bearer token (`JwtAuthGuard`); `/feed/following` rejects unauthenticated requests with 401.

---

## 6. Pagination

Cursor-based, opaque base64 JSON `{p: publishedAt ISO, i: id}`, ordering `published_at DESC, id DESC`. `take(limit + 1)` detects `hasMore`; next cursor encoded from the last returned item. Stable, no duplicates, no skips given stable ordering. Limit clamped 1–50 on the backend.

---

## 7. Required changes

### Backend (`backend/src/posts/services/posts.service.ts`)
1. Add `sharesCount: number` and `isSaved: boolean` to `FeedPost` interface.
2. Batch-load share counts per post (`Share` repository) and save status for viewer (`Save` repository) in `getFollowingFeed`.
3. Filter `PostMedia` to `processing_status = 'completed'` so unavailable/pending media is not exposed.
4. Add `@Index(['follower_id', 'status'])` to `Follow` entity + new migration.

No new controller/endpoint.

### Frontend (`apps/user/src/pages/Feed.tsx`)
- Replace the `demoPosts` mock fallback in the following branch with real API-only data.
- Implement cursor pagination (load next page, dedupe by id, stop when `hasMore === false`).
- Request cancellation (AbortController) + stale-response prevention (request sequence id).
- Duplicate-request prevention (in-flight flag per cursor).
- Pagination reset when the authenticated user changes.
- 401 handling → existing login-required experience (auth modal / cleared session).
- Wire like/save/share/follow/view/double-tap-like to real APIs with optimistic updates and rollback on failure.
- Record a single view per post per session (no duplicate counting on rerenders).
- Premium header (Following title/subtitle), creator identity (avatar + verification badge), caption, hashtags, engagement controls, sound info.
- Loading skeletons, premium empty state ("not following anyone" → Discover action), error state with retry.

### Files to remove
- `apps/user/src/pages/Following.tsx` — orphaned, not routed, 100% mock data (creators, posts, avatars, engagement). Delete (nothing imports it).

### Files NOT to touch (regression guard)
- `Feed.tsx` for-you branch — keep existing behavior intact.
- `pages/FollowingList.tsx`, `pages/Followers.tsx`, `data/followers.ts`, `data/following.ts` — separate list pages, out of scope.
- `pages/Comments.tsx` — comment page remains as-is (linked from feed).

---

## 8. Acceptance criteria mapping

1. Following page uses real backend data — `GET /feed/following`, no mock fallback.
2. Mock feed content removed from production — `demoPosts` fallback removed from following branch; `pages/Following.tsx` deleted.
3. Posts from actual followed creators — backend enforces accepted follow relationships.
4. Privacy/block rules — enforced server-side (existing).
5. Real media rendered — `<video src={media.url}>` with real media URLs.
6. Pagination works — cursor-based `nextCursor`/`hasMore`.
7. Interactions persist — like/save/share/follow/view endpoints.
8. Loading/empty/error states — implemented.
9. Premium responsive CSS — design tokens + glass classes.
10. Builds pass — `nest build` + `vite build`.
11. Tests pass — backend unit tests extended; frontend client logic tests added.
12. Home/For You intact — for-you branch untouched.
13. Documentation — this audit + implementation report.
