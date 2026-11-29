# Development Setup

## Table of Contents
1. [Prerequisites](#prerequisites)
2. [Monorepo Structure](#monorepo-structure)
3. [Environment Configuration](#environment-configuration)
4. [Database Setup](#database-setup)
5. [Running Migrations](#running-migrations)
6. [Starting Services](#starting-services)
7. [Building](#building)
8. [Health Checks](#health-checks)
9. [Docker Compose (Alternative)](#docker-compose-alternative)
10. [Current Status vs Planned](#current-status-vs-planned)
11. [Cross-References](#cross-references)

---

## Prerequisites

| Tool | Version | Notes |
|------|---------|-------|
| Node.js | 20+ (Docker: `node:20.18.1`) | Required for all workspaces |
| npm | 9+ | Bundled with Node |
| PostgreSQL | 16+ | Local or Docker (`postgres:16-alpine`) |
| Redis | 7+ | Local or Docker (`redis:7-alpine`) |
| Docker Desktop | Latest | With Compose v2 for containerized stack |
| MinIO | (Optional) | S3-compatible storage; runs in Docker compose |

> **Note:** The backend package.json specifies Node v22+ (v24 recommended) in NESTJS_SETUP.md, but the Docker image uses `node:20.18.1`. Use Node 20+ for local development to match the container runtime.

---

## Monorepo Structure

```
TikNP/
├── apps/
│   ├── user/          # React 19 + Vite 6 + Tailwind 4 (port 5173)
│   └── admin/         # React 19 + Vite 6 + Tailwind 4 (port 5174)
├── packages/
│   └── shared/        # Shared TypeScript packages
├── backend/           # NestJS 12 + TypeORM + PostgreSQL + Redis + Socket.IO + JWT + S3/MinIO (port 3001)
├── tools/
│   └── stage2-2-harness/  # Browser WebRTC test harness
├── docker-compose.yml      # Root dev stack (postgres, redis, backend, minio, mediamtx)
├── infrastructure/         # Kubernetes + additional compose files
├── docs/
└── package.json            # Root workspace scripts
```

---

## Environment Configuration

### 1. Root `.env` (for Docker Compose)

```powershell
Copy-Item -Path ".env.example" -Destination ".env"
```

Edit `.env` with local values. **Never commit `.env`** — it is in `.gitignore`.

Key variables for local development:
```dotenv
NODE_ENV=development
PORT=3001
API_PREFIX=api/v1

DATABASE_URL=postgresql://tiknp:tiknp@localhost:5432/tiknp
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=your-redis-password

JWT_ACCESS_SECRET=your-dev-access-secret-change-in-production
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_SECRET=your-dev-refresh-secret-change-in-production
JWT_REFRESH_EXPIRES_IN=7d

CORS_ORIGINS=http://localhost:5173,http://localhost:5174

STORAGE_ENDPOINT=http://localhost:9000
STORAGE_BUCKET=tiknp
STORAGE_ACCESS_KEY=minioadmin
STORAGE_SECRET_KEY=minioadmin
STORAGE_REGION=us-east-1
```

### 2. Backend `.env` (for direct `npm run start:dev`)

```bash
cd backend
cp .env.example .env
```

Use the same values as above, adjusting `DATABASE_URL`/`REDIS_HOST` to `localhost` if running services natively.

> See [Environment Configuration](../development/ENVIRONMENT_CONFIGURATION.md) for the full variable matrix and dev/prod separation.

---

## Database Setup

### Option A: Docker Compose (Recommended)

The root `docker-compose.yml` includes PostgreSQL and Redis:

```powershell
# From repo root
docker compose -f docker-compose.yml up -d postgres redis
```

Verify:
```powershell
docker exec tiknp-postgres pg_isready -U tiknp -d tiknp
docker exec tiknp-redis redis-cli -a <password> ping
```

### Option B: Local PostgreSQL/Redis

Create database and enable `pgcrypto`:
```sql
CREATE DATABASE tiknp;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
```

The `pgcrypto` extension is required for `gen_random_uuid()` used in entity defaults.

---

## Running Migrations

### Via Docker Compose
```powershell
docker compose exec backend npx typeorm migration:run
```

### Via Local Backend
```bash
cd backend
npm run build
npx typeorm migration:run -d ./dist/app.module.js
```

Migration file: `backend/src/database/migrations/1700000000000-initial-schema.ts` — creates all tables with foreign keys, indexes, and the `pgcrypto` extension.

---

## Starting Services

### Monorepo Workspace Commands (from root `package.json`)

| Command | Description |
|---------|-------------|
| `npm run dev:user` | Start user app only (http://localhost:5173) |
| `npm run dev:admin` | Start admin app only (http://localhost:5174) |
| `npm run dev` | Start both user + admin concurrently |
| `npm run backend:dev` | Start backend in watch mode (http://localhost:3001) |
| `npm run build:user` | Build user app to `apps/user/dist` |
| `npm run build:admin` | Build admin app to `apps/admin/dist` |
| `npm run build` | Build both apps |

### Backend Direct Commands (from `backend/`)

| Script | Description |
|--------|-------------|
| `npm run start:dev` | Start with watch mode (uses `nest start --watch`) |
| `npm run start:debug` | Start with debug inspector |
| `npm run start:prod` | Start production server (requires `npm run build`) |
| `npm run build` | Compile TypeScript (`nest build`) |

### Full Local Stack (Docker Compose)

```powershell
# Start all services (postgres, redis, backend, minio, mediamtx)
docker compose -f docker-compose.yml up -d

# Follow logs
docker compose logs -f

# Check health
docker compose ps
```

### Service Ports

| Service | Port | URL |
|---------|------|-----|
| User App | 5173 | http://localhost:5173 |
| Admin App | 5174 | http://localhost:5174 |
| Backend API | 3001 | http://localhost:3001/api/v1 |
| PostgreSQL | 5432 | localhost:5432 |
| Redis | 6379 | localhost:6379 |
| MinIO API | 9000 | http://localhost:9000 |
| MinIO Console | 9001 | http://localhost:9001 |
| MediaMTX API | 8889 | http://localhost:8889 |
| MediaMTX RTSP | 8554 | rtsp://localhost:8554 |

---

## Building

### Frontend Apps
```bash
# From root
npm run build:user   # Output: apps/user/dist
npm run build:admin  # Output: apps/admin/dist
npm run build        # Both
```

### Backend
```bash
cd backend
npm run build        # Output: dist/
```

### Docker Backend Image
```powershell
docker compose build backend
```

---

## Health Checks

### Backend API Health
```bash
curl http://localhost:3001/api/v1/health
```

Expected response:
```json
{
  "success": true,
  "message": "Health check completed",
  "data": {
    "status": "ok",
    "database": "connected",
    "redis": "connected"
  }
}
```

### Docker Compose Health Status
```powershell
docker compose ps
```

The `STATUS` column shows `(healthy)` when all checks pass.

| Service | Health Check |
|---------|--------------|
| backend | HTTP GET `http://localhost:3001/api/v1/health` |
| postgres | `pg_isready -U tiknp -d tiknp` |
| redis | `redis-cli -a <password> ping` |

---

## Docker Compose (Alternative)

For a fully containerized local environment:

```powershell
# From repo root
docker compose -f docker-compose.yml up -d

# Rebuild backend after code changes
docker compose build backend
docker compose up -d backend

# Run migrations inside container
docker compose exec backend npx typeorm migration:run

# Run tests inside container
docker compose exec backend npm run test

# Shell access
docker compose exec backend sh
docker compose exec postgres sh
docker compose exec redis sh
```

**Warning:** Never run `docker compose down -v` — this deletes the PostgreSQL and Redis data volumes (`tiknp_postgres_data`, `tiknp_redis_data`).

---

## Current Status vs Planned

| Area | Current Status | Planned / Known Gaps |
|------|----------------|----------------------|
| Node version | Docker: 20.18.1; Docs mention 22+ | Align local Node to 20+ for consistency |
| Database | Docker `postgres:16-alpine` or local 16+ | Managed PostgreSQL for staging/prod |
| Redis | Docker `redis:7-alpine` or local 7+ | Managed Redis for staging/prod |
| MinIO | Defined in compose, container often missing | Ensure MinIO starts reliably in compose |
| MediaMTX | Running in compose (v1.21.3) | TURN/Coturn integration for WebRTC |
| Migrations | Initial schema only (`1700000000000-initial-schema.ts`) | Additional migrations for LIVE/chat schema drift |
| JWT secrets | Dev fallbacks (`change-in-production`, `fallback-secret`) | Replace with real secrets before any non-dev use |
| Frontend build | Vite 6 + React 19 + Tailwind 4 | Production build verification needed |

---

## Cross-References

- [Environment Configuration](../development/ENVIRONMENT_CONFIGURATION.md) — Full variable matrix and secrets policy
- [Testing Guide](../development/TESTING_GUIDE.md) — Test commands, verify scripts, harness
- [Troubleshooting](../development/TROUBLESHOOTING.md) — Common issues and fixes
- [Backend Architecture](../architecture/BACKEND_ARCHITECTURE.md) — Module structure and data flow
- [Docker and Local Infrastructure](../infrastructure/DOCKER_AND_LOCAL_INFRASTRUCTURE.md) — Compose details, networking, volumes
- [Live Testing and Verification](../live/LIVE_TESTING_AND_VERIFICATION.md) — Stage 2.2 harness, Stage 3 E2E guide