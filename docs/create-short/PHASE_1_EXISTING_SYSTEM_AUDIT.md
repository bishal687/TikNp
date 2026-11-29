# TikNP Create Short — Phase 1 Existing System Audit

**Audit date:** 2026-11-29  
**Audit type:** Read-only source, architecture, schema, test, and mobile-browser capability audit  
**Application areas inspected:** `apps/user`, `backend`, repository documentation  
**Change scope:** Documentation only; no application code, APIs, schemas, migrations, dependencies, or non-Create-Short systems were changed.

## 1. Executive Summary

TikNP already has a substantive single-video creation path. An authenticated user can open `/create`, record with the camera or choose one gallery video, trim and visually edit it, add timed text, select or upload music, adjust audio levels, extract a cover, render an edited file in the browser, enter a caption and visibility, upload directly to object storage, poll media processing, and publish or save a server draft.

The existing editor and exporter are not mockups. Canvas rendering applies filters, presets, and timed text; Web Audio mixes original audio and music; `MediaRecorder` creates a real output file; and the upload hook performs a presigned XHR upload with progress. The post backend persists drafts as ordinary `posts` rows, validates uploaded bytes, optionally probes media, and conditionally publishes a draft.

The system is **not yet a complete mobile Shorts workflow**. It has one source video, no clip sequence, no clip reorder/delete, no stickers, no voiceover, and no automatic captions. Editor state is transient and visual/audio edits are burned into the exported file. Server-draft UI components exist but are not routed. Upload recovery is in-memory only. Backend processing performs validation and metadata extraction, not transcoding or generated thumbnails. No complete workflow stage was verified end to end on a physical Android or iOS device.

The safest Phase 2 direction is to extend the existing client-side composition/export path to produce one final 9:16 video, then reuse the existing post/media/upload/publish pipeline. That approach avoids changing the current storage contract merely to support multiple source clips.

### 1.1 Classification Summary

| Classification | Count |
|---|---:|
| IMPLEMENTED AND VERIFIED | 0 |
| IMPLEMENTED BUT NOT VERIFIED | 8 |
| PARTIALLY IMPLEMENTED | 8 |
| MISSING | 4 |
| BLOCKED | 0 |
| NOT APPLICABLE | 0 |
| **Total** | **20** |

`IMPLEMENTED AND VERIFIED` is reserved for a complete stage with runtime evidence. The passing test suites prove important helper logic and mocked service behavior, but not camera capture, browser export, physical-device behavior, real object storage, or a live publish-to-feed journey.

## 2. Scope, Method, and Evidence Rules

### 2.1 Required Rules Applied

- Read repository documentation and current architecture.
- Inspected existing source before making recommendations.
- Did not modify source code.
- Did not create migrations.
- Did not install dependencies.
- Did not change APIs or database schemas.
- Did not add mock or demo functionality.
- Did not alter Feed, LIVE, Wallet, Messaging, or Authentication systems.
- Preserved the existing upload and storage design in all recommendations.
- Did not infer a capability merely from a button, component, type, or stale document.

### 2.2 Evidence Hierarchy

1. Current frontend and backend source.
2. Current entities, DTOs, migrations, and configuration.
3. Executed tests, with mocked versus real boundaries stated.
4. Current architecture documentation.
5. Older requirements and design documents, used only to identify drift.

Older documentation contains material inaccuracies, including obsolete Flutter/no-database claims, stale visibility values, and statements that camera recording, custom covers, or draft persistence do not exist. Current source is authoritative.

### 2.3 Verification Boundary

The following were **not** performed:

- Physical Android Chrome or iOS Safari recording.
- Camera permission, interruption, switching, or backgrounding tests on devices.
- Decode/playback/audibility inspection of a browser-exported file.
- Real presigned upload to configured S3/MinIO infrastructure.
- Live PostgreSQL/Redis integration or concurrency testing.
- Complete publish-to-feed browser automation.
- Load, low-memory, or poor-network testing on physical devices.

Therefore, static implementation is not presented as runtime verification.

## 3. Exactly 20 Workflow-Stage Classifications

