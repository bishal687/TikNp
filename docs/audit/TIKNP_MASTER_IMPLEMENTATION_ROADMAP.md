# TikNP Master Implementation Roadmap

## Document Control

| Field | Value |
|---|---|
| Document | TikNP Master Implementation Roadmap |
| Path | `docs/audit/TIKNP_MASTER_IMPLEMENTATION_ROADMAP.md` |
| Date | 2026-11-27 |
| Status | Proposed plan only; no implementation authorized or started |
| Inputs | [Implementation Audit](TIKNP_IMPLEMENTATION_AUDIT.md), [Feature Matrix](TIKTOK_VS_TIKNP_FEATURE_MATRIX.md), [Gap Analysis](TIKNP_FEATURE_GAP_ANALYSIS.md), [TikTok Public Feature Catalog](TIKTOK_PUBLIC_FEATURE_CATALOG.md) |
| Architecture rule | Preserve working NestJS/React/PostgreSQL/Redis/MediaMTX foundations unless measured evidence and a safe migration plan justify change |

## 1. Planning Rules

1. **P0 before expansion.** Authentication, authorization, privacy, payment integrity, media authorization, and the current frontend build failure must be resolved before public feature expansion.
2. **One policy boundary.** Account status, private-account access, post visibility, blocks, and LIVE visibility must be expressed as reusable server-side authorization policy, not repeated ad hoc checks.
3. **Real evidence before status upgrades.** A phase is not done because UI or documentation exists. It requires source, tests, and the runtime/integration evidence stated in its Definition of Done.
4. **Preserve existing strengths.** Reuse the transactional wallet primitive, relational schema, upload orchestration, Socket.IO/Redis foundation, MediaMTX control plane, and existing admin/user shells.
5. **No premature platform replacement.** MediaMTX remains the default media engine. A replacement requires measured limits, a compatibility plan, migration testing, and rollback.
6. **Legal and provider gates are real blockers.** Do not claim music licensing, payment support, payout availability, commerce, advertising, age protection, or regional monetization until verified.
7. **Proposed TikTok parity is not automatic scope.** Region-, age-, eligibility-, account-type-, or release-dependent TikTok features remain gated. Proposed TikNP games and 16-person rooms are explicitly labeled product extensions.
8. **Audit-only boundary.** This document proposes future work. It does not authorize code, API, schema, migration, infrastructure, environment, or documentation changes.

## 2. Dependency Model

```mermaid
flowchart TD
    P0[Phase 0 Trust and release baseline]
    P1[Phase 1 Accounts profiles and privacy]
    P2[Phase 2 Creation and media delivery]
    P3[Phase 3 Feeds discovery and interactions]
    P4[Phase 4 Messaging and safety]
    P5[Phase 5 Creator Studio analytics moderation]
    P6[Phase 6 LIVE control-plane hardening]
    P7[Phase 7 Sixteen-person multiguest]
    P8[Phase 8 LIVE games and battles]
    P9[Phase 9 Wallet gifts payments and payouts]
    P10[Phase 10 Commerce monetization and ads]
    P11[Phase 11 Advanced editor sounds and recommendations]
    P12[Phase 12 Platform localization and accessibility]
    P13[Phase 13 Production operations and scale]

    P0 --> P1
    P0 --> P2
    P1 --> P2
    P1 --> P3
    P2 --> P3
    P1 --> P4
    P3 --> P4
    P3 --> P5
    P4 --> P5
    P0 --> P6
    P2 --> P6
    P3 --> P6
    P6 --> P7
    P7 --> P8
    P6 --> P9
    P9 --> P8
    P5 --> P10
    P9 --> P10
    P2 --> P11
    P3 --> P11
    P5 --> P11
    P0 --> P12
    P1 --> P12
    P2 --> P12
    P3 --> P12
    P5 --> P13
    P6 --> P13
    P7 --> P13
    P9 --> P13
    P10 --> P13
    P11 --> P13
    P12 --> P13
```

Operations, security testing, accessibility, and observability begin in Phase 0 and continue through every later phase. Phase 13 is the final production-readiness gate, not the first time those concerns are considered.

## 3. Phase Summary

| Phase | Objective | Primary priorities | Complexity | Hard blockers |
|---|---|---|---|---|
| 0 | Restore a trustworthy build and close critical authorization/financial defects | P0 | HIGH | None; start immediately after approval |
| 1 | Complete accounts, profiles, social graph, privacy, and account protection | P0/P1 | VERY HIGH | Phase 0 |
| 2 | Make creation, processing, storage, editing, and playback reliable | P0/P1 | HIGH | Phase 0; profile/media policy from Phase 1 |
| 3 | Deliver authorized, real feeds, discovery, interactions, and notifications | P1/P4 | HIGH | Phases 1–2 |
| 4 | Complete secure one-to-one messaging and abuse controls | P0/P2 | VERY HIGH | Phase 1; stable content identity from Phase 3 |
| 5 | Replace demo analytics with Creator Studio, moderation, and audit operations | P2 | HIGH | Phases 3–4 |
| 6 | Harden LIVE control plane, media authorization, recovery, and operations | P0/P2 | VERY HIGH | Phase 0; media delivery from Phase 2 |
| 7 | Implement and verify one host plus 15 guests with adaptive media | P2 | VERY HIGH | Phase 6; capacity/TURN decisions |
| 8 | Add optional LIVE battles/games with authoritative state | P2/P3 | VERY HIGH | Phase 7; Phase 9 for rewards/economy |
| 9 | Complete wallet, gifts, payments, earnings, reconciliation, and payouts | P0/P2/P3 | VERY HIGH | Phases 0–1 and 6; verified Nepal providers/legal review |
| 10 | Add gated commerce, subscriptions, affiliate, advertising, and business tools | P3 | VERY HIGH | Phases 5 and 9; commercial/legal partners |
| 11 | Add advanced editing, licensed sounds, richer recommendations, optional AI | P4 | VERY HIGH | Phases 2–3 and 5; licensing/privacy review |
| 12 | Complete localization, accessibility, PWA, and native platform plans | P1/P4 | HIGH | Stable Phase 1–3 journeys; platform decisions |
| 13 | Prove production operations, scale, resilience, and recovery | P0/P2/P3 | VERY HIGH | All launch-scope phases |

