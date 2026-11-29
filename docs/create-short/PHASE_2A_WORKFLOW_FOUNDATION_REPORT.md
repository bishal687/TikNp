# TikNP Create Short — Phase 2A Workflow Foundation Report

**Date:** 2026-11-29  
**Scope:** Mobile Workflow Foundation & Session Management  
**Status:** COMPLETE WITH DOCUMENTED LIMITATIONS

## 1. Architecture implemented

Phase 2A establishes a workflow-scoped Create foundation without changing the backend, database schema, existing storage contract, or protected product systems.

### Workflow state and stage model

- Added a typed five-stage model: `source`, `editor`, `preview`, `details`, and `result`.
- Added a reducer-backed React provider with typed actions and selectors for source media, editor project, export, publishing details, upload recovery, terminal result, errors, and persistence state.
- Kept runtime resources separate from serializable session metadata:
  - Runtime: `File`, media streams, recorders, media elements, audio contexts, and object URLs.
  - Serializable: source/export metadata, editor project, caption, visibility, upload recovery metadata, timestamps, and confirmed result.
- Local music files remain runtime assets and are persisted only as separate IndexedDB blobs. `MusicSelection.localFile` is never serialized into editor metadata.
- Stage entry is capability-gated. A stage cannot be entered merely because its URL was requested.

### Route integration

- `/create` remains the canonical route.
- Major stages use query parameters:
  - `/create?stage=source`
  - `/create?stage=editor`
  - `/create?stage=preview`
  - `/create?stage=details`
  - `/create?stage=result`
- The existing editor and exporter are preserved. The editor now hands its exported file to a dedicated preview stage.
- The existing upload page and upload pipeline are embedded in the `details` stage. Only a confirmed `published` terminal result enters `result`; draft-saved and upload-error states remain in `details`.

### Navigation and exit handling

- Major-stage transitions use browser history.
- Invalid or ahead-of-capability stage URLs are replaced with the furthest valid stage after hydration.
- Editor tool tabs remain local state and do not add history entries.
- Dirty source-stage exits use a capture-phase `popstate` guard installed before React Router's listener, plus native `beforeunload` handling.
- Discard is explicit, queued behind pending persistence writes, and followed by a fresh in-memory session.

### Persistence and lifecycle

- Added a small versioned IndexedDB adapter with separate session and asset stores.
- Added metadata-first checkpointing, serialized writes, stale-write protection, quota handling, abandoned-session cleanup, and honest missing-media recovery.
- Added shared object-URL and media-element cleanup helpers.
- Verified the existing recorder and exporter cleanup behavior without rewriting either implementation.

## 2. Files created and modified

### Created

| File | Purpose |
| --- | --- |
| `apps/user/src/features/create/workflow/model.ts` | Typed stages, capabilities, session data, reducer, serialization, and checkpoint restoration. |
| `apps/user/src/features/create/workflow/storage.ts` | Versioned IndexedDB repository and checkpoint storage adapter. |
| `apps/user/src/features/create/workflow/CreateSessionProvider.tsx` | Workflow store, hydration, debounced persistence, serialized writes, and discard. |
| `apps/user/src/features/create/workflow/lifecycle.ts` | Track stopping, object-URL revocation, media-element release, and URL hook. |
| `apps/user/src/features/create/workflow/navigation.ts` | Dirty source-stage exit guard and browser-history interception. |
| `apps/user/src/features/create/workflow/CreateShell.tsx` | Five-stage mobile-first shell, progress, status, warnings, and errors. |
| `apps/user/src/features/create/workflow/CreateDialogs.tsx` | Accessible discard confirmation dialog. |
| `apps/user/src/features/create/workflow/CreatePreviewStage.tsx` | Exported-file preview and transition to details. |
| `apps/user/src/features/create/workflow/CreateResultStage.tsx` | Confirmed published-result screen. |
| `apps/user/src/styles/create-workflow.css` | Scoped Create theme, safe areas, full-screen surfaces, and mobile styling. |
| `apps/user/test/create-workflow-model.test.ts` | Stage, serialization, reducer, and restoration tests. |
| `apps/user/test/create-workflow-storage.test.ts` | IndexedDB ordering, quota, missing-media, and cleanup tests. |
| `apps/user/test/create-workflow-lifecycle.test.ts` | Resource cleanup and exit-guard tests. |
| `apps/user/e2e/create-workflow.spec.ts` | Browser workflow, persistence, history, discard, recovery, and responsive tests. |
| `docs/create-short/PHASE_2A_WORKFLOW_FOUNDATION_REPORT.md` | This report. |

### Modified

