# TikNP Feature Gap Analysis

## Document Control

| Field | Value |
|---|---|
| Document | TikNP Feature Gap Analysis |
| Path | `docs/audit/TIKNP_FEATURE_GAP_ANALYSIS.md` |
| Date | 2026-11-27 |
| Status | Audit findings and proposed remediation priorities; no implementation started |
| Detailed evidence | [Implementation Audit](TIKNP_IMPLEMENTATION_AUDIT.md) |
| Feature-level status | [TikTok vs TikNP Feature Matrix](TIKTOK_VS_TIKNP_FEATURE_MATRIX.md) |
| Sequencing | [Master Implementation Roadmap](TIKNP_MASTER_IMPLEMENTATION_ROADMAP.md) |

## 1. How to Read This Analysis

A gap is not simply “TikTok has a feature TikNP lacks.” Gaps are grouped by:

- **Correctness/security gap:** current source can violate authentication, authorization, privacy, financial, or data-integrity expectations.
- **Completion gap:** meaningful frontend/backend pieces exist but the end-to-end feature is incomplete or inconsistent.
- **Evidence gap:** implementation may exist, but runtime/integration proof is missing.
- **Parity gap:** a publicly verified TikTok capability is absent from TikNP.
- **Proposed extension:** a TikNP product requirement, such as 16-person rooms or proposed games, that is not represented as a standard TikTok feature.
- **External/legal gate:** implementation depends on provider, licensing, regulatory, eligibility, or commercial decisions.

Priority is based on dependency, safety, product value, and technical risk. A visually impressive feature does not outrank a broken authorization boundary.

## 2. Top 20 Critical Gaps

