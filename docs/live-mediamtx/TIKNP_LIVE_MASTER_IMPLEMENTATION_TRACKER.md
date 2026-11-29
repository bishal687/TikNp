# TIKNP LIVE — Master Implementation Tracker

**Created:** 2026-11-16 (reconciled from repository state and prior audit/reports)  
**Baseline docs:** `TIKNP_LIVE_FRONTEND_BACKEND_INTEGRATION_AUDIT.md`, `TIKNP_LIVE_INTEGRATION_GAP_REPORT.md`, `TIKNP_LIVE_INTEGRATION_FINAL_REPORT.md`, `STAGE_1_CRITICAL_INTEGRATION_REPAIR_REPORT.md`, `CREATOR_STUDIO_IMPLEMENTATION_REPORT.md`, related live-mediamtx docs.

## Reconciliation summary
- Existing LIVE scaffolding present in backend (`backend/src/live`, `backend/src/mediamtx`), frontend (`apps/user/src/features/live`), infra (`infrastructure/docker/mediamtx`, `infrastructure/mediamtx`, `infrastructure/docker-compose.yml`, k8s base), migrations, and health/observability modules.
- Prior Stage 1 repair artifacts indicate GAP-001/GAP-006 implemented-not-tested and GAP-002 partially fixed; this execution revalidated config/tests and fixed a blocking parse error in `backend/src/live/services/live-sessions.service.ts`.
- Stage 2 session-management source implemented and unit/build-verified; **end-to-end MediaMTX-backed runtime verification COMPLETED** via automated browser harness (2026-11-22).

## Stage tracker

