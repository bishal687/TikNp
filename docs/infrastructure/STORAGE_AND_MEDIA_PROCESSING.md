# Storage and Media Processing

**Consolidated from:** `docs/backend/MEDIA_UPLOAD_ARCHITECTURE.md`, `MEDIA_PROCESSING.md`, `MESSAGE_MEDIA_UPLOAD.md`, plus infra context.  
**Date:** consolidated 2026-11-27.  
**Status:** Local/dev patterns documented; production hardening (queue, ffmpeg worker) planned, not implemented.

## Table of Contents

1. [StorageService (S3/MinIO)](#storageservice)
2. [Object key scheme](#object-keys)
3. [Presigned URLs](#presigned)
4. [Bucket and CORS](#bucket-cors)
5. [Media processing pipeline](#media-processing)
6. [Magic-byte validation](#magic-byte)
7. [Thumbnails (not generated)](#thumbnails)
8. [Message attachments](#message-attachments)
9. [Production recommendations](#production-recs)
10. [Current status vs planned](#current-status-vs-planned)

## StorageService

Backend `StorageService` wraps S3-compatible storage (MinIO locally, S3 in prod). Env: `STORAGE_ENDPOINT` for backend requests, `STORAGE_PUBLIC_ENDPOINT` for browser-facing presigned URLs (defaults to `STORAGE_ENDPOINT`), `STORAGE_BUCKET`, credentials. MinIO local via root compose (port 9000 API, 9001 console). In Docker, keep `STORAGE_ENDPOINT=http://minio:9000` and set `STORAGE_PUBLIC_ENDPOINT=http://localhost:9000` so browsers can resolve the upload host. Object storage not deployed in K8s base; use managed S3-compatible storage.

## Object keys

Pattern: `uploads/{userId}/{postId}/{uuid}-{name}`. Unique per upload; user/post scoped. Message attachments use a parallel scheme under a message/thread prefix (see `MESSAGE_MEDIA_UPLOAD.md`).

## Presigned URLs

- PUT (upload): presigned PUT URL, TTL 900s (15 min).
- GET (download/view): presigned GET URL, TTL 900s.
- Client uploads directly to storage; backend validates metadata post-upload.

## Bucket and CORS

- Bucket created on startup if missing (local). CORS configured to allow browser PUT/GET from frontend origin. In prod, restrict origins, enforce TLS, set lifecycle policies (retention, abort incomplete multipart). Bucket name via `STORAGE_BUCKET`.

## Media processing pipeline

- Jobs tracked in Redis: `mp:job:{id}`, TTL 7 days.
- Steps: magic-byte validation → ffprobe metadata extraction → (planned) thumbnail/transcode generation.
- Currently thumbnails are NOT generated — unresolved gap. Media metadata stored; no derived assets yet.
- Job state machine: queued → processing → completed/failed; results cached in Redis with 7d TTL.

## Magic-byte validation

Uploads validated by magic bytes (not extension/MIME alone) before processing. Rejects mismatched content types. Unknown types rejected. Ensures uploaded bytes match declared media type.

## Thumbnails

NOT GENERATED (unresolved). No ffmpeg worker producing thumbnails/transcodes today. Marked as gap; production recommendation below.

## Message attachments

Message media uploads follow the same StorageService path with user/message scoping. Presigned PUT/GET, 900s TTL. Validation via magic bytes. See `MESSAGE_MEDIA_UPLOAD.md` for endpoint details (source of truth).

## Production recommendations

- Replace in-process job handling with BullMQ (Redis-backed) + dedicated worker service.
- Add ffmpeg-based worker for thumbnails, transcodes, and metadata.
- Move job state to durable store (DB) with Redis as queue; retain 7d TTL only for cache.
- Enforce bucket lifecycle, versioning, and CORS origin allowlist.
- Virus/malware scanning step before publish (planned, not implemented).
- CDN in front of GET URLs for media delivery.

## Current status vs planned

- StorageService + presigned URLs + magic-byte validation: implemented (local/dev).
- Redis job tracking `mp:job:{id}` TTL 7d: implemented.
- Thumbnails/transcodes: NOT IMPLEMENTED (gap).
- BullMQ + worker + ffmpeg: planned, not implemented.
- Production bucket hardening/lifecycle/CDN: planned.

## Cross-links

Siblings: `DOCKER_AND_LOCAL_INFRASTRUCTURE.md`, `DEPLOYMENT_GUIDE.md`, `MONITORING_AND_OBSERVABILITY.md`, `SCALABILITY_AND_CAPACITY.md`. Related: `../live/LIVE_WEBRTC_AND_MEDIAMTX.md`, `../development/ENVIRONMENT_CONFIGURATION.md`.