| Rank | Gap | Priority | Why it is critical | Primary evidence | Verification required |
|---:|---|---|---|---|---|
| 1 | Administrative authorization is absent across withdrawal APIs and the admin app | P0 | Any consumer can reach payout administration; staff routes are unguarded and accept consumer login | `backend/src/withdrawals/withdrawals.controller.ts:68-95`; `apps/admin/src/App.tsx:46-99`; `apps/admin/src/pages/Login.tsx:14-27` | Consumer JWT denied on every admin operation; backend role enforcement plus admin browser E2E |
| 2 | Suspended/banned users are not rejected by JWT validation | P0 | Account enforcement is inconsistent across transports | `backend/src/auth/strategies/jwt.strategy.ts:25-30` | Suspended user denied on REST and Socket.IO |
| 3 | Login lockout counts before password verification and fails open on Redis errors | P0 | Valid users can be locked out; Redis failure removes brute-force protection | `backend/src/auth/services/auth.service.ts:101-131` | Concurrent failed/successful login and Redis-outage tests |
| 4 | JWT fallbacks are insecure; reports/setup expose credentials; guest harness configs receive the host publish token | P0 | Predictable signing secrets, copied credentials, secret-bearing output, and publishing capability in viewer configs undermine configuration and release trust | `backend/src/config/index.ts:20-25`; `backend/src/auth/strategies/jwt.strategy.ts:17-22`; `backend/src/auth/services/auth.service.ts:138-143`; `docs/live-multiguest/PHASE_2C_7_BROWSER_ENVIRONMENT_AUDIT.md:141`; `docs/live-multiguest/PHASE_2C_7_THREE_BROWSER_HARNESS_REPORT.md:74`; `tools/stage2-2-harness/setup-test-accounts.ps1:34-40,57-60,81-86,156-165`; `tools/stage2-2-harness/run-3-browser.mjs:305-308` | Fail-closed secret startup, credential rotation, redaction without reproducing values, read-only viewer configs, secure-script no-secret-output/duplicate-abort tests, and source/documentation secret scanning |
| 5 | Password reset, email verification, and phone OTP have no delivery channel | P0 | Users cannot receive reset links/codes despite success responses | `backend/src/auth/services/auth.service.ts:225-240,261-300`; `backend/src/auth/auth.controller.ts:75-111` | Real provider delivery, retries, redaction, and account-recovery E2E |
| 6 | Refresh-token rotation is not concurrency-safe | P0 | A stolen token can race rotation and create parallel sessions | `backend/src/auth/services/auth.service.ts:167-200`; `backend/src/auth/entities/refresh-token.entity.ts:12-38` | Concurrent reuse results in exactly one valid rotated session and replay revocation |
| 7 | Private-account pending follows self-approve on repeat request | P0 | Direct privacy-policy bypass | `backend/src/follows/services/follows.service.ts:54-70` | Pending follow remains pending until target approval |
| 8 | Feed/search/comments/interactions lack consistent visibility enforcement | P0 | Private/follower/blocked content can leak | `backend/src/feed/feed.service.ts:69-78`; `backend/src/search/search.service.ts:25-58`; post/comment services | Central authorization matrix across all read/write paths |
| 9 | Direct WHEP/HLS authorization bypasses private/follower LIVE policy | P0 | Known stream path can bypass REST visibility | `backend/src/live/services/live-sessions.service.ts:522-571,750-756` | Direct media request denied without equivalent session authorization |
| 10 | Participant admission lacks target consent and account-status checks | P0 | Arbitrary or ineligible users can be made active participants | `backend/src/live/services/live-participant.service.ts:24-70,274-279`; `backend/src/live/controllers/live.controller.ts:222-234` | Invitation/acceptance required; deleted/suspended user denied |
| 11 | Payment success is recorded before wallet credit | P0 | Crash can leave paid order uncredited | `backend/src/wallet/payment.service.ts:67-109` | Induced crash/retry yields exactly one credit |
| 12 | eSewa callback route is missing and verification arguments are wrong | P0 | Server-side payment verification/return flow is unreliable | `backend/src/wallet/payment.service.ts:42-64,90-109` | Registered callback and provider sandbox verification |
| 13 | Purchase idempotency permits duplicate orders and concurrent races | P0 | Duplicate charges/ambiguous callbacks | Payment service and frontend recharge client | Concurrent/retry requests produce one order/effect |
| 14 | Messaging type contract bypasses intended validation | P0 | Valid lowercase input skips uppercase service branches | `backend/src/messaging/dto/messaging.dto.ts:27-32`; `backend/src/messaging/messaging.service.ts:214-239` | One canonical type contract and regression tests |
| 15 | Sends do not enforce blocks or `who_can_message` | P0 | Blocked users can continue and recipient privacy settings are ignored | `backend/src/messaging/messaging.service.ts:79-108,214-239,415-432,583-590` | Block after conversation creation and restricted-message setting deny sends |
| 16 | Message attachment keys and reactions lack ownership/membership checks | P0 | Cross-user object reference and unauthorized message mutation | Messaging service attachment/reaction handlers | Foreign attachment and non-member reaction denied |
| 17 | Media processing buffers whole objects in memory | P0 | Memory exhaustion and unreliable large-media handling | `backend/src/media-processing/media-processing.service.ts:149-199` | Bounded-memory streaming and large-object tests |
| 18 | Current frontend typecheck fails and the LIVE harness cannot produce trustworthy runtime evidence | P0 release gate | Despite 277 passing unit tests, current LIVE type errors remain; the harness uses a redacted bearer placeholder, gives viewers the host publish token, starts WHEP before LIVE/guest join, redacts snapshot IDs before comparison, lacks required track/byte assertions, and evaluates cleanup before assigning or persisting it, making the normal success path exit 2 | `apps/user/src/features/live/api/liveApi.ts:6,125,129`; `apps/user/src/features/live/pages/LiveRoomPage.tsx:16,136-147`; `apps/user/src/features/live/hooks/useLiveSocket.ts:41-44`; `tools/stage2-2-harness/run-3-browser.mjs:86-98,179-224,304-431,448-579`; current `npx tsc -b` | Clean typecheck/build; correct in-memory bearer use; read-only viewer configs; ordered join/media startup; pre-redaction snapshot comparison; per-role join/snapshot/track/byte assertions; post-cleanup evidence persisted on success/failure and mandatory for PASS |
| 19 | For You/Explore/search are demo, chronological, or contract-inconsistent | P1 | Core discovery is not a real personalized/authorized product | `apps/user/src/pages/Feed.tsx:53-80,109`; feed/explore/search services | Real API/browser E2E with private-content and pagination tests |
| 20 | Reporting has no working moderation, enforcement, or appeal lifecycle | P2 | Unsafe content and abusive accounts cannot be handled through a verified staff workflow | `backend/src/posts/services/posts.service.ts:782-804`; `apps/user/src/components/ReportDialog.tsx:4-27`; `apps/admin/src/pages/ContentModeration.tsx:24-50,118` | Report-to-decision-to-enforcement/appeal E2E with staff RBAC and audit evidence |