| File | Change |
| --- | --- |
| `apps/user/src/pages/Create.tsx` | Replaced the local three-step flow with the five-stage workflow, source probing, stage synchronization, preview/details/result integration, and recovery notices. |
| `apps/user/src/features/create/VideoEditor.tsx` | Added project checkpoint callbacks, scoped Create styling, status messaging, and touch-target adjustments while preserving export behavior. |
| `apps/user/src/hooks/useVideoUpload.ts` | Accepts restored caption and visibility as initial upload state. |
| `apps/user/src/pages/Upload.tsx` | Added optional Create workflow callbacks and terminal-result handoff; preserved the existing upload pipeline. |
| `apps/user/src/components/upload/VideoDropzone.tsx` | Accepted the added `selecting` upload step. |
| `apps/user/src/components/upload/UploadProgress.tsx` | Accepted the added `selecting` upload step. |
| `apps/user/src/components/upload/VideoDetailsForm.tsx` | Accepted the added `selecting` upload step. |
| `apps/user/src/app/App.tsx` | Wrapped `/create` with `CreateSessionProvider`. |
| `apps/user/src/index.css` | Imported the scoped Create workflow stylesheet. |

### Scope verification

- No changes were made to Authentication, Feed/recommendation, Feed event tracking, LIVE/MediaMTX, Multi-Guest LIVE, Wallet/gifts/earnings, Messaging, backend post/media APIs, database schema/migrations, or the existing storage contract.
- `VideoRecorder.tsx`, `useVideoRecorder.ts`, and `editor/export.ts` were inspected for lifecycle behavior but not rewritten.
- No dependency, backend API, migration, mock publishing path, or demo functionality was added.
- The repository's Git top-level is the user's home directory, so these project paths appear untracked in that worktree and a project-only baseline diff was unavailable. Work was limited to the explicit files above and targeted edits; unrelated user work was not removed or overwritten.

## 3. Stage navigation behavior

| Stage | Entry requirement | Behavior |
| --- | --- | --- |
| `source` | Always valid | Initial stage. Supports recording or selecting one video. Selected media is probed before editor entry. |
| `editor` | Runtime source file plus valid source metadata | Opens the preserved single-clip editor. Invalid or missing media returns to `source`. |
| `preview` | Valid source, editor project, and runtime export file | Shows the actual exported file and metadata before publishing details. |
| `details` | Valid source, editor project, and runtime export file | Embeds the existing Upload experience with restored caption/visibility. |
| `result` | Confirmed terminal result with `kind: 'published'` and a non-empty post ID | Shows published success and View/Create another/Done actions. |

Additional behavior:

- Unknown stage values and missing `stage` parameters resolve after hydration.
- Invalid or ahead-of-capability requests redirect to the furthest valid stage:
  1. `result` when a confirmed result exists.
  2. `details` when source, project, and export are valid.
  3. `editor` when source is valid.
  4. `source` otherwise.
- Forward/back navigation restores the correct major stage.
- Editor tabs do not create history entries.
- Going back from `editor` to `source` stays inside the workflow. A subsequent dirty exit opens the discard dialog.
- Explicit close uses the same discard policy.
- A published result is no longer considered unsaved work.

## 4. Persistence and quota behavior

### Storage layout

- Database: `tiknp-create-workflow`
- Version: `1`
- `sessions` store: keyed by session `id`.
- `assets` store: keyed by `${sessionId}:${kind}`, indexed by `sessionId`.
- Asset kinds: `source`, `export`, `cover`, and `local-audio`.

### Save sequence

1. Session metadata is written first.
2. Runtime files are written separately when present.
3. The session is marked `mediaStatus: 'complete'` only after asset persistence succeeds.
4. If media persistence fails, partial assets are cleared and the record remains metadata-only with `mediaStatus: 'missing'`.
5. If metadata persistence fails, the workflow remains usable in memory and reports `unavailable`.

Provider behavior:

- Saves are debounced by 450 ms.
- Writes are serialized through a promise queue.
- A queued save is skipped if its session/assets snapshot is no longer current.
- Discard and source clearing are queued behind earlier writes so stale saves cannot recreate removed checkpoints.
- Abandoned sessions older than seven days are cleaned after hydration; the newest checkpoint is always preserved.

### Honest recovery states

- `none`: no media assets are required by the checkpoint.
- `complete`: required blobs were readable when saved.
- `missing`: metadata exists, but media is not recoverable from browser storage.

Warnings explicitly tell the user when reloading may lose media or progress. Authentication tokens and presigned upload URLs are never included in session data.

## 5. Recovery limitations

- IndexedDB is browser-local best-effort storage, not durable or cross-device storage. Browser eviction, private-mode policy, corruption, or device cleanup can still remove data.
- `complete` means the blobs were present and readable at save time; it is not a permanence guarantee.
- Metadata-only recovery never claims that video/audio is recoverable. The user must select media again.
- A selected file checkpointed before media probing is retained, but its metadata is probed again before editing.
- Invalid saved editor projects are discarded with a warning rather than loaded unsafely.
- Upload recovery metadata is informational. Phase 2A does not resume an interrupted presigned transfer or processing poll.
- Restored upload state instructs the user to restart from the exported file.
- Result-stage recovery accepts only a confirmed published result. Draft-saved success does not enter `result`.
- Real backend publishing was not exercised in this environment. Browser result coverage uses a confirmed seeded result; upload API calls are mocked in the focused browser suite.
- Physical iOS Safari and Android device testing was not performed. Browser validation used Playwright Chromium with desktop/mobile/tablet viewports.

## 6. Mobile design changes

