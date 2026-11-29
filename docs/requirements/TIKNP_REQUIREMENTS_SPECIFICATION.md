# TikNP Requirements Specification

## Document Control

| Field | Value |
|---|---|
| Document | TikNP Requirements Specification |
| Path | `docs/requirements/TIKNP_REQUIREMENTS_SPECIFICATION.md` |
| Version | 0.1 (draft baseline for review) |
| Status | Draft — pending review and approval |
| Last updated | 2026-10-29 |
| Document owner role | Product / Requirements Lead (with Principal Architect review) |
| Related documents | `docs/architecture/TIKNP_ARCHITECTURE_BLUEPRINT.md`; `docs/architecture/TIKNP_ARCHITECTURE_DECISION_REGISTER.md`; `docs/architecture/TIKNP_OPEN_DECISIONS_AND_ASSUMPTIONS.md`; `docs/requirements/TIKNP_REQUIREMENTS_TRACEABILITY_MATRIX.md` |
| Source baseline | Approved Architecture Revision 0.3, dated 2026-10-29 |

### Revision History

| Version | Date | Author role | Change |
|---|---|---|---|
| 0.1 | 2026-10-29 | Principal Software Architect / Technical Documentation Lead | Initial canonical requirements baseline created from approved project context. No prior repository documentation was found to reconcile. |

## Table of Contents

1. Product Overview
2. Stakeholders and User Roles
3. Functional Requirements
4. Business Rules
5. Non-Functional Requirements
6. External Integrations
7. Constraints and Exclusions
8. Requirements Validation Checklist

---

## 1. Product Overview

### 1.1 Product Vision

TikNP is a Nepal-first social video platform that enables users to create, discover, and interact with short-form vertical video and image content, participate in LIVE broadcasts, send virtual gifts, message one another with end-to-end encryption, and enable creators to earn and receive payouts.

### 1.2 Problem Being Solved

Existing global short-video platforms do not adequately serve Nepal-specific needs around local payment methods (eSewa, Khalti), Nepali-language and local creator economy, local moderation expectations, and creator payout feasibility. TikNP aims to provide a locally relevant, creator-supporting social video experience.

### 1.3 Target Market and Users

- Primary market: Nepal.
- Primary users: mobile and web users aged 16 and above.
- Secondary users: creators, LIVE broadcasters, moderators, administrators, finance/payout operators.
- Long-term: expansion beyond Nepal is possible but is not part of the initial scope unless approved.

### 1.4 Product Objectives

- Provide a personalized vertical video feed.
- Enable low-friction content creation and publishing (video and image posts, including swipeable albums).
- Support social interaction: likes, comments, follows, sharing.
- Support LIVE broadcasting and viewing, including co-hosting.
- Provide a virtual economy (coins and gifts) with creator earnings.
- Provide secure one-to-one messaging with end-to-end encryption.
- Provide trust and safety: reporting, blocking, moderation, appeals, account deletion.
- Provide a separate administration interface.

### 1.5 Scope Boundaries

**In scope (initial):**
- User registration, login, authentication, profiles.
- Personalized vertical video feeds.
- Video and image posts, including swipeable albums.
- Likes, comments, follows, search, hashtags, sharing.
- LIVE broadcasting and viewing, including co-hosting.
- Virtual coins and gifts.
- Creator earnings and payouts.
- One-to-one end-to-end encrypted messaging.
- Reporting, blocking, moderation, appeals, account deletion.
- Separate administration interface.

**Out of scope (initial, unless approved):**
- Group messaging beyond one-to-one.
- Multi-country payment providers other than eSewa and Khalti.
- Native mobile-only features not supported by Flutter web target.
- Advanced ML recommendation models (initial approach is rule-based hybrid).
- Microservices split of the backend.

---

## 2. Stakeholders and User Roles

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

## 3. Functional Requirements

Priority values: **P1** = must-have for initial launch, **P2** = important but can follow, **P3** = nice-to-have / deferred.

