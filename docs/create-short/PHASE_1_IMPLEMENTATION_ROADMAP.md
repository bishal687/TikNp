# TikNP Create Short — Phase 1 Implementation Roadmap

**Date:** 2026-11-29  
**Purpose:** Conditional implementation order, review gates, risks, reuse plan, and verification criteria for a future approved Phase 2.  
**Companion reports:**
- `PHASE_1_EXISTING_SYSTEM_AUDIT.md`
- `PHASE_1_MOBILE_WORKFLOW_ARCHITECTURE.md`

This roadmap is not authorization to implement. No source code, API, schema, migration, dependency, or unrelated application system may change until the user reviews the Phase 1 reports and approves the relevant scope.

## 1. Baseline Outcome

TikNP has a real single-video creation/export/upload/publish path, but not a complete mobile Shorts workflow.

### 1.1 Existing Capabilities to Preserve

- Authenticated Create entry and focused mobile chrome.
- Camera permission/error handling, recording, pause/resume, review, retake, and cleanup.
- Single gallery selection and metadata probing.
- Single-source trim, filters, presets, timed text, music selection, volume controls, and cover selection.
- Canvas rendering and real-time MediaRecorder export with Web Audio mixing.
- MP4/H.264/AAC preference with WebM fallback.
- Direct presigned object upload with progress.
- Draft creation, media status polling, custom cover upload, draft metadata update, and publish.
- Caption and visibility persistence.
- Server-side hashtag/mention creation at publish.
- Music catalog with CC0/public-domain constraints.
- Server-draft API and UI logic, although the UI is not routed.

### 1.2 Missing or Incomplete Capabilities

- Multiple source clips.
- Clip ordering/deletion and sequential timeline.
- Stickers.
- Voiceover.
- Automatic captions.
- Independent music end trim/fades and synchronized final-mix preview.
- Guaranteed 9:16 output matching preview.
- Durable Create Short session recovery.
- Reachable server-draft resume.
- Durable upload/processing recovery.
- Generated thumbnails and playback transcoding.
- Processing retry/idempotency and orphan cleanup.
- Complete physical-device verification.
- Explicit hashtag/mention editing and supported publishing-permission settings.

The authoritative 20-stage classification is in §3 of the audit report. This roadmap intentionally does not create a second stage-status taxonomy.

## 2. Recommended Implementation Principles

1. **Extend, do not replace.** Build on `VideoRecorder`, `VideoEditor`, `EditorProject`, renderer, exporter, `useVideoUpload`, and post/media APIs.
2. **One final upload.** Compose source clips in the browser and upload one final video through the existing media contract.
3. **Fix framing truthfully.** Preview, export, and metadata must agree on 9:16 output.
4. **Checkpoint before risk.** Persist recoverable state before recording, export, upload, and publish transitions.
5. **Fail honestly.** Unsupported codecs, low-memory failures, expired URLs, and incomplete processing must not appear successful.
6. **Separate editing durability from server drafts.** A server post draft does not reconstruct local edits.
7. **Preserve unrelated systems.** Feed, LIVE, Wallet, Messaging, and Authentication remain unchanged except for strictly necessary shared-contract review.
8. **Prove on devices.** Unit tests and desktop browser runs are necessary but insufficient.

## 3. Implementation Order

The sequence is dependency-driven. Work may be parallelized only where the stated gates are independent.

### Phase 0 — Approval and Architecture Decisions

**Objective:** Resolve decisions that materially change data models, APIs, privacy, or infrastructure.

Required decisions:

- Session persistence boundary and quota behavior.
- `/create` stage navigation/history design.
- Client-side multi-clip composition feasibility.
- Fixed 9:16 output policy and quality tiers.
- Automatic-caption technology and privacy boundary.
- Voiceover permission/audio design.
- Backend processing durability and thumbnail/transcode scope.
- Upload initialization idempotency/reconciliation.
- Publishing settings supported by the contract.
- Server-draft access/resume semantics.

**Exit gate:** User approves Phase 2 scope and the relevant D01–D12 decisions from the architecture report.

