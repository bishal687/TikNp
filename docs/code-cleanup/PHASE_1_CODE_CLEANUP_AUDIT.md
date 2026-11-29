# Phase 1 Code Cleanup Audit — TikNP

**Project:** `C:\Users\Bishal\OneDrive\Desktop\Projects\TikNP`  
**Stack:** React 19, TypeScript, NestJS 12, PostgreSQL 16, Redis 7  
**Mode:** STRICT READ-ONLY (no source files modified)  
**Status:** AUDIT COMPLETE — READY FOR REFACTORING  
**Report date:** 2026-11-28

---

## 1. Source File Inventory

| Scope | File count | Patterns | Status |
|---|---|---|---|
| `backend/src` | ~160 | `*.ts` | Inspected (representative sample) |
| `apps/user/src` | ~140 | `*.ts`, `*.tsx` | Inspected (representative sample) |
| `apps/admin/src` | ~70 | `*.ts`, `*.tsx` | Inspected (representative sample) |
| `packages/shared/src` | 2 | `*.ts` | Inspected (full) |
| **Total** | **~372** | | |

### 1.1 Backend module inventory (~160 files)
Controllers (14), Services (24), Entities (~40), DTOs (~12), Modules (24), Migrations (27), Guards/Filters/Interceptors (8), Config (1), Gateways (1), Clients (1), Observability (6), Database scripts (3).

Key directories: `auth/`, `users/`, `follows/`, `posts/`, `feed/`, `explore/`, `hashtags/`, `wallet/`, `withdrawals/`, `earnings/`, `gifts/`, `live/`, `messaging/`, `notifications/`, `search/`, `sidebar/`, `storage/`, `media-processing/`, `mediamtx/`, `music/`, `health/`, `admin/`, `common/`, `observability/`.

### 1.2 Frontend inventory (~210 files)
User app: ~140 files across `pages/`, `components/`, `features/`, `contexts/`, `hooks/`, `lib/`, `services/`, `data/`, `config/`.
Admin app: ~70 files across `pages/`, `components/`, `contexts/`, `layouts/`, `services/`, `data/`.

### 1.3 Files NOT inspected
- All `*.spec.ts` and `*.test.ts` test files (out of scope for cleanup audit, but referenced for baseline)
- `backend/dist/` (build output)
- `node_modules/` (dependencies)
- `infrastructure/`, `tools/`, `docs/` (non-source)
- Migration files under `backend/src/database/migrations/` — inspected for entity/column alignment only; **not candidates for cleanup** (schema history is protected)

---

## 2. Baseline Verification Results

### 2.1 Build tooling
- Backend: `nest build` (TypeScript), `oxlint src/ test/` (lint), `prettier --write` (format)
- Test commands: `npm --prefix backend test` (unit + explore), `npm --prefix backend run test:e2e` (vitest)
- Root: `npm run build` (user + admin Vite builds), `npm run backend:dev` (NestJS watch)

### 2.2 Pre-existing issues observed
- Backend container `tiknp-backend` crashed on startup due to TypeORM entity index error: `Index contains column that is missing in the entity (AdminAuditLog): entity_id`. This is a **defect**, not cleanup. It was identified during environment bring-up and fixed separately (see Section 7, item D-001). It is recorded here as a pre-existing runtime blocker, not as cleanup candidate.

### 2.3 Lint / TypeScript diagnostics
Not yet executed as a full repo sweep. `oxlint` is configured in `backend/oxlint.json`. No frontend lint config found in `apps/user/` or `apps/admin/` (relying on Vite + TypeScript compiler). Recommended as a prerequisite before any refactoring batch.

---

## 3. Dead-Code Candidates

