# TikNP LIVE — Overview

## Table of Contents
- [What LIVE is](#what-live-is)
- [Current implemented state](#current-implemented-state)
- [Routes and pages (with line counts)](#routes-and-pages-with-line-counts)
- [The 10 surfaces](#the-10-surfaces)
- [Milestones and evidence](#milestones-and-evidence)
- [Historical "absent" claims (superseded)](#historical-absent-claims-superseded)
- [Current status vs planned](#current-status-vs-planned)
- [Cross-links](#cross-links)

## What LIVE is

TikNP LIVE is the live-streaming product surface of TikNP. Creators broadcast via WHIP; viewers watch via WHEP (WebRTC) with HLS fallback. Control-plane authority lives in the NestJS backend (`backend/src/live/*`), Postgres is the authoritative store, Redis holds transient presence (TTL), and socket.io `/live` namespace carries realtime events. MediaMTX 1.21.3 is the streaming engine. Ports: 8889 (WHIP/WHEP), 8189 (ICE/UDP), 8888 (HLS), 8554 (RTSP); API 9997 / metrics 9998 internal.

## Current implemented state

- Stage 2.2 controlled publisher verification passed 2026-11-22 (WHIP publish + WHEP playback harness) — see `STAGE_2_2_CONTROLLED_PUBLISHER_VERIFICATION_REPORT.md`.
- Stage 3 browser harness refactor — see `STAGE_3_*` reports.
- Routes `/live`, `/live/studio`, `/live/:id` wired in `apps/user/src/app/App.tsx`. Reachable from desktop sidebar primary nav "LIVE" and mobile more sheet; bottom nav does NOT include LIVE directly.
- No routes for `/live/create`, `/live/end`, `/live/broadcast`, `/live/cohost`, `/live/moderation`, or `/live/ops`; creation/ending/moderation are states inside studio + backend admin endpoints. Older docs referencing `src/pages/Live*.tsx` do not match this repo.

## Routes and pages (with line counts)

| Route | Component | Guard | Data |
|---|---|---|---|
| `/live` | `features/live/pages/LiveDiscoveryPage` (485 lines) | none | `GET /live/sessions` |
| `/live/studio` | `features/live/pages/LiveCreatorStudioPage` (1080 lines) | `ProtectedRoute` | creator session + MediaMTX/WebRTC |
| `/live/:id` | `features/live/pages/LiveRoomPage` (449 lines) | none (join requires auth) | session/playback/chat |

### LiveDiscoveryPage (485 lines)
Search input (debounced 350ms), category chip bar, refresh, "Go LIVE", featured hero (top viewer count), "Popular right now", "Recently started", "All live streams" grids, category filtering, empty/loading/error states, own-session banner, polling every 30s + focus/visibility refresh, `useLiveSessions({ status: 'LIVE' })`, thumbnail fallback gradient. No pagination/infinite loading (limit 24), no sort controls beyond sections, no follow action on cards, no right-side recommendation panel.

### LiveCreatorStudioPage (1080 lines)
Camera/mic preview, device selection, permission states, mic level meter, title/category/visibility/description form with save/create session, pre-broadcast checklist via derived flags (`camOk`, `micOk`, `titleOk`, `canGoLive`), start broadcasting (create/prepare/start, WHIP publish, publisher verification loop 12×1.5s, marks LIVE only after backend verification), broadcast state machine, recovery states, track replace on device switch during live, end/cancel confirm modal, stop/end/cancel fallback chain, connection status polling every 8s, mobile sticky Go LIVE bar, theme-aware via design tokens. Missing: cover image upload, audience/moderation settings, network readiness check, explicit checklist UI component, analytics.

### LiveRoomPage (449 lines)
WebRTC (WHEP) playback with phase overlay, recovery indicator, health metrics (RTT/kbps), join/leave/heartbeat (20s), chat (load + send + socket), viewer count, mute/fullscreen/autoplay handling, ended state, transport note when no playable URL. No related streams, no creator follow, no gift/reaction, no share, no expandable chat drawer on mobile.

## The 10 surfaces

1. Discovery (LiveDiscoveryPage)
2. Creator Studio (LiveCreatorStudioPage)
3. Live Room (LiveRoomPage)
4. WHIP publisher (`webrtc/webrtc-publisher.ts`)
5. WHEP player (`webrtc/webrtc-player.ts`)
6. HLS fallback (MediaMTX :8888)
7. Socket.io `/live` namespace (hooks `useLiveSocket`)
8. Backend control plane (`backend/src/live/*`)
9. MediaMTX streaming engine (1.21.3)
10. Observability/health (`/health/streaming`, metrics :9998)

## Milestones and evidence

- Stage 2.2 (2026-11-22): controlled publisher verification passed — `STAGE_2_2_CONTROLLED_PUBLISHER_VERIFICATION_REPORT.md`.
- Stage 2.3 production integration verification — `STAGE_2_3_PRODUCTION_INTEGRATION_VERIFICATION_REPORT.md`.
- Stage 2.5 security & access control — `STAGE_2_5_SECURITY_AND_ACCESS_CONTROL_REPORT.md`.
- Stage 3 (browser harness refactor) — `STAGE_3_*` reports including `STAGE_3_PHASE_1_IMPLEMENTATION_REPORT.md`.
- Stage 4: NOT APPROVED — see `LIVE_REMAINING_GAPS.md`, `STAGE_4_READINESS_GATE_REPORT.md`, `STAGE_4_2_REMAINING_GAPS.md`.

## Historical "absent" claims (superseded)

Docs dated 2026-11-14 (e.g. `08_API_SPECIFICATION.md` §11) marked chat/gifts/moderation/analytics/heartbeat/node-register/viewer-list/WS `/live` as "NOT IMPLEMENTED". These are superseded by Stage 2.x/3 implementations for core lifecycle/playback/publisher-verify; chat + socket are implemented; gifts/moderation/analytics UI and backend remain partially absent (see gaps). Treat 2026-11-14 status tables as historical.

## Current status vs planned

**Status banner:** Stage 4 NOT APPROVED — not production-ready. See `LIVE_REMAINING_GAPS.md`.

- Implemented (code-reviewed + partial runtime): session lifecycle, WHIP publish, WHEP playback, publisher verification loop, ICE config, track replace, chat + socket, join/leave/heartbeat.
- Runtime-verified: Stage 2.2 harness (2026-11-22).
- Not runtime-verified: full Docker+DB+Redis+MediaMTX E2E in all paths; contract against pinned 1.21.3 external auth.
- Planned (design only / not implemented): LiveKit-primary SFU migration, 16-participant SFU, gifts/moderation/analytics/viewer-list UI, co-host, games, LiveEnd summary, LiveModeration, LiveOpsCenter, follow actions, pagination/sort, Nepal/category aggregation.

## Cross-links

`LIVE_ARCHITECTURE.md`, `LIVE_BACKEND.md`, `LIVE_FRONTEND.md`, `LIVE_WEBRTC_AND_MEDIAMTX.md`, `LIVE_RECOVERY_AND_RELIABILITY.md`, `LIVE_SECURITY.md`, `LIVE_TESTING_AND_VERIFICATION.md`, `LIVE_REMAINING_GAPS.md`, `../architecture/SYSTEM_ARCHITECTURE.md`.

## Unknowns / open questions

- Exact MediaMTX external auth payload fields not runtime-verified against 1.21.3.
- TURN vendor/config final decision pending.
- CDN vendor/config final decision pending.
- Node registry/assignment at scale not implemented.

