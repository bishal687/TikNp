# TikNP Implementation Audit

## Document Control

| Field | Value |
|---|---|
| Document | TikNP Implementation Audit |
| Path | `docs/audit/TIKNP_IMPLEMENTATION_AUDIT.md` |
| Audit date | 2026-11-27 |
| Audit mode | Repository-wide, read-only source, test, infrastructure, and local-runtime inspection |
| Scope | Current implementation evidence; not a production certification |
| Source changes | None; only the eight `docs/audit/` deliverables were created or updated |
| Existing-document changes | None outside `docs/audit/`; concurrent multiguest source/report changes by other work were observed and incorporated |
| Related reports | [Feature Matrix](TIKTOK_VS_TIKNP_FEATURE_MATRIX.md), [Gap Analysis](TIKNP_FEATURE_GAP_ANALYSIS.md), [Roadmap](TIKNP_MASTER_IMPLEMENTATION_ROADMAP.md), [Executive Summary](TIKNP_AUDIT_EXECUTIVE_SUMMARY.md) |

## 1. Audit Rules and Interpretation

This audit distinguishes:

- **Source present** from **successful runtime verification**.
- **Unit/mock test PASS** from integration or end-to-end PASS.
- **Implemented** from **production-ready**.
- **Historical report claims** from current repository evidence.
- **TikNP scope** from proposed extensions inspired by TikTok.
- A **security defect** from an ordinary missing feature.

A feature is not reported as working merely because a route, component, entity, or historical document exists. Conversely, this audit does not label a feature absent when meaningful source implementation exists but full-stack runtime proof is missing.

Priority meanings used here:

- **P0:** authentication, authorization, account protection, privacy, financial integrity, database integrity, core media security, or essential reliability.
- **P1:** core profile, creation, playback, feed, social, discovery, and notification journeys.
- **P2:** Creator Studio, LIVE/multiguest, messaging, gifts, moderation, analytics, battles, and games.
- **P3:** wallet/payout execution, subscriptions, creator monetization, commerce, advertising, and business operations.
- **P4:** advanced recommendations, richer editing, integrations, AI-assisted features, and other advanced platform capabilities.

## 2. Method and Coverage

### 2.1 Evidence collected

The audit used:

- Backend controllers, services, gateways, DTOs, entities, migrations, modules, guards, and tests.
- User/admin frontend routes, pages, hooks, API clients, state, and component source.
- Database entities and migrations.
- Docker Compose, Kubernetes, Terraform, MediaMTX, monitoring, and deployment files.
- Existing Markdown/MDX documentation and historical verification records.
- Local read-only browser observations and health/runtime checks.
- Typecheck and automated-test execution where existing commands could run without installation or code changes.

### 2.2 Repository implementation surface

| Surface | Count observed |
|---|---:|
| `apps/user/src` files | 139 |
| `apps/admin/src` files | 54 |
| `backend/src` files | 180 |
| `backend/test` files | 23 |
| `packages/shared` files | 3 |
| Infrastructure files | 60 |
| Backend controllers | 22 |
| Backend services | 32 |
| Backend gateways | 2 |
| Backend entities | 45 |
| Backend DTOs | 13 |
| Backend migrations | 23 |
| User component files | 48 |

These counts describe the observed repository surface, not feature completeness.

### 2.3 Coverage checklist

| Audit area | Source inspected | Runtime/test evidence | Disposition |
|---|---|---|---|
| Authentication, sessions, account status | Yes | Partial unit tests; browser session observed | Complete for audit; defects found |
| Admin/staff authorization | Yes | Placeholder RBAC test only | Complete for audit; critical gaps found |
| Profiles, privacy, follows, blocks | Yes | Following unit/real-data history; browser profile error | Complete for audit; defects found |
| Posts, drafts, upload, processing, playback | Yes | Build/runtime partial; no full upload mutation performed | Complete for audit; gaps found |
| For You, Following, Explore, search, hashtags | Yes | Backend/user tests; browser render only | Complete for audit; authorization/readiness gaps found |
| Likes, comments, saves, shares | Yes | Static source and tests where present | Complete for audit; mixed backend/demo behavior |
| Sounds/music | Yes | Demo UI/source inspection | No verified production capability |
| LIVE control plane and participant lifecycle | Yes | Stage 2.2 historical E2E; Stage 4 not approved | Complete for audit; blockers remain |
| Multiguest up to 16 participants | Yes | 277 user unit tests pass; current typecheck fails; no multiguest browser/media run | Complete for audit; local layouts/API-connected controls exist, but full media topology is absent |
| WebRTC, MediaMTX, TURN, SFU, simulcast/SVC | Yes | Adapter/unit and limited browser evidence | Complete for audit; production architecture not verified |
| Messages, requests, reactions, read receipts | Yes | Phase 3 stubs/history | Complete for audit; security and lifecycle gaps found |
| Notifications/presence | Yes | Backend implementation; partial browser | Complete for audit; realtime/delivery gaps found |
| Wallet, payments, ledger | Yes | Gift tests; payment sandbox untested | Complete for audit; financial defects found |
| Gifts, earnings, withdrawals, payouts | Yes | Catalog/build only; policy pending | Complete for audit; execution incomplete |
| Creator Studio/analytics | Yes | Demo analytics disclosed by UI | Complete for audit; mixed/mock implementation |
| Moderation/reports/admin operations | Yes | Static source and placeholder tests | Complete for audit; authorization/integration gaps found |
| Commerce/ads/subscriptions/games/battles | Yes | Source absence/presence checked | Complete for audit; not implemented unless noted |
| Settings, deletion, 2FA, accessibility, localization | Yes | Browser/read-only inspection | Complete for audit; major gaps found |
| Web/mobile/PWA | Yes | Web only observed | No native/PWA implementation found |
| Database integrity/migrations | Yes | Schema/migration source; live DB health only | Complete for audit; production migration not executed |
| Infrastructure/operations/scaling/backup | Yes | Compose config and local health; missing tools | Complete for audit; production unverified |
| Documentation claims | Yes | Current source comparison | Complete for audit; contradictions catalogued |

No feature category was intentionally skipped. Where runtime proof was unavailable, the result is recorded as unverified rather than passed.

## 3. Executed Verification Results

### 3.1 Automated checks

| Check | Command | Observed result | Limitation |
|---|---|---|---|
| Backend tests | `npm --prefix backend test` | **PASS:** 21 backend unit tests + 12 Explore tests; 0 failed | Several meaningful `.verify.ts` suites are outside this runner; many tests use mocks/no DB |
| User tests | `cd apps/user && node --test test/*.test.ts` | **PASS:** 277 tests in 59 suites; 0 failed | Includes reducer, mock-socket, layout/permission, and design tests; not real browser Socket.IO/media proof |
| Backend typecheck | `cd backend && npx tsc -p tsconfig.build.json --noEmit --incremental false` | **PASS** | Static only |
| Admin typecheck | Existing admin TypeScript check | **PASS** | Static only |
| User typecheck | `cd apps/user && npx tsc -p tsconfig.app.json --noEmit --incremental false` | **FAIL** | See BUILD-01 |
| Admin tests | `npm --workspace apps/admin test` | **NOT AVAILABLE:** no `test` script | Test-coverage gap |
| Backend Vitest direct run | `npm --prefix backend exec -- vitest run` | **FAILED AT STARTUP:** missing native `@rolldown/binding-wasm32-wasi` binding | No package installation performed |
| Direct Node test on backend ESM-style `.test.ts` | `node --test ...` | **FAILED TO LOAD:** backend CommonJS/module mismatch | No config change performed |
| Compose validation | `docker compose ... config --quiet` for core/infrastructure/LIVE files | **PASS** | Does not prove deployment or runtime behavior |
| Builds | Not rerun | **NOT RUN in this audit** | Avoids generated-output changes; historical PASS claims are stale where contradicted |

