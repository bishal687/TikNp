# TikNP Project Overview

## Table of Contents

1. [Product Vision](#1-product-vision)
2. [Stakeholders and Personas](#2-stakeholders-and-personas)
3. [Tech Stack](#3-tech-stack)
4. [Repository Structure (Monorepo)](#4-repository-structure-monorepo)
5. [High-Level Feature Set](#5-high-level-feature-set)
6. [Current Implementation Status](#6-current-implementation-status)
7. [Current Status vs Planned](#7-current-status-vs-planned)
8. [Related Documents](#8-related-documents)

---

## 1. Product Vision

TikNP is a Nepal-first social video platform that enables users to create, discover, and interact with short-form vertical video and image content, participate in LIVE broadcasts, send virtual gifts, message one another with end-to-end encryption, and enable creators to earn and receive payouts.

### 1.1 Problem being solved

Existing global short-video platforms do not adequately serve Nepal-specific needs around local payment methods (eSewa, Khalti), Nepali-language and local creator economy, local moderation expectations, and creator payout feasibility. TikNP aims to provide a locally relevant, creator-supporting social video experience.

### 1.2 Target market and users

- Primary market: Nepal.
- Primary users: mobile and web users aged 16 and above.
- Secondary users: creators, LIVE broadcasters, moderators, administrators, finance/payout operators.
- Long-term: expansion beyond Nepal is possible but is not part of the initial scope unless approved.

### 1.3 Product objectives

- Provide a personalized vertical video feed.
- Enable low-friction content creation and publishing (video and image posts, including swipeable albums).
- Support social interaction: likes, comments, follows, sharing.
- Support LIVE broadcasting and viewing, including co-hosting.
- Provide a virtual economy (coins and gifts) with creator earnings.
- Provide secure one-to-one messaging with end-to-end encryption.
- Provide trust and safety: reporting, blocking, moderation, appeals, account deletion.
- Provide a separate administration interface.

Source: `docs/requirements/TIKNP_REQUIREMENTS_SPECIFICATION.md` (§1, draft 2026-10-29).

---

## 2. Stakeholders and Personas

| Role | Description | Key permissions / responsibilities | Status (per requirements spec) |
|---|---|---|---|
| Guest / unauthenticated visitor | A user who has not logged in. | Browse limited public content where permitted; view public profiles; register/login. Cannot post, comment, like, message, or purchase coins. | Approved (concept) |
| Registered user | An authenticated end user aged 16+. | Consume feed, publish content, interact socially, message, report, block, manage account settings. | Approved (concept) |
| Creator | A registered user who publishes content and may receive earnings. | All registered-user permissions plus creator analytics (if provided) and earnings visibility. | Proposed |
| LIVE broadcaster | A registered user who hosts a LIVE session. | Start/end LIVE, invite co-hosts, receive gifts, moderate their LIVE chat (if applicable). | Proposed |
| LIVE viewer | A registered user viewing a LIVE session. | Watch, comment/react in chat (if applicable), send gifts, report. | Proposed |
| Moderator | Trusted operator handling reports and enforcement. | Review reports, apply moderation actions, handle appeals, view audit trails within scope. | Proposed |
| Administrator | Platform operator with broad configuration and oversight. | Manage users, content, roles, payouts approval (if applicable), system configuration, audit logs. | Proposed |
| Finance / payout operator | Operator handling creator payouts and reconciliation. | Initiate/approve payouts, reconcile provider transactions, view financial audit trails. | Proposed (may be merged with Administrator initially) |

Role finalization, including whether Creator is a distinct role or a capability of Registered user, is an open decision. See `docs/architecture/TIKNP_OPEN_DECISIONS_AND_ASSUMPTIONS.md` (D-03, D-15).

---

## 3. Tech Stack

### 3.1 Ground-truth (declared / implemented stack)

| Layer | Technology |
|---|---|
| Monorepo | npm workspaces |
| apps/user | React 19 + Vite 6 + Tailwind 4 + react-router-dom 7 + socket.io-client |
| apps/admin | React 19 + Vite 6 + Tailwind 4 + react-router-dom 7 + socket.io-client |
| packages/shared | Shared kernel/types |
| Backend | NestJS 12 + TypeORM + PostgreSQL 16 + Redis 7 + socket.io + JWT/Passport + AWS S3/MinIO + bcryptjs |
| Infrastructure | Docker Compose, Kubernetes, Terraform |
| LIVE streaming engine | MediaMTX (WHIP/WHEP) pinned 1.21.3 |

### 3.2 Planned architecture baseline (pre-implementation, draft 2026-10-29)

The architecture documents (`docs/architecture/*,` draft 2026-10-29, "no code exists at authoring" per repository audit) capture a planned baseline:

- Clients: Flutter/Dart (ADR-001 accepted).
- Backend: NestJS/TypeScript modular monolith (ADR-002 accepted).
- Database: PostgreSQL primary (ADR-003 accepted).
- Cache/ephemeral state: Redis (ADR-004 accepted).
- Local development: Docker Compose (ADR-005 accepted).
- Payments: eSewa and Khalti, subject to provider approval (ADR-013 accepted, subject to approval).
- Recommendation: initial rule-based hybrid (ADR-007 accepted).
- No mandatory Kafka/Kubernetes/service mesh initially (ADR-017 accepted).

**Status discrepancy (NOT VERIFIED):** The accepted architecture baseline (ADR-001) plans Flutter/Dart clients, but the implemented frontend stack is React 19 + Vite 6. It is UNKNOWN whether ADR-001 was formally superseded or remains the recorded decision. Cross-reference `docs/architecture/TIKNP_ARCHITECTURE_DECISION_REGISTER.md` (ADR-001, ADR-020).

---

## 4. Repository Structure (Monorepo)

TikNP is an npm-workspaces monorepo:

- `apps/user` — user-facing React web application (auth, feed, profiles, posts, LIVE, wallet, messaging, notifications).
- `apps/admin` — administration React web application.
- `packages/shared` — shared kernel/types used across apps and backend.
- `backend/` — NestJS backend (NestJS 12 + TypeORM + PostgreSQL 16 + Redis 7 + socket.io + JWT/Passport + AWS S3/MinIO + bcryptjs).
- `docs/` — consolidated documentation (architecture, requirements, integration, backend, live, live-mediamtx, live-infrastructure, deployment-cost, design, quality, features, etc.).
- `infrastructure/` — Docker Compose, Kubernetes, Terraform artifacts.
- `docker-compose.yml` — root local-development compose file.

**Backend docs placeholder:** `docs/backend/FEATURE_STATUS.md` and `docs/backend/API_INVENTORY.md` are placeholders stating "Backend project not present in this workspace." Backend feature/API status is NOT VERIFIED from these documents.

---

## 5. High-Level Feature Set

| Feature area | Description |
|---|---|
| Authentication | Registration, login/logout, password reset/recovery, multi-device sessions, rate limiting, age gate (16+, self-declared DOB initially). |
| Profiles | View/edit profile, public profiles, privacy settings, block/unblock, account deletion. |
| Publishing | Video and image posts, swipeable albums, captions/hashtags/mentions, upload limits, thumbnails, delete own post. |
| Feed | Personalized vertical feed, pagination/refresh, safety filtering, diversity/repetition controls, feedback events, new-creator exposure. |
| Search & discovery | Search users/posts/hashtags, hashtag pages, trending/discovery (deferred). |
| Social | Likes, comments, reply/thread (proposed), follow/unfollow, sharing, comment moderation. |
| LIVE broadcasting | Start/end LIVE, viewing, co-hosting, LIVE chat, LIVE gifting, LIVE eligibility. |
| Coins, gifts, payments | Coin balance, coin purchase via eSewa/Khalti, 10% coin-purchase fee, gift catalog, send gift, 20% commission on eligible gift value, transaction history, refunds/chargebacks. |
| Creator earnings & payouts | Creator earnings, minimum payout NPR 2,000 (proposed), payout requests, payout authorization/audit, reconciliation. |
| Messaging | One-to-one E2EE messaging, key lifecycle/recovery/multi-device (design pending), delivery status/read receipts (proposed), E2EE moderation implications. |
| Notifications | In-app, push (provider TBD), email (provider TBD), preferences. |
| Moderation | Reporting, blocking semantics, moderation queue/actions, appeals, moderation audit trails, staffing/SLAs (unresolved). |
| Privacy & data rights | Retention/deletion policies, data export (proposed), PII minimization. |
| Administration | Separate admin interface, audit logging, RBAC for admin, operational dashboards/metrics (proposed). |

---

## 6. Current Implementation Status

This section is intentionally honest: implemented does not mean production-ready, and planned does not mean implemented.

### 6.1 What exists (per integration matrix audit, 2026-11-15)

The integration matrix audit (`docs/integration/TIKNP_FRONTEND_BACKEND_INTEGRATION_MATRIX.md`, dated 2026-11-15, status PARTIALLY IMPLEMENTED) covers 14 core features. All are marked PARTIALLY IMPLEMENTED and entries are NOT TESTED unless runtime-verified:

1. Authentication — PARTIALLY IMPLEMENTED (OAuth/refresh-contract/CSRF/protected-route coverage requires deeper audit & tests).
2. Home / For You feed — PARTIALLY IMPLEMENTED (real API calls in FE; E2E persistence/auth/state NOT TESTED).
3. Following feed/list — PARTIALLY IMPLEMENTED (real API integration in FE; NOT TESTED).
4. Profiles / follow graph — PARTIALLY IMPLEMENTED (full contract/authorization audit pending).
5. Posts/comments/likes/saves — PARTIALLY IMPLEMENTED (duplicate/idempotency/auth rules need verification).
6. Explore/search/hashtags — PARTIALLY IMPLEMENTED (debounce/rate-limit/privacy filtering verification pending).
7. Upload/media — PARTIALLY IMPLEMENTED (S3-compatible flow, validation/progress/status NOT TESTED).
8. Messaging (1:1) — PARTIALLY IMPLEMENTED (real API/WS patterns in code; auth/reconnect/pagination/authorization NOT TESTED).
9. Notifications — PARTIALLY IMPLEMENTED (LIVE/creator events and real-time delivery gaps).
10. Wallet/coins/payments — PARTIALLY IMPLEMENTED (sandbox/provider config and idempotent verification NOT TESTED; UI coin-balance focused).
11. Creator earnings/dashboard — PARTIALLY IMPLEMENTED (revenue allocation policy pending — `pending_policy` — BLOCKED for payable split claims).
12. LIVE streaming (WebRTC/HLS) — PARTIALLY IMPLEMENTED / NOT TESTED (P3-P6 partial; P7 realtime social/gifts/moderation incomplete; runtime MediaMTX/DB/Redis E2E unverified).
13. LIVE chat/presence/gifts/moderation/notifications — NOT IMPLEMENTED (core) / PARTIALLY IMPLEMENTED (scaffolding).
14. Settings/privacy/security/admin/support/etc. — PARTIALLY IMPLEMENTED / UNKNOWN (large surface; many may be UI/mock or partial).

### 6.2 LIVE status (Stage roadmap, per `docs/live-mediamtx/13_IMPLEMENTATION_ROADMAP.md`)

- Stage 0 (Foundation verification): BLOCKED items to clear; verified upstream MediaMTX auth-hook contract/payload for pinned version 1.21.3 is BLOCKED (1.21.3 vs 1.15.0 policy); TURN/ICE/CDN/public TLS BLOCKED; runtime E2E publish/playback BLOCKED.
- Stage 1 (Data model & core control plane): Implemented PARTIAL — `LiveModule` + entities/enums/DTOs/controllers/service, additive migration `backend/src/database/migrations/20261115014033264-live-streaming-infra.ts`, core session APIs, publish token hash issuance, internal `POST /api/v1/internal/live/mediamtx/auth`, `AppModule` registration. Tests PASS (tsc, build, unit 21/0, mediamtx-tests 5/0, live-sessions-tests). NOT IMPLEMENTED/NOT TESTED: DB migration execution & runtime persistence, full node registry/assignment/heartbeat, confirmed-ingest-only LIVE transition with real MediaMTX callbacks, Redis realtime/presence/rate limits, LIVE chat/gifts/moderation/analytics APIs & WS namespace, idempotency persistence, full authz, frontend integration.
- Stage 2 (Streaming integration): NOT started / NOT TESTED (real publish/read authorization flow in dev not achieved).
- **Stage 3 (Frontend LIVE experience): PARTIALLY IMPLEMENTED / NOT TESTED** (real browser↔MediaMTX streaming not E2E executed).
- **Stage 4 (Gifts, moderation, notifications, analytics): NOT approved.** Per the task ground truth: LIVE Stage 4 is NOT approved and not started.
- Stage 5 (Hybrid scale-out readiness): NOT started.
- **Stage 6 (Hardening, load testing & controlled autoscaling): NOT production-ready.** No load/capacity reports, SLOs, or production readiness review; 100k viewers is a distributed target pending load tests and must not be claimed without evidence.

### 6.3 Payments

- eSewa and Khalti integration is proposed / awaiting provider approval (ADR-013 accepted subject to approval).
- Payments sandbox: **not run**. Sandbox/provider config and idempotent verification NOT TESTED (integration matrix, 2026-11-15).
- Revenue allocation policy pending (`pending_policy`) — BLOCKED for payable split claims (creator earnings/dashboard).

### 6.4 Architecture baseline provenance

The architecture/requirements documents (draft 2026-10-29) state "No code exists in the repository (verified by audit)" and "no application code exists yet (verified by repository audit)." This provenance predates the current implementation. Current code exists, but runtime verification is incomplete and many items remain NOT TESTED.

### 6.5 What is NOT claimed

- No Stage 4 approval.
- No Stage 6 production-readiness.
- No payments sandbox run / no production payments.
- No regulatory approval claimed (D-09 unresolved).
- No 100,000-viewer capacity claim without real load-test evidence.
- No code-reviewed-equals-runtime-verified equivalence.

---

## 7. Current Status vs Planned

| Area | Planned (architecture baseline, draft 2026-10-29) | Current status (as of audits 2026-11-15 / 2026-11-27) | Confidence |
|---|---|---|---|
| Client technology | Flutter/Dart (ADR-001 accepted) | React 19 + Vite 6 (implemented) | NOT VERIFIED whether ADR-001 superseded |
| Backend | NestJS/TypeScript modular monolith | NestJS backend present; docs placeholders say backend project not present in workspace | NOT VERIFIED |
| Database / cache | PostgreSQL + Redis | Declared PostgreSQL 16 + Redis 7; runtime persistence NOT verified for LIVE migration | NOT TESTED |
| Local dev | Docker Compose | `docker-compose.yml` present at root | Implemented (config) |
| Payments | eSewa/Khalti (subject to approval) | Proposed / awaiting provider approval; sandbox not run | NOT TESTED |
| LIVE Stage 0–3 | Roadmap defined | Stage 0 BLOCKED; Stage 1 PARTIAL (tests pass, runtime not verified); Stage 2 NOT started; Stage 3 PARTIAL/NOT TESTED | NOT TESTED |
| LIVE Stage 4 | Gifts, moderation, notifications, analytics | NOT approved / not started | NOT approved |
| LIVE Stage 6 | Hardening, load testing, autoscaling | NOT production-ready | NOT TESTED |
| Architecture docs status | Draft — pending review and approval | Draft — pending review and approval | Draft |

---

## 8. Related Documents

- Architecture blueprint: `../architecture/TIKNP_ARCHITECTURE_BLUEPRINT.md`
- Architecture decision register: `../architecture/TIKNP_ARCHITECTURE_DECISION_REGISTER.md`
- Open decisions and assumptions: `../architecture/TIKNP_OPEN_DECISIONS_AND_ASSUMPTIONS.md`
- Requirements specification: `../requirements/TIKNP_REQUIREMENTS_SPECIFICATION.md`
- Requirements traceability matrix: `../requirements/TIKNP_REQUIREMENTS_TRACEABILITY_MATRIX.md`
- Frontend–backend integration matrix: `../integration/TIKNP_FRONTEND_BACKEND_INTEGRATION_MATRIX.md`
- Backend feature status: `../backend/FEATURE_STATUS.md` (placeholder)
- Backend API inventory: `../backend/API_INVENTORY.md` (placeholder)
- LIVE complete design audit: `../live/TIKNP_LIVE_COMPLETE_DESIGN_AUDIT.md`
- LIVE MediaMTX implementation roadmap: `../live-mediamtx/13_IMPLEMENTATION_ROADMAP.md`
- LIVE infrastructure implementation roadmap: `../live-infrastructure/IMPLEMENTATION_ROADMAP.md`
- Cost optimization report: `../deployment-cost/COST_OPTIMIZATION_REPORT.md`
- Design system upgrade plan: `../design/UPGRADE_PLAN.md`

Note: Some referenced sibling docs (e.g. a consolidated `SYSTEM_ARCHITECTURE.md`, `LIVE_OVERVIEW.md`, `KNOWN_ISSUES.md`) are not present in the repository; their status is UNKNOWN.

---

*Document control: consolidated overview. Sources preserved verbatim where cited. Unknowns marked UNKNOWN / NOT VERIFIED / NOT TESTED / PENDING. No status upgraded (planned ≠ implemented; implemented ≠ production-ready; sandbox ≠ production).*
