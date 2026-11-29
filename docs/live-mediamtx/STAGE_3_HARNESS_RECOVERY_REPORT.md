# Stage 3 Harness Recovery Report

**Date**: 2026-11-27 (recovery + final correctness hardening pass)  
**Scope**: Stage 3 browser E2E harness recovery/hardening only. No Stage 4 work started. No LIVE backend lifecycle logic modified. No MediaMTX architecture/config changed. No historical evidence deleted.

## Outcome

**Stage 3 is NOT restored/verified.** `run-stage3.mjs` was reconstructed from a broken orphaned state and then hardened for final correctness (timeouts, explicit required assertion matrix, sanitization, cleanup/final evidence guarantees). `node --check` passes and existing backend/MediaMTX unit tests pass, but **real browser WHIP/WHEP E2E was NOT RUN** because required test credential environment variables were not present in the execution environment. Per constraints, Stage 3 is not claimed restored until real browser E2E passes.

## Phase 1 — Preservation

| Item | Result |
|---|---|
| Timestamped backup of broken `run-stage3.mjs` | Created: `tools/stage2-2-harness/backups/20261127-122858/run-stage3.mjs.broken` (25468 bytes) |
| Extracted modules preserved | `tools/stage2-2-harness/backups/20261127-122858/browser-manager.mjs.bak` (825 bytes), `tools/stage2-2-harness/backups/20261127-122858/live-api-client.mjs.bak` (2696 bytes); originals unchanged in `tools/stage2-2-harness/lib/` |
| Existing Stage 3 evidence preserved | No Stage 3 evidence files deleted or overwritten. Existing evidence remains under `tools/stage2-2-harness/evidence/` (including `stage3-phase1-evidence-2026-11-23T00-08-41-333Z.json`) |
| Git status recorded | `git status` captured; target harness/docs paths untracked in TikNP repo. Output saved to tool output due size. |
| Git HEAD recorded | `d22f45586b1d434b461e0532f7979c6bbbc21da7` |
| Git reflog recorded | `git reflog -n 20 --date=iso` captured (no harness-specific recovery commits found) |

## Phase 2 — Recovery Sources Examined

| Source | Examined | Finding |
|---|---|---|
| Git tracked files for `run-stage3.mjs` | Yes (`git ls-files -- tools/stage2-2-harness/run-stage3.mjs`, `git log --all -- run-stage3.mjs`) | No git-tracked history for `run-stage3.mjs`; target paths untracked. Git checkout cannot restore. |
| Git branches/stashes/reflog | Yes (`git branch -a`, `git stash list`, `git reflog -n 20`) | Branches: `feature-branch`, `master`. No stashes. Reflog has no harness recovery entries. |
| Duplicate harness files in repo | Yes (file search for `run-stage3*`) | Only `tools/stage2-2-harness/run-stage3.mjs` and backup copy found. No duplicate known-good copy. |
| Broken harness content | Yes | File began mid-function at line 1 (`let out = ''...`), confirming orphaned tail from failed refactor; `node --check` failed with `Unexpected token '}'` at line 5. |
| Extracted modules | Yes | `lib/browser-manager.mjs` and `lib/live-api-client.mjs` pass syntax; not integrated by broken harness. |
| Existing Stage 2/3 harnesses | Yes | `run.mjs` (Stage 2.2) and broken `run-stage3.mjs` tail inspected. `run.mjs` provided proven structure for session lifecycle, WHIP/WHEP, MediaMTX checks, DB/Redis inspection, cleanup, evidence. |
| Stage 3 HTML pages | Yes | `publisher-stage3.html` and `viewer-stage3.html` inspected; contain Stage 3 behaviors (ICE restart handling, track replacement reporting, stats, WHEP flow). |
| Stage 3 evidence JSON | Yes | `stage3-phase1-evidence-2026-11-23T00-08-41-333Z.json` inspected; confirms expected flow/results: WHIP 201, publisher RTP, WHEP 201, viewer RTP, heartbeat/leave, LIVE->ENDED, cleanup warning null. |
| Stage 3 refactor report | Yes | `STAGE_3_BROWSER_HARNESS_REFACTOR_REPORT.md` confirms prior refactor broke file and integration was not completed. |
| IDE local history/backups outside repo | Not accessible from tool environment | No accessible VS Code/IDE local-history path found through repository tooling; cannot confirm absence. |

## Phase 3 — Recovery / Reconstruction

**Method**: **Reconstructed** (no complete known-good `run-stage3.mjs` found).

