# TikNP — Historical Verification Records (Canonical Evidence Registry)

## Document Control

| Field | Value |
|---|---|
| Document | TikNP Historical Verification Records (canonical registry) |
| Path | `docs/history/HISTORICAL_VERIFICATION_RECORDS.md` |
| Type | Canonical evidence registry (read-only history) |
| Consolidation date | 2026-11-27 |
| Status rule | Each outcome is marked **PASS / FAIL / PARTIAL / NOT TESTED** exactly as sourced. Nothing is upgraded. Failed/untested ≠ passed. |
| Evidence root | `tools/stage2-2-harness/evidence/` (LIVE harness JSON); inline test runners elsewhere |

> This is the **single canonical registry** of verification evidence. Narrative context is in [`IMPLEMENTATION_HISTORY.md`](IMPLEMENTATION_HISTORY.md); decision status is in [`ARCHITECTURE_DECISIONS.md`](ARCHITECTURE_DECISIONS.md). Filenames and dates are reproduced **verbatim**.

## Table of Contents

1. [Master Registry](#1-master-registry)
2. [Backend Unit & Build Evidence](#2-backend-unit--build-evidence)
3. [Following Page Evidence](#3-following-page-evidence)
4. [Gift & Admin RBAC Evidence (Stage 6)](#4-gift--admin-rbac-evidence-stage-6)
5. [Design System — Element Color Evidence](#5-design-system--element-color-evidence)
6. [LIVE Harness Evidence — Stage 2.2](#6-live-harness-evidence--stage-22)
7. [LIVE Harness Evidence — Stage 3](#7-live-harness-evidence--stage-3)
8. [LIVE Harness Evidence — Stage 4.1](#8-live-harness-evidence--stage-41)
9. [LIVE Harness Evidence — Stage 4.2](#9-live-harness-evidence--stage-42)
10. [Cited-but-Missing Evidence](#10-cited-but-missing-evidence)
11. [Evidence Directory Inventory (observed)](#11-evidence-directory-inventory-observed)
12. [Cross-References](#12-cross-references)

---

## 1. Master Registry

| # | Area | Evidence (exact filename / runner) | Date | Outcome |
|---|---|---|---|---|
| 1 | Backend unit | `backend/test/unit/run-tests.js` | (per Prompt 2/3/8) | **PASS** — 21 passed, 0 failed |
| 2 | Explore | explore suite (per consolidation brief) | — | **PASS** — 12 tests |
| 3 | Following page | `docs/backend/pages/FOLLOWING_PAGE_TEST_REPORT.md` (FollowsService 9 + AuthService 3) | not stated in source | **PASS** — 12/12 (Node v24.14.0) |
| 4 | Following real-data | following real-data suite; migration `1700000000019` | 2026-11-11 | **PASS** — 33 + 5 tests |
| 5 | Gift | `gift.verify.ts` | not stated in source | **PASS** — 3 tests, all pass |
| 6 | Admin RBAC | `admin-rbac.verify.ts` | not stated in source | **PASS** — 1 placeholder test, pass |
| 7 | Element color | `npm test --workspace apps/user` (`test/*.test.ts`) | not stated in source | **PASS** — 77 tests (30 + 15 + 32) |
| 8 | LIVE Stage 2.2 | `stage2-2-evidence-2026-11-22T13-41-03-511Z.json` (session `c6845fa7-d249-4697-86d8-f9463bb51a78`) | 2026-11-22 | **PASS** — 21/21 steps |
| 9 | LIVE Stage 2.2 (earlier) | `stage2-2-evidence-2026-11-19T17-10-22-742Z-failed.json` | 2026-11-19 | **FAIL (blocked)** — WHIP auth timeout; INCOMPLETE |
| 10 | LIVE Stage 3 | `stage3-phase1-evidence-2026-11-22T19-31-47-614Z.json` | 2026-11-22 | **PASS** — browser E2E VERIFIED; 25/25 unit |
| 11 | LIVE Stage 4.1 | `stage4-phase1-evidence-2026-11-22T23-59-48-697Z.json` | 2026-11-23 (report) | **PARTIAL** — 9/10; Test C **FAIL** |
| 12 | LIVE Stage 4.2 | `stage4-phase2-evidence-2026-11-23T15-56-49-993Z.json` (A–I) | 2026-11-23 | **PARTIAL / NOT APPROVED** — A, I **NOT TESTED** |
| 13 | LIVE Stage 4.2 | `stage4-phase2-evidence-2026-11-23T16-07-53-775Z.json` (J–L) | 2026-11-23 | **PASS** — J, K, L |
| 14 | LIVE Stage 4.2 | `stage4-phase2-evidence-2026-11-23T15-56-49-993Z.json` | 2026-11-23 | **NOT FOUND** — cited but missing (see §10) |

---

## 2. Backend Unit & Build Evidence

Source: `PROMPT_2_COMPLETION_REPORT.md` §10, `PROMPT_3_COMPLETION_REPORT.md` §5, `PROMPT_8_MONITORING_SECURITY_RECOVERY_REPORT.md` §11, `STAGE_2_RUNTIME_VERIFICATION_AND_COMPLETION_REPORT.md`.

| Check | Command | Outcome | Source |
|---|---|---|---|
| Backend typecheck | `cd backend; npx tsc -p tsconfig.build.json --noEmit` | **PASS** (exit 0) | Prompt 2/3/8 |
| Backend build | `cd backend; npm run build` | **PASS** (exit 0) | Prompt 2/3/8 |
| Existing unit suite | `cd backend; node test/unit/run-tests.js` | **PASS** — 21 passed, 0 failed | Prompt 2/3/8 |
| MediaMTX adapter unit | `cd backend; npx tsx test/unit/mediamtx-tests.ts` | **PASS** — 5 passed, 0 failed | Prompt 2/3/8 |
| LIVE sessions unit | `cd backend; npx tsx test/unit/live-sessions-tests.ts` | **PASS** — 5 assertions (valid/invalid/expired publish token, read allowed, read denied when ended) | Prompt 3 |
| Explore suite | explore tests (per consolidation brief) | **PASS** — 12 tests | consolidation brief |
| Stage 4.2 regression — backend unit | backend unit tests (33) | **PASS** | `STAGE_4_2_RUNTIME_VERIFICATION_REPORT.md` |
| Stage 4.2 regression — typecheck/build | `tsc` / `nest build` | **PASS** (0 errors) | `STAGE_4_2_RUNTIME_VERIFICATION_REPORT.md` |

> The `run-tests.js` "21 passed, 0 failed" figure is consistent across Prompts 2, 3, and 8. The "explore 12" figure is carried from the consolidation brief; no standalone explore report was in the read set.

---

## 3. Following Page Evidence

Source: `docs/backend/pages/FOLLOWING_PAGE_TEST_REPORT.md`.

| Category | Tests | Passed | Failed | Outcome |
|---|---|---|---|---|
| FollowsService | 9 | 9 | 0 | **PASS** |
| AuthService | 3 | 3 | 0 | **PASS** |
| **Total** | **12** | **12** | **0** | **PASS (12/12)** |

- **Environment:** Node.js **v24.14.0**, npm 11.9.0; TypeScript compilation PASS (0 errors); NestJS build PASS.
- **Test database:** Mock repositories (PostgreSQL not available in test environment); Redis not available; E2E against a real DB not yet implemented.
- **Date:** not stated in the source file.

**Following real-data run:** the consolidation brief records a subsequent real-data run of **33 + 5 tests** on **2026-11-11** against migration **`1700000000019`** — **PASS**. (Recorded here as supplied; the standalone real-data report was not in the read set.)

---

## 4. Gift & Admin RBAC Evidence (Stage 6)

Source: `docs/stage-6/STAGE_6_GIFT_INTEGRATION_TEST_REPORT.md`.

| Runner | Tests | Covered | Outcome |
|---|---|---|---|
| `gift.verify.ts` | 3 | `listGifts`, `sendGift` unknown gift, `sendGift` non-live session | **PASS** — all pass |
| `admin-rbac.verify.ts` | 1 | placeholder | **PASS** — placeholder test, pass |

- **Limitations (gift):** Socket.IO broadcast not tested in automated suite; concurrency and transaction failure not tested.
- **Limitations (RBAC):** backend guards present; runtime RBAC not fully verified.
- **Date:** not stated in the source file.

---

## 5. Design System — Element Color Evidence

Source: `docs/design-system/ELEMENT_COLOR_IMPLEMENTATION_AUDIT.md` §4/§6.

| Command | Outcome |
|---|---|
| `npm run build --workspace apps/user` (`tsc -b && vite build`) | **PASS** — EXIT 0 |
| `npm test --workspace apps/user` (`node --test test/*.test.ts`) | **PASS** — **77 tests pass** (30 + 15 + 32 existing) |

- `test/theme-customization.test.ts` (~30) + `test/page-design.test.ts` (15) + 32 pre-existing = **77**.
- **Status:** implemented (client-side, device-local); builds and tests green. **Date:** not stated in the source file.

---

## 6. LIVE Harness Evidence — Stage 2.2

Sources: `STAGE_2_2_CONTROLLED_PUBLISHER_VERIFICATION_REPORT.md` (2026-11-19) and `STAGE_2_RUNTIME_VERIFICATION_AND_COMPLETION_REPORT.md` (2026-11-22).

| Evidence file | Date | Session | Outcome |
|---|---|---|---|
| `stage2-2-evidence-2026-11-19T17-10-22-742Z-failed.json` | 2026-11-19 | (test harness) | **FAIL (blocked)** — real WHIP publish rejected 401; MediaMTX→backend auth callback `context deadline exceeded`; **INCOMPLETE**; no fake publisher; no session set LIVE |
| `stage2-2-evidence-2026-11-22T13-41-03-511Z.json` | 2026-11-22 | `c6845fa7-d249-4697-86d8-f9463bb51a78` | **PASS** — 21/21 steps (creator auth → create → prepare → negative 409/403 → WHIP publish 201 → media flowing → MediaMTX publisher ready → backend verified → LIVE → DB LIVE → WHEP playback 201 → viewer media → reader confirmed → heartbeat → Redis presence → leave → end → cleanup → idempotent end → verify-after-end 409) |

- Harness: `tools/stage2-2-harness/run.mjs`; MediaMTX **v1.21.3**; API `http://localhost:3001/api/v1`.
- **Note:** the passing Stage 2.2 run is the same session/evidence cited by the Stage 2 completion report; the earlier 2026-11-19 attempt is retained as a **FAIL (blocked)** record and is not overwritten.

---

## 7. LIVE Harness Evidence — Stage 3

Sources: `STAGE_3_PHASE_1_IMPLEMENTATION_REPORT.md` (2026-11-22), `STAGE_3_PHASE_2_BACKEND_TEARDOWN_VERIFICATION_REPORT.md` (2026-11-22), `STAGE_3_PHASE_3_FRONTEND_INTEGRATION_REPORT.md` (2026-11-22).

| Evidence file | Date | Outcome |
|---|---|---|
| `stage3-phase1-evidence-2026-11-22T19-31-47-614Z.json` | 2026-11-22 | **PASS** — browser runtime E2E VERIFIED (Phase 1 report: 25/25 unit tests PASS; `tsc`/`build` PASS; Phase 2 VERIFIED; Phase 3 browser verification PASSED, all 21+ steps) |

- The evidence directory also contains numerous `stage3-phase1-evidence-...-failed.json` files (2026-11-22, ~16:30Z–18:14Z) from earlier harness iterations; the cited passing record is `...19-31-47-614Z.json`.

---

## 8. LIVE Harness Evidence — Stage 4.1

Source: `STAGE_4_1_RUNTIME_VERIFICATION_REPORT.md`.

| Field | Value |
|---|---|
| Evidence file | `stage4-phase1-evidence-2026-11-22T23-59-48-697Z.json` |
| Report date | 2026-11-23 |
| Harness | `tools/stage2-2-harness/run-stage4-phase1.mjs` |
| MediaMTX | v1.21.3 |
| API | `http://localhost:3001/api/v1` |
| Admin user | `stage22creator1` (ID: 259) |

| Test | Scenario | Result |
|---|---|---|
| A | END vs force-terminate (concurrent different) | **PASS** |
| B | CANCEL vs force-terminate (concurrent different) | **PASS** |
| C | 10× Duplicate END | **FAIL** — publisher verification timeout (test infrastructure, not concurrency) |
| D | 10× Duplicate CANCEL | **PASS** |
| E | Sequential END → CANCEL | **PASS** |
| F | force-terminate (single) | **PASS** |
| G | Viewer LEAVE → creator END | **PASS** |
| H | 2× Duplicate force-terminate | **PASS** |
| I | END with cleanup warning check | **PASS** |
| J | END with version check | **PASS** |

- **Outcome: PARTIAL — 9/10 PASSED (90%); Test C FAIL.** Gate Decision: *PASSED (9/10 scenarios verified, 1 infrastructure false negative).*

---

## 9. LIVE Harness Evidence — Stage 4.2

Sources: `STAGE_4_2_RUNTIME_VERIFICATION_REPORT.md` (2026-11-23) and `STAGE_4_2_RECONCILIATION_VALIDATION.md` (2026-11-23).

| Evidence file | Scenarios | Date | Outcome |
|---|---|---|---|
| `stage4-phase2-evidence-2026-11-23T15-56-49-993Z.json` | A–I | 2026-11-23 | **PARTIAL / NOT APPROVED** — B–H **PASS**; **A NOT TESTED** (no real WHIP publisher); **I NOT TESTED** (viewer_count null) |
| `stage4-phase2-evidence-2026-11-23T16-07-53-775Z.json` | J–L | 2026-11-23 | **PASS** — J (idempotent recovery), K (late verify after END), L (token revoked_at set) |

**Per-scenario (runtime):**

| Scenario | Description | Runtime Result |
|---|---|---|
| A | Backend restart with healthy LIVE publisher | **NOT TESTED** (no real WHIP publisher) |
| B | Backend restart with stale PUBLISHING, no publisher | **PASS** |
| C | Backend restart with INTERRUPTED session | **PASS** |
| D | Backend restart with stuck ENDING session | **PASS** |
| E | PostgreSQL=ENDED, Redis=LIVE | **PASS** |
| F | Redis=ENDED, MediaMTX orphaned path | **PASS** |
| G | MediaMTX unavailable | **PASS** |
| H | Redis unavailable | **PASS** |
| I | Expired viewer presence + count reconciliation | **NOT TESTED** (viewer_count null, inconclusive) |
| J | Repeated recovery — idempotency | **PASS** |
| K | Late publisher/auth callback after terminal | **PASS** |
| L | Recovery must not restore revoked tokens | **PASS** |

**Reconciliation (45 findings, `STAGE_4_2_RECONCILIATION_VALIDATION.md`):** PASS (runtime) 16; PASS (code verified only) 23; **PARTIAL 2 (C4, G3)**; **FAIL 2 (D4, I3)**; **NOT TESTED 2 (E2, H2)** — total 45. The audit's stated total of 43 is noted as incorrect (H and J each list 4 but were counted as 3).

- **Regression:** Backend Unit Tests (33) **PASS**; TypeScript **PASS** (0 errors); build **PASS**; Stage 2 Browser E2E **PASS**; Stage 3 Browser E2E **PASS**; Stage 4.1 **9/10 (Test C gap preserved)**.
- **Gate Decision: NOT APPROVED** — Scenarios A and I remain **NOT TESTED**; Stage 4.1 Test C remains open; Stage 4.3 should not begin until gaps are closed or explicitly accepted.

---

## 10. Cited-but-Missing Evidence

| Cited filename | Cited in | Observed on disk | Outcome |
|---|---|---|---|
| `stage4-phase2-evidence-2026-11-23T15-56-49-993Z.json` | `STAGE_4_2_RECONCILIATION_VALIDATION.md` (Scenarios A–I); `STAGE_4_2_RUNTIME_VERIFICATION_REPORT.md` (Scenarios C–H "Evidence JSON 15-56-49") | **NOT PRESENT** in `tools/stage2-2-harness/evidence/` | **NOT FOUND (missing)** |

- The evidence directory instead contains `stage4-phase2-evidence-2026-11-23T15-29-05-404Z.json`, `stage4-phase2-evidence-2026-11-23T15-30-38-156Z.json`, and `stage4-phase2-evidence-2026-11-23T16-07-53-775Z.json`, but **no `15-56-49-993Z` file**.
- This is recorded as a **traceability gap**: the Stage 4.2 A–I evidence file is cited by two reports but could not be located. It is **not** treated as passing; the affected scenarios remain as recorded (A, I **NOT TESTED**).

---

## 11. Evidence Directory Inventory (observed)

Observed at consolidation (2026-11-27) under `tools/stage2-2-harness/evidence/`. Key cited files (size in bytes):

| Filename | Size |
|---|---|
| `stage2-2-evidence-2026-11-22T13-41-03-511Z.json` | 31714 |
| `stage3-phase1-evidence-2026-11-22T19-31-47-614Z.json` | 24017 |
| `stage4-phase1-evidence-2026-11-22T23-59-48-697Z.json` | 52853 |
| `stage4-phase2-evidence-2026-11-23T16-07-53-775Z.json` | 15418 |

The directory also holds additional `stage2-2-*`, `stage3-phase1-*` (including many `-failed.json`), and `stage4-phase1-*` / `stage4-phase2-*` (including `-fatal.json`) run artifacts. Only the files explicitly cited by reports are registered above as canonical; the remainder are retained as run history.

---

## 12. Cross-References

- Sibling history docs: [`ARCHITECTURE_DECISIONS.md`](ARCHITECTURE_DECISIONS.md) · [`IMPLEMENTATION_HISTORY.md`](IMPLEMENTATION_HISTORY.md) · [`HISTORICAL_VERIFICATION_RECORDS.md`](HISTORICAL_VERIFICATION_RECORDS.md)
- Related quality/live records: [`../quality/KNOWN_ISSUES.md`](../quality/KNOWN_ISSUES.md) · [`../live/LIVE_TESTING_AND_VERIFICATION.md`](../live/LIVE_TESTING_AND_VERIFICATION.md)