## 4. Detailed Phases

### Phase 0 — Trust and Release Baseline

**Objective:** Restore a reproducible green build and eliminate the P0 defects that make every later feature unsafe to extend.

**Features included:** frontend compilation; configuration validation; account-status enforcement; concurrency-safe refresh-token rotation; backend staff RBAC; withdrawal-admin authorization; centralized visibility policy; private-follow approval; direct-media authorization policy; payment state/credit atomicity; eSewa callback/verification correction; idempotency; baseline rate limiting; exposed-credential rotation/redaction; secure account-setup/harness credential handling; source/documentation secret scanning; CI/test gates.

**Existing modules to reuse:** `backend/src/auth`, `backend/src/withdrawals`, `backend/src/follows`, `backend/src/posts`, `backend/src/live`, `backend/src/wallet`, shared validation/error infrastructure, current React admin/user apps, and the safer `tools/stage2-2-harness/setup-test-accounts-secure.ps1` foundation.

**New frontend work:** repair current type errors, including the missing `LiveParticipantRole` import, missing `applyRolePatch` import, and role payload typing; remove demo assertions from release-facing status; add authorized admin route handling; surface real error states; do not redesign pages.

**New backend work:** fail-closed JWT configuration with one consistent signing/verification secret path; active-account checks on login/JWT/realtime; failed-attempt-only lockout with an explicit Redis-outage policy; atomic refresh-token consumption and replay-safe rotation; role/permission guards; withdrawal-admin guards; centralized post/session/message visibility policy; pending-follow state transition rules; payment transaction boundary; registered eSewa callback; correct provider arguments; idempotency uniqueness handling; bounded provider timeouts; baseline global throttling.

**New harness/tooling work:** execute and test the safer account-setup script; remove password/token/shell-assignment output; eliminate the duplicate-registration login fallback; keep test endpoints local or explicitly allowlisted; replace hardcoded older harness credentials with environment-only input; use real bearer tokens only in memory while keeping evidence redacted; issue read-only viewer configs rather than the host publish token; compare snapshot IDs before display/log redaction; sanitize raw errors/response text; enforce one-time role-config retrieval; select the actual CDP page target and validate explicit `__harnessStop` completion/failure semantics; move PASS calculation and evidence persistence after cleanup for both success and failure; retire unsafe executable paths only after replacement tests pass.

**Database changes:** additive constraints/indexes only where required for idempotency and role/audit integrity. No destructive schema rewrite. Existing migrations remain intact.

**API changes:** version-compatible fixes to authorization and payment callbacks; standardized error responses; no breaking client contract without a migration plan.

**Realtime changes:** reload account status on gateway connections; make rate-limit and revocation state shared where multiple instances are possible.

**External dependencies:** none required for the trust baseline. Provider sandbox work remains a later gate.

**Security requirements:** deny by default; least privilege; no fallback production secrets; administrative endpoints require explicit roles; centralized private/block/visibility enforcement; audit sensitive actions; no secrets in logs, client bundles, reports, harness output, or generated evidence; rotate any still-valid credential exposed in Phase 2C.7 documentation or older harness scripts.

**Test requirements:** current user/admin/backend typechecks and builds; unit tests for every P0 defect; integration tests against PostgreSQL/Redis; route authorization matrix; concurrent login/refresh-rotation/payment/follow tests; real Socket.IO account-status test; regression tests for existing working flows; missing-secret startup tests; secure account setup against an isolated local backend with hidden input, no secret/token output, duplicate abort, distinct public IDs, and local-endpoint enforcement; harness tests for authenticated bearer use, viewer publish denial, one-time config retrieval, pre-redaction snapshot comparison, sanitized errors, strict session statuses, and no-secret evidence; source/documentation/harness/generated-evidence secret scans with no credential values in output.

**Acceptance criteria:** all current typechecks/builds pass; no P0 finding from the implementation audit remains reproducible; any authenticated consumer is denied withdrawal administration; pending private follows cannot self-approve; suspended accounts cannot authenticate or reconnect; concurrent refresh-token reuse cannot create two valid sessions; payment success and wallet credit cannot diverge after a simulated crash; direct private media is denied without REST-equivalent authorization; exposed credentials are rotated/redacted; the secure setup script passes no-secret-output/duplicate-abort/local-endpoint/registration tests; authenticated harness requests use the real token without exposing it; viewer configs cannot publish; snapshot comparison survives log redaction; unsafe harness credential output is retired; secret scans pass without printing values.

**Complexity:** HIGH.

**Blocking dependencies:** none. This is the first implementation phase after audit approval.

**Definition of Done:** green CI from a clean checkout; P0 regression suite passes against real PostgreSQL/Redis; security review signs off; evidence is attached to the verification matrix; exposed credentials are rotated and reports are redacted; secure account setup is executed and unsafe credential-output paths are retired; harness auth/config/redaction negative tests pass; source/documentation/harness secret scanning passes; no production status is upgraded on mock evidence alone.

### Phase 1 — Accounts, Profiles, Social Graph, and Privacy

**Objective:** Complete the account lifecycle and profile/social graph with one authoritative privacy model.

**Features included:** email/phone registration and verification where adopted; social sign-in where adopted; password recovery; username/display-name changes; avatar/cover/profile media; public/private accounts; effective privacy settings; follow requests and approval; remove follower; block/unblock; mute/restrict; account deactivation/deletion; session/device management; suspicious-login controls; optional 2FA; profile sharing; followers/following; mutual connections; liked-video visibility.

**Existing modules to reuse:** auth, users/profiles, follows, storage, notifications, audit, current profile/settings/privacy pages.

**New frontend work:** real profile editing and media upload; durable privacy controls; follower/request management; block/mute/restrict screens; account deletion confirmation and status; session/device list; verified empty/error states; remove demo/local-only behavior.

**New backend work:** verification/recovery token lifecycle with provider-backed email/SMS delivery, auditable retries, and redacted logs; profile media authorization; effective privacy resolver; follow approval/removal; social restrictions; deletion/deactivation workflow; session inventory/revocation; 2FA if approved; profile route identifier consistency.

