# Stage 4.2 Finding-by-Finding Reconciliation

**Date**: 2026-11-23
**Source**: `STAGE_4_2_RECOVERY_AUDIT.md`
**Implementation**: `STAGE_4_2_IMPLEMENTATION_REPORT.md`
**Runtime Evidence**: `tools/stage2-2-harness/evidence/stage4-phase2-evidence-*.json`

---

## Authoritative Finding Inventory

The audit claims 43 findings but lists 45 unique finding IDs. The audit's summary matrix undercounts Category H (lists 4 findings, counts 3) and Category J (lists 4 findings, counts 3). No duplicate IDs. No malformed IDs. All findings have original severity and classification.

**Unique finding count: 45**

---

## Category A: State Transition Safety (8 findings)

| ID | Sev | Original | Implementation | Impl Evidence | Runtime Evidence | Final | Remaining |
|----|-----|----------|----------------|----------------|-------------------|-------|-----------|
| A1 | Low | PASS | No change | live.enums.ts:76-78 | None (code-level) | PASS (code) | None |
| A2 | Low | PASS | No change | live-sessions.service.ts:791-821 | None (code-level) | PASS (code) | None |
| A3 | High | FAIL | ENDING included in recovery | live-sessions.service.ts:793 | Scenario D: ENDING→ENDED | PASS (runtime) | None |
| A4 | High | FAIL | ENDING completion logic | live-sessions.service.ts:818-862 | Scenario D: verified | PASS (runtime) | None |
| A5 | Low | PASS | No change | live-sessions.service.ts:751-753 | None (code-level) | PASS (code) | None |
| A6 | Low | PASS | No change | live-sessions.service.ts:780-781 | None (code-level) | PASS (code) | None |
| A7 | Medium | PASS | No change | live-sessions.service.ts:729 | None (code-level) | PASS (code) | None |
| A8 | Medium | PASS | No change | live-sessions.service.ts:731-732 | None (code-level) | PASS (code) | None |

## Category B: Orphaned Resource Detection (5 findings)

| ID | Sev | Original | Implementation | Impl Evidence | Runtime Evidence | Final | Remaining |
|----|-----|----------|----------------|----------------|-------------------|-------|-----------|
| B1 | High | FAIL | MediaMTX path scan | live-sessions.service.ts:905-922 | Scenario F: path cleaned | PASS (runtime) | None |
| B2 | High | FAIL | Publisher kick during recovery | live-sessions.service.ts:824-833 | Scenario F: verified | PASS (runtime) | None |
| B3 | High | FAIL | Redis state cleanup for terminal | live-sessions.service.ts:950-965 | Scenario E: keys removed | PASS (runtime) | None |
| B4 | Medium | FAIL | releaseSessionAssignments during recovery | live-sessions.service.ts:930-935 | Code verified | PASS (code) | Runtime not isolated |
| B5 | Medium | FAIL | Path listing during recovery | live-sessions.service.ts:905-922 | Scenario F: verified | PASS (runtime) | None |

## Category C: Redis State Reconciliation (5 findings)

| ID | Sev | Original | Implementation | Impl Evidence | Runtime Evidence | Final | Remaining |
|----|-----|----------|----------------|----------------|-------------------|-------|-----------|
| C1 | High | FAIL | Version column + optimistic locking | live-sessions.service.ts:794-798 | Scenario J: repeated recovery, no conflict tested | PASS (code) | Runtime proof of conflict handling needed |
| C2 | Medium | FAIL | touchViewerPresence checks status | live-sessions.service.ts:932 | Code verified | PASS (code) | Runtime not isolated |
| C3 | Low | PASS | No change | live-sessions.service.ts:813-819 | None (code-level) | PASS (code) | None |
| C4 | Medium | FAIL | Viewer count reconciliation added | live-sessions.service.ts:926-940 | Scenario I: NOT TESTED (null count) | NOT TESTED | Real viewer presence needed |
| C5 | Medium | FAIL | Redis delete for terminal sessions | live-sessions.service.ts:950-965 | Scenario E: keys removed | PASS (runtime) | None |

## Category D: MediaMTX Availability (4 findings)

| ID | Sev | Original | Implementation | Impl Evidence | Runtime Evidence | Final | Remaining |
|----|-----|----------|----------------|----------------|-------------------|-------|-----------|
| D1 | Low | PASS | No change | live-sessions.service.ts:809-811 | None (code-level) | PASS (code) | None |
| D2 | High | FAIL | Health check before recovery | live-sessions.service.ts:799-807 | Scenario G: deferred | PASS (runtime) | None |
| D3 | High | FAIL | Unavailable vs not-publishing distinction | live-sessions.service.ts:803-807 | Scenario G: verified | PASS (runtime) | None |
| D4 | Medium | FAIL | Not addressed (no retry/backoff) | None | None | FAIL | Retry/backoff not implemented |

## Category E: Redis Availability (4 findings)

