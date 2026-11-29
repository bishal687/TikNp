# TikNP Upload Page Redesign

## Overview

Complete redesign of the `/upload` route into a premium, creator-focused video publishing studio. The page transforms the basic upload form into a polished publishing experience inspired by modern professional creator platforms, while maintaining TikNP's unique dark glassmorphism visual identity.

## New Layout

The page is built around three main areas:

### A. Page Header (full width)

- **Breadcrumb**: Home / Upload
- **Heading**: "Create something amazing."
- **Subtitle**: "Share your story with the TikNP community."
- **Community guidelines link**: Links to `/settings/guidelines`
- **Draft status indicator**: "Draft ready" badge when caption or file is present but not published
- **Background**: Subtle pink/purple radial gradient glow

### B. Main Upload Workspace (two-column desktop, single-column mobile)

#### Left column — Video upload and editing

- **VideoDropzone**: Drag-and-drop file selection with six states:
  - Default: dashed border, upload icon, instructions
  - Drag-over: pink border, pink background tint, pulse animation
  - Uploading: spinner, pink border
  - Success: green checkmark, green border
  - Error: red alert icon, red border, error message
- Browse files button with keyboard support (Enter/Space)
- Supported formats: MP4, MOV, WebM
- Maximum 60 seconds duration
- Maximum 100 MB file size
- Selected file info: name, size, format validity, duration
- Validation feedback for invalid mime type, oversized file, or excessive duration
- Replace and Remove file actions

#### Right column — Live publishing preview

- **VideoPreview**: Cinematic 9:16 vertical video player resembling a TikNP post
  - Real browser video preview (object URL from selected file)
  - Play/pause, mute/unmute, seek bar, duration display
  - Poster/thumbnail when available
  - Loading state during upload
  - Empty-state illustration when no video selected
  - Creator profile info (avatar, username, verified badge)
  - Caption preview
  - Duration and 9:16 format indicator
  - Original sound indicator
  - Fullscreen support
- **UploadSuccess**: Green-themed card with "View video" and "Upload another" actions
- **UploadError**: Red-themed card with error message and "Try again" action

### C. Publishing Details Panel (revealed after valid video selection)