Observed runtime: Node.js **v24.14.0**, npm **11.9.0**, Docker **29.9.2**. The environment reminder reported Node v24.22.1, but the executed command returned v24.14.0; this report uses the observed command result.

Missing local executables included `terraform`, `helm`, `psql`, `redis-cli`, `ffmpeg`, and `ffprobe`. Their absence blocks some verification paths and does not itself prove application failure in another environment.

### 3.2 Local runtime and browser checks

| Target | Observation | Interpretation |
|---|---|---|
| `http://localhost:3001/api/v1/health` | HTTP 200; `status: ok`, database connected, Redis connected | Local core services reachable |
| `http://localhost:5173/` | HTTP 200 | User web app serves |
| `http://localhost:5174/` | HTTP 200 | Admin web app serves |
| Docker Compose | Backend, MediaMTX, PostgreSQL, Redis listed healthy; MinIO not listed running | Storage runtime remains unverified |
| `/auth/login` | Redirected to `/explore`; auth dialog rendered | Auth entry exists; no credentials submitted |
| `/explore` | Zero videos; seeded-looking creators; unavailable sound data | Discovery not demonstrated with real content |
| `/feed/for-you` | Redirected to `/`; demo-looking featured content | Source confirms demo feed path |
| `/live` | Active session with zero viewers | LIVE listing renders; scale/quality not proven |
| `/messages` | Redirected to `/`; actual inbox route is `/inbox` | Route mismatch/navigation defect |
| `/inbox` | Real empty state rendered | No messaging E2E mutation performed |
| `/notifications` | Real empty state rendered | Delivery not demonstrated |
| `/wallet` | Packages and empty transactions rendered | Purchase not executed |
| `/upload` | MP4/MOV/WebM, 60-second, 100 MB UI limits displayed | Upload not executed |
| `/settings` | Account deletion disclosed as not wired to verified API | Confirms missing deletion path |
| `/profile` | HTTP 400: `property sort should not exist` | Current profile API contract defect |
| `/creator/earnings` | Redirected to `/` | Protected creator journey unavailable in observed route state |
| `/studio` | Demo analytics disclosed; API earnings NPR 0 | Analytics not verified as real |
| Admin `/dashboard` | Rendered without console errors | Pre-existing browser auth prevents authorization conclusions |

No form submission, upload, publication, message send, purchase, settings mutation, or other state-changing operation was performed.

## 4. Critical and High-Impact Findings

### AUTH-01 — Login lockout can reject a valid sixth attempt (P0)

**Evidence:** `backend/src/auth/services/auth.service.ts:101-131`.

The Redis attempt counter is incremented and rejected when `attempts > 5` before `bcrypt.compare` validates the supplied password. The counter is deleted only after successful comparison. A user can therefore be locked out on an otherwise-valid sixth attempt. The same block catches Redis errors and explicitly continues without lockout, creating a fail-open path when Redis is unavailable.

**Impact:** authentication reliability, account-access denial, and loss of brute-force protection during Redis failures.

**Required outcome:** fail-closed rate limiting that counts only failed credential attempts, with bounded recovery and tested concurrent behavior.

### AUTH-02 — Suspended or banned accounts are not rejected by JWT authentication (P0)

**Evidence:** `backend/src/auth/strategies/jwt.strategy.ts:25-30`; login flow also does not enforce `account_status`.

`JwtStrategy.validate` reloads the user but checks only existence. It does not reject non-active account statuses. Some downstream services filter inactive users, but this is not a consistent authentication boundary.

**Impact:** revoked/suspended users may retain access wherever route-specific status checks are absent.

### AUTH-03 — Production-unsafe JWT secret fallbacks (P0)

**Evidence:** `backend/src/config/index.ts:20-25`; `backend/src/auth/strategies/jwt.strategy.ts:17-22`; `backend/src/auth/services/auth.service.ts:138-143`.

Missing configured secrets fall back to `change-in-production` in configuration and JWT strategy setup. Token generation adds another fallback, `fallback-secret`, if configuration lookup is empty. Configuration does not fail closed for non-local environments.

**Impact:** predictable or inconsistent token-signing material if misconfigured, including possible access-token verification/signing mismatch.

### AUTH-04 — Email and SMS verification/recovery have no delivery integration (P0)

**Evidence:** `backend/src/auth/services/auth.service.ts:225-240,261-300`; `backend/src/auth/auth.controller.ts:75-111`; repository-wide provider search.

Password reset, email verification, and phone OTP methods generate and store secrets in Redis but never invoke an email or SMS provider. Outside the explicitly gated development response, callers receive only a success message; the user cannot receive the reset link or code. No mail/SMS integration was found in backend source or package configuration.

**Impact:** account recovery and contact verification are nonfunctional in normal environments, while their success responses imply otherwise.

**Required outcome:** provider-backed delivery with auditable job state, retry/rate-limit policy, redacted logs, and end-to-end delivery tests; until then the flows must be disclosed as unavailable.

### AUTH-05 — Refresh-token rotation is not concurrency-safe (P0)

**Evidence:** `backend/src/auth/services/auth.service.ts:167-200`; `backend/src/auth/entities/refresh-token.entity.ts:12-38`.

Refresh-token validity, revocation, and replacement are separate reads/writes without a transaction, row lock, or consumed-token uniqueness invariant. Two concurrent uses of the same refresh token can both pass the initial check and each issue a session. The replay-detection comments therefore do not establish replay safety under concurrency.

**Impact:** stolen refresh tokens can race legitimate rotation and create undetected parallel sessions.

### AUTH-06 — Age and verification semantics are incomplete (P1)

**Evidence:** `backend/src/auth/services/auth.service.ts:55-95,275-285`; `backend/src/users/entities/user.entity.ts:42-76`.

Date of birth is optional and checked only during password registration. OAuth-created users and later account changes are not covered by an age-eligibility policy. Successful email verification also sets `is_verified`, conflating contact verification with a public verified-account badge.

**Impact:** age-gated features can lack authoritative eligibility data, and verification status can be presented misleadingly.

### AUTH-07 — Sensitive user routes use inconsistent frontend authentication guards (P1)

**Evidence:** `apps/user/src/app/App.tsx:64-96`; `apps/user/src/pages/Security.tsx:1-18`; `apps/user/src/pages/PrivacySecurity.tsx:1-27`; `apps/user/src/pages/EditProfile.tsx:81-86,219-230`.

Several account-sensitive routes, including profile editing, security, blocked accounts, appearance/page design, and studio analytics, are not wrapped in `ProtectedRoute`. Some pages add only an auth-modal effect and still render; the security/privacy pages are demo-only. Backend guards remain the actual authorization boundary, so this is not evidence of a backend bypass, but the client route policy and user expectations are inconsistent.

**Impact:** unauthenticated users can reach account-management surfaces and demo controls, and future client-side work may accidentally treat route presence as authorization.

### AUTH-08 — Social login is backend-only; current client handlers do nothing (P1)