**Database changes:** additive verification/recovery, device/session, restriction, deletion-request, and privacy-version records as needed; preserve existing user/follow relations; define deletion/retention constraints before migration.

**API changes:** profile/settings/follow/session endpoints with consistent UUID/username semantics and visibility filtering.

**Realtime changes:** presence and follow/request updates where required; account-status revocation propagates to existing realtime connections.

**External dependencies:** email/SMS delivery provider if phone/email verification is launched; legal review for deletion/retention and age policy.

**Security requirements:** verify token ownership and expiry; prevent enumeration; secure password reset; re-authenticate sensitive changes; enforce private/profile/social visibility server-side; audit deletion and role changes.

**Test requirements:** full account lifecycle integration tests; real email/SMS delivery and failure-retry tests; private-follow approval tests; block/mute/restrict matrices; profile media authorization; deletion/retention tests; session revocation; 2FA recovery; accessibility and localization checks for account journeys.

**Acceptance criteria:** profile API no longer returns HTTP 400 for the observed invalid `sort` contract; privacy controls persist and alter actual authorization; private follow requires target approval; blocked/restricted users cannot bypass controls through feeds/search/messages/LIVE; a user can complete password recovery and adopted contact verification through the configured delivery provider, including delivery-failure handling; account deletion follows an approved retention policy and is verifiably completed or scheduled.

**Complexity:** VERY HIGH.

**Blocking dependencies:** Phase 0.

**Definition of Done:** documented account/privacy state model; all critical account journeys pass integration and browser E2E tests; security/privacy review approves deletion, recovery, and session behavior; historical/demo settings screens are replaced or explicitly removed from launch scope.

### Phase 2 — Creation, Media Processing, Storage, and Playback

**Objective:** Make the existing upload flow durable and make every emitted media URL playable through an authorized delivery path.

**Features included:** gallery upload; durable drafts; draft editing; metadata/publish state accuracy; upload progress/retry; cover selection; processing status; thumbnails; streaming playback; media authorization; comment/share/download settings; basic trim/clip operations; export quality; background processing; error recovery.

**Existing modules to reuse:** `useVideoUpload`, upload/edit pages, posts/media entities, storage service, media-processing service, PostgreSQL, S3/MinIO, MediaMTX where relevant.

**New frontend work:** connect Edit Post to real APIs; consume stored drafts; show accurate draft/published states; resumable/idempotent retry; cover/thumbnail selection; playback error/fallback states; durable media references rather than blob URLs.

**New backend work:** stream-based media processing; bounded resource use; job queue/worker; thumbnail/cover generation; `/api/v1/media/...` authorization or replacement signed-URL contract; object ownership checks; processing idempotency; storage CORS restriction; publication metadata validation.

**Database changes:** additive draft/media-processing/job/cover/thumbnail state; unique upload-attempt keys; status transitions and retention fields.

**API changes:** idempotent draft/upload/process/publish endpoints; authorized media delivery; consistent post metadata including visibility and interaction settings.

**Realtime changes:** optional processing-status events; not required for basic upload if polling remains reliable.

**External dependencies:** verified object storage/CDN; isolated `ffmpeg`/`ffprobe` runtime; malware/content scanning decision; storage lifecycle policy.

**Security requirements:** signed URLs with short expiry; object ownership; upload type/size validation; processing sandbox/resource limits; no wildcard storage CORS; private media authorization.

**Test requirements:** large-object streaming tests; processing failure/retry; concurrent upload idempotency; private media access; thumbnail generation; browser upload/playback E2E; poor-network behavior; storage outage tests.

**Acceptance criteria:** a draft remains a draft until explicit publish; every emitted media URL resolves through an authorized path; retries do not create unintended duplicate published media; processing does not buffer whole objects in API memory; thumbnails/covers are generated or an approved fallback is documented; current typecheck/build remains green.

**Complexity:** HIGH.

**Blocking dependencies:** Phase 0; profile/media identity and privacy policy from Phase 1.

**Definition of Done:** upload-to-playback golden path and failure paths pass with real storage and processing tools; media authorization tests cover public/private/follower content; operational limits are documented from measurement, not UI copy alone.

### Phase 3 — Feeds, Discovery, Interactions, and Notifications

**Objective:** Replace demo/chronological surfaces with authorized, real, paginated social experiences and collect the signals required for later ranking.

**Features included:** For You; Following; LIVE discovery; likes/unlikes; comments/replies/comment likes; pin/delete comments; saves and saved list; shares/copy links; view/interaction counts; hashtags; Explore; user/video/sound/hashtag/LIVE search as supported; suggestions/trending; search history/privacy; negative feedback; notifications and preferences; basic recommendation pipeline.

**Existing modules to reuse:** feed, explore, search, posts, comments, follows, hashtags, notifications, Redis, current feed/search/explore/notification pages.

**New frontend work:** remove demo posts and hardcoded sound/search data; align response contracts; real pagination and error states; interaction controls; saved list; negative feedback; notification navigation; accessible video controls.

**New backend work:** centralized authorization in all query paths; stable cursor pagination; idempotent likes/saves/shares; comment authorization/count consistency; search filtering/indexing; Explore contract alignment; candidate generation/ranking baseline; feedback event collection; notification fan-out on real events.

**Database changes:** additive interaction uniqueness constraints, search/ranking indexes, feedback events, notification preferences, and aggregate tables where justified by measurement.

**API changes:** consistent feed/explore/search schemas; cursor contracts; saved-list endpoint; notification read/navigation metadata; idempotent interaction endpoints.

**Realtime changes:** notification delivery and presence where appropriate; optional live count updates without trusting client counters.

**External dependencies:** search technology only if PostgreSQL search proves insufficient; CDN for media; no new event bus unless measured need justifies it.

**Security requirements:** authorization before returning counts/content; block/private/visibility filtering in every discovery path; rate limiting on interactions/search; abuse controls on shares/comments.

**Test requirements:** authorization matrix across feed/search/explore/comments; pagination stability; duplicate interaction tests; count reconciliation; frontend/backend contract tests; ranking safety/diversity tests; real notification delivery.