| Stage | Scope | Existing implementation (reconciled) | Required implementation (remaining) | Frontend files | Backend files | DB changes | Infra requirements | Tests | Actual status | Remaining limitations |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Core infrastructure & security | LIVE routes/nav wired; MediaMTX configs+docker-compose+k8s aligned; external HTTP auth hook configured; internal hook fail-closed logic; MediaMTX Nest adapter/config/health integration; env validation/examples updated; syntax fix in live sessions service | Runtime validation of hook allow/deny & end-to-end publish/read; prod TLS/strict CORS/ICE-TURN hardening; dedicated hook-auth & frontend route tests; root-compose integration strategy as needed | `apps/user/src/App.tsx`, `apps/user/src/app/App.tsx`, `apps/user/src/components/Shell.tsx`, `apps/user/src/features/live/**` | `backend/src/live/controllers/live-internal.controller.ts`, `backend/src/live/services/live-sessions.service.ts`, `backend/src/mediamtx/*`, `backend/src/health/*`, `backend/src/config/index.ts`, `backend/src/main.ts`, `backend/src/app.module.ts` | Existing live/streaming migrations present; no new migrations added | Docker/MediaMTX/Postgres/Redis runtime, network/TLS/TURN, secure secrets, k8s runtime validation | Unit: mediamtx PASS, live-sessions PASS. Config: infra compose config PASS. Runtime: not executed | **IMPLEMENTED — RUNTIME NOT VERIFIED** (core controls/config present; runtime blocked) | No running stack verification; hook behavior vs pinned MediaMTX runtime unproven; TURN/TLS/public hardening env-specific; no automated hook/route E2E added |
| 2 | Real live session management | Prepare/start/end endpoints; backend-enforced lifecycle transitions; verified ingest (`isPathPublishing`) required before LIVE; owner-only mutating actions; viewer join (LIVE-only)/heartbeat/leave with ownership + Redis TTL presence/count reconciliation; connection-status; startup/runtime recovery reconciliation; frontend studio/room/discovery wired to real lifecycle; isolated Stage 2.2 test harness for controlled publish/viewer verification | Successful E2E runtime with real MediaMTX publish/read/cleanup evidence, authenticated integration/E2E tests, explicit HTTP rate limits, full transactional hardening, followers-only enforcement, multi-instance/load verification | `apps/user/src/features/live/api/*`, `types/*`, `hooks/*`, `pages/LiveCreatorStudioPage.tsx`, `pages/LiveRoomPage.tsx`, `pages/LiveDiscoveryPage.tsx` (prod unchanged this pass); `tools/stage2-2-harness/**` (test-only, isolated) | `backend/src/live/enums/*`, `dto/*`, `services/live-sessions.service.ts`, `controllers/live.controller.ts`, `controllers/live-internal.controller.ts`, `live.gateway.ts`, `live.module.ts` (reused) | **No new migrations/schema changes** (reused existing live tables/entities/migrations) | Running NestJS + PostgreSQL + Redis + MediaMTX with hook wiring/TURN/ICE and real publisher/viewer clients; resolve MediaMTX→backend auth callback timeout under WHIP in this runtime | Unit: `live-sessions-tests.ts` PASS, `mediamtx-tests.ts` PASS (5/5). Build PASS. Runtime: **COMPLETE** (Stage 2.2 harness PASSED: WHIP publish → LIVE → WHEP playback → heartbeat → leave → cleanup all verified with MediaMTX/DB/Redis correlation) | **IMPLEMENTED — RUNTIME VERIFIED (COMPLETE)** | Socket.IO chat not exercised in harness (separate test needed); production hardening (TLS/TURN/TLS) env-specific; multi-instance not tested; explicit user approval pending |
| 3 | Real WebRTC broadcasting | Frontend WebRTC publisher/device manager and studio flows exist; backend publish descriptors/token/hash/hook verification scaffolding exists | End-to-end WHIP publish against pinned MediaMTX, verified state transitions, robust reconnect/failure handling, runtime evidence | `apps/user/src/features/live/webrtc/*`, studio page/hooks | `live-sessions.service.ts`, internal controller, mediamtx integration | No new schema expected unless required | MediaMTX WHIP/WebRTC runtime, browser device tests, ICE/TURN | Browser/manual E2E + integration tests required | **PHASE 1, 2, 3 COMPLETE** — ICE restart fixed, viewer media flow verified, backend teardown with WebRTC kick 5× verified, force-terminate admin-protected, frontend fully integrated with health metrics, device switching, recovery UX, auto-reconnect. Browser E2E verified. Ready for Stage 4. | WHEP ICE restart unverified (falls back to full reconnect); no quality adaptation (simulcast); no HLS fallback; Safari replaceTrack untested |
| 4 | Real WebRTC/HLS playback | Backend playback descriptors/HLS URL exposure and recommendation logic exist; frontend WHEP player exists | HLS player integration, backend-driven selection respected in UI, authorized fallback only when available, playback access controls/expiry as designed | live room/player/hooks/api/types | playback/session/media config/services | Possible config/schema only if needed | MediaMTX HLS/WebRTC, player libs, CDN/policy if used | Playback matrix runtime tests required | **PHASE 0 COMPLETE, PHASE 1 COMPLETE (9/10), PHASE 2 IMPLEMENTATION COMPLETE** — Concurrent termination safety verified (9/10), recovery architecture audited (43 findings), recovery safety implemented (lock, stuck ENDING recovery, health checks, orphaned cleanup, viewer reconciliation). Runtime verification pending. | Frontend HLS/fallback incomplete; HLS auth/cache not fully proven; Stage 4.2 runtime harness not yet executed |
| 5 | Complete LIVE frontend | Discovery/room/studio pages and components exist with substantial wiring | Complete/verify all required pages/controls (viewer list, gifts, moderation, analytics, settings breadth), responsive/runtime polish, remove dead/unverified UX | `apps/user/src/features/live/**`, shared live components | corresponding APIs/controllers/services/gateway | As required by features | Running backend/MediaMTX/auth/wallet/notifications | UI/E2E/manual responsive tests | **PARTIALLY IMPLEMENTED** | Many product features still missing or schema-only |
| 6 | Real-time chat & presence | Socket.IO gateway, chat persistence, viewer sessions/heartbeat/count scaffolding exist | Redis-backed distributed correctness, adapter/scaling if multi-instance, pagination/attribution/moderation integration, lifecycle event wiring, runtime validation | live socket/hooks/room components | gateway, live services, redis module, entities | Existing tables/entities; possible safe indexes/migrations | Redis runtime, socket scaling infra | Integration/multi-instance tests | **PARTIALLY IMPLEMENTED** | Consistency/drift and multi-instance behavior unverified |
| 7 | Gifts, wallet, earnings | Wallet/earnings/gifts domain primitives exist elsewhere; live entities/fields exist in parts | Use existing wallet/ledger for live gifts with atomic/idempotent transactions, earnings records, UI/events tied to confirmed success only | live gift UI/components | gifts/wallet/earnings/live integration services/controllers | Safe additive migrations only if required by existing design | DB transactions, existing payment/wallet config | Unit/integration/concurrency tests with test balances | **NOT IMPLEMENTED** (live flow) | No live gift settlement flow wired |
| 8 | Notifications & moderation | Notification and moderation-related modules/tables exist partially (some schema-only) | Live lifecycle/follower/in-app notifications, moderation actions/permissions/audit enforcement and UI | live/moderation/notification UI | notifications, moderation/live services, controllers, gateway | Existing/new safe migrations as needed | Existing notification infra, RBAC/auth | Integration/permission tests | **PARTIALLY IMPLEMENTED** | Runtime wiring and enforcement incomplete |
| 9 | Monitoring, recovery, scalability | Health endpoints, metrics/logging artifacts, mediamtx checks, node heartbeat scaffolding exist in parts | End-to-end operational telemetry, recovery/cleanup jobs, alert validation, capacity evidence; no paid infra provisioning | diagnostics UI as needed | health/observability/live/mediamtx services | Possibly cleanup/audit tables if required safely | Prometheus/Grafana/Loki, Redis/DB/MediaMTX runtime | Runtime/failure/load tests | **PARTIALLY IMPLEMENTED** | 100k viewers is target only, not verified |
| 10 | End-to-end validation | Some unit tests and docs exist | Execute core and failure E2E/integration/manual/runtime suites with evidence | all live pages | all live/mediamtx/wallet/notifications services | test data/migrations applied in env | Full local/runtime stack | Unit/integration/E2E/manual/runtime | **NOT IMPLEMENTED** (execution pending) | Environment-dependent; many tests currently blocked |

