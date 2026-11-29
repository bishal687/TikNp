# TikNP Architecture Decision Register

## Document Control

| Field | Value |
|---|---|
| Document | TikNP Architecture Decision Register |
| Path | `docs/architecture/TIKNP_ARCHITECTURE_DECISION_REGISTER.md` |
| Version | 0.1 (draft baseline for review) |
| Status | Draft — pending review and approval |
| Last updated | 2026-10-29 |
| Document owner role | Principal Software Architect |
| Related documents | `docs/requirements/TIKNP_REQUIREMENTS_SPECIFICATION.md`; `docs/architecture/TIKNP_ARCHITECTURE_BLUEPRINT.md`; `docs/architecture/TIKNP_OPEN_DECISIONS_AND_ASSUMPTIONS.md` |

## Table of Contents

1. Purpose and Usage
2. Decision Index
3. Accepted Decisions
4. Proposed Decisions
5. Rejected/Superseded Decisions
6. Revision History

---

## 1. Purpose and Usage

This register records architectural and product decisions with stable IDs (ADR-NNN). Each decision includes context, decision, alternatives, consequences, date, related requirements, and related decisions. Dates are recorded as the documentation revision date where the original decision date cannot be verified; such cases are noted.

Status values: **proposed**, **accepted**, **superseded**, **rejected**.

---

## 2. Decision Index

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

---

## 3. Accepted Decisions

### ADR-001 — Flutter and Dart for client applications
- **Status:** accepted
- **Type:** Technology
- **Context:** Need responsive clients across web, Android, iOS, and desktop with a single codebase.
- **Decision:** Use Flutter and Dart for client applications.
- **Alternatives considered:** Native per-platform; React Native; web-only.
- **Consequences/Trade-offs:** Single codebase and consistent UX; platform-specific capabilities may require plugins; web performance considerations.
- **Date:** 2026-10-29 (documentation revision; original decision date not verifiable)
- **Related requirements:** FR-FEED-001, FR-PUB-001, FR-LIVE-001, NFR-COMPAT-002
- **Related decisions:** ADR-019, ADR-020

### ADR-002 — NestJS and TypeScript modular backend
- **Status:** accepted
- **Type:** Technology
- **Context:** Need a structured, maintainable backend with modular boundaries.
- **Decision:** Use NestJS and TypeScript with modular architecture.
- **Alternatives considered:** Express/Fastify custom; other frameworks.
- **Consequences/Trade-offs:** Strong modularity and DI; learning curve; performance adequate for initial scale.
- **Date:** 2026-10-29 (documentation revision)
- **Related requirements:** NFR-MAINT-001
- **Related decisions:** ADR-006

### ADR-003 — PostgreSQL as primary database
- **Status:** accepted
- **Type:** Technology
- **Context:** Need reliable relational storage for users, content, transactions.
- **Decision:** PostgreSQL as primary database.
- **Alternatives considered:** MySQL; NoSQL document stores.
- **Consequences/Trade-offs:** Strong consistency and relational modeling; operational complexity vs. managed service.
- **Date:** 2026-10-29 (documentation revision)
- **Related requirements:** FR-COIN-001, FR-PAYOUT-001
- **Related decisions:** ADR-004

### ADR-004 — Redis for caching and ephemeral state
- **Status:** accepted
- **Type:** Technology
- **Context:** Need caching, rate limiting, sessions, ephemeral LIVE state.
- **Decision:** Redis for caching and ephemeral state.
- **Alternatives considered:** In-memory only; other caches.
- **Consequences/Trade-offs:** Fast ephemeral state; not system of record; operational dependency.
- **Date:** 2026-10-29 (documentation revision)
- **Related requirements:** NFR-PERF-001
- **Related decisions:** ADR-003

### ADR-005 — Docker Compose for local development
- **Status:** accepted
- **Type:** Technology
- **Context:** Need reproducible local environment.
- **Decision:** Docker Compose for local development.
- **Alternatives considered:** Manual setup; dev containers.
- **Consequences/Trade-offs:** Easy onboarding; not production deployment.
- **Date:** 2026-10-29 (documentation revision)
- **Related requirements:** NFR-MAINT-001
- **Related decisions:** ADR-017