## 3. P0 — Critical Foundation Gaps

### 3.1 Authentication and account protection

| Gap | Current state | Required change | Complexity | Dependency |
|---|---|---|---|---|
| Account status enforcement | JWT checks existence only; login ignores status | Central active-account policy on every transport | MEDIUM | Phase 0 |
| Lockout semantics | Counter increments before credential validation | Count failed attempts only; bounded concurrency/recovery | LOW | Phase 0 |
| Secret validation | Insecure fallback secrets; Phase 2C.7 reports expose literal local/test credentials; preserved setup script prints passwords/access tokens | Fail closed outside local development; rotate/redact exposed values; retire unsafe harness output after secure replacement tests; secret manager and source/documentation scanning | MEDIUM | Phase 0 |
| Password recovery/verification | Tokens/codes are generated, but no email or SMS delivery is integrated | Token lifecycle, enumeration resistance, provider-backed delivery, auditable retries | HIGH | Phase 1 + provider |
| Refresh rotation | Separate read/revoke/write steps permit concurrent reuse | Atomic consumed-token transition and replay-safe session issuance | MEDIUM | Phase 0 |
| Age/verification semantics | DOB is optional and checked only on password registration; email verification sets public `is_verified` | Authoritative eligibility and distinct contact-verification/badge state | HIGH | Phase 1 + policy |
| Session/device management | Not verified as complete | Session inventory, revocation, suspicious-login workflow | HIGH | Phase 1 |
| 2FA | No implementation found | Optional TOTP/recovery design and rollout | HIGH | Phase 1 |
| Account deletion | Settings says not wired | Approved retention/deletion workflow | HIGH | Phase 1 + legal review |

### 3.2 Authorization and privacy

| Gap | Current state | Required change | Complexity | Dependency |
|---|---|---|---|---|
| Staff RBAC | User-ID allowlist; consumer login accepted | Roles/permissions and route guards | HIGH | Phase 0 |
| Withdrawal administration | JWT-only | Finance role + separation of duties | MEDIUM | Phase 0 |
| Private follow approval | Repeat request auto-accepts | Explicit target approval transition | LOW | Phase 0 |
| Privacy source of truth | `users.is_private` and settings can diverge | Effective privacy resolver and synchronization | HIGH | Phase 0–1 |
| Content visibility | Route-specific incomplete filtering | Common post/session/message policy | HIGH | Phase 0–4 |
| Direct media access | Weaker than REST policy | Equivalent authorization at media token/origin | HIGH | Phase 0/6 |
| Global rate limiting | Partial auth/LIVE coverage | Boundary throttles and abuse controls | MEDIUM | Phase 0 onward |
| Audit logging | Fragmented/incomplete for sensitive actions | Immutable staff/finance/security audit trail | HIGH | Phase 0/5 |

### 3.3 Financial integrity

| Gap | Current state | Required change | Complexity | Dependency |
|---|---|---|---|---|
| Payment/credit atomicity | Separate transactions | Atomic or recoverably coupled state machine | HIGH | Phase 0/9 |
| Provider callbacks | eSewa route missing; webhook guarantees unverified | Registered, verified, idempotent callbacks/webhooks | HIGH | Phase 9 + provider |
| Idempotency | Read-then-insert races; client rotates keys | Unique constraints and stable retry identity | HIGH | Phase 0/9 |
| Refunds/chargebacks | Not implemented | Ledger-based reversal and provider workflow | VERY HIGH | Phase 9 |
| Reconciliation | Empty baseline/placeholder UI | Provider-to-ledger reconciliation and exception handling | HIGH | Phase 9 |
| Withdrawals | Non-transactional; no earnings reservation | Atomic reserve/approve/reject/payout state | VERY HIGH | Phase 9 |
| Payout execution | Not implemented | Verified provider/bank workflow and controls | VERY HIGH | Phase 9 + legal/provider |
| Earnings policy | `pending_approval`, payable zero | Approved revenue-share and ingestion policy | HIGH | Business/legal gate |

### 3.4 Media and reliability

