# LIVE Discovery — Design & Integration Audit

**Date:** 2026-11-15  
**Scope:** `apps/user/src/features/live/**` (discovery + room touchpoints), `backend/src/live/**`, routing/nav, prior LIVE docs.  
**Method:** Static source inspection (no runtime stack executed in this pass).

## 1. Existing page structure

- **Routes (registered):** `apps/user/src/App.tsx` and `apps/user/src/app/App.tsx` both register:
  - `/live` -> `LiveDiscoveryPage` (public)
  - `/live/studio` -> `LiveCreatorStudioPage` (protected)
  - `/live/:id` -> `LiveRoomPage` (public route wrapper)
- **Navigation:** `Shell.tsx` includes `LIVE` in primary sidebar nav (`/live`, match `/live*`) and mobile "More" items.
- **Discovery page (`LiveDiscoveryPage.tsx`):** Minimal card grid. Header with title, "Creator Studio" link, refresh. Calls `useLiveSessions('LIVE')`. Renders loading/error/empty + simple session cards (status badge, viewer count, title, description) linking to `/live/:id`.
- **Components:** No dedicated discovery components; logic inline in page. Reusable formatting in `utils/liveFormatting.ts`, errors in `utils/liveErrors.ts`.
- **Room/Studio:** Functional WebRTC-focused implementations exist; outside primary redesign scope except navigation compatibility.

## 2. Existing design problems

- Generic light/gray utility styling inconsistent with TikNP premium dark glassmorphism shell (`#07080d/#0B0C10` surfaces, pink `#F23868` accents, gradients, blur) defined in `index.css` and `sidebar.css`.
- No featured/hero stream, no category rails, no sectioning (popular/recent/etc.), no cinematic thumbnails.
- No search, no debounced filtering, no pagination/load-more, no skeleton states, no premium empty/error states.
- Creator identity/avatar not shown (API doesn't return them). Viewer/status presentation not premium.
- Responsive layout basic; not tuned for featured/cinematic/mobile category scrolling.

## 3. Existing backend endpoints (discovery-relevant)

`/live` controller:
- `GET /sessions?status=&limit=` -> `{ success, message, data }` (default when no status: PREPARING/PUBLISHING/LIVE).
- `GET /sessions/:id`, `GET /sessions/:id/viewers/count`, playback/chat/join/leave/heartbeat etc.
- Authenticated: create/update/start/stop/verify/connection-status/report-connection/chat send/creator me+history.
- Internal: `/internal/live/mediamtx/auth`, node register/heartbeat/list.

## 4. Existing response structures

`LiveSessionsService.toPublic()`:
`{ id, creatorId, title, description, status, visibility, streamPath, startedAt, endedAt, peakViewers, totalComments, totalGifts, failureReason, createdAt, updatedAt }`
`listSessions/getSession` augment with `viewerCount` (Redis or DB active viewer count).

**Missing for premium discovery:** creator username/display name/avatar/verified, thumbnail URL, category/language, pagination metadata, server-side search/category filter.

## 5. Existing real-time events

Gateway namespace `/live` (JWT socket):
- Client->server: `live.session.join`, `live.session.leave`, `live.chat.send`, `live.viewer.heartbeat`.
- Server->client: `live.session.joined`, `live.viewer.joined`, `live.viewer.left`, `live.viewer.count.updated`, `live.chat.message`, `live.chat.ack`, `live.error`.
- `emitSessionState` emits `live.session.updated` but no callers found. `useLiveSocket` is session-scoped (joins session room); no global discovery broadcast observed.

## 6. Missing frontend/backend integration (discovery)

- No server-side search/category/pagination; `listSessions` only `status`+`limit`.
- No creator profile hydration in session payloads.
- No thumbnail/category fields in entity/DTO/API.
- No discovery-level realtime subscription for session lifecycle; discovery page has no socket usage.
- `LiveDiscoveryPage` lacks search, categories, featured, sections, premium states, realtime refresh.

## 7. Route and navigation status

- LIVE routes and sidebar/mobile LIVE navigation already present and wired (`/live`, `/live/studio`, `/live/:id`) in inspected app shells. No route registration gap found.

## 8. Implementation direction

- **Backend (additive):** extend `GET /live/sessions` with optional `q`, `offset`, bounded `limit`, and include lightweight creator summary from joined `creator` relation; preserve existing envelope/fields. No fake LIVE status; visibility rules preserved.
- **Frontend:** premium dark glass redesign aligned with shell/sidebar tokens; real data only; deterministic featured pick from real active LIVE sessions; category nav based on supported/data-present values (no fake filtering claims); debounced server search; skeleton/empty/error/retry states; responsive featured + grids; refresh/poll strategy for discovery updates. Document limitations where global lifecycle events unavailable.
- **Constraints:** only `LIVE` status gets LIVE badge; `PUBLISHING`/`PREPARING` etc not shown as LIVE badge; no invented APIs/events/fields without implementation.

## 9. Inspection notes

- `isLiveStatus` helper currently returns true for `PUBLISHING` and `LIVE` — must be corrected for badge semantics while preserving other status labeling.
- `liveApi.listSessions` currently accepts only `status`/`limit`; must be extended to pass supported query params.
- `LiveSession` entity has no category/thumbnail columns; backend `toPublic` must expose creator summary (username/full_name/avatar/is_verified/public_id) via relation when available.
- Discovery cannot use `useLiveSocket` as-is because it auto-joins a session; implement safe refresh/polling and avoid creating duplicate session-join side effects.