**Evidence:** `backend/src/auth/auth.controller.ts:113-127`; `backend/src/auth/services/auth.service.ts:324-400`; `apps/user/src/components/auth/new/LoginForm.tsx:65-67,119-123`; `apps/user/src/components/auth/AuthPanel.tsx:256`.

Backend Google/Facebook token-verification endpoints exist, but the current login form's social handler is empty and the alternate auth panel says social login is coming soon. No end-to-end OAuth browser flow or provider test was established.

**Impact:** visible social-login choices do not provide a working client journey, and backend-only token exchange must not be reported as complete social authentication.

### ADM-01 — Withdrawal administration requires only authentication (P0)

**Evidence:** `backend/src/withdrawals/withdrawals.controller.ts:68-95`.

List, inspect, approve, and reject withdrawal routes use `JwtAuthGuard` without an admin/role guard. Any authenticated consumer account can reach administrative payout operations, subject only to service behavior.

**Impact:** unauthorized financial administration and disclosure of payout data.

### ADM-02 — Admin frontend has no route protection and accepts consumer login (P0)

**Evidence:** `apps/admin/src/App.tsx:46-99`; `apps/admin/src/pages/Login.tsx:14-27`; `backend/src/auth/guards/admin.guard.ts:8-30`.

Admin routes render without route guards. Admin login calls the ordinary `/auth/login` endpoint and accepts any returned consumer user. The backend `AdminGuard` is an environment-configured user-ID allowlist and is used narrowly, not as a complete RBAC system.

**Impact:** staff UI exposure and a false impression of authorization. Backend enforcement remains the decisive boundary and is incomplete.

### ADM-03 — Staff operations are predominantly demo UI without administrative APIs (P2)

**Evidence:** `apps/admin/src/pages/Admin.tsx:16-36,65,82`; `apps/admin/src/pages/ContentModeration.tsx:24-50,118`; `apps/admin/src/pages/ReportsAppeals.tsx:18-41,88`; `apps/admin/src/pages/UserManagement.tsx:1-16`; `apps/admin/src/pages/VideoManagement.tsx:1-10`; `apps/admin/src/pages/AdminPlatformPerformance.tsx:21`; admin controller inventory.

Many staff pages explicitly label their data and actions as demonstration placeholders. No corresponding backend administrative surface was found for user suspension, content takedown, report queues, appeals, RBAC, advertising, CRM, or operational monitoring. The presence of these pages must not be counted as implemented administration.

**Impact:** unsafe content and abusive accounts cannot be handled through a verified staff workflow, and demo metrics can be mistaken for operational evidence.

### PRIV-01 — Pending private-account follows are self-approved on repeat request (P0)

**Evidence:** `backend/src/follows/services/follows.service.ts:54-70`.

If a pending follow already exists, a second follow request changes its status directly to `ACCEPTED`. The target account never approves it.

**Impact:** direct violation of private-account follow approval policy.

### PRIV-02 — Privacy and visibility use fragmented sources of truth (P0)

**Evidence:** `backend/src/users/services/users.service.ts`; privacy update handling in users/profile services; `backend/src/feed/feed.service.ts:69-78`; `backend/src/search/search.service.ts:25-58`; post/comment/interaction services.

- Profile responses return `user.is_private` rather than consistently resolving effective privacy settings.
- Privacy updates do not reliably synchronize `users.is_private`.
- Feed/search/comment/interaction paths do not apply one centralized post/session visibility policy.
- Frontend privacy/security controls are local or demo behavior.

**Impact:** private-account and per-post visibility can be bypassed or displayed inconsistently.

### SEARCH-01 — Search results lack account, privacy, and block authorization filtering (P0)

**Evidence:** `backend/src/search/search.service.ts:25-58`.

The search query returns published captions/content without consistently filtering deleted/non-active accounts, private accounts, follower-only content, blocks, or viewer authorization.

**Impact:** metadata and content discovery can expose material the viewer is not authorized to access.

### FEED-01 — For You omits post-visibility and private-account filtering (P0)

**Evidence:** `backend/src/feed/feed.service.ts:69-78`.

The query filters publication, deletion, account status, and blocks, but not post visibility or private-account eligibility. Redis is used as a write-only cache and followed IDs only support `isFollowing`.

**Impact:** unauthorized feed exposure and cache behavior that does not improve reads.

### INT-01 — Likes, saves, and shares check only post existence (P1)

**Evidence:** `backend/src/posts/services/posts.service.ts:661-756`.

These operations do not enforce publication, visibility, private-account, or block access. Repeated share requests insert repeatedly and inflate counts. No saved-list endpoint was found.

**Impact:** privacy bypass, inaccurate engagement counts, and incomplete saves feature.

### INT-02 — Comment reads and writes do not share a complete visibility policy (P0)

**Evidence:** `backend/src/posts/services/comment.service.ts:45-56,172-224`; `backend/src/posts/dto/post-engagement.dto.ts:40-52`.

`getComments` accepts a viewer ID but loads the post and comments without applying private-account, post-visibility, block, or publication policy. `createComment` checks account status, blocks, private-account follows, and publication, but does not enforce per-post visibility or `who_can_comment`. Authorization is therefore inconsistent between reading and writing.

**Impact:** unauthorized comment disclosure and policy bypass on comment creation.

### INT-03 — Comment likes and replies are not functionally complete (P1)

**Evidence:** `backend/src/posts/services/comment.service.ts:108-154,226-250`; `backend/src/posts/dto/post-engagement.dto.ts:40-52`; `backend/src/posts/controllers/comments.controller.ts`.

Comment DTOs hardcode `likeCount: 0` and `isLiked: false`, and the service notes that the like schema has no comment ID. Reply DTOs require a UUID `parentId`, but the service queries and stores `parseInt(parentId)`, so valid public UUID replies cannot resolve their parent.

**Impact:** missing comment engagement and broken reply behavior.

### MEDIA-01 — Emitted `/api/v1/media/...` URLs have no serving route (P1)

**Evidence:** `backend/src/main.ts:24-43`; post/user/hashtag response construction; `apps/user/src` consumers.

No matching backend controller or static `/api/v1/media/...` route was found. For You uses presigned URLs, but several other response paths emit relative media URLs.

**Impact:** broken avatars, covers, thumbnails, or media on affected paths.

### MEDIA-02 — Media processing buffers complete objects in memory (P0 reliability/security)

**Evidence:** `backend/src/media-processing/media-processing.service.ts:149-199`.

The service reads the complete object stream into a `Buffer[]`, concatenates it, and processes the result in memory. Video processing depends on `ffmpeg`/`ffprobe`; those tools were unavailable locally and thumbnail generation is absent.

**Impact:** memory exhaustion risk for large or repeated objects, provider-dependent failure, and missing deliverable thumbnails.

### MEDIA-03 — Storage bucket CORS allows every origin (P1)

**Evidence:** `backend/src/storage/storage.service.ts:83-95`.

The S3/MinIO CORS configuration uses `AllowedOrigins: ['*']` and allows broad methods/headers.

**Impact:** unnecessarily broad browser access policy. Signed-URL authorization still matters, but wildcard CORS weakens least privilege.

### CHAT-01 — Valid REST message types bypass type-specific logic (P0)

**Evidence:** `backend/src/messaging/dto/messaging.dto.ts:27-32`; `backend/src/messaging/messaging.service.ts:214-239`.

The DTO accepts lowercase values such as `text`, `image`, `video`, and `shared_post`. Service branches test uppercase values such as `TEXT` and `SHARED_POST`. Valid lowercase input can therefore bypass intended type-specific handling.

