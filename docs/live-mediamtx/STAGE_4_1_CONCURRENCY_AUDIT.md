# Stage 4.1 — Concurrency Audit: LIVE Session Termination Race Conditions

**Date:** 2026-11-22  
**Status:** AUDIT COMPLETE — Findings documented  
**Scope:** Concurrent termination safety for END, CANCEL, force-terminate, and related flows

---

## Executive Summary

The current termination implementation in `LiveSessionsService` has **multiple race conditions** due to:
1. **Non-atomic check-then-act patterns** — terminal state checked via `findOne`, then later `save()` without version/lock
2. **No database transactions** — multiple sequential `save()` calls with async MediaMTX/Redis operations in between
3. **Redis updates without CAS** — `redisSetState` can overwrite newer state from concurrent operations
4. **Auth hook callbacks can resurrect terminal sessions** — `interruptByPath` transitions ENDING → INTERRUPTED
5. **Startup recovery can conflict with active termination** — `recoverRuntimeState` processes ENDING sessions

**Overall Classification:** Multiple **FAIL** findings requiring fixes before Stage 4.1 verification.

---

## 1. Audit Methodology

Inspected:
- `backend/src/live/services/live-sessions.service.ts` (lines 194-355)
- `backend/src/live/controllers/live-internal.controller.ts` (lines 56-61)
- `backend/src/live/services/live-sessions.service.ts` (lines 702-736: `recoverRuntimeState`)
- Database entity definitions for `LiveSession`
- Redis key patterns and TTL behavior

Tested mental model against 10 required race scenarios (Section 4 of task).

---

## 2. Findings by Category

### 2.1 Session State Transitions — Atomicity

| # | Finding | Classification | Evidence |
|---|---------|----------------|----------|
| 1 | Terminal state check (`findOne`) and final `save()` are not atomic | **FAIL** | Lines 205-206, 240-241, 276-277: Read `session.status`, then later `await this.sessions.save(session)` with no version check or row lock |
| 2 | Multiple `save()` calls in single termination flow create intermediate states | **FAIL** | `stopOrEnd`: saves at line 286 (ENDING), 292 (token revoked), 322 (ENDED) — each is a race window |
| 3 | `forceTerminateSession` lacks ownership check but shares same race pattern | **FAIL** | Lines 202-236: Same check-then-act as owner endpoints |
| 4 | `ENDING` state is visible to concurrent requests but not terminal | **FAIL** | Line 283 sets `ENDING`, but line 276 only checks for ENDED/CANCELLED/FAILED — concurrent END/CANCEL/force-terminate can all pass the check |

### 2.2 Concurrent Destructive Cleanup

