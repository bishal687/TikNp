# Stage 4 Phase 2: Runtime Recovery, Zombie Session Cleanup & Graceful Degradation — Recovery Audit

**Date**: 2026-11-23
**Source**: `backend/src/live/services/live-sessions.service.ts` (1085 lines), `backend/src/live/enums/live.enums.ts`, `backend/src/mediamtx/mediamtx.service.ts`

---

## 1. Recovery Architecture Overview

### Entry Point
- `onModuleInit()` (line 89-96): Fire-and-forget call to `recoverRuntimeState()` on application startup
- No shutdown lifecycle hook (`onModuleDestroy`) implemented
- No periodic reconciliation job exists

### Recovery Function
- `recoverRuntimeState()` (line 791-821): Single-pass reconciliation of non-terminal sessions

---

## 2. Recoverable vs Terminal States

### Terminal States (no outgoing transitions)
| State | Transitions | Recovery Action |
|-------|-------------|-----------------|
| ENDED | ∅ | Skip — never resurrect |
| CANCELLED | ∅ | Skip — never resurrect |
| FAILED | ∅ | Skip — never resurrect |

### Recoverable States
| State | Recovery Behavior | Assessment |
|-------|-------------------|------------|
| CREATED | Not queried by recovery | NOT TESTED |
| PREPARING | Queried; checks MediaMTX publishing | PASS |
| PUBLISHING | Queried; checks MediaMTX publishing | PASS |
| LIVE | Queried; if MediaMTX not publishing → INTERRUPTED | PASS |
| INTERRUPTED | Queried; if MediaMTX publishing → LIVE | PASS |
| ENDING | **Skipped** (line 793) | FAIL — stuck ENDING never recovered |

---

## 3. Finding Classification

### Category A: State Transition Safety

| # | Finding | Classification | Evidence |
|---|---------|----------------|----------|
| A1 | Terminal states have empty transition sets | PASS | `live.enums.ts` lines 76-78 |
| A2 | `recoverRuntimeState` never transitions to terminal states | PASS | Lines 791-821 — only transitions to LIVE/INTERRUPTED |
| A3 | Stuck ENDING sessions are skipped entirely | FAIL | Line 793: `where: { status: In([PREPARING, PUBLISHING, LIVE, INTERRUPTED]) }` — ENDING excluded |
| A4 | No mechanism to resume or complete a stuck ENDING session | FAIL | No timeout or retry for ENDING sessions |
| A5 | `markPublishingByPath` guards against terminal states | PASS | Lines 751-753 |
| A6 | `interruptByPath` guards against terminal states | PASS | Lines 780-781 |
| A7 | `authorizePublish` checks `publish_token_revoked_at` | PASS | Line 729 |
| A8 | `authorizePublish` rejects terminal states | PASS | Lines 731-732 |

### Category B: Orphaned Resource Detection

| # | Finding | Classification | Evidence |
|---|---------|----------------|----------|
| B1 | Orphaned MediaMTX paths (DB=terminal, path exists) not detected | FAIL | Recovery only queries non-terminal sessions; no global path scan |
| B2 | Orphaned MediaMTX publishers (DB=terminal, publisher active) not kicked | FAIL | No publisher kick during recovery |
| B3 | Orphaned Redis state keys (DB=terminal, Redis=LIVE) not cleaned | FAIL | `redisSetState` only called during active operations; no recovery cleanup |
| B4 | Orphaned streaming-node assignments not released | FAIL | `releaseSessionAssignments` only called during termination |
| B5 | Orphaned MediaMTX paths for deleted/unknown sessions not scanned | FAIL | No `getWebRTCSessions` or path listing during recovery |

### Category C: Redis State Reconciliation

