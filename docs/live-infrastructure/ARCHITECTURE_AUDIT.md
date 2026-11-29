# ARCHITECTURE_AUDIT.md

**Project:** TikNP — Dynamic, Auto-Scalable LIVE Streaming Platform  
**Phase:** Prompt 1 — Complete Infrastructure Audit & Architecture Foundation  
**Date:** 2026-11-14  
**Method:** Repository inspection only. No production code modified. No cloud resources provisioned. No destructive database operations executed.

## 1. Scope and evidence sources

Inspected paths (actual):
- Root: `package.json`, `docker-compose.yml`, `.env.example`, `README.md` (present), `apps/`, `backend/`, `docs/`, `packages/`
- Frontend: `apps/user/package.json`, `apps/user/src/main.tsx`, `apps/user/src/App.tsx`, `apps/user/src/app/App.tsx`, `apps/user/src/services/api.ts`, `apps/user/src/shared/services/api.ts`, `apps/user/src/contexts/*`, `apps/user/src/components/*`, `apps/user/src/pages/*`, `apps/user/src/hooks/*`, `apps/user/src/config/*`, `apps/user/src/styles/*`
- Backend: `backend/package.json`, `backend/Dockerfile`, `backend/.env.example`, `backend/src/main.ts`, `backend/src/app.module.ts`, `backend/src/config/index.ts`, `backend/src/auth/**`, `backend/src/messaging/**`, `backend/src/storage/**`, `backend/src/media-processing/**`, `backend/src/health/**`, modules/entities/controllers/gateways/migrations inventories
- Cleanup/docs: `docs/live-removal/LIVE_SYSTEM_FULL_AUDIT.md`, `docs/live-removal/LIVE_DEPENDENCY_MAP.md`, `docs/**` inventory
- Infra scan: recursive search for `Dockerfile*`, compose, Terraform/K8s/Helm/kustomize/nginx/caddy/coturn/mediamtx configs outside `node_modules` (found: `backend/Dockerfile`, `docker-compose.yml` only)

## 2. Repository and monorepo structure

- **Monorepo (npm workspaces):** root `package.json` declares workspaces `apps/*`, `packages/*`; scripts for `dev:user`, `dev:admin`, `dev` (concurrently), builds, `backend:dev`.
- **Apps:** `apps/user` (React/Vite, primary inspected), `apps/admin` (present in workspace; not deeply audited in this pass).
- **Backend:** `backend/` NestJS service (separate package with own deps/scripts).
- **Docs:** extensive domain docs under `docs/` (`architecture`, `backend`, `database`, `design*`, `live-removal`, `chat`, `wallet`, etc.).
- **No IaC/orchestration directories found:** no `terraform/`, `k8s/`, `helm/`, `.github/workflows/`, ingress/proxy configs in repo (excluding `node_modules`).

## 3. Frontend audit (`apps/user`)

| Area | Evidence | Status |
|---|---|---|
| Framework & build | React 19, TypeScript 5.6, Vite 6, Tailwind 4 (`apps/user/package.json`) | IMPLEMENTED |
| Entry & providers | `main.tsx`: `BrowserRouter`, `AuthProvider`, `AuthModalProvider`, `SidebarDataProvider`, `GuestProvider` | IMPLEMENTED |
| Routing | `src/App.tsx` and `src/app/App.tsx` both define route trees; `app/App.tsx` uses relative imports from `app/` to `../components|../pages` (recently aligned) — dual-tree maintenance risk | PARTIALLY IMPLEMENTED / NEEDS VERIFICATION |
| Navigation/shell | `src/components/Shell.tsx`, sidebar styles; LIVE nav removed from source in cleanup pass | IMPLEMENTED (non-LIVE) |
| LIVE pages/components | No active `Live*` streaming pages/components/routes in source scans; stale `dist`/historical artifacts may exist | NEEDS VERIFICATION (artifact hygiene) |
| API client | `src/services/api.ts`: fetch wrapper, bearer token from `localStorage` (`tiknp_access_token`), `credentials: 'include'`, timeout/abort, 401 dispatch `tiknp:unauthorized`; base `VITE_API_BASE_URL` default `http://localhost:3001/api/v1`. `src/shared/services/api.ts` re-exports | IMPLEMENTED |
| Auth context | `AuthContext`, `AuthModalContext`, `ProtectedRoute`, guest flows (`GuestContext`, `useRequireAuth`) | IMPLEMENTED |
| WebSocket integration | `socket.io-client` dependency; `SidebarDataContext` creates socket to `${resolveChatSocketUrl()}/chat` (messaging/sidebar realtime) | IMPLEMENTED (chat), MISSING for LIVE |
| Video player / media upload | `pages/VideoDetail`, `VideoManagement`, `CinematicVideoCard`, upload components/hooks (`Upload.tsx`, `useVideoUpload.ts`, `components/upload/*`), post media flows | IMPLEMENTED (VOD/posts), MISSING for LIVE WebRTC/HLS |
| Design system | Tailwind-based UI components/styles (`components/ui.tsx`, `styles/*`, wallet/sidebar/feed styling) | IMPLEMENTED |

