# Media Upload Architecture

## Storage backend

TikNP uses S3-compatible storage for all media. The backend previously had a `storageConfig` (endpoint, bucket, credentials, region) but no storage service and no S3-compatible service in Docker Compose. This feature adds:

- `src/storage/storage.service.ts` — `@aws-sdk/client-s3` client configured `forcePathStyle: true` (MinIO-compatible), presigned PUT/GET URLs, object HEAD, delete, and stream upload.
- `src/storage/storage.module.ts` — `@Global()` module exposing `StorageService`.
- `docker-compose.yml` — new `minio` service (port 9000 API, 9001 console) with `tiknp_minio_data` volume.
- `src/config/index.ts` — `storageConfig` and `postConfig` registered in `ConfigModule.forRoot({ load: [...] })`.

Bucket and CORS are ensured on first use (`ensureBucket`): the bucket is created if missing and a CORS rule allows browser PUT/GET from any origin (no credentials are sent on presigned URLs, so wildcard origin is safe).

## Object key isolation

Storage keys are built by `StorageService.buildObjectKey(userId, postId, fileName)`:

```
uploads/{userId}/{postId}/{uuid}-{sanitizedFileName}
```

- The file name is sanitized (backslashes, repeated dots, and non-alphanumeric characters replaced; length capped).
- A UUID prefix prevents collisions and guessing.
- No client-supplied path segment is embedded verbatim, preventing path traversal and arbitrary object access.

Thumbnail keys replace the `uploads/` prefix with `thumbnails/`.

## Upload flow (presigned URL)

1. Frontend calls `POST /api/v1/posts/:postId/media` with `{ fileName, mimeType, size, mediaType }`.
2. Backend validates the draft ownership, media count, MIME allowlist, and size limit, creates a `PostMedia` row (`processing_status = 'pending'`), creates a Redis processing job, and returns a presigned PUT URL.
3. Frontend PUTs the file directly to the presigned URL (XHR, with progress reporting). No credentials travel with the request.
4. Frontend polls `GET /api/v1/posts/:postId/media/status`.
5. The status endpoint performs a HEAD object in storage to confirm upload completion and triggers processing for uploaded-but-unprocessed media.

Multipart server-proxy upload is supported by `StorageService.uploadStream` but is not the default; presigned direct-to-storage upload is preferred so the backend never handles large binary bodies.

## Expiration

Presigned upload URLs expire after `uploadExpiresInSeconds` (default 900 s). Expired uploads are treated as abandoned; the object may remain in storage until cleaned by the retention job (see cleanup).

## Security

- Storage credentials are never sent to the client.
- Presigned URLs are scoped to a single object key and HTTP method (PUT for upload, GET for download).
- `forcePathStyle: true` ensures MinIO/S3 compatibility.
- All object access is mediated by backend keys; clients never construct storage URLs.

## Unsolved / dependencies

- `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`, `ioredis` were added to `backend/package.json` (installed).
- `ioredis` / `@aws-sdk` native bindings run on this node (arm64/win32); vitest/oxlint native bindings are incompatible in this sandbox and could not be executed here (see completion report).
- MinIO CORS is configured on bucket creation; for production, restrict `AllowedOrigins` to the application domain(s).