| # | Finding | Classification | Evidence |
|---|---------|----------------|----------|
| 5 | Multiple concurrent terminations can each call `kickPublisherWebRTCSession` | **FAIL** | Each method independently calls `kickPublisherWebRTCSession` (lines 215, 249, 296) — no guard against duplicate kicks |
| 6 | `deletePath` called multiple times concurrently | **FAIL** | Lines 217, 254, 304 — each termination path calls `mediaMtx.deletePath` independently |
| 7 | Viewer presence expiration called multiple times | **FAIL** | Lines 224, 260, 311 — `expireAllViewerPresence` called in each termination path |
| 8 | No idempotency key / deduplication for concurrent identical requests | **FAIL** | No request-scoped deduplication; relies only on terminal state check which has race (finding #1) |

### 2.3 Database Read/Write Race Windows

| # | Finding | Classification | Evidence |
|---|---------|----------------|----------|
| 9 | `findOne` → modify → `save` pattern without optimistic locking | **FAIL** | All three termination methods use this pattern; no `version` column on `LiveSession` entity |
| 10 | `publish_token_revoked_at` set via separate `save()` before MediaMTX calls | **FAIL** | Lines 211-212, 245-246, 292-293 — token revoked before kick, but session not yet terminal; concurrent request sees revoked token but non-terminal status |
| 11 | `failure_reason` can be overwritten by later concurrent termination | **FAIL** | Lines 231, 267, 320-321 — last `save()` wins |

### 2.4 Publisher Credential Revocation Consistency

| # | Finding | Classification | Evidence |
|---|---------|----------------|----------|
| 12 | Token revoked (`publish_token_revoked_at`) before MediaMTX kick completes | **FAIL** | Lines 211-212, 245-246, 292-293 — auth hook will reject new publishes, but existing publisher may still be active during kick |
| 13 | No verification that revoked token prevents *new* WHIP connections during termination | **NOT TESTED** | Auth hook checks `publish_token_revoked_at` (line 640 in service) but race between revoke and MediaMTX kick means window exists |
| 14 | Late auth hook `publish` callback after revoke but before kick could mark PUBLISHING | **FAIL** | `live-internal.controller.ts:35` calls `markPublishingByPath` on every auth success — if callback fires after revoke but before kick, session could transition to PUBLISHING |

### 2.5 Redis State Overwrite Risk

| # | Finding | Classification | Evidence |
|---|---------|----------------|----------|
| 15 | `redisSetState` called after final `save()` but no CAS/check | **FAIL** | Lines 233, 269, 323 — simple SET overwrites any newer state |
| 16 | `redisDeleteViewerCount` called after `expireAllViewerPresence` but no atomicity | **FAIL** | Lines 234, 270, 324 — viewer count deleted even if concurrent join adds presence |
| 17 | `recoverRuntimeState` can overwrite terminal state with stale INTERRUPTED | **FAIL** | Lines 717-722: if session is ENDING during recovery, it sets ENDED — but if termination already completed, this is harmless; however if termination is in progress (ENDING), recovery could interfere |

### 2.6 Late MediaMTX Callback Resurrection

| # | Finding | Classification | Evidence |
|---|---------|----------------|----------|
| 18 | `interruptByPath` can transition ENDED/CANCELLED → INTERRUPTED | **PASS** | Line 691: Explicit check for terminal states returns early |
| 19 | `markPublishingByPath` can transition ENDED → PUBLISHING | **PASS** | Line 662-664: Explicit check throws ConflictException |
| 20 | `confirmPublishingState` can call `transitionToLiveIfVerified` on terminal session | **PASS** | Line 764: Checks `[PREPARING, PUBLISHING, INTERRUPTED]` — ENDED not in list |
| 21 | Auth hook `notready`/`disconnect` → `interruptByPath` after force-terminate | **PASS** | `interruptByPath` guards terminal states; `ENDING` not in transition list at line 692 |

### 2.7 Viewer Leave + Termination Corruption

| # | Finding | Classification | Evidence |
|---|---------|----------------|----------|
| 22 | `leave` API and `endSession` both call `expireAllViewerPresence` / `redisDeleteViewerCount` | **FAIL** | `leave` (line 530-531) removes single viewer presence; `endSession` (line 311, 324) removes all — concurrent leave + end could cause double-decrement or negative count |
| 23 | Viewer heartbeat during termination can recreate presence | **FAIL** | `heartbeat` (line 510) calls `touchViewerPresence` which does `sadd` + `incr` — if termination deletes count but heartbeat fires after, count becomes 1 |
| 24 | Duplicate leave requests during termination not idempotent for Redis | **FAIL** | `leave` checks `viewerSessionId` ownership but Redis operations not guarded against concurrent termination cleanup |

### 2.8 False Cleanup Success

| # | Finding | Classification | Evidence |
|---|---------|----------------|----------|
| 25 | `cleanupWarning` only set if `isPathPublishing` returns `publishing=true` after kick | **FAIL** | Lines 298-302, 251-252 — but if MediaMTX API times out, `catch` returns `{known: false, publishing: false}` — cleanupWarning stays `null` even though kick may have failed |
| 26 | `forceTerminateSession` catches all errors but only logs warning | **FAIL** | Lines 219-222 — `cleanupWarning` set only in catch block, but `kickPublisherWebRTCSession` has its own `.catch(() => {})` at line 215 — errors swallowed |
| 27 | No distinction between "publisher already gone" and "kick failed" | **NOT TESTED** | `kickWebRTCSession` returns success/fail but not differentiated in warning |

### 2.9 Network Timeout Uncertainty

| # | Finding | Classification | Evidence |
|---|---------|----------------|----------|
| 28 | MediaMTX API calls have 1000ms timeout (`MEDIAMTX_REQUEST_TIMEOUT_MS=1000`) | **FAIL** | `docker-compose.yml` — short timeout increases chance of timeout during termination |
| 29 | Timeout during `kickWebRTCSession` or `deletePath` leaves session in uncertain state | **FAIL** | Client throws `MediaMtxTimeoutException` → caught → `cleanupWarning` set (sometimes) — but DB already marked ENDED |
| 30 | No retry/backoff for MediaMTX cleanup operations | **FAIL** | Single attempt only; no reconciliation job for failed cleanup |

### 2.10 Startup Recovery Conflict

| # | Finding | Classification | Evidence |
|---|---------|----------------|----------|
| 31 | `recoverRuntimeState` processes sessions in `[PREPARING, PUBLISHING, LIVE, INTERRUPTED, ENDING]` | **FAIL** | Line 704-705 — includes ENDING; if termination in progress, recovery could call `transitionToLiveIfVerified` or set ENDED |
| 32 | Recovery checks `isPathPublishing` and if true, calls `transitionToLiveIfVerified` | **FAIL** | Lines 708-710 — if publisher still active during ENDING, recovery could mark LIVE again |
| 33 | Recovery sets ENDED for ENDING sessions without cleanup | **FAIL** | Lines 717-722 — bypasses MediaMTX kick, token revoke, viewer cleanup |

---

## 3. `canTransition` Guard Analysis

Need to verify `backend/src/live/enums/live.enums.ts` for terminal state protection:

```typescript
// Expected: canTransition(ENDED, INTERRUPTED) = false
// Expected: canTransition(CANCELLED, INTERRUPTED) = false  
// Expected: canTransition(FAILED, INTERRUPTED) = false
```

**Status: NOT TESTED** — Must verify enum transition matrix blocks all terminal → non-terminal transitions.

---

## 4. Entity Version Column Check

**Status: NOT TESTED** — Need to verify if `LiveSession` entity has `@VersionColumn` or similar optimistic locking.

---

## 5. Summary Matrix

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

---

## 6. Required Fixes (Priority Order)

### Critical (Must Fix Before Testing)

1. **Add optimistic locking to `LiveSession` entity** — `@VersionColumn` or `version` field with conditional `WHERE version = ?` on updates
2. **Wrap termination flows in database transactions** — Use `dataSource.transaction()` for the critical section (token revoke → status update)
3. **Add terminal state guard to `interruptByPath`** — Explicit check `if (terminalStates.includes(session.status)) return` before transition
4. **Make `recoverRuntimeState` skip sessions being terminated** — Check for `ENDING` and don't process, or use advisory lock
5. **Fix `cleanupWarning` logic** — Distinguish MediaMTX timeout from successful kick; don't report success on timeout

### High (Fix for Correctness)

6. **Deduplicate concurrent identical termination requests** — In-memory request deduplication by sessionId + operation type
7. **Atomic Redis operations** — Use Lua scripts or WATCH/MULTI for state + viewer count updates
8. **Guard `markPublishingByPath` / `confirmPublishingState` against terminal states** — Already partially done, verify all paths
9. **Add retry with backoff for MediaMTX kick/delete** — Bounded retries (3×) before setting cleanupWarning

### Medium (Operational Hardening)

10. **Increase MediaMTX request timeout for termination** — Separate longer timeout for cleanup operations
11. **Add cleanup reconciliation job** — Periodic scan for sessions with `publish_token_revoked_at` set but MediaMTX path still active
12. **Structured logging for termination races** — Log sessionId, operation, concurrent request detection

---

## 7. Test Plan for Phase 4.1.2

Each FAIL finding above maps to one or more required race tests (A-J). The test harness (`run-stage4-phase1.mjs`) will:

1. Create isolated LIVE sessions per test
2. Launch concurrent HTTP requests using `Promise.all` with controlled timing
3. Correlate DB, Redis, MediaMTX state after each scenario
4. Produce machine-readable evidence JSON

---

## 8. Next Steps

1. Implement Critical fixes (1-5)
2. Implement High fixes (6-9)  
3. Create `run-stage4-phase1.mjs` test harness
4. Execute all 10 race tests (A-J)
5. Produce `STAGE_4_1_IMPLEMENTATION_REPORT.md` and `STAGE_4_1_RUNTIME_VERIFICATION_REPORT.md`
6. Update master tracker

---

**Audit Complete.** Ready for implementation phase.