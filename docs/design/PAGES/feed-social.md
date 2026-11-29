# Feed, Discovery and Social Pages

| Route | Component | Guard | Data |
|---|---|---|---|
| `/` | `Feed` | — | **Live** |
| `/following` | `Feed` (`initialFeed="following"`) | — | **Live** |
| `/following/:id?` | `FollowingList` | — | Live |
| `/explore` | `Explore` | — | **Live** |
| `/search` | `Search` | — | ⚠️ **Demo** |
| `/hashtag/:tag` | `Hashtag` | — | Live |
| `/profile`, `/profile/:id` | `Profile` | — | **Live** |
| `/profile/edit` | `EditProfile` | — | Live |
| `/followers/:id?` | `Followers` | — | Live |
| `/post/:id` | `Comments` | — | Live |
| `/watch/:id` | `VideoDetail` | — | Live |
| `/saved` | `Saved` | ✓ | ⚠️ **Demo** |
| `/notifications` | `Notifications` | ✓ | **Live** |
| `/inbox` | `Messages` | ✓ | **Live** |
| `/inbox/requests` | `MessageRequests` | ✓ | ⚠️ **Demo** |

## `/` — Feed

Full-bleed vertical video player. Component is ~large and stateful; it is the most complex page in the app.

**Endpoints in use:** `/feed` (cursor paginated), `/posts/:id/view`, `/posts/:id/like`, `/posts/:id/save`, `/posts/:id/share`, `/users/:id/follow`, `/explore` (sidebar suggestions).

**Local state:** `activeFeed` (`for-you` / `following`), `postIndex`, `isLiked`, `isSaved`, `isMuted` (default **true**), `isPlaying`, `autoScroll`, `playbackRate`, `currentTime`, `duration`, `videoFailed`.

**Pagination:** `feedCursor` / `feedHasMore` / `feedLoadingMore` — infinite scroll, not page numbers.

**States:** loading spinner, `apiError` (request failed), `feedError` (empty/failed feed), `videoFailed` (per-clip fallback), empty feed. Autoplay is muted to satisfy browser policy — do not change the default without checking playback-block behaviour.

Storyboard note: `/following` renders the same component with `initialFeed="following"`, so it shares every state above.

## `/explore` — Discover

Grid of creators and trending content. Calls `/explore` and `/explore/trending?...`; follow/unfollow posts or deletes `/users/:id/follow` optimistically.

## `/search` — ⚠️ Demo data

**This page makes no network requests.** It imports `users`, `posts` and `trendingHashtags` from `src/data/demo` and filters them in memory with `useMemo`.

Implication: search results do not reflect real content and never have. A real implementation needs a backend search endpoint (see `docs/backend/` for the API inventory). Do not describe `/search` as a working feature.

Client-only behaviour that *is* real: tab filtering (`Top` and others), autocomplete dropdown with keyboard highlight index, `?q=` round-trip through the URL, and auth-gated follow actions via `useRequireAuth`.

## `/profile` and `/profile/:id`

Calls `/users/:username`, `/users/:id/follow-status`, `/users/:id/follow` (POST/DELETE). Owner-only edits patch `/users/me/profile`. Tabbed content: videos, likes, saved (owner). Stats link through to `/followers/:id`.

## `/post/:id` and `/watch/:id`

Comments view and single-video view respectively. `VideoDetail` owns the player; `Comments` owns the thread. Both are reachable from the feed.

## `/inbox` — Messages

Calls `/conversations?limit=50`, `/conversations/:id/messages?limit=50`, `POST /conversations` (start), `POST /conversations/:id/messages` with a `clientMessageId` for optimistic-send deduplication.

`clientMessageId` is required for retry safety — preserve it if you touch the send path.

## `/saved` and `/inbox/requests` — demo data

`Saved.tsx` imports `videos` directly from `./VideoDetail`; `MessageRequests.tsx` imports `users` from `src/data/demo`. Neither calls the backend, so saved items and message requests are placeholders. Do not describe them as working features.

## Shared patterns

- **Guest actions** are intercepted rather than hidden: `useRequireAuth` / `useAuthModal` open an in-place sign-in prompt, and `GuestSignupInvitation` offers account creation. The route-level guard is a second line of defence.
- **Optimistic updates** are used for like/save/follow, with rollback on failure.
- **Skeletons** come from `ui.tsx` (`Skeleton`, `Spinner`, `EmptyState`).

## Known gaps

- `/search`, `/saved` and `/inbox/requests` are demo-only (above).
- `Notification` read state is per-item (`PATCH /notifications/:id/read`) plus bulk (`/notifications/read-all`); there is no realtime push — counts refresh on navigation via `SidebarDataContext`.
- Messaging has no typing indicators or read receipts in the client.
- `Feed` carries a large amount of local state in one component; extractable, but out of scope for a styling pass.
