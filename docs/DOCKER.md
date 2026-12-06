# Docker

AVYRA uses Docker Compose for local development and containerized deployment.

---

## Services

| Service | Container name | Port | Image / Build |
|---|---|---|---|
| backend | `AVYRA-backend` | 3001 | `./backend/Dockerfile` (Node 20 Alpine) |
| postgres | `AVYRA-postgres` | 5432 | `postgres:16-alpine` |
| redis | `AVYRA-redis` | 6379 | `redis:7-alpine` |
| rustfs | `AVYRA-rustfs` | 9000 / 9001 | `rustfs/rustfs:latest` |
| mediamtx | `AVYRA-mediamtx` | 8888 / 8889 / 8189 / 8554 / 9997 / 9998 | `./infrastructure/docker/mediamtx/Dockerfile` |
| mediamtx-auth-proxy | `AVYRA-mediamtx-auth-proxy` | 3002 | `node:24-alpine` |
| coturn | `AVYRA-coturn` | 3478 | `coturn/coturn:4.6.3-alpine` (profile: `turn`) |

---

## Network

All services run on the `AVYRA-network` bridge network. Containers can reach each other by service name (e.g. `backend:3001`, `postgres:5432`, `redis:6379`, `rustfs:9000`, `mediamtx:9997`).

Ports are published to the host as listed above.

---

## Commands

```bash
# Start all core services
docker compose up --build

# Start in detached mode
docker compose up -d --build

# Rebuild and restart backend only
docker compose build backend
docker compose up -d backend

# Restart backend (recompiles ~1-2 min)
docker compose restart backend

# View logs
docker logs AVYRA-backend
docker logs AVYRA-postgres
docker logs AVYRA-redis

# Stop all
docker compose down

# Stop and remove volumes
docker compose down -v
```

---

## Backend container command

```
sh -c "npm run build && exec node dist/main"
```

The `./backend/src` directory is bind-mounted into `/app/src`, so source edits take effect on restart.

---

## Health checks

| Service | Check |
|---|---|
| backend | `GET http://localhost:3001/api/v1/health` â†’ HTTP 200 |
| postgres | `pg_isready -U AVYRA -d AVYRA` |
| redis | `redis-cli -a AVYRA_redis_password ping` |
| rustfs | `wget -q -O /dev/null http://127.0.0.1:9000/health` |
| mediamtx | `wget -qO- http://127.0.0.1:9997/v3/config/global/get` |

---

## Volumes

| Volume | Purpose |
|---|---|
| `AVYRA_postgres_data` | PostgreSQL data directory |
| `AVYRA_redis_data` | Redis data (AOF enabled) |
| `AVYRA_rustfs_data` | RustFS object storage data |
| `mediamtx_recordings` | MediaMTX recording storage |

---

## Ports reference

| Host port | Container port | Service |
|---|---|---|
| 3001 | 3001 | Backend API |
| 5432 | 5432 | PostgreSQL |
| 6379 | 6379 | Redis |
| 9000 | 9000 | RustFS S3 API |
| 9001 | 9001 | RustFS console |
| 8888 | 8888 | MediaMTX HLS |
| 8889 | 8889 | MediaMTX WebRTC HTTP |
| 8189 | 8189 | MediaMTX WebRTC UDP |
| 8554 | 8554 | MediaMTX RTSP |
| 9997 | 9997 | MediaMTX API (127.0.0.1 only) |
| 9998 | 9998 | MediaMTX metrics (127.0.0.1 only) |
| 3478 | 3478 | Coturn (turn profile only) |

