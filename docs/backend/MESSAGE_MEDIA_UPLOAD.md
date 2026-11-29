# Message Media Upload

## Flow
Media attachments for messages reuse the existing S3-compatible storage integration (`StorageService`). The client uploads directly to a presigned PUT URL (obtained via the same presigned-upload mechanism used for posts) and passes the resulting `storageKey` in `SendMessageDto.attachments`. The backend never proxies large binary bodies.

## Attachment fields
- `storageKey` (required) — S3 object key.
- `mediaType` — `image` | `video`.
- `mimeType`, `size`, `displayOrder`.

## Validation
- `mediaType` must be `image` or `video`.
- File type/size limits are enforced at upload-init time (same limits as posts: 100 MB default).
- Actual content is validated via magic bytes during processing (shared with the post media pipeline).

## Ownership
Attachment rows belong to a message; messages belong to a conversation; both participants are authorized via conversation membership. Storage keys are namespaced by user/post-style isolation (`uploads/{userId}/...`).

## Cleanup
Deleting a message removes its attachment rows and deletes the underlying S3 objects (storage key + thumbnail key). Abandoned uploads (uploaded but never attached to a sent message) are not auto-cleaned in this module; a retention job is a future task.

## Processing status
Attachments track `processing_status` (pending/processing/completed/failed) consistent with post media, but thumbnails are not generated in this environment (no sharp/ffmpeg wiring) — documented as an unresolved dependency.