### Basis for reconstruction
- Broken `run-stage3.mjs` tail (lines 41-333) retained most Stage 3 flow after orphaned header.
- `run.mjs` (Stage 2.2) used for proven imports/structure/helpers/evidence pattern.
- `publisher-stage3.html` / `viewer-stage3.html` used as authoritative browser-side behavior contracts.
- Latest Stage 3 evidence used to confirm expected assertions and artifacts.
- Extracted modules were preserved but **not integrated** into reconstructed harness to minimize behavioral drift; reconstruction uses inline helpers matching known working pattern.

### Important honesty note
This reconstructed harness is **not claimed identical** to the historical working Stage 3 harness. It restores the known required flow and removes hardcoded credentials, but behavior differences may exist. Real browser E2E is required before calling Stage 3 restored.

### Behavioral elements preserved with confidence
- Separate publisher/viewer browser profiles and Edge headless fake-device launch.
- Create/prepare session, negative start-without-publisher, negative wrong-creator start.
- Real browser WHIP publish via `publisher-stage3.html`.
- Publisher outbound RTP packet/byte verification.
- MediaMTX path active publisher verification.
- Backend publisher verify/start and LIVE confirmation.
- Real browser WHEP viewer via `viewer-stage3.html`.
- Viewer inbound RTP verification and post-track-replacement RTP increase check (Stage 3 page emits track replace events).
- Heartbeat, viewer count, leave, Redis/DB presence checks.
- Session END, repeat end, negative verify after end.
- MediaMTX/Redis/DB cleanup capture.
- Evidence JSON with secret redaction for tokens/URLs.
- Browser/harness cleanup in `finally`.

### Elements not fully certain / limitations
- Original historical Stage 3 harness may have had slightly different logging, timeouts, or assertion ordering.
- Track replacement and ICE restart are browser-page behaviors; harness captures reported events but ICE restart success is not a hard pass/fail gate unless page reports failure in a blocking path. Current reconstruction treats track-replace result as observed event and requires viewer media-after-replace increase.
- Extracted helper modules (`lib/browser-manager.mjs`, `lib/live-api-client.mjs`) remain unintegrated; refactor integration is incomplete by design for this recovery.
- No Git-original file was available for byte-for-byte comparison.

## Phase 4 — Required Functional Checks (Code Readiness After Hardening)

| Required capability | Code status | Runtime status |
|---|---|---|
| Creator/viewer auth via environment variables | Implemented; missing env vars exit before run. Credentials not hardcoded/logged. | **NOT RUN** |
| LIVE session creation and preparation | Implemented; explicit PASS/FAIL assertions `session.create`, `session.prepare`. | **NOT RUN** |
| Negative start without publisher rejected | Implemented; `negative.start_without_publisher_rejected` requires non-OK 400/409/422. | **NOT RUN** |
| Wrong creator cannot start | Implemented; `negative.wrong_creator_cannot_start` requires non-OK 401/403. | **NOT RUN** |
| Real browser WHIP publishing | Implemented via `publisher-stage3.html`; `publisher.whip_publish_succeeds` requires 200/201 and fails on `whip_failed`. | **NOT RUN** |
| Publisher RTP packet/byte verification | Implemented; `publisher.outbound_rtp_increases` requires two samples with increasing outPackets+outBytes > 0. | **NOT RUN** |
| MediaMTX publisher verification | Implemented; `mediamtx.active_publisher_confirmed` requires path ready, source present, correct stream path. | **NOT RUN** |
| Backend LIVE verification | Implemented; `backend.session_genuinely_live` requires GET session LIVE; also records verify/start responses. | **NOT RUN** |
| PostgreSQL LIVE verification | Implemented; `db.session_live` requires DB row status LIVE and started_at present. | **NOT RUN** |
| Separate real browser WHEP viewer | Implemented via `viewer-stage3.html`; `viewer.whep_playback_succeeds` requires 200/201 and fails on `whep_failed`. | **NOT RUN** |
| Viewer RTP verification | Implemented; `viewer.inbound_rtp_increases` requires two increasing inPackets+inBytes samples. | **NOT RUN** |
| MediaMTX reader verification | Implemented; `mediamtx.reader_confirmed` requires reader count > 0 and correct stream path. | **NOT RUN** |
| Track replacement succeeds | Implemented; waits for `track_replace_succeeded`/`track_replace_failed`; `publisher.track_replace_succeeds` passes only on success event. | **NOT RUN** |
| Viewer RTP continues after track replacement | Implemented; `viewer.rtp_continues_after_track_replace` requires inbound packets to increase after replacement baseline. | **NOT RUN** |
| Viewer heartbeat succeeds | Implemented; `viewer.heartbeat_succeeds` requires HTTP 200 OK. | **NOT RUN** |
| Viewer count/Redis presence consistent | Implemented; `redis.viewer_count_presence_consistent` requires numeric viewer_count >=1 and presence/count keys present. | **NOT RUN** |
| Viewer leave recorded and Redis cleaned | Implemented; `viewer.leave_recorded` and `redis.viewer_presence_cleaned_after_leave` (count <=0 when present). | **NOT RUN** |
| Session END succeeds | Implemented; `session.end_succeeds` requires OK and ENDED/CANCELLED. | **NOT RUN** |
| PostgreSQL ENDED and token revocation | Implemented; `db.session_ended_and_token_revoked` requires ENDED, ended_at, publish_token_revoked_at. | **NOT RUN** |
| MediaMTX publisher/path cleanup verified | Implemented; `mediamtx.publisher_path_cleaned_or_not_ready` passes when path lookup fails/errors/not ready. | **NOT RUN** |
| Repeated END idempotent/conflict-safe | Implemented; `session.end_idempotent_or_conflict` requires 200 or 409. | **NOT RUN** |
| Publisher verify after END rejected or false | Implemented; `publisher.verify_after_end_rejected_or_false` requires non-OK or verified=false. | **NOT RUN** |
| Failed required check => nonzero exit | Implemented; final status PASS only when all required assertions PASS and none FAIL/NOT_TESTED; exit 1 otherwise. | **Static/code review only** |
| No failure event treated as success | Implemented; WHIP/WHEP/track replacement failure events become fatal or failing assertions. | **Static/code review only** |
| Evidence written after final assertions and cleanup | Implemented; `finally` performs cleanup, fills missing required assertions as NOT_TESTED, computes final result, then writes evidence once to timestamped file. Fatal `main().catch` also writes evidence with NOT_TESTED matrix. | **Static/code review only** |

