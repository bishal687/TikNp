# TikNP Create Short — Phase 1 Mobile Workflow Architecture

**Date:** 2026-11-29  
**Status:** Proposed architecture derived from the read-only Phase 1 audit  
**Companion report:** `PHASE_1_EXISTING_SYSTEM_AUDIT.md`  
**Scope:** Mobile-first Create Short workflow, state, navigation, editing, preview, upload, processing, recovery, and verification.

This document distinguishes **observed current behavior** from **proposed Phase 2 behavior**. Nothing in this document is an implemented API, schema, migration, or source change. The existing post/media upload and storage contract remains the default integration path.

## 1. Architecture Goals

1. Support camera and gallery acquisition of multiple clips.
2. Produce one final portrait 9:16 video no longer than 60 seconds and no larger than the existing 100 MB upload limit.
3. Reuse the existing editor, canvas renderer, Web Audio graph, MediaRecorder exporter, post/media APIs, object storage, and publish flow.
4. Make workflow navigation and recovery predictable on mobile browsers.
5. Separate transient editing state from durable server post/media state.
6. Provide honest preview, cover, processing, and failure states.
7. Avoid changes to Feed, LIVE, Wallet, Messaging, or Authentication.
8. Require physical iOS Safari and Android Chrome verification before calling the workflow complete.

## 2. Non-Goals and Guardrails

- No replacement of the existing post/media storage format merely to support source clips.
- No assumption that server-side editing or transcoding already exists.
- No dependency on orientation locking, background recording, or uninterrupted foreground execution.
- No claim that manual text is automatic captioning.
- No claim that a custom cover is a generated thumbnail.
- No new payment, wallet, LIVE, messaging, or authentication behavior.
- No mock/demo publication path in production.
- No Phase 2 implementation until the reports and relevant decisions are approved.

## 3. Observed Current Architecture

### 3.1 Current Routes

| Route | Current role | Mobile chrome |
|---|---|---|
| `/create` | Source → editor → details orchestration in local component state | Focused; bottom navigation hidden |
| `/upload` | Standalone upload/details/publish flow | Focused; bottom navigation hidden |
| `/upload/edit` | Existing post editing | Focused; not the Short editor |

Create and Upload are protected. Desktop Upload and the mobile Create sheet both lead into the creation system.

### 3.2 Current Component Flow

```text
Shell
 └─ ProtectedRoute
     └─ Create
         ├─ Source stage
         │   ├─ VideoRecorder modal -> one File
         │   └─ Gallery input -> one File
         ├─ Editor stage
         │   └─ VideoEditor modal -> exported File + cover + project
         └─ Details stage
             └─ Upload
                 ├─ VideoDetailsForm
                 ├─ cover controls
                 ├─ UploadProgress
                 └─ useVideoUpload
                     ├─ post draft API
                     ├─ media presign API
                     ├─ XHR object PUT
                     ├─ media status polling
                     ├─ cover APIs
                     ├─ draft metadata API
                     └─ publish API
```

### 3.3 Current State and Persistence

- `Create.tsx` owns source/editor/details stage and source/export refs.
- `useVideoRecorder` owns stream, recorder, chunks, and review file.
- `VideoEditor.tsx` owns the single-source `EditorProject`.
- `Upload.tsx` owns caption, visibility, cover selection, and display state.
- `useVideoUpload` owns upload stage flags and IDs in refs.
- PostgreSQL owns the server draft, media rows, caption, visibility, hashtags, and mentions.
- Redis temporarily tracks media processing.
- No durable client Create Short session exists.

### 3.4 Current Backend Flow

```text
POST /posts
   -> draft post row
POST /posts/:id/media
   -> media row + presigned full-object PUT
PUT object storage
   -> original video object
GET /posts/:id/media/status
   -> inline fire-and-forget validation/probe
   -> Redis + PostgreSQL processing state
POST/PATCH cover endpoints
   -> custom cover object + thumbnail_key
PATCH /posts/:id/draft
   -> caption/visibility/media ordering
POST /posts/:id/publish
   -> owner/draft/media/HEAD/processing validation
   -> hashtag/mention/notification effects
   -> conditional status='published'
```