- **Caption**: Textarea with character counter (max 4,000 chars), hashtag (#) and mention (@) counting, error state when over limit
- **Visibility**: Everyone (public), Followers (followers_only), Private — matches backend `Visibility` enum
- **Additional settings**: Hashtag/mention support note, original sound indicator
- **Publish controls**: Save draft, Publish video — with disabled, loading, success, and error states

## Components Created

| Component | Path | Purpose |
|-----------|------|---------|
| `useVideoUpload` hook | `apps/user/src/hooks/useVideoUpload.ts` | Core upload logic: draft creation, media init, presigned PUT upload with real progress, media status polling, draft update, publish |
| `VideoDropzone` | `apps/user/src/components/upload/VideoDropzone.tsx` | Drag-and-drop zone with 6 states, browse button, validation feedback, replace/remove |
| `VideoPreview` | `apps/user/src/components/upload/VideoPreview.tsx` | Cinematic 9:16 video player with playback controls, poster, loading/empty states, creator info |
| `UploadProgress` | `apps/user/src/components/upload/UploadProgress.tsx` | Real upload progress bar with bytes, speed, ETA, success/error states |
| `VideoDetailsForm` | `apps/user/src/components/upload/VideoDetailsForm.tsx` | Caption (4000 chars), visibility selector, publish controls |

## Files Modified

| File | Change |
|------|--------|
| `apps/user/src/pages/Upload.tsx` | Complete rewrite — premium upload studio page with header, two-column layout, mobile fixed publish bar, integration with `useVideoUpload` hook |
| `apps/user/src/pages/EditPost.tsx` | Fixed implicit `any` type errors on `setSettings` callbacks (type annotations added); re-exports `MediaItem` and `PostSettings` types from Upload.tsx |
| `apps/user/src/index.css` | Added upload-specific CSS: gradient drop-zone border, pink ambient glow, upload icon pulse, success pulse, reduced motion overrides, custom scrollbar |

## Files Created

- `apps/user/src/hooks/useVideoUpload.ts`
- `apps/user/src/components/upload/VideoDropzone.tsx`
- `apps/user/src/components/upload/VideoPreview.tsx`
- `apps/user/src/components/upload/UploadProgress.tsx`
- `apps/user/src/components/upload/VideoDetailsForm.tsx`

## Functional Capabilities

### File selection
- Browse files via native file input
- Drag and drop from anywhere in the window
- Validate file extensions and MIME types (video/mp4, video/quicktime, video/webm)
- Validate maximum file size (100 MB)
- Validate video duration (max 60 seconds) using `loadedmetadata`
- Handle invalid or corrupted files with error messages
- Handle cancelled selection (no-op)
- Allow replacing the selected file
- Allow removing the selected file (revokes object URL)

### Video preview
- Real browser video preview using `URL.createObjectURL`
- Play/pause, mute/unmute, seek, duration display
- Thumbnail/poster from backend media processing
- Object URLs revoked on cleanup (no memory leaks)
- Preview updates when selected video changes

### Upload progress
- Real upload progress via `XMLHttpRequest.upload.onprogress` to the backend presigned URL
- Upload percentage, uploaded bytes, total file size
- Upload speed (bytes/second) and estimated time remaining
- Upload completion and failure states
- Retry support for failed uploads

### Publishing flow
1. Create draft: `POST /posts` → returns `postId`
2. Init media upload: `POST /posts/:postId/media` → returns presigned `uploadUrl` (PUT method)
3. Upload file: `PUT <uploadUrl>` directly to storage with real XHR progress tracking
4. Poll media status: `GET /posts/:postId/media/status` until `allUploaded && allProcessed`
5. Update draft: `PATCH /posts/:postId/draft` with caption and visibility
6. Publish: `POST /posts/:postId/publish` → returns `postId`, `status`, `publishedAt`

### Draft status
- "Draft ready" indicator when a file or caption is present but not published
- Draft state tracked in component state (not persisted to backend draft list, as no list endpoint exists for the UI)

## Backend Dependencies

The frontend relies on the following existing backend endpoints (no backend changes made):

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/posts` | POST | Create draft (body: `{ caption?, visibility? }`) |
| `/posts/:postId/media` | POST | Initialize media upload → presigned URL |
| `/posts/:postId/media/status` | GET | Poll upload/processing status |
| `/posts/:postId/draft` | PATCH | Update draft caption/visibility |
| `/posts/:postId/publish` | POST | Publish post (validates media processed, caption ≤4000, mentions/hashtags) |

**Backend config** (from `backend/src/config/index.ts`):
- `maxFileSizeBytes`: 100 MB
- `maxCaptionLength`: 4,000 characters
- `allowedVideoMimeTypes`: video/mp4, video/quicktime, video/webm
- `Visibility`: public, followers_only, private
- `uploadExpiresInSeconds`: 900

**Note**: The upload uses presigned PUT URLs for direct-to-storage uploads. The frontend does not handle the file bytes — it streams directly to S3-compatible storage. No storage credentials are exposed to the client.

## Responsive Behavior

| Breakpoint | Layout |
|------------|--------|
| **Desktop (≥1024px)** | Two-column grid: left (7/12) upload + details, right (5/12) cinematic preview |
| **Tablet** | Stacked columns with reduced spacing |
| **Mobile (<1024px)** | Single-column layout, full-width upload area, compact preview, fixed publish bar at bottom |

The existing sidebar and mobile bottom navigation remain intact. The `/upload` route remains protected by `ProtectedRoute`.

## Accessibility

- All buttons have `aria-label` or visible text
- Drag zone is keyboard-accessible (Enter/Space to browse)
- File input has `aria-label`
- Visibility options are keyboard-navigable buttons
- Video player controls are keyboard-accessible
- Focus-visible outlines use brand pink (`#F23868`)
- Color contrast meets WCAG AA for text on dark surfaces
- `prefers-reduced-motion` disables all animations and transitions

## Design System

Uses existing CSS variables from `apps/user/src/index.css`:
- `--color-brand: #F23868`, `--color-brand-hover: #DE2858`, `--color-brand-secondary: #FF6B91`
- `--color-bg: #0B0C10`, `--color-surface: #14161C`, `--color-surface-elevated: #1C1F27`
- `--color-text: #F8F8FA`, `--color-text-secondary: #A7AAB5`, `--color-text-muted: #747986`
- `--color-border: rgba(255,255,255,0.08)`, `--color-border-accent: rgba(242,56,104,0.45)`
- `--radius-lg: 12px`, `--radius-xl: 20px`, `--radius-2xl: 24px`
- `--shadow-soft`, `--shadow-card`, `--shadow-glow-pink`

Reuses existing components from `apps/user/src/components/ui.tsx`: `Button`, `Textarea`, `Badge`, `Avatar`, `IconButton`.

## Test Results

### Frontend
- TypeScript strict check: **PASS** (`tsc -b --noEmit`)
- Production build: **PASS** (`vite build`, 14.2s, no errors)

### Backend
- Posts service unit tests: **18 passed, 0 failed** (`node test/unit/run-tests.js`)
- Covers: createDraft, initMediaUpload (mime validation, size validation, media limits, presigned URL), publish (no media, not uploaded, not processed, caption length, mentions limit, invalid hashtag, duplicate publish prevention)

### Not tested
- End-to-end upload with real video file (requires running backend with database and storage)
- Frontend unit tests (no test framework configured for the user app)

## Known Limitations

1. **Cover image selection**: Not implemented. The backend auto-extracts thumbnails via the media processing service, but there is no API endpoint for the client to select or override a cover frame. Per requirements, this functionality is not pretended to exist.

2. **Allow comments/sharing/downloads**: Not exposed as functional toggles. The backend `PublishPostDto` only accepts `caption` and `visibility`. The `PostEntity.comments_enabled` field exists but has no API to modify it via the publish flow.

3. **Draft persistence**: Draft state is not persisted to backend (no `GET /posts/drafts` endpoint exposed). The "Draft ready" indicator reflects local state only.

4. **Mention/hashtag validation**: Performed server-side on publish. Client-side counting is informational only.

5. **Real upload testing**: Requires a running backend instance with PostgreSQL, Redis, and S3-compatible storage. The frontend build and TypeScript checks pass, but an end-to-end upload with a real video file was not performed due to infrastructure requirements.
