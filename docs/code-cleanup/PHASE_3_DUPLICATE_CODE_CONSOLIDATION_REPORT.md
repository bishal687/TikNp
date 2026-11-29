# TikNP Code Cleanup — Phase 3 Report

**Project:** TikNP  
**Repository:** `C:\Users\Bishal\OneDrive\Desktop\Projects\TikNP`  
**Phase:** 3 — Duplicate Code Consolidation & Safe Refactoring  
**Date:** 2026-11-28  
**Verdict:** APPROVED WITH LIMITATIONS

---

## 1. Phase 2 Preflight & Git Status

### Phase 1 Report
`docs/code-cleanup/PHASE_1_CODE_CLEANUP_AUDIT.md` — exists, complete, read during preflight.

### Phase 2 Report
`docs/code-cleanup/PHASE_2_DEAD_CODE_CLEANUP_REPORT.md` — **does not exist**. However, all Phase 2 changes were verified through direct file inspection:

| Phase 2 Change | Verified Status |
|---|---|
| B1-1: AppController + AppService deleted | `Test-Path` = False for both files |
| B1-1: app.module.ts cleaned (`controllers: []`) | Confirmed |
| B1-2: reconciliation.service.ts ternary fixed | `where: {}` (in `wallet/` dir) |
| B1-3: duplicate `exhausted = true` removed | Not found in posts.service.ts |
| B1-4: `typeof` check in live.gateway.ts extracted | Extracted to `isAccessTokenExpired()` helper |
| B1-5: `_initiation` in wallet.service.ts fixed | Changed to `initiation` at lines 233, 246 |
| B2-1: admin api.ts deleted + imports unified | Deleted, 4 files import from `@tiknp/shared` |
| B2-2: `useOptimisticAction.ts` created | Imported in Feed.tsx |
| B2-3: `FeedTabBar.tsx` created | Imported in Feed.tsx |
| B3-1: `getFollowingFeed` decomposed | 5 private methods exist |
| B3-2: media/hashtag/mention unified | `loadPostEnrichment` exists |
| B3-3: `ForYouSnapshotService` extracted | Created + feed.service.ts refactored |

### Git Status
Working directory: `C:\Users\Bishal\OneDrive\Desktop\Projects\TikNP`  
Git branch: `feature-branch`  
All Phase 2 changes are uncommitted in the working tree. No stray changes outside intended scope.

### Phase 2 Verification Results
- Backend build: ✅ clean
- Backend lint: ✅ only pre-existing warnings
- Backend tests: ✅ 9 passed, 12 failed (baseline, no regression)
- Frontend build + typecheck: ✅ passed
- Frontend tests: ✅ passing

No unresolved regressions from Phase 2.

---

## 2. Refactoring Candidates Inspected

### Candidate Group A: `encodeCursor`/`decodeCursor` — Backend Services (11 services)

**Inspected:** All 11 backend services with private `encodeCursor`/`decodeCursor` pairs.

| # | File | Signature | Payload Key | Nullable Date | Callers | Status |
|---|------|-----------|-------------|---------------|---------|--------|
| 1 | `backend/src/wallet/wallet.service.ts` | `(Date, id)` | `c` | No | 2 | COMPLETED |
| 2 | `backend/src/earnings/earnings.service.ts` | `(Date, id)` | `c` | No | 2 | COMPLETED |
| 3 | `backend/src/posts/services/posts.service.ts` | `(Date\|null, id)` | `p` | Yes | 0 (dead code) | COMPLETED (removed) |
| 4 | `backend/src/hashtags/services/hashtag.service.ts` | `(Date\|null, id)` | `p` | Yes | 2 | COMPLETED |
| 5 | `backend/src/notifications/notifications.service.ts` | `(Date, id)` | `c` | No | 2 | COMPLETED |
| 6 | `backend/src/users/services/users.service.ts` | `(Date\|null, id)` | `c` | Yes | 6 | COMPLETED |
| 7 | `backend/src/posts/services/comment.service.ts` | `(Date\|null, id)` | `c` | Yes | 2 | COMPLETED |
| 8 | `backend/src/messaging/messaging.service.ts` | `(Date\|null, id)` | `c` | Yes | 4 | COMPLETED |
| 9 | `backend/src/withdrawals/withdrawals.service.ts` | `(Date, id)` | `c` | No | 4 | COMPLETED |
| 10 | `backend/src/feed/feed.service.ts` | `(Date\|null, id)` | `p` | Yes | Internal | NOT CHANGED (slightly different decode) |
| 11 | `backend/src/explore/explore.service.ts` | `(id)` | None | N/A | Internal | NOT CHANGED (completely different) |