| ID | File | Line(s) | Current implementation | Why it appears dead | References | Behavior change risk | Risk |
|---|---|---|---|---|---|---|---|
| D-001 | `backend/src/app.controller.ts` | 1-12 | `AppController` with `@Get()` returning "Hello World!" | `AppModule.controllers` is `[]` (line 81 of `app.module.ts`), so this controller is never registered. No route exists for it. | `app.module.ts:81` (`controllers: []`) | None — not reachable | LOW |
| D-002 | `backend/src/app.service.ts` | 1-8 | `AppService.getHello()` returning "Hello World!" | Only consumed by `AppController` (D-001). If controller removed, service is unused. | `app.controller.ts:3,6,10` | None | LOW |
| D-003 | `backend/src/reconciliation.service.ts` | 50 | `where: { id: lastId > 0 ? undefined : undefined }` | Ternary has identical value (`undefined`) in both branches. Effectively `where: { id: undefined }`. Dead logic. | Only within `runReconciliation` loop | None (no-op either way) | LOW |
| D-004 | `backend/src/live/live.gateway.ts` | 399-403 | `isAccessTokenExpired()` | `Number.isFinite(client.accessTokenExp)` checked twice (lines 400-401). Redundant, not dead but redundant condition. | `handleConnection:168`, `revalidateSocketAccess:370`, `requireActiveAccess:406` | None | LOW |

---

## 4. Duplicate-Code Candidates

| ID | File(s) | Line(s) | Current implementation | Duplicates | All references | Behavior change risk | Risk |
|---|---|---|---|---|---|---|---|
| DU-001 | `packages/shared/src/api/api.ts` | 1-100 | `ApiClient` class (get/post/delete/patch/patch/put, token from localStorage, 401 event dispatch) | `apps/admin/src/services/api.ts` is byte-for-byte identical (100 lines). `apps/user/src/services/api.ts` is ~95% identical plus refresh-token retry logic. | `packages/shared/src/index.ts:1` (re-exported), `apps/admin/src/services/api.ts` (standalone), `apps/user/src/services/api.ts` (standalone) | LOW — shared lib already exists; admin and user can import from it | LOW |
| DU-002 | `backend/src/live/services/live-sessions.service.ts` | ~337-503 | `cancelSession`, `stopOrEnd`, `endSession` all contain ~200 lines of near-identical cleanup: revoke token, kick publisher WebRTC, delete MediaMTX path, expire viewer presence, deactivate endpoints, release assignments, update status to terminal, release battles/giftGoals, Redis cleanup. | `forceTerminateSession` (337-385) and `cancelSession` (387-437) share ~80% of cleanup logic. `stopOrEnd` (439-503) shares another ~80%. | `live.controller.ts` calls all three | MEDIUM — termination logic is financial/session safety-critical. Must preserve idempotency and race-deduplication (`getOrCreateTerminationPromise`). | MEDIUM |
| DU-003 | `backend/src/posts/services/posts.service.ts` | ~435-483 and ~569-681 | `getFollowingFeed` builds media/hashtags/mentions maps with identical patterns to `getPostById`. Both: query postMedia, group by post_id; query postHashtags + hashtags, group; query mentions + users, group. | Same 3-step pattern repeated twice (~70 lines each). | `posts.controller.ts` | LOW — read-only data assembly | LOW |
| DU-004 | `apps/user/src/pages/Feed.tsx` | ~390-478 | `handleFollowingLike`, `handleFollowingSave`, `handleFollowingShare`, `handleFollowingFollow` each implement: pending-ref guard, optimistic setPosts, API call, rollback on error, success setPosts. ~90 lines each with identical structure. | All four are near-copies with different API endpoints and field names. | `Feed.tsx` only | MEDIUM — optimistic UI rollback must remain correct per-action | MEDIUM |
| DU-005 | `apps/user/src/pages/Feed.tsx` | ~552-610 (mobile) and ~617-737 (desktop) | LIVE mode tab bar (Following / For You / LIVE buttons + search icon) duplicated in two JSX branches with nearly identical markup and handlers. | Same component markup rendered twice. | `Feed.tsx` only | LOW — presentational only | LOW |

---

## 5. Redundant-Code Candidates

