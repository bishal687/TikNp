# 05_FRONTEND_IMPLEMENTATION_PLAN.md

**Date:** 2026-11-14  
**App:** Existing `apps/user` (React 19, TypeScript, Vite, Tailwind, lucide-react).  
**Constraint:** Real backend/streaming integration only (no mock/static/fake data or simulated streaming). No redesign of unrelated pages; preserve existing auth/wallet flows.

## 1. Reusable foundations

- **Routing/shell:** `components/Shell.tsx`, route composition in `App.tsx`/`app/App.tsx` (consolidate drift as a controlled task).
- **Auth/guards:** `AuthContext`, `AuthModalContext`, `ProtectedRoute`, `useRequireAuth`.
- **API/realtime:** `services/api.ts`, socket patterns from `SidebarDataContext`/messaging (extend with LIVE namespace/events without breaking `/chat`).
- **UI system:** `components/ui.tsx`, existing cards/buttons/modals/toasts/skeletons, dark glassmorphism patterns, TikNP accent `#F23868`.
- **Domain surfaces:** `Studio.tsx`, `GiftCatalog.tsx`, `Earnings.tsx`, notifications/messages components, media/upload utilities and device-permission UX learnings.

## 2. Planned LIVE surfaces (real data)

| # | Surface | Primary purpose | Key real integrations |
|---|---|---|---|
| 1 | **LIVE Discovery** | Browse/search active & scheduled LIVE sessions | `GET /live/sessions` (filters/pagination), thumbnails/host data, live viewer counts, follow/status badges |
| 2 | **LIVE Room (Viewer)** | Watch stream, interact | Playback endpoint fetch, WebRTC (WHEP) player, HLS.js fallback/player, join/leave/viewer heartbeat, chat WS, gifts, reactions (if supported), reporting |
| 3 | **Creator Studio (LIVE hub)** | Manage LIVE setup/history/entry points | Session history, analytics summaries, quick start, settings links |
| 4 | **Broadcasting Dashboard** | Go live, control stream | Camera/mic permission & device selection, preview, publish (WebRTC/WHIP or verified ingest flow), session state machine UI, health/bitrate/connection indicators, end stream |
| 5 | **LIVE Gifts** | Send/view gifts in-room and history | Gift catalog, balance checks, idempotent send API, realtime gift events/animations, receipts |
| 6 | **Viewer List** | Participants/mod visibility (role-based) | Paginated/streamed viewer roster, presence, moderation actions (authorized users) |
| 7 | **LIVE Chat** | Real-time messaging | WS join room, send/receive moderated messages, rate-limit/error states, pinned/system messages |
| 8 | **LIVE Analytics** | Creator/admin metrics | Session stats, peak/current viewers, duration, gifts/earnings summaries, charts from real APIs |
| 9 | **LIVE Moderation** | Reports/actions queue & in-room controls | Report submit/review, mute/kick/ban/end, audit feedback, admin-only views as authorized |
| 10 | **LIVE Settings** | Stream preferences & safety | Title/category/visibility, device defaults, notification prefs, blocked terms/mod settings (as supported) |

## 3. Cross-cutting UX requirements

- **States:** loading skeletons, empty (no lives/no chat/no viewers), error with retry, reconnecting/offline, permission denied (camera/mic/authz), session ended/interrupted.
- **Responsive:** desktop/tablet/mobile layouts; safe touch targets; adaptive player/chat composition.
- **Design:** premium dark glassmorphism, accent `#F23868`, consistent with TikNP components; lucide-react icons.
- **Realtime indicators:** connection quality, live badge, viewer count, latency/mode (WebRTC/HLS) where known.
- **Accessibility:** keyboard/focus, ARIA labels/live regions for status/chat, contrast, media control labels, reduced-motion consideration for animations.
- **Reliability:** exponential backoff reconnect, token/endpoint refresh on expiry, idempotent user actions (gift/send), graceful degradation (HLS fallback when WebRTC fails, subject to policy).

## 4. Client streaming integration (planned, verified at implementation)

- **Publish:** `getUserMedia`/device selection, preview, WebRTC publish to MediaMTX via verified browser-compatible path (WHIP or equivalent) using backend-issued credentials.
- **Playback:** WebRTC (WHEP) for low latency and/or HLS.js for HLS/CDN; mode selected from backend recommendation and capability/health.
- **TURN/ICE:** consume ICE server config/ephemeral TURN creds from backend (no hardcoded secrets).
- **Metrics hooks:** capture client-side connection states/errors to inform UX and (where appropriate) telemetry endpoints.