| Gap | Current state | Required change | Complexity | Dependency |
|---|---|---|---|---|
| Whole-object buffering | API memory holds complete media | Stream/worker processing with limits | HIGH | Phase 2 |
| Media URL delivery | No `/api/v1/media/...` route | Authorized route or consistent signed URLs | MEDIUM | Phase 2 |
| Thumbnail generation | Absent | Processing job and cover/thumbnail output | MEDIUM | Phase 2 |
| Storage CORS | Wildcard origin | Explicit trusted origins/methods | LOW | Phase 0/2 |
| Build health | User typecheck fails, including LIVE role-change import/type errors | Repair current source and enforce CI | MEDIUM | Phase 0 |
| Documentation/release evidence | Phase 2C.6/2C.7 reports contradict current typecheck/environment evidence; credentials appear in reports; safe account setup is syntax-only | Reconcile status claims, rotate/redact credentials, execute the secure setup/harness, add secret scanning and reproducible evidence gates | MEDIUM | Phase 0 |
| Harness account setup and room join | Unsafe setup remains executable; both pages emit/log room join and runner per-role gates were corrected, but no browser scenarios ran | Keep environment-only credentials/hidden input/no secret output/duplicate abort; execute repaired host/guest join/snapshot/track/media assertions | MEDIUM | Phase 0/6 |
| Harness authentication and lifecycle | Protected API calls send a literal redacted bearer placeholder; viewer configs receive the host publish token; viewer WHEP precedes LIVE/REST guest join; snapshot IDs are redacted before comparison; WHEP lacks required track/byte proof; MediaMTX/Redis are `NOT_TESTED`; initial leave/end failures now throw, but repeat-end success is not required; cleanup is evaluated before assignment and evidence is written before cleanup | Real in-memory token use with redacted logs, read-only viewer configs, host/guest verification before WHEP, comparison before redaction, required media/state assertions, restricted config retrieval, correct CDP page targeting, and post-cleanup evidence persisted and required for PASS | MEDIUM | Phase 0/6 |
| Processing tools | Local `ffmpeg`/`ffprobe` unavailable | Isolated, versioned runtime and health checks | MEDIUM | Phase 2/13 |

## 4. P1 — Core Social Platform Gaps

| Area | Gap | Current evidence | Required outcome | Complexity |
|---|---|---|---|---|
| Profiles | Avatar/cover upload/delivery incomplete; route identifier mismatch; observed HTTP 400 | Users/profile services; `/profile` browser error | Durable profile media and consistent IDs | HIGH |
| Follows | Private approval bypass; demo followers page | Follows service; `Followers.tsx` | Real requests/approval/removal | MEDIUM |
| Creation | Draft misreported as published; edit page local-only | Upload/EditPost source | Durable draft/edit/publish state | HIGH |
| Playback | Mixed presigned and non-serving media URLs | Post/user responses | One authorized playback contract | MEDIUM |
| For You | Demo content; chronological backend; no personalization | `Feed.tsx`; feed service | Real authorized feed and baseline ranking | HIGH |
| Following | Demo feed path; followed IDs only annotate | `Feed.tsx`; feed service | Real following pagination | MEDIUM |
| Interactions | Privacy checks missing; shares inflate; no saved list | Posts service | Idempotent authorized interactions | HIGH |
| Comments | Visibility missing; comment likes hardcoded; reply type mismatch | Comment service/page | Authorized consistent comments/replies/likes | HIGH |
| Search | Frontend demo; backend visibility gaps | Search page/service | Real filtered search and suggestions | HIGH |
| Explore | Authorization/ranking/cursor/contract issues; standard tests target legacy service while active-service verify was not run | Explore service/frontend; `backend/test/explore.verify.ts` | Execute active-service tests and align contracts | HIGH |
| Hashtags | Partial backend/frontend; authorization and trend quality unverified | Hashtag routes/services | Authorized pages, trends, related content | MEDIUM |
| Notifications | Backend substantive; message events and navigation incomplete | Notifications/messaging | Real event fan-out and correct deep links | MEDIUM |
| Sounds | Demo/unavailable data; no verified licensed catalog | Search/Explore/UI | Rights-backed sound catalog or explicit exclusion | VERY HIGH |

## 5. P2 — Creator, LIVE, Messaging, and Multiguest Gaps

### 5.1 LIVE baseline