## 4. Backend audit (`backend`)

| Area | Evidence | Status |
|---|---|---|
| Framework | NestJS 12, Express platform, Socket.IO platform, TypeORM, class-validator | IMPLEMENTED |
| Bootstrap | `src/main.ts`: cookie-parser, global prefix `api/v1`, CORS (`app.corsOrigins`, credentials), global `ValidationPipe` (whitelist/forbid/transform) | IMPLEMENTED |
| Config | `ConfigModule.forRoot` loads `app,database,redis,auth,storage,post,wallet,withdrawal` (`src/config/index.ts`); env-driven | IMPLEMENTED (LIVE config absent) |
| Database integration | `TypeOrmModule.forRootAsync` Postgres URL, `synchronize:false`, `migrationsRun:true`, entities/migrations globs | IMPLEMENTED |
| Modules (registered) | `Auth,Follows,Posts,Feed,Health,Explore,Hashtag,Users,Notifications,Messaging,Wallet,Earnings,Gifts,Search,Withdrawals,Sidebar` in `app.module.ts` | IMPLEMENTED |
| Controllers/services/DTOs/guards | Present across domains (e.g. `auth` guards/strategy, domain controllers/services/DTOs/entities) | IMPLEMENTED (domain-specific maturity varies) |
| Authentication | JWT access/refresh config, `JwtStrategy` bearer, `JwtAuthGuard`, refresh token entity/service/controller | IMPLEMENTED |
| WebSocket gateways | `MessagingGateway` namespace `/chat` (JWT auth on handshake, rooms, presence via Redis/service, send/read/typing, sidebar updates) | IMPLEMENTED (messaging only) |
| Redis | `ioredis` used (messaging, media-processing job state); config from env; no shared Redis module/Socket.IO adapter for horizontal scaling | PARTIALLY IMPLEMENTED |
| Storage/media | `StorageModule/Service` (S3-compatible, presign/get/head/bucket ensure/CORS), MinIO in compose; `MediaProcessingModule/Service` (ffmpeg/ffprobe, Redis job tracking) | IMPLEMENTED (dev-oriented) |
| Health | `HealthModule` + controller/service, `GET /api/v1/health` used by compose healthcheck | IMPLEMENTED |
| LIVE/streaming modules | No `Live*`/`Stream*`/MediaMTX control modules/entities/endpoints registered; prior implementation removed from source | MISSING (by design post-cleanup) |

## 5. Infrastructure audit

| Component | Evidence | Classification |
|---|---|---|
| Dockerfiles | `backend/Dockerfile` (dev-oriented, `start:dev`, copies source) | PARTIALLY IMPLEMENTED (dev), NEEDS REPLACEMENT for prod |
| Docker Compose | Root `docker-compose.yml`: `backend`, `postgres:16-alpine`, `redis:7-alpine`, `minio`; bridge network; volumes; healthchecks; backend mounts source/dist/node_modules | PARTIALLY IMPLEMENTED (local dev) |
| Existing containers/services | Postgres, Redis, MinIO, backend only | PARTIALLY IMPLEMENTED |
| Environment variables | Root/backend `.env.example` + compose envs; secrets embedded in compose defaults (dev); no LIVE/MediaMTX/TURN/cloud vars | PARTIALLY IMPLEMENTED, NEEDS VERIFICATION/hardening |
| Kubernetes | None found | MISSING |
| Terraform / IaC | None found | MISSING |
| Reverse proxy / ingress / TLS | No nginx/Caddy/traefik/ingress manifests in repo | MISSING |
| Network configuration | Single compose bridge network; no public/private segmentation, no UDP planning for WebRTC/TURN | MISSING (prod topology) |
| Monitoring | No Prometheus/Grafana/Alertmanager configs | MISSING |
| Cloud integrations | None found | MISSING |

