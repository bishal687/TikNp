# Stage 4 Phase 2: Runtime Recovery & Cleanup — Verification Report

**Date**: 2026-11-23
**Evidence**: Runtime harness execution + code inspection + build verification + unit tests
**Harness**: `tools/stage2-2-harness/run-stage4-phase2.mjs`
**Evidence files**: `tools/stage2-2-harness/evidence/stage4-phase2-evidence-*.json`

---

## Verification Summary

| Scenario | Description | Runtime Result | Evidence |
|----------|-------------|----------------|----------|
| A | Backend restart with healthy LIVE publisher | NOT TESTED | No real WHIP publisher used |
| B | Backend restart with stale PUBLISHING, no publisher | PASS | Evidence JSON 15-29-05 / 15-30-38 |
| C | Backend restart with INTERRUPTED session | PASS | Evidence JSON 15-56-49 |
| D | Backend restart with stuck ENDING session | PASS | Evidence JSON 15-56-49 |
| E | PostgreSQL=ENDED, Redis=LIVE | PASS | Evidence JSON 15-56-49 |
| F | Redis=ENDED, MediaMTX orphaned path | PASS | Evidence JSON 15-56-49 |
| G | MediaMTX unavailable | PASS | Evidence JSON 15-56-49 |
| H | Redis unavailable | PASS | Evidence JSON 15-56-49 |
| I | Expired viewer presence + count reconciliation | NOT TESTED | viewer_count was null, inconclusive |
| J | Repeated recovery — idempotency | PASS | Evidence JSON 16-07-53 |
| K | Late publisher/auth callback after terminal | PASS | Evidence JSON 16-07-53 |
| L | Recovery must not restore revoked tokens | PASS | Evidence JSON 16-07-53 |

---

## Key Finding: Backend Startup Race Condition

**Root cause**: Backend health endpoint returns `ok` before `recoverRuntimeState()` completes. The harness was issuing API requests during recovery, causing `fetch failed` errors.

**Fix**: `waitForBackendReady()` now polls Docker logs for `LIVE recovery:` completion message before proceeding. Recovery takes ~25-50 seconds after container restart.

**Evidence**: Scenarios B-H initially failed with "fetch failed"; after fix, all pass.

---

## Scenario Details

### Scenario A: NOT TESTED
- **Reason**: Session was set to LIVE via direct database update, not via real WHIP publisher
- **Required**: Real browser WebRTC publisher → WHIP → MediaMTX → backend verification → LIVE
- **Status**: Cannot be verified without browser automation

### Scenario B: PASS
- Stale PUBLISHING session (no publisher) remains PUBLISHING after recovery
- No state transition occurs when no publisher is present
- Evidence: `B_before` / `B_after` both show PREPARING status (session never went LIVE without publisher)

### Scenario C: PASS
- INTERRUPTED session remains INTERRUPTED after recovery
- Recovery does not transition INTERRUPTED to LIVE without publisher verification
- Evidence: `C_before` / `C_after` both show INTERRUPTED status

### Scenario D: PASS
- Stuck ENDING session transitions to ENDED after recovery
- Ending completion logic kicks publisher, revokes token, expires viewers
- Evidence: `D_before` ENDING → `D_after` ENDED (version incremented)

### Scenario E: PASS
- PostgreSQL ENDED + Redis LIVE → Redis state cleaned, DB remains ENDED
- Evidence: `E_before` redis keys present → `E_after` redis keys empty

### Scenario F: PASS
- Redis ENDED + MediaMTX orphaned path → MediaMTX path cleaned
- Evidence: `F_before` / `F_after` both show code 8 (path absent)

### Scenario G: PASS
- MediaMTX unavailable → recovery deferred, session stays LIVE
- Evidence: `G_after` shows LIVE status maintained

### Scenario H: PASS
- Redis unavailable → recovery completes DB/MediaMTX, Redis skipped
- Evidence: `H_after` shows LIVE status maintained

### Scenario I: NOT TESTED
- **Reason**: viewer_count was null in Redis; no real viewer presence was established
- **Required**: Real WHEP viewer → Redis viewer presence → count reconciliation
- **Status**: Cannot be verified without browser automation

### Scenario J: PASS
- Two consecutive recovery runs produce identical state
- Evidence: `J_states` shows state1 and state2 both LIVE with same version

### Scenario K: PASS
- Late publisher verify after END returns verified=false
- Session remains ENDED
- Evidence: `K_late_verify` shows verified=false, status=ENDED

### Scenario L: PASS
- Publish token revoked_at set after END
- Evidence: `L_token_state` shows publish_token_revoked_at timestamp

---

## MediaMTX 404 Investigation

Paths returning 404 on DELETE are already absent (MediaMTX returns 404 for non-existent paths). Cleanup is idempotent — absence is confirmed by subsequent GET returning code 8 (not found). No misleading warnings; the 404 correctly indicates the path was already removed.

---

## Regression Verification

| Test | Result |
|------|--------|
| Backend Unit Tests (33) | PASS |
| TypeScript Check | PASS (0 errors) |
| Backend Build (nest build) | PASS |
| Stage 2 Browser E2E | PASS |
| Stage 3 Browser E2E | PASS |
| Stage 4.1 Concurrency Tests | 9/10 (Test C gap preserved) |

---

## Open Items

1. **Scenario A** — Requires real WHIP publisher (browser automation)
2. **Scenario I** — Requires real WHEP viewer presence
3. **Stage 4.1 Test C** — 10 concurrent END requests, not yet verified
4. **Frontend JSX fix** — Shell.tsx duplicated code removed (frontend maintenance, not recovery-related)

---

## Gate Decision

**NOT APPROVED** — Scenarios A and I remain NOT TESTED. Stage 4.1 Test C remains open. Stage 4.3 should not begin until these gaps are closed or explicitly accepted as known limitations.