| # | Required stage | Classification | Current capability and gap | Evidence |
|---:|---|---|---|---|
| 1 | Create entry | IMPLEMENTED BUT NOT VERIFIED | Authenticated `/create` entry exists through desktop Upload, mobile Create, and the Create sheet. Focused chrome hides standard mobile navigation. Stage navigation remains local state rather than stage-aware browser history. | E01–E04 |
| 2 | Camera permissions | IMPLEMENTED BUT NOT VERIFIED | `getUserMedia` requests camera/microphone with ideal constraints and maps denial, missing-device, busy-device, overconstraint, insecure-context, and abort errors. Real permission flows and revocation remain device-unverified. | E05, E06 |
| 3 | Camera recording | IMPLEMENTED BUT NOT VERIFIED | `MediaRecorder` records chunks, supports pause/resume, enforces a 60-second active-time cap, negotiates MP4/WebM, produces a review `File`, and stops tracks. Runtime capture quality and interruption behavior are unverified. | E05–E07 |
| 4 | Multiple clips | MISSING | Recorder output and `EditorSource` contain one `File`. There is no clip collection, append-record action, multi-file picker, or timeline composition. | E04, E06, E08, E09 |
| 5 | Gallery media selection | PARTIALLY IMPLEMENTED | One `video/*` file can be selected and probed for duration/dimensions with timeout and cleanup. The picker does not enforce the later 100 MB/MIME/60-second rules and does not support multiple selection. | E04, E15 |
| 6 | Clip trimming | IMPLEMENTED BUT NOT VERIFIED | Trim state, minimum/maximum clamps, dual-range UI, and export-relative timing exist. Helper tests pass; actual trimmed output has not been decoded and inspected. | E09, E10, E12, E29 |
| 7 | Clip ordering and deletion | MISSING | No clip array, reorder gesture, per-clip delete, transition model, or sequential timeline exists. | E08, E09 |
| 8 | Audio selection | IMPLEMENTED BUT NOT VERIFIED | Four procedural TikNP Originals, Wikimedia Commons CC0/public-domain search, and local audio selection exist. Runtime remote CORS, device playback, and exported audio remain unverified. | E09, E13, E14, E29 |
| 9 | Audio trimming and volume mixing | PARTIALLY IMPLEMENTED | Music offset, music gain, original-audio gain, and Web Audio mixing exist. There is no independent music end trim, fade envelope, voiceover lane, or synchronized preview of the final mix. | E08, E09, E12 |
| 10 | Text and sticker overlays | PARTIALLY IMPLEMENTED | Timed text supports content, position, size, color, style, start/end, drag, keyboard movement, deletion, wrapping, and canvas rendering. Sticker model, picker, transforms, and renderer are absent. | E08–E11 |
| 11 | Filters and effects | IMPLEMENTED BUT NOT VERIFIED | Six filters, intensity, and 24 presets are modeled and rendered. Catalog/model tests pass; canvas appearance and exported results are not runtime-verified. | E09–E12, E29 |
| 12 | Voiceover | MISSING | No microphone voiceover recorder, timeline item, gain lane, or voiceover export path exists. | E08, E09, E12 |
| 13 | Automatic captions | MISSING | Manual timed text and the post caption do not constitute speech recognition or automatic captions. No transcription service, generated transcript, caption cue model, or automatic timing exists. | E08, E09, E18 |
| 14 | Video preview | PARTIALLY IMPLEMENTED | The editor has a real canvas preview, recorder review has video playback, and upload details has a feed-style player. The upload preview is hidden on mobile, previews crop to 9:16 regardless of source ratio, and preview audio is not the exported mix. | E05, E09, E12, E17, E20 |
| 15 | Cover selection | IMPLEMENTED BUT NOT VERIFIED | A cover time can be chosen, the edited frame can be extracted to JPEG/PNG, and a custom cover can be uploaded/replaced/removed and confirmed. Real storage/display behavior is unverified. | E09, E12, E15, E17, E26 |
| 16 | Caption and hashtag editor | PARTIALLY IMPLEMENTED | A 4,000-character post caption, count, and over-limit error exist. Hashtags/mentions are only regex-counted and server-extracted at publish; there is no dedicated hashtag/mention editor. Mobile Publish does not locally disable an over-limit caption. | E17, E18, E23, E24 |
| 17 | Privacy and publishing settings | PARTIALLY IMPLEMENTED | `public`, `followers_only`, and `private` are correctly wired through frontend and backend. Comment/share/download/remix-style settings shown or modeled elsewhere are not sent by this create pipeline. | E15, E18, E23, E24 |
| 18 | Upload progress | IMPLEMENTED BUT NOT VERIFIED | Presigned direct PUT, XHR byte progress, speed/ETA, processing polling, retry, cancel UI, and stage-based continuation exist. No `xhr.timeout` is assigned despite a timeout handler. Real network and expiry behavior are unverified. | E15–E17, E19 |
| 19 | Processing and thumbnail generation | PARTIALLY IMPLEMENTED | Backend checks magic bytes, optionally probes video, mirrors state/metadata, and exposes polling. It does not transcode, validate codec playability, generate thumbnails, enforce actual duration/dimensions, or use a durable worker/retry queue. Custom uploaded covers are not generated thumbnails. | E22, E24, E26, E27 |
| 20 | Publishing success and failure recovery | PARTIALLY IMPLEMENTED | Publish/save-draft success and error UI, mounted-hook retry, conditional draft-to-published update, and server-draft APIs exist. Recovery is lost on reload/remount; cancel leaves server drafts/objects; draft UI is unrouted; publish has external side effects and no repair path. | E15–E17, E21–E24 |

## 4. Current Frontend Architecture

### 4.1 Routes and Entry Points

Canonical routes in `apps/user/src/app/App.tsx:67-69`:

- `/create` — protected Create workflow.
- `/upload` — protected standalone upload/details flow.
- `/upload/edit` — existing post-edit route; not the Create Short editor.

`apps/user/src/lib/route-chrome.ts:10-26` assigns focused chrome to `/create` and `/upload*`; `showsMobileNavigation` excludes focused routes. Desktop navigation exposes Upload, while mobile uses `CreateSheet` and then navigates to `/create` (`apps/user/src/components/Shell.tsx:230-234`).

### 4.2 Current Screen Flow

```text
Feed / Explore / Profile / desktop navigation
                  |
                  v
       Create sheet or /create
                  |
       +----------+-----------+
       |                      |
       v                      v
 Camera recorder        Gallery file input
 permission + capture    one video/* File
       |                      |
       +----------+-----------+
                  |
                  v
       Metadata probe / object URL
                  |
                  v
       VideoEditor modal
       trim / filter / preset / text
       music / volume / cover
                  |
                  v
       Browser export or eligible pass-through
       final File + cover + metadata
                  |
                  v
       Upload details embedded in Create stage
       caption / visibility / cover
                  |
       +----------+-----------+
       |                      |
       v                      v
 Save draft              Publish
       |                      |
       +----------+-----------+
                  |
                  v
       Draft -> video PUT -> processing poll
       -> cover -> metadata -> optional publish
                  |
                  v
       Success / draft success / error
```