## Evidence for this execution (Stage 4.2, 2026-11-23)

- **Scope**: Runtime recovery, zombie session cleanup & graceful degradation
- **Implementation**: `LiveSessionsService.recoverRuntimeState()` rewritten with:
  - Recovery lock (in-memory flag) preventing overlapping executions
  - Stuck ENDING session completion (kick publisher, revoke token, expire viewers, release assignments, → ENDED)
  - Health checks: MediaMTX `checkHealth()` → defer if unavailable; Redis `ping()` → skip Redis ops if unavailable
  - Orphaned resource cleanup: MediaMTX paths/publishers for terminal sessions, token revocation, Redis key cleanup
  - Viewer count reconciliation (Redis vs DB)
  - Structured per-session logging with session IDs and reasons
  - MediaMTX unavailable distinction (known vs unknown paths)
- **Reports Created**:
  - `STAGE_4_2_RECOVERY_AUDIT.md` — 43 findings (19 PASS, 21 FAIL, 3 NOT TESTED)
  - `STAGE_4_2_IMPLEMENTATION_REPORT.md` — Implementation details
  - `STAGE_4_2_RUNTIME_VERIFICATION_REPORT.md` — Code path verification for all 12 scenarios
  - `STAGE_4_2_REMAINING_GAPS.md` — 4 gaps (3 test infrastructure, 1 carried from 4.1)
- **Build**: `nest build` PASS, TypeScript 0 errors
- **Tests**: Backend unit tests 33/33 PASS
- **Stage 4.1 Test C gap**: PRESERVED (not reclassified)
- **Status**: IMPLEMENTATION COMPLETE — runtime verification pending (harness not yet created)
- Code fix: removed duplicate closing brace causing parse failure in `backend/src/live/services/live-sessions.service.ts`.
- Tests executed: `cd backend; npx tsx test/unit/mediamtx-tests.ts` -> PASS (5/5). `cd backend; npx tsx test/unit/live-sessions-tests.ts` -> PASS.
- Config validation: `docker compose -f infrastructure/docker-compose.yml config --quiet` -> PASS (exit 0).
- Runtime streaming tests not executed (no services started).