Status values: **approved**, **proposed**, **unresolved**, **deferred**, **implemented**. No feature is marked implemented because no application code exists yet (verified by repository audit).

### 3.1 Registration and Authentication (FR-AUTH)

| ID | Requirement statement | User / stakeholder | Rationale | Priority | Acceptance criteria | Dependencies | Source / decision ref | Status |
|---|---|---|---|---|---|---|---|---|
| FR-AUTH-001 | The system shall allow a guest to register an account using supported credentials. | Guest | Entry point to the platform. | P1 | Registration flow completes and creates an authenticated session; invalid input is rejected with clear errors. | None | Approved architecture baseline | approved |
| FR-AUTH-002 | The system shall collect a self-declared date of birth during registration. | Guest / Registered user | Enforce minimum age of 16. | P1 | Registration cannot complete without a date of birth; computed age is stored. | FR-AUTH-001 | Approved business rule (age 16) | approved |
| FR-AUTH-003 | The system shall reject registration where the self-declared age is below 16. | Guest | Enforce minimum age policy. | P1 | Registration attempt by a user under 16 is rejected with a clear message. | FR-AUTH-002 | Approved business rule (age 16) | approved |
| FR-AUTH-004 | The system shall support login and logout. | Registered user | Session management. | P1 | Valid credentials authenticate; logout terminates the session. | FR-AUTH-001 | Approved architecture baseline | approved |
| FR-AUTH-005 | The system shall support password reset / account recovery. | Registered user | Reduce account lockout. | P2 | User can initiate recovery and regain access using a verified channel. | FR-AUTH-001; notification providers (D-14) | proposed | proposed |
| FR-AUTH-006 | The system shall support multi-device sessions with appropriate session management. | Registered user | Users access from multiple devices. | P2 | Sessions can be listed and revoked per device. | FR-AUTH-004 | proposed | proposed |
| FR-AUTH-007 | The system shall enforce rate limiting on authentication endpoints. | System | Prevent brute-force and abuse. | P1 | Repeated failed attempts are throttled. | Security architecture | approved (principle) | approved |

Note: Age verification is initially self-declared and may require legal verification. See D-09.

### 3.2 User Profiles and Account Settings (FR-PROF)

| ID | Requirement statement | User / stakeholder | Rationale | Priority | Acceptance criteria | Dependencies | Source / decision ref | Status |
|---|---|---|---|---|---|---|---|---|
| FR-PROF-001 | The system shall allow a registered user to view and edit their profile (display name, avatar, bio, etc.). | Registered user | Identity and presentation. | P1 | Profile changes persist and are visible according to privacy settings. | FR-AUTH-001 | approved | approved |
| FR-PROF-002 | The system shall allow a user to view other users' public profiles. | Registered user / Guest | Discovery and social graph. | P1 | Public profile data is viewable; private data is not exposed. | FR-PROF-001 | approved | approved |
| FR-PROF-003 | The system shall allow a user to configure privacy settings (e.g., who can message, comment). | Registered user | User control. | P2 | Settings are enforced by backend authorization. | FR-PROF-001 | proposed | proposed |
| FR-PROF-004 | The system shall allow a user to delete their account. | Registered user | Data rights. | P1 | Account deletion request is processed per retention policy; user is informed of consequences. | FR-PRIV-001 | approved (requirement) | approved |
| FR-PROF-005 | The system shall allow a user to block and unblock other users. | Registered user | Safety. | P1 | Blocked users cannot interact per policy; block state is reversible. | FR-MOD-002 | approved | approved |

### 3.3 Video and Image Publishing (FR-PUB)

