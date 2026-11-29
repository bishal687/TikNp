# TikNP Docker Setup

## Overview

TikNP backend runs as a Docker Compose stack with three services: NestJS API, PostgreSQL, and Redis. The existing React/Vite frontend is NOT modified.

## Project Structure

```
TikNP/
├── backend/                 # NestJS backend
│   ├── src/
│   ├── Dockerfile
│   ├── package.json
│   └── .dockerignore
├── docker-compose.yml       # Multi-service orchestration
├── .env.example             # Environment variable template
├── .gitignore               # Git ignore rules (includes .env)
└── docs/
    └── backend/
        └── DOCKER_SETUP.md  # This file
```

## Prerequisites

- Docker Desktop installed and running
- Docker Compose v2 (included with Docker Desktop)

Docker was verified running on this system via WSL2 backend (Docker Engine v29.9.2).

## Environment Configuration

### 1. Copy the environment template

```powershell
Copy-Item -Path ".env.example" -Destination ".env"
```

### 2. Edit `.env`

Update values as needed, especially:
- `JWT_ACCESS_SECRET` — change from the default placeholder
- `JWT_REFRESH_SECRET` — change from the default placeholder

**Never commit `.env`.** It is listed in `.gitignore`.

## Services

| Service | Image | Port | Purpose |
|---------|-------|------|---------|
| backend | Node.js 20 (custom build) | 3001 | NestJS API |
| postgres | postgres:16-alpine | 5432 | PostgreSQL database |
| redis | redis:7-alpine | 6379 | Cache / sessions |

### Networking

- All services communicate on the `tiknp-network` bridge network.
- Backend connects to PostgreSQL at `postgres:5432`.
- Backend connects to Redis at `redis:6379`.
- Frontend accesses the backend at `http://localhost:3001/api/v1`.

### Volumes

| Volume | Service | Purpose |
|--------|---------|---------|
| `tiknp_postgres_data` | postgres | Persistent database data |
| `tiknp_redis_data` | redis | Persistent Redis data (AOF) |

## Commands

### Start all services

```powershell
docker compose up -d
```

### Start and follow logs

```powershell
docker compose up -d
docker compose logs -f
```

### Check container status

```powershell
docker compose ps
```

### View logs

```powershell
# All services
docker compose logs

# Backend only
docker compose logs -f backend

# PostgreSQL only
docker compose logs -f postgres

# Redis only
docker compose logs -f redis
```

### Stop services (preserves data)

```powershell
docker compose down
```

### Stop and remove everything except volumes

```powershell
docker compose down
```

**Never run `docker compose down -v`** — this deletes the PostgreSQL and Redis data volumes.

### Restart services

```powershell
docker compose restart
```

### Rebuild backend image

```powershell
docker compose build backend
```

### Run backend build inside container

```powershell
docker compose exec backend npm run build
```

### Run backend tests inside container

```powershell
docker compose exec backend npm run test
```

### Enter a container shell

```powershell
# Backend
docker compose exec backend sh

# PostgreSQL
docker compose exec postgres sh

# Redis
docker compose exec redis sh
```

### Run database migrations

```powershell
docker compose exec backend npx typeorm migration:run
```

### View running containers

```powershell
docker compose ps
```

### Prune unused resources (safe)

```powershell
docker system prune
```

## Health Checks

Each service has a configured health check:

| Service | Health Check | Endpoint / Command |
|---------|-------------|--------------------|
| backend | HTTP GET | `http://localhost:3001/api/v1/health` |
| postgres | `pg_isready` | `pg_isready -U tiknp -d tiknp` |
| redis | `redis-cli ping` | `redis-cli -a <password> ping` |

Check health status:

```powershell
docker compose ps
```

The `STATUS` column shows `(healthy)` when all checks pass.

### Verify API health endpoint

```powershell
curl http://localhost:3001/api/v1/health
```

## Data Persistence

- PostgreSQL data persists in the `tiknp_postgres_data` named volume.
- Redis data persists in the `tiknp_redis_data` named volume (AOF enabled).
- Restarting containers (`docker compose down` then `docker compose up -d`) preserves data.
- Only `docker compose down -v` deletes volumes — **do not use this routinely**.

## Backing Up PostgreSQL

```powershell
# Backup
docker compose exec postgres pg_dump -U tiknp tiknp > backup_$(Get-Date -Format "yyyyMMdd_HHmmss").sql

# Restore
docker compose exec -T postgres psql -U tiknp -d tiknp < backup_file.sql
```

## Troubleshooting

### Backend fails to start

1. Check logs: `docker compose logs backend`
2. Verify `.env` exists and has correct `DATABASE_URL`
3. Ensure PostgreSQL is healthy before backend starts: `docker compose ps`
4. Rebuild backend image: `docker compose build backend --no-cache`

### PostgreSQL not healthy

1. Check logs: `docker compose logs postgres`
2. Verify the `pgcrypto` extension is available (migration creates it)
3. Check volume permissions

### Redis not healthy

1. Check logs: `docker compose logs redis`
2. Verify password matches in `.env` and compose file

### Port conflicts

If ports 3001, 5432, or 6379 are already in use, update the port mappings in `docker-compose.yml`.

## Following Page Preparation

The Docker environment supports the Following Page backend requirements:

- ✅ Users table with BIGINT PK, UUID public_id, private account flag
- ✅ Follow relationships with follower/following foreign keys
- ✅ Posts with visibility, status, publication timestamp
- ✅ Post media with storage keys and display order
- ✅ Block relationships for privacy enforcement
- ✅ Cursor pagination support in application code
- ✅ JWT authentication guard

No unapproved schema migrations have been created. The initial migration from the previous stage handles schema creation.

## Security Notes

- `.env` is gitignored — never commit it
- JWT secrets use placeholder values — change before production
- Database credentials are for local development only
- Redis requires a password (configured via `--requirepass`)
- CORS is restricted to `http://localhost:5173` (Vite dev server)
