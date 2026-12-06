# AVYRA

**Nepal-first video social platform.** AVYRA is a short-form video social app with a creator economy (coins, gifts, creator earnings), real-time messaging and notifications, and a low-latency LIVE streaming feature â€” built for Nepali users and the Nepal market (NPR, eSewa, Khalti).

---

## Table of Contents

1. [Product vision](#product-vision)
2. [Technology stack](#technology-stack)
3. [Repository structure](#repository-structure)
4. [Ports](#ports)
5. [Quickstart](#quickstart)
6. [Documentation navigation](#documentation-navigation)
7. [Current implementation status](#current-implementation-status)
8. [Known limitations](#known-limitations)

---

## Product vision

A single, fast, mobile-first social video experience tailored to Nepal:

- **Creators** publish short videos, go LIVE, and earn through virtual gifts.
- **Viewers** discover content via a For-You feed, Following feed, Explore, and hashtags.
- **Monetization** uses coins purchased in NPR via **eSewa** and **Khalti**, a 10% platform purchase fee, and a (not-yet-enabled) creator revenue share.
- **Real-time** social features: direct messaging, notifications, presence, and LIVE chat/gifts.

---

## Technology stack

| Layer | Technology |
|---|---|
| Web apps | React 19, Vite 6, Tailwind CSS 4, react-router-dom 7, socket.io-client |
| Backend | NestJS 12, TypeORM, PostgreSQL 16, Redis 7, Socket.IO, JWT/Passport, RustFS (S3-compatible), bcryptjs |
| Streaming | MediaMTX (`bluenviron/mediamtx:1.21.3`) â€” WHIP publish / WHEP playback / HLS |
| Infrastructure | Docker Compose, Kubernetes, Terraform (scaffolding) |
| Tooling | npm workspaces (monorepo), vitest / mocha / `node --test`, oxlint, prettier |
| LIVE test harness | `tools/stage2-2-harness` (headless browser + fake-device WebRTC) |

---

## Repository structure

```text
AVYRA/
â”œâ”€â”€ apps/
â”‚   â”œâ”€â”€ user/          # AVYRA-user  (consumer web app, React 19 + Vite, port 5173)
â”‚   â””â”€â”€ admin/         # AVYRA-admin (staff console, React 19 + Vite, port 5174)
â”œâ”€â”€ backend/           # NestJS API (modular monolith, port 3001)
â”œâ”€â”€ packages/
â”‚   â””â”€â”€ shared/        # @AVYRA/shared (transport + common utilities)
â”œâ”€â”€ infrastructure/    # docker, kubernetes (dev/prod overlays), terraform, mediamtx
â”œâ”€â”€ tools/
â”‚   â””â”€â”€ stage2-2-harness/  # LIVE WHIP/WHEP browser verification harness
â”œâ”€â”€ docs/              # project documentation
â””â”€â”€ package.json       # workspace root scripts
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

## Quickstart

### Docker (recommended)

```bash
# Core stack: backend + postgres + redis + rustfs + mediamtx
docker compose up --build

# Health check
curl http://localhost:3001/api/v1/health
```

### Local development (no Docker)

```bash
# Install all workspaces
npm install

# Configure backend environment
cp backend/.env.example backend/.env   # then edit secrets

# Run the API (port 3001)
npm run backend:dev

# Run web apps
npm run dev          # both apps (user: 5173, admin: 5174)
npm run dev:user     # user app only (5173)
npm run dev:admin    # admin app only (5174)

# Build
npm run build        # both apps
```

---

## Documentation navigation

| Document | Description |
|---|---|
| `docs/ARCHITECTURE.md` | System, backend, and frontend architecture |
| `docs/API.md` | NestJS backend API reference |
| `docs/FRONTEND_INTEGRATION.md` | Frontend â†” Backend integration analysis |
| `docs/AUTH.md` | Authentication flow and token handling |
| `docs/DEVELOPMENT.md` | Local development setup, testing, env config |
| `docs/DOCKER.md` | Docker compose services, ports, networking |

---

## Current implementation status

**Working / implemented** (build-verified; runtime E2E varies): authentication, profiles, posts & feed, following & discovery, messaging & notifications, wallet & coin purchases (code), gifts, creator earnings (pending policy), admin centres, and LIVE (WHIP/WHEP working per the Stage 2.2 harness).

**Not production-ready.** Highlights:

- **LIVE â€” Stage 4 NOT APPROVED.** Readiness gate lists blockers; not production-ready.
- **Payments / Stage 6 â€” NOT production-ready.** Khalti/eSewa sandbox never executed; creator revenue-share % undecided; payouts not implemented.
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