| ID | Requirement statement | User / stakeholder | Rationale | Priority | Acceptance criteria | Dependencies | Source / decision ref | Status |
|---|---|---|---|---|---|---|---|---|
| FR-PUB-001 | The system shall allow a registered user to upload and publish a video post. | Registered user | Core content creation. | P1 | Video is uploaded, processed, and becomes viewable in feed/profile. | Media pipeline (D-04, D-05) | approved | approved |
| FR-PUB-002 | The system shall allow a registered user to upload and publish an image post. | Registered user | Core content creation. | P1 | Image is uploaded and viewable. | Media pipeline (D-04, D-05) | approved | approved |
| FR-PUB-003 | The system shall support swipeable image albums (multiple images in one post). | Registered user | Richer content. | P2 | Album with multiple images is viewable with swipe navigation. | FR-PUB-002 | approved | approved |
| FR-PUB-004 | The system shall allow adding captions, hashtags, and mentions to posts. | Registered user | Discovery and context. | P1 | Caption and hashtags are stored and searchable. | FR-SEARCH-001 | approved | approved |
| FR-PUB-005 | The system shall enforce upload limits (duration, size, resolution, format). | System | Protect resources and quality. | P1 | Uploads exceeding limits are rejected with clear feedback. | D-05 | unresolved | unresolved |
| FR-PUB-006 | The system shall allow a user to delete their own post. | Registered user | User control. | P1 | Deleted post is removed from feeds and profiles per retention policy. | FR-PUB-001 | approved | approved |
| FR-PUB-007 | The system shall generate and store a thumbnail/preview for video posts. | System | Feed performance and UX. | P1 | Thumbnail is available for feed rendering. | Media pipeline (D-04) | proposed | proposed |

### 3.4 Feed and Recommendations (FR-FEED)

| ID | Requirement statement | User / stakeholder | Rationale | Priority | Acceptance criteria | Dependencies | Source / decision ref | Status |
|---|---|---|---|---|---|---|---|---|
| FR-FEED-001 | The system shall provide a personalized vertical video feed. | Registered user | Core consumption experience. | P1 | Authenticated user receives an ordered list of posts with pagination. | Recommendation architecture | approved | approved |
| FR-FEED-002 | The system shall support feed pagination and refresh. | Registered user | Continuous consumption. | P1 | Next page loads without duplicates; refresh returns new content. | FR-FEED-001 | approved | approved |
| FR-FEED-003 | The system shall filter unsafe/ineligible content from feeds. | System | Safety. | P1 | Ineligible content does not appear in feeds. | FR-MOD-001 | approved (principle) | approved |
| FR-FEED-004 | The system shall support diversity and repetition controls in feeds. | System | Avoid monotony and over-exposure. | P2 | Repeated author/content is limited per session. | Recommendation architecture (D-08) | proposed | proposed |
| FR-FEED-005 | The system shall collect feedback events (watch duration, completion, skips, replays, likes, comments, shares, follows, profile visits). | System | Improve recommendations. | P1 | Events are recorded and attributable to a user/session. | FR-FEED-001 | approved (concept) | approved |
| FR-FEED-006 | The system shall expose new-creator exposure mechanisms. | Creator | Fairness for new creators. | P2 | New creators receive baseline impressions. | D-08 | proposed | proposed |

### 3.5 Search, Hashtags, and Discovery (FR-SEARCH)

| ID | Requirement statement | User / stakeholder | Rationale | Priority | Acceptance criteria | Dependencies | Source / decision ref | Status |
|---|---|---|---|---|---|---|---|---|
| FR-SEARCH-001 | The system shall allow searching for users, posts, and hashtags. | Registered user / Guest | Discovery. | P1 | Search returns relevant results with pagination. | None | approved | approved |
| FR-SEARCH-002 | The system shall support hashtag pages/aggregation. | Registered user | Topic discovery. | P2 | Hashtag view lists associated posts. | FR-SEARCH-001 | proposed | proposed |
| FR-SEARCH-003 | The system shall support trending/discovery surfaces. | Registered user | Engagement. | P3 | A discovery surface lists popular/recent content. | FR-FEED-001 | deferred | deferred |

### 3.6 Likes, Comments, Follows, and Sharing (FR-SOCIAL)

