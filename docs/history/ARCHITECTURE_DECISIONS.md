# TikNP — Consolidated Architecture Decisions

## Document Control

| Field | Value |
|---|---|
| Document | TikNP Consolidated Architecture Decisions (history) |
| Path | `docs/history/ARCHITECTURE_DECISIONS.md` |
| Type | Historical consolidation (read-only history; statuses preserved verbatim) |
| Consolidated from | `docs/architecture/TIKNP_ARCHITECTURE_DECISION_REGISTER.md`; `docs/architecture/TIKNP_OPEN_DECISIONS_AND_ASSUMPTIONS.md`; `docs/database/DATABASE_OPEN_DECISIONS.md` |
| Source baseline date | 2026-10-29 (register + open-decisions revision date) |
| Consolidation date | 2026-11-27 |
| Status rule | History is kept as history. No status is upgraded. Failed/untested ≠ passed. |

> **Ground truth used for the "resolved vs still open" annotations only:** NestJS 12 + TypeORM + PostgreSQL + Redis backend; React 19 + Vite 6 frontend; repository root `C:\Users\Bishal\OneDrive\Desktop\Projects\TikNP`. Ground truth is used to *annotate* which decisions are effectively settled by the built system; it does **not** rewrite the recorded ADR status text.

## Table of Contents

