# Media Processing

## Design

Processing is asynchronous and tracked in Redis (existing Redis infrastructure). Because no queue library (Bull/BullMQ/ioredis) was installed and no FFmpeg was present, a lightweight Redis-based job tracker was implemented, with ffprobe/ffmpeg used when available on the host.

### `MediaProcessingService` (`src/media-processing/media-processing.service.ts`)

Redis keys (TTL 7 days):
- `mp:job:{mediaId}` — JSON job record `{ jobId, mediaId, postId, mediaType, status, progress, error, metadata, updatedAt }`
- `mp:media:{mediaId}` → jobId lookup

Statuses: `pending` → `processing` → `completed` / `failed`.

Methods:
- `createJob(mediaId, postId, mediaType)` — initializes a pending job and marks `PostMedia.processing_status = 'pending'`.
- `getJob(mediaId)` — returns the current job record.
- `markProcessing / markCompleted / markFailed(mediaId, ...)` — update Redis and persist `width`, `height`, `duration_seconds`, `thumbnail_key` to `PostMedia`.
- `processMediaFromStorage(mediaId, postId, mediaType, objectKey, declaredMimeType)` — downloads the object from storage, validates actual content via magic bytes against the declared MIME type, extracts metadata, and marks completed/failed.
- `cleanupAbandoned(olderThanSeconds)` — best-effort scan for stale pending/failed jobs.

### Content validation (not client-trusted)

File extensions and client MIME types are not trusted. `detectMimeFromBuffer()` inspects magic bytes:
- Images: PNG, JPEG, GIF, WEBP
- Video: WebM/Matroska (EBML), MP4/QuickTime (ftyp brand)

If the detected MIME type does not match the declared type, processing fails and the upload is rejected.

### Metadata extraction

Images: dimensions extracted from headers (PNG IHDR, JPEG SOF scan, GIF, WEBP VP8) — pure JS, no external image library.
Video: `ffprobe -select_streams v:0 -show_entries stream=width,height,duration -of csv=p=0` when `ffprobe` is on `PATH` (env `FFPROBE_PATH`, default `ffprobe`). Duration and dimensions are stored on `PostMedia`.

Thumbnails: not generated in this implementation (no image-processing library such as `sharp`, and ffmpeg thumbnail generation not wired). `thumbnail_key` is left null; this is a documented unresolved dependency.

## Degradation

- If `ffprobe`/`ffmpeg` is not installed, video processing fails with a clear error and the video cannot be published until processing completes. Images still process fully (dimensions via magic bytes).
- Redis connection failure throws at service construction (Redis is required config).

## Production recommendation (unresolved)

Add `bullmq` (or `ioredis`-based queue) + a dedicated worker container + `ffmpeg`/`ffprobe` to Docker Compose, and move `processMediaFromStorage` into the worker so processing is truly off the request path. Until then, processing runs inline on status poll.
