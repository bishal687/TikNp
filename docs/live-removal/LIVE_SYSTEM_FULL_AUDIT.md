# LIVE System Full Audit

**Date:** 2026-11-14  
**Scope:** Complete inventory of LIVE-related code/config/docs in TikNP (pre-removal)  
**Status:** Audit only — no deletions performed in this phase

## Summary

- Frontend LIVE pages: 8 (`apps/user/src/pages/Live*.tsx`)
- Frontend LIVE components: 20 (`apps/user/src/components/live/*`)
- Frontend route/entry integrations: `apps/user/src/App.tsx`, `apps/user/src/components/Shell.tsx`, `apps/user/src/index.css` (LIVE styles/animations)
- Backend LIVE module (source): 7 files under `backend/src/live/*`
- Backend LIVE moderation entities (source): 4 files under `backend/src/moderation/entities/live-*`
- Backend LIVE migrations (source): 3 files under `backend/src/database/migrations/*live*`
- Backend dist artifacts: compiled `dist/live/*`, `dist/moderation/entities/live-*`, `dist/database/migrations/*live*`
- Backend tests: `backend/test/live.verify.ts`
- Docs: extensive `docs/live/*`, `docs/backend/LIVE_*`, `docs/design*/*LIVE*`, `docs/design-discovery/**/live*`
- Infra/config: `mediamtx.yml`, `mediamtx.docker.yml`, `docker-compose.yml` (mediamtx service + `MEDIAMTX_API_URL`), `backend/src/config/index.ts` (`liveConfig`), `.env.example` (no LIVE vars) / `.env` (not audited for secrets here)
- Other LIVE-coupled modules: `gifts` (sends to live session, emits via `LiveGateway`), `earnings` (ingests `live_gift`, references `LiveSession`), admin pages `LiveModeration.tsx`, `LiveOpsCenter.tsx`, `CoHost.tsx` (routed under `/live/cohost`)

## Inventory (by area)