### Phase 2A — Workflow Foundation and Recovery Model

**Objective:** Create a reliable workflow shell before adding creative features.

Work:

- Introduce a workflow-scoped Create session store.
- Add validated major-stage navigation while retaining `/create`.
- Implement browser/hardware back behavior and discard confirmation.
- Add local checkpoint/restore with explicit IndexedDB quota/error handling.
- Separate runtime `File`/object URLs from serializable session metadata.
- Add workflow error boundaries and lifecycle cleanup.
- Resolve the confirmed `--ds-media_bg` versus `--ds-media-bg` token mismatch with a Create-scoped fix or an explicitly reviewed shared-token correction.
- Bring primary mobile controls to approved touch-target sizes.

Reuse:

- `Shell`, `CreateSheet`, `ProtectedRoute`, `route-chrome`.
- Shared `Dialog`, `Button`, `Tabs`, `Alert`, and form primitives.
- Existing source probing and object-URL cleanup patterns.

**Exit criteria:**

- Major-stage back/forward/reload behavior is deterministic in browser tests.
- Session state survives the approved recovery scenarios.
- Failure to persist large media is visible and does not falsely claim durable recovery.
- Camera/microphone/object URLs are cleaned up on exit.

### Phase 2B — Multi-Clip Acquisition and Clip Tray

**Objective:** Support multiple real source clips without changing the upload contract.

Work:

- Extend recorder output from “use one file” to “append clip.”
- Preserve previous clips on retake/discard/interruption.
- Add gallery multi-selection.
- Validate MIME, size, duration, dimensions, and decodability at selection.
- Add stable clip IDs, order, delete, selected clip, thumbnails, and total duration.
- Enforce the 60-second total after trimming.
- Add explicit permission/device/interruption recovery.

Reuse:

- `VideoRecorder`, `useVideoRecorder`, `recording-utils`.
- Existing source metadata probe with its timeout/WebM-duration handling.
- `VideoDropzone` where its interaction fits.

**Exit criteria:**

- Two or more clips can be captured/selected, reordered, and deleted.
- Invalid clips do not corrupt the existing session.
- Total duration is accurate and export is blocked above the limit.
- Physical-device permission and interruption tests pass for the acquisition subset.

### Phase 2C — Timeline and 9:16 Composition

**Objective:** Turn one-source editing into sequential multi-clip composition.

Work:

- Add a timeline model with per-clip trim ranges and a shared playhead.
- Extend renderer to compose clips sequentially with hard cuts as the first transition scope.
- Render into a fixed 9:16 canvas with crop guides.
- Add device-appropriate output dimensions and bitrate tiers.
- Map overlays/captions/audio to final timeline time.
- Make final preview use the same composition renderer as export.
- Extract cover from the composed timeline.
- Report actual output dimensions in metadata.

Reuse:

- `EditorProject`, `model.ts` clamps/dimensions/bitrate helpers.
- `render.ts` filter/preset/text drawing.
- `export.ts` canvas/Web Audio/MediaRecorder structure.

**Exit criteria:**

- Exported multi-clip file has expected clip order, trims, total duration, and 9:16 dimensions.
- Preview and export framing match.
- `ffprobe` or equivalent confirms streams and duration.
- No more than one source video is actively decoded at a time.

### Phase 2D — Creative Tools Completion

**Objective:** Complete the approved editor feature set without disconnecting preview from export.

Recommended order:

1. Sticker model, picker, transforms, timing, and renderer.
2. Voiceover recorder, timeline lane, gain, and export mixing.
3. Caption cue model, editing, timing, and renderer.
4. Automatic-caption generation only after D06 approval.
5. Music end trim/fades and synchronized mix preview.
6. Additional transitions/effects only as separately approved scope.

Reuse:

- Existing text overlay interaction and renderer.
- Existing music selection/catalog/local-file validation.
- Existing Web Audio gain/compressor graph.
- Procedural built-in music as an offline-safe option.

**Exit criteria:**