## 6. MediaMTX audit

| Question | Finding | Evidence |
|---|---|---|
| Installed in repo/runtime config? | No active MediaMTX service/config in repo | `docker-compose.yml` has no mediamtx; `mediamtx*.yml` absent at root; backend has no MediaMTX env/config |
| Running? | Not defined by repo; cannot assert runtime state | N/A (inspect target environment separately) |
| Existing configuration | None (removed) | Prior `mediamtx.yml`/docker variants and setup doc removed in cleanup |
| API integration | None in current backend source | No `LiveModule`/MediaMTX client wiring in `app.module.ts`/config |
| WebRTC/HLS/paths/auth/TURN config | None active; historical references only in older docs | `docs/live-removal/*`, assorted architecture/docs references |

**Conclusion:** MediaMTX must be treated as **not integrated** in current source; rebuild from clean design per approved stages.

## 7. Database and migrations

- **Engine:** PostgreSQL (compose `postgres:16-alpine`, DB `tiknp`).
- **ORM/config:** TypeORM, `synchronize:false`, `migrationsRun:true`.
- **Migrations present (20):** `1700000000000-initial-schema` through `1700000000019-add-follow-status-index`, including live-era migrations (`0007`, `0010`, `0015`) and financial/gifts-related migrations (`0008`, `0016`, `0018`, etc.). **No migrations executed or modified in this audit.**
- **Entities:** cover auth/users/follows/posts/feed-adjacent data, hashtags, messaging, notifications, wallet/ledger/payments, gifts, earnings/sources/revenue policy, withdrawals; **no stream/node/scaling infra entities**.
- **Preserved live-coupled data:** earnings/gift-send records reference live session IDs historically (schema-level via migrations/entities such as `creator_earnings_sources.live_session_id`, `gift_send.session_id`) — must be preserved.

## 8. Existing LIVE cleanup status (factual)

- **Removed from source:** live backend module/entities/controllers/gateway/services, live moderation entities/module, frontend live pages/components/routes/nav/styles, MediaMTX compose/config wiring, live tests/tmp/docs (`docs/backend/MEDIAMTX_SETUP.md`).
- **Retained intentionally:** live-related DB migration history; earnings `liveSessionId`/`live_session_id` code fields for preserved records.
- **Outstanding cleanup artifacts/docs:** `docs/live-removal` missing `LIVE_DATABASE_CLEANUP_PLAN.md`, `MEDIAMTX_REBUILD_READINESS.md`, `LIVE_REMOVAL_FINAL_REPORT.md`; stale `backend/dist/**`, `apps/user/dist/**`; many historical LIVE/MediaMTX mentions across `docs/*`.
- **Not TikNP LIVE:** MinIO health endpoint `/minio/health/live` in compose is object-storage liveness.

## 9. Constraints and preservation requirements

- Preserve existing authentication, wallet, coins, payments, creator earnings, withdrawals, and all financial records.
- No destructive DB migrations or data deletion.
- No modification of unrelated frontend pages/design; no paid SDKs; no cloud provisioning/credential handling.
- PostgreSQL persistent source of truth; Redis for transient/real-time coordination (design target).
- 100,000 concurrent viewers is a long-term target only; **no capacity claim without real load-test evidence**.

## 10. Summary

TikNP currently operates as a NestJS + PostgreSQL + Redis + MinIO (S3) application with JWT auth, REST APIs, Socket.IO messaging, and a React/Vite frontend for social/video/wallet flows. LIVE streaming runtime, MediaMTX/coturn integration, distributed streaming topology, Kubernetes/Terraform/IaC, autoscaling, CDN, and observability infrastructure are **not present** in-repo. Prior LIVE source implementation has been substantially removed, with residual migration history, docs, and build artifacts requiring controlled handling in future approved stages.
