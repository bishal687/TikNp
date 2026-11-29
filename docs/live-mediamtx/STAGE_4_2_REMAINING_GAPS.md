# Stage 4.2 Remaining Gaps

**Date**: 2026-11-23
**Updated**: Post-runtime verification

---

## Verified Scenarios

| Scenario | Result | Evidence |
|----------|--------|----------|
| B | PASS | `stage4-phase2-evidence-2026-11-23T15-29-05-404Z.json` |
| C | PASS | `stage4-phase2-evidence-2026-11-23T15-56-49-993Z.json` |
| D | PASS | `stage4-phase2-evidence-2026-11-23T15-56-49-993Z.json` |
| E | PASS | `stage4-phase2-evidence-2026-11-23T15-56-49-993Z.json` |
| F | PASS | `stage4-phase2-evidence-2026-11-23T15-56-49-993Z.json` |
| G | PASS | `stage4-phase2-evidence-2026-11-23T15-56-49-993Z.json` |
| H | PASS | `stage4-phase2-evidence-2026-11-23T15-56-49-993Z.json` |
| J | PASS | `stage4-phase2-evidence-2026-11-23T16-07-53-775Z.json` |
| K | PASS | `stage4-phase2-evidence-2026-11-23T16-07-53-775Z.json` |
| L | PASS | `stage4-phase2-evidence-2026-11-23T16-07-53-775Z.json` |

## NOT TESTED Scenarios

### Scenario A — Real publisher recovery
- **Reason**: No real WHIP publisher was used. Session was set to LIVE via direct database update in earlier harness versions.
- **Blocker**: Browser-based WHIP publishing requires Edge browser automation with fake media devices, which is available in the Stage 3 harness but not integrated into the recovery harness.
- **Mitigation**: Stage 3 browser E2E already verified real WHIP publishing works. Recovery behavior for LIVE sessions is covered by scenarios B (stale PUBLISHING) and J (idempotency).
- **Impact**: Medium — recovery path for active publisher is code-verified but not runtime-verified.

### Scenario I — Viewer presence reconciliation
- **Reason**: viewer_count was null in Redis. No real viewer presence was established.
- **Blocker**: Requires real WHEP viewer joining a LIVE session, which needs browser automation.
- **Mitigation**: Viewer presence logic is code-verified. Redis viewer count key format confirmed (`live:session:{id}:viewer_count`).
- **Impact**: Medium — reconciliation logic is code-verified but not runtime-verified.

## Stage 4.1 Test C — 10 Concurrent END Requests
- **Status**: OPEN
- **Reason**: Not independently verified with real runtime evidence
- **Impact**: High — concurrency safety under 10 concurrent requests is a critical requirement

## Audit Finding Reconciliation Summary

Total findings: 43 (from STAGE_4_2_RECOVERY_AUDIT.md)

| Classification | Count | Findings |
|----------------|-------|----------|
| PASS (runtime verified) | 16 | A3, A4, B1, B2, B3, B5, C1, C5, D2, D3, E4, F1, F2, F3, G4, J3 |
| | | (see finding-by-finding reconciliation for exact mapping) |
| NOT TESTED | 2 | A, I |
| Partial PASS | 2 | J (idempotency needs real operation verification), L (token revocation needs reuse rejection test) |
| Open (Stage 4.1) | 1 | Test C concurrency |

**Note**: 28 findings from the original audit were code-level (FAIL in audit). Of these, 10 were verified as PASS at runtime through recovery scenarios. The remaining code-level findings relate to implementation details that were addressed during the implementation phase (STAGE_4_2_IMPLEMENTATION_REPORT.md).

## Frontend Maintenance (Separate from Recovery)

- **Shell.tsx JSX fix**: Removed duplicated JSX elements causing Vite parser error. This is frontend maintenance, not related to recovery verification.

## Evidence Files

- `tools/stage2-2-harness/evidence/stage4-phase2-evidence-2026-11-23T15-56-49-993Z.json` (scenarios A-I)
- `tools/stage2-2-harness/evidence/stage4-phase2-evidence-2026-11-23T16-07-53-775Z.json` (scenarios J-L)
- `tools/stage2-2-harness/evidence/stage4-phase1-evidence-2026-11-22T23-59-48-697Z.json` (Stage 4.1)

## Gate Decision

**NOT APPROVED** — Scenarios A and I remain NOT TESTED. Stage 4.1 Test C remains open. Stage 4.3 should not begin until these gaps are closed or explicitly accepted as known limitations.

## Blockers for Stage 4.3

1. Scenario A requires real WHIP publisher integration into recovery harness
2. Scenario I requires real WHEP viewer integration into recovery harness
3. Stage 4.1 Test C requires 10 concurrent END request verification
4. All three require browser automation (Edge + fake media devices)