| Gap | Impact | Required outcome | Complexity |
|---|---|---|---|
| Direct media authorization bypass | Private/follower stream exposure | Reuse session visibility at media authorization | HIGH |
| Unconsented/ineligible participant admission | Arbitrary internal user ID; no invitation acceptance or account-status check | Invitation/acceptance workflow and eligible public-identity validation | HIGH |
| Capacity off-by-one | 16 guests plus host possible | Host counts as one of 16 | MEDIUM |
| No active uniqueness/single-host constraint | Duplicate participants/hosts | Database and service invariants | MEDIUM |
| Media token hash/expiry not persisted | Weak revocation/audit | Persist hashed token metadata and expiry | MEDIUM |
| Process-local rate/recovery state | Multi-instance inconsistency | Shared Redis state and node draining | HIGH |
| Node assignment without routing/failover | Clients may target wrong/unavailable node | Node-specific endpoint resolution and failover | VERY HIGH |
| TURN partial/no ephemeral service | Restrictive-network failure | Managed/self-hosted TURN with ephemeral credentials | HIGH |
| WHEP ICE restart disabled | Poor recovery | Tested ICE restart/reconnect policy | MEDIUM |
| Stage 4 blockers | No production approval | Close with real publisher/viewer and failure evidence | VERY HIGH |

### 5.2 Multiguest architecture assessment

**Requested TikNP extension:** one host plus 15 guest video participants; layouts for 2, 4, 6, 9, and 16 participants; audience viewers separate from video participants.

| Requirement | Current state | Gap | Verification method |
|---|---|---|---|
| One host + 15 guests | Capacity counts rows, not implicit host; admission lacks target consent/status checks | Define host-inclusive capacity, unique host, and invitation invariants | Exactly 16 real endpoints; 17th guest and ineligible invitee denied |
| Guest video/audio | Avatar-only tiles; no media flow | Publish/subscribe guest media with authorization | Real guest audio/video E2E |
| Audience separation | No authoritative participant/media graph | Separate viewer presence from participant slots | Audience joins do not alter capacity or publish rights |
| 2/4/6/9/16 layouts | Selector, per-user/per-room localStorage persistence, and CSS grid mapping exist; no server-shared state, real-media tiles, responsive browser proof, or clean typecheck | Preserve local behavior; add authoritative/shared state if required and real-media responsive rendering | Browser/visual test each required count with actual tracks and reload/reconnect |
| SFU architecture | MediaMTX control plane exists; multiguest topology unproven | Measure MediaMTX fan-out/capability; add compatible SFU/composition only if justified | Load and packet/media quality measurements |
| Simulcast/SVC | Not implemented | Evaluate client/server support and layer selection | Layer switch under bandwidth loss |
| Adaptive subscriptions | Not implemented | Server/client quality policy based on network/layout | Bandwidth impairment tests |
| TURN | Partial configuration | Ephemeral credentials, deployment, monitoring | TURN-only browser/device tests |
| Snapshot/reconnect | No provenance/revision; same Socket.IO object reconnects | Explicit event ordering/revision design; do not claim impossible stale rejection | Delayed/out-of-order/reconnect tests |
| Permissions | Client controls now call backend and gate host/co-host/moderator/self actions; role-change handler has import/type errors and invitation consent is absent | Preserve API-connected controls; fix types; enforce invitation/consent and authoritative role matrix | Role/consent E2E including backend 403/409 and socket confirmation |
| Verification harness | One WHIP publisher plus two WHEP viewers is prepared but unexecuted; room-join logging, per-role gates, snapshot field preservation/validation, initial leave/end throws, and CDP false-result handling were corrected, but bearer authentication, token distribution, startup order, snapshot-ID comparison, required track/byte proof, repeat-end/MediaMTX/Redis assertions, and post-cleanup persisted PASS evidence remain defective; secure setup is syntax-only | Repair remaining harness security/correctness, then execute secure account setup and real host/guest room-join/snapshot/media evidence before expanding to 16 participants | Three contexts emit join, receive matching snapshots/events, demonstrate authorized publish/subscribe and increasing received media bytes, and persist post-cleanup evidence on success/failure with cleanup mandatory for PASS and no secret/raw-error leakage |
| Capacity/scale | 100k viewers untested | Agree participant and viewer targets separately | Load/soak evidence; no unmeasured claim |

