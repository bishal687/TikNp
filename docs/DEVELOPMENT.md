# Development

Local development setup for AVYRA.

---

## Prerequisites

- Node.js 20+
- npm
- Docker (optional, for containerized stack)
- PostgreSQL 16+ with `pgcrypto` (if not using Docker)
- Redis 7+ (optional for core, required for rate limiting/cache)

---

## Install

```bash
# From repo root
npm install
```

---

## Backend environment

```bash
cp backend/.env.example backend/.env
# Edit backend/.env with your secrets:
#   DATABASE_URL, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, CORS_ORIGINS, etc.
```

Never commit `backend/.env`. It is gitignored.

---

## Run the API

### With Docker Compose (recommended)

```bash
# Core stack: backend + postgres + redis + rustfs + mediamtx
docker compose up --build

# Health check
curl http://localhost:3001/api/v1/health
```

### Without Docker (local Node)

```bash
cd backend
npm run start:dev   # port 3001, watch mode
```

---

## Run web apps

```bash
# From repo root
npm run dev          # both apps (user: 5173, admin: 5174)
npm run dev:user     # user app only (5173)
npm run dev:admin    # admin app only (5174)
```

---

## Build

```bash
# From repo root
npm run build        # builds both apps + backend

# Or individually
cd apps/user   && npm run build   # tsc -b && vite build
cd backend     && npm run build   # nest build
```

---

## Testing

```bash
# Backend unit + explore tests
npm --prefix backend test

# Backend e2e tests
npm --prefix backend run test:e2e

# Frontend (per app)
npm --workspace apps/user test
npm --workspace apps/user run build
```

---

## Database shell

```bash
docker compose exec -T postgres psql -U AVYRA -d AVYRA -c "SELECT ..."
```

---

## Environment variables (backend)

| Variable | Description | Default |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://AVYRA:AVYRA_password@postgres:5432/AVYRA` |
| `REDIS_HOST` | Redis host | `redis` |
| `REDIS_PORT` | Redis port | `6379` |
| `REDIS_PASSWORD` | Redis password | `AVYRA_redis_password` |
| `NODE_ENV` | Environment | `development` |
| `PORT` | Backend port | `3001` |
| `API_PREFIX` | API path prefix | `api/v1` |
| `CORS_ORIGINS` | Allowed CORS origins (comma-separated) | `http://localhost:5173,http://localhost:3000,http://localhost:5174` |
| `STORAGE_ENDPOINT` | RustFS/S3 internal endpoint | `http://rustfs:9000` |
| `STORAGE_PUBLIC_ENDPOINT` | RustFS/S3 public endpoint | `http://localhost:9000` |
| `STORAGE_BUCKET` | S3 bucket name | `AVYRA` |
| `STORAGE_ACCESS_KEY` | S3 access key | `MINIOADMIN` |
| `STORAGE_SECRET_KEY` | S3 secret key | `MINIOADMIN` |
| `JWT_ACCESS_SECRET` | JWT access token secret | (required) |
| `JWT_REFRESH_SECRET` | JWT refresh token secret | (required) |
| `MEDIAMTX_API_URL` | MediaMTX API URL | `http://mediamtx:9997` |
| `MEDIAMTX_PUBLIC_HLS_BASE_URL` | Public HLS playback URL | `http://localhost:8888` |
| `MEDIAMTX_PUBLIC_WEBRTC_BASE_URL` | Public WebRTC URL | `http://localhost:8889` |

---

## Vite proxy environment (`apps/user/vite.config.ts`)

| Variable | Description | Default |
|---|---|---|
| `AVYRA_API_PROXY_TARGET` | Override proxy target for `/api` and `/socket.io` | `http://localhost:3001` |