- Every approved creative element appears in final preview and exported media.
- Voiceover permission denial does not break camera/source clips.
- Caption technology failures provide a manual fallback and do not fabricate transcript text.
- Local/remote music failure is recoverable without re-exporting unrelated edits unnecessarily.

### Phase 2E — Export hardening and Device Performance

**Objective:** Make browser export reliable enough for mobile release.

Work:

- Add explicit quality preflight and low-memory/constrained-device tiers.
- Improve source-stall detection and progress accuracy.
- Keep foreground-only behavior and clear cancellation cleanup.
- Add output decode/playback validation where supported.
- Test MP4 and WebM fallback on target devices.
- Prevent hidden-tab/backgrounded export from being reported as success.
- Add retry guidance that distinguishes technical failure from unsupported capability.

**Exit criteria:**

- Real exports decode and play with audible synchronized audio on target devices.
- Cancellation, hidden tab, stall, and memory-failure paths clean up resources.
- Output stays within 60 seconds and 100 MB or fails before upload.
- No release depends on orientation lock or background execution.

### Phase 2F — Upload, Processing, and Recovery

**Objective:** Make the existing pipeline resumable and observable without silently replacing it.

Frontend work:

- Persist upload recovery metadata and exported-file fingerprint.
- Assign an explicit XHR timeout.
- Add offline detection, bounded backoff, and jitter.
- Reconcile unknown outcomes before retrying.
- Retry only the failed stage where the contract permits.
- Preserve caption/visibility/cover when returning from errors.
- Wire a reachable server-draft route only after resume semantics are defined.

Backend work, subject to separate approval:

- Idempotent media initialization or an upload-attempt model.
- Durable processing job/worker with duplicate-trigger protection.
- Processing retry/repair and reconciliation behavior.
- Generated thumbnail and optional transcode capability.
- Actual media duration/dimension/aspect/codec validation.
- Orphan cleanup for rows and storage objects.
- Cover overwrite/integrity and signed-header hardening.

**Exit criteria:**

- Reload/remount tests demonstrate the approved recovery boundary.
- Expired presign and lost-response scenarios do not create uncontrolled duplicates.
- Duplicate status polls do not start duplicate processing.
- Processing completion is based on durable server state.
- Real PostgreSQL/Redis/S3/MinIO integration passes.

### Phase 2G — Details, Metadata, and Publish Reliability

**Objective:** Align what the UI promises with what the backend persists.

Work:

- Disable mobile Publish for over-limit captions using the same rule as desktop.
- Add explicit hashtag/mention editing only if approved.
- Keep current visibility values `public`, `followers_only`, `private`.
- Expose comment/share/download/remix controls only when a supported contract exists.
- Reconcile publish conflict/unknown outcome before retrying.
- Preserve conditional draft-to-published protection.
- Make draft/success/error next actions unambiguous.

**Exit criteria:**

- Caption validation is consistent across mobile and desktop.
- Published metadata matches user selections and server response.
- Double submit/double publish tests pass.
- No UI setting is displayed as active unless it is actually persisted.

### Phase 2H — Verification and Release Readiness

**Objective:** Prove the complete workflow and protect existing systems.

Work:

- Run full frontend/backend unit and contract suites.
- Add Create Short E2E coverage.
- Run real infrastructure integration tests.
- Execute the physical-device matrix.
- Perform accessibility, safe-area, touch-target, and responsive checks.
- Regression-test Feed, LIVE, Wallet, Messaging, Authentication, and legacy Upload.
- Update stale documentation only after behavior is verified.

**Exit criteria:** All acceptance gates in §8 pass, or the release is explicitly limited and the remaining limitations are documented.

## 4. Dependency Map

```text
Phase 0 decisions
        |
        v
Phase 2A workflow/session foundation
        |
        v
Phase 2B multi-clip acquisition
        |
        v
Phase 2C timeline/9:16 composition
        |
        +----------------------+
        |                      |
        v                      v
Phase 2D creative tools   Phase 2E export hardening
        |                      |
        +----------+-----------+
                   v
Phase 2F upload/processing/recovery
                   |
                   v
Phase 2G details/publish reliability
                   |
                   v
Phase 2H verification/release
```