| ID | Requirement statement | User / stakeholder | Rationale | Priority | Acceptance criteria | Dependencies | Source / decision ref | Status |
|---|---|---|---|---|---|---|---|---|
| FR-SOCIAL-001 | The system shall allow a registered user to like and unlike a post. | Registered user | Engagement signal. | P1 | Like count updates; duplicate likes are idempotent. | FR-PUB-001 | approved | approved |
| FR-SOCIAL-002 | The system shall allow a registered user to comment on a post. | Registered user | Engagement. | P1 | Comment is stored and visible per policy. | FR-PUB-001 | approved | approved |
| FR-SOCIAL-003 | The system shall allow a user to reply to / thread comments (if approved). | Registered user | Conversation. | P2 | Replies are associated with parent comment. | FR-SOCIAL-002 | proposed | proposed |
| FR-SOCIAL-004 | The system shall allow a user to follow and unfollow another user. | Registered user | Social graph. | P1 | Follow state persists; follower counts update. | FR-PROF-001 | approved | approved |
| FR-SOCIAL-005 | The system shall support sharing a post (link/copy). | Registered user | Virality. | P2 | Share action produces a usable link/metadata. | FR-PUB-001 | proposed | proposed |
| FR-SOCIAL-006 | The system shall allow comment moderation actions by content owner/moderator. | Registered user / Moderator | Safety. | P2 | Owner/moderator can delete/hide comments per policy. | FR-SOCIAL-002; FR-MOD-001 | proposed | proposed |

### 3.7 LIVE Streaming and Co-hosting (FR-LIVE)

| ID | Requirement statement | User / stakeholder | Rationale | Priority | Acceptance criteria | Dependencies | Source / decision ref | Status |
|---|---|---|---|---|---|---|---|---|
| FR-LIVE-001 | The system shall allow an eligible registered user to start and end a LIVE broadcast. | LIVE broadcaster | Core LIVE feature. | P1 (if in initial launch) | LIVE session is created, streamable, and terminated cleanly. | Media/LIVE provider (D-04) | approved (concept) | approved |
| FR-LIVE-002 | The system shall allow users to view a LIVE broadcast. | LIVE viewer | Core LIVE feature. | P1 (if in initial launch) | Viewer can join and watch with acceptable latency. | FR-LIVE-001 | approved (concept) | approved |
| FR-LIVE-003 | The system shall support co-hosting in a LIVE session. | LIVE broadcaster | Engagement. | P2 | Host can invite/accept a co-host; co-host appears in stream. | FR-LIVE-001; D-04 | approved (concept) | approved |
| FR-LIVE-004 | The system shall support LIVE chat/comments. | LIVE viewer | Interaction. | P2 | Viewers can send messages visible in LIVE chat. | FR-LIVE-002 | proposed | proposed |
| FR-LIVE-005 | The system shall allow gifting during a LIVE broadcast. | LIVE viewer / LIVE broadcaster | Monetization. | P1 (if gifts in launch) | Gift sent during LIVE is recorded and reflected in balances/earnings. | FR-COIN-001; FR-LIVE-001 | approved (concept) | approved |
| FR-LIVE-006 | The system shall define eligibility to broadcast LIVE (age, account standing). | System | Safety/compliance. | P1 | Ineligible users cannot start LIVE. | FR-AUTH-003; D-09 | unresolved | unresolved |

### 3.8 Coins, Gifts, and Payments (FR-COIN)