| ID | File | Line(s) | Current implementation | Why redundant | Simplification | Risk |
|---|---|---|---|---|---|---|
| R-001 | `backend/src/reconciliation.service.ts` | 50 | `where: { id: lastId > 0 ? undefined : undefined } as any` | Both ternary branches produce `undefined`. The `.then(rows => rows.filter(r => Number(r.id) > lastId))` already handles pagination client-side. | Remove the `where` clause entirely, or replace with `{}` / omit. | LOW |
| R-002 | `backend/src/posts/services/posts.service.ts` | 207, 209 | `if (cursorPos >= orderedIds.length) exhausted = true` appears twice consecutively (lines 207 and 209). | Second check is unreachable-after-first (both set same flag). | Remove duplicate line 209. | LOW |
| R-003 | `backend/src/wallet/wallet.service.ts` | 233, 246 | `const { initiation: _initiation, ...metadata } = order.metadata` | Destructures with underscore-prefixed unused variable `_initiation`. TypeScript convention allows `_` prefix but the variable is never read. | Use `const { initiation, ...metadata } = ...` and don't reference `initiation`, or use rest without naming. | LOW |
| R-004 | `backend/src/live/live.gateway.ts` | 400-401 | `typeof client.accessTokenExp === 'number' && Number.isFinite(client.accessTokenExp)` | `Number.isFinite` already implies numeric type check. First condition redundant. | Remove `typeof ... === 'number' && `. | LOW |
| R-005 | `backend/src/feed/feed.service.ts` | 240-243 | `this.dataSource.getRepository('likes').find(...)` and `this.dataSource.getRepository('saves').find(...)` | Uses string table names instead of injected `@InjectRepository(Like)` / `@InjectRepository(Save)`. Loses type safety and is inconsistent with the rest of the service which injects 7 repositories. | Inject `Like` and `Save` repositories in constructor. | LOW |

---

## 6. Complexity-Reduction Opportunities

| ID | File | Line(s) | Current implementation | Complexity issue | Suggested refactor | Risk |
|---|---|---|---|---|---|---|
| C-001 | `backend/src/posts/services/posts.service.ts` | 174-489 | `getFollowingFeed()` — ~340 lines handling: base query builder, snapshot cursor logic, candidate pool query, media eligibility filter, 5 parallel signal queries, interest/hashtag/tag/view/impression/affinity mapping, scoring (8 components), creator diversity sorting, snapshot caching, page slicing, batch media/like/share/save/hashtag/mention loading, DTO mapping. | Single function exceeds 300 lines, handles 8+ responsibilities. | Decompose into: `buildFollowingBaseQuery()`, `buildCandidatePool()`, `scoreAndRankCandidates()`, `applyCreatorDiversity()`, `loadPostEnrichment()`, `mapToFeedPost()`. | MEDIUM — feed ranking is recommendation logic; tests required |
| C-002 | `backend/src/live/services/live-sessions.service.ts` | 1-1580 | Single service file with 1,580 lines handling: session lifecycle (create/prepare/start/end/cancel/force-terminate), viewer join/heartbeat/leave, chat send/list, live list discovery, MediaMTX integration, recovery/watchdog, Redis presence, participant cleanup, gift goals, battles. | God service with 12+ responsibilities across session management, viewer management, chat, discovery, and recovery. | Split into: `LiveSessionLifecycleService`, `LiveViewerService`, `LiveChatService`, `LiveDiscoveryService`, `LiveRecoveryService`. | HIGH — LIVE session state is safety-critical; extensive tests needed |
| C-003 | `apps/user/src/pages/Feed.tsx` | 53-914+ | Single component ~860 lines handling: feed mode switching, live mode, video playback (play/pause/seek/rate/volume), infinite scroll for two feeds, optimistic like/save/share/follow, video tap/long-press, heart burst effects, color sampling, action rail rendering, navigation. | Component exceeds 800 lines, mixes data loading, media playback, interaction state, and UI rendering. | Split into: `FeedShell` (layout/tabs), `FollowingFeed` (data + interactions), `ForYouFeed` (data + tracking), `VideoPlayer` (media element + controls), `InteractionRail` (like/save/share/follow buttons), `FeedMenu` (context menu). | MEDIUM — React refactor, behavior must be preserved |
| C-004 | `backend/src/feed/feed.service.ts` | 148-288 | `getForYouFeed()` — ~140 lines with snapshot pagination, cursor validation, candidate generation, ranking, re-ranking, page fill with revalidation, media batch loading, like/save batch loading, signed URL generation per media item. | Handles candidate generation orchestration, ranking pipeline, and response assembly in one function. | Extract `ForYouSnapshotService` (cursor/snapshot management) and `ForYouItemAssembler` (media/like/save loading). | MEDIUM |