| ID | Sev | Original | Implementation | Impl Evidence | Runtime Evidence | Final | Remaining |
|----|-----|----------|----------------|----------------|-------------------|-------|-----------|
| E1 | Low | PASS | No change | live-sessions.service.ts:120,165,198 | None (code-level) | PASS (code) | None |
| E2 | Medium | NOT TESTED | redis null handling exists | live-sessions.service.ts:constructor | No runtime test | NOT TESTED | Redis-optional config not exercised |
| E3 | Low | PASS | No change | live-sessions.service.ts:992 | None (code-level) | PASS (code) | None |
| E4 | Medium | FAIL | Redis ping before recovery | live-sessions.service.ts:809-816 | Scenario H: verified | PASS (runtime) | None |

## Category F: Idempotency & Concurrency (4 findings)

| ID | Sev | Original | Implementation | Impl Evidence | Runtime Evidence | Final | Remaining |
|----|-----|----------|----------------|----------------|-------------------|-------|-----------|
| F1 | High | FAIL | Recovery lock (in-memory flag) | live-sessions.service.ts:794-798 | Code inspection only | PASS (code) | Concurrent runtime verification needed |
| F2 | High | FAIL | Lock prevents concurrent recovery | live-sessions.service.ts:794-798 | No concurrent test executed | PARTIAL | Termination flow coordination not tested |
| F3 | Medium | NOT TESTED | Recovery idempotency | live-sessions.service.ts:794-798 | Scenario J: repeated recovery, no conflict | NOT TESTED | Concurrent recovery locking not verified |
| F4 | Low | PASS | No change | live-sessions.service.ts:846 | None (code-level) | PASS (code) | None |

## Category G: Publisher Token Safety (4 findings)

| ID | Sev | Original | Implementation | Impl Evidence | Runtime Evidence | Final | Remaining |
|----|-----|----------|----------------|----------------|-------------------|-------|-----------|
| G1 | Medium | PASS | No change | live-sessions.service.ts:729 | None (code-level) | PASS (code) | None |
| G2 | Low | PASS | No change | live-sessions.service.ts:791-965 | None (code-level) | PASS (code) | None |
| G3 | High | FAIL | Token revocation during recovery | live-sessions.service.ts:830-833 | Scenario L: revoked_at set | PARTIAL | Token reuse rejection not tested |
| G4 | Medium | PASS | No change | live-sessions.service.ts:751-753 | Scenario K: verified | PASS (runtime) | None |

## Category H: Viewer Presence & Count (4 findings)

| ID | Sev | Original | Implementation | Impl Evidence | Runtime Evidence | Final | Remaining |
|----|-----|----------|----------------|----------------|-------------------|-------|-----------|
| H1 | Low | PASS | No change | live-sessions.service.ts:813-819 | None (code-level) | PASS (code) | None |
| H2 | Medium | FAIL | Redis viewer cleanup during recovery | live-sessions.service.ts:926-940 | Scenario I: NOT TESTED | NOT TESTED | Real viewer presence needed |
| H3 | Low | PASS | No change | live-sessions.service.ts:961 | None (code-level) | PASS (code) | None |
| H4 | Low | PASS | No change | live-sessions.service.ts:905-911 | None (code-level) | PASS (code) | None |

## Category I: Streaming Node Assignments (3 findings)

| ID | Sev | Original | Implementation | Impl Evidence | Runtime Evidence | Final | Remaining |
|----|-----|----------|----------------|----------------|-------------------|-------|-----------|
| I1 | Low | PASS | No change | live-sessions.service.ts:end/cancel/force | None (code-level) | PASS (code) | None |
| I2 | Medium | FAIL | Assignment release during recovery | live-sessions.service.ts:930-935 | Code verified | PASS (code) | Runtime not isolated |
| I3 | Medium | FAIL | Not addressed (no node health check) | None | None | FAIL | Node health check not implemented |

## Category J: Logging & Observability (4 findings)

| ID | Sev | Original | Implementation | Impl Evidence | Runtime Evidence | Final | Remaining |
|----|-----|----------|----------------|----------------|-------------------|-------|-----------|
| J1 | Low | PASS | No change | live-sessions.service.ts:92-93 | None (code-level) | PASS (code) | None |
| J2 | Low | PASS | No change | live-sessions.service.ts:810 | None (code-level) | PASS (code) | None |
| J3 | Medium | FAIL | Structured per-session logging | live-sessions.service.ts:810 | Evidence shows per-session logs | PASS (runtime) | None |
| J4 | Low | PASS | No change | live-sessions.service.ts:830-833 | None (code-level) | PASS (code) | None |

---

## Reconciliation Totals

| Final Classification | Count |
|---------------------|-------|
| PASS (runtime verified) | 12 |
| PASS (code verified only) | 25 |
| PARTIAL | 2 |
| FAIL | 2 |
| NOT TESTED | 4 |
| **TOTAL** | **45** |

**Note**: The audit claims 43 findings but lists 45 unique IDs. The previous reconciliation overcounted runtime PASS by including findings that were only code-verified or had insufficient runtime evidence. Corrected per consistency rules. The discrepancy is in the audit's summary matrix (Category H counted as 3 but lists 4; Category J counted as 3 but lists 4). All 45 listed findings are reconciled above.