### ADR-006 — Modular monolith over premature microservices
- **Status:** accepted
- **Type:** Architecture
- **Context:** Early-stage product; need speed and simplicity.
- **Decision:** Single modular NestJS application; no microservices initially.
- **Alternatives considered:** Microservices from start.
- **Consequences/Trade-offs:** Simpler ops and transactions; future split possible via module boundaries.
- **Date:** 2026-10-29 (documentation revision)
- **Related requirements:** NFR-MAINT-001, NFR-SCAL-001
- **Related decisions:** ADR-002, ADR-018

### ADR-007 — Initial rule-based hybrid recommendation
- **Status:** accepted
- **Type:** Technology/Product
- **Context:** Insufficient data for ML; need personalized feed.
- **Decision:** Hybrid rule-based personalized ranking initially.
- **Alternatives considered:** ML from start; pure chronological.
- **Consequences/Trade-offs:** Faster delivery and explainability; less personalization initially; upgrade path later.
- **Date:** 2026-10-29 (documentation revision)
- **Related requirements:** FR-FEED-001, FR-FEED-005
- **Related decisions:** ADR-021

### ADR-008 — Nepal-first product scope
- **Status:** accepted
- **Type:** Product
- **Context:** Target market Nepal; local payments and regulations.
- **Decision:** Nepal-first scope; expansion later if approved.
- **Alternatives considered:** Global-first.
- **Consequences/Trade-offs:** Focused market; limits initial addressable market.
- **Date:** 2026-10-29 (documentation revision)
- **Related requirements:** NFR-I18N-001
- **Related decisions:** ADR-009, ADR-013

### ADR-009 — 10% coin-purchase fee
- **Status:** accepted
- **Type:** Business
- **Context:** Platform revenue model.
- **Decision:** TikNP receives 10% coin-purchase fee.
- **Alternatives considered:** Other fee percentages.
- **Consequences/Trade-offs:** Revenue; exact calculation treatment unresolved (D-01).
- **Date:** 2026-10-29 (documentation revision)
- **Related requirements:** FR-COIN-003, BR-001
- **Related decisions:** ADR-010, ADR-030

### ADR-010 — Separate 20% commission on eligible gross gift value
- **Status:** accepted
- **Type:** Business
- **Context:** Creator monetization model.
- **Decision:** Separate 20% commission applies to eligible gross gift value.
- **Alternatives considered:** Single combined fee.
- **Consequences/Trade-offs:** Distinct from coin-purchase fee; must be recorded separately.
- **Date:** 2026-10-29 (documentation revision)
- **Related requirements:** FR-COIN-006, FR-PAYOUT-001, BR-002
- **Related decisions:** ADR-009, ADR-030

### ADR-011 — Minimum user age 16 (self-declared DOB initially)
- **Status:** accepted (subject to legal verification)
- **Type:** Business/Legal
- **Context:** Age gating for platform use.
- **Decision:** Minimum age 16 based on self-declared DOB initially.
- **Alternatives considered:** Verified age; higher age threshold.
- **Consequences/Trade-offs:** Simple onboarding; enforcement weak; legal verification pending (D-09).
- **Date:** 2026-10-29 (documentation revision)
- **Related requirements:** FR-AUTH-002, FR-AUTH-003, BR-003
- **Related decisions:** ADR-029

### ADR-012 — Proposed minimum creator payout NPR 2,000
- **Status:** accepted (proposed value)
- **Type:** Business
- **Context:** Payout policy.
- **Decision:** Proposed minimum creator payout is NPR 2,000.
- **Alternatives considered:** Other thresholds.
- **Consequences/Trade-offs:** May change pending finance/legal review.
- **Date:** 2026-10-29 (documentation revision)
- **Related requirements:** FR-PAYOUT-002, BR-004
- **Related decisions:** ADR-031

### ADR-013 — eSewa and Khalti as payment integrations
- **Status:** accepted (subject to provider approval)
- **Type:** Integration
- **Context:** Nepal-first payments.
- **Decision:** Integrate eSewa and Khalti, subject to provider approval.
- **Alternatives considered:** Other providers.
- **Consequences/Trade-offs:** Local relevance; approval and terms pending (D-04).
- **Date:** 2026-10-29 (documentation revision)
- **Related requirements:** FR-COIN-002
- **Related decisions:** ADR-023, ADR-029