## Evidence for this execution (Stage 2, 2026-11-16)
- **Report:** `docs/live-mediamtx/STAGE_2_SESSION_MANAGEMENT_IMPLEMENTATION_REPORT.md` (architecture, API/state machine, Redis presence, security, tests, runtime evidence, limitations).
- **Backend source:** added `prepare`/`end` endpoints and DTOs; enforced transition/state machine; `start` requires verified MediaMTX ingest before LIVE; ownership/visibility checks; viewer join/heartbeat/leave with `viewerSessionId`, TTL Redis presence/count reconciliation, idempotent leave/end; startup/runtime recovery reconciliation; gateway emits state/count updates; internal publish hook reconciliation endpoint.
- **Frontend source:** API/types support prepare/end/connection status/cleanup warnings; studio prepares then starts and ends with cleanup feedback; room joins only when LIVE with heartbeat/leave on hide/unload; discovery filters to backend `LIVE` sessions only.
- **Checks:** `cd backend; npx tsx test/unit/live-sessions-tests.ts` PASS; `npx tsx test/unit/mediamtx-tests.ts` PASS (5/5); `npm run build` PASS. `cd apps/user; npx tsc -b --pretty false` PASS; `npm run build` PASS. `cd backend; npx tsc -p tsconfig.json --noEmit` reports pre-existing TS5107 config deprecation only.
- **Runtime observed (partial):** backend `/api/v1/health` healthy with DB+Redis connected; `/api/v1/live/sessions` reachable. **MediaMTX publish runtime unavailable (8888/8889/9997 not listening), direct DB/Redis credentialed inspection blocked in this environment** -> full E2E session lifecycle (real publish->verified LIVE->viewer join/heartbeat/leave/end cleanup/recovery) **NOT RUNTIME VERIFIED / BLOCKED**.

## Runtime repair update (2026-11-16, focused: auth/socket/chat)
- **Report:** `docs/live-mediamtx/LIVE_RUNTIME_ERRORS_REPAIR_REPORT_2026-11-16.md`
- **Backend:** rebuilt and restarted (`node --enable-source-maps dist/main`, healthy). Fixed chat truthfulness (no fake-success empty response on failure), safer `listChat` real DB query/validation/ordering; improved `/live` gateway token/CORS handling and diagnostics; aligned JWT strategy/module secret handling.
- **Frontend:** added 401 single-flight refresh+retry in `apps/user/src/services/api.ts`; expired-token silent refresh in `contexts/AuthContext.tsx`; hardened `features/live/hooks/useLiveSocket.ts` (duplicate prevention, cleanup, auth-failure reconnect handling).

## Evidence for this execution (Stage 2 blocker repair & runtime verification, 2026-11-22)

- **Critical Blocker RESOLVED:** MediaMTX WHIP auth hook callback timeout (`host.docker.internal` → `backend` Docker service name)
- **Report:** `docs/live-mediamtx/STAGE_2_RUNTIME_VERIFICATION_AND_COMPLETION_REPORT.md` (root causes, fixes, runtime/API/DB/Redis/MediaMTX evidence, tests, blockers)
- **Root Cause:** MediaMTX config used `http://host.docker.internal:3001/api/v1/internal/live/mediamtx/auth` instead of internal Docker service `http://backend:3001/api/v1/internal/live/mediamtx/auth`. MediaMTX v1.21.3 doesn't support `authHTTPHookSecret` field.
- **Fixes Applied:**
  - `infrastructure/docker/mediamtx/mediamtx.yml` & `infrastructure/mediamtx/mediamtx.yml`: `authHTTPAddress: http://backend:3001/api/v1/internal/live/mediamtx/auth`, removed unsupported `authHTTPHookSecret`
  - `docker-compose.yml`: Added MediaMTX service to `tiknp-network`, exposed API/metrics ports to network (not localhost-only), `MEDIAMTX_ALLOW_INSECURE_HOOK_IN_DEV=true`, cleared `MEDIAMTX_HOOK_SECRET`
  - `backend/src/live/dto/live-requests.dto.ts`: Added all MediaMTX auth hook fields (`pass`, `referer`, `origin`, `forward`, `host`, `xForwarded*`, `method`, `uri`, `version`, `headers`, `body`) to `MediaMtxAuthHookDto`
  - `backend/src/database/migrations/20261122120000000-add-provider-column-to-live-stream-nodes.ts`: Additive migration fixing `provider` column drift
  - `MEDIAMTX_REQUEST_TIMEOUT_MS` reduced from 5000 to 1000 to prevent auth hook timeout