**Architecture conclusion:** preserve MediaMTX for Phase 6 hardening. Phase 7 should first benchmark its multiguest and adaptive-media behavior. Augment or replace it only if a measured limitation remains after configuration/topology/client-policy options and a safe migration plan exist.

### 5.3 Messaging and Creator Studio

| Gap | Current state | Required outcome | Complexity |
|---|---|---|---|
| Canonical message types | DTO/service case mismatch | One enum/contract | LOW |
| Membership/block enforcement | Missing on existing threads/reactions | Per-operation authorization | HIGH |
| Attachment ownership | Trusted storage keys | Ownership/existence validation | MEDIUM |
| REST/Socket.IO parity | REST sends do not emit events | Consistent event delivery | MEDIUM |
| Requests/read receipts | Mocked/incomplete | Durable lifecycle and enforced privacy | HIGH |
| Frontend inbox | Demo users/mapping/polling defects | Real API/realtime UI | HIGH |
| Creator analytics | Demo disclosure | Real event-backed analytics | HIGH |
| Moderation/appeals | Post reports persist; user dialog and staff queues are demo-only; LIVE tables have no inspected workflow | Report-to-decision-to-enforcement/appeal workflow, staff roles, audit | HIGH |
| E2EE | Requirement/documentation only | Separate protocol/key-lifecycle project before claim | VERY HIGH |

## 6. P3 — Monetization and Ecosystem Gaps

| Feature cluster | Current state | Blocking dependencies | Complexity |
|---|---|---|---|
| Coin purchase | Real intent/verification code but callback/argument/idempotency defects | Provider sandbox, Phase 0 fixes | VERY HIGH |
| Gift sending | Catalog only; LIVE send unavailable | Phase 6 LIVE, ledger transaction | HIGH |
| Creator earnings | `pending_policy`, payable zero | Revenue-share/legal approval | HIGH |
| Withdrawals/payouts | Admin auth defect; no reservation/execution | Role model, provider, KYC/tax/legal | VERY HIGH |
| Refunds/reconciliation | Not implemented | Provider APIs and finance operations | VERY HIGH |
| Subscriptions | Not implemented | Billing provider, legal/product policy | VERY HIGH |
| Affiliate/TikTok Shop-like commerce | Not implemented | Nepal-market partner and consumer/logistics policy | VERY HIGH |
| Advertising/promote | Not implemented | Ad infrastructure, targeting/disclosure/legal review | VERY HIGH |
| Business/Creator Marketplace | Not implemented | Commercial partnerships and eligibility model | VERY HIGH |

No TikTok monetization program, follower threshold, country availability, or Nepal provider capability is assumed transferable.

## 7. P4 — Advanced Capability Gaps

| Capability | Gap | Dependency | Complexity |
|---|---|---|---|
| Personalized ranking | Chronological/demo feeds; no full signal pipeline | Phase 3 event collection and safety filters | VERY HIGH |
| Advanced editor | Local-only/broken edit page; no timeline/multi-track | Phase 2 durable media pipeline | VERY HIGH |
| Sounds/music | No verified licensed catalog or rights workflow | Licensing agreements and regional rules | VERY HIGH |
| Auto captions/transcription | Not verified as implemented | Media pipeline and accessibility requirements | HIGH |
| AI-assisted tools | Not implemented; not required for baseline parity | Privacy/safety/provider decisions | HIGH |
| Experiments/explanations | Not implemented | Analytics and ranking platform | HIGH |
| Rich integrations | Not implemented | Stable public/versioned APIs and partner program | HIGH |

## 8. Nepal-Specific Constraints and Unresolved Gates

The following are implementation constraints, not claims that a named provider or policy is available. Each requires authoritative confirmation before build or launch.

### 8.1 Payments and payouts

- Confirm merchant eligibility, supported flows, callback/webhook behavior, settlement, fees, and sandbox access directly with eSewa/Khalti or any selected provider.
- Confirm whether provider APIs support the required idempotency, refund, chargeback, reconciliation, and payout operations.
- Select a payout method/provider only after eligibility, settlement timing, failure handling, and support are verified.
- Define NPR currency precision, fee accounting, tax treatment, and ledger rounding with finance/legal review.
- Define KYC, account verification, sanctions/fraud controls, and payout eligibility before enabling creator withdrawals.
- Do not hardcode a creator revenue share or payout promise while policy remains undecided.

### 8.2 Regulatory and legal