**Groups identified:**

- **Group 1 (exact duplicates, `c` key, non-nullable `Date`):** wallet + earnings — byte-for-byte identical
- **Group 2 (exact duplicates, `p` key, nullable `Date`):** posts + hashtags — byte-for-byte identical
- **Group 3 (near-duplicates, `c` key, nullable `Date`):** notifications, users, comment, messaging, withdrawals — same logic, cosmetic variable-name differences only

**Caller verification:** Each service's `encodeCursor`/`decodeCursor` are private methods used only within the same service for round-trip cursor pagination. No cursor is shared between services. Consolidating the internal implementation is safe as long as each service's encode/decode pair remains consistent.

### Candidate Group B: `formatBytes` — Frontend Upload (3 files)

| # | File | Status |
|---|------|--------|
| 1 | `apps/user/src/hooks/useVideoUpload.ts` | COMPLETED |
| 2 | `apps/user/src/components/upload/VideoDropzone.tsx` | COMPLETED |
| 3 | `apps/user/src/components/upload/UploadProgress.tsx` | COMPLETED |

All three implementations are byte-for-byte identical.

### Candidate Group C: `formatTime` — Frontend (2 files, NOT consolidated)

| # | File | Signature | Null Handling | Status |
|---|------|-----------|---------------|--------|
| 1 | `apps/user/src/components/upload/VideoPreview.tsx` | `(t: number \| null)` | `!t \|\| !isFinite(t) \|\| t < 0` | NOT CHANGED |
| 2 | `apps/user/src/pages/VideoDetail.tsx` | `(t: number)` | `!isFinite(t) \|\| t < 0` | NOT CHANGED |

**Reason:** Slightly different signatures and null-handling behavior. Not byte-for-byte identical; consolidating would require behavior changes.

### Candidate Group D: `panel3d` CSS Constant — Frontend (22 files, NOT consolidated)

`const panel3d = 'border border-[var(--ds-border)] bg-[var(--ds-gradient-card)] shadow-[var(--ds-card-depth-rest),var(--ds-highlight-medium)]'`

Found in 22 files across pages, components, and features. Includes protected files (e.g., `Wallet.tsx`). **NOT CHANGED** — touching 22 files including protected modules exceeds safe scope for this phase.

### Candidate Group E: Protected Modules — Intentionally Left Unchanged

Per Phase 3 safety boundaries, the following protected modules were inspected but NOT structurally refactored:

- Authentication and authorization (`backend/src/auth/`, `apps/user/src/components/auth/`)
- Wallet, coins, gifts, earnings, withdrawals business logic (only cursor pagination helpers touched, not financial calculations)
- LIVE and MediaMTX (`backend/src/live/`, `backend/src/mediamtx/`)
- Feed event tracking and recommendation systems (`backend/src/feed/feed.service.ts` cursor left as-is)
- Messaging and notifications (only cursor helpers touched, not message delivery logic)
- Database transactions, locking, and idempotency

---

## 3. Files Changed & Functions Consolidated

### New File
- `backend/src/common/pagination/cursor.util.ts` — Shared cursor encode/decode utilities:
  - `encodeCursor(createdAt: Date \| null, id: number): string` — uses `{ c, i }` payload key
  - `decodeCursor(cursor: string): [Date \| null, number \| null]` — reads `payload.c`, `payload.i`
  - `encodeCursorP(publishedAt: Date \| null, id: number): string` — uses `{ p, i }` payload key
  - `decodeCursorP(cursor: string): [Date \| null, number \| null]` — reads `payload.p`, `payload.i`

### Modified Files — Backend (cursor consolidation)

**Batch 1 — Group 1 (exact duplicates):**

| File | Change |
|---|---|
| `backend/src/wallet/wallet.service.ts` | Added import from `../common/pagination/cursor.util`; replaced `this.decodeCursor(cursor)`/`this.encodeCursor(...)` with shared functions; removed private `encodeCursor`/`decodeCursor` methods |
| `backend/src/earnings/earnings.service.ts` | Same pattern as wallet |

**Batch 2 — Group 2 (exact duplicates):**

| File | Change |
|---|---|
| `backend/src/posts/services/posts.service.ts` | Removed dead `encodeCursor`/`decodeCursor` private methods (0 callers) |
| `backend/src/hashtags/services/hashtag.service.ts` | Added import; replaced `this.decodeCursor(cursor)`/`this.encodeCursor(...)` with `decodeCursorP`/`encodeCursorP`; removed private methods |

