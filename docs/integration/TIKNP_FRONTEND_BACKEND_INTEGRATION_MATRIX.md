# TIKNP Frontend–Backend Integration Matrix (Audit - Initial)

**Date:** 2026-11-15 (initial audit; not complete)
**Status:** PARTIALLY IMPLEMENTED (discovery started; full source-code integration in progress)

## Scope
Repository-audited matrix of existing frontend pages/features vs backend modules/APIs/DB/realtime. Uses actual discovered routes/endpoints where known. Entries marked NOT TESTED unless runtime-verified in this session.

## Core features (initial)

| Feature | Frontend (actual) | Backend (actual) | API/WS (discovered) | Database (discovered) | Real-Time | Status | Notes |
|---|---|---|---|---|---|---|---|
| Authentication | pps/user/src/pages/Auth.tsx, contexts/AuthContext.tsx, services/api.ts | ackend/src/auth/* (JWT, guards) | /auth/register, /auth/login, /auth/forgot-password, /auth/reset-password (seen in FE) | users/auth tables (existing schema/migrations) | Optional | PARTIALLY IMPLEMENTED | OAuth/refresh-contract/CSRF/protected-route coverage requires deeper audit & tests. |
| Home/For You feed | pps/user/src/pages/Feed.tsx | ackend/src/feed/*, posts/* | /feed/for-you, /posts/:id/view, like/save/share/follow endpoints used in FE | posts/media/likes/saves/follows/views | Optional | PARTIALLY IMPLEMENTED | Uses real API calls in FE; end-to-end persistence/auth/state NOT TESTED this session. |
| Following feed/list | Feed.tsx (following mode), FollowingList.tsx | eed/*, ollows/* | /feed/following | follows/posts | Optional | PARTIALLY IMPLEMENTED | Real API integration present in FE; NOT TESTED. |
| Profiles/follow graph | Profile.tsx, EditProfile.tsx, Followers.tsx, FollowingList.tsx | users/*, ollows/* | user/profile/follow endpoints (audit pending) | users/follows/blocks/privacy | Optional | PARTIALLY IMPLEMENTED | Requires full contract/authorization audit. |
| Posts/comments/likes/saves | Comments.tsx, VideoDetail.tsx, feed interactions | posts/*, interactions/comments modules (existing) | post interaction endpoints | posts/likes/comments/bookmarks/views | Optional | PARTIALLY IMPLEMENTED | Duplicate/idempotency/auth rules need verification. |
| Explore/search/hashtags | Explore.tsx, Search.tsx, Hashtag.tsx | explore/*, search/*, hashtags/* | /explore seen; search endpoints pending | posts/users/hashtags | Optional | PARTIALLY IMPLEMENTED | Debounce/rate-limit/privacy filtering verification pending. |
| Upload/media | Upload.tsx, EditPost.tsx | storage/*, media-processing/*, posts/* | upload/media/post-create endpoints (audit pending) | posts/media/object storage refs | Optional | PARTIALLY IMPLEMENTED | S3-compatible flow, validation/progress/status NOT TESTED. |
| Messaging (1:1) | Messages.tsx, MessageRequests.tsx | ackend/src/messaging/* (REST + /chat WS gateway) | conversation/message REST; WS events message:new, read/typing/presence (seen) | messaging tables/entities | Yes | PARTIALLY IMPLEMENTED | Uses real API/WS patterns in code; auth/reconnect/pagination/authorization NOT TESTED. |
| Notifications | Notifications.tsx | ackend/src/notifications/* | notifications list/unread/read endpoints | notifications table | Yes (where supported) | PARTIALLY IMPLEMENTED | LIVE/creator events and real-time delivery gaps for Prompt 7. |
| Wallet/coins/payments | Wallet.tsx, recharge/payment/tx pages, services/wallet.ts | ackend/src/wallet/* (Khalti/eSewa services present), gifts/* catalog | /wallet, packages/transactions, payment initiate/verify; /creator/earnings/summary | wallets/ledger/payment orders/coin packages | Optional | PARTIALLY IMPLEMENTED | Sandbox/provider config and idempotent verification NOT TESTED; UI currently coin-balance focused. |
| Creator earnings/dashboard | Earnings.tsx, Studio.tsx, analytics pages | ackend/src/earnings/* | earnings summary/transactions | creator_earnings_* tables | Optional | PARTIALLY IMPLEMENTED | Revenue allocation policy pending (pending_policy) - BLOCKED for payable split claims. |
| LIVE streaming (WebRTC/HLS) | eatures/live/* (discovery/room/creator studio, webrtc/hls hooks/pages) | ackend/src/live/*, mediamtx/* | /live/sessions*, playback/join/leave/heartbeat/chat, publisher verify/status; WS /live | live sessions/nodes/assignments/endpoints/viewers/chat (+additive migration unexecuted) | Yes | PARTIALLY IMPLEMENTED / NOT TESTED | P3-P6 partial; P7 realtime social/gifts/moderation incomplete; runtime MediaMTX/DB/Redis E2E unverified. |
| LIVE chat/presence/gifts/moderation/notifications (Prompt 7) | Live room/chat UI, empty components/live/* gift/mod stubs | live gateway/service, gifts/wallet/earnings/notifications modules | WS events (misaligned, being fixed), no live gift send flow | live_chat_messages, live_viewer_sessions, gift_sends, ledger/earnings, notifications | Yes | NOT IMPLEMENTED (core) / PARTIALLY IMPLEMENTED (scaffolding) | Requires distributed Redis WS adapter, authoritative presence, paginated chat, atomic gifts, moderation, notification fanout. |
| Settings/privacy/security/admin/support/etc. | many pages under pps/user/src/pages/* | various backend modules | audit pending | various | varies | PARTIALLY IMPLEMENTED / UNKNOWN | Large surface area; many may be UI/mock or partial - requires page-by-page audit. |

## Known integration issues found (2026-11-15)
- **Live publish URLs malformed** in ackend/src/live/services/live-sessions.service.ts#publishDescriptor (...//whip missing stream path) — **FIXED in code** (path included). NOT TESTED at runtime.
- **Live WS event contract mismatch**: frontend useLiveSocket emitted/listened legacy names vs gateway live.session.join/leave, live.viewer.count.updated, live.chat.message, live.session.updated — **aligned in useLiveSocket** (compat listeners kept). NOT TESTED.
- **No Socket.IO Redis adapter** installed/wired (@socket.io/redis-adapter absent) — multi-instance realtime **BLOCKED/NOT IMPLEMENTED**.
- **Live viewer counts/presence** use non-authoritative inc/dec Redis counter; not lease-based/idempotent unique-account model — **NOT IMPLEMENTED** per Prompt 7.
- **Live gifts/moderation/notification fanout** for Prompt 7 — **NOT IMPLEMENTED**.
- **Additive DB migration** 20261115014033264-live-streaming-infra.ts not executed; runtime stack (Postgres/Redis/MediaMTX) not verified in this session.

## Next required audit steps
1. Enumerate every frontend route/page and map to real API/service calls and backend controllers.
2. Capture request/response DTO contracts and authz requirements per feature.
3. Identify mock/placeholder data and production fallbacks.
4. Produce per-feature test evidence plan and execute feasible checks (build/lint/unit) and runtime E2E where environment allows.
