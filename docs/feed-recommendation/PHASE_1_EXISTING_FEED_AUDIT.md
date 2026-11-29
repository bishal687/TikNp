# Phase 1 — Existing Feed Audit

## Frontend (`apps/user/src/pages/Feed.tsx`, `lib/feed-utils.ts`)

| Component | State |
|---|---|
| For You / Following tabs | PASS — routes `/` and `/following` share `Feed` with `activeFeed` mode |
| Feed loaders | PARTIAL — `loadForYouFeed`/`loadFollowingFeed` now call real endpoints (`/feed/for-you`, `/feed/following`, limit=10). No cursor pagination wired — `nextCursor`/`hasMore` ignored; single page only |
| Infinite scroll | NOT_IMPLEMENTED — no scroll handler appends `nextCursor` pages |
| Video playback | PARTIAL — single `<video>` for current post; `post.videoUrl`/media url used; no preloading of next post |
| Impression tracking | PARTIAL — `recordVideoView` fires once per post per session (following only, line ~103); for-you view tracking exists via `recordVideoView` for anonymous |
| Watch duration / completion | NOT_IMPLEMENTED client-side — `recordView` accepts `watchDurationSeconds`/`completionPercentage` params but Feed never sends them |
| Skip / not-interested | NOT_IMPLEMENTED — no UI or endpoint |
| Like/save/share/comment | PASS — real API calls with optimistic rollback |
| Demo data | REMOVED this session — `demoPosts` no longer loaded |

## Backend (`backend/src/feed/`, `posts/`)

### `GET /feed/for-you` — `feed.service.ts` `getForYouFeed` (L51-153)

- **Ranking: NONE.** Pure `published_at DESC` cursor pagination — newest posts first, regardless of user.
- Eligibility: `applyPostVisibility` (privacy), follows loaded only for `isFollowing` flag.
- Caching: Redis `feed:for-you:{viewer}:{cursor}` written with EX 60 — **write-only; never read** (dead cache).
- N+1 mitigations: batch media + like/save lookups — good.
- Presigned media URLs via `signGet` per item — expensive at scale (1 presign per media per request).

### `GET /feed/following` — `posts.service.ts` `getFollowingFeed` (L154+)

- Follows-only feed (JwtAuthGuard). Ordering/detail unverified in this pass — assumed latest-first cursor.

### Event endpoints

| Signal | Endpoint | Storage |
|---|---|---|
| View | `POST /posts/:postId/view` (`recordView`, posts.service L647) | `post_views` row: `watch_duration_seconds`, `completion_percentage`, `viewed_at`, `user_id` (nullable for anon) |
| Like/unlike | `POST/DELETE /posts/:id/like` | `likes` table + `likes_count` |
| Save | `POST/DELETE /posts/:id/save` | `saves` table |
| Share | `POST /posts/:id/share` | `shares` entity exists; feed returns `sharesCount: 0` hardcoded (feed.service L114) |
| Comment | comments module | `comments` table |
| Follow | follows module | `follows` table (status accepted) |
| Skip / not-interested / hide / report-view | — | `report.entity` exists for reports; no skip/not-interested signals |

## Database signals inventory

| Signal | Stored? | Where | Reliable? |
|---|---|---|---|
| Views (rows) | ✅ | `post_views` | PARTIAL — dedup per session only client-side (`viewedPostsRef`); server dedup unverified |
| Watch duration | ✅ field | `post_views.watch_duration_seconds` | NOT FED — endpoint accepts it, client never sends |
| Completion % | ✅ field | `post_views.completion_percentage` | NOT FED |
| Unique viewers | PARTIAL | `post_views.user_id` nullable | anon views indistinguishable except null user |
| Replays | ❌ | — | missing |
| Skips | ❌ | — | missing |
| Likes/comments/saves/shares | ✅ | entity tables + count columns | PASS |
| Follows | ✅ | `follows` | PASS |
| Profile visits | ❌ | — | missing |
| Not interested / hide | ❌ | — | missing (reports exist for safety) |
| Categories/hashtags | ✅ | `hashtags`, `post_hashtags` entities | present; feed doesn't use for ranking |
| Duration | ✅ | `post_media.duration_seconds` | present |
| Visibility/moderation | ✅ | `applyPostVisibility` + post status fields | PASS |

## Key gaps

1. **For You has zero personalization** — it's a chronological feed.
2. **Watch-time signals are collected-capable but never sent** — the richest signal (completion %) is unused.
3. **No skip/negative feedback** — algorithm can't learn dislikes.
4. **No pagination in client** — only first 10 posts reachable.
5. **`sharesCount` hardcoded 0** in for-you response.
6. **Redis cache written, never read** — dead code.