**Impact:** inconsistent message semantics and possible validation/authorization bypass.

### CHAT-02 — Block and message-permission policy is not enforced on sends (P0)

**Evidence:** `backend/src/messaging/messaging.service.ts:79-108,214-239,415-432,583-590`.

`checkBlock` runs only when a conversation is created or fetched through `createOrGetConversation`. `sendMessage` checks membership but does not re-check blocks. The persisted `who_can_message` setting is updated but never read by conversation creation or send logic.

**Impact:** blocked users can continue through existing conversations, and the recipient’s message-permission setting is not enforced.

### CHAT-03 — Attachment storage keys are trusted without ownership/existence checks (P0)

**Evidence:** message attachment handling in `backend/src/messaging/messaging.service.ts`.

The service accepts client-provided storage keys without proving that the sender owns the object or that it is a valid message attachment.

**Impact:** cross-user object reference, unauthorized attachment disclosure, and invalid-message persistence.

### CHAT-04 — Reactions do not verify conversation membership (P0)

**Evidence:** reaction handling in `backend/src/messaging/messaging.service.ts`.

Reaction operations do not establish that the actor belongs to the target conversation.

**Impact:** unauthorized state changes on other users’ messages.

### CHAT-05 — Read-receipt setting is not persisted/enforced (P1)

**Evidence:** messaging service/settings code.

The read-receipt setting is assigned through `as any` and is not used as an enforced delivery/privacy rule, although a database column exists.

**Impact:** user privacy preference is cosmetic and receipts may be exposed contrary to expectation.

### CHAT-06 — Messaging realtime and frontend integration are incomplete (P2)

**Evidence:** `backend/src/messaging`; `apps/user/src/pages/Messages.tsx`; `apps/user/src/pages/MessageRequests.tsx`.

- REST sends do not emit corresponding Socket.IO events.
- The `/chat` gateway verifies JWT and room membership but does not reload account status; its presence map is process-local and `MessagingModule` configures no Redis adapter.
- The frontend uses eight-second polling, demo users, incompatible field mappings, and sender-ID assumptions.
- Message requests are mocked; `acceptRequest` has no route decorator, and `declineRequest` has no controller route.
- Message-request creation/controller lifecycle is incomplete.
- REST send responses can omit required loaded relations.

**Impact:** delayed/inconsistent conversations and an incomplete production messaging experience.

### NOTIF-01 — Notification delivery is partial (P1)

**Evidence:** `backend/src/notifications`; user notification components.

Backend notification creation is substantive and includes idempotency behavior, but frontend navigation metadata is ignored and message notifications are not generated through the send flow. No push-notification/service-worker implementation was found.

**Impact:** in-app-only, incomplete notification coverage; no verified mobile/background push.

### MOD-01 — User reporting exists, but the moderation lifecycle is not implemented (P2)

**Evidence:** `backend/src/posts/services/posts.service.ts:782-804`; `backend/src/posts/entities/report.entity.ts:13-43`; `backend/src/database/migrations/1700000000010-add-live-moderation.ts`; `apps/user/src/components/ReportDialog.tsx:4-27`; `apps/admin/src/pages/ContentModeration.tsx:24-50,118`.

Post reports can be persisted with a pending status, and LIVE moderation tables exist in a migration. However, the inspected backend has no report queue, assignment, decision, appeal, enforcement, or audit endpoints that use those structures. The reusable user report dialog is explicitly demo-only, and the staff moderation UI uses local mock cases. LIVE migration tables alone are `DOCUMENTED_ONLY`/schema-only evidence, not a working moderation system.

**Impact:** reports do not reach a verifiable review/enforcement workflow; safety and legal response obligations remain unmet.

### LIVE-01 — Direct WHEP/HLS authorization bypasses private/follower checks (P0)

**Evidence:** `backend/src/live/services/live-sessions.service.ts:522-571` and `750-756`.

REST playback calls `assertCanViewSession`, which enforces owner/account/block/private/follower visibility. `authorizeRead` checks only that a stream path exists and the session is active, then allows it.

**Impact:** a known private/follower-only stream path can be consumed directly through MediaMTX-authorized media access without the REST policy.

### LIVE-02 — Participant admission lacks target consent and account-status validation (P0)

**Evidence:** `backend/src/live/services/live-participant.service.ts:24-70,274-279`; `backend/src/live/controllers/live.controller.ts:222-234`; `backend/src/live/dto/participant.dto.ts:3-12`.

The service correctly uses the invited user’s `actor.id` for the participant row; the earlier interpretation that it reused the host row was not supported by the call trace. The actual defects are that a host/co-host/moderator can supply an arbitrary internal user ID and create an active participant without an invitation/acceptance record, and `requireUser` checks only existence—not deleted or suspended/banned status. The DTO also exposes an internal numeric ID as an unconstrained string rather than a stable public identifier.

**Impact:** users can be placed into a LIVE room without consent or while ineligible, and the client/backend identity contract is fragile.

### LIVE-03 — Capacity counts guest rows but not the implicit host (P2)

**Evidence:** participant capacity checks in `backend/src/live/services/live-participant.service.ts` and LIVE session logic.

A maximum of 16 can be interpreted as 16 guest rows plus the host, violating the requested one-host-plus-15-guests topology. There is also no active-participant uniqueness constraint or enforced single-host invariant.

**Impact:** over-capacity rooms, duplicate active participants, and ambiguous host authority.

### LIVE-04 — Multiguest media topology is not implemented (P2)

**Evidence:** user LIVE components, `apps/user/src/features/live/pages/LiveRoomPage.tsx`, MediaMTX integration, and Stage 2C documentation.

- Participant tiles remain avatar-only; no guest `<video>` element or stream binding was found.
- No guest-media publish/subscribe/SFU flow exists.
- No adaptive subscription, simulcast/SVC layer selection, or bitrate adaptation is implemented.
- Layout selection is now real client behavior: `LayoutSelector` supports 2/4/6/9/16, `LiveRoomPage` persists per-user/per-room choices in localStorage, and `ParticipantList` applies CSS grid columns. It is not server-coordinated, cross-device, responsive-media verified, or browser tested; current typecheck also fails.
- Host/co-host/moderator invite, remove, media-state, and role controls call backend APIs and are permission-gated in the client. The invite operation still directly creates an active participant without target acceptance/consent.
- Audience is not separated from an authoritative participant media graph.
- No LIVE reactions, battles, games, scheduling, guest self-leave, or multi-guest audio/video flow was found.
- Stage 2C.3 remains documentation-only and explicitly acknowledges that snapshot provenance cannot reject stale cross-connection snapshots.
- Phase 2C.7 reports agree that browser scenarios were not executed; the prepared three-browser harness covers only one publisher plus two viewers, not three publishers or 16-person capacity.
- `docs/live-multiguest/PHASE_2C_7_ACCOUNT_SETUP_FINAL_CORRECTION_REPORT.md:243-299` records that account setup, registration, browser launch, harness execution, scenarios A–F, and real Socket.IO participant events were not tested. Current publisher/viewer pages now emit `participant:room.join`, but the harness still has authentication, per-role gate, lifecycle, token-distribution, and cleanup defects described in HARNESS-02.

**Impact:** the requested 2/4/6/9/16 participant video experience is not a verified capability.

### LIVE-05 — Multi-node media routing/failover is incomplete (P2)

**Evidence:** LIVE/MediaMTX node assignment, gateway/adapters, infrastructure manifests.