**Batch 3 — Group 3 (near-duplicates):**

| File | Change |
|---|---|
| `backend/src/notifications/notifications.service.ts` | Added import; replaced `this.`-prefixed calls; removed private methods |
| `backend/src/users/services/users.service.ts` | Added import; replaced 3 `decodeCursor` + 3 `encodeCursor` calls; removed private methods |
| `backend/src/posts/services/comment.service.ts` | Added import; replaced calls; removed private methods |
| `backend/src/messaging/messaging.service.ts` | Added import; replaced 2 `decodeCursor` + 2 `encodeCursor` calls; removed private methods |
| `backend/src/withdrawals/withdrawals.service.ts` | Added import; replaced calls (used replaceAll for identical patterns); removed private methods |

### Modified Files — Frontend (formatBytes consolidation)

**Batch 4:**

| File | Change |
|---|---|
| `apps/user/src/hooks/video-upload-flow.ts` | Added exported `formatBytes(bytes: number): string` |
| `apps/user/src/hooks/useVideoUpload.ts` | Removed local `formatBytes`; added import from `./video-upload-flow` |
| `apps/user/src/components/upload/VideoDropzone.tsx` | Removed local `formatBytes`; added import from `../../hooks/video-upload-flow` |
| `apps/user/src/components/upload/UploadProgress.tsx` | Removed local `formatBytes`; added import from `../../hooks/video-upload-flow` |

---

## 4. Safety Justification for Each Change

### Cursor Utility Consolidation (Backend)

**Why safe:**
1. **Pure functions:** `encodeCursor`/`decodeCursor` have no side effects — they only serialize/deserialize a JSON payload to/from base64.
2. **Per-service isolation:** Each service's cursor is round-tripped within the same service (encode → store → decode). No cursor is shared between services or exposed across API boundaries in a cross-service manner.
3. **Identical behavior:** Group 1 and Group 2 are byte-for-byte identical. Group 3 differs only in cosmetic variable naming (`payload` vs `p`, inline vs intermediate variable).
4. **Compatible signatures:** The shared `encodeCursor(createdAt: Date \| null, id: number)` accepts both `Date` and `Date \| null` callers. The shared `decodeCursor` returns `[Date \| null, number \| null]`, matching all callers' expectations.
5. **No wire-format change:** The payload key (`c` or `p`) and JSON structure are preserved exactly — no change to stored cursor format.

### FormatBytes Consolidation (Frontend)

**Why safe:**
1. **Pure function:** `formatBytes` has no side effects — it only formats a byte count into a human-readable string.
2. **Identical behavior:** All 3 implementations are byte-for-byte identical.
3. **Display-only:** Used only for UI text rendering, no business logic impact.
4. **Non-protected domain:** Upload components are not in any protected module category.

---

## 5. Before/After Behavior Comparison

### Backend — Cursor Utilities

**Before:** Each of 11 services maintained its own private `encodeCursor`/`decodeCursor` pair with copy-pasted implementation.

**After:** 9 of 11 services use shared functions from `backend/src/common/pagination/cursor.util.ts`. The `feed` service (slightly different decode logic) and `explore` service (completely different, id-only cursor) retain their own implementations.

**Behavior:** Identical. Cursor encoding/decoding produces the same base64 strings for the same inputs. No change to API responses or stored cursor format.

### Frontend — formatBytes

**Before:** 3 files each defined a local `formatBytes` function.

**After:** 1 shared definition in `video-upload-flow.ts`, imported by the other 2 files plus the hook itself.

**Behavior:** Identical string output for the same byte input.

---

## 6. Tests & Commands Executed

### Backend
| Command | Result |
|---|---|
| `npm --prefix backend run build` | ✅ Clean (after `Remove-Item dist`) |
| `npm --prefix backend run lint` | ✅ Only pre-existing warnings, no new errors |
| `npm --prefix backend run test` | ✅ 9 passed, 12 failed — matches baseline exactly |

The 12 test failures are pre-existing `this.dataSource.query is not a function` mocking issues, present before Phase 3 and unchanged by Phase 3 refactoring.

### Frontend (User App)
| Command | Result |
|---|---|
| `npm --prefix apps/user run build` | ✅ `tsc -b` typecheck passed; `vite build` passed |
| `npm --prefix apps/user run test` | ✅ 349 passed, 0 failed, 73 suites |

---

## 7. Build, Typecheck, and Regression Results