## 4. Proposed End-to-End Screen Flow

The recommended design keeps `/create` as the canonical workflow route and adds an explicit stage identifier plus a session store. Individual tool panels remain internal editor state rather than separate browser routes.

```text
Previous app screen
       |
       v
/create?stage=source
       |
       +-- Camera --> permission --> recorder --> review/retake
       |                                  |
       |                                  v
       |                         append clip to session
       |
       +-- Gallery --> one/multiple picker --> validate/probe clips
       |
       v
Clip tray / source review
 - play clips
 - append, reorder, delete
 - total duration <= 60s
       |
       v
/create?stage=editor
 - timeline and clip selection
 - trim per clip
 - filters/presets
 - timed text
 - stickers
 - music
 - voiceover
 - automatic/manual captions
 - cover
       |
       v
/create?stage=preview
 - actual final composition preview
 - actual 9:16 framing
 - synchronized audio
 - export preflight
       |
       v
Browser composition/export
 - sequential clip decode/render
 - canvas video + mixed audio
 - one final File + cover
       |
       v
/create?stage=details
 - caption
 - hashtags/mentions
 - visibility
 - approved publishing settings
 - cover review
       |
       +-- Save draft --+
       |                |
       +-- Publish -----+
                        v
               Existing upload pipeline
               draft -> PUT -> processing
               -> cover -> metadata -> publish
                        |
                        v
                 Result / recovery screen
```

A direct link to an editor/details stage without a recoverable session must show a recovery screen, not an empty editor or a fabricated demo project.

## 5. Navigation and Back Behavior

### 5.1 Recommended Strategy

Use one `/create` route with a validated `stage` search parameter:

- `source`
- `editor`
- `preview`
- `details`
- `result`

Push a history entry when the user intentionally moves forward between major stages. Do not push history for every tool tab, color choice, slider movement, or clip selection.

The session store is authoritative for edit data; the URL identifies the visible stage. On reload, restore a valid local session and then show the requested stage. If the requested stage is ahead of the session's capabilities, redirect to the furthest valid stage.

### 5.2 Back Matrix

| Current surface | Back action | Required behavior |
|---|---|---|
| Source | Browser/hardware back or header back | Return to the previous app screen when known; otherwise `/`. Confirm discard if clips exist. |
| Camera permission | Back/close | Stop stream and return to source. No clip is committed. |
| Active recording | Back/close | Confirm discard; stop recorder and tracks; preserve previously committed clips. |
| Recording review | Back | Return to active camera or discard review according to explicit controls. |
| Source clip tray | Back | Return to source acquisition; do not lose committed clips. |
| Editor tool panel | Back | Close tool panel and return to editor timeline; do not leave the editor. |
| Editor | Back | Return to source clip tray with edits retained in session. |
| Preview | Back | Return to editor. |
| Export in progress | Back/close | Confirm cancellation; clean up recorder/audio/canvas; keep pre-export session. |
| Details | Back | Return to preview/editor without discarding caption. |
| Upload in progress | Back | Explain that upload continues only if the app remains alive; offer explicit cancel/resume policy. |
| Processing | Back | Preserve server post ID and allow status reconciliation when returned. |
| Success | Back | Avoid returning to an editable completed upload; navigate to published video or Create. |
| Error | Back | Return to the stage that can fix the error; retain retry context. |

### 5.3 Lifecycle Rules

- Register `visibilitychange`, `pagehide`, and online/offline handling at the workflow boundary.
- Warn before unload only when meaningful unsaved work exists; do not rely on `beforeunload` for recovery.
- Stop camera/microphone tracks when the recorder is not active.
- Abort export cleanly when hidden; do not promise background export.
- Persist session checkpoints independently of object URLs.
- Reconcile server upload state after remount instead of assuming a fresh upload is required.