`Create.tsx` uses `source → editor → details` component-local state. The URL remains `/create` while the embedded `Upload` component handles details and publishing. A standalone `/upload` route also exists.

### 4.3 State Ownership

| State | Current owner | Durability |
|---|---|---|
| Selected source `File` and object URL | `Create.tsx` refs/state | Memory only |
| Recorder phase, stream, chunks, elapsed time | `useVideoRecorder` | Memory only |
| Trim/filter/preset/text/music/cover project | `VideoEditor.tsx` | Memory only; returned with export result while mounted |
| Exported file and cover | `Create.tsx` / `Upload.tsx` | Memory/object URL only |
| Caption and visibility | `Upload.tsx` | Memory until API request |
| Upload stage flags, post ID, media ID | `useVideoUpload` refs | Memory only |
| Server post draft and media metadata | PostgreSQL | Durable after API success |
| Redis processing job | Redis | Temporary; seven-day TTL |
| Selected audio relationship | None | Burned into export; no relation persisted |
| Text/filter/preset relationship | None | Burned into export; no relation persisted |

There is no Create Short session store, reducer, IndexedDB cache, server editor-project payload, or draft route that reconstructs the editing session.

### 4.4 Recorder

`VideoRecorder.tsx` is a full-screen dialog with permission/error UI, live video, pause/resume/stop controls, review playback, retake, discard, and use-video actions. It applies safe-area padding and restores focus/scroll behavior.

`useVideoRecorder.ts` requests ideal 1080×1920 video and processed audio, selects supported MIME types, records one `File`, tracks active recording time, stops at 60 seconds, and cleans up tracks/object URLs. Camera switching is limited to the ready phase.

Missing recorder capabilities include append/multi-clip capture, orientation locking, device-change handling, call/interruption recovery, explicit foreground/background state handling, and reliable reconstruction after route remount.

### 4.5 Editor and Export

`EditorProject` contains one source, trim bounds, one filter/intensity, timed text overlays, one music selection, original/music volume, cover time, and one preset/intensity.

Implemented tools:

- Templates/presets.
- Trim.
- Filters.
- Timed text.
- Music.
- Cover.

The renderer center-crops source video into the output canvas, applies filter/preset treatment, and draws active text overlays. Export captures the canvas at 30 fps and combines its video track with a Web Audio destination containing original audio and music.

Important export limits:

- 60 seconds.
- 100 MB output.
- Maximum 6 Mbps video bitrate.
- 128 kbps audio.
- MP4 H.264/AAC preferred; WebM VP9/VP8 fallback.
- Default long edge 1920; constrained-device heuristic 1280.
- Real-time recording rather than faster-than-real-time encoding.
- Hidden-tab abort, source-stall guard, cancellation, and media cleanup.

Output dimensions preserve source aspect ratio and avoid upscaling. They do not force 9:16. This conflicts with a portrait Shorts preview that always uses `aspect-[9/16]` and `object-cover`.

### 4.6 Upload Details and Progress

`Upload.tsx` accepts an initial exported file, cover, and metadata, plus an optional back-to-editor callback. It uses `useVideoUpload`.

The feed-style `VideoPreview` is hidden below the `md` breakpoint. Mobile instead relies on the fixed caption/visibility/action area. The details form provides caption and visibility. Cover add/replace/remove exists before confirmation.

`UploadProgress` exposes uploading/processing/publishing/success/error states, byte progress, speed, ETA, retry, and cancel. These are real controls, but retry is only as durable as the mounted hook.

## 5. Backend, Storage, and Processing Architecture

### 5.1 API Surface

JWT-protected create/publish endpoints in `backend/src/posts/controllers/posts.controller.ts`:

| Method and route | Purpose |
|---|---|
| `POST /posts` | Create a draft post. |
| `POST /posts/:postId/media` | Initialize media and return a presigned upload. |
| `POST /posts/:postId/media/:mediaId/cover` | Initialize custom-cover upload. |
| `PATCH /posts/:postId/media/:mediaId/cover` | Confirm custom cover. |
| `GET /posts/:postId/media/status` | Read media state and trigger inline processing. |
| `PATCH /posts/:postId/draft` | Update caption, visibility, or media ordering. |
| `POST /posts/:postId/publish` | Validate and publish a draft. |
| `DELETE /posts/:postId/draft` | Delete a draft. |
| `DELETE /posts/:postId` | Delete a post. |
| `GET /users/me/drafts` | Owner-only server-draft listing. |

### 5.2 Draft and Publish Semantics

A draft is a `posts` row with `status = 'draft'`; there is no separate drafts table.

`requireOwnedDraft` enforces existence, non-deletion, ownership, and draft state. Media initialization creates the media row in a transaction, then commits before Redis job creation/presigning. A later failure can therefore leave an orphaned/incomplete media row.

Draft metadata is saved before reordered media IDs are fully validated. Sequential reorder writes can partially fail against the unique `(post_id, display_order)` constraint.