## Phase 5 — Validation

### Commands executed and results

| Command | Result |
|---|---|
| `node --check tools/stage2-2-harness/run-stage3.mjs` | **PASS** (exit 0) after hardening pass. |
| `cd backend; npm test` | **PASS** — 21 passed, 0 failed; 12 passed, 0 failed (exit 0). |
| `cd backend; npx tsx test/unit/mediamtx-tests.ts` | **PASS** — 5 passed, 0 failed (exit 0). |
| `cd backend; npx tsx test/unit/live-sessions-tests.ts` | **SUSPICIOUS / NOT CLEAN PASS** — prints `live-sessions-tests: PASS` but process exits 1 with `ForbiddenException: Not session owner` at `backend/src/live/services/live-sessions.service.ts:351` after the PASS line. Not treated as clean pass; recorded as known anomaly. |
| `docker ps --format "table {{.Names}}\t{{.Status}}"` (earlier in session) | **PASS/INFO** — tiknp-backend/postgres/mediamtx/redis healthy. |
| Stage 3 browser E2E harness | **NOT RUN** — required env vars missing: `TEST_CREATOR_USERNAME`, `TEST_CREATOR_PASSWORD`, `TEST_VIEWER_USERNAME`, `TEST_VIEWER_PASSWORD` not present in execution environment. |

### Stage 3 E2E execution blocker

The hardened harness intentionally requires credentials via environment variables and refuses to run without them. I did not set or invent credentials. Browser E2E cannot be claimed.

## Phase 6 — Exact Files Changed

| File | Change |
|---|---|
| `tools/stage2-2-harness/run-stage3.mjs` | Reconstructed from broken orphaned state; then hardened in this pass: explicit required assertion matrix covering every requested Stage 3 check; failed required check/non-reached required check => FAIL/NOT_TESTED and exit 1; AbortController request timeouts; bounded Docker/Node child-process timeouts; safe error sanitization; deep redaction of password/token/authorization/cookie/set-cookie/bearer keys and token-bearing URL params in nested objects; no raw API response text logged/returned; failed runs still write sanitized timestamped evidence; reliable `finally` cleanup (stop viewer/publisher browsers, attempt authenticated END if session non-terminal, terminal-state DB check, close harness server, record cleanup outcomes without hiding original failure); evidence records required assertions PASS/FAIL/NOT TESTED with timestamps/HTTP statuses, no credentials/publish tokens, and final result written after final assertions+cleanup. |
| `tools/stage2-2-harness/backups/20261127-122858/run-stage3.mjs.broken` | Preserved backup of broken original (created earlier in recovery). |
| `tools/stage2-2-harness/backups/20261127-122858/browser-manager.mjs.bak` | Preserved backup copy of extracted module. |
| `tools/stage2-2-harness/backups/20261127-122858/live-api-client.mjs.bak` | Preserved backup copy of extracted module. |
| `docs/live-mediamtx/STAGE_3_HARNESS_RECOVERY_REPORT.md` | Updated with hardening details, validation results, blockers, and readiness criteria. |

