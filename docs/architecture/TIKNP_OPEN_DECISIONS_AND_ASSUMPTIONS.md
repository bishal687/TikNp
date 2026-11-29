# TikNP Open Decisions and Assumptions

## Document Control

| Field | Value |
|---|---|
| Document | TikNP Open Decisions and Assumptions |
| Path | `docs/architecture/TIKNP_OPEN_DECISIONS_AND_ASSUMPTIONS.md` |
| Version | 0.1 (draft baseline for review) |
| Status | Draft — pending review and approval |
| Last updated | 2026-10-29 |
| Document owner role | Principal Software Architect / Product Lead |
| Related documents | `docs/requirements/TIKNP_REQUIREMENTS_SPECIFICATION.md`; `docs/architecture/TIKNP_ARCHITECTURE_BLUEPRINT.md`; `docs/architecture/TIKNP_ARCHITECTURE_DECISION_REGISTER.md` |

## Table of Contents

1. Purpose
2. Open Decisions and Assumptions Table
3. Additional Unresolved Items Found
4. Resolution Process
5. Revision History

---

## 1. Purpose

Track unresolved decisions and assumptions with IDs, rationale, options, risks, owners, and target milestones. Do not resolve through guesswork. Preserve all items found in existing documentation (none existed at audit time; items derived from approved context).

---

## 2. Open Decisions and Assumptions Table

| ID | Question / Assumption | Why it matters | Current position | Available options | Risks if unresolved | Decision owner | Dependencies | Target milestone | Status |
|---|---|---|---|---|---|---|---|---|---|
| D-01 | Is the 10% coin-purchase fee deducted from the purchase amount, added on top, or allocated internally? | Determines pricing, revenue, and ledger entries. | Unresolved; fee percentage (10%) accepted, calculation not. | Deduct from purchase; add on top; internal allocation. | Incorrect billing/ledger; reconciliation failures. | Finance / Product | D-02, D-03 | Before payment implementation | unresolved |
| D-02 | Coin bundles, gift prices, taxes, processing fees, refunds, and chargebacks. | Defines monetization and financial handling. | Unresolved. | Define bundle catalog, tax treatment, refund windows. | Pricing ambiguity; compliance risk. | Finance / Product / Legal | D-01, D-09 | Before payment implementation | unresolved |
| D-03 | Creator payout rules, payout providers, eligibility, and reconciliation. | Creator economy and financial control. | Proposed minimum NPR 2,000; rest unresolved. | Payout providers, eligibility criteria, frequency, reconciliation cadence. | Creator dissatisfaction; financial errors. | Finance / Product | D-01, D-02, D-09 | Before payout implementation | unresolved |
| D-04 | Media storage, transcoding, CDN, and LIVE provider selection. | Core media delivery and cost. | Unresolved; interfaces to be abstracted. | Multiple providers; evaluate cost/latency/features. | Launch delays; cost overruns. | Engineering / Product | D-06, D-11 | Before media implementation | unresolved |
| D-05 | Upload duration, size, resolution, and format limits. | Resource protection and UX. | Unresolved. | Define per content type. | Abuse/cost; poor UX. | Engineering / Product | D-04 | Before publishing implementation | unresolved |
| D-06 | Expected registered users, DAU, concurrent viewers, simultaneous broadcasters. | Capacity planning. | Unresolved. | Provide estimates. | Over/under-provisioning. | Product / Operations | None | Before staging planning | unresolved |
| D-07 | E2EE protocol, key recovery, device changes, multi-device support. | Privacy and usability. | Requirement accepted; design pending. | Select protocol and recovery model. | Security flaws; user lockout. | Security / Engineering | D-09 | Before messaging implementation | unresolved |
| D-08 | Recommendation ranking weights, success metrics, experimentation. | Feed quality. | Unresolved. | Define weights and metrics; A/B testing plan. | Poor feed; no evaluation. | Product / Data | D-06 | Before feed tuning | unresolved |
| D-09 | Applicable Nepal legal, business, privacy, merchant, and creator-payout obligations requiring qualified verification. | Compliance. | Unresolved; no approval claimed. | Qualified legal review. | Regulatory risk. | Legal / Product | All | Before launch | unresolved |
| D-10 | Whether the admin dashboard will also use Flutter/Dart. | Admin UX and consistency. | Unresolved. | Flutter or separate web stack. | Rework if changed late. | Product / Engineering | ADR-016 | Before admin implementation | unresolved |
| D-11 | Launch hosting and monthly operating budget. | Cost and feasibility. | Unresolved. | Select hosting and budget. | Cost overruns; infeasible scope. | Product / Finance / Ops | D-04, D-06 | Before staging planning | unresolved |
| D-12 | Initial website scope versus later mobile and desktop releases. | Launch planning. | Proposed website-first; pending confirmation. | Confirm launch scope. | Misaligned delivery. | Product | ADR-019 | Before release planning | unresolved |
| D-13 | Backup recovery objectives and availability targets. | Reliability. | Unresolved. | Define RPO/RTO and availability. | Data loss; downtime. | Ops / Engineering | D-06, D-11 | Before production | unresolved |
| D-14 | Notification and email providers. | User communication. | Unresolved. | Select providers. | Delivery gaps. | Engineering / Product | D-09, D-11 | Before notification implementation | unresolved |
| D-15 | Moderation staffing, escalation, appeals, and response expectations. | Trust and safety operations. | Unresolved. | Define SLAs and staffing. | Safety gaps; inconsistent enforcement. | Operations / Product | D-09 | Before launch | unresolved |

---

## 3. Additional Unresolved Items Found

During audit, no prior documentation existed. Additional unresolved items captured from context:
- State management choice for Flutter client (record as decision).
- ORM/query builder choice for NestJS (record as decision).
- API versioning strategy.
- Database migration tooling.
- Queue technology for background jobs.
- Observability stack and alerting/SLOs.

These should be added as ADRs when decided.

---

## 4. Resolution Process

- Decisions are resolved through documented approval, not assumption.
- Update this document and the decision register when resolved.
- Update affected requirements/architecture documents accordingly.
- Record rationale and date.

---

## 5. Revision History

See Document Control.