**Acceptance criteria:** demo feed content is not presented as real user content; no unauthorized post/user appears in feed/search/Explore/comments; repeated shares/likes do not inflate counts; active Explore service, not legacy TrendingService, is tested; cursor pagination is stable; notification links open the correct authorized destination.

**Complexity:** HIGH.

**Blocking dependencies:** Phases 1–2.

**Definition of Done:** core social golden paths pass browser E2E against real APIs/database; authorization and count tests pass; baseline ranking is explainable and safety-filtered; production status is supported by integration evidence.

### Phase 4 — Secure Messaging and Abuse Controls

**Objective:** Complete one-to-one messaging with consistent authorization, durable requests, realtime delivery, and safety controls.

**Features included:** direct messages; message requests; text/image/video attachments; replies; reactions; deletion; read status; typing indicators; presence; spam prevention; message reporting; blocking; notification preferences. Voice/group messaging and E2EE are separate gated decisions, not assumed complete.

**Existing modules to reuse:** messaging module, `/chat` gateway, conversations/messages entities, Redis presence, notifications, storage, current inbox/request pages.

**New frontend work:** replace demo users and incompatible mappings; real request lifecycle; reliable polling/realtime transitions; attachment states; typing/read indicators; report/block controls; error/retry behavior.

**New backend work:** one canonical message-type contract; membership/block/`who_can_message` checks on every send/reaction; attachment ownership/existence validation; durable requests; Socket.IO emission for REST sends; account-status reload; read-receipt enforcement; retention/deletion rules.

**Database changes:** additive request/reaction/read-state/retention constraints; conversation membership invariants; attachment ownership references.

**API changes:** normalized message DTOs and responses; request accept/decline/delete; membership-safe reaction/reply/read endpoints.

**Realtime changes:** authoritative room membership; REST/gateway event parity; shared typing/presence state; disconnect/revocation handling.

**External dependencies:** attachment scanning/storage; push provider if background notifications are included; E2EE protocol review before any E2EE claim.

**Security requirements:** conversation membership on every operation; block enforcement for existing threads; object ownership; rate limits; report/audit trail; metadata minimization; no plaintext E2EE claims without protocol/key-lifecycle proof.

**Test requirements:** lowercase/uppercase type regression; unauthorized reaction/send tests; existing-thread block tests; attachment ownership; REST-to-Socket.IO delivery; reconnect/order tests; request lifecycle; read privacy; abuse/rate-limit tests.

**Acceptance criteria:** valid API input follows exactly one type-specific path; non-members cannot read/react/send; blocked users cannot message through existing conversations; client-supplied foreign attachment keys are rejected; REST and Socket.IO clients observe consistent messages; read-receipt settings are enforced.

**Complexity:** VERY HIGH.

**Blocking dependencies:** Phase 1; stable user/content identity from Phase 3.

**Definition of Done:** messaging threat model approved; security tests pass against real database/Redis/Socket.IO; browser E2E covers request-to-conversation lifecycle; E2EE remains explicitly unclaimed until a separate reviewed protocol is implemented.

### Phase 5 — Creator Studio, Analytics, and Moderation Operations

**Objective:** Replace demo analytics and fragmented moderation screens with real creator/staff workflows backed by auditable data.

**Features included:** creator dashboard; video/audience/follower/content/LIVE analytics; draft/content/comment management; monetization eligibility display; reports for videos/comments/users/LIVE/messages; human review; appeals; account restrictions; keyword/comment filters; audit logs; staff roles.

**Existing modules to reuse:** admin/user apps, moderation/report/audit modules, notifications, content/comment/LIVE services, PostgreSQL.

**New frontend work:** real analytics charts with source/period labels; creator content/comment tools; moderation queues and case detail; appeals; staff role-aware navigation; no demo counters.

**New backend work:** event/aggregate pipeline; authorized analytics queries; report/case lifecycle; reviewer assignment; appeal workflow; role/permission enforcement; audit logging; retention controls.

**Database changes:** additive analytics events/aggregates, moderation cases/actions/appeals, staff role mappings, audit indexes; avoid storing unnecessary raw personal data.

**API changes:** creator analytics/content/comment endpoints; staff case/action/appeal endpoints; explicit role guards and consistent pagination.

**Realtime changes:** optional queue/case updates; LIVE moderation events where needed.

**External dependencies:** automated moderation provider only after privacy/legal review; human operations staffing and escalation policy.

**Security requirements:** staff least privilege; separation of duties for sensitive actions; audit every moderation decision; protect reporter identity; prevent unauthorized analytics access.

**Test requirements:** analytics reconciliation against source events; role matrix; case/appeal lifecycle; reporter privacy; audit immutability; staff E2E; bias/false-positive review for automated controls.

**Acceptance criteria:** studio analytics are generated from real events and reconcile with known test actions; demo analytics are removed or labeled non-production; consumer accounts cannot access staff endpoints; every report has a traceable state and audit history.

**Complexity:** HIGH.

**Blocking dependencies:** Phases 3–4.

**Definition of Done:** creator and staff golden paths pass with real data; moderation/appeal audit evidence is complete; automated moderation is not claimed until measured and reviewed.

### Phase 6 — LIVE Control-Plane and Media Hardening

**Objective:** Make existing WHIP/WHEP/HLS LIVE safe and operable before adding multiguest complexity.

**Features included:** LIVE eligibility; discovery; setup/preview/start/end; audience playback; HLS fallback; chat; moderators; reporting; connection recovery; network adaptation baseline; replay/recording decision; authoritative viewer counts; media-node routing.

**Existing modules to reuse:** MediaMTX `bluenviron/mediamtx:1.21.3`, LIVE gateway/services/adapters, PostgreSQL, Redis Socket.IO adapter, user LIVE pages, Docker/Kubernetes manifests, and the three-context harness after Phase 0 corrects its authentication, privilege, gate, and cleanup defects.

**New frontend work:** reliable publisher/viewer recovery; real viewer/chat/moderation states; network-quality display; error/fallback states; preserve the current API-connected participant controls and local layout persistence while fixing their type errors and clearly distinguishing local-only layout state from server-coordinated behavior.

**New backend work:** apply `assertCanViewSession` equivalently to direct WHEP/HLS authorization; add participant invitation/acceptance and account-status validation using stable public identities; enforce single host and active uniqueness; persist token hashes/expiry; shared rate-limit/recovery state; node-specific endpoint routing; authoritative counts; webhook verification.

