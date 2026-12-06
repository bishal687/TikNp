# AVYRA — Upgrade & Maintenance Guide

Operational notes for anyone extending the monorepo. Read this before changing a
feature that spans the React app, the NestJS API, and Postgres.

## 1. Stack & services

| Piece | Where | Dev URL |
|---|---|---|
| User app (React 19 + Vite 6 + Tailwind 4 + PWA) | `apps/user` | http://localhost:5173 |
| Admin app | `apps/admin` | http://localhost:5174 |
| API (NestJS 12 + TypeORM + Postgres + Redis + RustFS + MediaMTX) | `backend` | http://localhost:3001/api/v1 |
| Database | container `avyra-postgres` | — |
| Backend container | `avyra-backend` | only `./backend/src` is bind-mounted |

Health check:

```bash
curl -s http://localhost:3001/api/v1/platform/config
```

Restart workflow (backend compiles on start / watch):

```bash
docker restart avyra-backend
# wait for the health endpoint to answer 200 again (30–90 s)
```

Migrations run automatically at boot (`migrationsRun: true` in `app.module.ts`).
Never edit an already-applied migration — add a new one with a larger timestamp.

### Docker brand naming (AVYRA)

Containers, networks and image tags are lowercase `avyra-*`
(`avyra-backend`, `avyra-postgres`, `avyra-redis`, `avyra-rustfs`,
`avyra-mediamtx`, `avyra-mediamtx-auth-proxy`, `avyra-coturn`, network
`avyra-network`, image `avyra-mediamtx`). Workspace packages are `avyra`,
`avyra-user`, `avyra-admin`, `avyra-backend`, `@avyra/shared`.

Volume **keys** in both compose files intentionally keep their old identifiers
(`AVYRA_postgres_data`, `AVYRA_redis_data`, `AVYRA_rustfs_data`) so an existing
data volume is reused. The compose project prefix still derives from the original
project folder name; renaming it or the volume keys starts empty volumes.

Dev stack credentials (also the values prefilled on the login screen):

```
aarav@avyra.np / avyra123
```

Renaming the SQL identifiers for an **existing** dev volume (only needed if the
cluster was initialized with legacy identifiers or uppercase `AVYRA`):

```bash
# role and database, adjust the old names to what psql \du / \l shows
docker exec -it avyra-postgres psql -U AVYRA -d postgres \
  -c 'ALTER ROLE "AVYRA" RENAME TO avyra;'
docker exec -it avyra-postgres psql -U avyra -d postgres \
  -c 'ALTER DATABASE "AVYRA" RENAME TO avyra;'
docker exec -it avyra-postgres psql -U avyra -d avyra \
  -c "ALTER ROLE avyra WITH PASSWORD 'avyra_password';"
```

Object storage uses bucket `avyra` (auto-created on first upload). Media stored
in the old bucket is not moved automatically — mirror the old bucket into
`avyra` if you need the existing files. Existing dev accounts keep their old
emails; `npm run seed:dev --workspace apps/user` registers the new
`@avyra.np` accounts.


## 2. Source layout

- `apps/user/src/context/AVYRAContext.tsx` — app state, all server syncs, actions.
- `apps/user/src/services/coreApi.ts` — typed client for `/api/v1` (auth, posts,
  drafts, media, wallet, gifts, dashboard, live).
- `apps/user/src/services/platformClient.ts` — legacy-shaped platform calls
  (live rooms, battles, recordings); also uses the core JWT.
- `apps/user/src/screens/*` — feature screens; `components/*` — shared UI.
- `backend/src/<domain>/` — controller + service + entities per domain.
- `backend/src/database/migrations/` — schema + seed migrations (all applied on boot).
- `docs/` — this guide plus architecture/API/auth docs.

## 3. API conventions

- Every controller returns `{ success, message, data }`; `coreFetch` unwraps
  `data` automatically. Errors surface as `ApiError(message, status)`.