Publish locks the post and verifies owner/draft state, media presence, object existence, completed processing, caption, mentions, and hashtags. The final update is conditional on `status = 'draft'`, preventing a straightforward double publish. However, HEAD requests, hashtag/mention writes, and notifications are external or separate effects, so the whole operation is not atomic.

### 5.3 Storage

Storage keys use:

- `uploads/{userId}/{postId}/{uuid}-{sanitizedName}`
- `thumbnails/...` for custom covers.

Original uploads are presigned with `If-None-Match: *`; cover uploads are not, so a cover key can be overwritten. The signed command includes `ContentType`, but the response's required headers do not explicitly return it. A client/signature mismatch is therefore possible if the upload does not send the exact signed content type.

HEAD verifies object existence and returns metadata, but publish/readiness logic does not establish a full size/MIME/ETag/cover-integrity contract. There is no lifecycle/orphan cleanup configuration in the inspected storage service.

### 5.4 Media Processing

Status polling invokes processing inline and fire-and-forget. Concurrent polls can start duplicate processing.

The processing service:

- Downloads the whole object into memory with `Buffer.concat`.
- Checks recognized magic bytes against declared MIME.
- Accepts unknown/short content when detection returns null.
- Calls `ffprobe` for metadata when available.
- Falls back to declared/null metadata when probing is unavailable unless `REQUIRE_VIDEO_PROBE=true`.
- Mirrors processing state/metadata to PostgreSQL and Redis.
- Does not transcode.
- Does not generate thumbnails.
- Does not validate browser playback codecs.
- Does not enforce actual duration, dimensions, or aspect ratio.
- Hardcodes the `ffprobe` executable at the probe call despite storing a configured path.
- Has a stale Redis cleanup method with no identified caller.

Custom-cover upload fills `thumbnail_key`; it must not be described as automatic thumbnail generation.

## 6. Database Persistence Audit

| Data | Persisted? | Current mechanism | Important limitation |
|---|---|---|---|
| Post identity and author | Yes | `posts` | Draft/published are status values, not separate entities. |
| Caption | Yes | `posts.caption` | Maximum 4,000; no structured caption cues. |
| Visibility | Yes | `posts.visibility` | Database string is not constrained to the enum. |
| Post status | Yes | `posts.status` | Database string is not constrained to the enum. |
| Comments-enabled flag | Yes | `posts.comments_enabled` | Not exposed by the inspected create payload. |
| Media type/key/MIME/size | Yes | `post_media` | Declared values require storage/media validation. |
| Duration/dimensions/order | Yes | `post_media` | May be client-declared when probe is unavailable. |
| Processing state | Yes | `post_media.processing_status` plus Redis | No durable job/attempt/retry history. |
| Custom cover | Yes | `post_media.thumbnail_key` | Client-supplied cover only. |
| Generated thumbnail | No | None | No generation implementation. |
| Hashtags | Yes, at publish | `hashtags`, `post_hashtags` | Derived from caption; no editor relation. |
| Mentions | Yes, at publish | `mentions` | Derived from caption; no autocomplete/editor relation. |
| Draft editor project | No | None | Reload cannot reconstruct edits. |
| Source clip list | No | None | One exported media file only. |
| Selected music | No | None | Burned into exported media; no attribution relation. |
| Timed text/overlays | No | None | Burned into exported media. |
| Automatic captions | No | None | No transcript/cue storage. |
| Upload attempt/resume token | No | Mounted-hook refs only | Reload loses recovery state. |
| Processing retry/outbox | No | None | Polling can retrigger work; no durable queue. |

Entity evidence: `backend/src/posts/entities/post.entity.ts:15-59`, `backend/src/posts/entities/post-media.entity.ts:13-65`, `backend/src/posts/entities/hashtag.entity.ts`, `backend/src/posts/entities/post-hashtag.entity.ts:13-24`, and `backend/src/posts/entities/mention.entity.ts:13-28`.

Migration evidence: `backend/src/database/migrations/1700000000000-initial-schema.ts` and `backend/src/database/migrations/1700000000001-add-likes-hashtags-mentions.ts`.

## 7. Mobile Browser and Device Constraints

### 7.1 Secure Context and Permissions

`getUserMedia` requires HTTPS or localhost and user permission. Permission can be denied, revoked, or interrupted by another app, device change, OS policy, or browser lifecycle. The current error mapping is useful, but only physical-device tests can validate real prompts and recovery.

### 7.2 Recording and Codec Support

`MediaRecorder` is broadly available in modern mobile browsers, including iOS Safari, but supported containers/codecs vary. Runtime `MediaRecorder.isTypeSupported()` is authoritative. A preferred MP4/H.264/AAC list with WebM fallback is appropriate, but each target browser/device must be tested.

The recorder requests ideal dimensions and facing mode; it cannot assume the returned stream is exactly 1080×1920 or portrait.

### 7.3 Export Performance and Memory

Browser export is real time and CPU/GPU/memory intensive. Canvas capture, video decode, Web Audio, source seeking, and encoding coexist in one page. Low-memory devices can evict the tab or fail encoding even when utility tests pass. Multiple source videos would increase decode and memory pressure and require sequential rather than simultaneous composition.

### 7.4 Orientation and Safe Areas

No orientation lock is used. `ScreenOrientation.lock()` has limited availability and commonly works only on mobile in fullscreen; it can reject. The architecture must not depend on it.

Safe-area handling should retain `viewport-fit=cover` and `env(safe-area-inset-*)`. Device testing must cover notches, rounded corners, landscape, split-screen, browser chrome, and embedded webviews.