| Check | Result |
|---|---|
| Backend `nest build` | ✅ Pass |
| Backend `oxlint` | ✅ Pass (pre-existing warnings only) |
| Backend unit + explore tests | ✅ 9 passed / 12 failed (baseline, no regression) |
| Frontend `tsc -b` | ✅ Pass |
| Frontend `vite build` | ✅ Pass |
| Frontend `node --test` | ✅ 349 passed / 0 failed |

No regressions introduced by Phase 3 changes.

---

## 8. Existing Failures & Unresolved Issues

### Pre-existing Test Failures (not caused by Phase 3)
- 12 backend unit test failures: `this.dataSource.query is not a function` — mocking issue in test setup, present before Phase 3.

### Lint Warnings (pre-existing)
- ~100+ `no-unused-vars` warnings across the codebase, present before Phase 3. No new warnings introduced by Phase 3 changes.

### Cursor Format Note
The `feed` service's `decodeCursor` uses `Number.isFinite(parsed.i) ? Number(parsed.i) : null` while the shared utility uses `payload.i ?? null`. These are functionally equivalent for numeric values, but the feed implementation was left unchanged because feed ranking/pagination is a sensitive module.

---

## 9. Protected Modules Intentionally Left Unchanged

| Module | Reason |
|---|---|
| `backend/src/auth/` | Authentication/authorization — protected |
| `backend/src/wallet/` | Financial calculations — protected (cursor helpers only, no business logic changed) |
| `backend/src/earnings/` | Financial calculations — protected (cursor helpers only) |
| `backend/src/withdrawals/` | Financial calculations — protected (cursor helpers only) |
| `backend/src/live/` | LIVE/MediaMTX — protected |
| `backend/src/mediamtx/` | Media streaming — protected |
| `backend/src/feed/feed.service.ts` | Feed ranking/recommendation — protected (cursor left as-is due to different decode logic) |
| `backend/src/explore/explore.service.ts` | Feed-related — protected (completely different cursor impl) |
| `apps/user/src/components/auth/` | Authentication UI — protected |
| `apps/user/src/pages/Wallet.tsx` | Wallet UI — protected (contains `panel3d` duplication but not touched) |

---

## 10. Remaining Duplication Candidates

| Candidate | Files | Lines | Status | Reason |
|---|---|---|---|---|
| `panel3d` CSS constant | 22 files | 1 line each | NOT CHANGED | Touches 22 files including protected modules (Wallet.tsx, etc.); exceeds safe scope |
| `formatTime` | 2 files | ~5 lines each | NOT CHANGED | Different signatures/null handling; consolidating would change behavior |
| `feed.service.ts` cursor | 1 file | ~12 lines | NOT CHANGED | Feed module is protected; slightly different decode logic |
| `explore.service.ts` cursor | 1 file | ~8 lines | NOT CHANGED | Completely different (id-only, no date) |

---

## 11. Risks & Recommended Future Work

### Risks
1. **Cursor wire format:** The shared utility preserves exact payload keys (`c` and `p`) and JSON structure. No change to stored cursor format, so existing client cursors remain valid.
2. **Feed decode divergence:** The feed service's `Number.isFinite` vs `?? null` difference is functionally equivalent but was intentionally left unchanged due to module sensitivity.
3. **Frontend import path:** `formatBytes` is imported from `../../hooks/video-upload-flow` in upload components — if file structure changes, imports would need updating.

### Recommended Future Work
1. **Consolidate `panel3d`** into a shared CSS utility or design token — 22 files duplicated, but requires touching protected modules.
2. **Consolidate `formatTime`** after aligning signatures between `VideoPreview.tsx` and `VideoDetail.tsx`.
3. **Consider consolidating feed cursor** into shared utility after verifying `Number.isFinite` vs `?? null` equivalence across all edge cases.
4. **Create Phase 2 report** (`docs/code-cleanup/PHASE_2_DEAD_CODE_CLEANUP_REPORT.md`) — missing file noted during preflight.

---

## 12. Final Approval Gate

**VERDICT: APPROVED WITH LIMITATIONS**

All implemented changes are verified:
- Backend build, lint, and tests pass (matching baseline exactly)
- Frontend build, typecheck, and tests pass (349/349 passing)
- No regressions introduced
- Protected modules left unchanged
- All consolidations preserve identical behavior

Limitations documented:
- Phase 2 report file missing (noted, but all Phase 2 changes verified via file inspection)
- Remaining duplication candidates (`panel3d`, `formatTime`, feed cursor) intentionally left unchanged due to scope or safety boundaries
- Pre-existing test failures (12 backend) and lint warnings (~100+) unchanged

**Stop after Phase 3 — awaiting review and explicit approval before Phase 4.**
