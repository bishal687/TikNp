# TikNP — Known Issues & Blockers (Consolidated)

## Document Control

| Field | Value |
|---|---|
| Document | TikNP Known Issues & Blockers (consolidated) |
| Path | `docs/quality/KNOWN_ISSUES.md` |
| Type | Consolidated unresolved issues (read-only history; no status upgrades) |
| Consolidation date | 2026-11-27 |
| Status rule | Each item marked **OPEN** or **PARTIAL** exactly as sourced. Failed/untested ≠ passed. Sandbox ≠ production. Unknowns are marked. |

> Status dashboard: [`QUALITY_STATUS.md`](QUALITY_STATUS.md). Security detail: [`SECURITY_AUDIT.md`](SECURITY_AUDIT.md). Evidence: [`../history/HISTORICAL_VERIFICATION_RECORDS.md`](../history/HISTORICAL_VERIFICATION_RECORDS.md).

## Table of Contents

1. [How to Read This Register](#1-how-to-read-this-register)
2. [Business / Monetization](#2-business--monetization)
3. [Payments](#3-payments)
4. [LIVE (MediaMTX) Readiness](#4-live-mediamtx-readiness)
5. [Chat / Messaging](#5-chat--messaging)
6. [Database](#6-database)
7. [Design System](#7-design-system)
8. [Profile Bugs](#8-profile-bugs)
9. [View-Dedup Contradiction](#9-view-dedup-contradiction)
10. [Consolidated Status Table](#10-consolidated-status-table)
11. [Current Status vs Planned](#11-current-status-vs-planned)
12. [Cross-References](#12-cross-references)

---

## 1. How to Read This Register

- **OPEN** = unresolved, no approved decision or no implementation.
- **PARTIAL** = some work exists but incomplete/unverified.
- Dates and evidence filenames are preserved verbatim. Where a value is unknown, it is marked **UNKNOWN / NOT VERIFIED** rather than guessed.

---

## 2. Business / Monetization

Source: `docs/database/DATABASE_OPEN_DECISIONS.md`, `docs/architecture/TIKNP_OPEN_DECISIONS_AND_ASSUMPTIONS.md`, `docs/business/MONETIZATION_POLICY.md`.

| ID | Issue | Status | Notes |
|---|---|---|---|
| BIZ-01 | Creator gift revenue percentage (D-DB-08) | **OPEN — PENDING** | Undecided; not hardcoded; schema stores amounts, no % column. |
| BIZ-02 | Coin-to-NPR conversion methodology/rate (D-DB-09) | **OPEN — PENDING** | `creator_earnings.conversion_rate` nullable. |
| BIZ-03 | NPR 1,000 minimum withdrawal (D-DB-03) | **OPEN — PENDING** | Recommended only, not approved. |
| BIZ-04 | Withdrawal payout schedule (weekly) (D-DB-04) | **OPEN — PENDING** | Proposed, not approved. |
| BIZ-05 | Payout fee payer (creator vs TikNP) (D-DB-05) | **OPEN — PENDING** | Proposed, not approved. |
| BIZ-06 | KYC requirement scope (D-DB-06) | **OPEN — PENDING** | Every creator / threshold / none undecided. |
| BIZ-07 | Tax treatment of fees/earnings (D-DB-10) | **OPEN — PENDING** | Include/exclude/separate line undecided. |
| BIZ-08 | Refunds / chargebacks / coin bundles (D-02) | **OPEN — PENDING** | Refund windows, bundle catalog undefined. |
| BIZ-09 | Fee calculation & billing SoT (D-01, ADR-030) | **OPEN — PENDING** | Deduct/add-on/internal allocation unresolved. |

---

## 3. Payments

Source: `PROMPT_2/3` blockers, `LIVE_DEPENDENCY_MAP.md`, Stage 6, consolidation brief.

| ID | Issue | Status | Notes |
|---|---|---|---|
| PAY-01 | Sandbox credentials missing | **OPEN** | No sandbox creds; payments runtime **NOT TESTED**. |
| PAY-02 | Payout provider | **OPEN — NOT IMPLEMENTED** | No payout provider integration. |
| PAY-03 | Webhook signatures | **OPEN — NOT IMPLEMENTED** | Polling used instead of signed webhooks. |
| PAY-04 | eSewa/Khalti provider approval (ADR-013) | **OPEN** | Subject to provider approval (D-04). |
| PAY-05 | Payment runtime E2E | **NOT TESTED** | Sandbox ≠ production; no successful end-to-end payment evidence. |

---

## 4. LIVE (MediaMTX) Readiness

Source: `STAGE_4_READINESS_GATE_REPORT.md` (2026-11-27), `STAGE_4_2_*` (2026-11-23), `STAGE_4_1_RUNTIME_VERIFICATION_REPORT.md`, `STAGE_3_PHASE_1_*`, `../live/LIVE_REMAINING_GAPS.md`.

### 4.1 Eight readiness-gate blockers

| ID | Blocker | Status | Evidence |
|---|---|---|---|
| LIVE-01 | Stage 3 harness broken (`run-stage3.mjs`) | **OPEN** | Readiness gate 2026-11-27 |
| LIVE-02 | Stage 4.1 Test C FAIL (10× Duplicate END) | **OPEN** | `stage4-phase1-evidence-2026-11-22T23-59-48-697Z.json` (9/10) |
| LIVE-03 | Scenario A NOT TESTED (healthy LIVE publisher restart) | **OPEN** | `STAGE_4_2_RUNTIME_VERIFICATION_REPORT.md` |
| LIVE-04 | Scenario I NOT TESTED (viewer presence/count reconciliation) | **OPEN** | `STAGE_4_2_RUNTIME_VERIFICATION_REPORT.md` (viewer_count null) |
| LIVE-05 | Evidence gap: missing `stage4-phase2-evidence-2026-11-23T15-56-49-993Z.json` | **OPEN** | Cited in `STAGE_4_2_RECONCILIATION_VALIDATION.md`; **NOT FOUND** on disk |
| LIVE-06 | Recovery harness `run-stage4-recovery-browser.mjs` absent | **OPEN** | Readiness gate 2026-11-27 |
| LIVE-07 | Hardcoded creds `stage22creator1` / `TestPass123!` | **OPEN** | Harness accounts; must not ship |
| LIVE-08 | `live-sessions-tests` exit anomaly | **OPEN** | Exit-code inconsistency noted in readiness gate |

### 4.2 Additional LIVE issues

| ID | Issue | Status | Notes |
|---|---|---|---|
| LIVE-09 | WHEP ICE restart unverified | **PARTIAL** | Code path exists but `checkWhepRestartSupport()` returns false (Stage 3 Phase 1). |
| LIVE-10 | Safari `replaceTrack` untested | **NOT TESTED** | Browser-specific path unverified. |
| LIVE-11 | TURN / TLS / public ICE config | **OPEN / BLOCKED** | Credentials/config not finalized (Prompt 2/3). |
| LIVE-12 | 100k concurrent viewers | **NOT TESTED / NOT CLAIMED** | Design target only. |
| LIVE-13 | MediaMTX external auth runtime | **BLOCKED / NOT VERIFIED** | Hook mechanism for pinned version unverified at runtime. |
| LIVE-14 | Stage 4 overall | **NOT APPROVED** | Stage 4.3 should not begin until gaps closed/accepted. |

---

## 5. Chat / Messaging

Source: consolidation brief; chat Phase 3.

| ID | Issue | Status | Notes |
|---|---|---|---|
| CHAT-01 | Phase 3 stubs: privacy/block/mute/archive not persisted | **PARTIAL (stubs)** | Features stubbed; no persistence. |
| CHAT-02 | IDOR on `conversation:join` | **OPEN** | Missing authorization check. |
| CHAT-03 | CORS `*` | **OPEN** | Permissive CORS. |
| CHAT-04 | No rate limit | **OPEN** | Chat endpoints unthrottled. |
| CHAT-05 | No attachment MIME validation | **OPEN** | Upload type not validated. |
| CHAT-06 | Additional security issues (9 total incl. above) | **OPEN** | Full set tracked in `SECURITY_AUDIT.md`. |
| CHAT-07 | Chat runtime E2E | **NOT TESTED** | No end-to-end runtime evidence. |

> The "9 security issues" set (IDOR, CORS, rate limit, MIME validation, and related) is enumerated in [`SECURITY_AUDIT.md`](SECURITY_AUDIT.md).

---

## 6. Database

Source: `DATABASE_OPEN_DECISIONS.md` (D-DB-01/02), `LIVE_SYSTEM_FULL_AUDIT.md`, consolidation brief.

| ID | Issue | Status | Notes |
|---|---|---|---|
| DB-01 | Laravel → TypeORM doc drift (D-DB-01) | **OPEN (doc drift)** | Task said Laravel 12; built on NestJS/TypeORM. Effectively resolved in code; docs conflict remains. |
| DB-02 | Schema drift: `live_chat_messages` | **PARTIAL** | Table/usage drift noted; not destructively altered. |
| DB-03 | Migration apply in production | **NOT TESTED** | Additive migrations not executed against prod. |
| DB-04 | Undecided financial columns | **OPEN** | `conversion_rate`, fee %, thresholds remain NULL/undecided (see §2). |

---

## 7. Design System

Source: `ELEMENT_COLOR_IMPLEMENTATION_AUDIT.md`, consolidation brief.

| ID | Issue | Status | Notes |
|---|---|---|---|
| DS-01 | Accent color NOT VERIFIED (`#3B82F6` / `#F23868` / `#FE2C55`) | **NOT VERIFIED** | Exact brand accent value unconfirmed. |
| DS-02 | Glass vs minimalist direction | **OPEN** | Visual direction not finalized. |
| DS-03 | No backend sync (localStorage only) | **PARTIAL** | Appearance is device-local. |
| DS-04 | Brand chrome not customizable | **PARTIAL (by design)** | Gradients/shadows fixed `--ds-*`. |

---

## 8. Profile Bugs

Source: consolidation brief.

| ID | Issue | Status | Notes |
|---|---|---|---|
| PRF-01 | Raw vs wrapped response shape | **OPEN** | Inconsistent API response envelope. |
| PRF-02 | `nextCursor` vs `next_cursor` | **OPEN** | Pagination key casing mismatch. |
| PRF-03 | Avatar / cover upload missing | **OPEN — NOT IMPLEMENTED** | Upload endpoints absent. |
| PRF-04 | Username not persisted | **OPEN** | Username edits not saved. |

---

## 9. View-Dedup Contradiction

| ID | Issue | Status | Notes |
|---|---|---|---|
| VD-01 | `POST_ENGAGEMENT` none vs TRENDING assumes dedupe | **OPEN (contradiction)** | Engagement path records no dedupe signal, but TRENDING logic assumes deduplicated views. Must be reconciled. |

---

## 10. Consolidated Status Table

| Area | Open | Partial | Not Tested / Blocked |
|---|---|---|---|
| Business | 9 | 0 | — |
| Payments | 4 | 0 | 1 (E2E) |
| LIVE | 8 blockers + 4 | 1 (WHEP) | 3 (Safari/TURN/100k) |
| Chat | 5 | 1 (stubs) | 1 (E2E) |
| Database | 2 | 1 | 1 |
| Design | 1 | 2 | 1 |
| Profile | 4 | 0 | — |
| View-dedup | 1 | 0 | — |

---

## 11. Current Status vs Planned

| Item | Current | Planned |
|---|---|---|
| Monetization values | PENDING | Finance/legal approval, then configure (no hardcode) |
| Payments | Polling, sandbox creds missing | Signed webhooks, payout provider, tax/KYC |
| LIVE | Stage 4 NOT APPROVED (8 blockers) | Close blockers; rerun; then Stage 4.3 |
| Chat | Phase 3 stubs + 9 security issues | Persist features; fix IDOR/CORS/rate/MIME |
| DB | Doc drift + schema drift | Align docs to TypeORM; reconcile `live_chat_messages` |
| Design | Accent NOT VERIFIED | Confirm brand accent; pick glass/minimalist |
| Profile | 4 bugs | Fix response shape, pagination key, uploads, username |

---

## 12. Cross-References

- Sibling quality docs: [`SECURITY_AUDIT.md`](SECURITY_AUDIT.md) · [`QUALITY_STATUS.md`](QUALITY_STATUS.md) · [`KNOWN_ISSUES.md`](KNOWN_ISSUES.md)
- Related architecture/live/business records: [`../architecture/SECURITY_ARCHITECTURE.md`](../architecture/SECURITY_ARCHITECTURE.md) · [`../live/LIVE_REMAINING_GAPS.md`](../live/LIVE_REMAINING_GAPS.md) · [`../business/MONETIZATION_POLICY.md`](../business/MONETIZATION_POLICY.md)