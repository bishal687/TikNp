# Architecture

AVYRA is a monorepo with two independent React frontends and a NestJS modular backend. PostgreSQL is the source of truth; Redis handles cache, sessions, and transient state. LIVE streaming uses MediaMTX as the media engine with the backend as control-plane authority.

---

## System diagram

```text
                           â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
                           â”‚         Browser / Client             â”‚
                           â”‚   React 19 + Vite (port 5173/5174)   â”‚
                           â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¬â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
                                          â”‚ HTTPS/WSS (same-origin /api)
                                          â–¼
â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
â”‚                    Vite Dev Proxy (port 5173)                               â”‚
â”‚  /api/* â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â–¶ http://localhost:3001/api/v1/*        â”‚
â”‚  /socket.io â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â–¶ http://localhost:3001/socket.io       â”‚
â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
                                          â”‚
                                          â–¼
â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
â”‚                    NestJS Backend (port 3001)                               â”‚
â”‚                                                                             â”‚
â”‚  â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”  â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”  â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”  â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”   â”‚
â”‚  â”‚ AuthModule  â”‚  â”‚ UsersModule â”‚  â”‚ PostsModule â”‚  â”‚   FeedModule    â”‚   â”‚
â”‚  â”‚ WalletMod.  â”‚  â”‚ MessagingModâ”‚  â”‚ Notif. Mod. â”‚  â”‚  ExploreModule  â”‚   â”‚
â”‚  â”‚ GiftsModule â”‚  â”‚   LiveMod.  â”‚  â”‚ MediaModule â”‚  â”‚  AdminCatalogM. â”‚   â”‚
â”‚  â””â”€â”€â”€â”€â”€â”€â”¬â”€â”€â”€â”€â”€â”€â”˜  â””â”€â”€â”€â”€â”€â”€â”¬â”€â”€â”€â”€â”€â”€â”˜  â””â”€â”€â”€â”€â”€â”€â”¬â”€â”€â”€â”€â”€â”€â”˜  â””â”€â”€â”€â”€â”€â”€â”€â”€â”¬â”€â”€â”€â”€â”€â”€â”€â”€â”˜   â”‚
â”‚         â”‚                â”‚                â”‚                    â”‚            â”‚
â”‚         â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”´â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”´â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜            â”‚
â”‚                           â”‚                                                 â”‚
â”‚         â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¼â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”      â”‚
â”‚         â”‚                 â”‚                                         â”‚      â”‚
â”‚   â”Œâ”€â”€â”€â”€â”€â–¼â”€â”€â”€â”€â”€â”    â”Œâ”€â”€â”€â”€â”€â”€â–¼â”€â”€â”€â”€â”€â”€â”                           â”Œâ”€â”€â”€â”€â”€â”€â–¼â”€â”€â”€â”€â”€â”€â”
â”‚   â”‚ PostgreSQLâ”‚    â”‚     Redis   â”‚                           â”‚  Socket.IO  â”‚
â”‚   â”‚  (port 5432)â”‚    â”‚  (port 6379)â”‚                           â”‚   (realtime)â”‚
â”‚   â””â”€â”€â”€â”€â”€â”¬â”€â”€â”€â”€â”€â”˜    â””â”€â”€â”€â”€â”€â”€â”¬â”€â”€â”€â”€â”€â”€â”˜                           â””â”€â”€â”€â”€â”€â”€â”¬â”€â”€â”€â”€â”€â”€â”˜
â”‚         â”‚                 â”‚                                         â”‚
â”‚         â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”´â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
â”‚                           â”‚
â”‚                           â–¼
â”‚                    â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
â”‚                    â”‚  MediaMTX   â”‚
â”‚                    â”‚  (LIVE S3)  â”‚
â”‚                    â”‚ RustFS (S3) â”‚
â”‚                    â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
```

---

## Ports

| Service | Port | Notes |
|---|---|---|
| User app (Vite) | 5173 | Frontend dev server |
| Admin app (Vite) | 5174 | Admin console dev server |
| NestJS API | 3001 | Backend REST API (`/api/v1`) |
| PostgreSQL | 5432 | Primary database |
| Redis | 6379 | Cache, sessions, rate limiting |
| RustFS (S3) | 9000 / 9001 | Object storage for media |
| MediaMTX | 8888 / 8889 / 8189 / 8554 | LIVE streaming (HLS / WHIP-WHEP / RTSP) |