| ID | Requirement statement | User / stakeholder | Rationale | Priority | Acceptance criteria | Dependencies | Source / decision ref | Status |
|---|---|---|---|---|---|---|---|---|
| FR-COIN-001 | The system shall support a virtual coin balance per user. | Registered user | Virtual economy foundation. | P1 | Balance is stored server-side and displayed to user. | Ledger architecture | approved | approved |
| FR-COIN-002 | The system shall allow users to purchase coins via approved payment providers (eSewa, Khalti). | Registered user | Monetization. | P1 | Purchase flow completes and credits coins after server-side verification. | D-01, D-02, D-04 (providers) | approved (concept) | approved |
| FR-COIN-003 | TikNP shall receive a 10% fee on coin purchases. | Platform | Business model. | P1 | Fee is recorded separately from gross purchase. | D-01 | approved (business rule) | approved |
| FR-COIN-004 | The system shall support a catalog of virtual gifts with prices in coins. | Registered user | Gifting. | P1 | Gift catalog is viewable and purchasable with coins. | FR-COIN-001 | proposed | proposed |
| FR-COIN-005 | The system shall allow a user to send a gift to a creator/broadcaster, deducting coins from sender and recording creator earnings. | Registered user / Creator | Monetization. | P1 | Gift transaction is atomic; balances and earnings update consistently. | FR-COIN-004; FR-PAYOUT-001 | approved (concept) | approved |
| FR-COIN-006 | A separate 20% commission shall apply to eligible gross gift value. | Platform | Business model. | P1 | Commission is recorded separately from the 10% coin-purchase fee. | D-02 | approved (business rule) | approved |
| FR-COIN-007 | The system shall provide transaction history for coin purchases and spending. | Registered user | Transparency. | P2 | User can view their transactions. | FR-COIN-001 | proposed | proposed |
| FR-COIN-008 | The system shall handle refunds, chargebacks, and failed transactions per provider rules. | System / Finance operator | Financial correctness. | P1 | Failed/charged-back transactions are reconciled; balances adjusted per policy. | D-02 | unresolved | unresolved |

### 3.9 Creator Earnings and Payouts (FR-PAYOUT)

| ID | Requirement statement | User / stakeholder | Rationale | Priority | Acceptance criteria | Dependencies | Source / decision ref | Status |
|---|---|---|---|---|---|---|---|---|
| FR-PAYOUT-001 | The system shall maintain creator earnings derived from eligible gift value. | Creator | Creator economy. | P1 | Earnings ledger reflects gifts minus commission. | FR-COIN-006 | approved (concept) | approved |
| FR-PAYOUT-002 | The proposed minimum creator payout shall be NPR 2,000. | Creator / Finance operator | Payout policy. | P1 | Payout request below minimum is rejected; policy is configurable pending approval. | D-03 | approved (proposed) | approved |
| FR-PAYOUT-003 | The system shall allow eligible creators to request payouts. | Creator | Monetization. | P2 | Eligible creator can submit payout request; ineligible requests rejected with reason. | FR-PAYOUT-001; D-03 | proposed | proposed |
| FR-PAYOUT-004 | Payout operations shall require authorization and audit trails. | Finance operator / Administrator | Financial control. | P1 | Payout actions are authorized and logged. | FR-ADMIN-001 | approved (principle) | approved |
| FR-PAYOUT-005 | The system shall reconcile creator earnings against provider transactions. | Finance operator | Financial correctness. | P1 | Reconciliation report is available. | D-03 | proposed | proposed |

### 3.10 Messaging and End-to-End Encryption (FR-MSG)

| ID | Requirement statement | User / stakeholder | Rationale | Priority | Acceptance criteria | Dependencies | Source / decision ref | Status |
|---|---|---|---|---|---|---|---|---|
| FR-MSG-001 | The system shall support one-to-one messaging between registered users. | Registered user | Private communication. | P1 | Users can send and receive messages in a conversation. | FR-PROF-001 | approved | approved |
| FR-MSG-002 | Messages shall be end-to-end encrypted such that the server cannot read content. | Registered user | Privacy. | P1 | Server stores only ciphertext; decryption occurs on client. | D-07 | approved (requirement) | approved |
| FR-MSG-003 | The system shall define key lifecycle, recovery, and multi-device behavior for E2EE. | System | Usability and recovery. | P1 | Documented design approved before implementation. | D-07 | unresolved | unresolved |
| FR-MSG-004 | The system shall support message delivery status and read receipts (if approved). | Registered user | UX. | P3 | Status is displayed. | FR-MSG-001 | proposed | proposed |
| FR-MSG-005 | The system shall define implications of E2EE for moderation and account recovery. | System / Moderator | Safety and recovery. | P1 | Documented policy approved. | D-07; D-09 | unresolved | unresolved |