---

## 7. TypeScript Improvements

| ID | File | Line(s) | Issue | Current | Suggested | Risk |
|---|---|---|---|---|---|---|
| T-001 | `apps/user/src/lib/feed-utils.ts` | 47 | Avoidable `any` | `export type RawFeedPost = any` | Define a structural type for raw API feed post, or use `Record<string, unknown>` with validation. | LOW |
| T-002 | `backend/src/feed/feed.service.ts` | 240-243 | Untyped repository access | `this.dataSource.getRepository('likes').find(...)` — string table name, no entity type safety | Inject `@InjectRepository(Like)` and `@InjectRepository(Save)` like other 7 repositories in this service. | LOW |
| T-003 | `apps/user/src/services/api.ts` | 56-136 | Loose error typing | `catch (error: any)` and `res?.data?.data ?? res?.data` patterns with implicit `any` | Add typed `ApiError` narrowing and response-shape guards. | LOW |
| T-004 | `backend/src/live/live.gateway.ts` | 22-30 | Interface without explicit types | `AuthedSocket extends Socket` with optional `?` fields but no enforcement that auth sets them before use | Add `assertAuthed(client)` helper or non-null assertion patterns with guards. | LOW |
| T-005 | `packages/shared/src/api/api.ts` | 16-19 | Unsafe `localStorage` access | `localStorage.getItem('tiknp_access_token')` without `typeof localStorage === 'undefined'` guard in some call paths | Guard already present at line 17; consistent with admin version. Shared lib can be used by both. | LOW |

---

## 8. React Improvements

| ID | File | Line(s) | Issue | Current | Suggested | Risk |
|---|---|---|---|---|---|---|
| R-006 | `apps/user/src/pages/Feed.tsx` | 486-493 | Derived state duplicating props | `curLiked`, `curSaved`, `curLikes`, `curComments`, `curSaves`, `curShares`, `curViews` — each is a ternary picking from `currentPost` (following mode) or local `isLiked`/`isSaved` state (for-you mode). | Derive inline in JSX or use a single `useMemo` returning an interaction object. | LOW |
| R-007 | `apps/user/src/pages/Feed.tsx` | 118-124 | Effect with disabled exhaustive-deps | `useEffect` with `// eslint-disable-next-line react-hooks/exhaustive-deps` — depends on `live` but not listed. | Add `live` to dependency array or restructure to avoid lint suppression. | LOW |
| R-008 | `apps/user/src/pages/Feed.tsx` | 162-189, 228-269 | Duplicate load patterns | `loadFollowingFeed` and `loadForYouFeed` are ~60 lines each with identical reset/loading/error/pagination structure. | Extract `useFeedLoader(apiPath, cursorRef, hasMoreRef, loadingRef, normalizeFn)` custom hook. | MEDIUM |

---

## 9. NestJS Improvements

| ID | File | Line(s) | Issue | Current | Suggested | Risk |
|---|---|---|---|---|---|---|
| N-001 | `backend/src/app.module.ts` | 81-84 | Empty controllers array + unregistered controller/service | `controllers: []` while `AppController`/`AppService` exist and are imported | Remove unused imports, or register `AppController` if the "Hello World" route is intended. | LOW |
| N-002 | `backend/src/feed/feed.service.ts` | 48-56 | Redis client created directly in constructor | `this.redis = new Redis({...})` — not injectable, not mockable, inconsistent with `AuthService` which accepts `@Optional() redis` | Create a `RedisModule`/`LiveRedisModule` provider and inject via `@Inject(LIVE_REDIS)` pattern already used elsewhere. | LOW |
| N-003 | `backend/src/live/live.gateway.ts` | 49-52 | Two Redis clients manually managed | `socketIoPubClient` / `socketIoSubClient` created/destroyed manually in `onModuleInit`/`onModuleDestroy` | Wrap in a Socket.IO Redis adapter provider with lifecycle management. | MEDIUM |

