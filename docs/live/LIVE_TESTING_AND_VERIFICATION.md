# TikNP LIVE — Testing & Verification History

> **Historical vs current — read this first.** This document is a **dated, chronological record** of what each verification stage *claimed and evidenced at the time it ran*. It is **not** a statement of current readiness. Several later stages were re-assessed on **2026-11-27** and found **broken, partial, or untested**; where a later gate downgrades an earlier claim, the downgrade is called out inline and consolidated in `LIVE_REMAINING_GAPS.md`. **Do not read a historical PASS as a current PASS.** Failed ≠ passed; untested ≠ passed.

## Table of Contents
- [Scope and how to read this](#scope-and-how-to-read-this)
- [The verification harness (`tools/stage2-2-harness`)](#the-verification-harness-toolsstage2-2-harness)
- [How to reproduce](#how-to-reproduce)
- [Test signal anomalies](#test-signal-anomalies)
- [Chronological verification history](#chronological-verification-history)
  - [Stage 1 — build/tests PASS, runtime NOT VERIFIED](#stage-1--buildtests-pass-runtime-not-verified)
  - [Stage 2.2 — controlled publisher (blocked 2026-11-19, PASS 2026-11-22)](#stage-22--controlled-publisher-blocked-2026-11-19-pass-2026-11-22)
  - [Stage 2.3 — production integration (2026-11-19)](#stage-23--production-integration-2026-11-19)
  - [Stage 2.5 — security/access-control (2026-11-21, partial)](#stage-25--securityaccess-control-2026-11-21-partial)
  - [Stage 3 Phase 1 — WebRTC core reliability (2026-11-22)](#stage-3-phase-1--webrtc-core-reliability-2026-11-22)
  - [Stage 3 Phase 2 — backend teardown (2026-11-22)](#stage-3-phase-2--backend-teardown-2026-11-22)
  - [Stage 3 Phase 3 — frontend integration (2026-11-22; harness broken 2026-11-27)](#stage-3-phase-3--frontend-integration-2026-11-22-harness-broken-2026-11-27)
  - [Stage 4.1 — concurrent termination safety (2026-11-23)](#stage-41--concurrent-termination-safety-2026-11-23)
  - [Stage 4.2 — runtime recovery & cleanup (2026-11-23)](#stage-42--runtime-recovery--cleanup-2026-11-23)
  - [Stage 4 readiness gate (2026-11-27) — NOT APPROVED](#stage-4-readiness-gate-2026-11-27--not-approved)
- [Evidence file index (verbatim)](#evidence-file-index-verbatim)
- [Current status vs planned](#current-status-vs-planned)
- [Cross-links](#cross-links)

## Scope and how to read this

Consolidated testing/verification ledger for TikNP LIVE, drawn from the stage reports under `docs/live-mediamtx/` and `tools/stage2-2-harness/README.md`. Each section preserves the **evidence filename and date verbatim**. Where the **2026-11-27 Stage 4 Readiness Gate** (`STAGE_4_READINESS_GATE_REPORT.md`) re-examined an earlier result and changed its class, both the original claim and the reclassification are shown. Verification vocabulary (matching the source reports):

| Label | Meaning |
|---|---|
| **PASS (runtime)** | A real run produced timestamped evidence JSON satisfying the assertion. |
| **PASS (code verified only)** | Source/inspection confirms logic; no fresh runtime proof. |
| **PARTIAL** | Some evidence exists but does not fully prove the intended scenario. |
| **FAIL** | Required check did not pass / was invalid for the requirement. |
| **NOT TESTED** | No valid runtime evidence; scenario not exercised. |

## The verification harness (`tools/stage2-2-harness`)

All runtime evidence in this document was produced by the **test-only** harness at `tools/stage2-2-harness/`. It is **not production code** and is not part of Creator Studio or the production WebRTC UI.

| Aspect | Detail |
|---|---|
| Purpose | Isolated Stage 2/3/4 runtime evidence against real backend + MediaMTX v1.21.3; **not production code**. |
| Browser | **Headless Microsoft Edge** (`--headless=new`) with **synthetic fake-device media** (`--use-fake-ui-for-media-stream`, `--use-fake-device-for-media-stream`) to generate real WebRTC traffic. |
| Signaling | Real WHIP (`POST …/<path>/whip?token=…`) and WHEP (`…/whep`) against MediaMTX `:8889`; SDP offer/answer. |
| Orchestrator | `run.mjs` (Stage 2.2) drives a 38-step controlled flow: authenticated API calls, MediaMTX Control API inspection, PostgreSQL/Redis correlation, cleanup, sanitized evidence. |
| Stage 3 | `run-stage3.mjs` + `publisher-stage3.html` / `viewer-stage3.html`; helpers `lib/browser-manager.mjs`, `lib/live-api-client.mjs` (present but **not integrated**). |
| Stage 4 | `run-stage4-phase1.mjs` (concurrency A–J); `run-stage4-phase2.mjs` (recovery A–L); `run-stage4-recovery-browser.mjs` (**stub / reported nonexistent**). |
| Shared server | `harness-server.mjs` — WHIP/WHEP signaling test server. |
| Evidence | Sanitized JSON to `tools/stage2-2-harness/evidence/` with timestamps; tokens/secrets redacted; DB/Redis/MediaMTX state captured. |
| Safety | Real authenticated APIs + real MediaMTX; **does not** set session status directly in DB/Redis and **does not** log secrets. A session that never reaches genuine LIVE is recorded failed/incomplete, never as a pass. |

## How to reproduce

Prerequisites: Docker stack healthy (`tiknp-backend`, `tiknp-postgres`, `tiknp-redis`, `tiknp-mediamtx` v1.21.3) and test credentials supplied via env vars (never hardcoded).

```powershell
node tools/stage2-2-harness/run.mjs            # Stage 2.2 (38-step flow)
# Stage 3 requires credential env vars; refuses to run without them:
$env:TEST_CREATOR_USERNAME='<provided>'; $env:TEST_CREATOR_PASSWORD='<provided>'
$env:TEST_VIEWER_USERNAME='<provided>';  $env:TEST_VIEWER_PASSWORD='<provided>'
node tools/stage2-2-harness/run-stage3.mjs
node tools/stage2-2-harness/run-stage4-phase1.mjs   # Stage 4.1 (A–J)
node tools/stage2-2-harness/run-stage4-phase2.mjs   # Stage 4.2 (A–L)
```

Each run writes a timestamped sanitized JSON to `tools/stage2-2-harness/evidence/`. A run is PASS only when every required assertion is PASS with no FAIL/NOT_TESTED and cleanup leaves a terminal DB state.

> **Current caveat (2026-11-27):** `run-stage3.mjs` fails `node --check` (syntax error) and must be repaired before Stage 3 can be reproduced; `run-stage4-recovery-browser.mjs` is a stub. See `LIVE_REMAINING_GAPS.md`.

## Test signal anomalies

- **`live-sessions-tests.ts` prints PASS but exits 1.** `cd backend; npx tsx test/unit/live-sessions-tests.ts` prints `live-sessions-tests: PASS`, then exits code **1** with a `ForbiddenException: Not session owner` stack (reported at `backend/src/live/services/live-sessions.service.ts:351`) *after* the PASS line. Recorded as a **non-clean / suspicious pass** (2026-11-27 gate + Stage 3 recovery report); not a clean pass; unresolved.
- **`tsc --noEmit` deprecation signal.** `cd backend; npx tsc --noEmit` reports a pre-existing `TS5107` (`moduleResolution=node10` deprecated); no LIVE-feature TS errors in the tail — pre-existing, not a LIVE regression.
- **MediaMTX 404 on DELETE is benign.** Paths returning 404 on DELETE were already absent; cleanup is idempotent, confirmed by a subsequent GET returning code 8.

## Chronological verification history

### Stage 1 — build/tests PASS, runtime NOT VERIFIED

Stage 1 (and prior live-mediamtx reports) established the implementation baseline. Builds and unit tests passed; **runtime was not verified** end-to-end.

| Date | Check | Result | Notes |
|---|---|---|---|
| (Stage 1 baseline) | Backend/Frontend build | **PASS** | Compiles/builds clean. |
| (Stage 1 baseline) | Unit tests | **PASS** | `live-sessions-tests.ts`, `mediamtx-tests.ts` (5/5). |
| (Stage 1 baseline) | Runtime E2E (publish→LIVE→viewer) | **NOT VERIFIED** | No successful real media flow at this stage. |

### Stage 2.2 — controlled publisher (blocked 2026-11-19, PASS 2026-11-22)

The Stage 2.2 harness (`run.mjs`, 38-step controlled flow) first ran on **2026-11-19** and was **blocked**; it later **PASSED on 2026-11-22** after a Docker-networking fix.

**2026-11-19 — BLOCKED (WHIP auth timeout).** Real WHIP publish reached MediaMTX `:8889` but MediaMTX rejected it because its external HTTP auth callback to the backend timed out:

```
failed to authenticate: HTTP request failed:
Post "http://host.docker.internal:3001/api/v1/internal/live/mediamtx/auth":
context deadline exceeded (Client.Timeout exceeded while awaiting headers)
```

| Date | Step | Result | Evidence |
|---|---|---|---|
| 2026-11-19 | Protocol/config (v1.21.3 WHIP/WHEP/auth-hook) | **PASS** | Pinned v1.21.3 verified. |
| 2026-11-19 | Auth login / create / prepare / token issuance | **PASS** | Correct `live/<uuid>` paths; token redacted. |
| 2026-11-19 | Negative: start without publisher / wrong creator | **PASS (rejected)** | 409 / 403. |
| 2026-11-19 | Real browser WHIP publish | **FAIL (blocked)** | MediaMTX 401 auth timeout. |
| 2026-11-19 | Active publisher / positive LIVE / viewer E2E | **NOT OBSERVED** | Blocked by auth timeout. |
| 2026-11-19 | Failed-run evidence | recorded | `stage2-2-evidence-2026-11-19T17-10-22-742Z-failed.json` |

**2026-11-22 — PASS.** After changing `authHTTPAddress` to the Docker service name `http://backend:3001/...`, adding MediaMTX to `tiknp-network`, exposing API/metrics to the network, enabling dev hook bypass, and reducing the request timeout, the full flow passed.

- **Session:** `c6845fa7-d249-4697-86d8-f9463bb51a78`
- **Evidence:** `tools/stage2-2-harness/evidence/stage2-2-evidence-2026-11-22T13-41-03-511Z.json`

| # | Requirement | Result |
|---|---|---|
| 1–5 | Auth, create, prepare, negative start (no publisher / wrong creator) | **PASS** (409 / 403) |
| 6 | WHIP publish (headless Edge + fake devices) | **PASS** — HTTP 201, answerBytes=2680 |
| 7 | Publisher media flowing | **PASS** — outPackets 219, outBytes 68802 |
| 8 | MediaMTX active publisher | **PASS** — `ready: true, source: webRTCSession` |
| 9–11 | Backend verify → LIVE → DB LIVE | **PASS** — `verified: true`, `started_at` set |
| 12–14 | WHEP playback, viewer media, reader confirmed | **PASS** — inPackets 164, readers `[webRTCSession]` |
| 15–17 | Heartbeat, Redis presence (4 keys), leave | **PASS** — viewerCount 1→0 |
| 18–21 | End, cleanup, repeat-end idempotent, verify-after-end rejected | **PASS** — ENDED, token revoked, 409 |

### Stage 2.3 — production integration (2026-11-19)

Code-level verification of routes, auth, API contracts, socket wiring + minimal TS repair. **API integration verified; media E2E still blocked.**

| Date | Area | Result | Notes |
|---|---|---|---|
| 2026-11-19 | Routes (`/live`, `/live/studio` guarded, `/live/:id`) | **PASS (inspection)** | No mock LIVE data; real API/hooks. |
| 2026-11-19 | Auth integration (JWT, refresh, ProtectedRoute) | **PASS (inspection)** | Single-flight refresh; no second auth system. |
| 2026-11-19 | Creator/viewer API + Socket.IO wiring | **PASS (inspection)** | Ownership enforced server-side. |
| 2026-11-19 | Backend unit tests / build; frontend `tsc -b` / `vite build` | **PASS** | TS5107 deprecation only. |
| 2026-11-19 | Real media E2E | **BLOCKED** | Stage 2.2 auth-timeout blocker still open. |

Gate label recorded: **`STAGE 2.3 API INTEGRATION VERIFIED — MEDIA E2E STILL BLOCKED`**.

### Stage 2.5 — security/access-control (2026-11-21, partial)

Targeted hardening (UUID param validation, LIVE route rate-limit guards, visibility/follow/block/suspended checks). Unit tests/build pass; **no runtime security E2E**. Gate impact: **PARTIALLY VERIFIED**; Stage 2 still incomplete/unapproved; Stage 3 not authorized at that time.

| Date | Item | Result |
|---|---|---|
| 2026-11-21 | Security/access-control audit + hardening | **PARTIAL** |
| 2026-11-21 | Unit tests / build (`live-sessions-tests.ts`, `mediamtx-tests.ts` 5/5) | **PASS** |
| 2026-11-21 | Runtime security E2E | **NOT EXECUTED** |

### Stage 3 Phase 1 — WebRTC core reliability (2026-11-22)

Implemented connection-state management, WHIP ICE restart, WHEP recovery path, real `getStats()` health, safe `replaceTrack()`, bounded retries. **25/25 unit tests PASS**; browser runtime pending at report time (verified later in Phase 3).

| Date | Check | Result |
|---|---|---|
| 2026-11-22 | WebRTC core unit tests (`webrtc-core.test.ts`) | **PASS — 25/25** |
| 2026-11-22 | `tsc -b` / `npm run build` | **PASS** |

### Stage 3 Phase 2 — backend teardown (2026-11-22)

Replaced path-config deletion with real WebRTC publisher termination via MediaMTX Control API `POST /v3/webrtc/sessions/kick/{id}`; force-terminate admin-protected. **5× END PASS, zero cleanup warnings.** Publishers have `"state": "publish"`, viewers `"state": "read"` — only publishers are kicked.

| Date | Test | Result | Evidence |
|---|---|---|---|
| 2026-11-22 | Normal END ×5 consecutive | **PASS** — cleanupWarning null, path code 8, 0 WebRTC sessions | 5/5 runs |
| 2026-11-22 | CANCEL | **PASS** | CANCELLED, publisher kicked |
| 2026-11-22 | Force-terminate (admin) / non-admin 403 | **PASS** | 201 admin; 403 non-admin |
| 2026-11-22 | Missing publisher (idempotent) / multiple sessions | **PASS** | No spurious kicks |

### Stage 3 Phase 3 — frontend integration (2026-11-22; harness broken 2026-11-27)

Integrated Phase 1/2 into Creator Studio + Live Room. **21-step browser PASS** on 2026-11-22. The harness was **later found broken on 2026-11-27**.

- **Session:** `919398c7-0adb-4f38-9cf0-6773b286ad31`
- **Evidence:** `tools/stage2-2-harness/evidence/stage3-phase1-evidence-2026-11-22T19-31-47-614Z.json`

| # | Step | Result |
|---|---|---|
| 1–3 | Auth/create/prepare; negative start; wrong creator | **PASS** (409 / 403) |
| 4–8 | WHIP 201; publisher RTP; MediaMTX active; backend verify; DB LIVE | **PASS** |
| 9–13 | WHEP 201; reader; viewer RTP; heartbeat; Redis presence (4 keys) | **PASS** |
| 14–15 | Track replacement; viewer RTP continues (231→663 / 424 inPackets) | **PASS** |
| 16–21 | Leave; END; path code 8; 0 sessions; repeat END; verify-after-end rejected | **PASS** |

**2026-11-27 — harness BROKEN.** `node --check tools/stage2-2-harness/run-stage3.mjs` → **FAIL** (`SyntaxError: Unexpected token '}'` at `run-stage3.mjs:5`). Stage 3 browser E2E was **not rerun**; historical 2026-11-22 evidence remains valid as *historical* but the harness is currently non-executable. Latest preserved Stage 3 evidence: `stage3-phase1-evidence-2026-11-23T00-08-41-333Z.json`.

### Stage 4.1 — concurrent termination safety (2026-11-23)

Concurrent termination/dedup scenarios A–J. **9/10 PASS; Test C FAIL** (infrastructure, but invalid for the requirement).

- **Evidence:** `tools/stage2-2-harness/evidence/stage4-phase1-evidence-2026-11-22T23-59-48-697Z.json`
- **Admin user:** `stage22creator1` (ID 259)

| Test | Scenario | Result | Session | Final |
|---|---|---|---|---|
| A | END vs force-terminate | **PASS** | `085710a4-ed5f-41c1-86a4-47933de715fe` | ENDED |
| B | CANCEL vs force-terminate | **PASS** | `4e86ac2f-642d-4722-b29a-6894ce9d96d4` | CANCELLED |
| C | 10× Duplicate END | **FAIL** | `c9ae351d-0600-4caa-a230-17b533a79786` (never reached LIVE) | n/a |
| D | 10× Duplicate CANCEL | **PASS** | `0f3103a6-53a9-4f88-b54c-3387d35b6874` | CANCELLED |
| E | Sequential END → CANCEL | **PASS** | `e66d3580-a2c7-4ca6-9438-0a2eebb7db78` | ENDED |
| F | Single force-terminate | **PASS** | `3df20483-461c-4050-b264-74705715ab6f` | ENDED |
| G | Viewer LEAVE → creator END | **PASS** | `721c8953-8ac5-43f3-9314-b09f81770557` | ENDED |
| H | 2× Duplicate force-terminate | **PASS** | `3b95cbd8-d8af-4961-b6c6-504b61119af1` | ENDED |
| I | END with cleanup-warning check | **PASS** | `13dc063f-f946-414a-a492-f1c9aa2ac43a` | ENDED |
| J | END with version check | **PASS** | `05b73614-60e7-478a-ae89-39a589dccdcc` | ENDED |

**Test C detail (why it is not a pass):** publisher WHIP returned 201 but `verifyPublisherAndGoLive` timed out (`verified=false`, `verification.known=true`, `verification.publishing=false`); the session never reached genuine LIVE, so the 10 concurrent END requests were never fired as a valid LIVE-session test. The 2026-11-27 gate further notes `run-stage4-phase1.mjs` used `Promise.all()` (not the required `Promise.allSettled()`) and reclassifies Test C as **FAIL** for the required runtime proof.

### Stage 4.2 — runtime recovery & cleanup (2026-11-23)

Recovery/cleanup scenarios A–L. The Stage 4.2 report claimed **A/I NOT TESTED; B–H/J–L PASS**. The 2026-11-27 gate re-examined the cited evidence and **downgraded several to PARTIAL** and found the primary A–I evidence file **missing**.

- **Cited A–I evidence (MISSING per gate):** `tools/stage2-2-harness/evidence/stage4-phase2-evidence-2026-11-23T15-56-49-993Z.json`
- **J–L evidence (present):** `tools/stage2-2-harness/evidence/stage4-phase2-evidence-2026-11-23T16-07-53-775Z.json`
- **Nearby inspected:** `stage4-phase2-evidence-2026-11-23T15-29-05-404Z.json` (A PASS LIVE→LIVE, B FAIL `fetch failed`); `stage4-phase2-evidence-2026-11-23T15-30-38-156Z.json` (two B entries PASS but PREPARING→PREPARING, code 8, version 3)

| Scenario | Report claim (2026-11-23) | Gate reclassification (2026-11-27) |
|---|---|---|
| A — real publisher across restart | **NOT TESTED** | **NOT TESTED** (no real WHIP publisher) |
| B — stale PUBLISHING, no publisher | PASS | **PARTIAL** (evidence shows PREPARING→PREPARING, not stale PUBLISHING) |
| C — INTERRUPTED session | PASS | **PARTIAL / code-verified only** (cited file missing) |
| D — stuck ENDING | PASS | **PARTIAL / code-verified only** (cited file missing) |
| E — PG=ENDED, Redis=LIVE | PASS | **PARTIAL / code-verified only** (cited file missing) |
| F — Redis=ENDED, orphaned path | PASS | **PARTIAL / code-verified only** (cited file missing) |
| G — MediaMTX unavailable | PASS | **PARTIAL / code-verified only** (cited file missing) |
| H — Redis unavailable | PASS | **PARTIAL / code-verified only** (cited file missing) |
| I — real viewer presence/count | **NOT TESTED** | **NOT TESTED** (viewer_count null) |
| J — repeated recovery/idempotency | PASS | **PARTIAL** (two restarts same state; no concurrent/optimistic-lock conflict proof) |
| K — late publisher/auth callback | PASS | **PARTIAL** (`lateVerifyStatus=201` only) |
| L — revoked token reuse rejected | PASS | **PARTIAL** (`tokenRevoked=true` only; reuse rejection not tested) |

Root-cause note: backend health returned `ok` before `recoverRuntimeState()` completed; fixed by polling Docker logs for `LIVE recovery:` before issuing requests (recovery ~25–50s after restart).

### Stage 4 readiness gate (2026-11-27) — NOT APPROVED

Read-only readiness assessment at HEAD `d22f455`. **Gate decision: NOT APPROVED — Stage 4.3 must not start.**

| Area | Classification |
|---|---|
| Stage 3 `run-stage3.mjs` restoration | **FAIL** (syntax error) |
| Stage 3 browser E2E (fresh) | **NOT TESTED** |
| Stage 4.1 Tests A,B,D–J (historical) | **PASS — runtime evidence exists** |
| Stage 4.1 Test C required gate | **FAIL** |
| Stage 4.2 Scenario A / I | **NOT TESTED** |
| Stage 4.2 Scenario B / J / K / L | **PARTIAL** |
| Stage 4.2 Scenarios C–H | **PARTIAL** (cited evidence missing) |
| Security: hardcoded credentials | **FAIL** |
| Security: MediaMTX 9997/9998 host exposure | **FAIL** (dev) |
| Security: credential rotation confirmed | **FAIL / NOT CONFIRMED** |

## Evidence file index (verbatim)

| Stage | Evidence filename | Date | Status |
|---|---|---|---|
| 2.2 | `stage2-2-evidence-2026-11-19T17-10-22-742Z-failed.json` | 2026-11-19 | BLOCKED (failed run) |
| 2.2 | `stage2-2-evidence-2026-11-22T13-41-03-511Z.json` | 2026-11-22 | PASS (session `c6845fa7-d249-4697-86d8-f9463bb51a78`) |
| 3 (Phase 3) | `stage3-phase1-evidence-2026-11-22T19-31-47-614Z.json` | 2026-11-22 | PASS (session `919398c7-0adb-4f38-9cf0-6773b286ad31`) |
| 3 (latest preserved) | `stage3-phase1-evidence-2026-11-23T00-08-41-333Z.json` | 2026-11-23 | Historical PASS; harness now broken |
| 4.1 | `stage4-phase1-evidence-2026-11-22T23-59-48-697Z.json` | 2026-11-22 | 9/10 (Test C FAIL) |
| 4.2 | `stage4-phase2-evidence-2026-11-23T15-29-05-404Z.json` | 2026-11-23 | A PASS, B FAIL (`fetch failed`) |
| 4.2 | `stage4-phase2-evidence-2026-11-23T15-30-38-156Z.json` | 2026-11-23 | B×2 PASS but PREPARING→PREPARING |
| 4.2 | `stage4-phase2-evidence-2026-11-23T15-56-49-993Z.json` | 2026-11-23 | **CITED A–I — MISSING (integrity gap)** |
| 4.2 | `stage4-phase2-evidence-2026-11-23T16-07-53-775Z.json` | 2026-11-23 | J/K/L present (PARTIAL) |

## Current status vs planned

**Status banner: Stage 4 NOT APPROVED — not production-ready.** This file records history; current blockers live in `LIVE_REMAINING_GAPS.md`.

- **Runtime-verified (historical, valid at time of run):** Stage 2.2 (2026-11-22), Stage 3 Phase 2/3 (2026-11-22), Stage 4.1 A/B/D–J (2026-11-22).
- **Currently broken / not reproducible:** Stage 3 harness (`run-stage3.mjs` syntax FAIL, 2026-11-27); Stage 4 recovery browser harness (stub/nonexistent).
- **Not tested / failed:** Stage 4.1 Test C; Stage 4.2 Scenarios A and I; 100k-viewer load; WHEP ICE restart; Safari `replaceTrack`.
- **Planned (design only / not implemented):** HLS player, gifts/moderation/analytics/viewer-list UI, CDN, multi-node, TURN/TLS.

## Cross-links

`LIVE_OVERVIEW.md`, `LIVE_RECOVERY_AND_RELIABILITY.md`, `LIVE_SECURITY.md`, `LIVE_TESTING_AND_VERIFICATION.md` (this file), `LIVE_REMAINING_GAPS.md`, `../quality/KNOWN_ISSUES.md`.