### 3.11 Notifications (FR-NOTIF)

| ID | Requirement statement | User / stakeholder | Rationale | Priority | Acceptance criteria | Dependencies | Source / decision ref | Status |
|---|---|---|---|---|---|---|---|---|
| FR-NOTIF-001 | The system shall send in-app notifications for relevant events (likes, comments, follows, gifts, messages). | Registered user | Engagement. | P1 | Notification is created and visible to recipient. | FR-SOCIAL-001; D-14 | approved (concept) | approved |
| FR-NOTIF-002 | The system shall support push notifications (if provider approved). | Registered user | Re-engagement. | P2 | Push notification is delivered to opted-in devices. | D-14 | proposed | proposed |
| FR-NOTIF-003 | The system shall support email notifications (if provider approved). | Registered user | Account and transactional comms. | P2 | Email is sent for configured events. | D-14 | proposed | proposed |
| FR-NOTIF-004 | The system shall allow users to manage notification preferences. | Registered user | User control. | P2 | Preferences are enforced. | FR-NOTIF-001 | proposed | proposed |

### 3.12 Reporting, Blocking, and Moderation (FR-MOD)

| ID | Requirement statement | User / stakeholder | Rationale | Priority | Acceptance criteria | Dependencies | Source / decision ref | Status |
|---|---|---|---|---|---|---|---|---|
| FR-MOD-001 | The system shall allow a user to report content or users. | Registered user | Safety. | P1 | Report is submitted and queued for review. | FR-ADMIN-001 | approved | approved |
| FR-MOD-002 | The system shall enforce blocking semantics across interactions. | Registered user | Safety. | P1 | Blocked users cannot interact per policy. | FR-PROF-005 | approved | approved |
| FR-MOD-003 | The system shall provide a moderation queue and actions (remove, restrict, suspend, ban). | Moderator / Administrator | Enforcement. | P1 | Moderator can act on reports; actions are logged. | FR-ADMIN-001 | approved (concept) | approved |
| FR-MOD-004 | The system shall support appeals of moderation decisions. | Registered user | Fairness. | P2 | User can submit appeal; moderator reviews and resolves. | FR-MOD-003; D-15 | proposed | proposed |
| FR-MOD-005 | The system shall maintain moderation audit trails. | Moderator / Administrator | Accountability. | P1 | All moderation actions are auditable. | FR-ADMIN-002 | approved (principle) | approved |
| FR-MOD-006 | The system shall define moderation staffing, escalation, and response expectations. | System / Operations | Operational readiness. | P1 | Documented SLA/expectations approved. | D-15 | unresolved | unresolved |

### 3.13 Privacy, Account Deletion, and Data Rights (FR-PRIV)

| ID | Requirement statement | User / stakeholder | Rationale | Priority | Acceptance criteria | Dependencies | Source / decision ref | Status |
|---|---|---|---|---|---|---|---|---|
| FR-PRIV-001 | The system shall define data retention and deletion policies for accounts and content. | System | Compliance and clarity. | P1 | Policy documented and enforced on deletion. | D-09 | unresolved | unresolved |
| FR-PRIV-002 | The system shall allow a user to export their data (if required). | Registered user | Data rights. | P3 | Export is available where required. | D-09 | proposed | proposed |
| FR-PRIV-003 | The system shall minimize personal data collection and protect PII. | System | Privacy. | P1 | PII is protected in transit and at rest per security architecture. | Security architecture | approved (principle) | approved |

### 3.14 Administration and Auditing (FR-ADMIN)