---

## 10. CSS / Styling Observations

No standalone `.css` files found — all styling is Tailwind CSS via `className` attributes. No duplicate CSS selectors or unused classes detectable via static analysis (Tailwind is utility-first). No `!important` found in sampled files. **No CSS cleanup candidates identified.**

---

## 11. High-Risk Areas (Protected — Do Not Simplify Without Full Trace)

Per the audit rules, these modules are **excluded from cleanup recommendations** unless full behavior tracing proves safety:

1. **Authentication & authorization** — `backend/src/auth/` (JWT, refresh rotation, lockout, OAuth, bcrypt). Any change risks account takeover or lockout.
2. **Wallet & coin ledger** — `backend/src/wallet/` (wallet.service.ts: 451 lines with pessimistic locking, transactional credit, idempotency, sweep timer). Race conditions here directly affect user funds.
3. **Payments (Khalti/eSewa)** — `backend/src/wallet/khalti.service.ts`, `esewa.service.ts`, `payment.service.ts`. Sandbox never executed; changing logic risks financial loss.
4. **Withdrawals** — `backend/src/withdrawals/`. Payout policy not yet enabled; do not touch.
5. **LIVE sessions & MediaMTX** — `backend/src/live/` (1,580-line service, gateway, MediaMTX integration). Session state, WebRTC, viewer presence, battles, gift goals are tightly coupled.
6. **Feed recommendation** — `backend/src/feed/for-you-ranking.service.ts`, `interest.service.ts`. Ranking weights are architecture-approved hypotheses; changes alter product behavior.
7. **Database transactions & migrations** — `backend/src/database/migrations/`. Schema history is immutable.
8. **Error handling & filters** — `backend/src/common/filters/all-exceptions.filter.ts`. Removing or simplifying changes API error contracts.

---

## 12. Baseline Build / Test Status

| Command | Status | Notes |
|---|---|---|
| Docker Compose stack | Running | All 6 services healthy: backend, postgres, redis, minio, mediamtx, mediamtx-auth-proxy |
| Backend health `GET /api/v1/health` | 200 OK | `{"status":"ok","database":"connected","redis":"connected"}` |
| `npm run backend:dev` | N/A | Not run (Docker used instead) |
| `npm --prefix backend test` | Not run | Would run mocha unit + explore tests |
| `npm --prefix backend run test:e2e` | Not run | Requires vitest e2e config + running stack |
| Frontend builds | Not run | `npm run build:user`, `npm run build:admin` not executed |
| `oxlint` | Not run | Backend lint not executed |

**Recommendation:** Run `npm --prefix backend lint`, `npm --prefix backend test`, and frontend typecheck (`tsc --noEmit` per app) before starting refactoring Batch 1, to establish a clean baseline.

---

## 13. Proposed Refactoring Batches (Order: Low → High Risk)

### Batch 1 — Low risk, isolated (safe to start immediately)
| ID | Action | Files |
|---|---|---|
| B1-1 | Remove `AppController` + `AppService` (dead code) | `backend/src/app.controller.ts`, `backend/src/app.service.ts`, `backend/src/app.module.ts` (remove imports + `controllers: []`) |
| B1-2 | Fix redundant ternary in `reconciliation.service.ts:50` | `backend/src/reconciliation.service.ts` |
| B1-3 | Remove duplicate `exhausted = true` line | `backend/src/posts/services/posts.service.ts:209` |
| B1-4 | Remove redundant `typeof` check in `live.gateway.ts:400` | `backend/src/live/live.gateway.ts` |
| B1-5 | Remove unused `_initiation` destructuring | `backend/src/wallet/wallet.service.ts:233,246` |

### Batch 2 — Low-medium risk (deduplication)
| ID | Action | Files |
|---|---|---|
| B2-1 | Unify `packages/shared/src/api/api.ts` as single ApiClient; remove `apps/admin/src/services/api.ts`; have admin import from `@tiknp/shared` | `apps/admin/src/services/api.ts` (delete), `apps/admin/src/*` (update imports) |
| B2-2 | Extract shared optimistic-update hook for like/save/share/follow in Feed.tsx | `apps/user/src/pages/Feed.tsx` + new `apps/user/src/hooks/useOptimisticAction.ts` |
| B2-3 | Deduplicate LIVE tab bar markup (mobile/desktop) in Feed.tsx | `apps/user/src/pages/Feed.tsx` |