| Path | Type | Notes | Planned action |
|---|---|---|---|
| `apps/user/src/pages/Live.tsx` | Frontend page | LIVE discovery | Remove |
| `apps/user/src/pages/LiveRoom.tsx` | Frontend page | Viewer room/WebRTC playback/chat/reactions | Remove |
| `apps/user/src/pages/LiveBroadcast.tsx` | Frontend page | Creator broadcast (WHIP/WebRTC publish) | Remove |
| `apps/user/src/pages/LiveCreator.tsx` | Frontend page | Create/start stream | Remove |
| `apps/user/src/pages/LiveEnd.tsx` | Frontend page | End-of-stream screen | Remove |
| `apps/user/src/pages/LiveViewers.tsx` | Frontend page | Viewer management (appears un-routed) | Remove |
| `apps/user/src/pages/LiveModeration.tsx` | Frontend admin page | LIVE moderation UI (demo) | Remove (LIVE-specific) |
| `apps/user/src/pages/LiveOpsCenter.tsx` | Frontend admin page | LIVE ops/telemetry UI (placeholder) | Remove (LIVE-specific) |
| `apps/user/src/pages/CoHost.tsx` | Frontend page | Co-host invitation (demo), routed `/live/cohost` | Remove (LIVE flow) |
| `apps/user/src/components/live/*` (20 files) | Frontend components | Player, chat, gifts overlay, viewer drawer, context, etc. | Remove directory |
| `apps/user/src/App.tsx` | Frontend router | Imports/routes for all LIVE pages + admin live/live-ops | Modify: remove LIVE routes/imports |
| `apps/user/src/components/Shell.tsx` | Frontend nav | LIVE nav item, live pill/dot UI, mobile more LIVE entry | Modify: remove LIVE nav/indicators |
| `apps/user/src/components/ui.tsx` | Shared UI | May contain `status='live'`/`variant='live'` support | Modify carefully: remove LIVE-only variants if unused elsewhere |
| `apps/user/src/index.css` | Styles | `.badge-live`, large `/* ===== LIVE discovery page ===== */` / food-live blocks and animations | Modify: remove LIVE-specific styles |
| `apps/user/src/pages/GiftCatalog.tsx` | Frontend page | Sends gifts to LIVE sessions (`/gifts/send`), selects active `/live` sessions, uses `LiveGiftAnimation` | **Preserve route/page shell only if needed?** Gift sending is LIVE-session-bound; requires refactor/removal of LIVE coupling (see dependency map) |
| `apps/user/src/pages/Earnings.tsx` | Frontend page | Shows "LIVE gifts", links to `/live/create`, calls `/creator/earnings/live/:id` | Modify: remove LIVE-specific copy/links/endpoints usage if endpoint removed |
| `apps/user/src/pages/Admin.tsx`, `AdminAnalytics.tsx`, etc. | Frontend admin pages | Contain LIVE labels/stats/tabs in mock/demo content | Modify: remove LIVE-specific sections/references where purely LIVE |
| `backend/src/live/live.module.ts` | Nest module | Registers entities/service/controller/gateway; exports service/gateway | Remove |
| `backend/src/live/live.controller.ts` | Controller | `/live` REST + MediaMTX auth/webhooks | Remove |
| `backend/src/live/live.service.ts` | Service | Session lifecycle, Redis presence, MediaMTX integration, comments/viewers/moderation hooks | Remove |
| `backend/src/live/live.gateway.ts` | WS gateway | `/live` namespace realtime (join/chat/reaction/heartbeat/gift emit) | Remove |
| `backend/src/live/entities/live-session.entity.ts` | Entity | `live_sessions` | Remove (DB cleanup planned, not dropped) |
| `backend/src/live/entities/live-viewer.entity.ts` | Entity | `live_viewers` | Remove |
| `backend/src/live/entities/live-comment.entity.ts` | Entity | `live_comments` | Remove |
| `backend/src/moderation/entities/live-moderation-action.entity.ts` | Entity | `live_moderation_actions` | Remove (LIVE-specific moderation records) |
| `backend/src/moderation/entities/live-moderator-assignment.entity.ts` | Entity | `live_moderator_assignments` | Remove |
| `backend/src/moderation/entities/live-report.entity.ts` | Entity | `live_reports` | Remove |
| `backend/src/moderation/entities/live-viewer-restriction.entity.ts` | Entity | `live_viewer_restrictions` | Remove |
| `backend/src/database/migrations/1700000000007-add-live.ts` | Migration | Creates live tables | **Do not delete migration history blindly**; document/handle per safety plan |
| `backend/src/database/migrations/1700000000010-add-live-moderation.ts` | Migration | LIVE moderation tables | Preserve file history; no destructive execution |
| `backend/src/database/migrations/1700000000015-live-stage2-session-management.ts` | Migration | LIVE session management columns/indexes | Preserve file history; no destructive execution |
| `backend/src/database/migrations/1700000000008-add-creator-earnings.ts` | Migration | Creates `creator_earnings_sources` with `live_session_id` FK to `live_sessions` | **Shared/financial context** — must not be destructively altered; document dependency |
| `backend/src/app.module.ts` | Nest root | Imports `LiveModule`, loads `liveConfig` | Modify: remove LiveModule/liveConfig |
| `backend/src/config/index.ts` | Config | `liveConfig` (MediaMTX/webhook/heartbeat/token TTL) | Modify: remove `liveConfig` export/load if LIVE-only |
| `backend/src/gifts/gifts.module.ts` | Nest module | Depends on `LiveModule`, `LiveSession`, `User` | **Modify**: remove LIVE dependencies; reassess gift-send capability |
| `backend/src/gifts/gift.service.ts` | Service | Sends gift to `LiveSession`, requires session LIVE, emits via `LiveGateway`, ingests earnings as `live_gift` | **Modify heavily or disable live-send flow** (see dependency map) |
| `backend/src/gifts/gift.controller.ts` | Controller | `POST /gifts/send` takes `sessionId` (live) | **Modify**: remove/disable live-session gift send endpoint if no non-live target |
| `backend/src/gifts/entities/gift.entity.ts` | Entity | Gift catalog (shared) | **Preserve** |
| `backend/src/gifts/entities/gift-send.entity.ts` | Entity | Gift send records; has `session_id` FK to `live_sessions` | **Preserve data/schema records**; code refs to LiveSession entity must be decoupled |
| `backend/src/earnings/earnings.module.ts` | Nest module | Imports `LiveSession` entity | Modify: remove LiveSession dependency |
| `backend/src/earnings/earnings.service.ts` | Service | Resolves `liveSessionPublicId`, queries by live session, summary counts live sessions | Modify: remove LIVE-session-specific paths/fields while preserving financial records |
| `backend/src/earnings/earnings.controller.ts` | Controller | `GET /creator/earnings/live/:sessionId` | Modify: remove endpoint |
| `backend/src/earnings/entities/creator-earnings-source.entity.ts` | Entity | Has `live_session_id` relation | Preserve entity/financial data; decouple type import if needed |
| `backend/src/earnings/entities/creator-earning.entity.ts` | Entity | Financial record | Preserve |
| `backend/dist/live/*` | Build artifacts | Compiled LIVE module | Remove |
| `backend/dist/moderation/entities/live-*` | Build artifacts | Compiled LIVE moderation entities | Remove |
| `backend/dist/database/migrations/*live*` | Build artifacts | Compiled migrations | Remove compiled copies as build artifacts |
| `backend/test/live.verify.ts` | Test | LIVE verification script/test | Remove |
| `backend/tmp_live.txt` | Temp/debug | LIVE-related temp file | Remove if clearly obsolete |
| `docs/live/*` | Docs | LIVE architecture/stage reports | Archive/remove per cleanup; move summary into `docs/live-removal/` references |
| `docs/backend/LIVE_*.md` | Docs | LIVE backend docs | Remove/archive |
| `docs/design/*LIVE*`, `docs/design-system/*LIVE*` | Docs | LIVE design docs | Remove/archive |
| `docs/design-discovery/**/live*` and admin-live specs | Docs/specs | LIVE product specs | Remove/archive |
| `docker-compose.yml` | Infra | `mediamtx` service, `MEDIAMTX_API_URL` for backend, depends_on mediamtx | Modify: remove mediamtx service and LIVE-only env wiring |
| `mediamtx.yml` | Config | MediaMTX config pointing to backend live webhooks/auth | Remove (obsolete LIVE-only config) |
| `mediamtx.docker.yml` | Config | MediaMTX docker variant | Remove |
| `.env.example` | Env template | No explicit LIVE vars found | Review; ensure no stale LIVE vars added later |
| `.env` | Env (local) | May contain LIVE/MEDIAMTX secrets | Do not print secrets; remove LIVE-only keys if present (document) |
| `apps/user/src/pages/LiveCoHost.tsx`? | — | Not present; `CoHost.tsx` used instead | N/A |
| `node_modules/tiknp-user/src/pages/Live*`, `node_modules/tiknp-user/src/components/live/*` | Dependencies/build cache | Copies inside node_modules | **Do not delete node_modules**; ignore in source cleanup |