| ID | Requirement statement | User / stakeholder | Rationale | Priority | Acceptance criteria | Dependencies | Source / decision ref | Status |
|---|---|---|---|---|---|---|---|---|
| FR-ADMIN-001 | The system shall provide a separate administration interface. | Administrator | Operations. | P1 | Admin can authenticate and access admin functions. | D-10 | approved (concept) | approved |
| FR-ADMIN-002 | The system shall provide audit logging for sensitive operations (auth, roles, payouts, moderation). | Administrator / Finance operator | Accountability. | P1 | Audit log entries are created and queryable. | None | approved (principle) | approved |
| FR-ADMIN-003 | The system shall support role-based access control for admin functions. | Administrator | Security. | P1 | Unauthorized access is denied. | FR-AUTH-001 | approved (principle) | approved |
| FR-ADMIN-004 | The system shall provide operational dashboards/metrics (if approved). | Administrator | Observability. | P3 | Metrics are visible. | NFR-OBS-001 | proposed | proposed |

---

## 4. Business Rules

### 4.1 Approved Business Rules

| ID | Rule | Status |
|---|---|---|
| BR-001 | TikNP receives a 10% coin-purchase fee. | approved |
| BR-002 | A separate 20% commission applies to eligible gross gift value. | approved |
| BR-003 | Minimum user age is 16, initially based on self-declared date of birth. | approved (subject to legal verification) |
| BR-004 | Proposed minimum creator payout is NPR 2,000. | approved (proposed value; subject to approval) |

### 4.2 Proposed Business Rules (Not Yet Approved)

- Coin bundle denominations and pricing.
- Gift catalog prices in coins.
- Whether the 10% coin-purchase fee is deducted from the purchase amount, added on top, or allocated internally (D-01).
- Tax handling and invoicing.
- Refund/chargeback windows and conditions.
- Creator eligibility criteria for payouts (e.g., minimum earnings, verification, account age).
- Payout frequency and methods.

### 4.3 Rules Requiring Financial Clarification

- Exact calculation and accounting treatment of the 10% fee and 20% commission (D-01, D-02).
- Reconciliation cadence and discrepancy handling.
- Handling of partial refunds and chargebacks against creator earnings.
- Whether commissions are reversible.

### 4.4 Rules Requiring Legal or Provider Verification

- Age policy enforceability and verification (self-declared vs. verified) (D-09).
- Nepal legal, business, privacy, merchant, and creator-payout obligations (D-09).
- Payment provider terms for eSewa and Khalti (D-04).
- Data retention and deletion obligations (D-09).

The 10% coin-purchase fee and 20% eligible-gift commission are distinct and are not applied to the same transaction. They must be recorded separately in the ledger.

---

## 5. Non-Functional Requirements

### 5.1 Performance

| ID | Requirement | Status |
|---|---|---|
| NFR-PERF-001 | The system shall define measurable performance targets (feed load, video start, API latency) before implementation. | unresolved (requirement to establish targets) |
| NFR-PERF-002 | The system shall avoid blocking the main thread on clients and use pagination for large lists. | approved (principle) |

### 5.2 Scalability

| ID | Requirement | Status |
|---|---|---|
| NFR-SCAL-001 | The system shall support horizontal scaling of stateless backend components. | approved (principle) |
| NFR-SCAL-002 | The system shall define expected registered users, DAU, concurrent viewers, and simultaneous broadcasters. | unresolved (D-06) |

### 5.3 Availability and Reliability

| ID | Requirement | Status |
|---|---|---|
| NFR-AVAIL-001 | The system shall define availability targets and backup recovery objectives (RPO/RTO). | unresolved (D-13) |
| NFR-AVAIL-002 | The system shall implement graceful degradation for non-critical features. | proposed |

### 5.4 Security

