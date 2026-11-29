# TikNP Requirements Traceability Matrix

## Document Control

| Field | Value |
|---|---|
| Document | TikNP Requirements Traceability Matrix |
| Path | `docs/requirements/TIKNP_REQUIREMENTS_TRACEABILITY_MATRIX.md` |
| Version | 0.1 (draft baseline for review) |
| Status | Draft — pending review and approval |
| Last updated | 2026-10-29 |
| Document owner role | Technical Documentation Lead / Principal Architect |
| Related documents | `docs/requirements/TIKNP_REQUIREMENTS_SPECIFICATION.md`; `docs/architecture/TIKNP_ARCHITECTURE_BLUEPRINT.md`; `docs/architecture/TIKNP_ARCHITECTURE_DECISION_REGISTER.md`; `docs/architecture/TIKNP_OPEN_DECISIONS_AND_ASSUMPTIONS.md` |

## Table of Contents

1. Purpose
2. Traceability Matrix
3. Notes on Pending Fields
4. Revision History

---

## 1. Purpose

Connect product requirements to architecture modules, data entities, interfaces, security controls, and test categories. API endpoints, table names, and test results are not invented; pending where not yet designed. Implementation status reflects that no code exists yet.

---

## 2. Traceability Matrix

Legend:
- Implementation status: `not started` (no code exists).
- Interface: `pending` until API/event design is approved.
- Data entities: conceptual names in PascalCase; not final schema.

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

### Non-Functional Requirements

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

---

## 3. Notes on Pending Fields

- API/event interfaces are pending because no API design has been approved yet.
- Data entities are conceptual and will be finalized during data modeling.
- Security controls listed are architectural principles; implementation details pending.
- Implementation status is `not started` for all because no application code exists (verified by repository audit).

---

## 4. Revision History

See Document Control.
