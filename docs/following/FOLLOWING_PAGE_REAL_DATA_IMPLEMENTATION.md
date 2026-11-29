# TikNP Following Page — Real Data Implementation Report

**Project:** TikNP (monorepo: `apps/user` React frontend, `backend` NestJS API)
**Feature:** Following page upgrade — real authenticated backend data + premium dark glassmorphism UI
**Date:** 2026-11-11
**Status:** Complete — builds pass, tests pass, ready for review

---

## Summary

The Following page (`/following`) now fetches real posts from accounts the authenticated user follows via the existing NestJS `GET /feed/following` endpoint, with cursor-based pagination, real interactions (like/save/share/follow/view), loading/empty/error states, and a premium dark glassmorphism UI. The For You / Home feed is unchanged.

---

## 1. Mock-data sources removed (Phase 3)

| Removed | File | Detail |
|---------|------|--------|
| Orphaned `pages/Following.tsx` | `apps/user/src/pages/Following.tsx` | **Deleted.** Not imported or routed anywhere. Contained 6 hardcoded creators (pravatar.cc avatars), hardcoded posts, fixed engagement counts, demo video URLs, and a mocked right panel. Nothing imports it (confirmed by grep). |
| `demoPosts` fallback in following branch | `apps/user/src/pages/Feed.tsx` | The `else { setPosts(demoPosts) }` fallback on error/empty is removed for the following mode. The following branch now renders real API data only, or a premium empty state when there are no posts. |
| `demoPosts` as feed content | `apps/user/src/pages/Feed.tsx` | No longer used to populate the following feed. Remaining `demoPosts` references are confined to the **for-you** branch (kept intact to avoid regressions) and unrelated pages (`Explore.tsx`, `Search.tsx`, `FeedOld.tsx`, root `App.tsx`), which are out of scope. |

No fake API responses, hardcoded sample creators/videos, or randomized feed content remain in the production Following page.

---

## 2. Backend changes (Phase 2)

### Reused endpoint (no new controller)

**`GET /feed/following?cursor=&limit=`** — `backend/src/feed/feed.controller.ts` (`JwtAuthGuard` → `PostsService.getFollowingFeed`). Already enforced authentication, accepted follow relationships, public/followers_only visibility, both-direction blocks, active account status, published/non-deleted posts, cursor pagination (`published_at DESC, id DESC`, `take(limit+1)`, limit clamped 1–50), and batched media/likes/hashtags/mentions (no N+1).

### Changes to `backend/src/posts/services/posts.service.ts`

- `FeedPost` interface now includes `sharesCount`, `savesCount` (in addition to existing `likesCount`, `commentsCount`, `viewsCount`, `isLiked`, `isSaved`, creator info, media, hashtags, mentions).
- `getFollowingFeed` batch-loads **share counts** per post (`Share` repo) and **save count + viewer save status** (`Save` repo, single query) — no fabrication.
- `getFollowingFeed` now filters `PostMedia` to `processing_status = 'completed'` so pending/failed/unavailable media is not exposed as playable.
- `getPostById` also returns `sharesCount`/`savesCount` for consistency.

### New migration

`backend/src/database/migrations/1700000000019-add-follow-status-index.ts` — adds `IDX_follows_follower_id_status` (`follower_id, status`) to optimize the following-feed join. The `Follow` entity gained `@Index(['follower_id', 'status'])`.

### No new endpoint required

All required data (creator, engagement, like/save status, media URLs via `/api/v1/media/:key`) is served by the existing following-feed and interaction endpoints.

---

## 3. Backend interaction endpoints reused (Phase 5)

| Interaction | Endpoint | Guard |
|-------------|----------|-------|
| Like / Unlike | `POST/DELETE /posts/:postId/like` | JwtAuthGuard |
| Save / Unsave | `POST/DELETE /posts/:postId/save` | JwtAuthGuard |
| Share | `POST /posts/:postId/share` | JwtAuthGuard |
| Follow / Unfollow | `POST/DELETE /users/:userId/follow` | JwtAuthGuard |
| View | `POST /posts/:postId/view` | JwtAuthGuard |
| Comments | `GET/POST /posts/:postId/comments` | Optional/Jwt |
| Creator profile | `GET /users/:username` | — |

No unsupported interactions were invented. LIVE gifts, wallet, chat, and creator analytics were intentionally not touched.

---

## 4. Frontend integration (Phase 4)

`apps/user/src/pages/Feed.tsx` — following branch only (for-you branch untouched).

**Real feed fetching**
- Calls `GET /feed/following?limit=20&cursor=<base64>` with the bearer token (`tiknp_access_token`).
- Cursor-based pagination: appends pages, dedupes by `id`, stops when `hasMore === false`; "Next" loads the next page when at the end of the current page.

**Request hygiene**
- **Cancellation:** `AbortController` per request; obsolete requests aborted on new fetch/unmount/user change.
- **Stale prevention:** per-request sequence id (`fetchSeqRef`); responses from superseded requests are ignored.
- **Duplicate prevention:** `inflightRef` blocks concurrent fetches for the same page.
- **User change:** pagination resets (posts cleared, cursor reset) when the authenticated user id changes (`prevUserRef`).
- **Auth errors:** 401 → "Please log in to view the Following feed" + existing login-required experience (`AuthContext` clears session on `tiknp:unauthorized`).
- **Retry:** manual retry button on error re-runs `loadFollowingFeed(null, true)`.