Backend infrastructure design for Phase 2F can begin in parallel after Phase 0, but client recovery must not claim backend guarantees before those contracts exist and are tested.

## 5. Reuse Inventory

| Existing asset | Roadmap use | Constraint |
|---|---|---|
| `apps/user/src/pages/Create.tsx` | Workflow shell/stage orchestration | Replace local-only stage ownership carefully; preserve gallery probe behavior. |
| `apps/user/src/features/create/VideoRecorder.tsx` | Multi-clip capture UI | Extend append semantics; keep review/retake/cleanup. |
| `apps/user/src/features/create/useVideoRecorder.ts` | Camera/audio lifecycle | Add interruption/device recovery; do not assume background capture. |
| `apps/user/src/features/create/recording-utils.ts` | Runtime codec negotiation | Retain `isTypeSupported` checks and MIME mapping. |
| `apps/user/src/features/create/VideoEditor.tsx` | Editor shell/tool UI | Extend rather than build a disconnected editor. |
| `apps/user/src/features/create/editor/types.ts` | Project/overlay/music types | Add clips/timeline/caption/voiceover/sticker concepts deliberately. |
| `apps/user/src/features/create/editor/model.ts` | Limits/clamps/dimensions/bitrate | Add 9:16/timeline rules while retaining upload limits. |
| `apps/user/src/features/create/editor/render.ts` | Canvas drawing | Extend to sequential clips and new overlays. |
| `apps/user/src/features/create/editor/export.ts` | Real export pipeline | Preserve cleanup/preflight; add composition/quality tiers. |
| `apps/user/src/features/create/music-api.ts` | Licensed catalog | Preserve CC0/public-domain contract. |
| `apps/user/src/features/create/editor/builtin-music.ts` | Offline music | Keep as fallback. |
| `apps/user/src/hooks/useVideoUpload.ts` | Upload orchestration | Add durable recovery/backoff/timeout without replacing API contract. |
| `apps/user/src/hooks/video-upload-flow.ts` | Stage state machine | Retain tested order and cover invalidation. |
| `apps/user/src/components/upload/VideoDetailsForm.tsx` | Caption/visibility | Fix mobile validation; add only supported settings. |
| `apps/user/src/components/upload/UploadProgress.tsx` | Progress/result states | Extend recovery semantics. |
| `apps/user/src/components/upload/VideoPreview.tsx` | Final preview | Correct 9:16/audio truthfulness and mobile use. |
| `apps/user/src/features/create/drafts-api.ts` | Server-draft contract | Preserve readiness checks. |
| `DraftLibrary.tsx`, `DraftDetails.tsx` | Draft browser UI | Route only after resume behavior is defined. |
| `backend/src/posts/*` | Draft/media/publish | Preserve endpoints; harden through separately approved changes. |
| `backend/src/storage/storage.service.ts` | Presigned storage | Preserve direct PUT; improve headers/integrity/cleanup if approved. |
| `backend/src/media-processing/media-processing.service.ts` | Validation/probe/status | Add durable processing/thumbnail/transcode only after infrastructure approval. |

## 6. Critical Risks and Mitigations

