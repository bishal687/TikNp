# LIVE Dependency Map

**Date:** 2026-11-14  
**Purpose:** Identify shared dependencies before LIVE removal and define preservation boundaries.

## Systems that MUST remain functional

- Authentication and authorization (`auth` module, guards, JWT, cookies, `AuthContext`, `ProtectedRoute`)
- User profiles (`users`, profile pages, avatars)
- Creator profiles (profile/studio surfaces)
- Follow and unfollow (`follows` module, following/followers pages)
- Notifications unrelated to LIVE (`notifications` module/pages)
- Messaging and chat (`messaging` module, inbox/messages)
- Wallet (`wallet` module/pages, balances, ledger)
- Coins and payment integrations (wallet recharge, payment providers, transaction history)
- Gift economy components used outside LIVE (gift catalog records/entity where reusable)
- Creator earnings and withdrawal ledger (`creator_earnings`, `creator_earnings_sources`, withdrawals, financial records) — **data must be preserved**
- User database
- Media upload system for ordinary posts (`posts`, storage, uploads)
- Video feed / video playback / comments / likes / saved posts
- Search and discovery
- Admin dashboard (non-LIVE sections)
- Moderation infrastructure used by other features (general moderation/reporting outside LIVE-specific tables/entities)

## Direct LIVE dependencies (to remove)

### Frontend
- `apps/user/src/App.tsx`: imports/routes for `Live`, `LiveRoom`, `LiveBroadcast`, `LiveCreator`, `LiveEnd`, `CoHost`, `LiveModeration`, `LiveOpsCenter`
- `apps/user/src/components/Shell.tsx`: nav entries to `/live`, LIVE badges/pills/dots, mobile more LIVE item
- `apps/user/src/components/live/**`: all LIVE UI/runtime components
- `apps/user/src/pages/Live*.tsx`, `apps/user/src/pages/CoHost.tsx`: LIVE pages
- `apps/user/src/index.css`: LIVE discovery/room/badge styles and related animations
- `apps/user/src/components/ui.tsx`: LIVE-only status/variant support if unused after removal (verify)

### Backend
- `backend/src/app.module.ts`: `LiveModule`, `liveConfig`
- `backend/src/config/index.ts`: `liveConfig` (MediaMTX URLs, webhook secret, token/heartbeat settings)
- `backend/src/live/**`: entire module (controller/service/gateway/entities)
- `backend/src/moderation/entities/live-*`: LIVE moderation entities
- `backend/test/live.verify.ts`
- `backend/dist/live/**`, `backend/dist/moderation/entities/live-*`, `backend/dist/database/migrations/*live*` (generated artifacts)

### Infra/config
- `docker-compose.yml`: `mediamtx` service, `backend.environment.MEDIAMTX_API_URL`, `backend.depends_on.mediamtx`
- `mediamtx.yml`, `mediamtx.docker.yml`

## Shared/coupled components requiring careful handling

