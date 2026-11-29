# Create Post API

Base path: `/api/v1/posts` (draft operations) and `/api/v1/users/me/drafts` (draft list).
All endpoints require authentication (`Authorization: Bearer <token>`) via the JWT guard.
Responses follow the envelope `{ success: boolean, message: string, data: any }`.

## Endpoints

### A. Initialize post creation — `POST /api/v1/posts`

Create a draft post and return its public ID.

Request body (`CreatePostDto`):
- `caption?` (string, max 4000 chars)
- `visibility?` (`everyone` | `followers` | `onlyme`, default `everyone`)

Response: `{ postId: string (public UUID), status: 'draft' }`

### B. Upload media — `POST /api/v1/posts/:postId/media`

Initialize a secure upload for one media file. The client receives a presigned PUT URL and uploads the file directly to S3-compatible storage (no storage credentials exposed).

Request body (`UploadMediaDto`):
- `fileName` (string)
- `mimeType` (string) — must match an allowed type for the media kind
- `size` (number, bytes, > 0, <= maxFileSizeBytes)
- `mediaType` (`image` | `video`)
- `displayOrder?` (number, 0..32767)

Response (`MediaUploadInitResponse`):
- `mediaId` (string, public UUID of the PostMedia row)
- `objectKey` (string, isolated storage key)
- `uploadUrl` (string, presigned PUT URL)
- `method` (`PUT`)
- `expiresIn` (seconds)
- `displayOrder` (number)

Enforced limits:
- Max 10 media per post (400 if exceeded).
- MIME type validated against allowlist for the declared media kind.
- File size <= `maxFileSizeBytes` (default 100 MB).
- Only drafts can receive media; publishing a post locks media.

The client PUTs the file to `uploadUrl` (with progress via XHR), then polls `GET /api/v1/posts/:postId/media/status`.

### C. Retrieve upload status — `GET /api/v1/posts/:postId/media/status`

Returns upload + processing status for every media item of the draft. Verifies upload completion by checking the object in storage (HEAD object).

Response (`MediaStatusResponse`):
- `postId` (string)
- `allUploaded` (boolean)
- `allProcessed` (boolean)
- `media[]` (`MediaStatusItem`):
  - `mediaId`, `objectKey`, `mediaType`, `mimeType`, `size`, `displayOrder`
  - `uploadStatus` (`pending` | `uploaded` | `failed`)
  - `processingStatus` (`pending` | `processing` | `completed` | `failed`)
  - `width`, `height`, `durationSeconds` (extracted during processing)
  - `thumbnailUrl`, `url` (presigned GET URLs)
  - `error`

Media still pending upload + processing are processed lazily on first status poll (image dimensions via magic-byte inspection; video duration/dimensions via ffprobe when installed).

### D. Update draft — `PATCH /api/v1/posts/:postId/draft`

Update caption, visibility, and media ordering (`displayOrder`) for a draft.

Request body (`UpdateDraftDto`):
- `caption?` (string, max 4000)
- `visibility?` (`everyone` | `followers` | `onlyme`)
- `media?` (`{ id: string (media publicId), displayOrder?: number }[]`)

Only the owner can update a draft.

### E. Publish post — `POST /api/v1/posts/:postId/publish`

Publish a draft in a database transaction. Validates:
- Ownership and draft status (not already published).
- Minimum 1 media, max 10.
- Every media object exists in storage (upload complete).
- Every media `processing_status === 'completed'`.
- Caption <= 4000 chars.
- <= 50 unique mentioned users (`@username`), each must exist.
- Hashtag normalization (<= 30 unique hashtags per post).

On success: sets `status = 'published'`, `published_at = now()`, creates Mention and PostHashtag links and increments hashtag usage counts. Duplicate publication is prevented by updating only rows still in `draft` status (`affected === 0` → 400 "already published").

Response (`PublishResponse`): `{ postId, status: 'published', publishedAt, mediaCount }`

### F. Retrieve own drafts — `GET /api/v1/users/me/drafts`

List the authenticated user's drafts (most recently updated first). Drafts never appear in public feeds, search, hashtags, or profiles.

Response: `{ drafts[] }` where each draft includes `postId`, `caption`, `visibility`, `status`, `mediaCount`, `media[]` (status items), `updatedAt`.

### G. Delete draft — `DELETE /api/v1/posts/:postId/draft`

Delete a draft and its media; removes the underlying S3 objects (storage key + thumbnail key). Owner only.

### H. Delete published post — `DELETE /api/v1/posts/:postId`

Soft-delete a published post (`status = 'deleted'`, `deleted_at = now()`), remove S3 media objects. Owner only; only published posts may be deleted via this endpoint.

## Validation limits (configurable via `postConfig` / env)

| Limit | Default | Env |
|---|---|---|
| Max media per post | 10 | MAX_MEDIA_PER_POST |
| Min media per post | 1 | MIN_MEDIA_PER_POST |
| Max caption length | 4000 | MAX_CAPTION_LENGTH |
| Max unique mentions | 50 | MAX_MENTIONS |
| Max hashtags per post | 30 | MAX_HASHTAGS |
| Max file size (bytes) | 104857600 (100 MB) | MAX_FILE_SIZE_BYTES |
| Upload URL expiry (s) | 900 | UPLOAD_EXPIRES_IN_SECONDS |

Allowed image MIME types: `image/jpeg, image/png, image/webp, image/gif` (ALLOWED_IMAGE_MIME_TYPES)
Allowed video MIME types: `video/mp4, video/quicktime, video/webm` (ALLOWED_VIDEO_MIME_TYPES)

## Content validation

File extensions and client-provided MIME types are NOT trusted. Actual file content is validated via magic bytes during processing (`MediaProcessingService.processMediaFromStorage`); mismatches fail the upload.

## Route conflicts

New routes are added under `PostsController` (`/posts`) and `DraftsController` (`/users/me/drafts`). None conflict with existing routes (`:postId/like`, `:postId/save`, `:postId/comment`, etc.).