## 6. Proposed Component Responsibilities

| Component/module | Responsibility | Reuse or change |
|---|---|---|
| `CreateRoute` | Stage validation, history, recovery entry, auth boundary | Extend current `Create.tsx` |
| `CreateSessionProvider` | Single source of truth for clips, edits, details, and checkpoints | New workflow state boundary |
| `SourceScreen` | Camera/gallery entry, clip tray, total duration, readiness | Extend current source stage |
| `RecorderDialog` | Permission, capture, pause/resume, review, append clip | Extend `VideoRecorder` |
| `GalleryPicker` | Multi-selection, MIME/size/duration validation, probing | Extend existing file selection |
| `ClipTray` | Thumbnail, order, delete, selected clip, duration total | New |
| `EditorScreen` | Timeline/tool navigation and project editing | Extend `VideoEditor` |
| `Timeline` | Sequential clip ranges, playhead, trim, selection | New |
| `OverlayLayer` | Text/sticker/caption transforms and timing | Extend text overlay model/renderer |
| `AudioMixer` | Original/music/voiceover gains, offsets, fades | Extend current audio model/graph |
| `CaptionTools` | Manual cues and approved automatic-caption workflow | New; technology decision required |
| `FinalPreview` | Actual output ratio, framing, timing, and mixed audio | Extend preview/renderer |
| `ExportController` | Preflight, sequential composition, encoding, cancellation | Extend `editor/export.ts` |
| `DetailsScreen` | Caption, hashtags/mentions, visibility, cover, approved settings | Extend `VideoDetailsForm`/`Upload` |
| `UploadController` | Existing API orchestration plus durable recovery metadata | Extend `useVideoUpload` |
| `ProcessingStatus` | Poll/backoff/reconcile/failure states | Extend `UploadProgress` |
| `ResultScreen` | Published/draft/error outcomes and next actions | Extend current success/error UI |
| `DraftLibraryRoute` | Reachable server-draft list/detail/resume | Wire existing components after semantics are approved |

## 7. State Strategy

### 7.1 Proposed Domain Model

The following is a conceptual model, not a current database schema or API payload.

```ts
interface CreateSession {
  version: number
  id: string
  stage: 'source' | 'editor' | 'preview' | 'details' | 'result'
  clips: SourceClip[]
  activeClipId: string | null
  timeline: TimelineState
  overlays: Overlay[]
  audio: AudioMixState
  captions: CaptionCue[]
  cover: CoverSelection
  details: PostDetails
  exportResult: ExportResult | null
  upload: UploadRecoverySnapshot | null
  updatedAt: number
}

interface SourceClip {
  id: string
  file: File
  previewUrl: string
  duration: number
  width: number
  height: number
  trimStart: number
  trimEnd: number
  order: number
}
```

Key rules:

- `File` and object URLs are runtime resources, not route state.
- Clip IDs are stable across reorder/delete.
- Total trimmed duration is derived and must remain within 60 seconds.
- Overlay/caption times refer to the final timeline, not an individual source clip.
- The exported result is immutable once upload begins; editing after export creates a new export version.
- Caption/visibility changes after upload must follow the existing draft-update contract.
- Upload recovery references the server post/media IDs and the exact exported file version.

### 7.2 Mounted State

Use a workflow-scoped store with explicit actions rather than scattering state across recorder, editor, and upload components. A reducer/state machine should reject invalid transitions such as publishing without a completed export or deleting the last clip while preview requires one.

The store should expose selectors for:

- Total duration and upload readiness.
- Active clip/tool.
- Whether export is required.
- Whether details can be saved/published.
- Current upload stage and retry point.
- Whether a session can be safely discarded.

### 7.3 Durable Recovery

Two durability layers serve different purposes:

1. **Local editing checkpoint:** clip metadata, edit project, caption, visibility, cover choice, and—only when quota permits—clip/audio blobs in IndexedDB.
2. **Server post draft:** created through the existing `/posts` flow after a final export is ready, then updated through existing media/draft/publish endpoints.