**Database changes:** additive participant uniqueness/host invariants; media-token/session-node/recovery state; retention for chat/recording if adopted.

**API changes:** authorized media-token and playback contracts; node routing; participant lifecycle; session recovery; no client-trusted viewer counts.

**Realtime changes:** consistent join/leave/snapshot/update contracts; Redis-backed multi-instance state; stale-event strategy that does not claim impossible provenance protection.

**External dependencies:** TURN service with ephemeral credentials; TLS; CDN if adopted; optional recording storage; MediaMTX capability measurements.

**Security requirements:** media authorization at ingestion and playback; token binding/expiry/revocation; host/guest permissions; moderator actions; rate limits; webhook authenticity; private/follower stream protection.

**Test requirements:** direct-media authorization; participant identity/capacity; real WHIP publisher/WHEP viewer; host publisher verification and guest REST join before viewer WHEP; each context emitting `participant:room.join` and `participant_room_join_emitted`; matching pre-redaction snapshot IDs and backend field validation; received audio/video tracks and increasing media bytes; strict `LIVE`/`ENDED` status checks; required guest leave/session end/repeat-end behavior; MediaMTX/Redis assertions or explicit `NOT_TESTED` classification; immediate failure on recorded WHIP/WHEP fatal events; correct CDP page selection and explicit `window.__harnessStop()` completion; post-cleanup evidence persistence and cleanup success required for PASS on both success and failure paths; golden-path plus wrong-token/viewer-publish/early-WHEP/missing-snapshot/no-media/leave-failure/end-failure/state-failure/CDP-false/CDP-exception/CDP-timeout/cleanup-failure negative tests; HLS fallback; network loss/reconnect; TURN-only connectivity; multi-instance Socket.IO; node failure; load tests at agreed targets.

**Acceptance criteria:** private/follower LIVE cannot be accessed through direct media paths; guest operations affect the invited user, not the host; only one active host exists; viewer counts are server-derived; recovery works through TURN and reconnection; every role's join/snapshot/track/media/lifecycle/cleanup evidence is present, persisted, and secret-free; PASS is impossible when any required gate or cleanup is absent or a negative test exposes a defect; Stage 4 blockers are closed with runtime evidence rather than assumed.

**Complexity:** VERY HIGH.

**Blocking dependencies:** Phase 0; authorized media delivery from Phase 2; stable identity/social policy from Phases 1 and 3.

**Definition of Done:** current MediaMTX topology passes a reviewed LIVE readiness gate; the harness persists post-cleanup evidence on success and failure and cannot PASS without successful cleanup and mandatory media/lifecycle/state checks; MediaMTX and Redis are either asserted or explicitly `NOT_TESTED`, never implied verified; no Stage 4 blocker is waived without explicit risk acceptance; measured limits and runbooks exist; any proposed MediaMTX replacement has a separate evidence-backed migration plan.

### Phase 7 — Sixteen-Person Multiguest and Adaptive Media

**Objective:** Implement the explicit TikNP extension: one host plus up to 15 guest video participants, separate audience viewers, and layouts for 2/4/6/9/16 participants.

**Features included:** guest requests/invitations; multi-guest audio/video; participant management; mute/remove; permissions; layout selection/persistence; audience separation; adaptive subscriptions; simulcast/SVC evaluation; TURN; capacity controls; reconnect; participant snapshots/events.

**Existing modules to reuse:** Phase 6 MediaMTX control plane, participant services/reducer/context, Socket.IO, Redis, WebRTC client, existing API-connected participant controls, local layout preference helper, avatar tile components, and the Phase 6 three-context harness with real room-join/snapshot coverage.

**New frontend work:** first repair the current LIVE role-change import/type defects; then add real guest media tiles, preserve and harden host/guest controls, extend the existing 2/4/6/9/16 local layout renderer for real media/responsiveness, separate audience/participants, add subscription quality controls, and handle reconnect/capacity errors.

**New backend work:** authoritative participant graph; host-plus-15 capacity calculation; single-host invariant; invitation/request lifecycle; media publication/subscription authorization; adaptive layer policy; layout state if server coordination is required; participant event ordering/revision strategy.

**Database changes:** additive participant media/session/layout/permission state and constraints; no audience-as-participant conflation.

**API changes:** guest request/invite/accept/leave/mute/remove; participant media authorization; capacity/layout contracts.

**Realtime changes:** reliable participant join/update/leave/media-state/snapshot events; explicit revision/provenance design if stale-event rejection is required; multi-instance room state.

**External dependencies:** measured MediaMTX multistream capability or a compatible SFU/composition component; TURN; CDN; real devices/browser matrix. Any additional component requires an architecture decision and safe rollout.

**Security requirements:** host-only permission controls; invited identity binding; audience cannot publish; media-token per participant/session; capacity/rate-limit abuse prevention; moderator override audit.

**Test requirements:** exactly 1 host + 15 guests; 2/4/6/9/16 layouts; audience excluded from capacity; each browser context emits `participant:room.join` and receives authoritative snapshots/events; guest leave/rejoin; host disconnect; duplicate join; network impairment; simulcast/SVC layer switching if supported; TURN; multi-node room behavior; long-running stability.

**Acceptance criteria:** 16 real participant endpoints render simultaneously at an agreed resolution/bitrate; audience count does not consume guest slots; every required layout is usable and accessible; host permissions are authoritative; reconnect does not silently corrupt identity; capacity target is proven with measurements. A 100,000-viewer claim remains prohibited until separately load-tested and approved.

**Complexity:** VERY HIGH.

**Blocking dependencies:** Phase 6; explicit capacity/resolution/bitrate targets; verified TURN and media-server capability.

**Definition of Done:** real-browser multiguest E2E and load evidence pass; snapshot/reconnection limitations are resolved or formally accepted; operational dashboards/runbooks exist; MediaMTX is retained unless the replacement gate is satisfied.

### Phase 8 — Optional LIVE Games and Battles

**Objective:** Add server-authoritative interactive LIVE experiences only after multiguest and economy foundations are stable.