- Authenticated calls carry `Authorization: Bearer <access token>`; access
  tokens last 15 min and `coreFetch` silently refreshes on 401.
- Public user ids are `public_id` UUIDs; posts use `srv_post_<uuid>` client-side
  (strip the prefix before calling `/posts/:id`).
- Feature flags for demo data: `DEMO_SEED = import.meta.env.DEV && !hasCoreToken()`.
  Signed-in sessions run `purgeDemoContent` so seeded rows never mix with real data.
- Admin surface (`apps/admin`) signs in through `POST /auth/login` and then
  verifies `GET /auth/me`. A user is staff when they have a `staff_roles` row or
  their DB id is listed in `ADMIN_USER_IDS` (treated as `SUPER_ADMIN`). Without
  one of those, `/admin/*` endpoints answer 403. `GET /admin/overview` (permission
  `overview:read`) feeds the admin dashboard; `admin/catalog` and
  `admin/withdrawals` cover gift/package management and payout review.

## 4. Media, drafts & publishing

1. Media is uploaded as base64 to `POST /api/v1/media/upload`
   (max **120 MB**, backend body limit 160 MB, nginx 160 MB). Response:
   `{ url: '/api/v1/media/<key>' }`.
2. Recorded clips (`blob:` / `data:`) are session-only. They must be uploaded
   **before** creating/publishing a post — `publishOrSavePost` in
   `AVYRAContext.tsx` does this automatically and errors on missing/oversized blobs.
3. Drafts: `POST /posts` with `isDraft: true` attaches a media row
   (`processing_status = completed`) and returns `{ postId, status: 'draft' }`.
   List with `GET /users/me/drafts`; publish with `POST /posts/:id/publish`;
   delete with `DELETE /posts/:id/draft`.
4. Publish verifies the storage object still exists. Reusing a media key whose
   post was deleted produces "Media not fully uploaded" — upload a fresh file.
5. `GET /posts/:id` may omit a top-level `videoUrl`; the client derives it from
   `media[]` (`normalizeCorePost`), so always populate `media` in responses.

## 5. Gifts (server-authoritative)

Frontend catalog (`apps/user/src/data/seedData.ts` `GIFT_CATALOG`) is UI
metadata (emoji/tier). The server catalog is the source of truth for ids,
prices, availability and wallet debits.

- `gifts.code` (`g_rose`, `g_momo`, …) maps the client catalog to server rows.
  Seeded by `20261206060000000-gift-catalog-codes.ts`; `GiftService.toDto`
  exposes `code`.
- Send paths:
  - Direct/profile: `POST /gifts/send { recipientId (username or UUID), giftId, idempotencyKey }`
  - LIVE: `POST /live/sessions/:id/gifts { giftId, idempotencyKey, battleId?, battleSide? }`
  - Post/feed: `POST /posts/:id/gifts { giftId, idempotencyKey }`
- `sendGift` / `sendGiftPackage` in `AVYRAContext.tsx` resolve the catalog code
  to the server UUID, call the API **before** any local optimistic update, then
  run `syncWallet()` so balance/history come from the server.
- Live sessions store the backend UUID in `LiveSession.serverRoomId` (set from
  `POST /live/rooms` and room listings). Without it, sends fall back to a direct
  gift to the host username (no battle/goal scoring).
- `CHK_gift_sends_target` allows at most one of `session_id`/`post_id`
  (direct gifts have neither) — see `20261206070000000-gift-send-direct-target.ts`.
- Adding a gift: add the catalog row + migration code + matching `coin_price`;
  client only needs the new code entry.

## 6. Sync loop

`syncAllRef` polls every ~20 s while signed in: restore session, server LIVE
rooms, posts (preserves unpublished local drafts), drafts, notifications,
wallet/gift history, inbox, creators, battles, live chat. Server data always wins
over seeded data; local drafts are the only client-owned rows.

