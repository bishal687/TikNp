# TikNP

**Nepal-first video social platform.** TikNP is a short-form video social app with a creator economy (coins, gifts, creator earnings), real-time messaging and notifications, and a low-latency LIVE streaming feature — built for Nepali users and the Nepal market (NPR, eSewa, Khalti).

> This README is the entry point. The full, navigable documentation lives in [`docs/`](docs/README.md).

---

## Table of Contents
1. [Product vision](#product-vision)
2. [Technology stack](#technology-stack)
3. [Repository structure](#repository-structure)
4. [Feature overview](#feature-overview)
5. [Architecture overview](#architecture-overview)
6. [Local development setup](#local-development-setup)
7. [Environment configuration](#environment-configuration)
8. [Docker startup](#docker-startup)
9. [Testing](#testing)
10. [Documentation navigation](#documentation-navigation)
11. [Current implementation status](#current-implementation-status)
12. [Known limitations](#known-limitations)

---

## Product vision

A single, fast, mobile-first social video experience tailored to Nepal:

- **Creators** publish short videos, go LIVE, and earn through virtual gifts.
- **Viewers** discover content via a For-You feed, Following feed, Explore, and hashtags.
- **Monetization** uses coins purchased in NPR via **eSewa** and **Khalti**, a 10% platform purchase fee, and a (not-yet-enabled) creator revenue share.
- **Real-time** social features: direct messaging, notifications, presence, and LIVE chat/gifts.

See [Product Requirements](docs/overview/PRODUCT_REQUIREMENTS.md) and [Project Overview](docs/overview/PROJECT_OVERVIEW.md).

---

## Technology stack

| Layer | Technology |
|---|---|
| Web apps | React 19, Vite 6, Tailwind CSS 4, react-router-dom 7, socket.io-client |
| Backend | NestJS 12, TypeORM, PostgreSQL 16, Redis 7, Socket.IO, JWT/Passport, AWS S3 / MinIO, bcryptjs |
| Streaming | MediaMTX (`bluenviron/mediamtx:1.21.3`) — WHIP publish / WHEP playback / HLS |
| Infrastructure | Docker Compose, Kubernetes, Terraform (scaffolding) |
| Tooling | npm workspaces (monorepo), vitest / mocha / `node --test`, oxlint, prettier |
| LIVE test harness | `tools/stage2-2-harness` (headless browser + fake-device WebRTC) |

---

## Repository structure

```text
TikNP/
├── apps/
│   ├── user/          # tiknp-user  (consumer web app, React 19 + Vite)
│   └── admin/         # tiknp-admin (staff console, React 19 + Vite)
├── backend/           # NestJS API (modular monolith)
├── packages/
│   └── shared/        # @tiknp/shared (transport + common utilities)
├── infrastructure/    # docker, kubernetes (dev/prod overlays), terraform, mediamtx
├── tools/
│   └── stage2-2-harness/  # LIVE WHIP/WHEP browser verification harness
├── docs/              # full documentation (see docs/README.md)
└── package.json       # workspace root scripts
```

---

## Feature overview

Implemented or in progress (see [Features & Modules](docs/overview/FEATURES_AND_MODULES.md) for the full status matrix):

- **Authentication** — register/login/refresh/logout, JWT, refresh rotation, lockout.
- **Profiles** — view/edit, follow system, privacy settings, follower/following lists.
- **Video posts & feed** — draft → upload (presigned S3) → publish, For-You feed, likes/saves/shares/comments, trending, hashtags.
- **Following & discovery** — Following feed, Explore, hashtag pages.
- **Messaging & notifications** — conversations, real-time `/chat` Socket.IO, presence, notifications, sidebar unread badges.
- **Wallet & payments** — coins, packages, Khalti/eSewa purchase + server-side verification, append-only ledger.
- **Gifts & creator earnings** — LIVE gifts, pending-policy earnings, withdrawals (policy-gated).
- **LIVE** — WHIP/WHEP low-latency streaming, creator studio, live room, chat, gifts.
- **Admin** — staff console + in-app admin centres.

---

## Architecture overview

Monorepo with two independent React apps and a NestJS modular backend backed by PostgreSQL (source of truth) and Redis (presence/cache/transient). LIVE uses MediaMTX as the media engine with the backend as control-plane authority. See [System Architecture](docs/architecture/SYSTEM_ARCHITECTURE.md), [Backend Architecture](docs/architecture/BACKEND_ARCHITECTURE.md), [Database Architecture](docs/architecture/DATABASE_ARCHITECTURE.md), and [LIVE Architecture](docs/live/LIVE_ARCHITECTURE.md).

Ports: user `5173`, admin `5174`, backend `3001` (API prefix `/api/v1`).

---

## Local development setup

**Prerequisites:** Node.js 20+, npm, PostgreSQL 16+ (with `pgcrypto`), Redis 7+ (optional for core), Docker (optional).

```bash
# Install all workspaces
npm install

# Configure backend environment
cp backend/.env.example backend/.env   # then edit secrets (see below)

# Run the API (port 3001)
npm run backend:dev

# Run web apps
npm run dev          # both apps
npm run dev:user     # user app only (5173)
npm run dev:admin    # admin app only (5174)

# Build
npm run build        # both apps
```

See [Development Setup](docs/development/DEVELOPMENT_SETUP.md) and [Environment Configuration](docs/development/ENVIRONMENT_CONFIGURATION.md).

---

## Environment configuration

Backend reads `backend/.env` (never commit it). Key variables: `DATABASE_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `CORS_ORIGINS`, `REDIS_*`, `STORAGE_*` (S3/MinIO), `MEDIAMTX_*` (LIVE), `KHALTI_*`, `ESEWA_*`, `WALLET_FEE_PERCENT`. Replace all placeholder secrets before any non-local use. Full matrix: [Environment Configuration](docs/development/ENVIRONMENT_CONFIGURATION.md).

---

## Docker startup

```bash
# Core stack: backend + postgres + redis + minio
docker compose up --build

# LIVE streaming stack (adds MediaMTX; ports 8889/8189/8888/8554)
docker compose -f docker-compose.live.yml up --build
```

Health check: `GET http://localhost:3001/api/v1/health`. See [Docker & Local Infrastructure](docs/infrastructure/DOCKER_AND_LOCAL_INFRASTRUCTURE.md).

---

## Testing

```bash
# Backend (unit + explore)
npm --prefix backend test
# Backend e2e
npm --prefix backend run test:e2e

# Frontend (per app)
npm --workspace apps/user test
npm --workspace apps/user run build   # tsc -b && vite build

# LIVE browser harness (requires running stack + test accounts)
node tools/stage2-2-harness/run.mjs
```

See [Testing Guide](docs/development/TESTING_GUIDE.md) and [LIVE Testing & Verification](docs/live/LIVE_TESTING_AND_VERIFICATION.md).

---

## Documentation navigation

Full index: [`docs/README.md`](docs/README.md).

- Overview: [Project](docs/overview/PROJECT_OVERVIEW.md) · [Requirements](docs/overview/PRODUCT_REQUIREMENTS.md) · [Features](docs/overview/FEATURES_AND_MODULES.md) · [Roadmap](docs/overview/ROADMAP.md)
- Architecture: [System](docs/architecture/SYSTEM_ARCHITECTURE.md) · [Frontend](docs/architecture/FRONTEND_ARCHITECTURE.md) · [Backend](docs/architecture/BACKEND_ARCHITECTURE.md) · [Database](docs/architecture/DATABASE_ARCHITECTURE.md) · [API](docs/architecture/API_ARCHITECTURE.md) · [Security](docs/architecture/SECURITY_ARCHITECTURE.md)
- Development: [Setup](docs/development/DEVELOPMENT_SETUP.md) · [Env](docs/development/ENVIRONMENT_CONFIGURATION.md) · [Testing](docs/development/TESTING_GUIDE.md) · [Troubleshooting](docs/development/TROUBLESHOOTING.md)
- Features: [Auth](docs/features/AUTHENTICATION.md) · [Profiles](docs/features/USER_PROFILES.md) · [Posts/Feed](docs/features/VIDEO_POSTS_AND_FEED.md) · [Following/Discovery](docs/features/FOLLOWING_AND_DISCOVERY.md) · [Messaging/Notifications](docs/features/MESSAGING_AND_NOTIFICATIONS.md) · [Wallet/Payments](docs/features/WALLET_AND_PAYMENTS.md) · [Gifts/Earnings](docs/features/GIFTS_AND_CREATOR_EARNINGS.md) · [Admin/Moderation](docs/features/ADMIN_AND_MODERATION.md)
- LIVE: [Overview](docs/live/LIVE_OVERVIEW.md) · [Architecture](docs/live/LIVE_ARCHITECTURE.md) · [Backend](docs/live/LIVE_BACKEND.md) · [Frontend](docs/live/LIVE_FRONTEND.md) · [WebRTC/MediaMTX](docs/live/LIVE_WEBRTC_AND_MEDIAMTX.md) · [Recovery](docs/live/LIVE_RECOVERY_AND_RELIABILITY.md) · [Security](docs/live/LIVE_SECURITY.md) · [Testing](docs/live/LIVE_TESTING_AND_VERIFICATION.md) · [Remaining Gaps](docs/live/LIVE_REMAINING_GAPS.md)
- Infrastructure: [Docker](docs/infrastructure/DOCKER_AND_LOCAL_INFRASTRUCTURE.md) · [Storage/Media](docs/infrastructure/STORAGE_AND_MEDIA_PROCESSING.md) · [Deployment](docs/infrastructure/DEPLOYMENT_GUIDE.md) · [Monitoring](docs/infrastructure/MONITORING_AND_OBSERVABILITY.md) · [Scalability/Capacity](docs/infrastructure/SCALABILITY_AND_CAPACITY.md)
- Business: [Monetization](docs/business/MONETIZATION_POLICY.md) · [Coin/Wallet](docs/business/COIN_AND_WALLET_POLICY.md) · [Creator Revenue](docs/business/CREATOR_REVENUE_POLICY.md)
- Quality: [Security Audit](docs/quality/SECURITY_AUDIT.md) · [Quality Status](docs/quality/QUALITY_STATUS.md) · [Known Issues](docs/quality/KNOWN_ISSUES.md)
- Design: [Design System](docs/design/DESIGN_SYSTEM.md) · [Design Audit](docs/design/DESIGN_AUDIT.md) · [Page Specs](docs/design/PAGE_DESIGN_SPECS.md) · [Design History](docs/design/DESIGN_HISTORY.md)
- History: [Decisions](docs/history/ARCHITECTURE_DECISIONS.md) · [Implementation History](docs/history/IMPLEMENTATION_HISTORY.md) · [Verification Records](docs/history/HISTORICAL_VERIFICATION_RECORDS.md)

---

## Current implementation status

**Working / implemented** (build-verified; runtime E2E varies): authentication, profiles, posts & feed, following & discovery, messaging & notifications, wallet & coin purchases (code), gifts, creator earnings (pending policy), admin centres, and LIVE (WHIP/WHEP working per the Stage 2.2 harness).

**Not production-ready.** Highlights (see [Quality Status](docs/quality/QUALITY_STATUS.md)):

- **LIVE — Stage 4 NOT APPROVED.** The most current readiness gate (2026-11-27) lists 8 blockers; the Stage 3 harness is broken and Scenarios A/I are NOT TESTED. Not production-ready.
- **Payments / Stage 6 — NOT production-ready.** Khalti/eSewa sandbox never executed (no credentials); creator revenue-share % undecided; payouts not implemented.
- **No backend RBAC.** Admin endpoints are JWT-only with no role model; frontend guards are UX-only.
- **Chat Phase 3** is stubbed (privacy/block/mute/archive not persisted).

---

## Known limitations

- No backend role-based access control (critical).
- Payment sandbox verification and automated payouts not done; creator revenue share undecided (`pending_policy`, earnings = 0).
- LIVE not approved for production (harness/recovery gaps, TURN/TLS, multi-node, CDN, 100k concurrency untested).
- Media thumbnails not generated (ffprobe only); no cover-image endpoint.
- Some profile bugs (raw vs wrapped response shape; `nextCursor` vs `next_cursor`; avatar/cover upload missing).
- No Socket.IO Redis adapter (single-instance realtime); in-memory rate limiting.

Full list: [Known Issues](docs/quality/KNOWN_ISSUES.md).