**Features included:** 1v1/team battles; audience participation; game rooms; spectators; leaderboards; rewards; moderation; reconnection; game history. Chess, Ludo, carrom, tic-tac-toe, pool, and quiz games are **proposed TikNP extensions**, not assumed standard TikTok features.

**Existing modules to reuse:** LIVE rooms, participant identity, Socket.IO/Redis, wallet/ledger from Phase 9, moderation/audit from Phase 5.

**New frontend work:** game UI, spectator mode, battle state, reconnect prompts, rewards display, accessibility controls.

**New backend work:** authoritative game state; matchmaking/room limits; anti-cheat validation; reconnect reconciliation; leaderboard/reward ledger integration; moderation controls.

**Database changes:** additive game rooms, matches, moves/results, leaderboards, and reward ledger references.

**API changes:** game create/join/action/result/spectate endpoints with idempotency and authorization.

**Realtime changes:** low-latency state synchronization; server timestamps/sequence numbers; disconnect reconciliation.

**External dependencies:** game-specific providers only if selected; legal review for rewards, gambling-like mechanics, age eligibility, and Nepal market constraints.

**Security requirements:** server-authoritative outcomes; no client-trusted rewards; anti-cheat/rate limits; age/eligibility gates; audit rewards; prevent real-money gambling characteristics unless legally approved.

**Test requirements:** deterministic state tests; concurrent action/order tests; reconnect; malicious client actions; reward idempotency; spectator authorization; load and fairness tests.

**Acceptance criteria:** clients cannot choose outcomes or rewards; reconnecting players rejoin consistent state; rewards post exactly once; game/age/legal policy is approved before launch.

**Complexity:** VERY HIGH.

**Blocking dependencies:** Phase 7; Phase 9 for any rewarded economy. Non-rewarded prototypes may be researched earlier but are not launch scope.

**Definition of Done:** selected game(s), not the entire proposed list, pass authoritative-state and fairness review; legal approval exists for rewards; production telemetry and moderation are operational.

### Phase 9 — Wallet, Gifts, Payments, Earnings, and Payouts

**Objective:** Complete a financially correct, auditable coin/gift/payment/payout lifecycle using verified Nepal providers and policy.

**Features included:** wallet; coin packages/purchase; gift catalog/sending/animations/receipts; transaction history; creator earnings; gift rankings/goals; fees; fraud controls; refunds/chargebacks; reconciliation; withdrawal eligibility; payout execution; financial reporting.

**Existing modules to reuse:** transactional `WalletService.creditWalletForOrder`, ledger entities, payment services, gifts catalog, earnings/withdrawals modules, admin finance pages, LIVE from Phase 6.

**New frontend work:** reliable purchase status/retry; gift sending in LIVE; receipts/history; earnings/withdrawal status; finance reconciliation views; clear fee/policy disclosures.

**New backend work:** atomic payment success plus credit; verified callbacks/webhooks; correct eSewa parameters; unique idempotency; provider timeouts; gift debit/creator credit/commission ledger; refunds/chargebacks; reconciliation; earnings ingestion; earnings reservation; payout execution; fraud controls.

**Database changes:** additive unique idempotency constraints, provider-event records, gift transaction links, refund/chargeback/reconciliation/payout state, ledger invariants; append-only financial audit preservation.

**API changes:** registered provider callbacks; idempotent purchase/gift/withdrawal/payout endpoints; role-gated finance operations; reconciliation/export APIs with safe CSV handling.

**Realtime changes:** gift/LIVE events and wallet balance updates from committed ledger state, never optimistic client authority.

**External dependencies:** verified eSewa/Khalti merchant sandbox and production support; webhook/callback capabilities; payout provider; banking partners; tax/KYC/legal review; customer-support operations. Provider availability and policies must be confirmed, not assumed.

**Security requirements:** server-side provider verification; signed webhooks where supported; atomic/idempotent ledger operations; role separation; payout approval controls; fraud monitoring; sensitive-data minimization; audit every financial transition.

**Test requirements:** provider sandbox; crash between payment steps; duplicate/concurrent callbacks; gift concurrency; insufficient balance; refunds/chargebacks; reconciliation; payout approval/execution; ledger invariants; currency/fee rounding; security review.

**Acceptance criteria:** no successful payment remains uncredited after induced failure; duplicate callbacks/gifts/withdrawals have one financial effect; eSewa/Khalti sandbox evidence exists; reconciliation detects real discrepancies; creator revenue-share and payout policy are approved; payout execution is verified end to end before claimed.

**Complexity:** VERY HIGH.

**Blocking dependencies:** Phases 0–1 and 6 for LIVE gifts; verified provider/legal/payout decisions. Core wallet fixes begin in Phase 0 but full economy waits for these gates.

**Definition of Done:** finance/security/legal sign-off; sandbox and production-like reconciliation evidence; ledger balances reconcile; no `pending_policy` value is represented as payable revenue; refunds/payouts/runbooks are tested.

### Phase 10 — Commerce, Subscriptions, Affiliate, Advertising, and Business Tools

**Objective:** Add ecosystem features only where Nepal-market legal, provider, and operational feasibility is established.

**Features included:** subscriptions; affiliate; product catalogs/links; shopping videos; seller accounts; product management; cart/checkout/orders; shipping/returns/refunds; seller analytics; promote tools; ad accounts/campaigns/budgets/targeting/reporting; sponsored disclosure; Creator Marketplace/campaign management where adopted.

**Existing modules to reuse:** Phase 5 analytics/moderation, Phase 9 payments/ledger/refunds, profiles/content, admin console, notifications.

**New frontend work:** seller/creator/business dashboards; product/campaign flows; checkout/order status; disclosures; analytics; support tools.

**New backend work:** catalog/order/inventory/seller lifecycle; affiliate attribution; subscription billing; ad campaign authority/budget controls; disclosure enforcement; moderation; reporting.

**Database changes:** additive seller/product/order/subscription/affiliate/ad records with financial references and retention rules.

**API changes:** commerce/subscription/affiliate/ad APIs with role/eligibility checks and idempotency.

**Realtime changes:** order/status notifications and campaign updates where needed; no client-authoritative financial state.

**External dependencies:** commerce/logistics/payment partners; ad infrastructure or provider; tax/consumer-protection/legal review; creator/brand partnerships.