1. [Purpose and Method](#1-purpose-and-method)
2. [ADR Index (ADR-001 … ADR-033)](#2-adr-index-adr-001--adr-033)
3. [Accepted Decisions (ADR-001 … ADR-018)](#3-accepted-decisions-adr-001--adr-018)
4. [Proposed Decisions (ADR-019, ADR-020)](#4-proposed-decisions-adr-019-adr-020)
5. [Unresolved Decisions (ADR-021 … ADR-033)](#5-unresolved-decisions-adr-021--adr-033)
6. [Flutter/Dart Baseline (ADR-001) vs React — Supersession Note](#6-flutterdart-baseline-adr-001-vs-react--supersession-note)
7. [Open Decisions D-01 … D-15](#7-open-decisions-d-01--d-15)
8. [Database Open Decisions D-DB-01 … D-DB-15](#8-database-open-decisions-d-db-01--d-db-15)
9. [Effective Resolution vs Ground Truth](#9-effective-resolution-vs-ground-truth)
10. [Cross-References](#10-cross-references)

---

## 1. Purpose and Method

This document consolidates three source registers into a single historical record:

- The **Architecture Decision Register** (`ADR-NNN`, statuses *proposed / accepted / superseded / rejected*).
- The **Open Decisions and Assumptions** log (`D-NN`).
- The **Database Open Decisions** log (`D-DB-NN`, Stage 3A).

Consolidation rules:

- **Statuses are reproduced verbatim** from the sources. Nothing is promoted from *proposed* or *unresolved* to *accepted*.
- Where the built system (ground truth) makes a decision *effectively* settled, that is called out **separately** in [§9](#9-effective-resolution-vs-ground-truth) and never by editing the recorded status.
- The register's own "Rejected/Superseded Decisions" section states **"None recorded yet."** Accordingly, no ADR is formally marked superseded in the source; the Flutter→React change is documented as an *unverified* supersession in [§6](#6-flutterdart-baseline-adr-001-vs-react--supersession-note).

---

## 2. ADR Index (ADR-001 … ADR-033)

Status values are exactly as recorded in the register's Decision Index.

| ID | Title | Type | Status |
|---|---|---|---|
| ADR-001 | Flutter and Dart for client applications | Technology | accepted |
| ADR-002 | NestJS and TypeScript modular backend | Technology | accepted |
| ADR-003 | PostgreSQL as primary database | Technology | accepted |
| ADR-004 | Redis for caching and ephemeral state | Technology | accepted |
| ADR-005 | Docker Compose for local development | Technology | accepted |
| ADR-006 | Modular monolith over premature microservices | Technology/Architecture | accepted |
| ADR-007 | Initial rule-based hybrid recommendation | Technology/Product | accepted |
| ADR-008 | Nepal-first product scope | Product | accepted |
| ADR-009 | 10% coin-purchase fee | Business | accepted |
| ADR-010 | Separate 20% commission on eligible gross gift value | Business | accepted |
| ADR-011 | Minimum user age 16 (self-declared DOB initially) | Business/Legal | accepted (subject to verification) |
| ADR-012 | Proposed minimum creator payout NPR 2,000 | Business | accepted (proposed value) |
| ADR-013 | eSewa and Khalti as payment integrations | Integration | accepted (subject to provider approval) |
| ADR-014 | Financial correctness principles (idempotency, atomic ledger, reconciliation) | Architecture | accepted |
| ADR-015 | E2EE for one-to-one messaging (requirement accepted; design pending) | Product/Security | accepted (design unresolved) |
| ADR-016 | Separate administration interface | Product | accepted |
| ADR-017 | No mandatory Kafka/Kubernetes/service mesh initially | Technology | accepted |
| ADR-018 | Replaceable infrastructure components behind interfaces | Architecture | accepted |
| ADR-019 | Website-first initial launch target | Product | proposed |
| ADR-020 | Admin dashboard technology (Flutter vs. other) | Technology | proposed (D-10) |
| ADR-021 | Recommendation ranking weights and success metrics | Product | unresolved (D-08) |
| ADR-022 | E2EE protocol selection | Technology/Security | unresolved (D-07) |
| ADR-023 | Media storage/transcoding/CDN/LIVE provider selection | Integration | unresolved (D-04) |
| ADR-024 | Upload limits | Product/Technical | unresolved (D-05) |
| ADR-025 | Scale targets | Non-functional | unresolved (D-06) |
| ADR-026 | Availability/RPO/RTO targets | Non-functional | unresolved (D-13) |
| ADR-027 | Notification/email providers | Integration | unresolved (D-14) |
| ADR-028 | Moderation staffing/escalation/response | Operations | unresolved (D-15) |
| ADR-029 | Legal/business/privacy/merchant/payout obligations | Legal | unresolved (D-09) |
| ADR-030 | Coin fee calculation and accounting treatment | Business/Financial | unresolved (D-01, D-02) |
| ADR-031 | Creator payout rules, eligibility, reconciliation | Business/Financial | unresolved (D-03) |
| ADR-032 | Launch hosting and monthly operating budget | Infrastructure | unresolved (D-11) |
| ADR-033 | Initial website scope vs. later mobile/desktop | Product | unresolved (D-12) |

**Distribution:** accepted = ADR-001…ADR-018 (18); proposed = ADR-019, ADR-020 (2); unresolved = ADR-021…ADR-033 (13).

---

## 3. Accepted Decisions (ADR-001 … ADR-018)

All dates below are the register's documentation revision date, **2026-10-29**, where the original decision date is not verifiable (so noted per-ADR).

| ID | Decision (abridged) | Consequences / trade-off (abridged) | Date |
|---|---|---|---|
| ADR-001 | Use Flutter and Dart for client applications. | Single codebase/consistent UX; plugin needs; web perf considerations. | 2026-10-29 (revision; original not verifiable) |
| ADR-002 | NestJS + TypeScript modular backend. | Strong modularity/DI; learning curve; adequate perf. | 2026-10-29 (revision) |
| ADR-003 | PostgreSQL as primary database. | Strong consistency/relational modeling; ops complexity. | 2026-10-29 (revision) |
| ADR-004 | Redis for caching and ephemeral state. | Fast ephemeral state; not system of record; ops dependency. | 2026-10-29 (revision) |
| ADR-005 | Docker Compose for local development. | Easy onboarding; not production deployment. | 2026-10-29 (revision) |
| ADR-006 | Modular monolith; no microservices initially. | Simpler ops/transactions; future split via module boundaries. | 2026-10-29 (revision) |
| ADR-007 | Hybrid rule-based personalized ranking initially. | Faster delivery/explainability; less personalization; upgrade path. | 2026-10-29 (revision) |
| ADR-008 | Nepal-first scope; expansion later if approved. | Focused market; limits initial addressable market. | 2026-10-29 (revision) |
| ADR-009 | 10% coin-purchase fee. | Revenue; exact calculation treatment unresolved (D-01). | 2026-10-29 (revision) |
| ADR-010 | Separate 20% commission on eligible gross gift value. | Distinct from coin fee; recorded separately. | 2026-10-29 (revision) |
| ADR-011 | Minimum age 16 (self-declared DOB initially). | Simple onboarding; weak enforcement; legal verification pending (D-09). | 2026-10-29 (revision) |
| ADR-012 | Proposed minimum creator payout NPR 2,000. | May change pending finance/legal review. | 2026-10-29 (revision) |
| ADR-013 | eSewa and Khalti, subject to provider approval. | Local relevance; approval/terms pending (D-04). | 2026-10-29 (revision) |
| ADR-014 | Financial correctness principles (server-side verification, idempotency, atomic ledger, reconciliation, refund/chargeback, audit trails). | Higher complexity; necessary for trust. | 2026-10-29 (revision) |
| ADR-015 | One-to-one messages must be E2EE; protocol design pending (D-07). | Strong privacy; complicates moderation/recovery. | 2026-10-29 (revision) |
| ADR-016 | Provide a separate administration interface. | Clear separation; technology choice pending (D-10). | 2026-10-29 (revision) |
| ADR-017 | Do not mandate Kafka/Kubernetes/service mesh initially. | Lower ops burden; may need later. | 2026-10-29 (revision) |
| ADR-018 | Abstract media, LIVE, payment, notification providers behind interfaces. | Flexibility/testability; more abstraction. | 2026-10-29 (revision) |

Related-requirement and related-decision links are preserved in the source register and are not repeated here to avoid transcription drift; consult `docs/architecture/TIKNP_ARCHITECTURE_DECISION_REGISTER.md` §3 for the full per-ADR `Related requirements` / `Related decisions` fields.

---

## 4. Proposed Decisions (ADR-019, ADR-020)

| ID | Status | Context | Decision | Date |
|---|---|---|---|---|
| ADR-019 | proposed | Flutter web first; mobile/desktop later. | Proposed; pending confirmation (D-12). Alternatives: mobile-first. | 2026-10-29 (revision) |
| ADR-020 | proposed (D-10) | Whether admin dashboard also uses Flutter/Dart. | Unresolved (D-10). Alternatives: separate web framework. | 2026-10-29 (revision) |

These remain **proposed**; they are not accepted.

---

## 5. Unresolved Decisions (ADR-021 … ADR-033)

The register's §5 states: *"Unresolved ADRs: ADR-021..ADR-033. These are not accepted and must not be treated as approved."* Full tracking lives in `docs/architecture/TIKNP_OPEN_DECISIONS_AND_ASSUMPTIONS.md`.

| ID | Title | Linked open decision |
|---|---|---|
| ADR-021 | Recommendation ranking weights and success metrics | D-08 |
| ADR-022 | E2EE protocol selection | D-07 |
| ADR-023 | Media storage/transcoding/CDN/LIVE provider selection | D-04 |
| ADR-024 | Upload limits | D-05 |
| ADR-025 | Scale targets | D-06 |
| ADR-026 | Availability/RPO/RTO targets | D-13 |
| ADR-027 | Notification/email providers | D-14 |
| ADR-028 | Moderation staffing/escalation/response | D-15 |
| ADR-029 | Legal/business/privacy/merchant/payout obligations | D-09 |
| ADR-030 | Coin fee calculation and accounting treatment | D-01, D-02 |
| ADR-031 | Creator payout rules, eligibility, reconciliation | D-03 |
| ADR-032 | Launch hosting and monthly operating budget | D-11 |
| ADR-033 | Initial website scope vs. later mobile/desktop | D-12 |

---

## 6. Flutter/Dart Baseline (ADR-001) vs React — Supersession Note

- **Recorded status:** ADR-001 is **accepted** and its text reads *"Use Flutter and Dart for client applications."* The register's "Rejected/Superseded Decisions" section records **"None recorded yet."**
- **Ground truth:** the delivered client is **React 19 + TypeScript 5.6 + Vite 6 + Tailwind 4 + react-router v7** (`apps/user`), with a separate React admin app (`apps/admin`). See `docs/live-mediamtx/PROMPT_1_COMPLETION_REPORT.md` §3 ("Stack: React 19, TypeScript 5.6, Vite 6, Tailwind 4, react-router v7, lucide-react, socket.io-client").
- **Conclusion:** the Flutter/Dart baseline (ADR-001) is **effectively superseded by React** in the built system. **Whether this supersession was ever formally recorded is NOT VERIFIED** — no superseding ADR exists in the register, and ADR-019/ADR-020 still reference Flutter. This note records the discrepancy without altering ADR-001's status.
- **Knock-on effect:** ADR-020 (admin dashboard technology, Flutter vs. other) is likewise effectively settled to React by the delivered `apps/admin`, but remains **proposed** in the register.

---

## 7. Open Decisions D-01 … D-15

Source: `docs/architecture/TIKNP_OPEN_DECISIONS_AND_ASSUMPTIONS.md` §2. All statuses are **unresolved** unless the table says otherwise. Target milestones are reproduced verbatim.

| ID | Question / Assumption | Current position | Available options | Decision owner | Target milestone | Status |
|---|---|---|---|---|---|---|
| D-01 | Is the 10% coin-purchase fee deducted from the purchase amount, added on top, or allocated internally? | Unresolved; fee % (10%) accepted, calculation not. | Deduct from purchase; add on top; internal allocation. | Finance / Product | Before payment implementation | unresolved |
| D-02 | Coin bundles, gift prices, taxes, processing fees, refunds, chargebacks. | Unresolved. | Define bundle catalog, tax treatment, refund windows. | Finance / Product / Legal | Before payment implementation | unresolved |
| D-03 | Creator payout rules, payout providers, eligibility, reconciliation. | Proposed minimum NPR 2,000; rest unresolved. | Payout providers, eligibility, frequency, reconciliation cadence. | Finance / Product | Before payout implementation | unresolved |
| D-04 | Media storage, transcoding, CDN, and LIVE provider selection. | Unresolved; interfaces to be abstracted. | Multiple providers; evaluate cost/latency/features. | Engineering / Product | Before media implementation | unresolved |
| D-05 | Upload duration, size, resolution, format limits. | Unresolved. | Define per content type. | Engineering / Product | Before publishing implementation | unresolved |
| D-06 | Expected registered users, DAU, concurrent viewers, simultaneous broadcasters. | Unresolved. | Provide estimates. | Product / Operations | Before staging planning | unresolved |
| D-07 | E2EE protocol, key recovery, device changes, multi-device support. | Requirement accepted; design pending. | Select protocol and recovery model. | Security / Engineering | Before messaging implementation | unresolved |
| D-08 | Recommendation ranking weights, success metrics, experimentation. | Unresolved. | Define weights/metrics; A/B testing plan. | Product / Data | Before feed tuning | unresolved |
| D-09 | Applicable Nepal legal, business, privacy, merchant, creator-payout obligations requiring qualified verification. | Unresolved; no approval claimed. | Qualified legal review. | Legal / Product | Before launch | unresolved |
| D-10 | Whether the admin dashboard will also use Flutter/Dart. | Unresolved. | Flutter or separate web stack. | Product / Engineering | Before admin implementation | unresolved |
| D-11 | Launch hosting and monthly operating budget. | Unresolved. | Select hosting and budget. | Product / Finance / Ops | Before staging planning | unresolved |
| D-12 | Initial website scope versus later mobile and desktop releases. | Proposed website-first; pending confirmation. | Confirm launch scope. | Product | Before release planning | unresolved |
| D-13 | Backup recovery objectives and availability targets. | Unresolved. | Define RPO/RTO and availability. | Ops / Engineering | Before production | unresolved |
| D-14 | Notification and email providers. | Unresolved. | Select providers. | Engineering / Product | Before notification implementation | unresolved |
| D-15 | Moderation staffing, escalation, appeals, response expectations. | Unresolved. | Define SLAs and staffing. | Operations / Product | Before launch | unresolved |

**Additional unresolved items captured from context** (source §3, to be added as ADRs when decided): Flutter client state management; NestJS ORM/query builder; API versioning strategy; database migration tooling; queue technology for background jobs; observability stack and alerting/SLOs.

---

## 8. Database Open Decisions D-DB-01 … D-DB-15

Source: `docs/database/DATABASE_OPEN_DECISIONS.md` (Stage 3A). All statuses are **unresolved**.

| ID | Decision | Current position | Owner | Target milestone | Status |
|---|---|---|---|---|---|
| D-DB-01 | Backend framework: Laravel 12 (task) vs NestJS/TypeScript (architecture docs) | Conflict: task says Laravel 12; architecture docs say NestJS; no backend code exists | Architecture lead | Before Stage 3B | unresolved |
| D-DB-02 | Repository location: `D:\TikNP\TikNP` not present; actual workspace has no backend | No backend present | Project lead | Before Stage 3B | unresolved |
| D-DB-03 | NPR 1,000 minimum withdrawal | Recommended, not approved | Finance/Product | Before withdrawal implementation | unresolved |
| D-DB-04 | Withdrawal payout schedule (weekly vs other) | Proposed weekly, not approved | Finance/Product | Before withdrawal implementation | unresolved |
| D-DB-05 | Payout fee payer (creator vs TikNP) | Proposed, not approved | Finance/Product | Before withdrawal implementation | unresolved |
| D-DB-06 | KYC requirement scope | Proposed, not approved | Legal/Product | Before launch | unresolved |
| D-DB-07 | Payout methods at launch (bank transfer, Khalti, eSewa) | Proposed, not approved | Product | Before payout implementation | unresolved |
| D-DB-08 | Creator gift revenue percentage | Undecided; not hardcoded | Finance/Product | Before gift earnings implementation | unresolved |
| D-DB-09 | Coin-to-NPR conversion methodology | Undecided; nullable | Finance/Product | Before earnings implementation | unresolved |
| D-DB-10 | Tax treatment of coin purchase fees and creator earnings | Undecided | Finance/Legal | Before payment implementation | unresolved |
| D-DB-11 | Media retention and deletion rules | Undecided | Engineering/Product | Before media implementation | unresolved |
| D-DB-12 | Account age and eligibility (minimum 16 self-declared) | Accepted subject to legal verification (ADR-011) | Legal/Product | Before registration implementation | unresolved |
| D-DB-13 | Post media max (10) enforcement | Proposed | Engineering | Before post implementation | unresolved |
| D-DB-14 | Comment one-level reply enforcement | Proposed | Engineering | Before comment implementation | unresolved |
| D-DB-15 | Conversation exactly-two-participants enforcement | Proposed | Engineering | Before messaging implementation | unresolved |

**Must not be invented** (source §2): creator gift revenue percentage (D-DB-08); coin-to-NPR conversion rate (D-DB-09); NPR 1,000 minimum withdrawal as approved (D-DB-03, recommended only); withdrawal schedule (D-DB-04); KYC scope (D-DB-06); tax treatment (D-DB-10). These are `NULL`-able/undecided in the schema and require approval before dependent features are built.

---

## 9. Effective Resolution vs Ground Truth

This section **annotates** (does not rewrite) which items the built system has effectively settled. Recorded ADR/D statuses above remain unchanged.

### 9.1 Effectively resolved by ground truth

| Item | Recorded open item | Ground-truth resolution | Note |
|---|---|---|---|
| Backend framework | D-DB-01 (Laravel 12 vs NestJS conflict) | **NestJS 12 + TypeORM** confirmed in `backend/` | ADR-002 accepted and now demonstrably built. |
| Repository path | D-DB-02 (`D:\TikNP\TikNP` not present) | Actual root `C:\Users\Bishal\OneDrive\Desktop\Projects\TikNP` (monorepo `apps/user`, `apps/admin`, `backend`, `docs`, `infrastructure`, `packages`) | Confirmed in `PROMPT_1_COMPLETION_REPORT.md` §1. |
| Primary database | ADR-003 / D-DB-01 | **PostgreSQL** (16.15 observed at runtime) with TypeORM `synchronize:false`, `migrationsRun:true` | Confirmed in `PROMPT_1` §4 and Stage 2.2 §1. |
| Cache/ephemeral | ADR-004 | **Redis** (7.4.12 observed) via ioredis | Confirmed in Stage 2.2 §1. |
| Client framework (baseline) | ADR-001 (Flutter/Dart) | **React 19 + Vite 6** delivered | Supersession *not formally recorded* — see §6. |
| Admin technology | ADR-020 / D-10 | Separate React admin app (`apps/admin`) exists | Still *proposed* in register. |

### 9.2 Still open (not resolved by ground truth)

| Theme | Open items | Why still open |
|---|---|---|
| Revenue % / fee accounting | D-01, D-02, ADR-030, D-DB-08 | Coin fee calculation, gift revenue split, and accounting treatment remain undecided; schema keeps amounts, not percentages. |
| Conversion rate | D-DB-09 | Coin-to-NPR methodology undecided; `creator_earnings.conversion_rate` nullable. |
| KYC | D-DB-06 | Scope undecided; `is_verified` usage unresolved. |
| Tax | D-DB-10, D-02 | Tax treatment of fees/earnings undecided. |
| Provider selection | D-04, D-14, D-DB-07, ADR-023, ADR-027 | Media/CDN/LIVE, notification/email, and payout-method providers unresolved (interfaces abstracted only). |
| Autoscaler / scale targets | D-06, ADR-025 | Concurrency targets and autoscaling safeguards unresolved; 100k viewers explicitly *not claimed* (`PROMPT_1` §12). |
| CDN | D-04, ADR-023 | CDN/signed delivery unresolved. |
| Billing source of truth (SoT) | D-01, D-02, ADR-030 | Which system is authoritative for billing/ledger reconciliation not finalized. |
| Payout minimum/schedule/fee | D-DB-03, D-DB-04, D-DB-05, D-03, ADR-031 | NPR 1,000 minimum, weekly schedule, fee payer all *recommended/proposed*, not approved. |
| Legal/compliance | D-09, ADR-029, ADR-011 | Nepal legal/merchant/payout obligations pending qualified review. |
| E2EE | D-07, ADR-022 | Protocol/recovery design pending. |
| Moderation ops | D-15, ADR-028 | Staffing/SLAs unresolved. |
| Hosting/budget, RPO/RTO | D-11, D-13, ADR-026, ADR-032 | Hosting, budget, availability targets unresolved. |

---

## 10. Cross-References

- Sibling history docs: [`IMPLEMENTATION_HISTORY.md`](IMPLEMENTATION_HISTORY.md) · [`HISTORICAL_VERIFICATION_RECORDS.md`](HISTORICAL_VERIFICATION_RECORDS.md) · [`ARCHITECTURE_DECISIONS.md`](ARCHITECTURE_DECISIONS.md)
- Related quality/live records: [`../quality/KNOWN_ISSUES.md`](../quality/KNOWN_ISSUES.md) · [`../live/LIVE_TESTING_AND_VERIFICATION.md`](../live/LIVE_TESTING_AND_VERIFICATION.md)
- Primary sources (unchanged): `docs/architecture/TIKNP_ARCHITECTURE_DECISION_REGISTER.md`, `docs/architecture/TIKNP_OPEN_DECISIONS_AND_ASSUMPTIONS.md`, `docs/database/DATABASE_OPEN_DECISIONS.md`.