# TikNP Product Requirements

## Table of Contents

1. [Provenance and Status](#1-provenance-and-status)
2. [Product Overview](#2-product-overview)
3. [Stakeholders and User Roles](#3-stakeholders-and-user-roles)
4. [Functional Requirements (FR-AUTH .. FR-ADMIN)](#4-functional-requirements-fr-auth--fr-admin)
5. [Business Rules (BR-001 .. BR-004)](#5-business-rules-br-001--br-004)
6. [Non-Functional Requirements (NFRs)](#6-non-functional-requirements-nfrs)
7. [External Integrations](#7-external-integrations)
8. [Constraints and Exclusions](#8-constraints-and-exclusions)
9. [Requirements Traceability Matrix](#9-requirements-traceability-matrix)
10. [Current Status vs Planned](#10-current-status-vs-planned)
11. [Related Documents](#11-related-documents)

---

## 1. Provenance and Status

| Field | Value |
|---|---|
| Source documents | `docs/requirements/TIKNP_REQUIREMENTS_SPECIFICATION.md`; `docs/requirements/TIKNP_REQUIREMENTS_TRACEABILITY_MATRIX.md` |
| Version | 0.1 (draft baseline for review) |
| Status | Draft — pending review and approval |
| Last updated (sources) | 2026-10-29 |
| Document owner role (sources) | Product / Requirements Lead (with Principal Architect review) |
| Source baseline | Approved Architecture Revision 0.3, dated 2026-10-29 |

### 1.1 Key provenance facts (preserved verbatim)

- These requirements were authored **draft 2026-10-29**.
- **No code existed at authoring:** The requirements specification states "No prior repository documentation was found to reconcile" and "Repository audit confirmed the project directory was empty of documentation at creation time." The traceability matrix legend states implementation status `not started` because "no code exists."
- **No feature is marked implemented:** The requirements spec states "No feature is marked implemented because no application code exists yet (verified by repository audit)."
- **No claim of implementation or provider/legal approval** is made in the sources.
- All 111 FR / 16 NFR counts below reflect the traceability matrix as authored (2026-10-29); all entries are "not started" at authoring.

> Count note: The traceability matrix as authored contains 75 individually listed functional requirement rows (FR-AUTH-001 … FR-ADMIN-004 across 14 categories) and NFR entries across 12 categories (14 matrix rows; 26 individual NFR IDs where ranges are expanded). Every entry is marked `not started` at authoring. The figures "111 FR + 16 NFR" cited in the consolidation request do not match the rows present in the sourced matrix; the source-accurate count is 75 FR rows. All are "not started" at authoring.

---

## 2. Product Overview

### 2.1 Product vision

TikNP is a Nepal-first social video platform that enables users to create, discover, and interact with short-form vertical video and image content, participate in LIVE broadcasts, send virtual gifts, message one another with end-to-end encryption, and enable creators to earn and receive payouts.

### 2.2 Problem being solved

Existing global short-video platforms do not adequately serve Nepal-specific needs around local payment methods (eSewa, Khalti), Nepali-language and local creator economy, local moderation expectations, and creator payout feasibility.

### 2.3 Target market and users

- Primary market: Nepal.
- Primary users: mobile and web users aged 16 and above.
- Secondary users: creators, LIVE broadcasters, moderators, administrators, finance/payout operators.
- Long-term: expansion beyond Nepal is possible but is not part of the initial scope unless approved.

### 2.4 Product objectives

- Personalized vertical video feed.
- Low-friction content creation and publishing (video and image posts, including swipeable albums).
- Social interaction: likes, comments, follows, sharing.
- LIVE broadcasting and viewing, including co-hosting.
- Virtual economy (coins and gifts) with creator earnings.
- Secure one-to-one messaging with end-to-end encryption.
- Trust and safety: reporting, blocking, moderation, appeals, account deletion.
- Separate administration interface.

### 2.5 Scope boundaries

**In scope (initial):** user registration/login/authentication/profiles; personalized vertical video feeds; video and image posts including swipeable albums; likes, comments, follows, search, hashtags, sharing; LIVE broadcasting and viewing including co-hosting; virtual coins and gifts; creator earnings and payouts; one-to-one E2EE messaging; reporting, blocking, moderation, appeals, account deletion; separate administration interface.

**Out of scope (initial, unless approved):** group messaging beyond one-to-one; multi-country payment providers other than eSewa and Khalti; native mobile-only features not supported by Flutter web target; advanced ML recommendation models (initial approach is rule-based hybrid); microservices split of the backend.

Source: `docs/requirements/TIKNP_REQUIREMENTS_SPECIFICATION.md` (§1).

---

## 3. Stakeholders and User Roles

| Role | Description | Key permissions / responsibilities | Status |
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

## 4. Functional Requirements (FR-AUTH .. FR-ADMIN)

Priority values: **P1** = must-have for initial launch, **P2** = important but can follow, **P3** = nice-to-have / deferred.

Status values (per spec): **approved**, **proposed**, **unresolved**, **deferred**, **implemented**. No feature is marked implemented because no application code exists yet (verified by repository audit, 2026-10-29).

### 4.1 Registration and Authentication (FR-AUTH)

| ID | Requirement | Priority | Status |
|---|---|---|---|
| FR-AUTH-001 | Allow a guest to register an account using supported credentials. | P1 | approved |
| FR-AUTH-002 | Collect a self-declared date of birth during registration (enforce minimum age 16). | P1 | approved |
| FR-AUTH-003 | Reject registration where self-declared age is below 16. | P1 | approved |
| FR-AUTH-004 | Support login and logout. | P1 | approved |
| FR-AUTH-005 | Support password reset / account recovery. | P2 | proposed |
| FR-AUTH-006 | Support multi-device sessions with session management. | P2 | proposed |
| FR-AUTH-007 | Enforce rate limiting on authentication endpoints. | P1 | approved (principle) |

Dependencies: FR-AUTH-005 depends on notification providers (D-14). Age verification initially self-declared; may require legal verification (D-09).

### 4.2 User Profiles and Account Settings (FR-PROF)

| ID | Requirement | Priority | Status |
|---|---|---|---|
| FR-PROF-001 | View and edit profile (display name, avatar, bio, etc.). | P1 | approved |
| FR-PROF-002 | View other users' public profiles. | P1 | approved |
| FR-PROF-003 | Configure privacy settings (who can message, comment). | P2 | proposed |
| FR-PROF-004 | Delete account. | P1 | approved (requirement) |
| FR-PROF-005 | Block and unblock other users. | P1 | approved |

### 4.3 Video and Image Publishing (FR-PUB)

| ID | Requirement | Priority | Status |
|---|---|---|---|
| FR-PUB-001 | Upload and publish a video post. | P1 | approved |
| FR-PUB-002 | Upload and publish an image post. | P1 | approved |
| FR-PUB-003 | Support swipeable image albums. | P2 | approved |
| FR-PUB-004 | Add captions, hashtags, and mentions to posts. | P1 | approved |
| FR-PUB-005 | Enforce upload limits (duration, size, resolution, format). | P1 | unresolved (D-05) |
| FR-PUB-006 | Delete own post. | P1 | approved |
| FR-PUB-007 | Generate and store a thumbnail/preview for video posts. | P1 | proposed |

### 4.4 Feed and Recommendations (FR-FEED)

| ID | Requirement | Priority | Status |
|---|---|---|---|
| FR-FEED-001 | Provide a personalized vertical video feed. | P1 | approved |
| FR-FEED-002 | Support feed pagination and refresh. | P1 | approved |
| FR-FEED-003 | Filter unsafe/ineligible content from feeds. | P1 | approved (principle) |
| FR-FEED-004 | Support diversity and repetition controls in feeds. | P2 | proposed (D-08) |
| FR-FEED-005 | Collect feedback events (watch duration, completion, skips, replays, likes, comments, shares, follows, profile visits). | P1 | approved (concept) |
| FR-FEED-006 | Expose new-creator exposure mechanisms. | P2 | proposed (D-08) |

### 4.5 Search, Hashtags, and Discovery (FR-SEARCH)

| ID | Requirement | Priority | Status |
|---|---|---|---|
| FR-SEARCH-001 | Search for users, posts, and hashtags. | P1 | approved |
| FR-SEARCH-002 | Support hashtag pages/aggregation. | P2 | proposed |
| FR-SEARCH-003 | Support trending/discovery surfaces. | P3 | deferred |

### 4.6 Likes, Comments, Follows, and Sharing (FR-SOCIAL)

| ID | Requirement | Priority | Status |
|---|---|---|---|
| FR-SOCIAL-001 | Like and unlike a post. | P1 | approved |
| FR-SOCIAL-002 | Comment on a post. | P1 | approved |
| FR-SOCIAL-003 | Reply to / thread comments (if approved). | P2 | proposed |
| FR-SOCIAL-004 | Follow and unfollow another user. | P1 | approved |
| FR-SOCIAL-005 | Share a post (link/copy). | P2 | proposed |
| FR-SOCIAL-006 | Comment moderation actions by content owner/moderator. | P2 | proposed |

### 4.7 LIVE Streaming and Co-hosting (FR-LIVE)

| ID | Requirement | Priority | Status |
|---|---|---|---|
| FR-LIVE-001 | Start and end a LIVE broadcast (eligible registered user). | P1 (if in initial launch) | approved (concept) |
| FR-LIVE-002 | View a LIVE broadcast. | P1 (if in initial launch) | approved (concept) |
| FR-LIVE-003 | Co-hosting in a LIVE session. | P2 | approved (concept) |
| FR-LIVE-004 | LIVE chat/comments. | P2 | proposed |
| FR-LIVE-005 | Gifting during a LIVE broadcast. | P1 (if gifts in launch) | approved (concept) |
| FR-LIVE-006 | Define eligibility to broadcast LIVE (age, account standing). | P1 | unresolved |

### 4.8 Coins, Gifts, and Payments (FR-COIN)

| ID | Requirement | Priority | Status |
|---|---|---|---|
| FR-COIN-001 | Virtual coin balance per user (server-side). | P1 | approved |
| FR-COIN-002 | Purchase coins via approved payment providers (eSewa, Khalti). | P1 | approved (concept) |
| FR-COIN-003 | TikNP receives a 10% fee on coin purchases. | P1 | approved (business rule) |
| FR-COIN-004 | Catalog of virtual gifts with prices in coins. | P1 | proposed |
| FR-COIN-005 | Send a gift (deduct sender coins, record creator earnings atomically). | P1 | approved (concept) |
| FR-COIN-006 | Separate 20% commission on eligible gross gift value. | P1 | approved (business rule) |
| FR-COIN-007 | Transaction history for coin purchases and spending. | P2 | proposed |
| FR-COIN-008 | Handle refunds, chargebacks, and failed transactions per provider rules. | P1 | unresolved |

### 4.9 Creator Earnings and Payouts (FR-PAYOUT)

| ID | Requirement | Priority | Status |
|---|---|---|---|
| FR-PAYOUT-001 | Maintain creator earnings derived from eligible gift value. | P1 | approved (concept) |
| FR-PAYOUT-002 | Proposed minimum creator payout NPR 2,000. | P1 | approved (proposed) |
| FR-PAYOUT-003 | Allow eligible creators to request payouts. | P2 | proposed |
| FR-PAYOUT-004 | Payout operations require authorization and audit trails. | P1 | approved (principle) |
| FR-PAYOUT-005 | Reconcile creator earnings against provider transactions. | P1 | proposed |

### 4.10 Messaging and End-to-End Encryption (FR-MSG)

| ID | Requirement | Priority | Status |
|---|---|---|---|
| FR-MSG-001 | Support one-to-one messaging between registered users. | P1 | approved |
| FR-MSG-002 | Messages E2EE such that server cannot read content. | P1 | approved (requirement) |
| FR-MSG-003 | Define key lifecycle, recovery, and multi-device behavior for E2EE. | P1 | unresolved (D-07) |
| FR-MSG-004 | Support message delivery status and read receipts (if approved). | P3 | proposed |
| FR-MSG-005 | Define E2EE implications for moderation and account recovery. | P1 | unresolved (D-07, D-09) |

### 4.11 Notifications (FR-NOTIF)

| ID | Requirement | Priority | Status |
|---|---|---|---|
| FR-NOTIF-001 | Send in-app notifications for relevant events. | P1 | approved (concept) |
| FR-NOTIF-002 | Support push notifications (if provider approved). | P2 | proposed |
| FR-NOTIF-003 | Support email notifications (if provider approved). | P2 | proposed |
| FR-NOTIF-004 | Allow users to manage notification preferences. | P2 | proposed |

### 4.12 Reporting, Blocking, and Moderation (FR-MOD)

| ID | Requirement | Priority | Status |
|---|---|---|---|
| FR-MOD-001 | Allow a user to report content or users. | P1 | approved |
| FR-MOD-002 | Enforce blocking semantics across interactions. | P1 | approved |
| FR-MOD-003 | Provide a moderation queue and actions (remove, restrict, suspend, ban). | P1 | approved (concept) |
| FR-MOD-004 | Support appeals of moderation decisions. | P2 | proposed |
| FR-MOD-005 | Maintain moderation audit trails. | P1 | approved (principle) |
| FR-MOD-006 | Define moderation staffing, escalation, and response expectations. | P1 | unresolved (D-15) |

### 4.13 Privacy, Account Deletion, and Data Rights (FR-PRIV)

| ID | Requirement | Priority | Status |
|---|---|---|---|
| FR-PRIV-001 | Define data retention and deletion policies. | P1 | unresolved (D-09) |
| FR-PRIV-002 | Allow a user to export their data (if required). | P3 | proposed |
| FR-PRIV-003 | Minimize personal data collection and protect PII. | P1 | approved (principle) |

### 4.14 Administration and Auditing (FR-ADMIN)

| ID | Requirement | Priority | Status |
|---|---|---|---|
| FR-ADMIN-001 | Provide a separate administration interface. | P1 | approved (concept) |
| FR-ADMIN-002 | Provide audit logging for sensitive operations. | P1 | approved (principle) |
| FR-ADMIN-003 | Support RBAC for admin functions. | P1 | approved (principle) |
| FR-ADMIN-004 | Provide operational dashboards/metrics (if approved). | P3 | proposed |

---

## 5. Business Rules (BR-001 .. BR-004)

### 5.1 Approved business rules

| ID | Rule | Status |
|---|---|---|
| BR-001 | TikNP receives a 10% coin-purchase fee. | approved |
| BR-002 | A separate 20% commission applies to eligible gross gift value. | approved |
| BR-003 | Minimum user age is 16, initially based on self-declared date of birth. | approved (subject to legal verification) |
| BR-004 | Proposed minimum creator payout is NPR 2,000. | approved (proposed value; subject to approval) |

### 5.2 Proposed business rules (not yet approved)

- Coin bundle denominations and pricing.
- Gift catalog prices in coins.
- Whether the 10% coin-purchase fee is deducted from the purchase amount, added on top, or allocated internally (D-01).
- Tax handling and invoicing.
- Refund/chargeback windows and conditions.
- Creator eligibility criteria for payouts (e.g., minimum earnings, verification, account age).
- Payout frequency and methods.

### 5.3 Rules requiring financial clarification

- Exact calculation and accounting treatment of the 10% fee and 20% commission (D-01, D-02).
- Reconciliation cadence and discrepancy handling.
- Handling of partial refunds and chargebacks against creator earnings.
- Whether commissions are reversible.

### 5.4 Rules requiring legal or provider verification

- Age policy enforceability and verification (self-declared vs. verified) (D-09).
- Nepal legal, business, privacy, merchant, and creator-payout obligations (D-09).
- Payment provider terms for eSewa and Khalti (D-04).
- Data retention and deletion obligations (D-09).

> The 10% coin-purchase fee and 20% eligible-gift commission are distinct and are not applied to the same transaction. They must be recorded separately in the ledger.

Source: `docs/requirements/TIKNP_REQUIREMENTS_SPECIFICATION.md` (§4).

---

## 6. Non-Functional Requirements (NFRs)

| Category | ID | Requirement | Status |
|---|---|---|---|
| Performance | NFR-PERF-001 | Define measurable performance targets (feed load, video start, API latency) before implementation. | unresolved |
| Performance | NFR-PERF-002 | Avoid blocking the main thread on clients; use pagination for large lists. | approved (principle) |
| Scalability | NFR-SCAL-001 | Support horizontal scaling of stateless backend components. | approved (principle) |
| Scalability | NFR-SCAL-002 | Define expected registered users, DAU, concurrent viewers, simultaneous broadcasters. | unresolved (D-06) |
| Availability | NFR-AVAIL-001 | Define availability targets and backup recovery objectives (RPO/RTO). | unresolved (D-13) |
| Availability | NFR-AVAIL-002 | Implement graceful degradation for non-critical features. | proposed |
| Security | NFR-SEC-001 | All client-server communication shall use TLS. | approved |
| Security | NFR-SEC-002 | Authentication tokens/credentials stored and transmitted securely. | approved |
| Security | NFR-SEC-003 | Inputs validated server-side. | approved |
| Security | NFR-SEC-004 | Rate limiting applied to sensitive endpoints. | approved |
| Security | NFR-SEC-005 | Secrets managed via environment/secret stores, not committed. | approved |
| Security | NFR-SEC-006 | Media access authorized; use signed URLs where appropriate. | proposed |
| Privacy | NFR-PRIV-001 | PII protected at rest and in transit. | approved |
| Privacy | NFR-PRIV-002 | Data minimization applied. | approved |
| Accessibility | NFR-A11Y-001 | Web client shall follow WCAG 2.1 AA where feasible. | proposed |
| Accessibility | NFR-A11Y-002 | Client shall support keyboard navigation and screen readers for core flows. | proposed |
| Maintainability | NFR-MAINT-001 | Backend shall use modular NestJS architecture with clear module boundaries. | approved |
| Maintainability | NFR-MAINT-002 | Code shall follow project linting and formatting standards. | proposed |
| Observability | NFR-OBS-001 | Provide logging, metrics, and tracing for backend services. | approved (principle) |
| Observability | NFR-OBS-002 | Define alerting and SLOs. | proposed |
| Backup | NFR-BACKUP-001 | Database and critical data backed up with defined RPO/RTO. | unresolved (D-13) |
| Internationalization | NFR-I18N-001 | Support Nepali and English initially. | proposed |
| Internationalization | NFR-I18N-002 | Use localized strings and formats. | proposed |
| Cost | NFR-COST-001 | Define a monthly operating budget. | unresolved (D-11) |
| Compatibility | NFR-COMPAT-001 | Web client shall support modern browsers (Chrome, Firefox, Safari, Edge) at recent versions. | proposed |
| Compatibility | NFR-COMPAT-002 | Mobile clients shall target Android and iOS via Flutter. | approved (concept) |
| Compatibility | NFR-COMPAT-003 | Desktop clients supported via Flutter where feasible. | proposed |

> Client-technology NFRs (COMPAT-002/003) reference Flutter, consistent with the planned architecture baseline (ADR-001). The implemented frontend is React 19 + Vite 6; this discrepancy is NOT VERIFIED as formally superseding ADR-001.

Source: `docs/requirements/TIKNP_REQUIREMENTS_SPECIFICATION.md` (§5).

---

## 7. External Integrations

| Integration | Purpose | Status |
|---|---|---|
| eSewa | Coin purchases | proposed / awaiting provider approval |
| Khalti | Coin purchases | proposed / awaiting provider approval |
| Media storage | Object storage for media | proposed / selected TBD (D-04) |
| Video transcoding | Convert uploads to streamable formats | proposed / selected TBD (D-04) |
| LIVE streaming provider | Real-time broadcast ingestion/delivery | proposed / selected TBD (D-04) |
| CDN | Media delivery | proposed / selected TBD (D-04) |
| Email provider | Transactional/account email | proposed / selected TBD (D-14) |
| Push notification provider | Mobile/web push | proposed / selected TBD (D-14) |

No integration is marked implemented. Provider approval is not claimed.

Source: `docs/requirements/TIKNP_REQUIREMENTS_SPECIFICATION.md` (§6).

---

## 8. Constraints and Exclusions

- Initial launch target: website-first via Flutter web, per approved direction, subject to D-12 confirmation. (NOTE: implemented frontend is React; Flutter-web target is NOT VERIFIED as current.)
- Mobile and desktop releases follow initial web launch unless changed by approved decision.
- Backend remains a modular NestJS monolith; no premature microservices.
- No mandatory Kafka, Kubernetes, service mesh, or specific cloud vendor.
- Age verification initially self-declared; may need legal/operational verification.
- No regulatory approval is claimed.

Source: `docs/requirements/TIKNP_REQUIREMENTS_SPECIFICATION.md` (§7).

---

## 9. Requirements Traceability Matrix

Connects product requirements to architecture modules, data entities, interfaces, security controls, and test categories. API endpoints, table names, and test results are not invented; pending where not yet designed.

Legend:
- Implementation status: `not started` (no code exists at authoring, 2026-10-29).
- Interface: `pending` until API/event design is approved.
- Data entities: conceptual names in PascalCase; not final schema.

### 9.1 Functional requirements

| Req ID | Summary | Architecture module | Relevant data entities (conceptual) | API / event interface | Security controls | Planned test category | Doc reference | Implementation status |
|---|---|---|---|---|---|---|---|---|
| FR-AUTH-001 | Register account | Auth | User, Credential | pending | Input validation, rate limiting, TLS | Integration/E2E | Requirements §3.1 | not started |
| FR-AUTH-002 | Collect self-declared DOB | Auth | User | pending | Input validation | Unit/Integration | Requirements §3.1 | not started |
| FR-AUTH-003 | Reject under-16 registration | Auth | User | pending | Input validation, policy enforcement | Unit/Integration | Requirements §3.1 | not started |
| FR-AUTH-004 | Login/logout | Auth | User, Session | pending | Credential verification, session management, TLS | Integration/E2E | Requirements §3.1 | not started |
| FR-AUTH-005 | Password reset/recovery | Auth | User, RecoveryToken | pending | Rate limiting, verified channel | Integration | Requirements §3.1 | not started |
| FR-AUTH-006 | Multi-device sessions | Auth | Session, Device | pending | Session revocation, RBAC | Integration | Requirements §3.1 | not started |
| FR-AUTH-007 | Rate limiting on auth | Auth | (none) | pending | Rate limiting | Integration | Requirements §3.1 | not started |
| FR-PROF-001 | View/edit profile | Users/Profiles | User, Profile | pending | AuthZ (owner), input validation | Integration | Requirements §3.2 | not started |
| FR-PROF-002 | View public profiles | Users/Profiles | Profile | pending | Privacy filtering | Integration | Requirements §3.2 | not started |
| FR-PROF-003 | Privacy settings | Users/Profiles | PrivacySetting | pending | AuthZ, enforcement | Integration | Requirements §3.2 | not started |
| FR-PROF-004 | Delete account | Users/Profiles, Privacy | User, Content | pending | AuthZ (owner), audit | E2E | Requirements §3.2 | not started |
| FR-PROF-005 | Block/unblock | Users/Profiles, Social | Block | pending | AuthZ (owner) | Integration | Requirements §3.2 | not started |
| FR-PUB-001 | Upload/publish video | Content/Publishing, Media | Post, MediaAsset | pending | AuthZ, upload validation, signed URLs | Integration/E2E | Requirements §3.3 | not started |
| FR-PUB-002 | Upload/publish image | Content/Publishing, Media | Post, MediaAsset | pending | AuthZ, upload validation | Integration/E2E | Requirements §3.3 | not started |
| FR-PUB-003 | Swipeable albums | Content/Publishing | Post, MediaAsset | pending | AuthZ | Integration | Requirements §3.3 | not started |
| FR-PUB-004 | Captions/hashtags/mentions | Content/Publishing, Search | Post, Hashtag, Mention | pending | Input validation | Integration | Requirements §3.3 | not started |
| FR-PUB-005 | Upload limits | Content/Publishing, Media | (none) | pending | Validation, abuse prevention | Integration | Requirements §3.3 | not started |
| FR-PUB-006 | Delete own post | Content/Publishing | Post | pending | AuthZ (owner), audit | Integration | Requirements §3.3 | not started |
| FR-PUB-007 | Thumbnail/preview | Media | MediaAsset | pending | Authorized media access | Integration | Requirements §3.3 | not started |
| FR-FEED-001 | Personalized vertical feed | Feed/Recommendation | Post, FeedCursor | pending | AuthZ, safety filtering | Integration/E2E | Requirements §3.4 | not started |
| FR-FEED-002 | Feed pagination/refresh | Feed/Recommendation | FeedCursor | pending | AuthZ | Integration | Requirements §3.4 | not started |
| FR-FEED-003 | Filter unsafe content | Feed/Recommendation, Moderation | Post, ModerationCase | pending | Safety filtering | Integration | Requirements §3.4 | not started |
| FR-FEED-004 | Diversity/repetition controls | Feed/Recommendation | (none) | pending | (none) | Integration | Requirements §3.4 | not started |
| FR-FEED-005 | Feedback events | Feed/Recommendation | FeedbackEvent | pending | AuthZ, privacy | Integration | Requirements §3.4 | not started |
| FR-FEED-006 | New-creator exposure | Feed/Recommendation | Creator, Post | pending | (none) | Integration | Requirements §3.4 | not started |
| FR-SEARCH-001 | Search users/posts/hashtags | Search/Discovery | User, Post, Hashtag | pending | Input validation, rate limiting | Integration | Requirements §3.5 | not started |
| FR-SEARCH-002 | Hashtag pages | Search/Discovery | Hashtag, Post | pending | (none) | Integration | Requirements §3.5 | not started |
| FR-SEARCH-003 | Trending/discovery | Search/Discovery, Feed | Post | pending | (none) | Integration | Requirements §3.5 | not started |
| FR-SOCIAL-001 | Like/unlike | Social | Like, Post | pending | AuthZ, idempotency | Integration | Requirements §3.6 | not started |
| FR-SOCIAL-002 | Comment | Social | Comment, Post | pending | AuthZ, input validation | Integration | Requirements §3.6 | not started |
| FR-SOCIAL-003 | Reply/thread comments | Social | Comment | pending | AuthZ | Integration | Requirements §3.6 | not started |
| FR-SOCIAL-004 | Follow/unfollow | Social | Follow, User | pending | AuthZ, idempotency | Integration | Requirements §3.6 | not started |
| FR-SOCIAL-005 | Share post | Social | Post | pending | (none) | Integration | Requirements §3.6 | not started |
| FR-SOCIAL-006 | Comment moderation | Social, Moderation | Comment, ModerationCase | pending | AuthZ (owner/moderator) | Integration | Requirements §3.6 | not started |
| FR-LIVE-001 | Start/end LIVE | Live | LiveSession, User | pending | AuthZ, eligibility | Integration/E2E | Requirements §3.7 | not started |
| FR-LIVE-002 | View LIVE | Live | LiveSession | pending | AuthZ, access control | Integration/E2E | Requirements §3.7 | not started |
| FR-LIVE-003 | Co-hosting | Live | LiveSession, CoHost | pending | AuthZ (host) | Integration | Requirements §3.7 | not started |
| FR-LIVE-004 | LIVE chat | Live | LiveMessage | pending | AuthZ, rate limiting | Integration | Requirements §3.7 | not started |
| FR-LIVE-005 | Gifting during LIVE | Live, Gifts, Wallet | GiftTransaction, LiveSession | pending | AuthZ, atomic ledger | Integration/E2E | Requirements §3.7 | not started |
| FR-LIVE-006 | LIVE eligibility | Live, Auth | User | pending | Policy enforcement | Integration | Requirements §3.7 | not started |
| FR-COIN-001 | Coin balance | Wallet/Coins | Wallet, LedgerEntry | pending | AuthZ (owner), TLS | Integration | Requirements §3.8 | not started |
| FR-COIN-002 | Purchase coins via providers | Payments, Wallet | Purchase, LedgerEntry | pending | Server-side verification, idempotency, TLS | Integration/E2E | Requirements §3.8 | not started |
| FR-COIN-003 | 10% coin-purchase fee | Payments, Wallet | LedgerEntry, Fee | pending | Audit | Unit/Integration | Requirements §3.8 | not started |
| FR-COIN-004 | Gift catalog | Gifts | Gift | pending | (none) | Integration | Requirements §3.8 | not started |
| FR-COIN-005 | Send gift | Gifts, Wallet, Payouts | GiftTransaction, LedgerEntry, Earning | pending | AuthZ, atomicity, idempotency | Integration/E2E | Requirements §3.8 | not started |
| FR-COIN-006 | 20% commission on gift value | Gifts, Payouts | Commission, Earning | pending | Audit | Unit/Integration | Requirements §3.8 | not started |
| FR-COIN-007 | Transaction history | Wallet | LedgerEntry | pending | AuthZ (owner) | Integration | Requirements §3.8 | not started |
| FR-COIN-008 | Refunds/chargebacks/failed txns | Payments, Wallet, Payouts | Purchase, LedgerEntry | pending | Reconciliation, audit | Integration | Requirements §3.8 | not started |
| FR-PAYOUT-001 | Creator earnings | Payouts | Earning, LedgerEntry | pending | AuthZ | Integration | Requirements §3.9 | not started |
| FR-PAYOUT-002 | Minimum payout NPR 2,000 | Payouts | PayoutRequest | pending | Policy enforcement | Unit/Integration | Requirements §3.9 | not started |
| FR-PAYOUT-003 | Request payout | Payouts | PayoutRequest, Earning | pending | AuthZ (creator eligibility) | Integration | Requirements §3.9 | not started |
| FR-PAYOUT-004 | Payout authorization/audit | Payouts, Admin, Audit | PayoutRequest, AuditLog | pending | RBAC, audit | Integration | Requirements §3.9 | not started |
| FR-PAYOUT-005 | Reconciliation | Payouts, Payments | Purchase, Earning, PayoutRequest | pending | Audit | Integration | Requirements §3.9 | not started |
| FR-MSG-001 | One-to-one messaging | Messaging | Conversation, Message | pending | AuthZ (participants), TLS | Integration/E2E | Requirements §3.10 | not started |
| FR-MSG-002 | E2EE messages | Messaging | Message (ciphertext) | pending | E2EE, key management | Integration | Requirements §3.10 | not started |
| FR-MSG-003 | Key lifecycle/recovery/multi-device | Messaging | DeviceKey, KeyBackup | pending | Key security | (design review) | Requirements §3.10 | not started |
| FR-MSG-004 | Delivery status/read receipts | Messaging | MessageStatus | pending | AuthZ | Integration | Requirements §3.10 | not started |
| FR-MSG-005 | E2EE implications for moderation/recovery | Messaging, Moderation | (policy) | pending | Policy | (design review) | Requirements §3.10 | not started |
| FR-NOTIF-001 | In-app notifications | Notifications | Notification | pending | AuthZ (recipient) | Integration | Requirements §3.11 | not started |
| FR-NOTIF-002 | Push notifications | Notifications | Notification, DeviceToken | pending | Provider auth | Integration | Requirements §3.11 | not started |
| FR-NOTIF-003 | Email notifications | Notifications | Notification | pending | Provider auth | Integration | Requirements §3.11 | not started |
| FR-NOTIF-004 | Notification preferences | Notifications | NotificationPreference | pending | AuthZ (owner) | Integration | Requirements §3.11 | not started |
| FR-MOD-001 | Report content/users | Moderation | Report, User, Post | pending | AuthZ, rate limiting | Integration | Requirements §3.12 | not started |
| FR-MOD-002 | Block semantics | Moderation, Social | Block | pending | Enforcement | Integration | Requirements §3.12 | not started |
| FR-MOD-003 | Moderation queue/actions | Moderation, Admin | ModerationCase, Report | pending | RBAC (moderator/admin) | Integration | Requirements §3.12 | not started |
| FR-MOD-004 | Appeals | Moderation | Appeal, ModerationCase | pending | AuthZ | Integration | Requirements §3.12 | not started |
| FR-MOD-005 | Moderation audit trails | Moderation, Audit | AuditLog | pending | Audit | Integration | Requirements §3.12 | not started |
| FR-MOD-006 | Moderation staffing/SLAs | Operations | (none) | pending | (none) | (ops review) | Requirements §3.12 | not started |
| FR-PRIV-001 | Data retention/deletion policies | Privacy, Users | User, Content | pending | Policy | (design review) | Requirements §3.13 | not started |
| FR-PRIV-002 | Data export | Privacy | User, Content | pending | AuthZ (owner) | Integration | Requirements §3.13 | not started |
| FR-PRIV-003 | Minimize PII / protect | All | User | pending | Encryption, access control | Security review | Requirements §3.13 | not started |
| FR-ADMIN-001 | Separate admin interface | Admin | AdminUser, Role | pending | RBAC, TLS | E2E | Requirements §3.14 | not started |
| FR-ADMIN-002 | Audit logging | Audit | AuditLog | pending | Immutability, access control | Integration | Requirements §3.14 | not started |
| FR-ADMIN-003 | RBAC for admin | Admin, Auth | Role, Permission | pending | RBAC | Integration | Requirements §3.14 | not started |
| FR-ADMIN-004 | Operational dashboards/metrics | Admin, Observability | (metrics) | pending | AuthZ (admin) | Integration | Requirements §3.14 | not started |

### 9.2 Non-functional requirements

| Req ID | Summary | Architecture module | Relevant data entities | Interface | Security controls | Planned test category | Doc reference | Status |
|---|---|---|---|---|---|---|---|---|
| NFR-PERF-001 | Define performance targets | All | (none) | pending | (none) | Benchmark | Requirements §5.1 | not started |
| NFR-SCAL-001 | Horizontal scaling of stateless | Backend infra | (none) | pending | (none) | Infra test | Requirements §5.2 | not started |
| NFR-SCAL-002 | Define scale targets | All | (none) | pending | (none) | (planning) | Requirements §5.2 | not started |
| NFR-AVAIL-001 | Define availability/RPO/RTO | Ops | (none) | pending | (none) | DR drill | Requirements §5.3 | not started |
| NFR-AVAIL-002 | Graceful degradation | All | (none) | pending | (none) | Integration | Requirements §5.3 | not started |
| NFR-SEC-001..006 | Security controls | All | (none) | pending | TLS, validation, RBAC, rate limiting, secrets, media authZ | Security test | Requirements §5.4 | not started |
| NFR-PRIV-001..002 | Privacy | All | User | pending | Encryption, minimization | Security review | Requirements §5.5 | not started |
| NFR-A11Y-001..002 | Accessibility | Client | (none) | pending | (none) | A11y test | Requirements §5.6 | not started |
| NFR-MAINT-001..002 | Maintainability | Backend | (none) | pending | (none) | Lint/typecheck | Requirements §5.7 | not started |
| NFR-OBS-001..002 | Observability | All | (none) | pending | No PII in logs | Integration | Requirements §5.8 | not started |
| NFR-BACKUP-001 | Backups | Ops/DB | (none) | pending | Access control | DR drill | Requirements §5.9 | not started |
| NFR-I18N-001..002 | Internationalization | Client/Backend | (none) | pending | (none) | Integration | Requirements §5.10 | not started |
| NFR-COST-001 | Operating budget | Ops | (none) | pending | (none) | (planning) | Requirements §5.11 | not started |
| NFR-COMPAT-001..003 | Compatibility | Client | (none) | pending | (none) | E2E | Requirements §5.12 | not started |

### 9.3 Notes on pending fields

- API/event interfaces are pending because no API design has been approved yet.
- Data entities are conceptual and will be finalized during data modeling.
- Security controls listed are architectural principles; implementation details pending.
- Implementation status is `not started` for all because no application code exists (verified by repository audit, 2026-10-29).

Source: `docs/requirements/TIKNP_REQUIREMENTS_TRACEABILITY_MATRIX.md` (§2, §3), dated 2026-10-29.

---

## 10. Current Status vs Planned

| Item | Planned (spec, draft 2026-10-29) | Current status | Confidence |
|---|---|---|---|
| All FRs (FR-AUTH .. FR-ADMIN) | Statuses approved/proposed/unresolved/deferred; none implemented | No code existed at authoring; current code exists but runtime verification incomplete (integration matrix 2026-11-15: all 14 features PARTIALLY IMPLEMENTED / NOT TESTED) | NOT TESTED |
| All NFRs | All `not started` at authoring | Undefined targets (performance, scale, availability, budget) remain unresolved | NOT TESTED |
| BR-001 (10% coin fee) | approved | Business rule recorded; exact calculation treatment unresolved (D-01) | NOT VERIFIED |
| BR-002 (20% gift commission) | approved | Business rule recorded; exact accounting treatment unresolved (D-02) | NOT VERIFIED |
| BR-003 (age 16, self-declared) | approved subject to legal verification | Legal verification pending (D-09) | NOT VERIFIED |
| BR-004 (min payout NPR 2,000) | approved proposed value | Subject to approval; creator payout rules unresolved (D-03) | NOT VERIFIED |
| eSewa / Khalti | proposed / awaiting provider approval | Not implemented; sandbox not run; idempotent verification NOT TESTED | NOT TESTED |
| Traceability matrix | All `not started` at authoring | Matrix reflects pre-implementation baseline | Draft |

---

## 11. Related Documents

- Requirements specification: `../requirements/TIKNP_REQUIREMENTS_SPECIFICATION.md`
- Requirements traceability matrix: `../requirements/TIKNP_REQUIREMENTS_TRACEABILITY_MATRIX.md`
- Architecture blueprint: `../architecture/TIKNP_ARCHITECTURE_BLUEPRINT.md`
- Architecture decision register: `../architecture/TIKNP_ARCHITECTURE_DECISION_REGISTER.md`
- Open decisions and assumptions: `../architecture/TIKNP_OPEN_DECISIONS_AND_ASSUMPTIONS.md`
- Project overview: `PROJECT_OVERVIEW.md`
- Features and modules: `FEATURES_AND_MODULES.md`
- Roadmap: `ROADMAP.md`
- Frontend–backend integration matrix: `../integration/TIKNP_FRONTEND_BACKEND_INTEGRATION_MATRIX.md`

---

*Document control: consolidated requirements. Dates and evidence filenames preserved verbatim. Unknowns marked UNKNOWN / NOT VERIFIED / NOT TESTED / PENDING. No status upgraded (planned ≠ implemented; implemented ≠ production-ready; sandbox ≠ production; code-reviewed ≠ runtime-verified).*
