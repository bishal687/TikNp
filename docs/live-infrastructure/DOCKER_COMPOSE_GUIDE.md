# DOCKER_COMPOSE_GUIDE.md

**Scope:** `infrastructure/docker-compose.yml` (+ optional monitoring overlay).  
**Important:** This is **additive** to the existing root `docker-compose.yml` (which remains the primary local dev stack for Postgres/Redis/MinIO/backend source workflow). Do not replace or duplicate existing data services.

## 1. Files

| File | Purpose |
|---|---|
| `infrastructure/docker-compose.yml` | Foundation services: `backend` (infra image), `mediamtx`, optional `coturn` (`profiles: [turn]`) |
| `infrastructure/docker-compose.monitoring.yml` | Optional `prometheus`, `grafana` overlay (uses external network `tiknp-live-infra`) |
| `infrastructure/.env.example` | Placeholder variables for ports/creds/endpoints (copy/override locally; never commit real secrets) |

## 2. Prerequisites

- Docker Engine/Desktop with Compose v2 (`docker compose version`)
- Repo root as working directory for documented commands
- For backend runtime: reachable PostgreSQL/Redis/object storage per `DATABASE_URL`, `REDIS_*`, `STORAGE_*` (e.g. run root stack, or point to compatible services). **Do not create duplicate Postgres/Redis instances unintentionally.**

## 3. Build and start

```powershell
# Validate configuration
docker compose -f infrastructure/docker-compose.yml --env-file infrastructure/.env.example config

# Build and start foundation services (detached)
docker compose -f infrastructure/docker-compose.yml --env-file infrastructure/.env.example up -d --build

# Include monitoring overlay
docker compose -f infrastructure/docker-compose.yml -f infrastructure/docker-compose.monitoring.yml --env-file infrastructure/.env.example up -d --build

# Optional TURN profile (requires network/cert/auth planning)
docker compose -f infrastructure/docker-compose.yml --env-file infrastructure/.env.example --profile turn up -d
```

## 4. Stop and restart

```powershell
# Stop (preserves named volumes/data)
docker compose -f infrastructure/docker-compose.yml -f infrastructure/docker-compose.monitoring.yml --env-file infrastructure/.env.example down

# Stop without removing volumes explicitly - never use -v unless you intend data loss
# docker compose ... down -v   # DANGEROUS: deletes persistent volumes

# Restart a single service
docker compose -f infrastructure/docker-compose.yml --env-file infrastructure/.env.example restart mediamtx

# Rebuild a single service
docker compose -f infrastructure/docker-compose.yml --env-file infrastructure/.env.example up -d --build backend
```

## 5. Logs and health

```powershell
# Logs
docker compose -f infrastructure/docker-compose.yml --env-file infrastructure/.env.example logs -f --tail=200
docker compose -f infrastructure/docker-compose.yml --env-file infrastructure/.env.example logs -f mediamtx

# Status / health
docker compose -f infrastructure/docker-compose.yml --env-file infrastructure/.env.example ps
docker inspect --format "{{json .State.Health}}" tiknp-live-backend
docker inspect --format "{{json .State.Health}}" tiknp-mediamtx
```

## 6. Integration notes

- **Existing root stack:** continues to provide Postgres/Redis/MinIO for local dev. To connect infra backend to those services, run both stacks with compatible networking or override `DATABASE_URL`/`REDIS_HOST`/`STORAGE_ENDPOINT` to reachable hostnames/IPs (documented per operator environment).
- **No cloud credentials required** for local compose validation.
- **MediaMTX API/metrics (9997/9998)** are internal-only (not host-published) by default.

## 7. Validation performed (Prompt 2)

- `docker compose config --quiet` (infra): **PASS**
- `docker compose config --quiet` (infra + monitoring): **PASS**
- Runtime `up/build` and end-to-end health verification: **NOT TESTED** (Docker available; builds not executed in this session).