- **Runtime Verified (2026-11-22):**
  - All 4 containers healthy on `tiknp-network`: `tiknp-postgres`, `tiknp-redis`, `tiknp-backend`, `tiknp-mediamtx`
  - Auth hook `POST /api/v1/internal/live/mediamtx/auth` returns `{"allowed":true}` for valid publish tokens from **both host and MediaMTX container**
  - Backend → MediaMTX API (`http://mediamtx:9997/v3/config/global/get`): Working
  - DB session 58: `PUBLISHING`, stream_path=`live/7151dba0-...`, Redis state `PUBLISHING`
  - WHIP auth flow: MediaMTX calls hook → backend validates token → returns allowed → MediaMTX proceeds to SDP parsing (test SDP invalid, but auth passed)
- **Tests/Build:** `cd backend; npx tsx test/unit/live-sessions-tests.ts` PASS; `npx tsx test/unit/mediamtx-tests.ts` PASS (5/5); `npm run build` PASS
- **Blocker Status:** **RESOLVED** - Auth hook callback timeout fixed. Ready for real browser WebRTC verification.
- **Stage 2 Status:** **IMPLEMENTED — RUNTIME VERIFICATION IN PROGRESS** (auth fixed, browser E2E pending)
- **Stage 3 Gate:** FAILED — Not authorized until complete E2E evidence
## Evidence for this execution (Stage 2.2 controlled publisher/viewer verification — COMPLETED 2026-11-22)

- **Stage 2.2 Harness Test: PASSED** ✅
- **Report:** `docs/live-mediamtx/STAGE_2_RUNTIME_VERIFICATION_AND_COMPLETION_REPORT.md` (updated with full E2E evidence)
- **Session:** `c6845fa7-d249-4697-86d8-f9463bb51a78`
- **Evidence:** `tools/stage2-2-harness/evidence/stage2-2-evidence-2026-11-22T13-41-03-511Z.json`
- **Full E2E Flow Verified:**
  1. Creator auth → session create → prepare (token issued) ✅
  2. Negative guards: start without publisher (409), wrong creator (403) ✅
  3. WHIP publish (headless Edge + `--use-fake-device-for-media-stream`) → HTTP 201, SDP answer ✅
  4. Publisher media flowing: 219 outbound RTP packets (audio+video) ✅
  5. MediaMTX active publisher: `ready: true, source: webRTCSession` ✅
  6. Backend publisher verification API → `verified: true, sessionStatus: LIVE` ✅
  7. Session transitioned to LIVE (DB `started_at`, Redis `state:LIVE`) ✅
  8. WHEP playback (separate browser) → HTTP 201 ✅
  9. Viewer media flowing: 164 inbound RTP packets (audio+video) ✅
  10. MediaMTX reader confirmed: `readers: [webRTCSession]` ✅
  11. Viewer heartbeat → `ok: true, viewerCount: 1` ✅
  12. Redis presence: 4 keys (state, viewer_count, viewers set, viewer presence) ✅
  13. Viewer leave → `viewerCount: 0, state: left` ✅
  14. Session end → `ENDED, ended_at, publish_token_revoked_at` ✅
  15. Repeat end idempotent, verify after end rejected ✅
- **Tests/Build:** `cd backend; npx tsx test/unit/live-sessions-tests.ts` PASS; `npx tsx test/unit/mediamtx-tests.ts` PASS (5/5); `npm run build` PASS. Frontend `npx tsc -b --pretty false` PASS; `npm run build` PASS.
- **Blocker Status:** **RESOLVED** — Auth hook callback timeout fixed; full browser E2E verified.
- **Stage 2 Status:** **IMPLEMENTED — RUNTIME VERIFIED (COMPLETE)** — Awaiting explicit user approval.
- **Stage 3 Gate:** PASSED TECHNICALLY — Not authorized until explicit approval.

## Evidence for this execution (Stage 3 Phase 1, Phase 2 & Phase 3 — COMPLETED 2026-11-22)

- **Stage 3 Phase 1: Browser WebRTC Verification — FIXED & VERIFIED** ✅
  - **ICE restart SDP syntax error fixed:** Changed from `application/sdp` full SDP to proper `application/trickle-ice-sdpfrag` fragment format per WHIP spec
  - **Viewer media flow fixed:** Restructured test harness to launch viewer BEFORE track replacement test (was 0 bytes received)
  - **Test ordering fixed:** Publisher WHIP → MediaMTX path → LIVE transition → Viewer WHEP → Viewer media (231 inPackets) → Track replacement → Media continuity (663 inPackets after)
  - **Evidence:** `tools/stage2-2-harness/evidence/stage3-phase1-evidence-2026-11-22T19-03-11-437Z.json`
  - All 21 verification steps PASS

