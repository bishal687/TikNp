# TikNP System Architecture

## Document Control

| Field | Value |
|-------|-------|
| Document | TikNP System Architecture (Consolidated) |
| Path | `docs/architecture/SYSTEM_ARCHITECTURE.md` |
| Version | 1.0 |
| Status | Current as of 2026-11-27 |
| Source documents | `TIKNP_ARCHITECTURE_BLUEPRINT.md`, `INDEPENDENT_APPLICATION_ARCHITECTURE.md`, `LOCAL_DEVELOPMENT_GUIDE.md`, `BACKEND_ARCHITECTURE.md`, `NESTJS_SETUP.md` |

---

## Table of Contents

1. [Architecture Status](#1-architecture-status)
2. [Monorepo Topology](#2-monorepo-topology)
3. [Applications](#3-applications)
4. [Backend: Modular Monolith](#4-backend-modular-monolith)
5. [Data Stores](#5-data-stores)
6. [Deployment Model](#6-deployment-model)
7. [Ports](#7-ports)
8. [Request Flows](#8-request-flows)
9. [Historical Note: Flutter Baseline Superseded](#9-historical-note-flutter-baseline-superseded)
10. [Current Status vs Planned](#10-current-status-vs-planned)
11. [Cross-References](#11-cross-references)

---

## 1. Architecture Status

**Status**: Implementation in progress. The architecture baseline was captured in `TIKNP_ARCHITECTURE_BLUEPRINT.md` (2026-10-29, draft). Since then, the frontend has been implemented as React 19 + Vite 6 + Tailwind 4 + react-router-dom 7 applications (not Flutter/Dart as originally specified). The backend exists as a NestJS 12 modular monolith with TypeORM 0.3.x. No production deployment exists; local development runs via Docker Compose.

---

## 2. Monorepo Topology

```
TikNP/
├── apps/
│   ├── user/          # User-facing React application (port 5173)
│   └── admin/         # Admin React application (port 5174)
├── packages/
│   └── shared/        # @tiknp/shared — API transport, types, utilities
├── backend/           # NestJS 12 modular monolith (port 3001)
│   └── src/
│       ├── auth/
│       ├── users/
│       ├── follows/
│       ├── posts/
│       ├── feed/
│       ├── explore/
│       ├── hashtags/
│       ├── comments/
│       ├── notifications/
│       ├── messaging/
│       ├── wallet/
│       ├── earnings/
│       ├── gifts/
│       ├── search/
│       ├── withdrawals/
│       ├── sidebar/
│       ├── live/
│       ├── config/
│       ├── database/migrations/
│       └── common/
├── docs/
└── docker-compose.yml # Local dev: backend, PostgreSQL, Redis, MinIO, MediaMTX
```

**Dependency rules**:
- `apps/user` and `apps/admin` depend on `packages/shared` only.
- `packages/shared` has no dependencies on apps or backend.
- Backend is independent; no direct code sharing with frontend.

---

## 3. Applications

### 3.1 User Application (`apps/user`)
- **Port**: 5173
- **Framework**: React 19, Vite 6, Tailwind 4, react-router-dom 7
- **Routes**: ~71 public + 73 dashboard routes (see `FRONTEND_ARCHITECTURE.md`)
- **Entry**: `src/main.tsx` → `src/app/App.tsx` (canonical router)
- **Build**: `npm run build:user`

### 3.2 Admin Application (`apps/admin`)
- **Port**: 5174
- **Framework**: React 19, Vite 6, Tailwind 4, react-router-dom 7
- **Routes**: 13 admin routes under `/admin/*` (see `FRONTEND_ARCHITECTURE.md`)
- **Entry**: `src/main.tsx` → `src/app/App.tsx` (shared router registration)
- **Build**: `npm run build:admin`

### 3.3 Shared Package (`packages/shared`)
- **Exports**: API transport (`api.ts`), common types, utilities
- **Boundary**: No navigation, pages, or app-specific logic
- **Consumers**: Both `apps/user` and `apps/admin`

---

## 4. Backend: Modular Monolith

**Technology Stack (Corrected)**:

| Component | Technology | Version |
|-----------|------------|---------|
| Runtime | Node.js | 20+ (LTS) |
| Framework | NestJS | 12.x |
| Language | TypeScript | 5.x |
| ORM | TypeORM | 0.3.x |
| Database | PostgreSQL | 16 |
| Cache | Redis | 7 |
| Auth | JWT + Passport | — |
| Real-time | socket.io | — |
| Storage | AWS S3 / MinIO | — |

> **Correction**: Source documents `BACKEND_ARCHITECTURE.md` and `NESTJS_SETUP.md` incorrectly state Node.js v24, TypeScript 6.x, TypeORM 1.x. The correct versions are as above.

### 4.1 Module Inventory (Implemented)

| Module | Path | Responsibility |
|--------|------|----------------|
| Auth | `src/auth/` | JWT authentication, login/register, password hashing, refresh tokens |
| Users | `src/users/` | User entity, profiles, blocks, soft delete |
| Follows | `src/follows/` | Follow/unfollow, follow requests, private accounts, blocks enforcement |
| Posts | `src/posts/` | Post entity, media, visibility, status, publication timestamp |
| Feed | `src/feed/` | Following feed with cursor pagination |
| Explore | `src/explore/` | Explore/discovery feed |
| Hashtags | `src/hashtags/` | Hashtag management and search |
| Comments | `src/comments/` | Comments and replies on posts |
| Notifications | `src/notifications/` | User notifications |
| Messaging | `src/messaging/` | One-to-one messaging, WebSocket gateway |
| Wallet | `src/wallet/` | Coin balance, ledger (append-only) |
| Earnings | `src/earnings/` | Creator earnings from gifts |
| Gifts | `src/gifts/` | Gift catalog, live gift transactions |
| Search | `src/search/` | Global search |
| Withdrawals | `src/withdrawals/` | Creator withdrawal requests and payouts |
| Sidebar | `src/sidebar/` | Sidebar data aggregation |
| Live | `src/live/` | Live streaming sessions, viewer management, MediaMTX integration |

### 4.2 Cross-Cutting Concerns

- **Configuration**: `@nestjs/config` with validation; environment-specific `.env` files
- **Migrations**: TypeORM migrations in `src/database/migrations/`; run on startup (dev) or via CLI
- **Health Check**: `GET /api/v1/health` — returns app, database, Redis status
- **Global Guards**: `JwtAuthGuard`, RBAC guards (planned), rate limiting (pending)
- **Validation**: `class-validator` + `class-transformer` pipes
- **Exception Filter**: Global consistent error envelope `{ success, message, data }`

---

## 5. Data Stores

### 5.1 PostgreSQL 16 (Primary)
- **Role**: System of record for all persistent data
- **Schema**: 57 tables (see `DATABASE_ARCHITECTURE.md`)
- **Conventions**: BIGINT identity PKs, UUID `public_id` for external refs, `pgcrypto` for `gen_random_uuid()`
- **Financial**: Append-only ledgers (`wallet_ledgers`, `creator_earnings_ledgers`, `audit_logs`)
- **Migrations**: Versioned TypeORM migrations in `backend/src/database/migrations/`

### 5.2 Redis 7 (Ephemeral)
- **Responsibilities**:
  - Session/token metadata and revocation
  - Rate-limit counters
  - Feed candidate caches and ranking results
  - Ephemeral LIVE state (viewer counts, presence, chat buffers)
  - Job queue backing (if selected)
- **Rules**: TTLs per key class; never system of record; financial balances never sourced solely from Redis

### 5.3 Object Storage (AWS S3 / MinIO)
- **Role**: Media files (videos, thumbnails, avatars, gift animations)
- **Local**: MinIO on port 9000
- **Production**: AWS S3 (TBD)
- **Access**: Signed URLs; backend records metadata only

### 5.4 MediaMTX (LIVE Ingestion/Playback)
- **Role**: WebRTC/HLS ingest and delivery for live streaming
- **Local**: MediaMTX container in docker-compose
- **Production**: TBD (managed or self-hosted)
- **Integration**: Backend issues short-lived publish/playback tokens; MediaMTX validates via internal auth hook

---

## 6. Deployment Model

### 6.1 Local Development (Docker Compose)
```yaml
services:
  backend:     # NestJS on :3001
  postgres:    # PostgreSQL 16 on :5432
  redis:       # Redis 7 on :6379
  minio:       # S3-compatible on :9000
  mediamtx:    # MediaMTX on :8888/:8889
```
- Command: `npm run dev` (runs user + admin + backend)
- Backend alone: `npm run backend:dev`
- Migrations run on backend startup (dev) or `npx typeorm migration:run`

### 6.2 Staging / Production (Direction Only)
- **Compute**: Containerized backend behind load balancer/ingress (cloud vendor TBD)
- **Database**: Managed PostgreSQL 16 (RDS/Cloud SQL/etc.)
- **Cache**: Managed Redis 7 (ElastiCache/Memorystore/etc.)
- **Media/LIVE**: CDN + MediaMTX cluster or managed LIVE provider (TBD)
- **Secrets**: External secret manager (AWS Secrets Manager, Vault, etc.)
- **CI/CD**: TBD
- **No Kubernetes/service mesh mandated** initially

---

## 7. Ports

| Service | Port | Protocol | Notes |
|---------|------|----------|-------|
| User Frontend | 5173 | HTTP | Vite dev server |
| Admin Frontend | 5174 | HTTP | Vite dev server |
| Backend API | 3001 | HTTP | REST + WebSocket; prefix `/api/v1` |
| PostgreSQL | 5432 | TCP | Local only in compose |
| Redis | 6379 | TCP | Local only in compose |
| MinIO API | 9000 | HTTP | S3-compatible |
| MinIO Console | 9001 | HTTP | Admin UI |
| MediaMTX API | 8888 | HTTP | Metrics/control |
| MediaMTX WebRTC | 8889 | HTTP | WHIP/WHEP |
| MediaMTX RTMP | 1935 | TCP | Ingest (optional) |
| MediaMTX HLS | 8888 | HTTP | Playback |

---

## 8. Request Flows

### 8.1 Feed Request (Authenticated User)
```
Client (apps/user) → HTTPS GET /api/v1/feed/following
  → Backend (NestJS) → JwtAuthGuard validates JWT
  → FeedModule.getFeed(userId, cursor)
  → Redis: check cached candidate set
  → Cache miss → PostgreSQL: fetch candidate posts
  → Ranking (hybrid rule-based, D-08 unresolved)
  → Redis: cache ranked result with TTL
  → Response: { success: true, message: "", data: { posts[], nextCursor } }
```

### 8.2 Authentication Flow
```
Client → POST /api/v1/auth/login { identifier, password }
  → AuthModule → PostgreSQL: verify credentials (bcrypt)
  → Redis: store session metadata (token hash, expiry, device)
  → Response: { accessToken, refreshToken (HttpOnly cookie in prod) }
Client → GET /api/v1/auth/me (Bearer accessToken)
  → Redis: validate session → PostgreSQL: load user
  → Response: { success: true, data: { user, profile, settings } }
```

### 8.3 Coin Purchase Flow
```
Client → POST /api/v1/wallet/purchase { coinPackageId }
  → PaymentModule → Create payment_orders (status=pending, 10% fee snapshot)
  → Redirect to provider (eSewa/Khalti — D-04 unresolved)
  → Provider callback → POST /api/v1/payments/callback
  → Server-side verification via provider API
  → DB Transaction:
    - Insert wallet_ledgers (idempotency_key, credit)
    - Increment wallets.coin_balance
    - Update payment_orders.paid_at, status=completed
  → Response: { success: true, data: { newBalance, transactionId } }
```

### 8.4 LIVE Session Start (Broadcaster)
```
Client → POST /api/v1/live/sessions { title, visibility }
  → LiveModule → Create live_sessions (status=preparing)
Client → POST /api/v1/live/sessions/:id/start (Idempotency-Key)
  → LiveModule → Issue short-lived publish token (JWT, exp ~5 min)
  → MediaMTX validates token via internal auth hook
  → Broadcaster publishes via WHIP to MediaMTX
  → MediaMTX signals ingest active → Backend updates status=live
  → Viewers join via POST /api/v1/live/sessions/:id/join → WHEP/HLS playback
```

---

## 9. Historical Note: Flutter Baseline Superseded

The `TIKNP_ARCHITECTURE_BLUEPRINT.md` (2026-10-29) specifies **Flutter/Dart** for client applications (web, Android, iOS, desktop). This baseline has been **superseded** by the implemented React 19 + Vite 6 + Tailwind 4 + react-router-dom 7 stack for both `apps/user` and `apps/admin`.

**Evidence of React implementation**:
- `INDEPENDENT_APPLICATION_ARCHITECTURE.md` documents `apps/user` (port 5173) and `apps/admin` (port 5174)
- `FRONTEND_ROUTE_MAP.md` documents 71+ public routes and 13 admin routes
- `DASHBOARD_DIRECTORY_STRUCTURE.md` shows React component structure under `src/dashboards/user` and `src/dashboards/admin`
- `LOCAL_DEVELOPMENT_GUIDE.md` references `npm run dev:user` and `npm run dev:admin`

The Flutter/Dart specification in the blueprint should be treated as **historical/archival only**. No Flutter code exists in the repository.

---

## 10. Current Status vs Planned

| Area | Current | Planned / Unresolved |
|------|---------|---------------------|
| Frontend Framework | React 19 (implemented) | — |
| Backend Framework | NestJS 12 (implemented) | — |
| Database | PostgreSQL 16 + TypeORM 0.3.x (implemented) | — |
| Redis | Configured, limited use | Cache invalidation strategy, queue backing |
| Media Storage | MinIO local; S3 TBD | Provider selection (D-04) |
| LIVE Provider | MediaMTX local; production TBD | Provider selection, scaling targets (D-06) |
| Payment Providers | eSewa/Khalti (subject to approval, D-04) | Legal/financial verification (D-01, D-02, D-03) |
| Recommendation | Hybrid rule-based (initial) | Final ranking weights (D-08); ML upgrade path |
| E2EE Messaging | Schema only; not implemented | Protocol selection (D-07) |
| Backend RBAC | Not implemented | Role/permission model for admin endpoints |
| Rate Limiting | Auth endpoints only (Redis) | Per-endpoint rate limiting |
| Deployment | Docker Compose local only | Staging/prod infrastructure (D-11, D-13) |
| Observability | Structured logging, health check | Distributed tracing, metrics, alerting |

---

## 11. Cross-References

- `FRONTEND_ARCHITECTURE.md` — User/Admin app structure, routing, guards, layouts
- `BACKEND_ARCHITECTURE.md` — NestJS module details, config, security
- `DATABASE_ARCHITECTURE.md` — 57-table schema, conventions, financial design
- `API_ARCHITECTURE.md` — REST conventions, endpoint index
- `SECURITY_ARCHITECTURE.md` — AuthN/authZ, security boundaries, unresolved gaps
- `../features/AUTHENTICATION.md` — Auth feature specification
- `../database/DATABASE_MIGRATION_PLAN.md` — Migration dependency order
- `../quality/SECURITY_AUDIT.md` — Security audit findings (when available)

---

*End of SYSTEM_ARCHITECTURE.md*