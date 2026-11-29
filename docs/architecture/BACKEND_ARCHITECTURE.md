# TikNP Backend Architecture

## Document Control

| Field | Value |
|-------|-------|
| Document | TikNP Backend Architecture (Consolidated) |
| Path | `docs/architecture/BACKEND_ARCHITECTURE.md` |
| Version | 1.0 |
| Status | Current as of 2026-11-27 |
| Source documents | `BACKEND_ARCHITECTURE.md`, `NESTJS_SETUP.md`, `AUTH_API.md`, `MESSAGING_SECURITY.md`, `PAYMENT_SECURITY.md`, `LIVE_SECURITY_ARCHITECTURE.md`, `08_API_SPECIFICATION.md` (live-mediamtx) |

---

## Table of Contents

1. [Architecture Status](#1-architecture-status)
2. [Technology Stack (Corrected)](#2-technology-stack-corrected)
3. [Module Inventory](#3-module-inventory)
4. [Module Details](#4-module-details)
5. [Configuration](#5-configuration)
6. [Database Migrations](#6-database-migrations)
7. [Health & Observability](#7-health--observability)
8. [Security Implementation](#8-security-implementation)
9. [Real-Time Communication](#9-real-time-communication)
10. [LIVE Module Integration](#10-live-module-integration)
11. [Current Status vs Planned](#11-current-status-vs-planned)
12. [Cross-References](#12-cross-references)

---

## 1. Architecture Status

**Status**: Modular monolith implemented with 16 feature modules. Core modules (Auth, Users, Follows, Posts, Feed) are functional with tests passing at compile time. Advanced modules (Live, Wallet, Earnings, Gifts, Withdrawals, Search, Sidebar) have controllers/services/DTOs implemented and compile successfully, but **runtime integration NOT TESTED** (no database, no live MediaMTX). Backend runs on port 3001 with `/api/v1` prefix.

---

## 2. Technology Stack (Corrected)

> **Correction**: Source documents `BACKEND_ARCHITECTURE.md` and `NESTJS_SETUP.md` contain **incorrect version claims**:
> - ❌ Node.js v24 → ✅ **Node.js 20+ (LTS)**
> - ❌ TypeScript 6.x → ✅ **TypeScript 5.x**
> - ❌ TypeORM 1.x → ✅ **TypeORM 0.3.x**

| Component | Technology | Version | Notes |
|-----------|------------|---------|-------|
| Runtime | Node.js | 20+ (LTS) | v24 is not LTS; use 20 or 22 |
| Framework | NestJS | 12.x | Modular monolith |
| Language | TypeScript | 5.x | Strict mode enabled |
| ORM | TypeORM | 0.3.x | DataSource pattern |
| Database | PostgreSQL | 16 | Primary store; `pgcrypto` extension |
| Cache | Redis | 7 | Sessions, rate limits, ephemeral state |
| Auth | JWT + Passport | — | Access (15m) + Refresh (7d) tokens |
| Validation | class-validator | — | DTO validation pipes |
| Real-time | socket.io | — | Messaging, LIVE events |
| Storage | AWS S3 / MinIO | — | Signed URLs; metadata in DB |
| Testing | Vitest | — | Unit tests; `npm run test` |
| Linting | ESLint | — | `npm run lint` |

---

## 3. Module Inventory

| # | Module | Path | Status | Description |
|---|--------|------|--------|-------------|
| 1 | **Auth** | `src/auth/` | ✅ Functional | JWT, login/register, refresh, logout, OAuth stubs |
| 2 | **Users** | `src/users/` | ✅ Functional | User entity, profiles, blocks, soft delete |
| 3 | **Follows** | `src/follows/` | ✅ Functional | Follow/unfollow, requests, private accounts, blocks |
| 4 | **Posts** | `src/posts/` | ✅ Functional | Posts, media, visibility, status, cursor pagination |
| 5 | **Feed** | `src/feed/` | ✅ Functional | Following feed with cursor pagination |
| 6 | **Explore** | `src/explore/` | 🟡 Implemented | Explore/discovery feed |
| 7 | **Hashtags** | `src/hashtags/` | 🟡 Implemented | Hashtag management, search |
| 8 | **Comments** | `src/comments/` | 🟡 Implemented | Comments, replies on posts |
| 9 | **Notifications** | `src/notifications/` | 🟡 Implemented | User notifications |
| 10 | **Messaging** | `src/messaging/` | 🟡 Implemented | 1:1 messaging, WebSocket gateway |
| 11 | **Wallet** | `src/wallet/` | 🟡 Implemented | Coin balance, append-only ledger |
| 12 | **Earnings** | `src/earnings/` | 🟡 Implemented | Creator earnings from gifts |
| 13 | **Gifts** | `src/gifts/` | 🟡 Implemented | Gift catalog, live gift transactions |
| 14 | **Search** | `src/search/` | 🟡 Implemented | Global search |
| 15 | **Withdrawals** | `src/withdrawals/` | 🟡 Implemented | Creator withdrawal requests, payouts |
| 16 | **Sidebar** | `src/sidebar/` | 🟡 Implemented | Sidebar data aggregation |
| 17 | **Live** | `src/live/` | 🟡 Partially implemented | Live sessions, MediaMTX integration |

**Legend**: ✅ Functional = compile + unit tests pass; 🟡 Implemented = controllers/services/DTOs exist, compile passes, **runtime NOT TESTED**.

---

## 4. Module Details

### 4.1 Auth Module (`src/auth/`)
- **Endpoints**: `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me`, password reset, email/phone verification, OAuth (Google/Facebook stubs)
- **Guards**: `JwtAuthGuard` (validates access token), `CurrentUser` decorator
- **Security**: bcrypt (cost 12), refresh token rotation (SHA-256 hash stored), login lockout (5/min/IP via Redis), HttpOnly refresh cookie (production)
- **Tokens**: Access 15m, Refresh 7d; `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` env vars

### 4.2 Users Module (`src/users/`)
- **Entity**: `User` — BIGINT `id` PK, UUID `public_id`, username/email/phone unique, `is_private`, `is_verified`, soft delete (`deleted_at`)
- **Relations**: Profile, Settings, PrivacySettings, SocialAccounts, Sessions, Blocks, Wallet, Posts, Follows
- **Endpoints**: Profile CRUD, settings, privacy, blocks, search

### 4.3 Follows Module (`src/follows/`)
- **Entity**: `Follow` — follower/following BIGINT FKs, status (pending/accepted/blocked), unique (follower, following)
- **Features**: Follow/unfollow, follow requests for private accounts, block enforcement in queries
- **Endpoints**: `POST /users/:userId/follow`, `DELETE /users/:userId/follow`, `GET /users/:userId/follow-status`

### 4.4 Posts Module (`src/posts/`)
- **Entities**: `Post` (visibility: public/followers_only/private; status: draft/published/deleted), `PostMedia` (storage_key, thumbnail_key, display_order)
- **Features**: Cursor pagination, privacy-aware filtering, media attachments (max 10)
- **Endpoints**: CRUD, feed integration, media upload (signed URL flow TBD)

### 4.5 Feed Module (`src/feed/`)
- **Endpoint**: `GET /feed/following` — cursor-based, privacy-filtered
- **Pipeline**: Candidate generation → safety filter → ranking (hybrid rule-based, D-08 unresolved) → diversity → pagination

### 4.6 Explore Module (`src/explore/`)
- **Endpoint**: `GET /explore` — algorithmic discovery feed
- **Status**: Controller/service exist; ranking weights unresolved (D-08)

### 4.7 Hashtags Module (`src/hashtags/`)
- **Entity**: `Hashtag` — name UK, usage_count
- **Endpoints**: Search, trending, autocomplete

### 4.8 Comments Module (`src/comments/`)
- **Entity**: `Comment` — post_id, user_id, parent_id (nullable, one-level replies), soft delete
- **Rules**: Max 50 mentions/post, one-level replies only (enforced by trigger/app)
- **Endpoints**: CRUD, likes, pagination

### 4.9 Notifications Module (`src/notifications/`)
- **Entity**: `Notification` — polymorphic `notifiable` (morphTo), JSONB data
- **Status**: Schema defined; delivery channels (push/email) TBD

### 4.10 Messaging Module (`src/messaging/`)
- **Entities**: `Conversation`, `ConversationParticipant`, `Message`, `MessageAttachment`, `MessageRead`
- **Features**: 1:1 only, soft delete (content cleared), block check, WebSocket gateway (`/ws/messaging`)
- **Security** (from `MESSAGING_SECURITY.md`):
  - JWT required on REST + WS
  - Conversation access restricted to 2 participants
  - Edit/delete restricted to sender
  - UUID public_ids (no enumeration)
  - Rate limiting: **NOT WIRED** (unresolved)

### 4.11 Wallet Module (`src/wallet/`)
- **Entities**: `Wallet` (user_id UK, coin_balance BIGINT), `WalletLedger` (append-only, idempotency_key UK)
- **Rules** (from `DATABASE_INTEGRITY_RULES.md`):
  - Atomic balance + ledger in single transaction
  - No negative balance (check constraint + app validation)
  - Immutable ledger (corrections via compensating entries)

### 4.12 Earnings Module (`src/earnings/`)
- **Entities**: `CreatorEarnings` (snapshot per gift), `CreatorEarningsLedger` (append-only, idempotency_key UK)
- **Flow**: Gift → `live_gift_transactions` → `creator_earnings` (gross, platform_share, creator_share snapshot) → ledger entry
- **Unresolved**: Creator revenue percentage **NOT HARDCODED** (pending approval)

### 4.13 Gifts Module (`src/gifts/`)
- **Entities**: `Gift` (coin_cost, media keys), `LiveGiftTransaction` (links sender, recipient, stream_creator, gift, wallet_ledger_id UK)
- **Flow**: Sender balance check → atomic debit + ledger + gift_tx + earnings snapshot
- **Idempotency**: `wallet_ledger_id` UK on gift transaction

### 4.14 Search Module (`src/search/`)
- **Endpoints**: Global search (posts, users, hashtags, sounds)
- **Status**: Controller/service exist; backend indexing strategy TBD

### 4.15 Withdrawals Module (`src/withdrawals/`)
- **Entities**: `WithdrawalRequest` (idempotency_key UK, policy_version FK), `CreatorPayoutAccount` (encrypted reference), `WithdrawalTransaction`, `WithdrawalPolicyVersion`
- **Flow**: Request → reserve earnings (ledger) → admin approval → payout transaction → settlement ledger
- **Policy**: Snapshot per request via `withdrawal_policy_version` FK
- **Minimum**: NPR 1,000 proposed, **NOT APPROVED**

### 4.16 Sidebar Module (`src/sidebar/`)
- **Purpose**: Aggregated data for sidebar widgets (counts, suggestions, etc.)
- **Status**: Implemented; compiles

### 4.17 Live Module (`src/live/`)
- **Entities**: `LiveStream`, `LiveViewerSession`, `LiveChatMessage`, `LiveModerationAction`, `LiveGiftTransaction`
- **Endpoints** (from `08_API_SPECIFICATION.md`):
  - Session lifecycle: `POST /live/sessions`, `POST /:id/start`, `POST /:id/stop`, `PATCH /:id`
  - Discovery: `GET /live/sessions`, `GET /live/sessions/:id`
  - Playback: `GET /:id/playback`, `POST /:id/join`, `POST /:id/leave`, `POST /:id/heartbeat`, `GET /:id/viewers/count`
  - Chat: `GET /:id/chat/messages`, `POST /:id/chat/messages` (WS preferred)
  - Gifts: `POST /:id/gifts` (idempotent)
  - Moderation: `POST /:id/report`, `POST /:id/moderation/actions`, `GET /:id/moderation/actions`
  - Analytics: `GET /:id/analytics` (owner/admin)
  - Internal: `POST /internal/live/mediamtx/auth` (MediaMTX hook), node register/heartbeat
- **MediaMTX Integration**:
  - Short-lived publish tokens (JWT, ~5 min, bound to session)
  - WHIP/WHEP via MediaMTX WebRTC HTTP server (:8889)
  - Internal auth hook validates token hash via `POST /internal/live/mediamtx/auth`
  - ICE servers from env (`MEDIAMTX_STUN_URLS`, `MEDIAMTX_TURN_URLS`, etc.)
- **Status**: Controllers/services/DTOs compile; **runtime NOT TESTED**; MediaMTX hook contract **NOT RUNTIME-VERIFIED** against pinned 1.21.3

---

## 5. Configuration

### 5.1 Environment Variables (from `NESTJS_SETUP.md`)

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `NODE_ENV` | No | `development` | Environment |
| `PORT` | No | `3001` | Server port |
| `API_PREFIX` | No | `api/v1` | API route prefix |
| `DATABASE_URL` | Yes | — | PostgreSQL connection string |
| `REDIS_HOST` | No | `localhost` | Redis host |
| `REDIS_PORT` | No | `6379` | Redis port |
| `REDIS_PASSWORD` | No | — | Redis password |
| `JWT_ACCESS_SECRET` | Yes | — | Access token signing secret |
| `JWT_ACCESS_EXPIRES_IN` | No | `15m` | Access token TTL |
| `JWT_REFRESH_SECRET` | Yes | — | Refresh token signing secret |
| `JWT_REFRESH_EXPIRES_IN` | No | `7d` | Refresh token TTL |
| `CORS_ORIGINS` | No | `http://localhost:5173` | Allowed origins |
| `STORAGE_ENDPOINT` | No | `http://localhost:9000` | Backend-to-MinIO/S3 endpoint |
| `STORAGE_PUBLIC_ENDPOINT` | No | Same as `STORAGE_ENDPOINT` | Browser-reachable endpoint used for presigned upload and media URLs |
| `STORAGE_BUCKET` | No | `tiknp` | Bucket name |
| `STORAGE_ACCESS_KEY` | No | `minioadmin` | S3 access key |
| `STORAGE_SECRET_KEY` | No | `minioadmin` | S3 secret key |
| `STORAGE_REGION` | No | `us-east-1` | S3 region |

### 5.2 Config Module
- `@nestjs/config` with validation schema
- Separate `.env` files per environment (`.env.development`, `.env.production`, etc.)
- **Never commit actual secrets** — `.env` in `.gitignore`

---

## 6. Database Migrations

- **Tool**: TypeORM CLI (`typeorm migration:run`)
- **Location**: `backend/src/database/migrations/`
- **Naming**: TypeORM default (`TIMESTAMP_migration_name.ts`)
- **Execution**:
  - Dev: Runs on backend startup (via `AppModule` bootstrap)
  - Prod: Manual via CLI (`npx typeorm migration:run -d ./dist/app.module.js`)
- **Schema**: 57 tables (see `DATABASE_ARCHITECTURE.md`, `DATABASE_MIGRATION_PLAN.md`)
- **Dependency Order**: Users → Profiles/Settings → Social → Posts/Media → Engagement → Messaging → LIVE → Wallet/Payments → Gifts/Earnings → Withdrawals → Moderation/Admin
- **Circular Dependency**: `creator_earnings_ledgers.withdrawal_request_id` → `withdrawal_requests` resolved via deferred FK (nullable column + follow-up migration)

---

## 7. Health & Observability

### 7.1 Health Check
- **Endpoint**: `GET /api/v1/health`
- **Returns**: `{ status: 'ok', checks: { database: 'up'|'down', redis: 'up'|'down' } }`

### 7.2 Logging
- Structured JSON logging with correlation IDs
- No PII in logs
- Request/response logging via interceptor

### 7.3 Metrics (Planned)
- Request latency, error rates, queue depth, provider callback outcomes
- Distributed tracing: TBD

---

## 8. Security Implementation

### 8.1 Authentication
- JWT Bearer in `Authorization` header
- `JwtAuthGuard` on all personalized endpoints
- Refresh token as HttpOnly cookie (production) / JSON (dev)
- CORS restricted to configured origins

### 8.2 Authorization (Current Gap)
- **No backend RBAC implemented**
- Admin endpoints accept any valid JWT
- `PermissionGuard` on frontend is no-op hint
- **Required**: Role/permission model on `User` entity + `RolesGuard`

### 8.3 Data Protection
- Internal BIGINT IDs never exposed — only UUID `public_id`
- Passwords: bcrypt cost 12
- Block relationships enforced in follow/feed queries
- Private account posts require accepted follow

### 8.4 Payment Security (from `PAYMENT_SECURITY.md`)
- Server-side provider verification only
- Idempotency keys on `payment_orders` and `wallet_ledgers`
- Unique `provider_reference` dedup
- Pessimistic locks for concurrent crediting
- **Unresolved**: Webhook signature verification (polling used), rate limiting, refund/chargeback policies

### 8.5 Messaging Security (from `MESSAGING_SECURITY.md`)
- JWT on REST + WebSocket
- Participant-only conversation access
- Soft delete with content clearing
- UUID public_ids
- **Unresolved**: Rate limiting, edit window (15 min), push notifications

### 8.6 LIVE Security (from `LIVE_SECURITY_ARCHITECTURE.md`)
- Short-lived publish tokens (JWT, dedicated secret, rotatable)
- MediaMTX validates via internal auth hook (private network)
- Time-limited TURN credentials
- mTLS/node identity for node-to-control-plane
- **Not Implemented**: Audit logging for infra, network segmentation, TLS termination

---

## 9. Real-Time Communication

### 9.1 Socket.IO Gateway (`src/messaging/gateway/`)
- Namespace: `/ws/messaging`
- Auth: JWT handshake validation
- Events: `message:send`, `message:read`, `typing:start`, `typing:stop`
- Room per conversation (participants only)

### 9.2 LIVE WebSocket (Planned)
- Namespace: `/live` (per `08_API_SPECIFICATION.md`)
- Events: `join_room`, `leave_room`, `chat:send`, `chat:message`, `viewer:count`, `session:state`, `gift:sent`, `moderation:action`
- **Status**: Not implemented

---

## 10. LIVE Module Integration

### 10.1 Architecture (from `LIVE_SECURITY_ARCHITECTURE.md`)
```
Client → HTTPS/JWT → LB → NestJS API → PostgreSQL/Redis
                    ↘ MediaMTX (private) ← internal auth hook
                    ↘ TURN (coturn) ← time-limited creds
```

### 10.2 Token Flow
1. Broadcaster creates session → `POST /live/sessions`
2. Broadcaster starts → `POST /live/sessions/:id/start` (Idempotency-Key)
3. Backend issues short-lived publish token (JWT, exp ~5 min, `role=publisher`)
4. Broadcaster publishes via WHIP to MediaMTX with token
5. MediaMTX calls `POST /internal/live/mediamtx/auth` to validate
6. On ingest active → Backend updates session status to `live`
7. Viewers join → `POST /live/sessions/:id/join` → receive WHEP/HLS playback config

### 10.3 Implementation Status (from `08_API_SPECIFICATION.md`)

| Endpoint | Compile | Runtime Tested | Notes |
|----------|---------|----------------|-------|
| `GET /live/sessions` | ✅ | ❌ | Basic status/limit only |
| `GET /live/sessions/:id` | ✅ | ❌ | |
| `POST /live/sessions` | ✅ | ❌ | One active per creator guard |
| `POST /:id/start` | ✅ | ❌ | Idempotency DTO accepted not enforced |
| `POST /:id/stop` | ✅ | ❌ | Owner/mod/admin scope not fully enforced |
| `GET /:id/playback` | ✅ | ❌ | Config URLs only; signing/TURN not implemented |
| `POST /:id/join` | ✅ | ❌ | Policy/ban checks minimal |
| `POST /:id/leave` | ✅ | ❌ | |
| `GET /:id/viewers/count` | ✅ | ❌ | DB count only; Redis realtime not implemented |
| `POST /internal/live/mediamtx/auth` | ✅ | ❌ | **BLOCKED** — MediaMTX hook contract unverified |
| Chat/gifts/moderation/analytics | ❌ | ❌ | NOT IMPLEMENTED |

---

## 11. Current Status vs Planned

| Area | Current | Planned / Unresolved |
|------|---------|---------------------|
| Core Modules (Auth, Users, Follows, Posts, Feed) | Functional, compile + unit tests pass | — |
| Extended Modules (Explore, Hashtags, Comments, Notifications, Messaging, Wallet, Earnings, Gifts, Search, Withdrawals, Sidebar, Live) | Controllers/services/DTOs compile | Runtime integration testing |
| Database | 57-table schema defined; migrations in `src/database/migrations/` | Migration execution against real DB |
| Redis | Configured; used for sessions, rate limits | Cache invalidation, queue backing, LIVE realtime |
| Media Upload | Signed URL flow designed; MinIO local | S3 provider selection (D-04); processing pipeline |
| LIVE | MediaMTX local; controllers compile | MediaMTX hook verification, TURN, scaling (D-06), production provider |
| Payments | Server-side verification; idempotency | Webhook signatures, rate limiting, refund/chargeback, provider approval (D-04) |
| RBAC | **NOT IMPLEMENTED** | Role/permission model, `RolesGuard`, admin endpoint protection |
| Rate Limiting | Auth endpoints only (Redis) | Per-endpoint rate limiting |
| Observability | Health check, structured logging | Metrics, distributed tracing, alerting |
| Testing | Unit tests (Vitest) | Integration tests, E2E tests, financial atomicity tests |

---

## 12. Cross-References

- `SYSTEM_ARCHITECTURE.md` — Monorepo topology, ports, request flows
- `FRONTEND_ARCHITECTURE.md` — API transport, route guards (UX only)
- `DATABASE_ARCHITECTURE.md` — 57-table schema, conventions, financial design
- `API_ARCHITECTURE.md` — REST conventions, endpoint index
- `SECURITY_ARCHITECTURE.md` — AuthN/authZ model, security gaps
- `../features/AUTHENTICATION.md` — Auth flow details
- `../database/DATABASE_MIGRATION_PLAN.md` — Migration dependency order
- `../live-infrastructure/LIVE_SECURITY_ARCHITECTURE.md` — LIVE security design
- `../live-mediamtx/08_API_SPECIFICATION.md` — LIVE API contract
- `../quality/SECURITY_AUDIT.md` — Security audit findings (when available)

---

*End of BACKEND_ARCHITECTURE.md*