## 5. Data and state management

- Prefer existing app patterns (contexts/hooks/services); colocate LIVE API client/types.
- Normalize session/player/chat state; handle optimistic UI only where safe and reconciled with server events.
- Cache/polling only as fallback to WS for counts/discovery freshness; avoid misleading "live" indicators without server confirmation.

## 6. Routing and navigation (planned)

- Add protected/public routes for discovery, room (`/live/:sessionId` or UUID), creator broadcast/studio, admin moderation — integrated into existing shell/nav and permission model.
- Deep links and post-end redirects; preserve unauthenticated browse where policy allows, gating interactions appropriately.

## 7. Testing strategy (frontend, implementation stage)

- Component/integration tests for state rendering (loading/empty/error/reconnect/permission).
- E2E flows against real dev backend/MediaMTX: discover → join → play (WebRTC/HLS), create → publish → end, chat, gift (idempotent), moderation actions.
- Device/permission mocks for unit tests; real-browser validation for media APIs and autoplay policies.
- Accessibility checks (focus, labels, announcements).

## 8. Dependencies/risks

- MediaMTX browser publish/play endpoint specifics (WHIP/WHEP paths, auth headers) must be verified for v1.15.0.
- Mobile browser WebRTC/HLS behavior and autoplay restrictions.
- Dual router trees (`App.tsx` vs `app/App.tsx`) require consolidation plan to avoid broken navigation.


## 9. Prompt 4/5 implementation status (2026-11-15)

| Requirement | Frontend | Backend | Database | Tests | Status |
|---|---|---|---|---|---|
| LIVE Discovery (/live) real API list, states, refresh | pps/user/src/features/live/pages/LiveDiscoveryPage.tsx, hooks/useLiveSessions.ts, pi/liveApi.ts, routes in pps/user/src/App.tsx, pp/App.tsx, nav in components/Shell.tsx | GET /api/v1/live/sessions (Prompt 3) | live_sessions (existing/migration additive, not executed) | pps/user tsc -b PASS, 
pm run build PASS | **PARTIALLY IMPLEMENTED / NOT TESTED runtime** |
| LIVE Room viewer join/playback UI, chat, realtime, cleanup, autoplay handling, retry/fullscreen/mute, stream-ended states | pages/LiveRoomPage.tsx, hooks/useLiveSession.ts, hooks/useLiveSocket.ts, webrtc/webrtc-player.ts | join/leave/heartbeat/playback/viewers/chat/session APIs | viewer/chat tables | frontend build PASS | **PARTIALLY IMPLEMENTED** (real WebRTC WHEP client wiring present; actual media NOT TESTED without running MediaMTX+verified publisher) |
| Creator Studio/Broadcasting: camera/mic permission & preview, device selection, mute/cam toggle, start/stop, connection/publisher status, duration, node info, no persistent credential storage | pages/LiveCreatorStudioPage.tsx, webrtc/webrtc-publisher.ts, webrtc/media-device-manager.ts, webrtc/ice-configuration.ts | start/stop, publisher verify, connection-status, report-connection, publish descriptor with WHIP/ICE | live_sessions, live_stream_endpoints | frontend build PASS | **PARTIALLY IMPLEMENTED** (real getUserMedia + RTCPeerConnection WHIP flow; backend verification polled; **real broadcast NOT TESTED**) |
| WebRTC module structure (publisher/player/connection-state/device manager/ICE/types) | pps/user/src/features/live/webrtc/* | — | — | TS PASS | **IMPLEMENTED** (unit/mocked browser tests **NOT IMPLEMENTED**) |
| LIVE gifts/viewer list/moderation/analytics/settings full surfaces | not expanded beyond chat/status basics | partial/missing | partial | — | **NOT IMPLEMENTED / PARTIALLY IMPLEMENTED** (out of Prompt 5 core, depends on prior/future stages) |

**Evidence:** source paths above; cd apps/user; npx tsc -b --noEmit PASS; 
pm run build PASS (2026-11-15). Real browser/device/MediaMTX integration **NOT TESTED** in this environment.