### 7.5 Touch and Accessibility

Shared UI provides focus trapping and accessible controls, but several editor controls are smaller than common 44×44 touch guidance: dismiss, preview play, range controls, color choices, and music/link controls. Phase 2 needs measured touch-target and screen-reader validation, not just visual inspection.

A token defect was confirmed: `apps/user/src/design-system/tokens.css:196` defines `--ds-media_bg`, while consumers use `--ds-media-bg`, including `VideoPreview.tsx:127`. The intended media background may not resolve. This is a Create/UI correctness issue, not a reason to change unrelated Feed/LIVE behavior during Phase 1.

### 7.6 Lifecycle and Networking

- Hidden-tab export deliberately aborts; iOS/Android app backgrounding can therefore interrupt export.
- Recorder lifecycle recovery is absent.
- Reload loses source/editor/upload state.
- Polling stops on the first request error; there is no backoff/offline queue.
- Presigned PUTs are full-object, not resumable or chunked.
- Presigned URLs expire; mounted-hook retry does not guarantee a fresh URL.
- XHR has a timeout handler but no assigned timeout.

## 8. Reusable Components and APIs

### 8.1 Frontend Components

| Reuse candidate | Current value | Phase 2 use |
|---|---|---|
| `Shell`, `CreateSheet`, `ProtectedRoute` | Authenticated entry and focused chrome | Keep entry behavior; add stage-aware workflow beneath it. |
| `VideoRecorder`, `useVideoRecorder` | Real capture, review, cleanup, error mapping | Extend to clip capture rather than replace. |
| `VideoDropzone` | File selection/upload UI | Reuse for gallery selection where appropriate. |
| `VideoPreview` | Accessible playback, seek, volume, fullscreen | Reuse for final preview after ratio/audio corrections. |
| `VideoDetailsForm` | Caption/visibility/error UI | Reuse; add explicit hashtag/mention editing only if approved. |
| `UploadProgress` | Upload/processing/publishing/success/error UI | Reuse with durable recovery beneath it. |
| `EditorProject`, model helpers | Typed trim/filter/text/music/cover state | Extend with clips/timeline rather than introduce a parallel editor. |
| Canvas renderer | Real filter/preset/text rendering | Extend with clip composition, stickers, captions, voiceover. |
| Exporter | Real MediaRecorder/Web Audio output | Keep one final-file export contract; harden performance/recovery. |
| Procedural music scheduler | Four built-in tracks without remote dependency | Retain as offline-safe audio option. |
| `drafts-api`, `DraftLibrary`, `DraftDetails` | Server draft readiness/list/detail/delete/publish logic | Wire only after session-resume semantics are defined. |
| Shared `Button`, `Dialog`, `Tabs`, `Alert`, form controls | Accessible primitives | Use for new workflow screens and 44px targets. |

### 8.2 APIs and Contracts

- `GET /music/tracks` — reusable CC0/public-domain catalog.
- `POST /posts` — reusable draft creation.
- `POST /posts/:postId/media` — reusable single final-video upload initialization.
- Cover initialization/confirmation — reusable custom-cover flow.
- `GET /posts/:postId/media/status` — reusable status polling.
- `PATCH /posts/:postId/draft` — reusable caption/visibility update.
- `POST /posts/:postId/publish` — reusable publication.
- `GET /users/me/drafts` — reusable server-draft listing.

The recommended multi-clip design composes clips in the browser and uploads one final media object. It does not require changing the post/media API merely to represent editing clips.

## 9. Critical Risks

| Priority | Risk | Impact | Evidence |
|---|---|---|---|
| P0 | No multi-clip model or composition | Core Shorts workflow incomplete | E08, E09 |
| P0 | Upload/session recovery is memory-only | Reload/backgrounding can lose work or strand drafts | E04, E15, E21 |
| P0 | No physical-device recording/export verification | Core capture/export may fail on target browsers | E05–E07, E12, E29 |
| P0 | Real-time browser export under low memory | Tab eviction, stalled export, corrupt/incomplete output | E12 |
| P1 | Processing is inline, non-durable, and duplicate-triggerable | Poll storms, duplicate work, stalled processing | E24, E27 |
| P1 | No generated thumbnail or transcoding | Inconsistent posters and playback compatibility | E27 |
| P1 | Non-9:16 export versus 9:16 preview | Misleading crop and published layout mismatch | E10, E12, E20 |
| P1 | Unrouted server-draft UI | Users cannot reliably find/resume saved drafts | E01, E21 |
| P1 | Presigned expiry/content-type/whole-object retry | Failed or non-resumable uploads on unstable networks | E15, E26 |
| P1 | Stickers, voiceover, automatic captions absent | Requested creative workflow incomplete | E08, E09 |
| P1 | Mobile over-limit caption can reach backend | Avoidable request failure and poor UX | E17, E18 |
| P2 | Permission flags shown/modeled but not sent | Settings may misrepresent actual post behavior | E15, E18 |
| P2 | Draft/media transactions and reorder are not atomic | Orphan rows or partial updates | E24 |
| P2 | Media token typo and small touch targets | Visual/accessibility regressions | E20, E31 |
| P2 | Stale public documentation | Incorrect planning and acceptance expectations | E32 |

## 10. Testing Strategy

### 10.1 Existing Executed Evidence

