# LIVE Recovery & Reliability

**Project:** TikNP LIVE  
**Scope:** Session state machine, Redis presence, recovery, teardown, concurrency, Stage 4.1/4.2 findings, autoscaling  
**Canonical status source:** `docs/live-mediamtx/STAGE_4_READINESS_GATE_REPORT.md` (2026-11-27) — **Stage 4 NOT APPROVED, not production-ready**  
**MediaMTX:** v1.21.3 (WHIP/WHEP)  
**Backend:** NestJS control plane; Postgres authoritative; Redis presence  

---

## Table of Contents

1. [Current status vs planned](#current-status-vs-planned)
2. [Session state machine](#session-state-machine)
3. [Redis presence](#redis-presence)
4. [Recovery: recoverRuntimeState](#recovery-recoverruntimestate)
5. [Recovery lock](#recovery-lock)
6. [Stuck-ENDING completion](#stuck-ending-completion)
7. [MediaMTX/Redis health gating](#mediamtx-redis-health-gating)
8. [Orphan cleanup](#orphan-cleanup)
9. [Viewer reconciliation](#viewer-reconciliation)
10. [7 authority rules](#7-authority-rules)
11. [Publisher teardown via /v3/webrtc/sessions/kick/{id}](#publisher-teardown-via-v3webrtc-sessionskick-id)
12. [Stage 4.1 concurrency audit (33 findings)](#stage-41-concurrency-audit-33-findings)
13. [Stage 4.2 recovery (CG-1..5, 45 findings)](#stage-42-recovery-cg-1-5-45-findings)
14. [Autoscaling design](#autoscaling-design)
15. [Cross-references](#cross-references)
16. [Unknowns](#unknowns)

---

## Current status vs planned

| Area | Current status (canonical, 2026-11-27) | Planned |
|------|----------------------------------------|---------|
| Session state machine | Implemented in code (`live.enums.ts`, `LiveSessionsService`); transitions verified unit-level; runtime LIVE-path partially verified (Stage 2.2 blocker 2026-11-19, PASS 2026-11-22 per `STAGE_2_RUNTIME_VERIFICATION_AND_COMPLETION_REPORT.md`) | Full multi-node runtime verification |
| Redis presence | Implemented; TTL-based; viewer count derived; not multi-instance/load verified | Cluster/sentinel HA, distributed counters |
| recoverRuntimeState | Implemented (`OnModuleInit`, single-pass); ENDING excluded (bug); no periodic job | Periodic reconciliation job, lock |
| Recovery lock | Implemented (in-memory flag, `STAGE_4_2_IMPLEMENTATION_REPORT.md` 2026-11-23) | Cross-process/distributed lock |
| Stuck-ENDING completion | Implemented in Phase 2 (CG-1 fix); runtime evidence cited but evidence file missing (`stage4-phase2-evidence-2026-11-23T15-56-49-993Z.json`) | Real browser-backed recovery E2E |
| MediaMTX/Redis health gating | Implemented (health check before recovery; Redis ping skips Redis on unavailability); not runtime tested under outage | Deferral + retry/backoff (D4 not implemented) |
| Orphan cleanup | Implemented for terminal sessions (MediaMTX path scan, kick, token revoke, Redis cleanup, CG-2 fix) | Global path/key scan, node assignment release |
| Viewer reconciliation | Code-implemented (C4); Scenario I NOT TESTED (no real WHEP viewer) | Real viewer presence/count E2E |
| Stage 4.1 concurrency | 9/10 tests PASS; Test C FAIL (infrastructure, not concurrency) | Re-run Test C with real WHIP publisher |
| Stage 4.2 recovery | CG-1..5 implemented; 45 findings reconciled; A/I NOT TESTED; D4 (retry/backoff) and I3 (node health check) remain FAIL | Browser recovery harness + A/I verification |
| Autoscaling | Design only (`docs/live-infrastructure/LIVE_AUTOSCALING_DESIGN.md`); no controller/HPA/Karpenter implemented | Deferred to approved stages |

> "COMPLETE"/"ALL GATES PASSED" claims from `STAGE_4_BASELINE_AUDIT.md` (2026-11-22) are **superseded history**. The 2026-11-27 readiness gate is canonical: **Stage 4 NOT APPROVED**.

---

## Session state machine

Source: `backend/src/live/enums/live.enums.ts` and `backend/src/live/services/live-sessions.service.ts` (`STAGE_2_SESSION_MANAGEMENT_IMPLEMENTATION_REPORT.md`, 2026-11-16; `STAGE_4_2_RECOVERY_AUDIT.md`, 2026-11-23).

### States

| State | Meaning | Terminal? | Recovery action |
|-------|---------|-----------|-----------------|
| CREATED | Session record exists, not publishing | No | Not queried by recovery (NOT TESTED) |
| PREPARING | Publish credentials issued, ingest not confirmed | No | Checks MediaMTX publishing |
| PUBLISHING | Ingest confirmed active | No | Checks MediaMTX publishing |
| LIVE | Ingest verified active, session not ended | No | If MediaMTX not publishing → INTERRUPTED |
| INTERRUPTED | Previously live, ingest/health lost within grace | No | If MediaMTX publishing → LIVE |
| ENDING | Stop requested/in progress | No | **Skipped by recovery** (bug CG-1); stuck ENDING never recovered |
| ENDED | Clean termination with final stats | Yes | Skip — never resurrect |
| CANCELLED | Force cleanup | Yes | Skip — never resurrect |
| FAILED | Unrecoverable error | Yes | Skip — never resurrect |

### Valid transitions (service-enforced, not frontend-only)

- CREATED → PREPARED\|CANCELLED\|FAILED
- PREPARING → PUBLISHING\|LIVE\|FAILED\|CANCELLED\|ENDING
- PUBLISHING → LIVE\|INTERRUPTED\|ENDING\|FAILED
- LIVE → ENDING\|INTERRUPTED\|FAILED
- INTERRUPTED → PUBLISHING\|LIVE\|ENDING\|FAILED\|ENDED
- ENDING → ENDED\|FAILED
- Terminal states (ENDED, CANCELLED, FAILED): no outgoing transitions

Invalid transitions rejected with `ConflictException`. Ended sessions cannot become LIVE again (**never resurrect terminal** rule).

New Stage 3 transitions:
- LIVE → INTERRUPTED: publisher ICE disconnect detected (auth hook `notready` or verification poll)
- INTERRUPTED → LIVE: publisher ICE restart succeeds within grace period (default 30s)
- INTERRUPTED → ENDING → ENDED: grace period expires, no recovery

Publisher-side connection states (publisher/player): IDLE → SIGNALING → ICE_GATHERING → CONNECTING → CONNECTED → MEDIA_FLOWING, with INTERRUPTED → ICE_RESTARTING / RECONNECTING branches.

---

## Redis presence

Source: `STAGE_2_SESSION_MANAGEMENT_IMPLEMENTATION_REPORT.md` (2026-11-16), `STAGE_4_2_RECOVERY_AUDIT.md` (2026-11-23), `PROMPT_8_SECURITY_RELIABILITY_GAP_CHECKLIST.md` (2026-11-15).

Redis is **mandatory** for the current LIVE feature set but treated as **derived/cache**, rebuildable from PostgreSQL + current node truth.

### Keys

| Key pattern | TTL | Purpose |
|-------------|-----|---------|
| `live:session:{publicId}:state` | ~3600s | Session state cache |
| `live:session:{publicId}:viewer:{viewerSessionId}:presence` | 90s | Per-viewer presence |
| `live:session:{publicId}:viewers` | — | Viewer set |
| `live:session:{publicId}:viewer_count` | — | Viewer count |
| `viewer:{viewerSessionId}:presence` | — | Viewer presence |

### Operations

- Atomic multi-ops for register/touch/remove (`set`/`sadd`/`srem`/`incr`/`decr`/`expire`)
- TTL-based expiration; stale-viewer DB expiry (`EXPIRED`) reconciliation
- Count derived by reconciling active presence members from set/keys (best-effort), DB fallback when Redis unavailable
- Duplicate active joins prevented per user/session at service/DB level; leave/heartbeat idempotent-safe
- `touchViewerPresence` does `sadd` + `incr`; can recreate presence during termination (race, Stage 4.1 finding #23)
- `expireAllViewerPresence` cleans Redis during termination; `redisDeleteViewerCount` after final save

### Limitations

- No CAS on `redisSetState` (simple SET overwrites newer state) — Stage 4.1 finding #15
- `redisDeleteViewerCount` called after `expireAllViewerPresence` with no atomicity — finding #16
- Viewer count can resurrect via heartbeat during termination — finding #22
- Multi-instance distributed presence/count correctness under load and Redis/network partitions **not runtime/load verified**

---

## Recovery: recoverRuntimeState

Source: `STAGE_4_2_RECOVERY_AUDIT.md` (2026-11-23), `STAGE_4_2_IMPLEMENTATION_REPORT.md` (2026-11-23), `STAGE_2_SESSION_MANAGEMENT_IMPLEMENTATION_REPORT.md` (2026-11-16).

### Entry point

- `onModuleInit()` (line 89-96): fire-and-forget call to `recoverRuntimeState()` on application startup
- No shutdown lifecycle hook (`onModuleDestroy`) implemented
- No periodic reconciliation job exists

### Recovery function

- `recoverRuntimeState()` (lines 791-821 / 791-970 after Phase 2 rewrite): single-pass reconciliation of non-terminal sessions
- Queries sessions with status in `[PREPARING, PUBLISHING, LIVE, INTERRUPTED]` (ENDING excluded pre-CG-1)
- For each candidate: checks `isPathPublishing`; if publishing verified can promote to LIVE; if LIVE but publisher known-not-publishing marks INTERRUPTED
- Finalizes stuck ENDING sessions (post-CG-1), expires stale viewers by TTL/last-seen
- Per-session catch handles MediaMTX errors; Redis calls wrapped in `.catch(() => {})`
- Handles Redis/network/verification unavailability best-effort without fabricating healthy state

### Authority rules for reconciliation (`STAGE_4_2_RECOVERY_AUDIT.md`, section 6)

| Source | Authority for | Notes |
|--------|--------------|-------|
| PostgreSQL | Session status, token state, viewer records | Source of truth for business state |
| Redis | Presence, viewer count, ephemeral state | Derived from PostgreSQL; can be rebuilt |
| MediaMTX | Active publishers, paths, WebRTC sessions | Runtime truth for streaming; must be cleaned to match DB |

**Reconciliation priority:**
1. If DB says terminal (ENDED/CANCELLED/FAILED): clean MediaMTX + Redis, never resurrect
2. If DB says non-terminal: check MediaMTX for actual publisher; reconcile Redis state
3. If MediaMTX unavailable: defer, do not mark sessions interrupted
4. If Redis unavailable: skip Redis reconciliation, DB remains authoritative

---

## Recovery lock

Source: `STAGE_4_2_RECOVERY_AUDIT.md` (CG-3, 2026-11-23), `STAGE_4_2_IMPLEMENTATION_REPORT.md` (2026-11-23), `STAGE_4_2_FINDING_BY_FINDING_RECONCILIATION.md` (F1/F2).

- Added `private recoveryInProgress = false` flag
- `recoverRuntimeState()` checks flag at entry; returns `{deferred: true, reason: 'already_in_progress'}` if already running
- Flag reset in `finally` block
- **CG-3 (Fixed — code verified):** no lock prevents overlapping recovery executions pre-fix; `onModuleInit` fire-and-forget; no mutex/flag
- **F1:** Recovery lock (in-memory flag) — PASS (code)
- **F2:** Lock prevents concurrent recovery — PARTIAL (termination flow coordination not tested)
- **F3:** Recovery idempotency — NOT TESTED pre-implementation; Scenario J verified repeated recovery produces same state (PARTIAL per reconciliation validation)
- No cross-process/distributed lock; single-process in-memory only
- Recovery can run concurrently with termination flows (no coordination) — pre-fix FAIL

---

## Stuck-ENDING completion

Source: `STAGE_4_2_RECOVERY_AUDIT.md` (CG-1, A3/A4, 2026-11-23), `STAGE_4_2_IMPLEMENTATION_REPORT.md` (2026-11-23), `STAGE_4_READINESS_GATE_REPORT.md` (blocker #4, 2026-11-27).

### Problem

If a termination flow crashes mid-flight (after setting ENDING, before reaching ENDED), the session is permanently stuck. `recoverRuntimeState()` excluded ENDING from candidates.

### Fix (CG-1, implemented Stage 4.2 Phase 2)

Added dedicated pass for ENDING sessions before non-terminal reconciliation. For each stuck ENDING session:
1. Checks MediaMTX publisher status
2. Kicks any remaining publisher WebRTC sessions
3. Deletes MediaMTX path
4. Revokes publish token if not already revoked
5. Expires all viewer presence
6. Deactivates endpoints
7. Releases streaming assignments
8. Transitions session to ENDED with `failure_reason: 'recovery_completed_stuck_ending'`
9. Cleans Redis state and viewer count

### Runtime evidence status

- Scenario D (stuck ENDING → ENDED): marked PASS in `STAGE_4_2_RUNTIME_VERIFICATION_REPORT.md` (2026-11-23) citing evidence `...15-56-49-993Z.json` — **file missing** (evidence integrity gap)
- Readiness gate (2026-11-27): Scenario D classified PARTIAL / code-verified only; cited evidence missing
- Version incremented on ENDING→ENDED transition

---

## MediaMTX/Redis health gating

Source: `STAGE_4_2_IMPLEMENTATION_REPORT.md` (CG-4, 2026-11-23), `STAGE_4_2_RECOVERY_AUDIT.md` (D2-D4, E4, 2026-11-23).

### MediaMTX

- `checkHealth()` before recovery; if not reachable, defer entire recovery (`deferred: true, reason: 'mediamtx_unavailable'`)
- Per-session MediaMTX calls still wrapped in `.catch()` for individual failures
- `isPathPublishing` catch returns `{known: false, publishing: false}` — recovery now distinguishes:
  - `known=true, publishing=false` → mark interrupted
  - `known=false` → defer (don't change state)
- **D2/D3 (Fixed — runtime verified Scenario G):** health check before recovery; unavailable vs not-publishing distinction
- **D4 (NOT FIXED — FAIL):** no retry/backoff for MediaMTX calls during recovery; single attempt per session

### Redis

- `ping()` before recovery; if unavailable, skip Redis reconciliation but continue DB/MediaMTX recovery
- **E4 (Fixed — runtime verified Scenario H):** Redis ping before recovery
- **E2 (NOT TESTED):** redis null handling (`@Optional() @Inject(LIVE_REDIS)`); behavior not verified

### Backend startup race

- Backend health endpoint returns `ok` before `recoverRuntimeState()` completes; harness was issuing API requests during recovery causing `fetch failed`
- Fix: `waitForBackendReady()` polls Docker logs for `LIVE recovery:` completion message before proceeding (~25-50s after container restart)

---

## Orphan cleanup

Source: `STAGE_4_2_RECOVERY_AUDIT.md` (Category B, 2026-11-23), `STAGE_4_2_IMPLEMENTATION_REPORT.md` (CG-2, 2026-11-23), `STAGE_4_2_FINDING_BY_FINDING_RECONCILIATION.md` (2026-11-23).

### Problem (pre-fix)

Orphaned MediaMTX paths/publishers, Redis keys, and streaming assignments persist after DB terminal state. Recovery only queries non-terminal sessions; no global path scan.

### Fix (CG-2, implemented Stage 4.2 Phase 2)

- **MediaMTX paths:** Delete paths for all terminal sessions (ENDED/CANCELLED/FAILED)
- **Publisher kick:** Kick any remaining publishers on terminal session paths
- **Token revocation:** Revoke tokens for terminal sessions that still have unrevoked tokens
- **Redis cleanup:** Delete state, viewer count, and viewer set keys for terminal sessions
- **Streaming assignments:** `releaseSessionAssignments` called during recovery

### Findings status

| Finding | Pre-fix | Post-fix | Status |
|---------|---------|----------|--------|
| B1 | Orphaned MediaMTX paths not detected | MediaMTX path scan added | PASS (runtime, Scenario F) |
| B2 | Orphaned publishers not kicked | Publisher kick during recovery | PASS (runtime, Scenario F) |
| B3 | Orphaned Redis state keys not cleaned | Redis state cleanup for terminal | PASS (runtime, Scenario E) |
| B4 | Orphaned streaming-node assignments not released | `releaseSessionAssignments` during recovery | PASS (code); runtime not isolated |
| B5 | Orphaned paths for deleted/unknown sessions not scanned | Path listing during recovery | PASS (runtime, Scenario F) |

Remaining: no global scan for MediaMTX paths of deleted/unknown sessions outside terminal-session enumeration.

---

## Viewer reconciliation

Source: `STAGE_4_2_RECOVERY_AUDIT.md` (Category C/H, 2026-11-23), `STAGE_4_2_IMPLEMENTATION_REPORT.md` (C4, 2026-11-23), `STAGE_4_READINESS_GATE_REPORT.md` (blocker #4, 2026-11-27).

### Fix (C4, implemented Stage 4.2 Phase 2)

For each non-terminal candidate session:
1. Compare Redis viewer count with DB `ACTIVE` viewer count
2. If mismatch, update Redis to match DB
3. Log reconciliation action

### Findings status

| Finding | Status | Notes |
|---------|--------|-------|
| C1 | PASS (code) | Version column + optimistic locking; runtime proof of conflict handling needed |
| C2 | PASS (code) | `touchViewerPresence` checks status; runtime not isolated |
| C3 | PASS (code) | Expired viewer presence cleaned up during recovery |
| C4 | NOT TESTED | Viewer count reconciliation added; Scenario I NOT TESTED (null viewer count) |
| C5 | PASS (runtime) | Redis delete for terminal sessions; Scenario E keys removed |
| H1 | PASS (code) | Stale viewers expired via DB query |
| H2 | NOT TESTED | Redis viewer cleanup during recovery; Scenario I NOT TESTED |
| H3 | PASS (code) | Viewer count guarded with `Math.max(0, ...)` |
| H4 | PASS (code) | `expireAllViewerPresence` cleans Redis during termination |

**Scenario I (real viewer presence and count): NOT TESTED.** No real WHEP viewer presence/count reconciliation evidence. `viewer_count` was null in prior evidence. Recovery browser harness stub marks NOT TESTED.

---

## 7 authority rules

Source: `STAGE_4_2_RECOVERY_AUDIT.md` section 6, `STAGE_4_2_IMPLEMENTATION_REPORT.md` section 7 (2026-11-23).

| # | Authority rule | Enforcement |
|---|----------------|-------------|
| 1 | **PostgreSQL is authoritative** for session status and token state | Source of truth for business state; Redis rebuilt from PostgreSQL |
| 2 | **Redis is derived** — can be rebuilt from PostgreSQL | Ephemeral presence/count/state; skipped if unavailable |
| 3 | **MediaMTX is runtime truth** for streaming — must be cleaned to match DB terminal state | Active publishers, paths, WebRTC sessions; orphan cleanup kicks/deletes |
| 4 | **On MediaMTX unavailable: defer, do not mark sessions interrupted** | `checkHealth()` gates recovery; `known=false` → defer |
| 5 | **On Redis unavailable: skip Redis reconciliation, DB remains authoritative** | `ping()` gates Redis reconciliation |
| 6 | **Terminal sessions are never resurrected** | ENDED/CANCELLED/FAILED have empty transition sets; `interruptByPath`/`markPublishingByPath` guard terminal states |
| 7 | **Revoked tokens are never restored** | Recovery never modifies/restore tokens; `publish_token_revoked_at` prevents `authorizePublish`; late auth callback after terminal rejected |

---

## Publisher teardown via /v3/webrtc/sessions/kick/{id}

Source: `STAGE_3_PHASE_2_BACKEND_TEARDOWN_VERIFICATION_REPORT.md` (2026-11-22), `STAGE_4_BASELINE_AUDIT.md` (2026-11-22), `STAGE_4_READINESS_GATE_REPORT.md` (2026-11-27).

### MediaMTX v1.21.3 Control API

| Endpoint | Method | Purpose | Status |
|----------|--------|---------|--------|
| `/v3/webrtc/sessions/list` | GET | List all active WebRTC sessions | Verified |
| `/v3/webrtc/sessions/kick/{id}` | POST | Terminate specific WebRTC session | Verified |
| `/v3/paths/get/{name}` | GET | Check path status | Verified |
| `/v3/paths/delete/{name}` | DELETE | Delete path configuration | Verified (secondary) |

WebRTC session format: `{id, created, remoteAddr, peerConnectionEstablished, state ("publish"\|"read"), path, query, userAgent}`. Publisher sessions have `"state": "publish"`.

### Teardown workflow (Normal END, creator-initiated)

1. `POST /live/sessions/{id}/end`
2. Validate ownership (`JwtAuthGuard` + `requireOwned`)
3. Transition to `ENDING`
4. Revoke publish token (`publish_token_revoked_at = now`)
5. `kickPublisherWebRTCSession(stream_path)`:
   - `GET /v3/webrtc/sessions/list`
   - Filter: `state === 'publish'` AND matching `path`
   - `POST /v3/webrtc/sessions/kick/{id}` for each
   - Verify no publisher sessions remain
6. `DELETE /v3/paths/delete/{stream_path}`
7. Expire viewer presence, deactivate endpoints, release assignments
8. Transition to `ENDED`, set `ended_at`
9. Update Redis state, delete viewer count

### CANCEL

Same as END but status `CANCELLED`, no `ENDING` transition.

### Force-terminate (admin-initiated)

`POST /live/sessions/{id}/force-terminate` — `JwtAuthGuard + AdminGuard` (`ADMIN_USER_IDS`), no ownership check, admin can terminate any session. Rate-limited (10 req/min, `SimpleRateLimitGuard`). Returns 403 for non-admin.

### Verification (Stage 3 Phase 2, 2026-11-22)

- 5 consecutive normal END tests: all `cleanupWarning: null`, MediaMTX path code 8 (not found), 0 WebRTC sessions after
- Force-terminate admin: 201 OK; non-admin: 403 Forbidden
- Missing publisher (idempotent): `cleanupWarning: null`, no spurious kicks
- DB/Redis/MediaMTX state consistent after each END

### Root cause fixed (teardown discrepancy, STAGE_3_IMPLEMENTATION_PLAN.md)

Previously backend only revoked token + deleted path config; MediaMTX path stayed `ready: true` with publisher source active. Now kicks publisher WebRTC session first. **No path-kick API exists in MediaMTX v1.21.3** (no `/v3/paths/kick`); kick targets WebRTC session ID.

---

## Stage 4.1 concurrency audit (33 findings)

Source: `STAGE_4_1_CONCURRENCY_AUDIT.md` (2026-11-22), `STAGE_4_1_RUNTIME_VERIFICATION_REPORT.md` (2026-11-23), `STAGE_4_1_REMAINING_GAPS.md` (2026-11-23).

### Summary matrix

| Category | PASS | FAIL | NOT TESTED | Total |
|----------|------|------|------------|-------|
| State Transition Atomicity | 0 | 4 | 0 | 4 |
| Concurrent Destructive Cleanup | 0 | 4 | 0 | 4 |
| DB Read/Write Races | 0 | 3 | 0 | 3 |
| Credential Revocation | 0 | 2 | 1 | 3 |
| Redis Overwrite | 0 | 3 | 0 | 3 |
| Late Callback Resurrection | 4 | 0 | 0 | 4 |
| Viewer Leave + Termination | 0 | 3 | 0 | 3 |
| False Cleanup Success | 0 | 3 | 0 | 3 |
| Network Timeout Uncertainty | 0 | 3 | 0 | 3 |
| Startup Recovery Conflict | 0 | 3 | 0 | 3 |
| **TOTAL** | **4** | **28** | **1** | **33** |

### Key findings (FAIL)

1. Terminal state check (`findOne`) and final `save()` not atomic (no version/row lock)
2. Multiple `save()` calls in single termination flow create intermediate states
3. `forceTerminateSession` shares same race pattern
4. `ENDING` visible to concurrent requests but not terminal
5-8. Multiple concurrent terminations each call `kickPublisherWebRTCSession`/`deletePath`/`expireAllViewerPresence`; no idempotency key/dedup
9. `findOne` → modify → `save` without optimistic locking (no `version` column on `LiveSession` entity)
10-14. Token revoked before MediaMTX kick; late auth hook can mark PUBLISHING after revoke
15-17. `redisSetState` no CAS; viewer count overwrite; `recoverRuntimeState` can overwrite terminal state
18-21. Late callback resurrection (terminal-state guards PASS for these)
22-24. Viewer leave + termination corruption (double-decrement, negative count risk, non-idempotent leave)
25-27. False cleanup success (`cleanupWarning` null on MediaMTX timeout; errors swallowed)
28-30. MediaMTX 1000ms timeout; timeout leaves uncertain state; no retry/backoff
31-33. Startup recovery conflict (processes ENDING; can mark LIVE again; sets ENDED without cleanup)

### Required fixes (priority)

1. **Critical:** Add optimistic locking to `LiveSession` entity (`@VersionColumn`)
2. **Critical:** Wrap termination flows in database transactions
3. **Critical:** Add terminal state guard to `interruptByPath`
4. **Critical:** `recoverRuntimeState` skip sessions being terminated (or advisory lock)
5. **Critical:** Fix `cleanupWarning` logic (distinguish timeout from successful kick)
6-9. **High:** Deduplicate concurrent identical termination requests; atomic Redis (Lua/WATCH); guard `markPublishingByPath`/`confirmPublishingState` vs terminal; retry with backoff for MediaMTX kick/delete
10-12. **Medium:** Increase MediaMTX timeout for termination; cleanup reconciliation job; structured logging

### `canTransition` guard and version column

- `canTransition` terminal-state protection: **NOT TESTED** (must verify enum transition matrix blocks terminal → non-terminal)
- `@VersionColumn` on `LiveSession`: **NOT TESTED** pre-implementation; migration `1700700000000-add-version-column-to-live-sessions.ts` must be applied to production

### Fixes implemented (Stage 4.1/4.2)

- `@VersionColumn()` added to `LiveSession` entity (version = 1 for all successful terminations in evidence)
- In-memory deduplication via `getOrCreateTerminationPromise` (`IN_PROGRESS` marker)
- `kickPublisherWebRTCSession` returns `{kicked: true, errors: []}` with verification

### Runtime verification (2026-11-23)

Evidence: `tools/stage2-2-harness/evidence/stage4-phase1-evidence-2026-11-22T23-59-48-697Z.json`

| Test | Scenario | Session | Result | Final status |
|------|----------|---------|--------|--------------|
| A | END vs force-terminate | `085710a4-...` | PASS | ENDED |
| B | CANCEL vs force-terminate | `4e86ac2f-...` | PASS | CANCELLED |
| C | 10× Duplicate END | `c9ae351d-...` | **FAIL** | n/a (publisher not verified) |
| D | 10× Duplicate CANCEL | `0f3103a6-...` | PASS | CANCELLED |
| E | Sequential END → CANCEL | `e66d3580-...` | PASS | ENDED |
| F | Single force-terminate | `3df20483-...` | PASS | ENDED |
| G | Viewer LEAVE → creator END | `721c8953-...` | PASS | ENDED |
| H | 2× Duplicate force-terminate | `3b95cbd8-...` | PASS | ENDED |
| I | END with cleanup warning | `13dc063f-...` | PASS | ENDED |
| J | END with version check | `05b73614-...` | PASS | ENDED |

**Test C FAIL / NOT VALID RUNTIME PROOF** (readiness gate 2026-11-27):
- Required: ten concurrent END requests against one genuine LIVE session with active WHIP publisher, using `Promise.allSettled()`
- Observed: `run-stage4-phase1.mjs` Test C uses `Promise.all()` (not `Promise.allSettled()`); publisher not verified (`verified=false`, `publishing=false`); session stuck PUBLISHING in error payload; 10 concurrent END requests never fired as a valid LIVE-session concurrency test
- Readiness gate classification: **FAIL** for required Test C runtime proof (prior attempt invalid; no passing evidence)
- `STAGE_4_1_REMAINING_GAPS.md` (2026-11-23): GAP-4.1-01 Test C — publisher verification timeout (10s) too short; NOT a concurrency bug; deduplication never exercised

**Gate: Stage 4.1 PASSED (9/10, 1 infrastructure false negative)** per `STAGE_4_1_RUNTIME_VERIFICATION_REPORT.md`; **Test C remains open** per readiness gate.

---

## Stage 4.2 recovery (CG-1..5, 45 findings)

Source: `STAGE_4_2_RECOVERY_AUDIT.md` (2026-11-23), `STAGE_4_2_IMPLEMENTATION_REPORT.md` (2026-11-23), `STAGE_4_2_RUNTIME_VERIFICATION_REPORT.md` (2026-11-23), `STAGE_4_2_REMAINING_GAPS.md` (2026-11-23), `STAGE_4_2_FINDING_BY_FINDING_RECONCILIATION.md` (2026-11-23), `STAGE_4_2_RECONCILIATION_VALIDATION.md` (2026-11-23), `STAGE_4_READINESS_GATE_REPORT.md` (2026-11-27).

### Critical gaps (CG-1..5) — all implemented in Stage 4.2 Phase 2

| CG | Gap | Fix | Status |
|----|-----|-----|--------|
| CG-1 | Stuck ENDING sessions never recovered | ENDING pass in recovery; completion to ENDED | Implemented (code); Scenario D runtime evidence missing |
| CG-2 | No orphaned resource detection | Global MediaMTX path scan + Redis key cleanup for terminal | Implemented (code); Scenario F runtime |
| CG-3 | No recovery lock | `recoveryInProgress` in-memory flag | Implemented (code); F1 PASS, F2 PARTIAL |
| CG-4 | No Redis/MediaMTX availability distinction | `checkHealth()`/`ping()` before recovery; defer on unavailable | Implemented (code); Scenarios G/H runtime |
| CG-5 | No structured recovery logging | Per-session action/reason logging | Implemented (code); J3 PASS runtime |

### Finding inventory

- Audit claims 43 findings but lists **45 unique IDs** (A1-A8, B1-B5, C1-C5, D1-D4, E1-E4, F1-F4, G1-G4, H1-H4, I1-I3, J1-J4)
- Reconciliation validation: 45 rows, no duplicates/omissions; audit summary matrix undercounts Category H (lists 4, counts 3) and Category J (lists 4, counts 3)
- `STAGE_4_2_FINDING_BY_FINDING_RECONCILIATION.md` final: PASS (runtime) 12, PASS (code) 25, PARTIAL 2 (C4, G3), FAIL 2 (D4, I3), NOT TESTED 4 (E2, H2 + 2 others)

### Scenario-by-scenario results (Stage 4.2)

Source: `STAGE_4_2_RUNTIME_VERIFICATION_REPORT.md` (2026-11-23) vs `STAGE_4_READINESS_GATE_REPORT.md` (2026-11-27, canonical).

| Scenario | Description | STAGE_4_2_RUNTIME_VERIFICATION (2026-11-23) | Readiness gate (2026-11-27, canonical) | Evidence |
|----------|-------------|-----------------------------------------------|------------------------------------------|----------|
| A | Real publisher behavior across backend restart | NOT TESTED | NOT TESTED | None valid; recovery browser harness stub |
| B | Backend restart with stale PUBLISHING, no publisher | PASS | PARTIAL | `...15-29-05-404Z.json`; evidence shows PREPARING not PUBLISHING |
| C | Backend restart with INTERRUPTED session | PASS | PARTIAL (code-verified only) | Cited `...15-56-49-993Z.json` missing |
| D | Backend restart with stuck ENDING session | PASS | PARTIAL (code-verified only) | Cited evidence missing |
| E | PostgreSQL=ENDED, Redis=LIVE | PASS | PARTIAL (code-verified only) | Cited evidence missing |
| F | Redis=ENDED, MediaMTX orphaned path | PASS | PARTIAL (code-verified only) | Cited evidence missing |
| G | MediaMTX unavailable | PASS | PARTIAL (code-verified only) | Cited evidence missing |
| H | Redis unavailable | PASS | PARTIAL (code-verified only) | Cited evidence missing |
| I | Real viewer presence and count | NOT TESTED | NOT TESTED | None; no real WHEP viewer |
| J | Repeated recovery / idempotency | PASS | PARTIAL | `...16-07-53-775Z.json`; no concurrent/conflict verification |
| K | Late publisher/auth callback after terminal | PASS | PARTIAL | `...16-07-53-775Z.json`; `lateVerifyStatus=201` only |
| L | Revoked token cannot be reused | PASS | PARTIAL | `...16-07-53-775Z.json`; `tokenRevoked=true` only; reuse rejection not tested |

### Evidence integrity

- Cited A-I evidence file `stage4-phase2-evidence-2026-11-23T15-56-49-993Z.json` **NOT FOUND** in `tools/stage2-2-harness/evidence/` (readiness gate 2026-11-27)
- Available evidence inspected:
  - `stage4-phase2-evidence-2026-11-23T15-29-05-404Z.json`: Test A PASS (LIVE→LIVE), Test B FAIL `fetch failed`
  - `stage4-phase2-evidence-2026-11-23T15-30-38-156Z.json`: two B entries PASS but both PREPARING→PREPARING, MediaMTX code 8, version 3
  - `stage4-phase2-evidence-2026-11-23T16-07-53-775Z.json`: J PASS, K PASS (`lateVerifyStatus=201` only), L PASS (`tokenRevoked=true` only)
- Reconciliation/validation docs contain self-contradictions (C4/G3 marked PASS runtime in table but NOT TESTED/PARTIAL later; F3 marked NOT TESTED but described as PASS runtime in text) — treat as PARTIAL/unreliable summary

### Remaining failures

- **D4:** Missing retry/backoff for MediaMTX calls — NOT implemented (FAIL)
- **I3:** Node health check during recovery — NOT implemented (FAIL)
- **E2:** Redis-optional config not exercised (NOT TESTED)
- **H2:** Redis viewer cleanup during recovery — Scenario I NOT TESTED (NOT TESTED)

### Recovery browser harness

- `tools/stage2-2-harness/run-stage4-recovery-browser.mjs` **does not exist** (`STAGE_4_RECOVERY_BROWSER_HARNESS_CODE_AUDIT.md`, 2026-11-23)
- Planned scenarios: A (real publisher recovery), I (real viewer presence), Test C (10 concurrent END), E2 (Redis-optional)
- Not implemented, not executed; stub reports NOT TESTED

---

## Autoscaling design

Source: `docs/live-infrastructure/LIVE_AUTOSCALING_DESIGN.md` (2026-11-14), `11_SCALABILITY_DESIGN.md` (2026-11-14).

### Status

**Design only.** No autoscaling controller, HPA/custom metrics, Karpenter/Cluster Autoscaler, or cloud provisioning automation implemented. Docker Compose provides only static local services. Deferred to approved stages with mandatory safety gates and load-test evidence.

### Objectives

- Maintain stream availability and playback quality by adding capacity before user-visible saturation
- Reduce cost by removing unused capacity safely
- Protect active broadcasts and financial/operational integrity (no unsafe termination, no unbounded spend)
- Base decisions on multi-signal telemetry, not CPU alone

### Inputs and signals

| Signal | Source | Use |
|--------|--------|-----|
| CPU/memory utilization | Prometheus/node/pod metrics | Secondary; compute saturation |
| Network throughput (in/out) | Node/NIC/CNI, streaming metrics | Primary for streaming |
| Active connections | MediaMTX/coturn/control plane | Connection capacity limits |
| Active publishers/viewers | Control plane + MediaMTX/CDN | Origin/ingest capacity, fanout |
| Available capacity/headroom | Capacity model + live metrics | Placement/scale decisions |
| Node health/status | Heartbeats/probes/k8s readiness | Exclude unhealthy/draining |
| CDN delivery metrics | CDN/origin telemetry | HLS offload, origin pressure |
| Regional capacity | Per-region aggregates | Geo-aware scaling/routing |
| Budget/spend state | CostManagement/Budget records | Hard gate for scale-out |

### Configurable policy model

Versioned, auditable, admin-controlled, RBAC-protected:
- Thresholds per-metric and composite (e.g. sustained CPU/memory/network % of measured safe capacity)
- Windows & cooldowns (evaluation intervals, stabilization windows, scale-out/in cooldowns)
- Step sizes (min/max nodes/pods per action, max scaling rate per time window)
- Limits (min/max node counts per pool/region, global max servers, max concurrent provisioning)
- Budget gates (max hourly/daily/monthly, hard-stop, approval-required increases, emergency suspension)
- Safety: never scale in nodes with active assignments; require drain verification

### Scale-up workflow

Detect insufficient capacity → calculate required capacity → spend/policy check → request infrastructure (Terraform/K8s) → wait for readiness → deploy/register workloads → verify health → mark available → enable routing → record `ScalingEvent`. Idempotent via unique operation/request ID.

### Scale-down workflow

Identify underutilized nodes → mark draining (stop new assignments) → drain active sessions (wait natural end or supported migration) → verify no active workload → remove from routing → deprovision → record `ScalingEvent`. **Hard rule:** never terminate nodes with active streams/assignments.

### Failure and rollback scenarios

Provisioning timeout/failure, node unhealthy after deploy, MediaMTX crash/loop, capacity misestimation (under-scale), over-scale/cost spike, control plane unavailable, provider API errors/quotas, partial drain/migration failure. Rollback actions explicit, audited, environment-aware.

### Control-plane components (target, not implemented)

Policy engine, admission & budget guard, provisioning orchestrator, reconciler (drift/orphan detection). Observability: desired vs actual capacity, scale decisions, time-to-ready, drain durations; `ScalingEvent` records; dashboards/alerts.

### HPA and node autoscaling relationship

HPA/custom metrics adjust pod replicas within existing node capacity (fast); Cluster Autoscaler/Karpenter add/remove nodes (slower). Both respect pool separation (origin vs WebRTC vs HLS vs TURN) and anti-affinity/placement.

---

## Cross-references

- `LIVE_OVERVIEW.md` — LIVE program overview (sibling)
- `LIVE_SECURITY.md` — threat model, token/hook auth, Stage 2.5 controls (sibling)
- `LIVE_TESTING_AND_VERIFICATION.md` — full dated verification history (sibling)
- `LIVE_REMAINING_GAPS.md` — current blockers and missing features (sibling)
- `../quality/KNOWN_ISSUES.md` — consolidated known issues (sibling; verify existence)

---

## Unknowns

- Whether `canTransition` enum matrix blocks all terminal → non-terminal transitions (NOT TESTED)
- Whether `@VersionColumn` migration applied to production (NOT TESTED)
- Redis-optional (`@Optional() @Inject(LIVE_REDIS)`) behavior under Redis null (NOT TESTED)
- Real browser-backed recovery E2E for Scenarios A and I (NOT TESTED; harness stub/nonexistent)
- Whether `stage4-phase2-evidence-2026-11-23T15-56-49-993Z.json` ever existed (missing; evidence integrity gap)
- Whether Stage 2.3 media E2E truly passed post-2026-11-22 (conflicting reports: `STAGE_2_3` 2026-11-19 says blocked; `STAGE_2_RUNTIME_VERIFICATION` 2026-11-22 claims PASS)
- Multi-instance Redis/presence correctness under load (NOT TESTED)
- Autoscaling production readiness (design only; NOT IMPLEMENTED)
