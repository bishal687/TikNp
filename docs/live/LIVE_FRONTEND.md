# TikNP LIVE — Frontend

## Table of Contents
- [Routes](#routes)
- [Pages (responsibilities + line counts)](#pages-responsibilities--line-counts)
- [Existing components](#existing-components)
- [WebRTC modules](#webrtc-modules)
- [Hooks](#hooks)
- [liveApi](#liveapi)
- [Creator studio go-live flow](#creator-studio-go-live-flow)
- [Missing UI states](#missing-ui-states)
- [Missing pages/features](#missing-pagesfeatures)
- [Design problems](#design-problems)
- [Current status vs planned](#current-status-vs-planned)
- [Cross-links](#cross-links)

## Routes

Wired in `apps/user/src/app/App.tsx`:
| Route | Component | Guard | Data |
|---|---|---|---|
| `/live` | `features/live/pages/LiveDiscoveryPage` | none | `GET /live/sessions` |
| `/live/studio` | `features/live/pages/LiveCreatorStudioPage` | `ProtectedRoute` | creator session + MediaMTX/WebRTC |
| `/live/:id` | `features/live/pages/LiveRoomPage` | none (join requires auth) | session/playback/chat |

Reachable from desktop sidebar primary nav "LIVE" and mobile more sheet; bottom nav does NOT include LIVE directly. No routes for `/live/create`, `/live/end`, `/live/broadcast`, `/live/cohost`, `/live/moderation`, `/live/ops`.

## Pages (responsibilities + line counts)

### LiveDiscoveryPage (485 lines)
- Search input (debounced 350ms), category chip bar, refresh button, "Go LIVE" button.
- Featured live hero (top viewer count), "Popular right now", "Recently started", "All live streams" grids.
- Category filtering, empty/loading/error states.
- Own-session banner when creator has active session.
- Polling every 30s + focus/visibility refresh.
- Uses `useLiveSessions({ status: 'LIVE' })`.
- Thumbnail fallback gradient when no thumbnailUrl.
- Gaps: no pagination/infinite loading (limit 24, no offset UI); no sort controls beyond hardcoded sections; no follow action on cards; no right-side recommendation panel; no dedicated "Following LIVE"/"Trending"/"Nepal LIVE"/"Music" sections as separate data queries.

### LiveCreatorStudioPage (1080 lines)
- Camera/mic preview, device selection, permission states, mic level meter.
- Title/category/visibility/description form with save/create session.
- Pre-broadcast checklist via derived flags (`camOk`, `micOk`, `titleOk`, `canGoLive`).
- Start broadcasting: create/prepare/start, WHIP publish, publisher verification loop (12×1.5s), marks LIVE only after backend verification.
- Broadcast state machine, recovery states, track replace on device switch during live.
- End/cancel confirm modal; stop/end/cancel fallback chain.
- Connection status polling every 8s.
- Mobile sticky Go LIVE bar.
- Theme-aware via design tokens (`--ds-*`).
- Gaps: cover image upload, audience/moderation settings, network readiness check, explicit checklist UI component, analytics.

### LiveRoomPage (449 lines)
- WebRTC (WHEP) playback with phase overlay, recovery indicator, health metrics (RTT/kbps).
- Join/leave/heartbeat (20s), chat (load + send + socket), viewer count.
- Mute/fullscreen/autoplay handling, ended state.
- Transport note when no playable URL.
- Gaps: no related streams, no creator follow button, no gift/reaction, no share, no expandable chat drawer on mobile (grid stacks: video then chat card).

## Existing components

- `features/live/components/studio/` — empty (no shared studio components extracted; all UI inline in page files).
- Shared UI used: `components/ui` (Button, Card, Avatar, Badge, IconButton); icons `components/icons` (Live* icons); design tokens via CSS variables (`--ds-*`).
- WebRTC modules listed below.
- Hooks listed below.
- API: `liveApi.ts` (typed wrapper over `/live/sessions*`).
- Types: `live.types.ts`.

## WebRTC modules

`apps/user/src/features/live/webrtc/`:
- `webrtc-types.ts` — types.
- `ice-configuration.ts` — ICE servers from env/backend.
- `media-device-manager.ts` — getUserMedia, device enumeration, mic level.
- `connection-state.ts` — connection state machine.
- `webrtc-publisher.ts` — WHIP publish flow.
- `webrtc-player.ts` — WHEP playback, autoplay/unmute/fullscreen/retry/cleanup/end-state.

Keep WebRTC modules unchanged per design plan.

## Hooks

- `useLiveSession` — single session.
- `useLiveSessions` — list (supports `{ status: 'LIVE' }`).
- `useLiveSocket` — socket.io `/live` namespace (viewer count, chat, session state).

## liveApi

Typed wrapper over `/live/sessions*` covering lifecycle, playback, join/leave/heartbeat, viewer count, chat, creator me/history, publisher verify, connection status/report. Real data; no mock sessions (thumbnail fallback gradient is visual only).

## Creator studio go-live flow

1. Preview camera/mic, select devices, fill title/category/visibility/description.
2. Save/create session → `POST /live/sessions`.
3. Start broadcasting → prepare/start → `POST /live/sessions/:id/start` returns publish config (WHIP URL, token, expiry, stream path, ICE servers, node metadata).
4. WHIP publish via `webrtc-publisher.ts`.
5. Publisher verification loop: `POST .../publisher/verify` (12×1.5s); backend probes MediaMTX path; marks LIVE only after verification.
6. Track replace on device switch during live.
7. End/cancel: confirm modal → stop/end/cancel fallback chain → `POST .../stop`.

## Missing UI states

Discovery: no explicit sort control; no pagination/infinite scroll controls; no dedicated sections (Following/Trending/Nepal/Music) as separate queries; no creator follow action.

Studio: no permission-denied dedicated full state (deviceError inline); no network readiness indicator; no explicit checklist component.

Room: connecting/loading/playing/reconnecting/failed/ended partially handled; "Creator unavailable" not distinct; no stream ended summary redirect.

Other task-requested pages not implemented: LiveEnd summary (no route; backend has peakViewers/totalComments/totalGifts but no UI), LiveModeration workspace (no route/APIs), LiveOpsCenter dashboard (no route; admin endpoints limited to force-terminate), CoHost multi-participant UI (no route/backend), Live games/interactive features (no backend).

## Missing pages/features (backend support absent)

Moderation, ops metrics, co-host, games, analytics summary, follow actions, Nepal/category aggregation (category is free-text on session).

## Design problems

Desktop: Studio uses max-w 980px centered (task wants left control + right chat/activity); Room 1fr+360px okay but no related streams panel; Discovery max-w 1480px 4-col grid okay but no right recommendation panel; heavy inline styles; inconsistent spacing vs design system; mixed iconography (lucide in Room vs custom Live icons in Discovery).

Mobile: Room chat card fixed height 520px may be too tall; no expandable drawer; Studio preview aspect 9/16 max-h 70vh okay but controls cramped; Discovery horizontal category scroll okay; bottom nav no direct LIVE tab; touch targets mostly okay (h-11).

## Proposed shared component architecture

`features/live/components/` (planned): `LiveBadge`, `LiveAvatar`, `LiveThumbnail`, `LiveStreamCard`, `LiveSkeletonCard`, `LiveEmptyState`/`LiveErrorState`/`LiveLoadingState`, `LiveSectionHeader`, `LiveViewerCount`, `LiveChatPanel`, `LiveControlBar`, `LiveStatusBadge`, `LiveDeviceSelector`, `LiveEndSummary` (future), `LiveModerationPanel` (future). Keep WebRTC modules unchanged. Reuse design tokens (`--ds-*`), no new global tokens.

## Current status vs planned

- Implemented (code): 3 routes/pages, WebRTC modules, hooks, liveApi, studio go-live flow, chat+socket.
- Code-reviewed, runtime-partial: Stage 2.2 harness verified WHIP/WHEP 2026-11-22.
- Missing: gifts/moderation/analytics/viewer-list UI, pagination/sort/follow, end summary, moderation, ops, co-host, games.
- Stage 4 NOT APPROVED — see `LIVE_REMAINING_GAPS.md`.

## Cross-links

`LIVE_OVERVIEW.md`, `LIVE_ARCHITECTURE.md`, `LIVE_BACKEND.md`, `LIVE_WEBRTC_AND_MEDIAMTX.md`, `LIVE_RECOVERY_AND_RELIABILITY.md`, `LIVE_SECURITY.md`, `LIVE_TESTING_AND_VERIFICATION.md`, `LIVE_REMAINING_GAPS.md`, `../architecture/SYSTEM_ARCHITECTURE.md`.