| Run | Result | What it proves | What it does not prove |
|---|---|---|---|
| `npm test --workspace apps/user` | 349 tests, 73 suites, all passed | Frontend helpers, models, route chrome, upload stage logic | Camera, export media, browser/device/network integration |
| `(cd backend && npx --no-install tsx test/create-post-flow.verify.ts)` | 18/18 passed | Post-flow logic with test harness/mocks | Live PostgreSQL/Redis/S3 behavior |
| Focused backend media/music Vitest run | 51/51 passed | Media/music service logic and mocks | Real Wikimedia/storage/Redis integration |
| Delegated focused frontend run | 57/57 passed | Recorder/editor/upload/draft/route helpers | End-to-end media behavior |
| Backend `tsc --noEmit --incremental false` | Passed | Backend type correctness | Runtime correctness |
| Five relevant backend Vitest suites | 89/89 passed | Relevant backend unit/service behavior | Full infrastructure integration |
| Full backend Vitest discovery | Five suites passed; stale `src/app.controller.spec.ts` failed | Most discovered suites | Does not establish a clean full backend suite |
| Legacy backend verification | 41/48 passed | Partial regression coverage | Six obsolete feed-wiring failures and one limiter expectation remain outside this audit |

No failing unrelated test was changed.

### 10.2 Required Phase 2 Test Layers

1. **Pure domain tests:** clip ordering, trim math, timeline duration, overlay/caption cue clamps, state transitions, upload resume decisions.
2. **Contract tests:** current visibility values, payload limits, media status shapes, cover confirmation, publish idempotency, error envelopes.
3. **Browser component tests:** permission/error UI, clip append/delete/reorder, editor controls, final preview, caption validation, focus/touch behavior.
4. **Export integration tests:** generate real files; decode with `ffprobe`; assert duration, dimensions, stream codecs, frame changes, audio presence, and cover integrity.
5. **E2E mocked-network tests:** source → editor → details → upload stages → success/failure/retry without claiming real storage.
6. **Real infrastructure tests:** PostgreSQL, Redis, S3/MinIO, expired presign, MIME mismatch, processing failure, duplicate status polls, double publish.
7. **Physical-device tests:** iOS Safari and Android Chrome across low/mid/high hardware, poor network, permission denial/revocation, interruption, background/foreground, safe areas, and memory pressure.

### 10.3 Release Gates

- No missing core stage may be represented as complete.
- One final 9:16 export must decode and play on target devices with audible synchronized audio.
- Reload/remount recovery must be explicitly tested and documented.
- Real upload/processing/publish must be tested against configured infrastructure.
- Touch targets, safe areas, and accessibility must pass on physical devices.
- Existing Feed, LIVE, Wallet, Messaging, Authentication, and upload behavior must retain regression coverage.

## 11. Documentation Drift

The following older claims are not reliable acceptance criteria:

- Flutter/no-code architecture — superseded by React/Vite/NestJS.
- No database or migrations — false.
- TypeScript 5/TypeORM 0.3 — conflicts with current packages.
- Visibility values `everyone`, `followers`, `onlyme` — current code uses `public`, `followers_only`, `private`.
- No recorder/custom cover/draft persistence — false.
- Mandatory `ffprobe` — current default falls back unless configured otherwise.
- Camera recording marked not implemented — current recorder exists but is runtime-unverified.
- Generated thumbnails implied by media processing — no generator exists; custom cover upload is different.
- Split/speed editing, stickers, generated captions, or draft resume promised as complete — absent or blocked.

Phase 2 acceptance criteria must be derived from current source plus approved new requirements, not copied from stale catalogs.

## 12. Evidence Index

Paths are repository-relative. Line references identify the inspected implementation; symbols are included where a method spans a large service.