Redis Socket.IO adapter support exists, but MediaMTX node assignment does not route clients to node-specific endpoints or provide failover. Kubernetes media services are internal ClusterIP, MediaMTX is single-replica, Terraform is scaffolding, and production overlays are incomplete.

**Impact:** horizontal realtime scale and media-node resilience are not production-proven.

### LIVE-06 — TURN, recovery, and process-local state remain incomplete (P2)

**Evidence:** `apps/user/src/features/live/webrtc/webrtc-player.ts:216-234`; `infrastructure/docker-compose.yml:103-125`; `infrastructure/.env.example:50-62`; backend rate-limit/recovery services.

TURN configuration is a local coturn placeholder with static credentials; no ephemeral credential service or Kubernetes TURN service was found. `checkWhepRestartSupport()` returns `false`, so player recovery takes the full-reconnect path despite ICE-restart code existing. Some termination/recovery/rate-limit state remains process-local despite Redis realtime support.

**Impact:** restrictive-network failures, inconsistent recovery across instances, and unreliable enforcement.

### PAY-01 — Payment is marked successful before wallet credit (P0)

**Evidence:** `backend/src/wallet/payment.service.ts:67-109`; positive wallet transaction implementation at `backend/src/wallet/wallet.service.ts:157-209`.

The payment service transitions the order to `SUCCESS` before calling `creditWalletForOrder`. Wallet credit itself is correctly transactional and uses locks plus a ledger entry, but it is a separate transaction. A crash or failure between these steps leaves a successful order uncredited.

**Impact:** purchased coins can be lost until a retry path happens to repair the order.

### PAY-02 — eSewa callback URL has no registered controller route (P1)

**Evidence:** `backend/src/wallet/payment.service.ts:42-64`; wallet controller/module registration.

The generated success URL targets `/api/v1/wallet/purchases/:id/esewa/callback`, but no matching callback route is registered. `handleEsewaCallback` exists only as an unregistered service method.

**Impact:** eSewa return/callback flow cannot complete as designed.

### PAY-03 — eSewa verification arguments are incorrect (P0)

**Evidence:** `backend/src/wallet/payment.service.ts:90-109`; eSewa service signature.

`verifyStatus(productCode, totalAmount, transactionUuid)` expects the merchant product code first, but the call supplies the order/provider reference as the first argument.

**Impact:** verification can fail or target the wrong provider semantics; server-side payment proof is unreliable.

### PAY-04 — Purchase idempotency has duplicate-order and concurrency races (P0)

**Evidence:** payment purchase-intent creation and frontend recharge client.

- Normal recharge can create two orders.
- The frontend generates a new idempotency key per attempt.
- Backend idempotency-key insertion uses read-then-insert without handling a concurrent unique-key race.

**Impact:** duplicate payment obligations, ambiguous provider callbacks, and unreliable retry behavior.

### PAY-05 — Provider calls have no explicit timeout (P1)

**Evidence:** eSewa/Khalti clients in `backend/src/wallet` and payment orchestration.

Outbound verification and provider requests lack explicit bounded timeouts.

**Impact:** stalled requests, resource retention, and poor failure isolation.

### PAY-06 — Refunds, chargebacks, reconciliation, and payout execution are incomplete (P3)

**Evidence:** wallet/payment/withdrawal/reconciliation services and admin pages.

- No refund/chargeback workflow was found.
- Reconciliation returns an empty successful baseline.
- Admin reconciliation is a heading-only placeholder.
- Withdrawal creation/transitions are not transactional, do not reserve earnings, and lack robust idempotency.
- Automated payout execution is not implemented; payout method claims remain unverified.
- CSV export lacks proper escaping.

**Impact:** finance operations cannot safely close the payment-to-payout lifecycle.

### EARN-01 — Creator earnings remain policy-gated at zero (P3)

**Evidence:** earnings services/entities and business policy documents.

Revenue share remains `pending_approval`. `ingestSource()` has no caller, performs separate writes, and payable earnings are hardcoded to zero. This is an explicit unresolved policy, not evidence of a hidden payout implementation.

### GIFT-01 — Gift catalog exists; stream gift sending does not (P2)

**Evidence:** `backend/src/gifts/gifts.module.ts:7-14`; `apps/user/src/pages/GiftCatalog.tsx:265`.

Only catalog listing is registered. No gift-send controller/service uses `GiftSend`. The UI states that gift sending from stream sessions is currently unavailable.

### REC-01 — For You is chronological, not personalized (P4)

**Evidence:** `backend/src/feed/feed.service.ts`; frontend demo feed at `apps/user/src/pages/Feed.tsx:53-80,109`.

The backend For You query is chronological and lacks the documented watch-time, completion, replay, negative-feedback, diversity, cold-start, and ranking pipeline. The frontend installs demo posts and `/assets/demo.mp4` in both feed modes.

### EXPLORE-01 — Explore authorization, ranking, pagination, and contracts are incomplete (P1)

**Evidence:** `backend/src/explore/explore.service.ts`; `apps/user/src/pages/Explore.tsx` and related API types.

- Active `ExploreService` omits private-account/post-visibility filtering.
- Ranking uses likes/comments/views rather than the richer documented signals.
- Cursor behavior is unstable.
- “Popular creators” are newest public accounts with `followersCount: 0`.
- Frontend and backend response names differ (`featured`, `trendingVideos` versus `trendingPosts`, etc.).
- The 12 Explore tests in the passing standard `npm --prefix backend test` run exercise the unused legacy `TrendingService`. A separate `backend/test/explore.verify.ts` targets active `ExploreService`, but it was not successfully executed in this audit because the direct Vitest startup failed.

### UPLOAD-01 — Draft/publish UI reports success inaccurately (P1)

**Evidence:** `apps/user/src/hooks/useVideoUpload.ts:418-529`; `apps/user/src/pages/Upload.tsx:241-247`.

A real draft, presigned upload, processing poll, metadata update, and publish flow exists. However, “Save draft” creates only metadata and retry can initialize another media record. Comment/share/download settings are not sent to the backend DTO. After a metadata-only draft save, the page displays “Video published.”

**Impact:** creators are told content is published when it may not be, and settings are silently dropped.

### EDIT-01 — Edit Post is local-only and currently breaks typecheck (P1)

**Evidence:** `apps/user/src/pages/EditPost.tsx:1-25,83-103,126-133`.

The page depends entirely on `location.state`, makes no API calls, saves blob URLs to localStorage, uses `everyone` where the backend expects `public | followers_only | private`, and references `EmptyState` without importing it. Upload does not navigate to this editor, and its draft key is not consumed by Upload.

### BUILD-01 — Current user frontend typecheck fails (P0 release gate)

**Observed errors include:**

- `apps/user/src/components/auth/new/AuthBackground.tsx:6`: unused `FormStarIcon`.
- `apps/user/src/components/upload/VideoDropzone.tsx:150,176,185`: button handler type mismatch.
- `apps/user/src/features/live/api/liveApi.ts:6,125,129`: `LiveParticipantRole` is used but not imported; `LiveLayout` is unused.
- `apps/user/src/features/live/pages/LiveRoomPage.tsx:16,136-141`: `applyRolePatch` is called but not imported.
- `apps/user/src/features/live/pages/LiveRoomPage.tsx:147`: socket `newRole: string` is not assignable to `LiveParticipantRole | undefined`; the payload type is declared at `apps/user/src/features/live/hooks/useLiveSocket.ts:41-44`.
- `apps/user/src/features/live/components/LayoutSelector.tsx:4`, `ParticipantList.tsx:3`, `ParticipantTile.tsx:4`: unresolved `../../types/live.types`.
- `apps/user/src/features/live/components/ParticipantList.tsx:68`: media-state shape mismatch.
- `apps/user/src/features/live/pages/LiveRoomPage.tsx:3,8,143,176,180`: unused imports/variables remain.
- `apps/user/src/pages/AppearanceSettings.tsx`: extensive missing imports/identifiers.
- Additional unused imports in `Guidelines.tsx`, `Hashtag.tsx`, `Messages.tsx`, `Settings.tsx`, and `TransactionHistory.tsx`.