## Streaming/Provider References Found

- **MediaMTX:** backend live service/controller/config, docker-compose service, `mediamtx.yml`, `mediamtx.docker.yml`, frontend broadcast page uses WHIP/WHEP-style endpoints against mediamtx URL assumptions.
- **WebRTC:** used in LIVE broadcast/viewer pages and MediaMTX signaling; also generic term appears in non-live contexts? audit shows concentrated in live pages/components and docs/config — verify during removal.
- **RTMP/HLS:** mentioned in docs/config context historically; no active non-live usage identified in source beyond LIVE/docs.
- **LiveKit:** referenced in task/docs context; no active source integration found in grep sample except possibly docs — confirm none in code.
- **TURN/STUN:** likely referenced in LIVE WebRTC logic/docs if present; to be removed with LIVE implementation.

## Risk/Preservation Notes

- `GiftSend` and `CreatorEarningsSource` contain `live_session_id` / references to `live_sessions` in schema and entities; **do not drop tables or delete records**.
- `gifts` module currently cannot function for live sending without Live; catalog (`Gift` entity, `GET /gifts`) can remain.
- Earnings financial history must be preserved; LIVE-specific endpoints and live-session coupling in code must be removed/decoupled.
- `backend/dist` contains compiled live artifacts — removing source and rebuilding will clean; compiled files can be deleted now as generated artifacts.
- `node_modules` contains copied live files under `tiknp-user` package — out of scope for source edits.