| ID | Source evidence | Major claim supported |
|---|---|---|
| E01 | `apps/user/src/app/App.tsx:67-69` | Canonical `/create`, `/upload`, `/upload/edit` routes. |
| E02 | `apps/user/src/lib/route-chrome.ts:10-26` | Focused Create/Upload chrome and hidden mobile navigation. |
| E03 | `apps/user/src/components/Shell.tsx:230-234`, `:251-273`, `:536-545` | Desktop/mobile Create and Wallet/More navigation. |
| E04 | `apps/user/src/pages/Create.tsx:13-22`, `:24-91`, `:94-190`, `:246-262` | Local stage state, source probing, embedded editor/details, single gallery input. |
| E05 | `apps/user/src/features/create/VideoRecorder.tsx:113-153`, `:239-302` | Full-screen recorder, review/retake/use-video, cleanup-oriented UI. |
| E06 | `apps/user/src/features/create/useVideoRecorder.ts:19-37`, `:128-183`, `:212-344` | Permission mapping, capture constraints, recording, pause/resume, cap, cleanup. |
| E07 | `apps/user/src/features/create/recording-utils.ts`; `apps/user/test/recording-utils.test.ts` | MIME preference/fallback and tested utility mapping. |
| E08 | `apps/user/src/features/create/editor/types.ts:11-60` | One source; transient text/music/project model; no clips/stickers/voiceover/captions. |
| E09 | `apps/user/src/features/create/VideoEditor.tsx:66-73`, `:167`, `:316-503`, `:533-540`, `:576-849` | Available tools, editor state, music/volume UI, export decision, controls. |
| E10 | `apps/user/src/features/create/editor/model.ts:11-17`, `:79-128`, `:143-442`, `:469-583` | Limits, filters/presets, trim/overlay clamps, dimensions/bitrate/codecs. |
| E11 | `apps/user/src/features/create/editor/render.ts:492-565`, `:621-662` | Text wrapping and canvas frame composition. |
| E12 | `apps/user/src/features/create/editor/export.ts:254-396`, `:420-889` | Cover extraction, pass-through, preflight, real-time canvas/audio export, abort/cleanup. |
| E13 | `apps/user/src/features/create/music-api.ts:24-29`; `backend/src/music/music.controller.ts`; `backend/src/music/music.service.ts`; `backend/src/music/music.utils.ts` | Wikimedia catalog API, licensing and safe streaming implementation. |
| E14 | `apps/user/src/features/create/editor/builtin-music.ts:13-50` | Four procedural built-in tracks. |
| E15 | `apps/user/src/hooks/useVideoUpload.ts` — constants, API methods, XHR upload, polling, stage loop, retry | Direct upload, progress, processing, metadata, publish, mounted-hook recovery. |
| E16 | `apps/user/src/hooks/video-upload-flow.ts`; `apps/user/test/video-upload-flow.test.ts` | Verified stage ordering and cover invalidation logic. |
| E17 | `apps/user/src/pages/Upload.tsx:308-390` | Mobile preview visibility, success states, fixed actions, mobile caption gap. |
| E18 | `apps/user/src/components/upload/VideoDetailsForm.tsx:4-168` | Caption/visibility, counts, publishing copy, desktop/mobile action behavior. |
| E19 | `apps/user/src/components/upload/UploadProgress.tsx:28-112` | Progress, retry/cancel, success/error presentation. |
| E20 | `apps/user/src/components/upload/VideoPreview.tsx:105-228`; `apps/user/src/design-system/tokens.css:196` | 9:16 crop/badge, playback controls, media token mismatch. |
| E21 | `apps/user/src/features/create/drafts-api.ts:55-99`; `DraftLibrary.tsx:162-252`; `DraftDetails.tsx:93-209`; no imports in `App.tsx` | Server-draft logic exists but browser UI is not routed. |
| E22 | `backend/src/posts/controllers/posts.controller.ts:39-139`; `backend/src/posts/controllers/drafts.controller.ts` | Draft/media/cover/status/publish/delete endpoints. |
| E23 | `backend/src/common/dto/enums.dto.ts:8-18`; `backend/src/posts/dto/create-post.dto.ts`; `backend/src/config/index.ts:98-103` | Current visibility/status values, payload validation, configured limits. |
| E24 | `backend/src/posts/services/posts.service.ts:797-1062`, `:1088-1206`, `:1142-1167` | Media initialization, cover, draft update, publish, delete, readiness, inline processing trigger. |
| E25 | `backend/src/posts/entities/post.entity.ts:15-59`; `post-media.entity.ts:13-65`; `hashtag.entity.ts`; `post-hashtag.entity.ts:13-24`; `mention.entity.ts:13-28` | Persisted post/media/hashtag/mention fields and constraints. |
| E26 | `backend/src/storage/storage.service.ts:120-196` | Key generation, presign conditions, required headers, HEAD/delete behavior. |
| E27 | `backend/src/media-processing/media-processing.service.ts:149-224`, `:237-351` | Whole-object buffering, magic bytes, optional probe fallback, no thumbnail/transcode, stale cleanup. |
| E28 | `backend/src/database/migrations/1700000000000-initial-schema.ts`; `1700000000001-add-likes-hashtags-mentions.ts` | Current persisted schema and absence of editor/audio/job tables. |
| E29 | `apps/user/test/editor-model.test.ts`; `editor-export-utils.test.ts`; `video-upload-flow.test.ts`; `drafts-api.test.ts`; backend test runs in §10.1 | Executed pure/mocked verification and its limits. |
| E30 | `backend/src/common/privacy/content-visibility.ts`; `backend/src/config/index.ts` | Visibility enforcement and current backend limits. |
| E31 | `apps/user/src/styles/mobile.css`; `apps/user/src/components/ui.tsx:107-321`; `VideoEditor.tsx:615-829` | Safe-area/mobile patterns, shared focus behavior, small editor targets. |
| E32 | `docs/README.md`; architecture/backend/frontend/requirements documents listed in §13 | Documentation authority, architecture intent, and stale claims. |

## 13. Files Inspected

### 13.1 Frontend Source

- `apps/user/src/app/App.tsx`
- `apps/user/src/components/Shell.tsx`
- `apps/user/src/components/CreateSheet.tsx`
- `apps/user/src/components/ProtectedRoute.tsx`
- `apps/user/src/components/ui.tsx`
- `apps/user/src/components/upload/VideoDropzone.tsx`
- `apps/user/src/components/upload/VideoDetailsForm.tsx`
- `apps/user/src/components/upload/UploadProgress.tsx`
- `apps/user/src/components/upload/VideoPreview.tsx`
- `apps/user/src/lib/route-chrome.ts`
- `apps/user/src/pages/Create.tsx`
- `apps/user/src/pages/Upload.tsx`
- `apps/user/src/pages/EditPost.tsx`
- `apps/user/src/features/create/VideoRecorder.tsx`
- `apps/user/src/features/create/useVideoRecorder.ts`
- `apps/user/src/features/create/recording-utils.ts`
- `apps/user/src/features/create/VideoEditor.tsx`
- `apps/user/src/features/create/PresetLibrary.tsx`
- `apps/user/src/features/create/music-api.ts`
- `apps/user/src/features/create/drafts-api.ts`
- `apps/user/src/features/create/DraftLibrary.tsx`
- `apps/user/src/features/create/DraftDetails.tsx`
- `apps/user/src/features/create/editor/types.ts`
- `apps/user/src/features/create/editor/model.ts`
- `apps/user/src/features/create/editor/render.ts`
- `apps/user/src/features/create/editor/export.ts`
- `apps/user/src/features/create/editor/builtin-music.ts`
- `apps/user/src/hooks/useVideoUpload.ts`
- `apps/user/src/hooks/video-upload-flow.ts`
- `apps/user/src/services/api.ts`
- `apps/user/src/styles/mobile.css`
- `apps/user/src/design-system/tokens.css`
- `apps/user/src/index.css`
- `apps/user/playwright.config.ts`
- `apps/user/package.json`