| # | Finding | Classification | Evidence |
|---|---------|----------------|----------|
| C1 | Redis state overwritten without CAS during recovery | FAIL | Line 1009: `redis.set(key, status, 'EX', 3600)` — no version check |
| C2 | Viewer count can resurrect via heartbeat during termination | FAIL | `touchViewerPresence` (line 932) doesn't check session status |
| C3 | Expired viewer presence cleaned up during recovery | PASS | Lines 813-819: bulk expire stale viewers |
| C4 | Redis viewer set/count not reconciled with DB viewer sessions | FAIL | `activeViewerCountEntity` reads Redis, not DB; no sync during recovery |
| C5 | Redis state for terminal sessions not deleted | FAIL | `redisDeleteViewerCount` only called during termination flow |

### Category D: MediaMTX Availability

| # | Finding | Classification | Evidence |
|---|---------|----------------|----------|
| D1 | Per-session catch handles MediaMTX errors | PASS | Lines 809-811 |
| D2 | No explicit deferral when MediaMTX is unavailable | FAIL | No `mediaMtx.healthCheck()` before recovery; sessions marked interrupted regardless |
| D3 | Recovery does not distinguish "unavailable" from "not publishing" | FAIL | `isPathPublishing` catch returns `{known: false, publishing: false}` — both treated same |
| D4 | No retry/backoff for MediaMTX calls during recovery | FAIL | Single attempt per session |

### Category E: Redis Availability

| # | Finding | Classification | Evidence |
|---|---------|----------------|----------|
| E1 | Redis calls wrapped in `.catch(() => {})` | PASS | Lines 120, 165, 198, etc. |
| E2 | No explicit handling when Redis is null (not configured) | NOT TESTED | `@Optional() @Inject(LIVE_REDIS)` — redis can be null; behavior not verified |
| E3 | Viewer count falls back to DB when Redis unavailable | PASS | Line 992: `return this.viewerSessions.count(...)` |
| E4 | No Redis health check before recovery | FAIL | No `redis.ping()` before reconciliation |

### Category F: Idempotency & Concurrency

| # | Finding | Classification | Evidence |
|---|---------|----------------|----------|
| F1 | No lock prevents overlapping recovery executions | FAIL | `onModuleInit` fire-and-forget; no mutex/flag |
| F2 | Recovery can run concurrently with termination flows | FAIL | No coordination between `recoverRuntimeState` and `stopOrEnd`/`forceTerminate` |
| F3 | Repeated recovery runs produce same result | NOT TESTED | No test exists |
| F4 | `transitionToLiveIfVerified` re-reads session before update | PASS | Line 846: `findOne` before save |

### Category G: Publisher Token Safety

| # | Finding | Classification | Evidence |
|---|---------|----------------|----------|
| G1 | `publish_token_revoked_at` prevents `authorizePublish` | PASS | Line 729 |
| G2 | Recovery does not check or restore token state | PASS | Recovery never modifies tokens |
| G3 | Recovery does not revoke tokens for orphaned sessions | FAIL | No token revocation during recovery |
| G4 | Late auth callback after terminal state rejected | PASS | `markPublishingByPath` lines 751-753 |

### Category H: Viewer Presence & Count

| # | Finding | Classification | Evidence |
|---|---------|----------------|----------|
| H1 | Stale viewers expired via DB query | PASS | Lines 813-819 |
| H2 | Redis viewer set/count not cleaned during recovery | FAIL | No `redis.del` for viewer keys during recovery |
| H3 | Viewer count can go negative (guarded with `Math.max(0, ...)`) | PASS | Line 961 |
| H4 | `expireAllViewerPresence` cleans Redis during termination | PASS | Lines 905-911 |

### Category I: Streaming Node Assignments

| # | Finding | Classification | Evidence |
|---|---------|----------------|----------|
| I1 | Assignments released during termination | PASS | `releaseSessionAssignments` called in end/cancel/force |
| I2 | Assignments not released during recovery for orphaned sessions | FAIL | No `releaseSessionAssignments` in `recoverRuntimeState` |
| I3 | No node health check during recovery | FAIL | `StreamAssignmentService` not queried during recovery |