IndexedDB is not guaranteed to hold large videos on every device. The UI must report quota failure and preserve the current in-memory session. The architecture must not claim durable recovery when only metadata, but not source media, was saved.

Server drafts do not reconstruct local edits. A future server editor-project snapshot is a separate decision, not an assumption.

### 7.4 Upload Recovery Snapshot

Persist only non-secret recovery data:

- Session/export version and file fingerprint.
- Post public ID and media public ID.
- Completed stage flags.
- Cover state.
- Last known server processing status.
- Intent: draft or publish.
- Timestamp and retry count.

Do not persist presigned URLs as durable credentials. Obtain a fresh upload URL when required. Because current media initialization is not idempotent, automatic reinitialization needs an approved backend repair/idempotency decision before it is treated as safe.

## 8. Multi-Clip Composition Architecture

### 8.1 Recommended Boundary

Compose source clips **on the client** and upload **one final video** through the existing media endpoint.

Advantages:

- Preserves current post/media/storage behavior.
- Avoids a new multi-object publish contract.
- Keeps Feed playback focused on one final media file.
- Reuses existing validation, processing status, cover, and publish logic.
- Matches the current burn-in model for music/text/filters.

Tradeoffs:

- Composition remains real time and memory-intensive.
- Source clips are not independently reusable after publication.
- Interrupted export requires source media recovery.
- Low-end devices need quality-tier fallback and honest failure handling.

### 8.2 Composition Algorithm

1. Validate every clip's MIME, size, decodability, dimensions, and duration.
2. Normalize each clip's trim range and order.
3. Derive total timeline duration and reject values above 60 seconds.
4. Create a 9:16 composition canvas at a device-appropriate output size.
5. Decode/render one source clip at a time; do not keep all videos actively decoding.
6. Apply center-crop or user-approved framing to fill 9:16.
7. Apply per-clip filter/preset and global timed overlays/captions.
8. Mix original audio, selected music, and voiceover through the Web Audio graph.
9. Capture canvas video plus mixed audio through `MediaRecorder`.
10. Produce one MP4/H.264/AAC file when supported, otherwise a tested WebM fallback.
11. Extract the cover from the same composed timeline.
12. Decode/probe the output before upload where the browser allows.

Hard cuts are the recommended first transition scope. Crossfades, speed curves, picture-in-picture, and per-clip effects should be separate approved increments.

### 8.3 Portrait Output Policy

The current exporter preserves source aspect ratio while the current preview always displays 9:16. Phase 2 needs one explicit policy.

Recommended policy:

- Composition canvas is 9:16.
- Preferred output is 1080×1920 when device capability and bitrate budget allow.
- Constrained fallback is 720×1280, then a documented lower tier only if approved.
- Source framing uses visible crop guides.
- Published metadata reports the actual output dimensions.
- Preview uses the same composition renderer as export.
- Orientation lock is optional enhancement, never a correctness dependency.

## 9. Backend Integration Points

### 9.1 Existing Contracts to Preserve

| Contract | Use in proposed workflow |
|---|---|
| `POST /posts` | Create draft after export readiness or when the user explicitly saves. |
| `POST /posts/:postId/media` | Initialize upload of the one composed video. |
| Presigned object PUT | Transfer the final video directly to storage. |
| `GET /posts/:postId/media/status` | Reconcile/poll processing. |
| Cover initialize/confirm | Upload the composed cover. |
| `PATCH /posts/:postId/draft` | Persist caption/visibility and approved metadata. |
| `POST /posts/:postId/publish` | Publish after readiness checks. |
| `GET /users/me/drafts` | Populate a reachable draft library. |
| `GET /music/tracks` | Provide licensed music catalog. |

### 9.2 Missing Backend Capabilities

These are gaps, not current APIs:

1. Durable processing worker/job history with idempotent execution.
2. Processing retry/repair endpoint or defined reconciliation behavior.
3. Generated thumbnails and optional playback transcoding.
4. Actual stream/duration/dimension/aspect validation.
5. Idempotent media initialization or an upload-attempt model.
6. Resumable/chunked upload support if unstable-network requirements exceed full-object retry.
7. Orphan cleanup for drafts, media rows, and storage objects.
8. Editor-project/session persistence if cross-device resume is required.
9. Caption/transcript persistence if automatic captions must be editable after publication.
10. Explicit support for comment/share/download/remix settings if those controls are approved.

No migration or API change is authorized by this document.

## 10. Upload and Processing Lifecycle

### 10.1 Current Verified Stage Logic

The pure upload state machine defines this order:

```text
draft -> video -> processing -> cover -> metadata -> publish
```

Save-draft stops after metadata. Cover replacement invalidates cover and downstream state. Unit tests verify this ordering.

### 10.2 Proposed Lifecycle Rules

| Phase | Entry condition | Success condition | Recovery behavior |
|---|---|---|---|
| Draft | Export/file ready | Post public ID received | Retry draft creation; avoid duplicate drafts when outcome is unknown. |
| Video initialization | Draft exists | Media ID and fresh presigned PUT received | Reconcile existing media before creating another row. |
| Video PUT | Fresh URL and exact headers | Storage acknowledges complete object | Retry full object on confirmed failure; reconcile unknown outcome. |
| Processing | Object exists | Media reports completed | Poll with backoff; retry only through approved idempotent path. |
| Cover | Valid composed cover | Cover confirmed | Retry cover without re-uploading video. |
| Metadata | Video/cover ready | Draft update accepted | Retry metadata independently. |
| Publish | Draft publishable | Published response or reconciled published post | Treat conflict as possible prior success; verify before retrying. |
| Result | Terminal state | View video or upload another | Preserve link/ID; do not restart workflow implicitly. |

### 10.3 Network Policy

- Detect offline state and pause polling/retry rather than hammering endpoints.
- Use bounded exponential backoff with jitter.
- Assign an explicit XHR timeout or replace the incomplete timeout setup.
- Treat a lost response after PUT as an unknown outcome, not proof of failure.
- Do not reuse expired presigned URLs as a durable recovery strategy.
- Keep the current full-object PUT unless resumable upload is separately approved.
- Surface bytes/percentage/speed/ETA only when meaningful; processing may not have a measurable percentage.

## 11. Error and Recovery States

| Failure | User-visible state | Retry/recovery |
|---|---|---|
| Permission denied | Explain camera/microphone need; offer gallery/settings | Retry permission only after user action; preserve clips. |
| No camera/microphone | Device unavailable | Use gallery or external recording. |
| Camera busy/revoked | Capture interrupted | Stop tracks; return to ready/source; preserve committed clips. |
| Unsupported MIME/codec | Explain device limitation | Choose supported source/export mode; do not silently claim success. |
| Invalid/truncated clip | Clip rejected with reason | Replace/delete clip; keep others. |
| Total duration >60s | Timeline over limit | Trim/delete clips; disable export. |
| Export hidden/backgrounded | Export stopped; session retained | Require foreground retry. |
| Export stall/memory failure | Export failed without publishing | Lower quality tier or reduce edit complexity; retry. |
| Remote music CORS/network failure | Track unavailable | Retry, choose built-in/local audio, or continue without music. |
| Preview/export mismatch | Defect, not user error | Block release until renderer/preview parity is fixed. |
| Cover extraction/upload failure | Video may already be uploaded | Retry cover only. |
| Draft creation failure | No server draft yet | Retry draft; preserve local export. |
| Presign expiry | Upload cannot start/continue | Request fresh initialization/reconciliation. |
| PUT network failure | Upload paused/failed | Retry full object or resume only if supported. |
| Processing failure | Media not publishable | Show server reason; use approved repair/retry path. |
| Metadata update failure | Draft exists but details stale | Retry metadata. |
| Publish validation failure | Remains draft | Return to details/readiness; preserve post ID. |
| Publish conflict/unknown outcome | Possibly already published | Fetch/reconcile post before retrying. |
| Auth expiry | Reauthentication required | Use existing auth refresh/modal behavior; do not duplicate auth logic. |
| Local quota exhausted | Durable checkpoint unavailable | Keep memory session; explain reload risk. |