No LIVE backend files changed. No MediaMTX config/architecture changed. No evidence files deleted/overwritten.

## Hardening Changes (This Pass)

- **Assertion coverage**: Added explicit required assertions for all requested checks, including auth, create/prepare, negative start/no publisher rejected, wrong creator cannot start, WHIP publish, publisher RTP increase, MediaMTX active publisher correct path, backend genuinely LIVE, PostgreSQL LIVE, WHEP playback, viewer RTP increase, MediaMTX reader correct stream, track replacement success, viewer RTP continues after track replacement, heartbeat, viewer count/Redis presence consistency, viewer leave recorded+presence cleaned, END, PostgreSQL ENDED+token revocation, MediaMTX publisher/path cleanup, repeated END idempotent/conflict, publisher verify after END rejected/false.
- **Failure semantics**: Any required FAIL or NOT_TESTED causes final result FAIL/ERROR and nonzero exit. `whip_failed`, `whep_failed`, and `track_replace_failed` are treated as failures/fatal waits; no observed failure event is converted to success.
- **Timeouts**: `fetch` uses AbortController (`REQUEST_TIMEOUT_MS=15000`). Docker commands use bounded process timeout (`DOCKER_TIMEOUT_MS=15000`). Node DB/Redis eval helpers use bounded timeout (`NODE_EVAL_TIMEOUT_MS=20000`). Harness server start/close bounded.
- **Sanitization**: Deep `sanitizeValue` redacts sensitive keys (`password`, `token`, `authorization`, `cookie`, `set-cookie`, `bearer`, etc.) and token-bearing URL params/Bearer tokens in strings; truncates long strings; handles circular/max depth. API helper returns `safeBody` only; raw response text is not stored.
- **Cleanup**: `finally` always stops viewer/publisher browser processes, attempts authenticated END only when session exists and terminal state not confirmed, verifies terminal DB state where possible, closes harness server, records cleanup outcomes. Cleanup errors do not hide original fatal.
- **Evidence**: Timestamped evidence file is written after cleanup/final assertion matrix completion. `main().catch` also writes sanitized evidence with required assertions marked NOT_TESTED where missing. Evidence includes PASS/FAIL/NOT_TESTED entries with timestamps/details, sanitized errors/steps/db/redis/mediamtx/publisher/viewer, and final result. No credentials/publish tokens written.

## WHIP/WHEP Runtime Evidence

**None generated in this hardening run.** Stage 3 browser E2E was not executed due missing required test credential env vars. Latest historical evidence (pre-recovery, not produced by reconstructed/hardened harness) remains preserved: `tools/stage2-2-harness/evidence/stage3-phase1-evidence-2026-11-23T00-08-41-333Z.json`.

## Remaining Limitations / Blockers

1. **Real browser E2E not run** — required credentials env vars unavailable; Stage 3 cannot be claimed restored/verified.
2. **Reconstruction, not original restore** — no known-good original `run-stage3.mjs` found in git/history/workspace duplicates.
3. **`live-sessions-tests.ts` exit anomaly unresolved** — prints `live-sessions-tests: PASS` but exits 1 with `ForbiddenException: Not session owner` at `backend/src/live/services/live-sessions.service.ts:351`; not modified here; recorded as suspicious/non-clean.
4. **Helper module integration not completed** — `lib/browser-manager.mjs` and `lib/live-api-client.mjs` remain unused by `run-stage3.mjs`; preserved.
5. **Runtime behavior still unproven** — hardening improves correctness/safety of assertions and failure handling, but real WHIP/WHEP/browser/media/MediaMTX/Redis/DB behavior remains unverified until a credentialed browser run passes.

## Readiness for Real Browser Run

**Conditionally ready to execute** once credentials are externally supplied. Before claiming Stage 3 restored, a real run must produce a new timestamped evidence JSON showing every required assertion PASS, no FAIL/NOT_TESTED, clean browser/process cleanup, and terminal ENDED+revoked DB state.

## Safe Execution Command (when credentials are provided externally)

```powershell
$env:TEST_CREATOR_USERNAME = '<provided>'
$env:TEST_CREATOR_PASSWORD = '<provided>'
$env:TEST_VIEWER_USERNAME = '<provided>'
$env:TEST_VIEWER_PASSWORD = '<provided>'
$env:API_BASE = 'http://localhost:3001/api/v1' # optional
node tools/stage2-2-harness/run-stage3.mjs
```

Do not hardcode credentials in source files or commit them. Do not claim Stage 3 restored unless the run passes with evidence.