**Real interactions (optimistic + rollback)**
- Like/unlike, save/unsave, follow/unfollow, share — optimistic update applied to `posts`, rolled back to previous values on API failure.
- Per-action pending refs (`likePendingRef`, `savePendingRef`, `followPendingRef`) prevent duplicate requests.
- Counts synchronized from API response (`likesCount`, `saveCount`, `shareCount`).
- **View:** recorded once per post per session via `POST /posts/:postId/view`, guarded by `viewedPostsRef` to avoid duplicate counting on rerenders/replay.
- **Double-tap:** routes to `handleFollowingLike` in following mode.
- **Comment:** navigates to `/post/:id` (existing comments page).
- **Creator profile:** navigates to `/profile/:username`.
- **Sound:** no sound-page route exists in the app — documented as a limitation (not fabricated).

---

## 5. Premium UI (Phase 6)

**Design tokens** (already present in `apps/user/src/index.css`): background `#0B0C10`, surface `#14161C`, elevated `#1C1F27`, primary `#F23868`, hover `#DE2858`, secondary `#FF6B91`, glass classes (`.glass-card`, `.glass-nav`, `.glass-elevated`), ambient glows, focus-visible rings.

**Following-specific additions** (`index.css`, "Following feed — premium dark glassmorphism" section):
- `.following-empty` + `.empty-illustration` — premium empty state with pink gradient illustration, `clamp()` typography.
- `.following-skeleton` (`.sk-avatar`, `.sk-head`, `.sk-line`) — video/creator skeletons with shimmer animation; no layout jump.
- `.following-header` — sticky glass header with Following title/subtitle, refresh, profile/login actions.
- `.video-card-wrap` — subtle hover lift transition.
- `prefers-reduced-motion` — disables transitions/animations.

**States (Phase 7)**
- **Loading:** skeleton overlay (avatar + lines) when first page loads; no layout jump.
- **Empty:** "Your Following feed is empty" + "Discover creators" → `/explore` action; no mock posts.
- **Error:** error message + retry button; already-loaded posts preserved.
- **Pagination:** "Loading more…" indicator in the right panel; "You're all caught up." at end; no infinite retry (inflight + abort guards).

---

## 6. Tests (Phase 9)

**Backend** (`backend/test/unit/run-tests.js`, runs `node test/unit/run-tests.js && node test/unit/explore-tests.js`)
- Extended `getFollowingFeed` tests: sharesCount, isSaved, completed-media filtering. All 21 following-feed tests + 12 explore tests pass (33 total, 0 failed).
- Existing suites (explore, hashtag) unchanged and passing.

**Frontend** (`apps/user/test/feed-utils.test.ts`, Node built-in `node:test`)
- Extracted pure feed logic to `apps/user/src/lib/feed-utils.ts` (`normalizePost`, `dedupeById`, `appendPage`) so it can be tested without a browser/test framework (none installed).
- 5 tests: creator/media mapping, graceful missing-data handling, id dedupe, cursor append + hasMore, empty-page hasMore=false. All pass.

**Regression** — For You / Home feed, video playback, profile navigation, existing interactions, and authentication are untouched (for-you branch verbatim; route mapping unchanged). Builds and typecheck pass for both frontend and backend.

---

## 7. Builds

- `backend`: `npm run build` (Nest) — passes.
- `backend` tests: 33 passed, 0 failed.
- `apps/user`: `npm run build` (`tsc -b && vite build`) — passes (typecheck clean; one chunk-size warning only).
- `apps/user` tests: 5 passed, 0 failed.

---

## 8. Remaining limitations (documented per scope control)

1. **Media serving:** All services generate `/api/v1/media/:storage_key` URLs, but no `@Controller('media')` route exists in the backend. Media playback depends on an external proxy/CDN outside this repo. This is a pre-existing condition affecting For You equally, not introduced here.
2. **Sound page:** No sound-page route exists in the app; sound info is displayed but tapping sound is not wired to a dedicated page (not fabricated).
3. **Comments page:** `pages/Comments.tsx` still uses mock data; opening comments navigates to `/post/:id` per existing pattern. Rewriting it was deemed out of scope ("do not modify unrelated pages").
4. **Share count:** `toggleShare` always creates a share record (no dedupe server-side); client displays the returned `shareCount`.
5. **Time-sensitive pre-existing test:** `computeHashtagTrendingScore` uses `Date.now()`-based decay and can be flaky around boundaries; unrelated to this change (it passed in the final run).

---

## 9. Files changed

**Backend**
- `backend/src/posts/services/posts.service.ts` — `sharesCount`/`savesCount` on `FeedPost`, batched share/save loading, completed-media filter in `getFollowingFeed` + `getPostById`.
- `backend/src/follows/entities/follow.entity.ts` — added `@Index(['follower_id', 'status'])`.
- `backend/src/database/migrations/1700000000019-add-follow-status-index.ts` — new migration.
- `backend/test/unit/run-tests.js` — added sharesCount/isSaved/completed-media tests.

**Frontend**
- `apps/user/src/pages/Feed.tsx` — real-data following feed (pagination, cancel/stale/duplicate prevention, user reset, optimistic interactions + rollback, view dedupe, empty/error/loading states, premium header).
- `apps/user/src/lib/feed-utils.ts` — extracted pure `normalizePost`/`dedupeById`/`appendPage`.
- `apps/user/test/feed-utils.test.ts` — frontend unit tests.
- `apps/user/src/index.css` — added following-feed glassmorphism CSS (empty state, skeletons, header, transitions, reduced motion).
- `apps/user/src/pages/Following.tsx` — **deleted** (orphaned, 100% mock, not routed).

No unrelated pages were modified.