### ADR-014 — Financial correctness principles
- **Status:** accepted
- **Type:** Architecture
- **Context:** Need trustworthy money handling.
- **Decision:** Require server-side verification, idempotency, atomic ledger updates, reconciliation, refund/chargeback handling, separation of concerns, audit trails.
- **Alternatives considered:** Client-trusted flows.
- **Consequences/Trade-offs:** Higher implementation complexity; necessary for trust.
- **Date:** 2026-10-29 (documentation revision)
- **Related requirements:** FR-COIN-002, FR-COIN-005, FR-COIN-008, FR-PAYOUT-004, FR-PAYOUT-005
- **Related decisions:** ADR-009, ADR-010, ADR-030, ADR-031

### ADR-015 — E2EE for one-to-one messaging (requirement accepted; design pending)
- **Status:** accepted (design unresolved)
- **Type:** Product/Security
- **Context:** Privacy requirement.
- **Decision:** One-to-one messages must be end-to-end encrypted; protocol design pending (D-07).
- **Alternatives considered:** Server-side encryption only.
- **Consequences/Trade-offs:** Strong privacy; complicates moderation and recovery.
- **Date:** 2026-10-29 (documentation revision)
- **Related requirements:** FR-MSG-001, FR-MSG-002, FR-MSG-003, FR-MSG-005
- **Related decisions:** ADR-022

### ADR-016 — Separate administration interface
- **Status:** accepted
- **Type:** Product
- **Context:** Operations need dedicated admin surface.
- **Decision:** Provide a separate administration interface.
- **Alternatives considered:** Admin features embedded in client.
- **Consequences/Trade-offs:** Clear separation; technology choice pending (D-10).
- **Date:** 2026-10-29 (documentation revision)
- **Related requirements:** FR-ADMIN-001
- **Related decisions:** ADR-020

### ADR-017 — No mandatory Kafka/Kubernetes/service mesh initially
- **Status:** accepted
- **Type:** Technology
- **Context:** Avoid over-engineering early.
- **Decision:** Do not mandate Kafka, Kubernetes, or service mesh initially; present as options if justified.
- **Alternatives considered:** Adopt early.
- **Consequences/Trade-offs:** Lower ops burden; may need later.
- **Date:** 2026-10-29 (documentation revision)
- **Related requirements:** NFR-SCAL-001
- **Related decisions:** ADR-006

### ADR-018 — Replaceable infrastructure components behind interfaces
- **Status:** accepted
- **Type:** Architecture
- **Context:** Provider choices unresolved.
- **Decision:** Abstract media, LIVE, payment, notification providers behind interfaces.
- **Alternatives considered:** Direct provider coupling.
- **Consequences/Trade-offs:** Flexibility and testability; more abstraction.
- **Date:** 2026-10-29 (documentation revision)
- **Related requirements:** FR-PUB-001, FR-LIVE-001, FR-COIN-002
- **Related decisions:** ADR-023

---

## 4. Proposed Decisions

### ADR-019 — Website-first initial launch target
- **Status:** proposed
- **Context:** Flutter web first; mobile/desktop later.
- **Decision:** Proposed; pending confirmation (D-12).
- **Alternatives considered:** Mobile-first.
- **Consequences/Trade-offs:** Faster web launch; mobile later.
- **Date:** 2026-10-29 (documentation revision)
- **Related requirements:** NFR-COMPAT-001, NFR-COMPAT-003
- **Related decisions:** ADR-001, ADR-033

### ADR-020 — Admin dashboard technology
- **Status:** proposed
- **Context:** Whether admin dashboard also uses Flutter/Dart.
- **Decision:** Unresolved (D-10).
- **Alternatives considered:** Web framework separate from Flutter.
- **Consequences/Trade-offs:** Consistency vs. admin-specific UX.
- **Date:** 2026-10-29 (documentation revision)
- **Related requirements:** FR-ADMIN-001
- **Related decisions:** ADR-016

---

## 5. Unresolved Decisions (Summary)

See `docs/architecture/TIKNP_OPEN_DECISIONS_AND_ASSUMPTIONS.md` for full tracking. Unresolved ADRs: ADR-021..ADR-033. These are not accepted and must not be treated as approved.

## 6. Rejected/Superseded Decisions

None recorded yet.

## 7. Revision History

See Document Control.