| Risk | Severity | Mitigation | Gate |
|---|---|---|---|
| Browser export fails on low-memory devices | Critical | Sequential decode, quality tiers, physical-device spike, honest failure | Before Phase 2C/2E completion |
| Multi-clip implementation changes upload contract unnecessarily | High | Compose one final file client-side | Architecture review |
| Session recovery falsely promised when blobs are not persisted | High | Explicit metadata/blob/quota states and user messaging | Phase 2A |
| Duplicate drafts/media from retry | High | Idempotency/reconciliation contract and unknown-outcome tests | Phase 2F |
| Duplicate processing from status polling | High | Durable idempotent worker/lock | Phase 2F backend approval |
| Preview/export ratio or audio mismatch | High | Shared composition renderer and real-file inspection | Phase 2C/2D |
| Backgrounding interrupts recording/export | High | Foreground policy, checkpoints, cleanup, device tests | Phase 2B/2E |
| Automatic captions unsupported or privacy-sensitive | High | D06 decision, capability detection, manual fallback | Before Phase 2D captions |
| Presigned expiry/content-type mismatch | High | Fresh URL/reconciliation, exact headers, integration tests | Phase 2F |
| Generated thumbnail/transcode assumed but absent | High | Keep claims accurate; implement only after approved infrastructure work | Phase 2F |
| Draft UI wired without editor reconstruction | Medium | Clearly separate server-draft resume from editor-session resume | Phase 2F |
| Publishing settings misrepresented | Medium | Expose only supported fields or approve contract extension | Phase 2G |
| Mobile touch targets/safe areas regress | Medium | Shared primitives, 44px targets, physical layout tests | Phase 2A/2H |
| Stale docs drive incorrect acceptance | Medium | Current source plus approved requirements; update docs after verification | Phase 2H |
| Shared changes regress unrelated systems | High | Scoped diffs and full regression suites | Every phase |

## 7. Forecast File Impact

This is a planning inventory, not a list of authorized edits.

### 7.1 Likely Frontend Extensions

- `apps/user/src/pages/Create.tsx`
- `apps/user/src/features/create/VideoRecorder.tsx`
- `apps/user/src/features/create/useVideoRecorder.ts`
- `apps/user/src/features/create/VideoEditor.tsx`
- `apps/user/src/features/create/editor/types.ts`
- `apps/user/src/features/create/editor/model.ts`
- `apps/user/src/features/create/editor/render.ts`
- `apps/user/src/features/create/editor/export.ts`
- `apps/user/src/hooks/useVideoUpload.ts`
- `apps/user/src/hooks/video-upload-flow.ts`
- `apps/user/src/pages/Upload.tsx`
- `apps/user/src/components/upload/VideoDetailsForm.tsx`
- `apps/user/src/components/upload/UploadProgress.tsx`
- `apps/user/src/components/upload/VideoPreview.tsx`
- `apps/user/src/design-system/tokens.css`
- `apps/user/src/app/App.tsx` only if a draft route is approved.
- `apps/user/src/lib/route-chrome.ts` only if new focused routes are approved.

### 7.2 Likely New Frontend Modules If Approved

- Workflow session store/provider.
- Local checkpoint/IndexedDB adapter.
- Clip tray/timeline components.
- Sticker and caption-cue tools.
- Voiceover recorder/timeline lane.
- Export quality/preflight controller.
- Upload recovery/reconciliation helpers.
- Create Short E2E tests.

New files should be introduced only when their responsibility cannot be expressed cleanly in the existing feature modules.

### 7.3 Backend Decisions Before Edits

- Processing worker/job persistence and retry.
- Thumbnail/transcode implementation.
- Media initialization idempotency.
- Upload attempt/reconciliation.
- Orphan cleanup.
- Actual media validation.
- Optional editor-project/caption persistence.
- Publishing settings contract.

Any backend change requires separate schema/API/infrastructure review. Phase 1 authorizes none of them.

## 8. Verification Plan and Release Gates

### 8.1 Test Layers

| Layer | Required coverage |
|---|---|
| Unit/model | Clips, trims, timeline, overlays, captions, audio, state transitions, recovery decisions |
| Contract | Visibility, limits, media status, cover, publish idempotency, errors |
| Component/browser | Permissions, picker, recorder, editor, preview, back, validation, accessibility |
| Export integration | Real output decode, codecs, dimensions, duration, frames, audio, cover |
| E2E | Source-to-result, reload/remount, failure/retry, draft/publish |
| Infrastructure | PostgreSQL, Redis, S3/MinIO, expiry, MIME mismatch, duplicate polls/publish |
| Physical device | iOS Safari and Android Chrome across hardware/network/lifecycle conditions |
| Regression | Feed, LIVE, Wallet, Messaging, Authentication, existing Upload/Edit |

### 8.2 Current Test Baseline