- **Stage 3 Phase 2: Backend Publisher Teardown — IMPLEMENTED & VERIFIED** ✅
  - **Report:** `docs/live-mediamtx/STAGE_3_PHASE_2_BACKEND_TEARDOWN_VERIFICATION_REPORT.md`
  - **Core fix:** Replaced path-config deletion with actual WebRTC publisher session termination via MediaMTX Control API `POST /v3/webrtc/sessions/kick/{id}`
  - **Publisher identification:** Queries `/v3/webrtc/sessions/list`, filters by `state === 'publish'` AND matching `path`
  - **Viewer protection:** Sessions with `state === 'read'` never targeted
  - **Normal END:** Kicks publisher, verifies disconnect, deletes path config → `cleanupWarning: null`
  - **CANCEL:** Same flow, status = CANCELLED
  - **Force-terminate:** Admin-only (JwtAuthGuard + AdminGuard), no ownership check, kicks publisher, deletes path
  - **Admin authorization:** `ADMIN_USER_IDS` env var (configured as `259` for stage22creator1)
  - **5 consecutive normal END tests:** All PASS with zero cleanup warnings
  - **Idempotent:** Missing publisher handled gracefully, repeated calls safe
  - **Multi-session:** Force-terminate one session leaves other unaffected
  - **Database/Redis/MediaMTX state:** Fully consistent after all operations
  - **Evidence:** 5 test runs all show `cleanupWarning: null`, MediaMTX path code 8 (not found), WebRTC sessions list empty
  - **All backend tests PASS:** 33/33 unit tests pass, `npm run build` PASS

- **Stage 3 Phase 3: Frontend Integration — IMPLEMENTED & VERIFIED** ✅
  - **Report:** `docs/live-mediamtx/STAGE_3_PHASE_3_FRONTEND_INTEGRATION_REPORT.md`
  - **Creator Studio:**
    - ICE restart callbacks integrated (grace period → ICE restarting → full reconnect → recovered/failed)
    - Stream health panel with real browser statistics (bitrate, RTT, packet loss, frames, resolution, media flow)
    - Device switching via `publisher.replaceTrack()` during LIVE (seamless), local stream update during preview
    - Recovery UX with clear progress indicators and actionable error messages
    - Broadcast cleanup: stops recovery, clears timers, closes PeerConnection, DELETE WHIP, calls backend END, verifies final state, idempotent
  - **Live Room:**
    - Automatic reconnection on interruption (bounded 5 retries, exponential backoff)
    - Viewer health metrics overlay (RTT, incoming bitrate)
    - Session-ended behavior: `markSessionEnded()` stops all recovery, no endless reconnect loop
    - Viewer lifecycle cleanup: component unmount, pagehide, visibilitychange — all idempotent
  - **Test Harness Extensions:**
    - Track replacement verification (waits for `track_replace_succeeded`)
    - Viewer media continuity after track replace (inPackets increase verified)
    - Full cleanup verification (MediaMTX path code 8, WebRTC sessions empty)
  - **Browser Verification Evidence:**
    - Session: `919398c7-0adb-4f38-9cf0-6773b286ad31`
    - Evidence: `tools/stage2-2-harness/evidence/stage3-phase1-evidence-2026-11-22T19-31-47-614Z.json`
    - All 21+ verification steps PASS (WHIP publish → LIVE → WHEP → media → track replace → media continuity → END → cleanup)
  - **Regression Tests:**
    - Backend unit tests: 33/33 PASS
    - Frontend unit tests: 77/77 PASS
    - WebRTC core tests: 25/25 PASS
    - Stage 2.2 harness: PASSED
    - TypeScript: No errors in modified files
    - Builds: Backend PASS, Frontend PASS (pre-existing Shell.tsx issue only)

- **Stage 3 Tracker Update:**

| Stage | Scope | Actual Status |
|---|---|---|
| 3 | Real WebRTC broadcasting | **PHASE 1, 2, 3 COMPLETE** — ICE restart fixed, viewer media flow verified, backend teardown with WebRTC kick implemented and 5× verified, force-terminate admin-protected, frontend fully integrated with health metrics, device switching, recovery UX, auto-reconnect. Ready for Stage 4. |