### Category J: Logging & Observability

| # | Finding | Classification | Evidence |
|---|---------|----------------|----------|
| J1 | Recovery logs reconciled/ended/failed/expired counts | PASS | Line 92-93 |
| J2 | Per-session failure logged with session ID | PASS | Line 810 |
| J3 | No structured logging for recovery decisions | FAIL | Only counts, no per-session action/reason |
| J4 | No credential exposure in logs | PASS | No token/hash logged |

---

## 4. Summary Matrix

| Category | PASS | FAIL | NOT TESTED | Total |
|----------|------|------|------------|-------|
| State Transition Safety | 6 | 2 | 0 | 8 |
| Orphaned Resource Detection | 0 | 5 | 0 | 5 |
| Redis State Reconciliation | 1 | 3 | 1 | 5 |
| MediaMTX Availability | 1 | 3 | 0 | 4 |
| Redis Availability | 2 | 1 | 1 | 4 |
| Idempotency & Concurrency | 1 | 2 | 1 | 4 |
| Publisher Token Safety | 3 | 1 | 0 | 4 |
| Viewer Presence & Count | 2 | 1 | 0 | 3 |
| Streaming Node Assignments | 1 | 2 | 0 | 3 |
| Logging & Observability | 2 | 1 | 0 | 3 |
| **TOTAL** | **19** | **21** | **3** | **43** |

---

## 5. Critical Gaps Requiring Fix

### CG-1: Stuck ENDING Sessions Never Recovered
- **Impact**: If a termination flow crashes mid-flight (after setting ENDING, before reaching ENDED), the session is permanently stuck
- **Fix**: Add ENDING sessions to recovery candidates; check if MediaMTX publisher is gone and token is revoked; if so, complete the termination

### CG-2: No Orphaned Resource Detection
- **Impact**: MediaMTX paths/publishers, Redis keys, and streaming assignments persist after DB terminal state
- **Fix**: Add global scan of MediaMTX paths/sessions and Redis keys; clean up any that reference terminal DB sessions

### CG-3: No Recovery Lock
- **Impact**: Concurrent recovery runs (startup + manual trigger) can race
- **Fix**: Add in-memory boolean flag to prevent overlapping execution within single process

### CG-4: No Redis/MediaMTX Availability Distinction
- **Impact**: Sessions incorrectly marked INTERRUPTED when MediaMTX is simply down
- **Fix**: Health check before recovery; defer reconciliation if dependency unavailable

### CG-5: No Structured Recovery Logging
- **Impact**: Cannot audit what recovery did per session
- **Fix**: Log per-session action with reason and outcome

---

## 6. Authority Rules for Reconciliation

| Source | Authority For | Notes |
|--------|--------------|-------|
| PostgreSQL | Session status, token state, viewer records | Source of truth for business state |
| Redis | Presence, viewer count, ephemeral state | Derived from PostgreSQL; can be rebuilt |
| MediaMTX | Active publishers, paths, WebRTC sessions | Runtime truth for streaming; must be cleaned to match DB |

**Reconciliation Priority**:
1. If DB says terminal (ENDED/CANCELLED/FAILED): clean MediaMTX + Redis, never resurrect
2. If DB says non-terminal: check MediaMTX for actual publisher; reconcile Redis state
3. If MediaMTX unavailable: defer, do not mark sessions interrupted
4. If Redis unavailable: skip Redis reconciliation, DB remains authoritative

---

## 7. Recommended Implementation Order

1. **CG-3**: Add recovery lock (in-memory flag)
2. **CG-1**: Include ENDING sessions in recovery with completion logic
3. **CG-4**: Add health checks before recovery
4. **CG-5**: Add structured per-session logging
5. **CG-2**: Add orphaned resource detection (MediaMTX paths + Redis keys)
6. **C4**: Reconcile viewer counts during recovery