**Security requirements:** seller/advertiser role isolation; budget and refund controls; PII protection; sponsored-content disclosure; anti-fraud; content/product moderation; consent for targeting.

**Test requirements:** checkout/order/refund integration; subscription renewal/cancellation; affiliate attribution; ad budget authority; disclosure/moderation; seller role isolation; financial reconciliation; legal/content review.

**Acceptance criteria:** selected features have verified Nepal-market partners and approvals; orders/subscriptions/refunds reconcile; ads cannot overspend or bypass disclosure/moderation; region/eligibility limits are explicit in UI and policy.

**Complexity:** VERY HIGH.

**Blocking dependencies:** Phases 5 and 9; external commercial and legal agreements.

**Definition of Done:** only approved subfeatures launch; each has end-to-end transaction evidence, support/runbooks, and compliance sign-off. TikTok Shop/ads availability is not assumed to transfer to Nepal.

### Phase 11 — Advanced Editor, Licensed Sounds, Recommendations, and Optional AI

**Objective:** Add advanced creative and discovery capabilities after core creation, ranking signals, and rights management are reliable.

**Features included:** timeline/multi-track editing; audio/volume/voice effects; text timing; text-to-speech; auto captions/editing; stickers/filters/effects/transitions/speed; cover editing; rendering/export; original sounds; sound library/search/details/attribution/favorites/reuse; copyright handling; advanced ranking/diversity/cold start; optional AI-assisted tools.

**Existing modules to reuse:** Phase 2 media pipeline/drafts, Phase 3 feedback/ranking events, storage/CDN, content moderation, current upload/edit surfaces.

**New frontend work:** advanced editor; caption/audio/text tools; sound browser/attribution; recommendation feedback/explanations where supported; AI consent and result controls.

**New backend work:** rendering jobs; caption/transcription pipeline; sound metadata/rights; advanced ranking/experimentation; AI provider abstraction and safety controls if adopted.

**Database changes:** additive edit-project/sound/rights/caption/experiment records; preserve source media and draft lineage.

**API changes:** edit/render/sound/caption/ranking-feedback endpoints; authorized asset access.

**Realtime changes:** job progress where useful; no realtime requirement for most editing/ranking work.

**External dependencies:** licensed music/sound providers; transcription/AI providers if selected; compute for rendering; copyright and biometric/privacy review for effects/AI.

**Security requirements:** asset rights enforcement; regional audio restrictions; user consent; prompt/data handling for AI; moderation of generated content; no unauthorized commercial music use.

**Test requirements:** editor project round-trip; render fidelity; caption accuracy/accessibility; sound rights/region rules; ranking offline/online evaluation; safety/diversity; AI abuse/privacy tests if adopted.

**Acceptance criteria:** licensed audio is traceable to rights and region; advanced edit projects survive draft/reopen/render; ranking improvements are measured against baseline without bypassing safety; AI features remain optional and reviewed.

**Complexity:** VERY HIGH.

**Blocking dependencies:** Phases 2–3 and 5; sound licensing and privacy decisions.

**Definition of Done:** selected advanced features pass creative-quality, rights, safety, and performance review; no unlicensed TikTok sound catalog is copied or implied.

### Phase 12 — Localization, Accessibility, PWA, and Native Platform Completion

**Objective:** Make the approved web/product scope usable across languages, abilities, devices, and network conditions, then decide native-app scope.

**Features included:** Nepali/English localization; locale date/number formats; screen-reader support; keyboard navigation; contrast; text scaling; reduced motion; accessible controls; responsive/mobile web; PWA where appropriate; deep/share links; device permissions; browser compatibility; poor-network behavior; Android/iOS delivery plan.

**Existing modules to reuse:** React apps, design system, current ARIA/reduced-motion patterns, service APIs, storage/cache foundations.

**New frontend work:** i18n infrastructure and catalogs; locale formatting; accessibility remediation; PWA manifest/service worker/offline shell if approved; deep-link handling; native shell/wrappers only after platform decision.

**New backend work:** locale-aware content/search where required; notification/deep-link metadata; privacy-respecting locale preferences; API compatibility for native clients.

**Database changes:** additive user locale/accessibility preferences and content locale metadata where needed.

**API changes:** localized error/content metadata; preference endpoints; no breaking change to existing web clients.

**Realtime changes:** no new core realtime requirement; notification/deep-link behavior must remain consistent.

**External dependencies:** translation review by Nepali speakers; app-store accounts/policies if native; push provider; browser/device test matrix.

**Security requirements:** secure deep links; permission minimization; offline cache must not expose private content; accessible authentication and recovery; translation must not alter security meaning.

**Test requirements:** locale completeness; screen-reader scripts; keyboard-only journeys; contrast/text scaling/reduced motion; PWA install/update/offline tests; device/browser matrix; poor-network tests; native E2E if launched.

**Acceptance criteria:** Nepali and English critical journeys are complete and reviewed; no critical flow is keyboard/screen-reader blocked; private data is not exposed through offline cache; PWA/native claims match actual build/store evidence.

**Complexity:** HIGH for web/accessibility; VERY HIGH if native apps are included.

**Blocking dependencies:** Stable Phase 1–3 journeys; translation/platform/push decisions.

**Definition of Done:** accessibility/localization audit passes for launch scope; PWA/native status is backed by installable/store artifacts; unsupported platforms are explicitly out of scope rather than implied.

### Phase 13 — Production Operations, Scale, and Recovery

**Objective:** Prove that the approved launch scope is operable, resilient, observable, and recoverable under measured load.

**Features included:** CI/CD; environment/config separation; logging/metrics/tracing; backups/restore; disaster recovery; horizontal scaling; CDN; load testing; data retention; privacy compliance; incident response; capacity planning; multi-node realtime/media; cost controls.

**Existing modules to reuse:** Docker Compose, Kubernetes/Terraform scaffolding, Prometheus/Alertmanager overlays, health checks, PostgreSQL/Redis, MediaMTX, structured logging/metrics.

**New frontend work:** production error/telemetry hooks with privacy controls; release/version display if needed; graceful degraded states.