---

## Backend architecture

**Framework:** NestJS 12 (TypeScript, modular monolith)

**Response envelope:** All endpoints return `{ success: boolean, message: string, data: any }`.

**Validation pipe:** Global `ValidationPipe` with `whitelist: false`, `forbidNonWhitelisted: false`, `transform: true`. This means `@Body() body: any` handlers receive the full raw body without property stripping.

**Key modules:**

| Module | Responsibility |
|---|---|
| `AuthModule` | Register, login, refresh, logout, OAuth, password reset, email/phone verification |
| `UsersModule` | User profiles, follow/follower, directory |
| `PostsModule` | Video posts, drafts, publish, likes/saves/shares, comments |
| `FeedModule` | For-You feed, Following feed, trending |
| `WalletModule` | Coin balance, packages, purchases, ledger |
| `GiftsModule` | LIVE gifts, gift transactions |
| `LiveModule` | LIVE rooms, PK battles, MediaMTX integration |
| `MessagingModule` | Conversations, direct messages |
| `NotificationsModule` | Notification list, read/unread |
| `SearchModule` | Global search (users, posts, hashtags) |
| `ExploreModule` | Explore/discovery feed |
| `HashtagModule` | Trending hashtags |
| `MediaModule` | Media upload to RustFS (S3-compatible) |
| `MetricsModule` | HTTP metrics interceptor |
| `AdminCatalogModule` | Admin flags, gifts, force-end |

**Database:** PostgreSQL 16 via TypeORM. `synchronize: false`, migrations run on startup via `migrationsRun: true`.

**Cache/sessions:** Redis 7 for presence, cache, rate limiting, and transient data.

---

## Frontend architecture

**Framework:** React 19, Vite 6, Tailwind CSS 4, react-router-dom 7

**State management:** `AVYRAContext` (React Context + reducer) at `apps/user/src/context/AVYRAContext.tsx`. Holds auth state, posts, feed, notifications, conversations, wallet, preferences.

**API client:** `coreApi` at `apps/user/src/services/coreApi.ts`. Single API client per app. All product data flows through `coreFetch`, never raw `fetch` at component level.

**Response unwrapping:** `coreFetch` detects the NestJS envelope `{ success, message, data }` and returns `body.data` directly. Non-envelope responses are returned as-is.

**Authentication:** JWT access token (15 min TTL) stored in `localStorage` (`AVYRA_core_token`). Refresh token (7 day TTL) stored in `localStorage` (`AVYRA_core_refresh_token`). Automatic 401 â†’ refresh â†’ retry once.

**Vite proxy:** `/api` â†’ `http://localhost:3001`, `/socket.io` â†’ `http://localhost:3001` (with WebSocket support).

---

## Data flow per domain

| Domain | Frontend source | Backend module | Persistence |
|---|---|---|---|
| Auth / profile | `coreApi` â†’ `AVYRAContext` | `AuthModule`, `UsersModule` | PostgreSQL (`app_users`, `app_sessions`) |
| Feed / posts | `coreApi.posts/feed` | `PostsModule`, `FeedModule` | PostgreSQL (`app_posts`, `app_comments`) |
| Likes / saves | `coreApi` | `PostsModule` | PostgreSQL (inside post JSONB or relation tables) |
| Notifications | sync + socket `notification` | `NotificationsModule` | PostgreSQL (`app_notifications`) |
| Messaging | `coreApi.conversations/messages` + socket `dm` | `MessagingModule` | PostgreSQL (`app_conversations`, `app_messages`) |
| LIVE rooms | `platformApi.listLiveRooms` | `LiveModule` | MediaMTX + PostgreSQL |
| PK battles | `platformApi` battles | `LiveModule` | MediaMTX + PostgreSQL |
| LIVE chat | socket `livechat` | `LiveModule` | In-memory (ephemeral) |
| Wallet | `coreApi.wallet/purchase/verify` | `WalletModule` | PostgreSQL (`app_wallets`, `app_purchases`) |
| Gifts | `platformApi.gift-tx` | `GiftsModule` | PostgreSQL |
| Media upload | `coreApi.uploadMedia` | `MediaModule` â†’ RustFS | S3-compatible object storage |
| Search / Explore | `coreApi.search/directory` | `SearchModule`, `ExploreModule` | PostgreSQL |

