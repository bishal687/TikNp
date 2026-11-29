# Video Posts and Feed

Consolidated reference for TikNP post creation, media handling, publishing, engagement, the For You feed, trending, and hashtags.

**Sources:** `docs/backend/CREATE_POST_API.md`, `docs/backend/POST_DETAIL_API.md`, `docs/backend/POST_ENGAGEMENT.md`, `docs/backend/POST_PUBLISHING_WORKFLOW.md`, `docs/backend/FEED_API.md`, `docs/backend/TRENDING_ALGORITHM.md`, `docs/backend/RECOMMENDATION_ENGINE.md`, `docs/backend/HASHTAG_API.md`, `docs/backend/HASHTAG_DATA_MODEL.md`, `docs/backend/HASHTAG_RANKING.md`, `docs/backend/COMMENT_SYSTEM.md`, `docs/backend/MEDIA_PROCESSING.md`, `docs/frontend/UPLOAD_PAGE_REDESIGN.md`, `docs/frontend/POST_INTERACTION_SYSTEM.md`.

All responses follow the envelope `{ success: boolean, message: string, data: any }`. Base path: `/api/v1`. All mutating endpoints require `Authorization: Bearer <token>` (JWT guard).

## Table of Contents

- [Post Draft/Publish Lifecycle (8 endpoints)](#post-draftpublish-lifecycle-8-endpoints)
- [Validation Limits](#validation-limits)
- [Content Validation](#content-validation)
- [Post Detail and Engagement](#post-detail-and-engagement)
- [Comments CRUD](#comments-crud)
- [Feed — For You](#feed---for-you)
- [Trending Algorithm](#trending-algorithm)
- [Hashtags](#hashtags)
- [Media Processing](#media-processing)
- [Upload Page Redesign](#upload-page-redesign)
- [Post Interactions (PostInteractions)](#post-interactions-postinteractions)
- [Current Status vs Planned](#current-status-vs-planned)
- [Known Issues / Limitations](#known-issues--limitations)
- [Cross-References](#cross-references)

## Post Draft/Publish Lifecycle (8 endpoints)

| # | Method | Endpoint | Purpose | Auth |
|---|--------|----------|---------|------|
| A | `POST` | `/posts` | Initialize a draft post; returns public `postId` | Required |
| B | `POST` | `/posts/:postId/media` | Initialize presigned media upload for one file | Required |
| C | `GET` | `/posts/:postId/media/status` | Poll upload + processing status for all media of a draft | Required |
| D | `PATCH` | `/posts/:postId/draft` | Update caption, visibility, and media `displayOrder` | Required (owner) |
| E | `POST` | `/posts/:postId/publish` | Publish a draft in a DB transaction | Required (owner) |
| F | `GET` | `/users/me/drafts` | List authenticated user's drafts (most recently updated first) | Required |
| G | `DELETE` | `/posts/:postId/draft` | Delete a draft and its S3 media objects | Required (owner) |
| H | `DELETE` | `/posts/:postId` | Soft-delete a published post (`status = 'deleted'`) | Required (owner) |

### A. Initialize post creation — `POST /posts`

Request body (`CreatePostDto`): `caption?` (string, max 4000 chars), `visibility?` (`everyone` \| `followers` \| `onlyme`, default `everyone`).

Response: `{ postId: string (public UUID), status: 'draft' }`.

### B. Upload media — `POST /posts/:postId/media`

Request body (`UploadMediaDto`): `fileName`, `mimeType` (must match allowlist for declared media kind), `size` (bytes, > 0, <= `maxFileSizeBytes`), `mediaType` (`image` \| `video`), `displayOrder?` (0..32767).

Response (`MediaUploadInitResponse`): `mediaId`, `objectKey`, `uploadUrl` (presigned PUT), `method: 'PUT'`, `expiresIn` (seconds), `displayOrder`.

Enforced limits: max 10 media per post (400 if exceeded); MIME type validated against allowlist; file size <= `maxFileSizeBytes` (default 100 MB); only drafts can receive media; publishing locks media.

The client PUTs the file to `uploadUrl` (XHR with progress), then polls endpoint C.

### C. Retrieve upload status — `GET /posts/:postId/media/status`

Response (`MediaStatusResponse`): `postId`, `allUploaded`, `allProcessed`, `media[]` items with `mediaId`, `objectKey`, `mediaType`, `mimeType`, `size`, `displayOrder`, `uploadStatus` (`pending` \| `uploaded` \| `failed`), `processingStatus` (`pending` \| `processing` \| `completed` \| `failed`), `width`, `height`, `durationSeconds`, `thumbnailUrl`, `url` (presigned GET), `error`.

Verifies upload completion by HEAD object in storage. Media still pending upload/processing are processed lazily on first status poll: image dimensions via magic-byte inspection; video duration/dimensions via ffprobe when installed.

### D. Update draft — `PATCH /posts/:postId/draft`

Request body (`UpdateDraftDto`): `caption?` (max 4000), `visibility?`, `media?` (`{ id, displayOrder? }[]`). Owner only.

### E. Publish post — `POST /posts/:postId/publish`

Transactional validation: ownership + draft status; min 1 / max 10 media; every media object exists in storage (HEAD confirm); every media `processing_status === 'completed'`; caption <= 4000; <= 50 unique `@username` mentions (each must exist, non-deleted); hashtag normalization (<= 30 unique hashtags).

On success: `status = 'published'`, `published_at = now()`, creates `Mention` and `PostHashtag` links, increments hashtag usage counts (only for new links). Duplicate publication prevented via `WHERE status = 'draft'` update (`affected === 0` → 400 "already published").

Response (`PublishResponse`): `{ postId, status: 'published', publishedAt, mediaCount }`.

### F. Retrieve own drafts — `GET /users/me/drafts`

Response: `{ drafts[] }`; each draft includes `postId`, `caption`, `visibility`, `status`, `mediaCount`, `media[]` (status items), `updatedAt`. Drafts never appear in public feeds, search, hashtags, or profiles.

### G. Delete draft — `DELETE /posts/:postId/draft`

Deletes draft and media; removes underlying S3 objects (storage key + thumbnail key). Owner only.

### H. Delete published post — `DELETE /posts/:postId`

Soft-deletes (`status = 'deleted'`, `deleted_at = now()`), removes S3 media objects. Owner only; only published posts qualify.

## Validation Limits

| Limit | Default | Env |
|---|---|---|
| Max media per post | 10 | MAX_MEDIA_PER_POST |
| Min media per post | 1 | MIN_MEDIA_PER_POST |
| Max caption length | 4000 | MAX_CAPTION_LENGTH |
| Max unique mentions | 50 | MAX_MENTIONS |
| Max hashtags per post | 30 | MAX_HASHTAGS |
| Max file size (bytes) | 104857600 (100 MB) | MAX_FILE_SIZE_BYTES |
| Upload URL expiry (s) | 900 | UPLOAD_EXPIRES_IN_SECONDS |

Allowed image MIME types: `image/jpeg, image/png, image/webp, image/gif` (ALLOWED_IMAGE_MIME_TYPES).
Allowed video MIME types: `video/mp4, video/quicktime, video/webm` (ALLOWED_VIDEO_MIME_TYPES).

## Content Validation

File extensions and client-provided MIME types are NOT trusted. Actual file content is validated via magic bytes during processing (`MediaProcessingService.processMediaFromStorage`); mismatches fail the upload.

## Post Detail and Engagement

### GET /posts/:postId

Retrieve a single post by public UUID with complete details (auth required per POST_DETAIL_API.md; FEED_API marks for-you optional auth). Response shape: `{ post: { id, caption, visibility, publishedAt, likesCount, commentsCount, viewsCount, sharesCount, savesCount, isLiked, isSaved, isFollowing, creator { id, username, displayName, avatarUrl, isVerified }, media[] { id, type, url, thumbnailUrl, width, height, duration, position }, hashtags[], mentions[] { userId, username, displayName } } }`.

Errors: 401 auth required; 404 not found/deleted; 403 private account / private post / blocked.

Engagement endpoints (all atomic, idempotent except share/view):

| Action | Method | Endpoint | Behavior |
|---|---|---|---|
| Like | `POST` | `/posts/:postId/like` | Create like record, increment `likes_count`; returns `{ liked, likesCount }` |
| Unlike | `DELETE` | `/posts/:postId/like` | Remove like, decrement count; returns `{ liked: false, likesCount }` |
| Save | `POST` | `/posts/:postId/save` | Create save record, increment save count; returns `{ saved, saveCount }` |
| Unsave | `DELETE` | `/posts/:postId/save` | Remove save, decrement count; returns `{ saved: false, saveCount }` |
| Share | `POST` | `/posts/:postId/share` | Create share record (no dedupe — each call counts), increment share count; returns `{ shared, shareCount }` |
| View | `POST` | `/posts/:postId/view` | Body `{ watchDurationSeconds?, completionPercentage? }`; create view record, increment `views_count`; returns `{ recorded, viewCount }` |
| Report | `POST` | `/posts/:postId/report` | Body `{ reason }` (inappropriate_content, spam_or_misleading, hate_speech_or_harassment, violence_or_dangerous_content, nudity_or_sexual_content, copyright_infringement, other); unique `(reporter_id, post_id)`; duplicate returns `reported: false` |

Duplicate protection: like/save have unique constraint on `(user_id, post_id)`; repeated requests are no-ops returning current state. Views are NOT deduplicated at the API level (see [Known Issues](#known-issues--limitations)).

### Privacy and authorization (post detail)

Private account posts visible only to accepted followers; blocked users excluded both directions; suspended/deleted accounts excluded; only published, non-deleted posts accessible; private-visibility posts owner-only.

## Comments CRUD

| Action | Method | Endpoint | Notes |
|---|---|---|---|
| List comments | `GET` | `/posts/:postId/comments` | Cursor pagination; top-level comments with one-level replies |
| Create comment | `POST` | `/posts/:postId/comments` | Body `{ content }` (max 500 chars); top-level comment |
| Create reply | `POST` | `/posts/:postId/comments/:commentId/replies` | One level only; `parent_id` cannot reference another reply |
| Edit comment | `PATCH` | `/posts/:postId/comments/:commentId` | Owner only; body `{ content }` |
| Delete comment | `DELETE` | `/posts/:postId/comments/:commentId` | Owner only; soft delete |

Comment pagination: cursor-based, default limit 20, max 50. Comment `likeCount`/`isLiked` fields exist in the model but like counting is not yet implemented at the API level (reserved for future).

## Feed — For You

`GET /feed/for-you?cursor=&limit=` — optional auth. Default limit 10, max 20. Returns `{ items[], nextCursor, hasMore }`.

Item shape: `{ id, caption, createdAt, publishedAt, likesCount, commentsCount, viewsCount, sharesCount, creator { id, username, name, avatarUrl, isVerified }, isLiked, isSaved, isFollowing, media[] }`.

Privacy: excludes deleted/draft/unpublished posts, suspended creators, blocked users, private content without permission.

**Recommendation engine** (`RECOMMENDATION_ENGINE.md`): initial implementation is deterministic ranking by `published_at DESC` with cursor pagination; engagement weights are a follow-up. Fallback for new users: same chronological feed. Redis caches per-user first page (TTL 60s) with user-specific keys to avoid cross-user leakage.

## Trending Algorithm

Score: `score = (views × w_views + likes × w_likes + comments × w_comments) × decay_factor`.

| Signal | Weight |
|---|---|
| Views | 1.0 |
| Likes | 5.0 |
| Comments | 10.0 |

Decay: `decay_factor = 2^(-age_hours / half_life_hours)`, `half_life_hours = 24` (24h-old content scores 50%, 48h scores 25%, 1h scores ~97%).

**Creator diversity cap:** `maxPostsPerCreator = 3` posts per creator in the trending feed.

**Period filter:** `1h`, `24h`, `7d`, `30d`, `all`.

**Hashtag trending:** `hashtag_score = Σ(post.likes × 5 + post.comments × 10 + post.views × 1)` aggregated across posts using the hashtag within the period.

**Creator trending:** `creator_score = followers × 2 + posts × 5 + likes × 0.5 + comments × 1 + views × 0.1`.

Assumptions: view counts from `posts.views_count`; no duplicate view events counted (dedupe handled at application level — contradicted by POST_ENGAGEMENT, see Known Issues); hashtag usage via `post_hashtags`; categories are predefined static data (no category table).

Limitations: no dedicated views/shares/saves tables; trending computed in-memory after fetching eligible posts; Redis caching not yet implemented for trending results.

## Hashtags

| # | Method | Endpoint | Auth | Purpose |
|---|--------|----------|------|---------|
| 1 | `GET` | `/hashtags/normalize` | None (public) | Validate + normalize a hashtag input |
| 2 | `GET` | `/hashtags/:tag` | Required | Hashtag detail: recent + popular posts, related hashtags |
| 3 | `GET` | `/hashtags/:tag/posts/recent` | Required | Recent posts using hashtag, newest first |
| 4 | `GET` | `/hashtags/:tag/posts/popular` | Required | Popular posts ranked by time-decayed engagement |
| 5 | `GET` | `/hashtags/:tag/related` | Required | Related hashtags by co-occurrence |
| 6 | `GET` | `/hashtags/suggestions` | Required | Hashtag suggestions for a query prefix |

**Normalization rules:** strip leading `#`; lowercase; allow only letters/numbers/underscores (`[a-zA-Z0-9_]`); min length 2; max length 100; no spaces or accented characters. Invalid input → 400.

**Detail response:** `{ hashtag { id, name, displayName, usageCount, postCount, trendingScore, isTrending, createdAt }, recentPosts { items[], pagination }, popularPosts { items[], pagination }, relatedHashtags[] }`.

**DTOs:** `HashtagDetailDto` (id, name, displayName, usageCount, postCount, trendingScore, isTrending, createdAt), `HashtagPostDto` (post fields + creator, media, hashtags), `RelatedHashtagDto` (adds coOccurrenceCount, relevanceScore), `HashtagSuggestionDto` (name, displayName, usageCount).

**Related hashtags:** sorted by co-occurrence count desc, then usage count desc; co-occurrence window 168 hours (7 days). `maxRelatedHashtags = 10`.

**Pagination:** cursor-based (base64-encoded JSON with sort key + item ID); default 20, max 50.

**Privacy:** private account posts visible only to followers; blocked users excluded both directions; suspended/deleted excluded; only published non-deleted posts; followers-only posts visible only to followers.

**Data model:** reuses `users`, `posts`, `hashtags` (`id`, `name` unique, `usage_count`, `created_at`), `post_hashtags` junction (unique `(post_id, hashtag_id)`), `follows`, `blocks`, `likes`, `post_media`. No new migrations required. Indexes: `IDX_hashtags_name`, `IDX_post_hashtags_post_id_hashtag_id`, `IDX_post_hashtags_hashtag_id`, `IDX_follows_follower_following`, `IDX_blocks_blocker_blocked`, `IDX_likes_user_id_post_id`.

Hashtag ranking shares trending formula/weights/decay/creator cap with the trending algorithm; hashtag score = `usage_count × decay_factor` based on creation time.

## Media Processing

**Design:** asynchronous, Redis-backed job tracker (no Bull/BullMQ/ioredis installed; no FFmpeg guaranteed). Lightweight Redis-based job tracker; ffprobe/ffmpeg used when available on host.

Service: `MediaProcessingService` (`src/media-processing/media-processing.service.ts`).

Redis keys (TTL 7 days): `mp:job:{mediaId}` — JSON job record `{ jobId, mediaId, postId, mediaType, status, progress, error, metadata, updatedAt }`; `mp:media:{mediaId}` → jobId lookup. Statuses: `pending` → `processing` → `completed` / `failed`.

Methods: `createJob`, `getJob`, `markProcessing/markCompleted/markFailed` (persist `width`, `height`, `duration_seconds`, `thumbnail_key` to `PostMedia`), `processMediaFromStorage` (download object, validate magic bytes vs declared MIME, extract metadata, mark completed/failed), `cleanupAbandoned`.

**Content validation (not client-trusted):** `detectMimeFromBuffer()` inspects magic bytes — images: PNG, JPEG, GIF, WEBP; video: WebM/Matroska (EBML), MP4/QuickTime (ftyp brand). Mismatch → processing fails, upload rejected.

**Metadata extraction:** images — dimensions from headers (pure JS, no image library); video — `ffprobe -select_streams v:0 -show_entries stream=width,height,duration -of csv=p=0` (`FFPROBE_PATH`, default `ffprobe`) when on PATH.

**Thumbnails: NOT generated** (unresolved). No `sharp`/image-processing library; ffmpeg thumbnail generation not wired. `thumbnail_key` left null — documented unresolved dependency.

**Degradation:** if ffprobe/ffmpeg not installed, video processing fails with a clear error and the video cannot be published until processing completes; images still process fully. Redis connection failure throws at service construction (Redis required). Processing runs inline on status poll.

**Production recommendation (unresolved):** add `bullmq`/`ioredis` queue + dedicated worker container + `ffmpeg`/`ffprobe` in Docker Compose; move `processMediaFromStorage` into the worker off the request path.

## Upload Page Redesign

Complete redesign of `/upload` into a premium creator publishing studio (dark glassmorphism).

**Layout:** page header (breadcrumb Home / Upload, heading "Create something amazing.", subtitle, community guidelines link, "Draft ready" badge, pink/purple radial gradient); main upload workspace (two-column desktop / single-column mobile); publishing details panel (revealed after valid video selection).

**Left column — VideoDropzone:** six states (default, drag-over, uploading, success, error, idle); browse button (Enter/Space); formats MP4/MOV/WebM; max 60s duration; max 100 MB; file info (name, size, format validity, duration); validation feedback; replace/remove actions.

**Right column — VideoPreview:** cinematic 9:16 player (object URL), play/pause, mute/unmute, seek, duration, poster/thumbnail, loading/empty states, creator info, caption preview, duration/9:16 indicator, original sound, fullscreen. Plus `UploadSuccess` / `UploadError` cards.

**Components:** `useVideoUpload` hook (`apps/user/src/hooks/useVideoUpload.ts`), `VideoDropzone`, `VideoPreview`, `UploadProgress`, `VideoDetailsForm` (`apps/user/src/components/upload/`). Files modified: `pages/Upload.tsx` (rewrite), `pages/EditPost.tsx` (implicit any fixes, re-exports), `index.css` (upload-specific styles).

**Publishing flow (6 steps):** 1) `POST /posts` → `postId`; 2) `POST /posts/:postId/media` → presigned `uploadUrl` (PUT); 3) `PUT <uploadUrl>` direct to storage with XHR progress; 4) `GET /posts/:postId/media/status` poll until `allUploaded && allProcessed`; 5) `PATCH /posts/:postId/draft` caption/visibility; 6) `POST /posts/:postId/publish` → `{ postId, status, publishedAt }`.

**Backend dependencies:** no backend changes made. Config: `maxFileSizeBytes` 100 MB, `maxCaptionLength` 4000, `allowedVideoMimeTypes` video/mp4/quicktime/webm, `Visibility` public/followers_only/private, `uploadExpiresInSeconds` 900.

**Test results:** TypeScript strict check PASS (`tsc -b --noEmit`); production build PASS (`vite build`, 14.2s); backend posts service unit tests 18 passed, 0 failed (`node test/unit/run-tests.js`) covering createDraft, initMediaUpload (mime/size/limits/presigned URL), publish (no media, not uploaded, not processed, caption length, mentions limit, invalid hashtag, duplicate publish prevention).

**Not tested:** end-to-end upload with real video (requires running backend + PostgreSQL + Redis + S3-compatible storage); frontend unit tests (no test framework configured for the user app).

**Known limitations:** cover image selection not implemented (no API to select/override cover frame); comments/sharing/downloads toggles not exposed (`comments_enabled` field exists but no publish-flow API); draft state not persisted to backend (no draft list endpoint for the UI; "Draft ready" is local state only); client-side mention/hashtag counting informational only (server-side validation on publish).

## Post Interactions (PostInteractions)

Shared component `src/components/PostInteractions.tsx` — wraps media with double-tap like detection and a vertical interaction toolbar (like, comment, share, sound).

**Double-tap:** mouse double-click and touch double-tap (300ms interval) trigger like; single tap does not like; already-liked posts are not unliked on double-tap; large animated heart overlay at tap position; optimistic update with rollback on failure; reduced-motion uses CSS animation (respects `prefers-reduced-motion`).

**Sound:** mute/unmute button (lower-right), reflects video mute state.

**Responsive:** right-side vertical toolbar; sound button lower-right; touch targets >= 44px.

**Accessibility:** aria-labels on all buttons; keyboard operable.

## Current Status vs Planned

| Area | Status |
|---|---|
| Draft/publish lifecycle (8 endpoints) | Implemented |
| Presigned media upload + status poll | Implemented |
| Magic-byte content validation | Implemented |
| ffprobe video metadata | Implemented when ffprobe installed |
| Thumbnail generation | Planned only — NOT generated (unresolved) |
| Redis media job tracker | Implemented (inline processing; no worker queue) |
| BullMQ/worker + ffmpeg production stack | Planned only |
| Engagement counters Redis cache | Planned only (not implemented) |
| Editing published posts | Not implemented (not yet approved) |
| Upload page redesign + PostInteractions | Implemented (frontend builds/tests pass; no real-upload E2E) |

## Known Issues / Limitations

- **View-dedup contradiction (UNRESOLVED):** `POST_ENGAGEMENT.md` states "Duplicate view events from the same user are tracked separately (no deduplication at the API level)." `TRENDING_ALGORITHM.md`/`HASHTAG_RANKING.md` assume "No duplicate view events are counted (deduplication handled at the application level)." These contradict; no application-level view dedupe exists in the view endpoint. Marked unknown/unresolved.
- **Thumbnails not generated:** `thumbnail_key` remains null; no cover-image selection API on the client.
- **ffprobe dependency:** video processing fails without ffprobe/ffmpeg on the host; images are unaffected.
- **Inline processing:** media processing runs on the request path (status poll); no dedicated worker container.
- **No media-serving route:** services generate `/api/v1/media/:storage_key` URLs but no `@Controller('media')` route exists; media playback depends on an external proxy/CDN outside this repo (pre-existing, affects all feeds equally).
- **Editing published posts:** intentionally not implemented (not yet approved); cross-service feed/index updates after publish out of scope.
- **Draft persistence:** UI draft state is local only; no backend draft-list endpoint exposed to the UI (though `GET /users/me/drafts` exists for the authenticated user).
- **End-to-end upload:** not tested against real infrastructure.

## Cross-References

- `FOLLOWING_AND_DISCOVERY.md` — follow system, following feed, Explore discovery.
- `../infrastructure/STORAGE_AND_MEDIA_PROCESSING.md` — storage/media infrastructure (referenced; target not yet written).
- `../architecture/DATABASE_ARCHITECTURE.md` — database architecture (referenced; target not yet written).
- `../quality/KNOWN_ISSUES.md` — project-wide known issues register (referenced; target not yet written).