## 7. Known dev pitfalls

- **Windows filename casing.** Imports use uppercase names such as
  `types/AVYRA.ts`, `engine/AVYRAAlgorithms.ts`, `services/AVYRAEffects.ts`.
  Tooling can silently lowercase these files on a case-insensitive FS, which then
  fails `tsc -b` with TS1261. Rename back to the imported casing
  (`mv x.ts .tmp && mv .tmp X.ts`).
- **BOM in package.json.** `vite-plugin-pwa` does `JSON.parse(package.json)`; a
  UTF-8 BOM breaks the build. Keep package.json files BOM-free.
- `timestamptz` columns lock to a timezone on first insert; add timestamptz
  columns in migrations, not via entity sync.
- Provider keys are lowercase in API requests (`khalti`, `esewa`).
- Blob URLs from recordings/media capture die on refresh — persist by uploading.
- The PWA service worker caches old bundles; hard-reload when testing builds.

## 8. Verification checklist for changes

```bash
# frontend
cd apps/user && npx tsc -b && npm run build

# backend
cd backend && npx tsc -p tsconfig.build.json --noEmit
docker restart avyra-backend   # migrations + compile

# smoke
curl -s http://localhost:3001/api/v1/gifts/catalog?limit=100 | head -c 300
# login and exercise: feed, like, comment, upload/post, draft publish, gift send
```

UI checks: reload after backend is healthy and confirm the browser devtools
console has no 4xx/5xx and no error logs.

## 9. Current gaps / intentional legacy

- Most `apps/admin` pages (Users, Finance, Operations, CRM, etc.) are still
  demo screens backed by `apps/admin/src/data/demo.ts`. Only Dashboard
  (`/admin/overview`), Gifts (`/admin/catalog`) and Payout review
  (`/admin/withdrawals`) call real APIs; the backend has no endpoints for the
  other admin page categories yet.
- Autonomous gift rules, gift packages scheduling, PK battle simulation and some
  LIVE stage state still run client-side; they are UI-side simulations layered on
  top of real rooms/battles when those exist.
- `apps/user/server.ts` + `server/modules/*` is the legacy Express mock server;
  it serves AI Studio proxy/dev helpers only. Do not route new features through it.
- AI Studio screens remain but the route is no longer linked from the desktop
  rail, More sheet, Profile or Create sheet. It needs the legacy Express AI proxy
  (`npm run server` in `apps/user`); the standard Vite dev server proxies `/api`
  to the Nest backend, which has no `/api/ai/*` routes. Decide with the product
  owner before deleting the route entirely.
- Live gifting requires an active backend LIVE session; with no MediaMTX rooms,
  only direct/post gifts can be exercised.

## 10. Branding assets

The AVYRA mark comes from one master artwork (ribbon "A" + play emblem, wordmark,
tagline). Derived files live in `apps/user/public` and are mirrored to
`apps/admin/public`:

- `logo.png` — full lockup (emblem + wordmark + tagline)
- `logo-192x192.png` / `logo-512x512.png` — square emblem, used by PWA manifest,
  favicon fallback, in-app `AVYRAPlayLogo`, and admin header
- `logo-maskable-512x512.png` — emblem at 82% on `#090612` for Android maskable
- `apple-touch-icon.png` — 180px square
- `favicon.svg` — 96px raster of the emblem embedded as base64
- `apps/user/public/assets/images/img_launcher_emblem.jpg` — launcher artwork

`AVYRAPlayLogo` and `AVYRAWordmark` in `apps/user/src/components/CommonComponents.tsx`,
plus `Logo` in `apps/admin/src/components/ui.tsx`, are the only places UI renders
brand marks — change them there rather than duplicating image markup. The English
tagline is `splashTagline` in `apps/user/src/i18n/locales/en.json`. Regenerate the
derived PNG sizes from the master art if the logo changes, and hard-reload to
clear the PWA icon cache.

