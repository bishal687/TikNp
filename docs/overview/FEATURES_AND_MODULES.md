# TikNP Features and Modules

## Table of Contents

1. [Purpose and Status Convention](#1-purpose-and-status-convention)
2. [Backend Module Inventory](#2-backend-module-inventory)
3. [Frontend Surface Inventory (apps/user and apps/admin)](#3-frontend-surface-inventory)
4. [Feature-to-Module Mapping (Integration Matrix)](#4-feature-to-module-mapping-integration-matrix)
5. [LIVE Current State](#5-live-current-state)
6. [Current Status vs Planned](#6-current-status-vs-planned)
7. [Related Documents](#7-related-documents)

---

## 1. Purpose and Status Convention

This document consolidates the feature/module inventory for TikNP with honest status labels:

- **Implemented** — code present and (where claimed) build/typecheck passing; does NOT imply production-ready or runtime-verified.
- **Partial** — code present but incomplete, stubbed, or not end-to-end verified.
- **Planned** — specified in requirements/architecture; no implementation claimed.
- **Not implemented** — explicitly absent or marked NOT IMPLEMENTED in sources.

Convention: **implemented ≠ production-ready**; **code-reviewed/build-passing ≠ runtime-verified**; **sandbox ≠ production**.

Sources: `docs/architecture/TIKNP_ARCHITECTURE_BLUEPRINT.md` (§7, draft 2026-10-29), `docs/integration/TIKNP_FRONTEND_BACKEND_INTEGRATION_MATRIX.md` (2026-11-15), `docs/live/TIKNP_LIVE_COMPLETE_DESIGN_AUDIT.md` (2026-11-27), `docs/live-mediamtx/13_IMPLEMENTATION_ROADMAP.md` (2026-11-14).

---

## 2. Backend Module Inventory

Per the architecture blueprint (§7, draft 2026-10-29), the planned NestJS modular backend modules are:

Auth, Users/Profiles, Content/Publishing, Feed/Recommendation, Social, Live, Wallet/Coins, Gifts, Payments, Payouts, Messaging, Notifications, Moderation, Admin, Audit, Search/Discovery.

Each module owns its domain logic, DTOs, and persistence access via repositories. Cross-module calls go through exported services, not direct DB access.

**Implementation status of backend modules:** `docs/backend/FEATURE_STATUS.md` and `docs/backend/API_INVENTORY.md` are placeholders stating "Backend project not present in this workspace." Per-module implementation status is therefore **NOT VERIFIED**. The integration matrix (2026-11-15) references actual backend modules (auth/*, feed/*, posts/*, users/*, follows/*, explore/*, search/*, hashtags/*, storage/*, media-processing/*, messaging/*, notifications/*, wallet/*, gifts/*, earnings/*, live/*, mediamtx/*) but marks all features PARTIALLY IMPLEMENTED / NOT TESTED.

---

## 3. Frontend Surface Inventory (apps/user and apps/admin)

### 3.1 apps/user (user-facing React application)

| Surface | Key files / routes | Status | Notes |
|---|---|---|---|
| Auth | `src/pages/Auth.tsx`, `contexts/AuthContext.tsx`, `services/api.ts` | PARTIAL | /auth/register, /auth/login, /auth/forgot-password, /auth/reset-password seen in FE. OAuth/refresh/CSRF/protected-route coverage requires deeper audit & tests. |
| Home / For You feed | `src/pages/Feed.tsx` | PARTIAL | /feed/for-you, /posts/:id/view, like/save/share/follow endpoints used in FE. E2E persistence/auth/state NOT TESTED. |
| Following feed/list | `Feed.tsx` (following mode), `FollowingList.tsx` | PARTIAL | /feed/following. Real API integration present in FE; NOT TESTED. |
| Profiles / follow graph | `Profile.tsx`, `EditProfile.tsx`, `Followers.tsx`, `FollowingList.tsx` | PARTIAL | user/profile/follow endpoints (audit pending). Full contract/authorization audit pending. |
| Posts/comments/likes/saves | `Comments.tsx`, `VideoDetail.tsx`, feed interactions | PARTIAL | Duplicate/idempotency/auth rules need verification. |
| Explore/search/hashtags | `Explore.tsx`, `Search.tsx`, `Hashtag.tsx` | PARTIAL | /explore seen; search endpoints pending. Debounce/rate-limit/privacy filtering verification pending. |
| Upload/media | `Upload.tsx`, `EditPost.tsx` | PARTIAL | upload/media/post-create endpoints (audit pending). S3-compatible flow, validation/progress/status NOT TESTED. |
| Messaging (1:1) | `Messages.tsx`, `MessageRequests.tsx` | PARTIAL | conversation/message REST; WS events message:new, read/typing/presence (seen). Auth/reconnect/pagination/authorization NOT TESTED. |
| Notifications | `Notifications.tsx` | PARTIAL | notifications list/unread/read endpoints. LIVE/creator events and real-time delivery gaps. |
| Wallet/coins/payments | `Wallet.tsx`, recharge/payment/tx pages, `services/wallet.ts` | PARTIAL | /wallet, packages/transactions, payment initiate/verify; /creator/earnings/summary. Sandbox/provider config and idempotent verification NOT TESTED; UI coin-balance focused. |
| Creator earnings/dashboard | `Earnings.tsx`, `Studio.tsx`, analytics pages | PARTIAL | earnings summary/transactions. Revenue allocation policy pending (`pending_policy`) — BLOCKED for payable split claims. |
| LIVE | `src/features/live/*` (see §5) | PARTIAL / NOT TESTED | P3-P6 partial; P7 realtime social/gifts/moderation incomplete. |
| Settings/privacy/security/admin/support | many pages under `src/pages/*` | PARTIAL / UNKNOWN | Large surface; many may be UI/mock or partial — requires page-by-page audit. |

### 3.2 apps/admin (administration React application)

| Surface | Status | Notes |
|---|---|---|
| Admin pages | PARTIAL / UNKNOWN | `docs/live/TIKNP_LIVE_COMPLETE_DESIGN_AUDIT.md` (2026-11-27): Admin app has no Live-specific pages. Non-LIVE admin surfaces not fully audited. |
| Admin nav/logout/login | Fixed (upgrade plan) | `docs/design/UPGRADE_PLAN.md`: fixed `apps/admin` nav/logout/login paths to match router base. Remaining: admin role guards, doc updates. |

---

## 4. Feature-to-Module Mapping (Integration Matrix)

Per `docs/integration/TIKNP_FRONTEND_BACKEND_INTEGRATION_MATRIX.md` (dated 2026-11-15, status PARTIALLY IMPLEMENTED, discovery started; full source-code integration in progress). 14 core features. Entries marked NOT TESTED unless runtime-verified.

| # | Feature | Frontend (actual) | Backend (actual) | API / WS (discovered) | Real-Time | Status | Notes |
|---|---|---|---|---|---|---|---|
| 1 | Authentication | `apps/user/src/pages/Auth.tsx`, `contexts/AuthContext.tsx`, `services/api.ts` | `backend/src/auth/*` (JWT, guards) | /auth/register, /auth/login, /auth/forgot-password, /auth/reset-password | Optional | PARTIALLY IMPLEMENTED | OAuth/refresh-contract/CSRF/protected-route coverage requires deeper audit & tests. |
| 2 | Home / For You feed | `apps/user/src/pages/Feed.tsx` | `backend/src/feed/*`, posts/* | /feed/for-you, /posts/:id/view, like/save/share/follow | Optional | PARTIALLY IMPLEMENTED | Uses real API calls in FE; E2E persistence/auth/state NOT TESTED. |
| 3 | Following feed/list | `Feed.tsx` (following mode), `FollowingList.tsx` | `feed/*`, `follows/*` | /feed/following | Optional | PARTIALLY IMPLEMENTED | Real API integration present in FE; NOT TESTED. |
| 4 | Profiles / follow graph | `Profile.tsx`, `EditProfile.tsx`, `Followers.tsx`, `FollowingList.tsx` | `users/*`, `follows/*` | user/profile/follow endpoints (audit pending) | Optional | PARTIALLY IMPLEMENTED | Requires full contract/authorization audit. |
| 5 | Posts/comments/likes/saves | `Comments.tsx`, `VideoDetail.tsx`, feed interactions | `posts/*`, interactions/comments modules | post interaction endpoints | Optional | PARTIALLY IMPLEMENTED | Duplicate/idempotency/auth rules need verification. |
| 6 | Explore/search/hashtags | `Explore.tsx`, `Search.tsx`, `Hashtag.tsx` | `explore/*`, `search/*`, `hashtags/*` | /explore seen; search endpoints pending | Optional | PARTIALLY IMPLEMENTED | Debounce/rate-limit/privacy filtering verification pending. |
| 7 | Upload/media | `Upload.tsx`, `EditPost.tsx` | `storage/*`, `media-processing/*`, `posts/*` | upload/media/post-create endpoints (audit pending) | Optional | PARTIALLY IMPLEMENTED | S3-compatible flow, validation/progress/status NOT TESTED. |
| 8 | Messaging (1:1) | `Messages.tsx`, `MessageRequests.tsx` | `backend/src/messaging/*` (REST + /chat WS gateway) | conversation/message REST; WS events message:new, read/typing/presence | Yes | PARTIALLY IMPLEMENTED | Uses real API/WS patterns; auth/reconnect/pagination/authorization NOT TESTED. |
| 9 | Notifications | `Notifications.tsx` | `backend/src/notifications/*` | notifications list/unread/read endpoints | Yes (where supported) | PARTIALLY IMPLEMENTED | LIVE/creator events and real-time delivery gaps. |
| 10 | Wallet/coins/payments | `Wallet.tsx`, recharge/payment/tx pages, `services/wallet.ts` | `backend/src/wallet/*` (Khalti/eSewa services present), `gifts/*` catalog | /wallet, packages/transactions, payment initiate/verify; /creator/earnings/summary | Optional | PARTIALLY IMPLEMENTED | Sandbox/provider config and idempotent verification NOT TESTED. |
| 11 | Creator earnings/dashboard | `Earnings.tsx`, `Studio.tsx`, analytics pages | `backend/src/earnings/*` | earnings summary/transactions | Optional | PARTIALLY IMPLEMENTED | Revenue allocation policy pending (`pending_policy`) — BLOCKED for payable split claims. |
| 12 | LIVE streaming (WebRTC/HLS) | `features/live/*` (discovery/room/creator studio, webrtc/hls hooks/pages) | `backend/src/live/*`, `mediamtx/*` | /live/sessions*, playback/join/leave/heartbeat/chat, publisher verify/status; WS /live | Yes | PARTIALLY IMPLEMENTED / NOT TESTED | P3-P6 partial; P7 realtime social/gifts/moderation incomplete; runtime MediaMTX/DB/Redis E2E unverified. |
| 13 | LIVE chat/presence/gifts/moderation/notifications | Live room/chat UI, empty components/live/* gift/mod stubs | live gateway/service, gifts/wallet/earnings/notifications modules | WS events (misaligned, being fixed), no live gift send flow | Yes | NOT IMPLEMENTED (core) / PARTIAL (scaffolding) | Requires distributed Redis WS adapter, authoritative presence, paginated chat, atomic gifts, moderation, notification fanout. |
| 14 | Settings/privacy/security/admin/support/etc. | many pages under `apps/user/src/pages/*` | various backend modules | audit pending | varies | PARTIALLY IMPLEMENTED / UNKNOWN | Large surface; many may be UI/mock or partial. |

### 4.1 Known integration issues (2026-11-15)

- Live publish URLs malformed in `backend/src/live/services/live-sessions.service.ts#publishDescriptor` (`...//whip` missing stream path) — FIXED in code (path included). NOT TESTED at runtime.
- Live WS event contract mismatch: frontend `useLiveSocket` emitted/listened legacy names vs gateway `live.session.join/leave`, `live.viewer.count.updated`, `live.chat.message`, `live.session.updated` — aligned in `useLiveSocket` (compat listeners kept). NOT TESTED.
- No Socket.IO Redis adapter installed/wired (`@socket.io/redis-adapter` absent) — multi-instance realtime BLOCKED / NOT IMPLEMENTED.
- Live viewer counts/presence use non-authoritative inc/dec Redis counter; not lease-based/idempotent unique-account model — NOT IMPLEMENTED per Prompt 7.
- Live gifts/moderation/notification fanout for Prompt 7 — NOT IMPLEMENTED.
- Additive DB migration `20261115014033264-live-streaming-infra.ts` not executed; runtime stack (Postgres/Redis/MediaMTX) not verified in this session.

---

## 5. LIVE Current State

Per `docs/live/TIKNP_LIVE_COMPLETE_DESIGN_AUDIT.md` (dated 2026-11-27, Phase 1 only — repository and route audit, no application code modified).

### 5.1 LIVE routes (frontend, `apps/user/src/app/App.tsx`)

| Route | Component | Guard | Data |
|---|---|---|---|
| `/live` | `features/live/pages/LiveDiscoveryPage` | none | Live (GET /live/sessions) |
| `/live/studio` | `features/live/pages/LiveCreatorStudioPage` | `ProtectedRoute` | Live (creator session + MediaMTX/WebRTC) |
| `/live/:id` | `features/live/pages/LiveRoomPage` | none (join requires auth) | Live (session/playback/chat) |

LIVE is reachable from global navigation (desktop sidebar primary nav item "LIVE"; mobile more sheet item "LIVE"; mobile bottom navigation does NOT include LIVE directly — only via "More"). No routes for `/live/create`, `/live/end`, `/live/broadcast`, `/live/cohost`, `/live/moderation`, or `/live/ops`. Creation, ending, cancellation, moderation are states inside `/live/studio` and backend admin endpoints. Admin app (`apps/admin`) has no Live-specific pages.

### 5.2 Page functionality

**`/live` — LiveDiscoveryPage (485 lines):** Search input (debounced 350ms), category chip bar, refresh button, "Go LIVE" button; featured live hero, "Popular right now", "Recently started", "All live streams" grids; category filtering, empty/loading/error states; own-session banner; polling every 30s + focus/visibility refresh; uses `useLiveSessions({ status: 'LIVE' })`; thumbnail fallback gradient. Missing: pagination/infinite loading, sort controls, follow action on cards, right-side recommendation panel.

**`/live/studio` — LiveCreatorStudioPage (1080 lines):** Camera/mic preview, device selection, permission states, mic level meter; title/category/visibility/description form; pre-broadcast checklist (derived flags); start broadcasting (create/prepare/start, WHIP publish, publisher verification loop 12×1.5s, marks LIVE only after backend verification); broadcast state machine; end/cancel confirm modal; connection status polling every 8s; mobile sticky Go LIVE bar. Missing: cover image upload, audience/moderation settings, network readiness check, explicit checklist UI component, analytics.

**`/live/:id` — LiveRoomPage (449 lines):** WebRTC (WHEP) playback with phase overlay, recovery indicator, health metrics (RTT/kbps); join/leave/heartbeat (20s); chat (load + send + socket); viewer count; mute/fullscreen/autoplay handling; ended state. Missing: related streams, creator follow button, gift/reaction, share, expandable chat drawer on mobile.

### 5.3 Components, modules, hooks, API, types

- Components: `features/live/components/studio/` is empty (no shared studio components extracted); all UI inline in page files. Shared UI from `components/ui` (Button, Card, Avatar, Badge, IconButton), icons from `components/icons`, design tokens via CSS variables (`--ds-*`).
- WebRTC modules: `webrtc/connection-state.ts`, `ice-configuration.ts`, `media-device-manager.ts`, `webrtc-player.ts`, `webrtc-publisher.ts`, `webrtc-types.ts`.
- Hooks: `useLiveSession`, `useLiveSessions`, `useLiveSocket`.
- API: `liveApi.ts` (typed wrapper over /live/sessions*).
- Types: `live.types.ts`.

### 5.4 Missing UI states and unimplemented pages

Discovery: no explicit sort control UI, no pagination/infinite scroll, no dedicated "Following LIVE"/"Trending"/"Nepal LIVE"/"Music" sections, no creator follow action. Studio: no permission-denied full state, no network readiness indicator, no explicit checklist component. Room: "Creator unavailable" state not distinct, no stream ended summary redirect.

Other task-requested pages not implemented at all: LiveEnd summary page (no route; backend has peakViewers/totalComments/totalGifts but no dedicated UI), LiveModeration workspace (no route / no APIs), LiveOpsCenter dashboard (no route / admin live endpoints limited to force-terminate), CoHost multi-participant UI (no route / no backend support), Live games/interactive features (no backend).

### 5.5 Existing API integration

Backend controller `live.controller.ts` exposes session lifecycle, playback, join/leave/heartbeat, viewer count, chat, creator me/history, publisher verify, connection status/report, force-terminate (admin). Socket gateway for realtime viewer count/chat/session state. Frontend `liveApi` covers all endpoints; real data used, no mock sessions injected as live.

Missing backend support: moderation, ops metrics, co-host, games, analytics summary, follow actions, Nepal/category aggregation (category is a free-text field on session).

### 5.6 Design implementation plan (phases)

1. (done) Audit doc. 2. Global LIVE design system (extract reusable components). 3. Discovery page upgrade. 4. Creator setup (merged into studio). 5. Creator studio. 6. Viewer room. 7. End summary (new route `/live/:id/ended`). 8. Moderation (new route + backend dependency). 9. Ops center (admin route + backend metrics). 10. Co-host + games (UI foundations only). 11. Responsive testing + docs. Phase 1 stops here pending approval.

---

## 6. Current Status vs Planned

| Area | Planned (architecture blueprint, draft 2026-10-29) | Current status | Confidence |
|---|---|---|---|
| Backend modules | 16 modules (Auth … Audit, Search/Discovery) | Module references present in integration matrix; per-module status NOT VERIFIED (backend docs are placeholders) | NOT VERIFIED |
| Frontend surfaces | Flutter/Dart feature-first modules (planned) | React 19 + Vite 6 surfaces implemented; all PARTIAL / NOT TESTED | NOT VERIFIED (Flutter vs React discrepancy) |
| 14 integration-matrix features | Specified in requirements | All PARTIALLY IMPLEMENTED / NOT TESTED (audit 2026-11-15) | NOT TESTED |
| LIVE Stage 0–1 | Roadmap defined | Stage 0 BLOCKED; Stage 1 PARTIAL (build/tests pass, runtime NOT verified) | NOT TESTED |
| LIVE Stage 2 | Streaming integration | NOT started | NOT TESTED |
| LIVE Stage 3 | Frontend LIVE experience | PARTIAL / NOT TESTED (real browser↔MediaMTX not E2E) | NOT TESTED |
| LIVE Stage 4 | Gifts, moderation, notifications, analytics | NOT approved / not started | NOT approved |
| LIVE Stage 5 | Hybrid scale-out | NOT started | NOT TESTED |
| LIVE Stage 6 | Hardening, load testing, autoscaling | NOT production-ready | NOT TESTED |
| LIVE pages | Discovery/studio/room planned | Discovery/studio/room present (partial); End/Moderation/Ops/Co-host/Games NOT implemented | NOT IMPLEMENTED |

---

## 7. Related Documents

- Project overview: `PROJECT_OVERVIEW.md`
- Product requirements: `PRODUCT_REQUIREMENTS.md`
- Roadmap: `ROADMAP.md`
- Architecture blueprint: `../architecture/TIKNP_ARCHITECTURE_BLUEPRINT.md`
- Architecture decision register: `../architecture/TIKNP_ARCHITECTURE_DECISION_REGISTER.md`
- Open decisions and assumptions: `../architecture/TIKNP_OPEN_DECISIONS_AND_ASSUMPTIONS.md`
- Frontend–backend integration matrix: `../integration/TIKNP_FRONTEND_BACKEND_INTEGRATION_MATRIX.md`
- Backend feature status: `../backend/FEATURE_STATUS.md` (placeholder)
- Backend API inventory: `../backend/API_INVENTORY.md` (placeholder)
- LIVE complete design audit: `../live/TIKNP_LIVE_COMPLETE_DESIGN_AUDIT.md`
- LIVE MediaMTX implementation roadmap: `../live-mediamtx/13_IMPLEMENTATION_ROADMAP.md`
- LIVE infrastructure implementation roadmap: `../live-infrastructure/IMPLEMENTATION_ROADMAP.md`
- Design system upgrade plan: `../design/UPGRADE_PLAN.md`

---

*Document control: consolidated features/modules. Unknowns marked UNKNOWN / NOT VERIFIED / NOT TESTED / PENDING / NOT IMPLEMENTED / NOT approved. No status upgraded (implemented ≠ production-ready; sandbox ≠ production; Stage 4 NOT approved; Stage 6 NOT production-ready).*