**Impact:** historical “frontend build PASS” statements are not current evidence. A production build gate must pass from the current tree.

### DOC-01 — Documentation overstates current readiness and contains obsolete baselines (P2 governance)

**Evidence:**

- `README.md:74-82,180` presents broad areas as working/implemented without consistently qualifying end-to-end readiness.
- `docs/quality/QUALITY_STATUS.md:12,43-45` claims current frontend/backend/admin builds PASS; current user typecheck contradicts the frontend claim.
- `README.md:186-198` correctly lists major limitations but incorrectly says no Socket.IO Redis adapter exists; the dependency/module is present.
- `docs/architecture/TIKNP_ARCHITECTURE_BLUEPRINT.md:57-59` says implementation has not started and no code exists; it also specifies Flutter/Dart clients. The repository is a React/NestJS implementation.
- `docs/requirements/TIKNP_REQUIREMENTS_SPECIFICATION.md:35-61` is a pre-implementation requirement baseline, not verified current capability.
- Earlier Stage 2C.3 preflight/checklist documents contain the retracted `connectionGenerationRef` design. `docs/live-multiguest/PHASE_2C_3_ARCHITECTURE_CORRECTION_REPORT.md` supersedes that claim.
- `docs/live-multiguest/PHASE_2C_6_IMPLEMENTATION_REPORT.md` and `docs/live-multiguest/PHASE_2C_FINAL_APPROVAL_GATE.md:13,68` claim 277 passing tests and zero new TypeScript errors. The test count is confirmed, but current `npx tsc -b` fails with LIVE role-change import/type errors.
- Phase 2C.7 environment reports contradict each other: the Browser Verification Report says Docker/services are stopped or unreachable, while the Environment Audit/Recovery reports say the four core services are healthy. All agree browser scenarios were not executed.
- `docs/live-multiguest/PHASE_2C_7_ACCOUNT_SETUP_PREFLIGHT_REPORT.md` describes the original account-setup approach; `PHASE_2C_7_ACCOUNT_SETUP_SECURITY_CORRECTION_REPORT.md` retracts its unsafe credential/token output and duplicate-login fallback. The unsafe script remains present, so the correction is not a completed remediation.
- `PHASE_2C_7_FINAL_HARNESS_SECURITY_AND_VERIFICATION_CORRECTION_REPORT.md` calls the earlier corrections complete, and `PHASE_2C_7_AUDIT_FINDINGS_CORRECTION_REPORT.md` marks join/gate/error/CDP findings PASS. `PHASE_2C_7_FINAL_PASS_AND_CLEANUP_GATE_AUDIT.md` then finds cleanup is not a PASS condition, CDP/leave/end coverage is incomplete, and snapshot field transformation is only partial. The later findings-correction, re-audit, two-findings correction, and final approval documents correctly identify several targeted changes but incorrectly conclude that the full chain passes: current source still cannot authenticate protected calls, compare redacted snapshot IDs, order viewer startup correctly, prove received media, or persist cleanup before PASS. Current source and executable evidence govern over all of these point-in-time reports.
- `docs/live-multiguest/PHASE_2C_FINAL_APPROVAL_GATE.md` retains stale environment-blocker wording in its summary despite later recovery sections.

**Impact:** reviewers and implementers can mistake requirements, historical verification, and current code for the same evidence class.

### DOC-02 — Phase 2C.7 documentation exposes credentials (P0 security hygiene)

**Evidence:** `docs/live-multiguest/PHASE_2C_7_BROWSER_ENVIRONMENT_AUDIT.md:141`; `docs/live-multiguest/PHASE_2C_7_THREE_BROWSER_HARNESS_REPORT.md:74`.

The documents contain a literal local Redis credential and repeated hardcoded test-credential information. Values are intentionally not reproduced in this audit. Local/test scope reduces but does not eliminate the risk of reuse, accidental publication, or normalization of insecure reporting practice.

**Impact:** credential disclosure and unreliable secret-handling culture; any still-valid shared credential remains exposed until rotated.

**Required outcome:** rotate any still-valid credential, redact current and historical reports without copying values into tickets or audit output, use named placeholders, and add automated secret scanning for documentation and generated evidence.

### HARNESS-01 — Account setup and older harness scripts leak credentials or tokens (P0 security hygiene)

**Evidence:** `tools/stage2-2-harness/setup-test-accounts.ps1:34-40,57-60,81-86,131-149,156-165`; `tools/stage2-2-harness/test-whip.mjs:2`; `tools/stage2-2-harness/test-ice-restart.mjs:2`; `tools/stage2-2-harness/run-stage4-recovery-browser.mjs:18-19`; safer replacement at `tools/stage2-2-harness/setup-test-accounts-secure.ps1:25-52,144-216`.

The preserved `setup-test-accounts.ps1` prints generated passwords, registration passwords, login access tokens, and shell-compatible credential assignments. It also accepts an arbitrary `API_BASE` and falls through from duplicate registration to login against an existing account. The safer replacement prompts with `SecureString`, restricts requests to localhost, aborts on duplicates, and does not print passwords or tokens, but it has only been syntax-verified. Older harness scripts still contain literal test credentials. No credential values are reproduced in this audit.

**Impact:** accidental log/shell-history disclosure, credential reuse, token exposure, unintended existing-account access, and inability to trust harness output as a secure release gate.

**Required outcome:** rotate exposed credentials, retire the unsafe script and hardcoded harness credentials after the safer replacement passes no-secret-output, duplicate-abort, local-endpoint, account-registration, and harness tests; scan source/docs/evidence without printing matched values; execute the real harness with `participant:room.join` and media assertions before claiming verification.

### HARNESS-02 — Current three-browser harness cannot produce trustworthy verification (P0 release gate)

**Evidence:** `tools/stage2-2-harness/run-3-browser.mjs:86-98,179-224,304-325,328-476,481-500,503-541,543-579`; `tools/stage2-2-harness/publisher.html:8-25,29-35,63-90,126-135`; `tools/stage2-2-harness/viewer.html:9-26,30-34,36-62,64-90,126-134`; `tools/stage2-2-harness/harness-server.mjs:14,61-80`; `docs/live-multiguest/PHASE_2C_7_FINAL_HARNESS_FINDINGS_CORRECTION_REPORT.md:22-182`; `docs/live-multiguest/PHASE_2C_7_FINAL_INDEPENDENT_APPROVAL_AUDIT.md:26-149`.

Current source confirms several targeted corrections but still cannot produce trustworthy verification:

- The API helper still replaces every supplied bearer token with the literal redacted placeholder (`run-3-browser.mjs:86-98`), so protected session operations cannot authenticate. The later approval document's security PASS for this header is incorrect: redaction is not authentication.
- Guest browser configs receive the host publish token (`run-3-browser.mjs:305-308`) even though viewers only need WHEP read access. The one-time config flag is assigned but never enforced (`harness-server.mjs:61-71`).
- Both pages emit `participant:room.join` and log `participant_room_join_emitted`; the runner populates per-role gate state. Snapshot logs now preserve `participants` and `activeParticipantCount`, and structural validation was added (`run-3-browser.mjs:357-376`). These are source improvements, not runtime proof.
- Both page loggers still redact top-level `sessionId` before `/result` (`publisher.html:8-25`; `viewer.html:9-26`). The server does not restore it. Consequently `entry.sessionId !== sessionId` always throws (`run-3-browser.mjs:358-362`), contrary to the final approval audit.
- All browsers launch before host WHIP/LIVE verification and guest REST join (`run-3-browser.mjs:310-326`). Viewer WHEP starts during page load (`viewer.html:36-62`), so playback can be attempted while the session is not joinable; later success polling cannot establish the required ordering.
- WHEP success is an HTTP/SDP result, not proof of received tracks or increasing media bytes. Viewer track and stats events exist (`viewer.html:43,126-134`), but the runner does not require them. MediaMTX and Redis end state are collected but not asserted; they are explicitly marked `NOT_TESTED` (`run-3-browser.mjs:443-491,529-540`).
- Guest leave and initial session-end failures now throw (`run-3-browser.mjs:458-477`). The repeated-end result is only logged and its HTTP success is not required (`run-3-browser.mjs:481-484`).
- CDP now rejects a missing handler, JavaScript exception, and explicit `false` (`run-3-browser.mjs:179-224`). It connects to the browser-level WebSocket without selecting the harness page target, and its success means invocation, not proof that all tracks/sockets/resources stopped.
- `allCleanupPass` was added to the PASS expression, but it is evaluated before the `finally` block assigns `evidence.browserCleanup` (`run-3-browser.mjs:524-528,556-579`). Therefore the normal success path always computes `allCleanupPass === false` and exits 2. Cleanup also occurs after the evidence file is written and is never persisted; the catch/failure evidence is likewise written before cleanup.
- `waitFor()` ignores the `fatal` flag returned for recorded WHIP/WHEP failures (`run-3-browser.mjs:100-109,387-393,423-439`), so explicit media failures are reported as timeouts rather than their actual category.
- The approval audit's lifecycle-order claim is contradicted by the early browser launch/page-load WHEP. Its statement that cleanup is persisted before final PASS is contradicted by source order. Its tokenless direct-media approval also does not address the separately documented privacy bypass.

The final correction, re-audit, two-findings correction, and final approval documents are partly accurate about snapshot field names, leave/end throws, CDP false-result handling, and `NOT_TESTED` labels. Their aggregate PASS/approval conclusions are not supported by current source or runtime evidence. No account, browser, or harness execution occurred.

**Impact:** deterministic false negatives, potentially false-positive evidence on other paths, premature media requests, publish-token overexposure, unusable snapshot provenance, and release evidence that omits cleanup.

**Required outcome:** send the real bearer token only in memory while redacting logs; give viewers read-only configs and enforce one-time role retrieval; preserve snapshot comparison data separately from persisted redacted evidence; sequence host WHIP/LIVE verification and guest REST join before viewer WHEP; require per-role join/snapshot/track/increasing-byte evidence; assert lifecycle/state results and fail immediately on recorded fatal events; select the correct CDP page target; verify cleanup completion; persist post-cleanup evidence on both success and failure; and require that persisted cleanup for PASS.

## 5. Positive Controls Observed

The audit also identified meaningful implementation that should be preserved:

- **Wallet credit transaction:** `backend/src/wallet/wallet.service.ts:157-209` uses a database transaction with pessimistic ordering/wallet locks and append-only ledger insertion. The defect is payment orchestration around it, not the isolated credit primitive.
- **REST LIVE visibility:** `backend/src/live/services/live-sessions.service.ts:522-571` has a substantive `assertCanViewSession` check. The direct-media path needs to reuse equivalent policy.
- **Backend authentication/session features:** registration, login, hashed refresh-token storage, rotation intent, logout, bcrypt password hashing, JWT validation, and Redis lockout infrastructure exist, subject to the defects above.
- **Upload orchestration:** `apps/user/src/hooks/useVideoUpload.ts:418-529` has real draft creation, presigned upload, processing polling, metadata update, and publish calls.
- **Notification persistence:** backend notification creation has idempotent behavior and database persistence.
- **Database breadth:** 45 entities and 23 migrations cover a substantial relational domain rather than a demo-only schema.
- **Redis Socket.IO support:** adapter dependency and module integration exist. This contradicts the README’s “no adapter” limitation and should be retained while process-local state is corrected.
- **LIVE historical proof:** Stage 2.2 reports 21/21 browser E2E steps and Stage 3 reports 25/25 WebRTC core tests. These remain historical evidence; Stage 4 is explicitly not approved.
- **Current LIVE client controls:** `apps/user/src/features/live/components/ParticipantList.tsx:48-110,128-190` wires invite/remove/media/role operations to backend APIs and gates controls by participant role; `apps/user/src/features/live/pages/LiveRoomPage.tsx:72-82` and `apps/user/src/features/live/utils/liveLayoutPreference.ts` provide real per-user/per-room local layout persistence. These are useful foundations, not multiguest media verification.
- **Current user unit suite:** the final `node --test test/*.test.ts` run passed 277 tests in 59 suites, including layout, invitation, permission, snapshot, and supplemental checks. It does not replace browser/media E2E.
- **Safer account-setup source:** `tools/stage2-2-harness/setup-test-accounts-secure.ps1` demonstrates localhost-only requests, hidden password prompts, duplicate abort, and no password/token output. It is a useful replacement foundation, not executed verification.
- **Participant room-join source:** both `publisher.html` and `viewer.html` now connect to `/live` with JWT auth and emit `participant:room.join`; the backend contract supports snapshot acknowledgement. The harness evidence gates and runtime behavior remain defective/unverified.

## 6. Major Feature Absence or Non-Verification

The following were not found as current production capabilities, or could not be verified:

- Account deletion API; settings explicitly disclose it is not wired.
- Production email delivery for password reset and email verification, and SMS delivery for phone OTP.
- End-to-end social-login browser flow; backend provider-token verification exists but current client handlers are no-ops/coming-soon.
- Two-factor authentication/TOTP.
- Push notifications or a service worker.
- PWA manifest/offline application shell.
- Native Android/iOS project directories.
- i18n framework, locale catalogs, or verified Nepali/English localization; strings are hardcoded.
- Comprehensive accessibility verification. ARIA, tabindex, and reduced-motion usage exist, but no end-to-end accessibility result was established.
- Global API rate limiting. LIVE has `SimpleRateLimitGuard`; auth has Redis lockout; coverage is not global.
- Production media thumbnails and cover-image delivery.
- Saved-post listing.
- Real music licensing, sound attribution, commercial-use clearance, or sound library operations.
- E2EE messaging. Requirements describe it, but current messaging source does not establish an E2EE protocol or key lifecycle.
- Payment sandbox execution, webhook signature validation, refund/chargeback handling, or automated payout execution.
- 100,000-viewer capacity proof.
- Kubernetes/Terraform production validation, backup restore, or disaster-recovery exercise.
- Real Socket.IO browser reconnection/snapshot ordering proof for Stage 2C.3.
- Commerce, advertising, subscriptions, affiliate operations, games, battles, or AI-assisted creation as implemented features.
- A working staff moderation/report/appeal/enforcement lifecycle; post report persistence and LIVE schema scaffolding do not establish one.
- Verified production legal/licensing/privacy compliance for Nepal.