## 12. Mobile Limitations and Design Constraints

### 12.1 Camera and Microphone

- HTTPS/localhost is required.
- Permission is user-controlled and revocable.
- Requested 1080×1920 and facing mode are ideals.
- Camera switching should not be assumed during active recording.
- Another app, call, screen lock, or OS policy can interrupt capture.
- Voiceover needs separate permission/state and must not silently reuse a stale microphone stream.

### 12.2 Encoding and Playback

- MIME support must be detected at runtime.
- MP4/H.264/AAC is preferred; WebM fallback requires target-device validation.
- Canvas capture and Web Audio support must be preflighted.
- Real-time export duration approximately equals final video duration.
- Output must be decoded and played on target devices before release.
- The browser may evict a low-memory tab without a catchable JavaScript error.

### 12.3 Layout and Input

- Use dynamic viewport units and safe-area insets.
- Keep controls clear of bottom browser chrome and home indicators.
- Provide at least 44×44 CSS-pixel touch targets for primary mobile controls.
- Do not rely on hover, precision dragging, or long-press as the only interaction.
- Support keyboard and screen-reader labels for editor controls.
- Test 320px width, 390px width, tablet, desktop, landscape, and split-screen.

### 12.4 Lifecycle

- Background recording/export is not guaranteed.
- Hidden-tab export currently aborts intentionally.
- Route remount loses current memory-only state.
- Object URLs must be revoked and media tracks stopped.
- Recovery must be checkpointed before risky transitions, not only after success.

### 12.5 Network and Storage

- Mobile networks are unstable and metered.
- Full-object retry can waste bandwidth.
- Presigned URLs expire.
- Local large-file persistence is quota-limited.
- Remote music and cover assets need timeout/CORS/error behavior.
- Processing status needs backoff and offline reconciliation.

## 13. Privacy, Licensing, and Publishing Semantics

- Current visibility values are `public`, `followers_only`, and `private`; do not copy stale `everyone`/`followers`/`onlyme` documentation.
- Wikimedia tracks require CC0/public-domain licensing and trusted hosts.
- Selected music is currently burned into the export; no post/music relation exists.
- Local audio may contain copyrighted material; the product must not imply clearance merely because a file was selectable.
- Automatic captions may require speech data processing; on-device versus server processing is a privacy and compatibility decision.
- Hashtags/mentions are server-derived from the caption at publish.
- Comment/share/download/remix controls must not be shown as active post settings unless a supported contract exists.
- Existing content-visibility policy remains authoritative; Create changes must not bypass it.

## 14. Testing Strategy

### 14.1 Unit and Model Tests

- Clip add/remove/reorder invariants.
- Per-clip trim and total duration.
- Timeline/overlay/caption time mapping.
- Audio gain/offset/fade clamping.
- 9:16 output dimensions and bitrate budgets.
- Export-required decisions.
- Session transition and checkpoint versioning.
- Upload recovery and retry decisions.

### 14.2 Component and Browser Tests

- Permission/error states with mocked media devices.
- Recorder append/review/retake/discard.
- Gallery multi-select and invalid-file handling.
- Timeline touch/pointer/keyboard interactions.
- Details validation and back navigation.
- Focus trap, Escape, scroll lock, and focus restoration.
- Safe-area and touch-target layout at target widths.

### 14.3 Export Integration Tests

Generate real files and inspect them:

- Container and stream codecs.
- Duration and dimensions.
- Frame count/visual changes across clips.
- Filter/preset/text/sticker/caption appearance.
- Original audio, music, and voiceover audibility.
- Audio/video synchronization.
- Cover match to selected timeline time.
- Cancellation and resource cleanup.
- Constrained-device quality tier.

