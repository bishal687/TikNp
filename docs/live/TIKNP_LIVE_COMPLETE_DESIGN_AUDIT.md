# TikNP LIVE — Complete Design Audit

Date: 2026-11-27
Scope: Phase 1 only — repository and route audit. No application code modified.

## 1. All LIVE routes

Frontend (apps/user/src/app/App.tsx):

| Route | Component | Guard | Data |
|---|---|---|---|
| `/live` | `features/live/pages/LiveDiscoveryPage` | none | Live (GET /live/sessions) |
| `/live/studio` | `features/live/pages/LiveCreatorStudioPage` | `ProtectedRoute` | Live (creator session + MediaMTX/WebRTC) |
| `/live/:id` | `features/live/pages/LiveRoomPage` | none (join requires auth) | Live (session/playback/chat) |

Live is also reachable from global navigation:
- Desktop sidebar primary nav item "LIVE" (`/live`, match `/live` or `/live/*`).
- Mobile more sheet item "LIVE".
- Mobile bottom navigation does NOT include LIVE directly (only via "More").

There are no routes for `/live/create`, `/live/end`, `/live/broadcast`, `/live/cohost`, `/live/moderation`, or `/live/ops`. Creation, ending, cancellation and moderation are states inside `/live/studio` and backend admin endpoints. Older documentation that lists `src/pages/Live*.tsx` pages does not match this repository.

Admin app (apps/admin) has no Live-specific pages.

## 2. Current page functionality

### `/live` — LiveDiscoveryPage (485 lines)
- Search input (debounced 350ms), category chip bar, refresh button, "Go LIVE" button.
- Featured live hero (top viewer count), "Popular right now", "Recently started", "All live streams" grids.
- Category filtering, empty/loading/error states.
- Own-session banner when creator has an active session.
- Polling every 30s + focus/visibility refresh.
- Uses `useLiveSessions({ status: 'LIVE' })`.
- Thumbnail fallback gradient when no thumbnailUrl.
- No pagination/infinite loading (limit 24, no offset UI).
- No sort controls beyond hardcoded popular/recent sections.
- No follow action on cards (despite task requirement).
- No right-side recommendation panel (task desired, not present).

### `/live/studio` — LiveCreatorStudioPage (1080 lines)
- Camera/mic preview, device selection, permission states, mic level meter.
- Title/category/visibility/description form with save/create session.
- Pre-broadcast checklist surfaced via derived flags (camOk, micOk, titleOk, canGoLive).
- Start broadcasting: create/prepare/start, WHIP publish, publisher verification loop (12 x 1.5s), marks LIVE only after backend verification.
- Broadcast state machine, recovery states, track replace on device switch during live.
- End/cancel confirm modal; stop/end/cancel fallback chain.
- Connection status polling every 8s.
- Mobile sticky Go LIVE bar.
- No light/dark? uses design tokens (theme-aware).
- Missing: cover image upload, audience/moderation settings, network readiness check, explicit checklist UI component, analytics.

### `/live/:id` — LiveRoomPage (449 lines)
- WebRTC (WHEP) playback with phase overlay, recovery indicator, health metrics (RTT/kbps).
- Join/leave/heartbeat (20s), chat (load + send + socket), viewer count.
- Mute/fullscreen/autoplay handling, ended state.
- Transport note when no playable URL.
- No related streams, no creator follow button, no gift/reaction, no share, no expandable chat drawer on mobile (single column; chat below video on mobile? Actually grid stacks: video then chat card).

## 3. Existing components

Live feature components:
- `features/live/components/studio/` — empty directory (no shared studio components extracted).
- All UI is inline in page files.

Shared UI used by live pages:
- `components/ui`: Button, Card, Avatar, Badge, IconButton.
- Icons: `components/icons` (Live* icons).
- Design tokens via CSS variables (`--ds-*`).

WebRTC modules:
- `webrtc/connection-state.ts`, `ice-configuration.ts`, `media-device-manager.ts`, `webrtc-player.ts`, `webrtc-publisher.ts`, `webrtc-types.ts`.

Hooks:
- `useLiveSession`, `useLiveSessions`, `useLiveSocket`.

API:
- `liveApi.ts` (typed wrapper over /live/sessions*).