- Added a full-screen Create experience with background `#0B0C10`, surface `#14161C`, primary `#F23868`, and secondary `#FF6B91`.
- Scoped design-token overrides to Create only; global Feed and navigation styling were not redesigned.
- Added safe-area-aware header/content spacing, 44px primary back/close controls, restrained transitions, and mobile-sized form controls.
- Added a five-segment progress indicator and `Step N of 5` copy.
- Allowed narrow-screen stage titles to wrap and compacted progress segments so stage names remain readable at small widths.
- Removed unnecessary mobile sidebar behavior from the focused Create surfaces.
- Embedded Upload uses Create-specific bottom spacing; standalone `/upload` retains its existing mobile navigation offset.

Visual verification:

- Source, editor, preview, details, details form, and result were rendered at 390×844 and 1440×900.
- All inspected stages had no horizontal document overflow and no uncaught page errors.
- Source layout was checked at 320, 375, 390, and 430 px with no horizontal overflow and no visible source buttons below 44 px in either dimension.
- The mobile-360 browser project also checked preview and details at 320 px without horizontal overflow.

## 7. Tests and results

### Focused unit tests

Added 24 tests across six suites covering:

- Stage parsing and capability requirements.
- Invalid/ahead-stage redirection.
- Previous/next major-stage rules.
- Runtime-file and object-URL exclusion.
- Local-audio serialization/restoration.
- Downstream reset and export invalidation.
- Complete and metadata-only checkpoint restoration.
- Unsupported versions and malformed projects.
- Metadata-first persistence and quota failure.
- Unsupported IndexedDB and unreadable media.
- Abandoned-session cleanup.
- Track stopping, object-URL revocation, media-element release, and exit-guard rules.

### Full frontend unit suite

Command run from `apps/user`:

```bash
npm test
```

Result:

- 372 tests passed.
- 79 suites passed.
- 0 failed.
- 0 skipped.

### Playwright workflow suite

Command run from `apps/user`:

```bash
npx playwright test e2e/create-workflow.spec.ts --trace=off --workers=1 --output="C:/Users/Bishal/AppData/Local/Temp/tiknp-playwright-final"
```

Result:

- 20 passed across desktop, mobile-360, mobile-390, and tablet-768.
- Five scenarios per project:
  1. Invalid-stage redirects and 320–430 px source layout.
  2. Editor history without tool-tab entries.
  3. Export preview, details persistence, back/forward, reload, and 320 px preview/details layout.
  4. Dirty hardware-back and explicit-close discard confirmation.
  5. Honest missing-media recovery and confirmed-result acceptance.

The suite uses a local demo MP4, actual IndexedDB, synthetic frontend auth, and mocked API responses. It does not publish real content.

## 8. Build and typecheck results

Command run from `apps/user`:

```bash
npm run build
```

Result:

- `tsc -b` passed.
- Vite production build passed.
- 2,281 modules transformed.
- Build completed in 10.38 seconds.

Non-blocking existing warnings remain:

- CSS optimizer warning for an unrelated `env(...)` arbitrary-value class.
- Main JavaScript chunk exceeds 500 kB after minification.

These baseline warnings were not fixed because they are unrelated to Phase 2A.

## 9. Remaining defects and limitations

1. **Interrupted upload resume is not implemented.** Recovery metadata is saved, but transfers and processing polls restart from the exported file.
2. **Browser storage is not guaranteed durable.** Quota, eviction, corruption, or private browsing can still cause loss; the UI reports this honestly.
3. **No real backend publish verification.** End-to-end backend processing/publishing remains outside the verified test evidence.
4. **No physical-device camera/microphone verification.** Existing recorder logic was inspected and browser tests use Chromium fake-media flags.
5. **No physical iOS Safari verification.** Safe areas and mobile layouts were checked with Chromium viewport emulation.
6. **Single-clip only.** Multi-clip capture, gallery multi-selection, timeline ordering/deletion, voiceover, and automatic captions remain deferred.
7. **Session schema is version 1.** Phase 2B must define a deliberate versioning/migration approach before changing persisted shapes.
8. **Baseline build warnings remain.** CSS optimization and bundle-size warnings are unrelated and unchanged.

No known Phase 2A blocker remains in the tested environment.

## 10. Phase 2B readiness

Phase 2A is ready to support Phase 2B planning after explicit approval:

- The typed provider can be extended with clip collections without exposing runtime resources to serialized session data.
- The query-based stage model can add future stages while retaining capability validation and history behavior.
- The IndexedDB adapter has a clear version boundary for future schema and asset changes.
- The shell, progress, discard, recovery, and warning patterns are reusable.
- Upload recovery metadata is available for a later resume design without storing presigned URLs.

Recommended Phase 2B order:

1. Define the multi-clip domain model and persistence migration strategy.
2. Implement gallery multi-selection and clip collection state.
3. Implement clip ordering, deletion, and per-clip trims.
4. Extend the editor into a timeline while preserving the existing exporter contract.
5. Add physical-device and real-backend publishing verification.

Phase 2B, multi-clip recording, gallery multi-selection, timeline editing, backend migrations, and new creative tools were not implemented in this phase.
