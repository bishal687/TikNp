# 01_REPOSITORY_AUDIT.md

**Date:** 2026-11-14  
**Scope:** Audit and implementation-foundation stage only. No application code rewritten, no migrations run, no cloud resources provisioned, no credentials added.

## 1. Repository locations

| Project | Location | Evidence / notes |
|---|---|---|
| **TikNP (Project A)** | Working directory: `C:\Users\Bishal\OneDrive\Desktop\Projects\TikNP` | Monorepo root with `package.json`, `apps/`, `backend/`, `docs/`, `infrastructure/`, `docker-compose.yml`. |
| **Git root (reported)** | `C:/Users/Bishal` (`git rev-parse --show-toplevel`) | Git metadata is anchored above the project folder in this environment; treat `C:\Users\Bishal\OneDrive\Desktop\Projects\TikNP` as the application root for all paths in this audit. |
| **MediaMTX (Project B)** | **Not cloned/installed locally as source repository** | Repo-wide search found no `mediamtx` source checkout (only `docs/live-mediamtx/` and `infrastructure/docker/mediamtx/`). Official repository: https://github.com/bluenviron/mediamtx. **Source-level inspection of the upstream repo contents is BLOCKED until the repo is cloned/made accessible.** |

## 2. TikNP structure (inspected)

### Frontend (`apps/user`, React 19 + TypeScript 5.6 + Vite 6 + Tailwind 4)
- **Entry:** `apps/user/src/main.tsx` — `BrowserRouter`, `AuthProvider`, `AuthModalProvider`, `SidebarDataContext`, `GuestProvider`, mounts `app/App`.
- **Routing:** dual route trees `apps/user/src/App.tsx` and `apps/user/src/app/App.tsx` (maintenance risk; both currently LIVE-free).
- **API/auth:** `src/services/api.ts` (fetch wrapper, bearer from `localStorage` `tiknp_access_token`, `credentials: 'include'`, timeout, 401 `tiknp:unauthorized` event), `shared/services/api.ts` re-export; `contexts/AuthContext.tsx`, `AuthModalContext.tsx`, `ProtectedRoute`, guest flows.
- **Realtime:** `socket.io-client` used in `contexts/SidebarDataContext.tsx` for chat namespace `/chat`.
- **Media (VOD/posts):** upload components/hooks (`pages/Upload.tsx`, `hooks/useVideoUpload.ts`, `components/upload/*`), `VideoDetail`, `CinematicVideoCard`, post interactions.
- **Pages/components:** rich set under `pages/` (feed, explore, search, profile, wallet/payments, gifts catalog, earnings, withdrawals, messages, notifications, studio, admin surfaces, etc.). **No active LIVE streaming pages/routes/components in source** (prior cleanup).
- **Design system:** `components/ui.tsx`, `components/Shell.tsx`, Tailwind styles (`index.css`, `styles/*`).

### Backend (`backend`, NestJS 12, TypeORM, PostgreSQL, Redis, Socket.IO)
- **Bootstrap:** `src/main.ts` — cookie-parser, global prefix `api/v1`, CORS from config, global `ValidationPipe` (whitelist, forbidNonWhitelisted, transform).
- **Config:** `ConfigModule` loads `app,database,redis,auth,storage,post,wallet,withdrawal` (`src/config/index.ts`); no LIVE/MediaMTX config.
- **Modules (registered in `app.module.ts`):** Auth, Follows, Posts, Feed, Health, Explore, Hashtag, Users, Notifications, Messaging, Wallet, Earnings, Gifts, Search, Withdrawals, Sidebar (+ Storage/MediaProcessing as applicable).
- **Database:** `TypeOrmModule.forRootAsync` Postgres URL, `synchronize:false`, `migrationsRun:true`, entities glob, migrations glob.
- **Realtime:** `messaging/messaging.gateway.ts` namespace `/chat` with JWT auth, rooms/presence (Redis-backed service patterns), send/read/typing/sidebar updates. No LIVE gateway.
- **Storage/processing:** S3-compatible storage (MinIO dev), presign flows; media processing with ffmpeg/ffprobe and Redis job tracking.
- **Tests:** `backend/test/*.verify.ts` (auth, feed, explore, messaging, notifications, wallet, withdrawals, gift, earnings, moderation, etc.) and `test/unit/*`. **No `live.verify.ts` in current source.**