Types:
- `live.types.ts`.

## 4. Missing UI states

Discovery:
- No explicit sort control UI (only internal sections).
- No pagination/infinite scroll controls.
- No dedicated "Following LIVE" / "Trending" / "Nepal LIVE" / "Music" sections as separate data queries (only category chips).
- No creator follow action.

Studio:
- No permission-denied dedicated full state (deviceError shown inline).
- No network readiness indicator (not available from backend).
- No explicit checklist component.

Room:
- Connecting/loading/playing/reconnecting/failed/ended states are partially handled; "Creator unavailable" state not distinct.
- No stream ended summary redirect.

Other task-requested pages not implemented at all:
- LiveEnd summary page (no route) — backend has peakViewers/totalComments/totalGifts but no dedicated UI.
- LiveModeration workspace (no route / no APIs).
- LiveOpsCenter dashboard (no route / admin live endpoints limited to force-terminate).
- CoHost multi-participant UI (no route / no backend support).
- Live games/interactive features (no backend).

## 5. Desktop design problems

- Studio uses max-w 980px centered; does not use wide desktop panels (task wants left control + right chat/activity).
- Room uses 1fr + 360px; acceptable but no related streams panel.
- Discovery uses max-w 1480px with 4-col grid; okay but no right recommendation panel.
- Heavy inline styles; inconsistent spacing vs design system.
- Some pages use lucide icons (Room) while discovery uses custom Live icons; inconsistent iconography.

## 6. Mobile design problems

- Room: chat card fixed height 520px may be too tall on mobile; no expandable drawer.
- Studio: preview aspect 9/16 max-h 70vh; okay but controls cramped.
- Discovery: horizontal category scroll okay.
- Bottom nav has no direct LIVE tab (buried in More).
- Touch targets mostly okay (h-11).

## 7. Existing API integration

Backend controller `live.controller.ts` exposes session lifecycle, playback, join/leave/heartbeat, viewer count, chat, creator me/history, publisher verify, connection status/report, force-terminate (admin). Socket gateway for realtime viewer count/chat/session state.

Frontend liveApi covers all endpoints. Real data used; no mock sessions injected as live (thumbnail fallback is visual only, not fake sessions).

Missing backend support for: moderation, ops metrics, co-host, games, analytics summary, follow actions, Nepal/category aggregation (category is a free-text field on session).

## 8. Existing mock data

- Discovery thumbnail fallback generates gradient from session id (visual placeholder only, not fake sessions).
- No fake viewer counts/gifts/chat; all from backend.
- Studio mic meter uses real AnalyserNode.
- No simulated co-host connections.

## 9. Design implementation plan

Phase order per task:
1. (done) Audit doc.
2. Global LIVE design system: extract reusable components (LiveBadge, Avatar, Thumbnail, StreamCard, StatusBadge, skeletons, empty/error states) into `features/live/components/`.
3. Discovery page upgrade.
4. Creator setup (already merged into studio; consider split? keep single studio route but improve sections).
5. Creator studio.
6. Viewer room.
7. End summary (new route `/live/:id/ended` or section; requires navigation from room when ended).
8. Moderation (new route + backend dependency).
9. Ops center (admin route + backend metrics).
10. Co-host + games (UI foundations only).
11. Responsive testing + docs.

## 10. Shared component architecture

Proposed shared live components:
- `LiveBadge` (status)
- `LiveAvatar`
- `LiveThumbnail`
- `LiveStreamCard`
- `LiveSkeletonCard`
- `LiveEmptyState` / `LiveErrorState` / `LiveLoadingState`
- `LiveSectionHeader`
- `LiveViewerCount`
- `LiveChatPanel`
- `LiveControlBar`
- `LiveStatusBadge` (broadcast state)
- `LiveDeviceSelector`
- `LiveEndSummary` (future)
- `LiveModerationPanel` (future)

Keep WebRTC modules unchanged. Preserve design tokens (`--ds-*`) and theme system. Do not introduce new global tokens; reuse existing.

## Notes on scope

The task's referenced pages `src/pages/Live*.tsx` do not exist; the live surface lives under `src/features/live`. Audit reflects actual repository. Phase 1 stops here pending approval.