- Obtain qualified Nepal legal review for payments, virtual currency/gifts, creator earnings, advertising, commerce, consumer protection, taxation, age protection, and content moderation.
- Determine whether any proposed LIVE game/reward mechanic resembles gambling or otherwise requires licensing; do not launch until reviewed.
- Define data-controller/processor responsibilities, lawful basis, retention, deletion, cross-border transfers, and user-rights handling.
- Define copyright/takedown, impersonation, harassment, and illegal-content procedures with operational ownership.
- Confirm whether biometric/face effects, AI generation, or profiling require additional consent or safeguards.

### 8.3 Music and media rights

- TikTok’s licensed sound catalog cannot be copied or assumed available to TikNP.
- Commercial music use, original sounds, user uploads, and regional availability require explicit rights metadata and policy.
- Sound attribution, mute/takedown, creator/account consequences, and library moderation need a documented workflow.

### 8.4 Localization and accessibility

- Nepali and English translations require human review, especially safety, privacy, payment, and legal text.
- Date/number/currency formats and RTL needs should be driven by actual supported locales.
- Accessibility is a launch requirement for critical flows, not a later cosmetic pass.

## 9. Dependency Clusters

| Cluster | Must precede | Reason |
|---|---|---|
| Trust baseline | Every feature phase | Existing P0 defects invalidate later work |
| Accounts/privacy | Feeds, messaging, LIVE, payouts | Identity and visibility are shared dependencies |
| Media delivery | Feeds, LIVE, Creator Studio | Every content surface depends on playable authorized media |
| Feeds/interactions/events | Analytics and recommendations | Signals must be real and authorized |
| Messaging safety | Social launch | Block/report/privacy cannot be deferred |
| LIVE hardening | Multiguest/games/gifts in LIVE | Media authorization and participant identity must be correct first |
| Ledger/provider integrity | Gifts/earnings/payouts/commerce/ads | Financial correctness is shared |
| Licensing/legal | Sounds, games/rewards, commerce, ads, payouts | External rights and market constraints |
| Operations/load evidence | Production claims and scale claims | Sandbox/local success is insufficient |

## 10. Verification Standards for Closing Gaps

A gap may be marked closed only when the evidence matches its risk:

- **P0 authorization:** automated negative tests plus integration/browser E2E against real auth/database.
- **Financial:** provider sandbox evidence, concurrency/idempotency tests, crash recovery, and reconciliation.
- **Media:** real upload/processing/playback with authorized private/public cases and bounded resource use.
- **LIVE/multiguest:** real WHIP/WHEP browsers/devices, TURN, network impairment, reconnect, multi-instance, and load tests.
- **Messaging:** real Socket.IO and REST parity, membership/block/attachment tests, and request lifecycle.
- **Analytics:** reconciliation against known source events, not screenshot-only review.
- **Legal/provider:** written authoritative confirmation or qualified review, not assumption.
- **Production readiness:** runbooks, monitoring, restore/failover tests, and measured targets.

## 11. Unresolved Questions

1. What Nepal legal entity and market scope will operate TikNP?
2. Which payment/payout providers are contractually available for the required flows?
3. What creator revenue-share, fee, tax, and payout policy is approved?
4. What age policy and youth-safety controls apply?
5. What music/sound rights can be obtained, for which territories and uses?
6. Is E2EE required for launch, and what recovery/moderation model is acceptable?
7. What resolution/bitrate and viewer capacity define success for 16-person rooms?
8. Can MediaMTX meet the measured multiguest/adaptive requirements, or is a compatible SFU/composition layer required?
9. Which commerce, subscription, affiliate, or advertising partners are legally and operationally viable in Nepal?
10. Is native Android/iOS launch scope, or is responsive web/PWA sufficient initially?
11. What RPO/RTO/availability targets govern production operations?
12. Which TikTok features are intentionally excluded as region-, age-, eligibility-, or business-model dependent?

These questions remain open rather than being guessed.

## 12. Conclusion

The largest near-term risk is not missing breadth; it is extending a platform with broken authorization, privacy, payment, media, and build foundations. Phase 0 should close those defects. Core account/media/social correctness follows, then messaging/Creator Studio/LIVE, then gated economy and ecosystem features. The 16-person LIVE requirement is feasible only as a measured architecture and runtime program, not as a UI-only layout change.