“Not found” means absent from the inspected implementation surface; it is not a claim about future plans or external systems not present in this repository.

## 7. Documentation Claims Requiring Correction

| Claim | Current evidence | Audit classification |
|---|---|---|
| “Builds PASS” for frontend/admin/backend | Backend/admin typecheck pass; user typecheck fails; builds not rerun | Stale/contradictory for frontend |
| Broad README feature list is “working/implemented” | Many routes/components exist, but several core journeys are demo, partial, or broken | Overstated readiness |
| No Socket.IO Redis adapter | Adapter dependency/module exists | Incorrect |
| No implementation exists | Substantial React/NestJS code and migrations exist | Obsolete architecture baseline |
| Flutter/Dart clients | Current clients are React 19/Vite | Superseded technology direction |
| `connectionGenerationRef` rejects stale snapshots | Snapshot has no provenance; same Socket.IO object reconnects | Retracted design |
| Emit `participant:snapshot.request` after join | Join already auto-emits snapshot; explicit request duplicates it | Removed from Stage 2C.3 |
| Payments production-ready | Sandbox untested; callback/verification/idempotency defects | Not production-ready |
| Gifts complete | Catalog only; stream send unavailable | Partial/backend catalog only |
| LIVE Stage 4 approved | Stage 4.2 not approved; A/I untested; blockers remain | Not approved |
| Phase 2C.6 introduced zero new TypeScript errors | 277 tests pass, but current typecheck fails on LIVE role-change imports/types | Contradictory |
| Phase 2C.7 Docker/services unavailable | Recovery/environment reports and current audit observed four core services healthy; MinIO absent | Point-in-time contradiction |
| Phase 2C.7 browser/capacity verified | Zero browser scenarios executed; harness is one publisher plus two viewers; room join is emitted, but bearer authentication, least privilege, startup order, snapshot comparison, media proof, and persisted cleanup/PASS ordering remain defective | Not tested; harness not approved |
| Documentation contains no sensitive values | Phase 2C.7 reports contain literal local/test credential information; values omitted here | Rotate/redact/scan |
| Secure account setup is ready | Safer script exists but is syntax-only; unsafe script still prints passwords/tokens and falls back to existing-account login | Security correction incomplete |
| Final harness corrections and audit chain are complete | Join logging, per-role gates, snapshot field preservation/structural validation, leave/end throws, CDP false-result handling, and `NOT_TESTED` labels were corrected; bearer authentication, least privilege, startup order, snapshot comparison, track/byte proof, and post-cleanup persisted PASS evidence remain defective | Final approval contradicted by current source; runtime not approved |

Detailed cleanup actions are in [Documentation Cleanup Plan](TIKNP_DOCUMENTATION_CLEANUP_PLAN.md). No pre-existing documentation outside `docs/audit/` was modified by this audit; concurrent changes from other work were incorporated as evidence.

## 8. Risk Assessment

### 8.1 Highest-risk architecture issues

1. **Authorization is route-dependent rather than centralized.** Private content, sessions, messages, search, interactions, and direct media each apply different checks.
2. **Admin authorization is not a real role model.** Consumer JWTs can reach staff operations and withdrawal administration, while most moderation/admin workflows are demo-only.
3. **Account recovery and contact verification have no delivery channel.** Reset links and OTPs are stored but not sent in normal environments; refresh rotation is also not concurrency-safe.
4. **Payment state and wallet state are separate transactions.** Success can be recorded without credit.
5. **LIVE media authorization is weaker than REST authorization.** Direct media paths bypass private/follower policy.
6. **Participant admission lacks target consent and account-status validation.** Authorized staff/hosts can insert arbitrary or ineligible users into a room.
7. **The frontend build is currently red.** This blocks a trustworthy release baseline and obscures whether runtime bundles match source.
8. **Multiguest is control-plane/UI scaffolding, not a verified media topology.** No SFU/adaptive subscriptions or 16-person runtime proof exists.
9. **Privacy state is fragmented.** `users.is_private`, privacy settings, post visibility, and per-route checks can disagree.
10. **Realtime state is split between Redis and process memory.** Multi-instance correctness and enforcement are incomplete.
11. **Historical documentation is more optimistic than current source.** Decision-makers can overestimate maturity.
12. **Credential hygiene is not enforced in documentation or harness tooling.** Phase 2C.7 reports expose local/test credential information, the preserved setup script prints passwords/access tokens, guest configs receive the host publish token, and no documentation/source secret-scanning gate was found.
13. **Verification tooling and approval reports can mislead release decisions.** The current harness cannot authenticate protected calls, gives viewers the host publish token, starts WHEP before LIVE/join, loses snapshot IDs before comparison, lacks required track/byte assertions, and evaluates cleanup before the `finally` block while persisting evidence before cleanup. The resulting normal success path always exits 2, yet the final approval report declares the chain PASS; neither static approval nor this harness is runtime proof.

### 8.2 Production-readiness conclusion

TikNP has a substantial modular monolith, relational schema, real upload orchestration, transactional wallet primitive, realtime foundations, and a web admin/user surface. It is **not production-ready** on current evidence. P0 defects must be closed before feature expansion or public launch. LIVE Stage 4, payments, payouts, messaging privacy, and current frontend compilation remain explicit gates.

## 9. Evidence Limitations

- No application code, schemas, migrations, configuration, environment, infrastructure, or package files were changed by this audit. Only the eight `docs/audit/` reports were created or updated.
- Concurrent multiguest frontend/harness edits and seventeen new Phase 2C/2C.7 reports appeared during the audit; the latest correction/re-audit/approval chain was re-inspected against current source and the reports were reconciled to that point-in-time state.
- Credential values found in Phase 2C.7 reports or older harness scripts are not reproduced in this audit. The safer account-setup script was syntax-checked, not executed; no accounts or browser harness scenarios were created by this audit. Current pages emit/log room join and per-role runner gates were corrected, but snapshot/media/cleanup proof remains absent; earlier audits are partly stale and current harness source governs.
- No packages were installed.
- No destructive operation was performed.
- Browser checks were read-only; pre-existing authenticated state limited authorization conclusions.
- Local database health does not prove production migration correctness or backup restoration.
- Mock/unit tests do not establish real provider, browser, WebRTC, or multi-node behavior.
- Payment sandbox credentials were unavailable and no external payment call was made.
- TikTok public availability is documented separately in [TikTok Public Feature Catalog](TIKTOK_PUBLIC_FEATURE_CATALOG.md); absence from TikTok is not treated as a TikNP defect unless it is an explicit TikNP requirement.
- Nepal legal/payment findings are recorded separately in the gap analysis and roadmap; this audit does not invent provider availability, licensing, tax, KYC, or regulatory approval.

## 10. Audit Completion Criteria for This Report

- [x] Current source inspected by domain.
- [x] Automated tests/typechecks executed where possible without changing the repository.
- [x] Local runtime and read-only browser evidence recorded.
- [x] Critical defects separated from missing features and non-verification.
- [x] Positive controls recorded to avoid one-sided conclusions.
- [x] Historical documentation distinguished from current source.
- [x] No source/configuration/schema/package changes performed.
- [x] Unverified areas explicitly identified.
- [ ] Final cross-report feature/status totals verified after matrix generation.
- [ ] Final repository fingerprint and audit-file-only delta verified.

The final two items are completion checks for the overall audit, not claims that implementation defects are resolved.