- Frontend: 349 tests passed across 73 suites.
- Backend post-flow verification: 18/18 passed.
- Focused backend media/music: 51/51 passed.
- Relevant backend Vitest suites: 89/89 passed.
- Backend TypeScript no-emit check: passed.
- Full backend discovery still includes a stale `src/app.controller.spec.ts` failure.
- Legacy backend verification remains 41/48 due to unrelated obsolete wiring/limiter expectations.

These results are a baseline, not proof of the future workflow. No unrelated failing test should be “fixed” merely to make the Create Short release appear green.

### 8.3 Release Gates

- All approved core capabilities have implementation and runtime evidence.
- Multi-clip 9:16 export decodes and plays on target devices.
- Audio is audible and synchronized.
- Reload/remount recovery matches the documented durability boundary.
- Real upload, processing, cover, and publish pass against configured infrastructure.
- Duplicate submit/publish/polling tests pass.
- Mobile caption validation is consistent.
- Safe areas, touch targets, and accessibility pass physical-device review.
- Existing systems retain regression coverage.
- Remaining limitations are explicit and approved.

## 9. Evidence Basis

The detailed evidence index is in §12 of `PHASE_1_EXISTING_SYSTEM_AUDIT.md`. Key evidence for this roadmap:

| Evidence | Source | Roadmap implication |
|---|---|---|
| One `EditorSource` file and no clip tools | `apps/user/src/features/create/editor/types.ts:11-60`; `VideoEditor.tsx:66-73` | Multi-clip acquisition/timeline/composition required. |
| Real renderer/exporter | `editor/render.ts:621-662`; `editor/export.ts:420-889` | Extend existing export rather than replace. |
| Current aspect-ratio preservation | `editor/model.ts` output-dimension helpers | Add explicit 9:16 composition policy. |
| Current local-only stages | `apps/user/src/pages/Create.tsx:13-22`, `:94-134` | Add session store/navigation/recovery. |
| In-memory upload recovery | `apps/user/src/hooks/useVideoUpload.ts` stage loop/retry | Add durable recovery and reconciliation. |
| Tested upload order | `apps/user/src/hooks/video-upload-flow.ts`; `apps/user/test/video-upload-flow.test.ts` | Preserve stage order and cover invalidation. |
| Inline processing and optional probe | `backend/src/media-processing/media-processing.service.ts:149-224` | Durable worker/retry/thumbnail work needs approval. |
| Draft/media persistence | `backend/src/posts/entities/post.entity.ts:15-59`; `post-media.entity.ts:13-65` | Reuse current server draft/media model. |
| Direct presigned PUT | `backend/src/storage/storage.service.ts:127-142` | Preserve storage path; harden retry/headers separately. |
| Unrouted draft UI | `DraftLibrary.tsx`, `DraftDetails.tsx`; no `App.tsx` imports | Wire only after resume semantics are clear. |
| Mobile controls/safe areas | `apps/user/src/styles/mobile.css`; `VideoEditor.tsx:615-829` | Touch/accessibility/device verification required. |

## 10. Review Checkpoints

1. **After Phase 0:** User approves scope, persistence, caption privacy, backend infrastructure, and upload-recovery decisions.
2. **After Phase 2A/2B:** Review navigation/recovery and real multi-clip acquisition on devices.
3. **After Phase 2C:** Review real multi-clip 9:16 export, preview parity, and performance.
4. **After Phase 2D/2E:** Review creative-tool output, audio synchronization, cancellation, and low-memory behavior.
5. **After Phase 2F:** Review real infrastructure upload/processing/recovery and any approved backend changes.
6. **After Phase 2G:** Review metadata/publish consistency and duplicate protection.
7. **After Phase 2H:** Review complete evidence, regression results, and residual limitations before release.

## 11. Stop Condition

Phase 1 is complete when the three reports have been reviewed and validated. The final verdict is recorded in §15 of `PHASE_1_EXISTING_SYSTEM_AUDIT.md`.

**Stop after the audit. Do not implement Phase 2 or modify application code, APIs, schemas, migrations, dependencies, or unrelated systems until the user reviews and approves the reports and the applicable implementation phase.**