### 14.4 E2E and Infrastructure Tests

- Complete source-to-publish journey with mocked APIs.
- Reload/remount recovery at each stage.
- Expired presign and unknown PUT outcome.
- Processing failure/retry/duplicate polling.
- Cover replacement without video re-upload.
- Duplicate publish and conflict reconciliation.
- Real PostgreSQL/Redis/S3/MinIO integration.
- Server-draft list/detail/resume wiring.

### 14.5 Physical-Device Matrix

Minimum target matrix before approval:

- iOS Safari on a supported older device and a current device.
- Android Chrome on low-memory, mid-range, and high-end devices.
- Front/back camera, permission denial/revocation, interruption, screen lock.
- Background/foreground during recording, export, upload, and polling.
- Poor network, offline transition, reconnect, and metered retry.
- Notch/home-indicator safe areas, landscape, split-screen.
- Local and remote music, voiceover, and final mixed-audio playback.

## 15. Proposed Acceptance Criteria

1. A user can record or select at least two clips, reorder/delete them, and see accurate total duration.
2. The editor can trim each clip and render one sequential 9:16 composition.
3. Text, stickers, captions, filters/presets, music, and voiceover appear in the final export according to approved scope.
4. Final preview uses the same ratio, framing, timing, and audio mix as export.
5. Export produces a decodable file within 60 seconds and 100 MB or fails honestly.
6. The existing draft/media/cover/status/metadata/publish APIs remain the default publication path.
7. Reload/remount behavior is tested; the UI states exactly what can and cannot be recovered.
8. Upload errors identify the failed stage and retry only the necessary work where the contract allows.
9. Processing success is not reported until server state is completed; generated thumbnails are claimed only after implemented.
10. Double submit/publish cannot create an accidental duplicate under tested conditions.
11. iOS Safari and Android Chrome physical-device tests pass.
12. Existing Feed, LIVE, Wallet, Messaging, Authentication, and legacy upload flows retain regression coverage.

## 16. Future Architectural Decisions

These decisions require approval before implementation; they are not settled facts.

| ID | Decision | Recommended direction | Gate |
|---|---|---|---|
| D01 | Client session persistence | IndexedDB checkpoint with explicit quota/error semantics; server editor snapshot only if cross-device resume is required | Recovery requirements and privacy review |
| D02 | Stage navigation | Keep `/create`; add validated `stage` query state and history entries | Navigation/E2E design review |
| D03 | Multi-clip publishing | Client-side sequential composition to one final uploaded video | Export/device feasibility spike |
| D04 | Aspect policy | Fixed 9:16 composition with visible crop guides and actual output metadata | Product/design approval |
| D05 | Transition scope | Hard cuts first; crossfades/speed effects later | Scope approval |
| D06 | Automatic captions | Evaluate on-device speech recognition first; server transcription only with privacy/security approval | Compatibility, privacy, cost decision |
| D07 | Voiceover | Separate recorder/timeline lane mixed with original/music | Permission/audio design approval |
| D08 | Backend processing | Durable idempotent worker, generated thumbnail, optional transcode | Infrastructure/schema/API review |
| D09 | Upload resilience | Idempotent initialization and reconciliation before resumable/chunked upload | Backend contract review |
| D10 | Publishing settings | Expose only settings supported by current contract or approve new fields explicitly | Product/backend contract review |
| D11 | Orientation lock | Optional progressive enhancement with rejection handling | Device testing |
| D12 | Server-draft access | Route existing Draft Library/Details only after resume semantics are clear | Navigation/product review |

## 17. Implementation Boundaries

This architecture does not authorize source changes. If Phase 2 is approved, implementation should proceed in the order defined by `PHASE_1_IMPLEMENTATION_ROADMAP.md`, with review gates between workflow foundation, clip composition, creative tools, export/recovery, and device verification.
