# Troubleshooting

## Table of Contents
1. [Common Issues](#common-issues)
2. [Docker Compose Issues](#docker-compose-issues)
3. [LIVE Runtime Errors (2026-11-16)](#live-runtime-errors-2026-11-16)
4. [Stage 3 Local Environment Diagnosis](#stage-3-local-environment-diagnosis)
5. [Current Status vs Planned](#current-status-vs-planned)
6. [Cross-References](#cross-references)

---

## Common Issues

### Backend Start Order

**Problem:** Backend starts before PostgreSQL/Redis are ready, causing connection failures.

**Solution:**
- Docker Compose: Health checks enforce order (`depends_on` with `condition: service_healthy`)
- Local: Start PostgreSQL and Redis first, verify with `pg_isready` and `redis-cli ping` before `npm run start:dev`

```powershell
# Verify PostgreSQL
docker exec tiknp-postgres pg_isready -U tiknp -d tiknp

# Verify Redis
docker exec tiknp-redis redis-cli -a <password> ping
```

### pgcrypto Extension Missing

**Problem:** Migration fails or entity defaults error with `function gen_random_uuid() does not exist`.

**Solution:**
```sql
-- Run in PostgreSQL
CREATE EXTENSION IF NOT EXISTS pgcrypto;
```

The initial migration (`1700000000000-initial-schema.ts`) includes this, but if running migrations manually or on a fresh DB, ensure it executes first.

### Redis Password Mismatch

**Problem:** Backend cannot connect to Redis; `ECONNREFUSED` or authentication errors.

**Causes:**
- `REDIS_PASSWORD` in `.env` doesn't match Docker Compose `--requirepass` value
- Redis started without password but backend expects one (or vice versa)

**Solution:**
1. Check Docker Compose: `redis` service command includes `--requirepass <password>`
2. Ensure `.env` has matching `REDIS_PASSWORD=<password>`
3. Restart both: `docker compose restart redis backend`

### Port Conflicts

**Problem:** `EADDRINUSE` on ports 3001, 5173, 5174, 5432, 6379, 8889, 9000.

**Solution:**
```powershell
# Find process using port
netstat -ano | findstr :3001

# Kill process (replace PID)
taskkill /PID <PID> /F

# Or change port mappings in docker-compose.yml / vite.config.ts
```

Default ports:
| Service | Port | Config Location |
|---------|------|-----------------|
| Backend | 3001 | `PORT` env, `docker-compose.yml` |
| User App | 5173 | `apps/user/vite.config.ts` |
| Admin App | 5174 | `apps/admin/vite.config.ts` |
| PostgreSQL | 5432 | `docker-compose.yml` |
| Redis | 6379 | `docker-compose.yml` |
| MinIO API | 9000 | `docker-compose.yml` |
| MinIO Console | 9001 | `docker-compose.yml` |
| MediaMTX API | 8889 | `docker-compose.yml`, `mediamtx.yml` |

### CORS Errors

**Problem:** Frontend requests blocked by browser CORS policy.

**Solution:**
1. Verify `CORS_ORIGINS` in backend `.env` includes frontend origin(s):
   ```dotenv
   CORS_ORIGINS=http://localhost:5173,http://localhost:5174
   ```
2. Restart backend after change
3. Check `backend/src/main.ts` CORS configuration uses `CORS_ORIGINS` env var

---

## Docker Compose Issues

### `docker compose down -v` Warning

**⚠️ NEVER run `docker compose down -v`** — this deletes the PostgreSQL and Redis data volumes:
- `tiknp_postgres_data` — persistent database data
- `tiknp_redis_data` — persistent Redis data (AOF)

**Safe alternatives:**
```powershell
# Stop services, preserve data
docker compose down

# Stop and remove containers only (preserves volumes)
docker compose down --rmi local

# Full cleanup including volumes (DATA LOSS - use only when intended)
docker compose down -v
```

### MinIO Container Missing

**Problem:** `minio` service defined in `docker-compose.yml` but no `tiknp-minio` container running.

**Diagnosis (2026-11-27):**
- `docker compose -f docker-compose.yml config --services` lists `minio`
- `docker compose ps` shows no minio container
- `docker inspect tiknp-minio` returns "No such object"

**Solution:**
```powershell
# Start only the missing MinIO service
docker compose -f docker-compose.yml up -d minio

# Verify
docker compose -f docker-compose.yml ps --all
```

> **Note:** Do not use `minio.` (with trailing dot) — it is not a valid Compose service selector.

### Backend Container Stale Code

**Problem:** Running backend serves old `dist/` build, missing recent fixes.

**Symptoms:** 500 errors on fixed endpoints, old behavior persists.

**Solution:**
```powershell
# Rebuild and restart backend
docker compose build backend --no-cache
docker compose up -d backend

# Or inside container
docker compose exec backend npm run build
docker compose restart backend
```

### Health Check Failures

**Problem:** `docker compose ps` shows `(unhealthy)` for services.

**Diagnosis:**
```powershell
# Check specific service logs
docker compose logs backend
docker compose logs postgres
docker compose logs redis

# Manual health checks
docker exec tiknp-backend wget -qO- http://localhost:3001/api/v1/health
docker exec tiknp-postgres pg_isready -U tiknp -d tiknp
docker exec tiknp-redis redis-cli -a <password> ping
```

---

## LIVE Runtime Errors (2026-11-16)

**Sources:**
- `docs/live-mediamtx/LIVE_RUNTIME_ERRORS_DIAGNOSIS_2026-11-16.md`
- `docs/live-mediamtx/LIVE_RUNTIME_ERRORS_REPAIR_REPORT_2026-11-16.md`

### Original Errors (Diagnosis)

| Error | Context |
|-------|---------|
| `WebSocket connection to 'ws://localhost:3001/socket.io/?EIO=4&transport=websocket' failed: WebSocket is closed before the connection is established.` | `useLiveSocket.ts` |
| `POST /api/v1/live/sessions/:id/join 401 (Unauthorized)` | Live room join |
| `GET /api/v1/live/sessions/:id/chat/messages?limit=30 500 (Internal Server Error)` | Chat history |
| `GET /api/v1/live/sessions/:id/connection-status 401 (Unauthorized)` | Studio polling |

### Root Causes Confirmed (Repair Report)

| Error | Actual Cause | Fix Applied |
|-------|--------------|-------------|
| `POST .../join 401`, `GET .../connection-status 401` | Endpoints correctly protected by `JwtAuthGuard`; frontend had no 401 refresh-and-retry, cleared session on any unauthorized event. Expired/missing access token produced hard 401. JWT secret handling inconsistent across strategy/module fallbacks. | Added single-flight refresh + one retry for protected non-auth requests; preserve credentials/cookies; attempt silent refresh on expired stored token; align JWT secret config/validation. |
| WebSocket closed before established | Gateway requires valid JWT, disconnects on missing/invalid token or secret issues. Client could hold stale token, duplicate sockets/reconnect badly on auth failures. Backend running process was stale dist. | Use current token from storage, normalize base URL/namespace `/live`, prevent duplicate sockets, stop reconnect loops on auth/CORS/token errors, improve gateway token extraction/logging. Backend rebuilt/restarted. |
| `GET .../chat/messages 500` | (a) Running backend was stale `dist/main`. (b) Controller/service swallowed unexpected failures, returned fake success/empty data. (c) Runtime DB missing `live_chat_messages` table despite migration record present. | Rebuild/restart correct backend; remove fake-success catch in controller; make service return real chronological messages / 404 for missing session / propagate real DB errors; create missing `live_chat_messages` table additively. |

### Files Changed (Repair)

**Backend:**
- `backend/src/live/controllers/live.controller.ts` — removed fake-success catch in `listChat`
- `backend/src/live/services/live-sessions.service.ts` — real DB query with validation/ordering/limit clamping
- `backend/src/live/live.gateway.ts` — safer token extraction, trimmed CORS, clearer diagnostics
- `backend/src/auth/strategies/jwt.strategy.ts` — consistent JWT secret retrieval
- `backend/src/auth/auth.module.ts` — JWT module secret/config alignment, secure-env validation guard

**Frontend:**
- `apps/user/src/services/api.ts` — single-flight `/auth/refresh` on 401 with one retry
- `apps/user/src/contexts/AuthContext.tsx` — silent refresh attempt on expired stored token
- `apps/user/src/features/live/hooks/useLiveSocket.ts` — duplicate-socket prevention, auth-failure handling

### Database Fix (Runtime)

- Migration record present: `LiveStreamingInfra20261115014033264` in `migrations` table
- **But** `live_chat_messages` table missing in runtime schema
- **Fix:** Created table additively with columns/indexes/FKs matching entity intent:
  ```sql
  -- public_id, session_id -> live_sessions, user_id -> users
  -- content, type, status, metadata, created_at
  -- index idx_lcm_session_created on (session_id, created_at)
  ```
- No destructive migrations executed

### Verification Results (2026-11-16)

| Check | Result | Evidence |
|-------|--------|----------|
| PostgreSQL healthy | **VERIFIED** | `tiknp-postgres` up/healthy; queries succeeded |
| Redis healthy | **VERIFIED** | `tiknp-redis` up/healthy |
| Backend restarted from rebuilt code | **VERIFIED** | Stopped stale dist, built, started; `/api/v1/health` → 200 |
| Chat history endpoint no longer 500 | **VERIFIED** | GET chat messages → 200 with real empty array |
| Join/connection-status correctly reject unauthenticated | **VERIFIED** | POST join → 401, GET connection-status → 401 |
| Authenticated browser join/connection-status/socket/chat | **NOT RUNTIME VERIFIED** | No browser/E2E with real login performed |
| Socket.IO handshake/realtime events | **NOT RUNTIME VERIFIED** | Code/config fixes applied; handshake not browser-verified |

### Automated Test Results (Post-Repair)

| Test | Command | Result |
|------|---------|--------|
| LIVE sessions unit tests | `cd backend; npx tsx test/unit/live-sessions-tests.ts` | **PASS** |
| MediaMTX unit tests | `cd backend; npx tsx test/unit/mediamtx-tests.ts` | **PASS** (5 passed) |
| Backend build | `cd backend; npm run build` | **PASS** |
| Backend typecheck | `cd backend; npx tsc -p tsconfig.json --noEmit` | **PASS** (TS5107 warning pre-exists) |
| Frontend typecheck | `cd apps/user; npx tsc -b --pretty false` | **PASS** |
| Frontend production build | Not run | **NOT EXECUTED** |

### Remaining Issues (Post-Repair)

1. **Browser-authenticated E2E not executed** — valid login + token + Socket.IO handshake + realtime chat need manual/browser automation verification
2. **Historical schema drift** — `live_chat_messages` missing despite migration recorded; additive table created manually. Migration history/state should be reconciled safely for other environments.
3. **Backend TS config deprecation warning** (`TS5107 moduleResolution=node10`) pre-exists.
4. **Socket.IO URL dependency** on frontend env/base resolution and `CORS_ORIGINS` alignment.

---

## Stage 3 Local Environment Diagnosis

**Source:** `docs/live-mediamtx/STAGE_3_LOCAL_ENVIRONMENT_DIAGNOSIS.md` (2026-11-27)

### Verified Facts (2026-11-27)

#### Docker Compose Services
| File | Git Status | Role |
|------|------------|------|
| `docker-compose.yml` | untracked (??) | Root dev stack: postgres, redis, backend, minio, mediamtx, optional coturn |
| `infrastructure/docker-compose.yml` | untracked (??) | Additive LIVE infra: backend, mediamtx only |

#### Service Names (Verified)
```powershell
docker compose -f docker-compose.yml config --services
# → postgres, redis, backend, mediamtx, minio
```

**Exact service names:** `postgres`, `redis`, `backend`, `mediamtx`, `minio`

> **Note:** `minio.` (with trailing dot) is **not a valid Compose service name**.

#### Container Status (2026-11-27)
| Container | Service | State | Health | Ports |
|-----------|---------|-------|--------|-------|
| tiknp-backend | backend | running | healthy | 3001→3001 |
| tiknp-postgres | postgres | running | healthy | 5432→5432 |
| tiknp-redis | redis | running | healthy | 6379→6379 |
| tiknp-mediamtx | mediamtx | running | healthy | 8554/8888-8889/8189udp/9997-9998 |
| tiknp-minio | minio | **not found** | **absent** | none |

#### Backend Readiness
- Health endpoint: `{"success":true,"message":"Health check completed","data":{"status":"ok","database":"connected","redis":"connected",...}}`
- API base reachable: `GET /api/v1` → 404 (route not defined, but server responding)
- PostgreSQL: `pg_isready` → accepting connections
- Redis: `redis-cli ping` → PONG
- Recent logs: No 401/Invalid credentials/login-failure lines in last 4h; MediaMTX path 404 cleanup warnings; MessagingGateway JWT access secret not configured errors

#### Auth/JWT Configuration
- Container env: `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` **not present** in `printenv`
- `backend/src/config/index.ts`: defaults to `'change-in-production'` when unset
- `backend/src/auth/services/auth.service.ts`: falls back to `'fallback-secret'` / `'fallback-refresh-secret'` for signing/verification
- `backend/src/auth/auth.module.ts`: throws in production/staging if secret missing/default; development allowed
- **Implication:** Missing JWT env vars in dev degrade security and may cause inconsistent token behavior, but do **not** explain HTTP 401 "Invalid credentials" from `POST /auth/login` (that path throws before JWT signing).

#### Test Accounts (Verified)
```sql
SELECT id, public_id, username, email, account_status, deleted_at IS NOT NULL AS deleted,
       email_verified_at IS NOT NULL AS email_verified, created_at
FROM users WHERE username IN ('stage22creator1','stage22viewer1') ORDER BY id;
```

| id | public_id | username | email | account_status | deleted | email_verified | created_at |
|----|-----------|----------|-------|----------------|---------|----------------|------------|
| 258 | 29dc0739... | stage22viewer1 | stage22viewer1@test.local | active | f | f | 2026-11-19 15:04:47 |
| 259 | dc9e428d... | stage22creator1 | stage22creator1@test.local | active | f | f | 2026-11-19 15:09:00 |

Both accounts active, not deleted, not email-verified.

### 401 "Invalid Credentials" Assessment

**Verified possible causes (code):**
1. User not found by username/email/phone, or `deleted_at` set → `UnauthorizedException('Invalid credentials')`
2. `bcrypt.compare(password, user.password)` false → `UnauthorizedException('Invalid credentials')`

**Not caused by:**
- Missing JWT env in dev alone (token generation has dev fallbacks; login 401 thrown before/independent of missing-JWT-env failure mode)
- Lockout (throws `BadRequestException`, not 401)
- Account status field not checked in login path; both accounts are `active`

**Most likely (assumption, not proven):** Account/password mismatch for supplied credentials, or wrong identifier format. **No credentialed login attempt was made.**

### Unresolved Issues (2026-11-27)

1. **MinIO container absent** — service defined, no container. Object storage unavailable until started.
2. **JWT secrets missing in backend container env** — dev fallback/default behavior applies; security/config hygiene issue; can affect token consistency across restarts/components.
3. **MessagingGateway log errors** — "JWT access secret not configured" appears in backend logs; separate from HTTP auth login.
4. **Stage 3 credentials not available in agent session** — cannot run browser harness; requires human/operator in local PowerShell.
5. **HTTP 401 cause not runtime-confirmed** — no credentialed login attempt made.

### Recommended Startup Command (Verified)

```powershell
# From repo root
cd C:\Users\Bishal\OneDrive\Desktop\Projects\TikNP

# Start missing MinIO only (core services already healthy)
docker compose -f docker-compose.yml up -d minio

# Verify
docker compose -f docker-compose.yml ps --all
```

---

## Current Status vs Planned

| Area | Current Status | Planned / Gap |
|------|----------------|---------------|
| Docker Compose health checks | Configured for all services | Verify MinIO health check |
| MinIO container | Defined but not starting automatically | Fix compose dependencies/health |
| JWT secrets in dev | Missing, using fallbacks | Document required dev secrets; consider `.env.local` pattern |
| LIVE chat 500 | **FIXED AND RUNTIME VERIFIED** (2026-11-16) | Regression test in CI |
| LIVE join/connection-status 401 | **FIXED AND RUNTIME VERIFIED** as correctly protected | Authenticated browser flow verification |
| Socket.IO connection | **IMPLEMENTED BUT NOT RUNTIME VERIFIED** | Stage 3 E2E execution |
| Schema drift (`live_chat_messages`) | Additive table created manually | Reconcile migration state across environments |
| Stage 3 E2E | **NOT VERIFIED** | Execute with valid credentials per guide |

---

## Cross-References

- [Development Setup](../development/DEVELOPMENT_SETUP.md) — Prerequisites, startup commands
- [Environment Configuration](../development/ENVIRONMENT_CONFIGURATION.md) — JWT secrets, CORS, Redis config
- [Testing Guide](../development/TESTING_GUIDE.md) — Test commands, verify scripts, Stage 2.2/3 harness
- [Live Runtime Errors Diagnosis](../live-mediamtx/LIVE_RUNTIME_ERRORS_DIAGNOSIS_2026-11-16.md) — Original diagnosis
- [Live Runtime Errors Repair](../live-mediamtx/LIVE_RUNTIME_ERRORS_REPAIR_REPORT_2026-11-16.md) — Fixes and verification
- [Stage 3 Local Diagnosis](../live-mediamtx/STAGE_3_LOCAL_ENVIRONMENT_DIAGNOSIS.md) — 2026-11-27 audit
- [Stage 3 E2E Execution Guide](../live-mediamtx/STAGE_3_LOCAL_E2E_EXECUTION_GUIDE.md) — Credential setup and harness run
- [Docker and Local Infrastructure](../infrastructure/DOCKER_AND_LOCAL_INFRASTRUCTURE.md) — Compose details