| Component | Current LIVE coupling | Preserve | Required change |
|---|---|---|---|
| `backend/src/gifts/gifts.module.ts` | Imports `LiveModule`, registers `LiveSession` entity | Gift catalog API/entity (`Gift`) and financial/send records in DB | Remove `LiveModule`/`LiveSession` dependency; decouple or disable `POST /gifts/send` (session-based live gift sending has no non-live target in current system) |
| `backend/src/gifts/gift.service.ts` | Finds `LiveSession`, requires status `LIVE`, emits `liveGateway.emitGift`, ingests earnings with `liveSessionPublicId` | Wallet ledger integrity, gift records, no deletion of gift/transaction data | Remove LiveSession/LiveGateway usage; remove live-only send flow or replace with explicit unsupported behavior if endpoint retained; do not touch historical DB rows |
| `backend/src/gifts/gift.controller.ts` | `POST /gifts/send` requires `sessionId` | `GET /gifts` catalog | Keep catalog endpoint; remove/retire live-session send endpoint to avoid broken LIVE dependency |
| `backend/src/gifts/entities/gift-send.entity.ts` | `session_id` FK/relation to `LiveSession` | **Historical records and table** | Decouple entity relation/import from removed LiveSession entity (nullable FK remains in DB; code must compile without live entity) |
| `apps/user/src/pages/GiftCatalog.tsx` | Lists active `/live` sessions, sends gifts to session, imports `LiveGiftAnimation`, LIVE-oriented UI copy | Gift catalog browsing UX if still meaningful | Remove live session selection/send flow and live animation/socket coupling; keep as catalog-only or remove page/route if purely live-gift UX (decision documented in removal report) |
| `apps/user/src/components/live/LiveGiftAnimation.tsx` | Used by GiftCatalog | None outside LIVE/gift-live flow | Remove with live components; GiftCatalog must stop importing it |
| `backend/src/earnings/earnings.module.ts` | Registers `LiveSession` entity | Earnings module/financial records | Remove `LiveSession` entity injection/import |
| `backend/src/earnings/earnings.service.ts` | Resolves live session IDs, `getByLive`, live-session counts in summary, `liveSessionPublicId` ingest param | **All earnings/sources records and withdrawal/ledger links** | Remove `LiveSession` repository usage and live-only methods/fields; keep ingest for historical-compatible source records without requiring live entity; preserve DB data |
| `backend/src/earnings/earnings.controller.ts` | `GET live/:sessionId` | Summary/transactions/pending/export endpoints | Remove live-session endpoint |
| `backend/src/earnings/entities/creator-earnings-source.entity.ts` | Relation to `LiveSession` | **Entity/table/data** | Remove relation decorator/import to deleted live entity (column remains in DB); keep financial fields |
| `backend/src/database/migrations/1700000000008-add-creator-earnings.ts` | FK `live_session_id -> live_sessions` | **Migration history and production data** | Do **not** edit applied migration behavior destructively; do **not** run drops; document for future schema strategy |
| `apps/user/src/pages/Earnings.tsx` | "LIVE gifts" copy, link `/live/create`, may fetch live session earnings | Earnings page core | Remove LIVE-specific UI/actions/endpoints |
| `apps/user/src/pages/Admin.tsx`, `AdminAnalytics.tsx`, `AdminCommunications.tsx` etc. | Mock/demo LIVE stats/labels/tabs | Admin dashboard overall | Strip LIVE-specific items only |
| `backend/src/users` / blocks | Used by LIVE service for viewer block checks | User/block systems | No change |
| `backend/src/auth` | LIVE guards/controller/gateway auth | Auth system | No change |
| Redis | LIVE presence keys/heartbeat used Redis | Messaging/queues/caching unrelated features if any | No change to Redis infra; remove LIVE key usage in code |
| WebSockets (`socket.io`) | LIVE gateway uses namespace `/live`; messaging may use sockets too | General messaging/notification realtime if present | Remove only LIVE gateway/namespace and LIVE client usage; verify messaging gateway remains |
| `socket.io` / `socket.io-client` deps | Used by LIVE and possibly messaging/notifications | Shared deps | Remove only if confirmed unused after LIVE cleanup (check messaging/notifications first) |

## Explicit non-LIVE areas (do not modify functionally)

- `posts`, `feed`, `explore`, `search`, `hashtags`, video upload/playback
- `wallet` balances/recharge/payment flows unrelated to live gifting
- `withdrawals` and payout records
- `messaging` conversations/messages
- `notifications` (non-live types only as applicable)
- `users`, `follows`, `auth`
- `minio`/storage config, postgres/redis containers

## Decisions requiring implementation-time care

1. **Gift sending:** currently only to LIVE sessions. Preserving "gift catalog" is possible; "send gift" as implemented is LIVE-only and must be removed or safely disabled without breaking wallet/financial integrity.
2. **GiftSend records:** retain DB records; update entity/model to not require LiveSession class.
3. **Earnings:** remove `GET /creator/earnings/live/:sessionId` and live-session joins/counts in code; keep all monetary/source records intact.
4. **Admin LIVE pages:** `LiveModeration` and `LiveOpsCenter` are LIVE-specific admin surfaces routed in app/admin sections — remove them and clean nav/routes; keep rest of admin.
5. **CoHost:** LIVE feature page/route — remove.
6. **Migrations:** existing migrations referencing live tables/FKs must not be destructively rewritten for applied DBs; cleanup plan will propose safe forward strategy only.