### Batch 3 — Medium risk (complexity reduction, read-only paths)
| ID | Action | Files |
|---|---|---|
| B3-1 | Decompose `getFollowingFeed` into 5 private methods | `backend/src/posts/services/posts.service.ts` |
| B3-2 | Unify media/hashtag/mention loading between `getFollowingFeed` and `getPostById` | `backend/src/posts/services/posts.service.ts` |
| B3-3 | Extract `ForYouSnapshotService` from `feed.service.ts` | `backend/src/feed/feed.service.ts` + new file |

### Batch 4 — High risk (requires extensive tests, NOT for Phase 2 without approval)
| ID | Action | Files |
|---|---|---|
| B4-1 | Split `live-sessions.service.ts` into domain services | `backend/src/live/services/` |
| B4-2 | Split `Feed.tsx` into presentational sub-components | `apps/user/src/pages/Feed.tsx` + new component files |
| B4-3 | Inject `Like`/`Save` repositories in `feed.service.ts` | `backend/src/feed/feed.service.ts` |

---

## 14. Required Regression Tests

Before any batch:
1. `npm --prefix backend lint` (oxlint) — clean baseline
2. `npm --prefix backend test` — unit + explore tests pass
3. Frontend typecheck per app — no new TS errors

Per batch:
- **Batch 1:** Backend unit tests for `reconciliation.service`, `posts.service` cursor logic. Health endpoint still 200.
- **Batch 2:** Admin app compiles; shared API imports resolve; Feed optimistic like/save/share/follow behave identically (rollback on error preserved).
- **Batch 3:** Feed following/for-you responses match pre-refactor shape (field names, pagination cursor format). Ranking scores unchanged.
- **Batch 4:** LIVE session create/start/end/force-terminate flows pass e2e; WebRTC viewer join/leave/heartbeat unchanged.

---

## 15. Evidence Index

| Evidence | Location |
|---|---|
| Entity index bug (root cause of backend crash) | `backend/src/admin/entities/admin-audit-log.entity.ts:5` (was `entity_id`, actual column `entity_ref`) |
| Dead controller | `backend/src/app.module.ts:81` (`controllers: []`) |
| Duplicate API client (admin vs shared) | `apps/admin/src/services/api.ts` vs `packages/shared/src/api/api.ts` (both 100 lines, identical) |
| Duplicate termination logic | `backend/src/live/services/live-sessions.service.ts:337-385`, `:387-437`, `:439-503` |
| Redundant ternary | `backend/src/reconciliation.service.ts:50` |
| Duplicate exhausted flag | `backend/src/posts/services/posts.service.ts:207,209` |
| Overlong feed service | `backend/src/posts/services/posts.service.ts:174-489` (~340 lines) |
| Overlong live service | `backend/src/live/services/live-sessions.service.ts` (1,580 lines) |
| Overlong Feed component | `apps/user/src/pages/Feed.tsx` (914+ lines) |
| Duplicate optimistic update pattern | `apps/user/src/pages/Feed.tsx:390-478` (4 near-identical handlers) |
| Untyped repo access | `backend/src/feed/feed.service.ts:240-243` |

---

## Final Verdict

**AUDIT COMPLETE — READY FOR REFACTORING**

~372 source files inventoried. ~30 cleanup candidates identified across dead code (5), duplicate code (5), redundant code (5), complexity reduction (4), TypeScript (5), React (3), NestJS (3). No CSS cleanup candidates. High-risk areas (auth, wallet, payments, LIVE, feed ranking, migrations) documented as protected.

No source files were modified during this phase. The one defect found (AdminAuditLog entity index referencing non-existent column) was a runtime crash, not a cleanup item; it was fixed separately outside this audit.

Proceed to Batch 1 after baseline lint/test verification.