| ID | Requirement | Status |
|---|---|---|
| NFR-SEC-001 | All client-server communication shall use TLS. | approved |
| NFR-SEC-002 | Authentication tokens/credentials shall be stored and transmitted securely. | approved |
| NFR-SEC-003 | Inputs shall be validated server-side. | approved |
| NFR-SEC-004 | Rate limiting shall be applied to sensitive endpoints. | approved |
| NFR-SEC-005 | Secrets shall be managed via environment/secret stores, not committed. | approved |
| NFR-SEC-006 | Media access shall be authorized and use signed URLs where appropriate. | proposed |

### 5.5 Privacy

| ID | Requirement | Status |
|---|---|---|
| NFR-PRIV-001 | PII shall be protected at rest and in transit. | approved |
| NFR-PRIV-002 | Data minimization shall be applied. | approved |

### 5.6 Accessibility

| ID | Requirement | Status |
|---|---|---|
| NFR-A11Y-001 | Web client shall follow WCAG 2.1 AA where feasible. | proposed |
| NFR-A11Y-002 | Client shall support keyboard navigation and screen readers for core flows. | proposed |

### 5.7 Maintainability

| ID | Requirement | Status |
|---|---|---|
| NFR-MAINT-001 | Backend shall use modular NestJS architecture with clear module boundaries. | approved |
| NFR-MAINT-002 | Code shall follow project linting and formatting standards. | proposed |

### 5.8 Observability

| ID | Requirement | Status |
|---|---|---|
| NFR-OBS-001 | The system shall provide logging, metrics, and tracing for backend services. | approved (principle) |
| NFR-OBS-002 | The system shall define alerting and SLOs. | proposed |

### 5.9 Backup and Recovery

| ID | Requirement | Status |
|---|---|---|
| NFR-BACKUP-001 | Database and critical data shall be backed up with defined RPO/RTO. | unresolved (D-13) |

### 5.10 Internationalization

| ID | Requirement | Status |
|---|---|---|
| NFR-I18N-001 | The system shall support Nepali and English initially. | proposed |
| NFR-I18N-002 | The system shall use localized strings and formats. | proposed |

### 5.11 Cost Constraints

| ID | Requirement | Status |
|---|---|---|
| NFR-COST-001 | The system shall define a monthly operating budget. | unresolved (D-11) |

### 5.12 Browser and Device Compatibility

| ID | Requirement | Status |
|---|---|---|
| NFR-COMPAT-001 | Web client shall support modern browsers (Chrome, Firefox, Safari, Edge) at recent versions. | proposed |
| NFR-COMPAT-002 | Mobile clients shall target Android and iOS via Flutter. | approved (concept) |
| NFR-COMPAT-003 | Desktop clients shall be supported via Flutter where feasible. | proposed |

---

## 6. External Integrations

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

---

## 7. Constraints and Exclusions

- Initial launch target: website-first via Flutter web, per approved direction, subject to D-12 confirmation.
- Mobile and desktop releases follow initial web launch unless changed by approved decision.
- Backend remains a modular NestJS monolith; no premature microservices.
- No mandatory Kafka, Kubernetes, service mesh, or specific cloud vendor.
- Age verification initially self-declared; may need legal/operational verification.
- No regulatory approval is claimed.

---

## 8. Requirements Validation Checklist

- [ ] Every requirement has a stable ID.
- [ ] Every requirement has testable acceptance criteria or an explicit note that criteria are pending.
- [ ] No invented metrics or benchmarks.
- [ ] Approved vs. proposed vs. unresolved vs. deferred are distinguished.
- [ ] 10% coin-purchase fee and 20% gift commission are treated separately.
- [ ] Financial ambiguities are visible (D-01, D-02, D-03).
- [ ] No claim of implementation or provider/legal approval.
- [ ] Cross-references to architecture and open decisions documents are correct.
- [ ] Conflicting source statements recorded (none found — no prior repo docs existed).

---

## Source Files Used

No prior project documentation was found in the repository. This baseline was constructed from the approved project context and architecture direction provided for TikNP (Revision 0.3, 2026-10-29). Repository audit confirmed the project directory was empty of documentation at creation time.