### Data & infrastructure
- **PostgreSQL:** 16-alpine in root compose; 20 migrations (`1700000000000`–`1700000000019`), including historical live migrations `0007`, `0010`, `0015`.
- **Redis:** 7-alpine, AOF, passworded in compose; used for messaging/media-processing.
- **Object storage:** MinIO in compose.
- **Docker:** root `docker-compose.yml` (backend/postgres/redis/minio) and `backend/Dockerfile` (dev). Prompt 2 added additive `infrastructure/docker-compose.yml`, MediaMTX container config (`v1.15.0` pinned), K8s/Terraform scaffolding, monitoring foundation — **not wired into app runtime**.
- **Env:** root and backend `.env.example` define app/db/redis/jwt/storage/wallet vars; **no MediaMTX/TURN/LIVE env vars**.

## 3. Existing LIVE-related state (current codebase)

| Area | Current state | Reuse/handling |
|---|---|---|
| Frontend LIVE UI/routes | Removed from source (per `docs/live-removal/*`) | Rebuild on existing design system/shell/auth/API patterns; verify no stale `dist` artifacts shipped |
| Backend LIVE module/gateway/entities | Removed from source; not registered | New `live` domain to be implemented in future approved stage only |
| Historical DB artifacts | Migrations `0007` (live sessions/viewers/comments), `0010` (live moderation), `0015` (session management/token/heartbeat fields) exist; `gift_sends.session_id` and `creator_earnings_sources.live_session_id` persist as columns/FKs in history/entities | **Preserve data/migrations; no destructive changes.** New design must reconcile with existing schema/history (additive strategy) |
| Gifts/earnings coupling | Gift send is catalog-only in service/controller now; entities/earnings still carry historical live-session linkage fields | Reuse wallet/ledger/earnings pipelines carefully; do not modify financial records |
| Infra MediaMTX foundation | `infrastructure/docker/mediamtx` (v1.15.0 image/config), K8s/compose scaffolding | Reusable deployment/config baseline; requires control-plane auth integration and env hardening |

## 4. Dependency map (high level)

- **Client → API:** `apps/user` `api.ts` → NestJS `/api/v1` (JWT bearer + cookies/CORS).
- **Auth:** `auth` module/JWT guards/strategies ↔ users/refresh tokens; frontend auth contexts/guards.
- **Realtime:** frontend `SidebarDataContext`/messaging UI ↔ `MessagingGateway` `/chat` ↔ `MessagingService` ↔ Redis/DB.
- **Data:** Nest modules ↔ TypeORM entities ↔ PostgreSQL; migrations run on boot.
- **Media:** storage service (S3/MinIO), posts/upload flows, media-processing jobs (Redis/ffmpeg).
- **Economy:** wallet/coin packages/payment orders/ledger, gifts catalog/records, earnings sources/earnings, withdrawals — **financial integrity critical**.
- **Infra (foundation):** Docker compose stacks, K8s base/overlays, Terraform skeletons, Prometheus/Grafana configs (not production-wired).

## 5. Audit constraints and gaps

- **MediaMTX upstream repo not locally available:** cannot confirm file-level implementation details, exact API/hook names, or runtime behavior from source checkout in this environment. Required before source-level integration: clone `https://github.com/bluenviron/mediamtx` (pinned to the intended version, e.g. `v1.15.0`) or provide an accessible checkout.
- **Environment/runtime:** no evidence of running MediaMTX/TURN/CDN/K8s cluster in-repo; local execution not performed in this audit stage.
- **Documentation drift risk:** `docs/live-infrastructure/*` and `docs/live-removal/*` are primary prior artifacts but may not fully reflect all runtime nuances.

## 6. Required repository setup (MediaMTX)

1. Clone: `git clone https://github.com/bluenviron/mediamtx.git` (or add as approved submodule/vendor path) and checkout pinned tag/commit aligned with `infrastructure/docker/mediamtx` (`v1.15.0`).
2. Record exact commit/tag in integration docs and env/config.
3. Review official docs for that version (config, auth, Control API, WebRTC/HLS/RTMP paths, hooks, metrics) before implementing backend auth/hooks or frontend playback/publish flows.
4. Validate licensing/redistribution constraints if vendoring binaries/configs beyond container image usage.