**New backend work:** production configuration validation; distributed tracing; queue/worker operations; backup/restore tooling; multi-instance consistency; retention jobs; provider failover where contracted; security hardening.

**Database changes:** performance indexes/partitions only from measured query evidence; backup/retention configuration; no destructive production migration without tested rollback.

**API changes:** operational health/readiness/version endpoints; backwards-compatible versioning strategy; no breaking launch-time change without migration.

**Realtime changes:** multi-instance Socket.IO/media verification; shared state; node drain/failover; authoritative counts under partition/reconnect.

**External dependencies:** chosen cloud/managed database/Redis/CDN/TURN/monitoring providers; on-call/support operations; legal/privacy review; contractual RPO/RTO decisions.

**Security requirements:** secret management; least privilege; network policy; TLS; audit retention; vulnerability scanning; incident response; no PII in logs; tested access revocation.

**Test requirements:** load/soak tests at approved targets; backup restore; disaster-recovery exercise; node/provider failure; migration rollback; security testing; alert routing; capacity/cost review.

**Acceptance criteria:** approved availability/capacity/RPO/RTO targets are met with evidence; backups restore successfully; multi-node realtime/media does not rely on process-local correctness; alerts reach operators; no 100,000-viewer or production-ready claim is made without measured proof.

**Complexity:** VERY HIGH.

**Blocking dependencies:** all launch-scope phases; provider/cloud/legal decisions; explicit scale and recovery targets.

**Definition of Done:** production-readiness review approves measured evidence, runbooks, on-call ownership, rollback, restore, and incident response. Historical sandbox or local Compose success is not accepted as production proof.

## 5. Cross-Cutting Requirements

### 5.1 Authorization policy

A single server-side policy should answer, at minimum:

- Is the actor active and authenticated?
- Is the actor blocked by the owner or subject?
- Is the account private?
- Is the viewer an approved follower?
- Is the post/session public, followers-only, or private?
- Is the actor the owner, participant, moderator, or staff role?
- Is the requested operation allowed for that role?

Every feed, search, comment, interaction, message, LIVE, and media-delivery path must use equivalent policy. Route-specific checks may add constraints but must not weaken the common policy.

### 5.2 Financial invariants

- One provider event has at most one financial effect.
- Payment success and coin credit are atomic or recoverably coupled.
- Gift debit, creator earnings, and platform commission are one ledger transaction.
- Withdrawals reserve earnings atomically.
- Payout approval and execution are separated and audited.
- Refunds/chargebacks reverse through ledger entries, not destructive edits.
- Client balances and provider callbacks are never authoritative without server verification.

### 5.3 Multiguest invariants

- A room has at most one active host.
- Guest slots are 15, not 16, when the host occupies one participant slot.
- Audience viewers never consume participant slots or publish media.
- Participant identity comes from the authenticated/invited actor, not a client-supplied ID.
- Media publication/subscription requires current participant authorization.
- Layout and capacity are server-understood even if layout rendering is client-side.
- Reconnect must not silently reuse another participant’s identity.

### 5.4 Evidence standard

Each completed phase should record:

- Commit/build identifier.
- Test command and result.
- Environment and provider sandbox details without secrets.
- Browser/device matrix where relevant.
- Database/migration verification.
- Security tests and reviewer.
- Known limitations and accepted risks.
- Runtime/integration evidence distinct from mock/unit tests.

## 6. Unresolved Decisions That Block Specific Phases

| Decision | Blocks | Required evidence/owner |
|---|---|---|
| Nepal privacy, data-retention, deletion, and age policy | 1, 4, 13 | Qualified legal/privacy review |
| eSewa/Khalti merchant support, callback/webhook behavior, sandbox credentials | 9 | Provider confirmation and sandbox test |
| Creator revenue share, fee accounting, payout eligibility/method | 9 | Business/finance/legal approval |
| Music/sound licensing and regional rights | 11 | Rights agreements and catalog terms |
| E2EE protocol/key recovery/multi-device/moderation policy | Any E2EE claim in 4 | Security/privacy architecture review |
| 16-participant resolution/bitrate and audience capacity targets | 7, 13 | Product and measured capacity plan |
| MediaMTX multiguest/adaptive capability versus additional SFU/composition need | 7 | Benchmark and architecture decision; retain MediaMTX by default |
| TURN provider/credentials and deployment model | 6, 7, 13 | Network tests and provider/ops decision |
| Commerce/ads/subscription partners and Nepal-market eligibility | 10 | Commercial/legal agreements |
| Native Android/iOS scope versus PWA/mobile web | 12 | Product/platform decision and store plan |
| RPO/RTO/availability targets and cloud provider | 13 | Business and operations approval |

These are recorded as blockers rather than guessed answers.

## 7. MediaMTX Replacement Gate

MediaMTX is **not** scheduled for replacement. It may be replaced or augmented only if all of the following are documented:

1. A measured workload exceeds a defined MediaMTX capability relevant to the product, such as participant fan-out, codec/layer support, recovery, or operational limits.
2. The limitation cannot be acceptably resolved through configuration, topology, client subscription policy, CDN/HLS fallback, or operational scaling.
3. A candidate component is evaluated against the same workload and security model.
4. WHIP/WHEP/HLS compatibility, token authorization, TURN, observability, and rollback are proven.
5. A staged migration with dual-run/canary and rollback is approved.
6. The decision records cost, operational burden, and risk rather than technology popularity.

Until then, Phases 6–7 harden and extend the existing MediaMTX-based architecture.

## 8. Recommended Sequencing

The recommended first implementation phase is **Phase 0 — Trust and Release Baseline**. It is intentionally narrow: restore the green build, close P0 authorization/privacy/financial defects, and establish repeatable integration/security evidence. Feature expansion before that phase would amplify existing defects.

After Phase 0, proceed through Phases 1–3 to establish reliable accounts, media, and social discovery. Messaging, Creator Studio, and LIVE can then be sequenced according to product priority, but Phase 7 multiguest must wait for Phase 6 LIVE hardening, and Phase 9 full economy must wait for verified providers/legal policy.

## 9. Audit Boundary

This roadmap is a proposal derived from the audit. No roadmap phase has been started. No code, API, schema, migration, environment, infrastructure, package, or existing documentation was changed by producing it.