### 13.2 Backend Source and Schema

- `backend/src/posts/controllers/posts.controller.ts`
- `backend/src/posts/controllers/drafts.controller.ts`
- `backend/src/posts/dto/create-post.dto.ts`
- `backend/src/posts/services/posts.service.ts`
- `backend/src/posts/entities/post.entity.ts`
- `backend/src/posts/entities/post-media.entity.ts`
- `backend/src/posts/entities/hashtag.entity.ts`
- `backend/src/posts/entities/post-hashtag.entity.ts`
- `backend/src/posts/entities/mention.entity.ts`
- `backend/src/storage/storage.service.ts`
- `backend/src/media-processing/media-processing.service.ts`
- `backend/src/music/music.controller.ts`
- `backend/src/music/music.service.ts`
- `backend/src/music/music.utils.ts`
- `backend/src/common/dto/enums.dto.ts`
- `backend/src/common/privacy/content-visibility.ts`
- `backend/src/config/index.ts`
- `backend/src/database/migrations/1700000000000-initial-schema.ts`
- `backend/src/database/migrations/1700000000001-add-likes-hashtags-mentions.ts`
- `backend/package.json`
- `backend/test/create-post-flow.verify.ts`
- Relevant backend media, music, posts, privacy, and limiter test files.

### 13.3 Tests

- `apps/user/test/recording-utils.test.ts`
- `apps/user/test/video-upload-flow.test.ts`
- `apps/user/test/editor-model.test.ts`
- `apps/user/test/editor-export-utils.test.ts`
- `apps/user/test/drafts-api.test.ts`
- Relevant route-chrome and backend Vitest suites.

### 13.4 Documentation

- `README.md`
- `docs/README.md`
- `docs/features/VIDEO_POSTS_AND_FEED.md`
- `docs/backend/MEDIA_UPLOAD_ARCHITECTURE.md`
- `docs/backend/CREATE_POST_API.md`
- `docs/backend/MEDIA_PROCESSING.md`
- `docs/backend/POST_PUBLISHING_WORKFLOW.md`
- `docs/infrastructure/STORAGE_AND_MEDIA_PROCESSING.md`
- `docs/frontend/UPLOAD_PAGE_REDESIGN.md`
- `docs/architecture/FRONTEND_ROUTE_MAP.md`
- `docs/architecture/USER_APPLICATION.md`
- `docs/architecture/TIKNP_ARCHITECTURE_BLUEPRINT.md`
- `docs/architecture/TIKNP_ARCHITECTURE_DECISION_REGISTER.md`
- `docs/architecture/TIKNP_OPEN_DECISIONS_AND_ASSUMPTIONS.md`
- `docs/architecture/SYSTEM_ARCHITECTURE.md`
- `docs/architecture/FRONTEND_ARCHITECTURE.md`
- `docs/architecture/BACKEND_ARCHITECTURE.md`
- `docs/architecture/DATABASE_ARCHITECTURE.md`
- `docs/design/DESIGN_SYSTEM.md`
- `docs/requirements/TIKNP_REQUIREMENTS_SPECIFICATION.md`
- `docs/development/TESTING_GUIDE.md`
- Relevant audit feature-matrix/public-catalog documents used to identify drift.

## 14. External Mobile Standards Consulted

- [MediaRecorder — MDN](https://developer.mozilla.org/en-US/docs/Web/API/MediaRecorder)
- [getUserMedia — MDN](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia)
- [ScreenOrientation.lock() — MDN](https://developer.mozilla.org/en-US/docs/Web/API/ScreenOrientation/lock)
- [CSS env() and safe-area insets — MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/env)
- [WebKit: MediaRecorder API](https://webkit.org/blog/11353/mediarecorder-api/)
- [WebKit: Safari 18.4 features](https://webkit.org/blog/16574/webkit-features-in-safari-18-4/)
- [WebKit: Safari 26 beta web technology](https://webkit.org/blog/16993/news-from-wwdc25-web-technology-coming-this-fall-in-safari-26-beta/)

These sources establish browser constraints, not TikNP device compatibility. Runtime feature detection and physical-device tests remain mandatory.

## 15. Final Verdict

**APPROVED WITH LIMITATIONS**

Phase 1 evidence is sufficient to plan Phase 2 around the existing React editor/export and NestJS post/media pipeline. Approval is limited because four required capabilities are missing, eight are partial, no stage is fully runtime-verified, and upload/processing/session recovery is not durable enough for a complete mobile Shorts experience.

This verdict approves further reviewed planning and phased implementation only. It does **not** authorize changing source code, APIs, schemas, migrations, dependencies, or other application systems before the user reviews and approves the Phase 1 reports and the relevant Phase 2 decisions.
