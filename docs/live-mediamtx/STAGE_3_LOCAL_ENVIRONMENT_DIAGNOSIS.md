# Stage 3 Local Environment Diagnosis

**Date**: 2026-11-27  
**Scope**: Audit/diagnosis only. No browser harness run. No credentials invented/printed/exposed. No account creation/reset/modification. No LIVE/MediaMTX architecture changes. No Stage 3 verified. No Stage 4 started.

## Verified Facts

### 1) Docker Compose files present (workspace)

| File | Git status | Role |
|---|---|---|
| docker-compose.yml | untracked (??) | Root dev stack: postgres, redis, backend, minio, mediamtx, optional coturn profile |
| infrastructure/docker-compose.yml | untracked (??) | Additive LIVE infra foundation: backend, mediamtx only; expects external data services/network |
| infrastructure/docker-compose.monitoring.yml | tracked/unmodified in status check | Monitoring overlay (not audited for startup) |
| infrastructure/docker-compose.logging.yml | tracked/unmodified in status check | Logging overlay (not audited for startup) |
| infrastructure/docker-compose.live.yml | present | LIVE-specific compose (not audited for startup) |

### 2) Compose service names (verified)

Command: docker compose config --services (run from repo root, resolved root docker-compose.yml):

`
postgres
redis
backend
mediamtx
minio
`

Explicit checks:
- docker compose -f docker-compose.yml config --services → postgres, redis, backend, mediamtx, minio
- docker compose -f infrastructure/docker-compose.yml config --services → ackend, mediamtx

**Exact service names (root stack):** PostgreSQL=postgres, Redis=edis, Object storage/MinIO=minio, Backend=ackend, MediaMTX=mediamtx.

### 3) Why minio. was rejected

minio. (with trailing dot) is **not a Compose service name** in either compose file. Compose resolves service selectors by service key; valid key is minio (docker-compose.yml:107). A trailing dot makes the selector a different string and does not match minio. Additionally, Docker DNS/service naming does not use a trailing-dot service key in compose command targeting.

### 4) Container status / health (verified)

docker compose -f docker-compose.yml ps --all --format json / docker ps:

| Container | Service | State | Health | Ports (observed) |
|---|---:|---|---|---|
| 	iknp-backend | backend | running | healthy | 3001->3001 |
| 	iknp-postgres | postgres | running | healthy | 5432->5432 |
| 	iknp-redis | redis | running | healthy | 6379->6379 |
| 	iknp-mediamtx | mediamtx | running | healthy | 8554/8888-8889/8189udp/9997-9998 |
| 	iknp-minio | minio | **not found** | **absent** | none |

docker inspect tiknp-minio returned: 
o such object: tiknp-minio. The minio service is defined in root compose but no container exists.

### 5) Backend readiness (verified, read-only)

- **Health endpoint**: docker exec tiknp-backend wget -qO- http://localhost:3001/api/v1/health returned {"success":true,"message":"Health check completed","data":{"status":"ok","database":"connected","redis":"connected",...}}.
- **API base reachability**: GET http://localhost:3001/api/v1 returns HTTP 404 with JSON error Cannot GET /api/v1 (reachable; route not defined). Inside container also 404.
- **Postgres connectivity**: docker exec tiknp-postgres pg_isready -U tiknp -d tiknp → ccepting connections.
- **Redis connectivity**: docker exec tiknp-redis redis-cli -a <redacted> ping → PONG.
- **Recent backend logs**: no 401/Invalid credentials/login-failure lines found in last 4h filtered search; logs show MediaMTX path 404 cleanup warnings and MessagingGateway JWT access secret not configured errors (separate from HTTP login route). No password/token/hash values exposed.

### 6) Auth/JWT configuration observation (verified, redacted)

- Container env has NODE_ENV=***REDACTED***, API_PREFIX=***REDACTED***; no JWT_ACCESS_SECRET / JWT_REFRESH_SECRET env vars present in container printenv (redacted presence check).
- ackend/src/config/index.ts:21-24 defaults JWT secrets to 'change-in-production' when env unset.
- ackend/src/auth/services/auth.service.ts:141,146,171 falls back to 'fallback-secret' / 'fallback-refresh-secret' for token signing/verification when config value missing.
- ackend/src/auth/auth.module.ts:19-24 throws in production/staging if secret missing/default; development allowed.
- ackend/src/auth/strategies/jwt.strategy.ts uses uth.jwtAccessSecret.

**Implication**: Missing JWT env vars in dev can degrade security and may cause inconsistent token behavior across components, but they do **not** by themselves explain an HTTP 401 "Invalid credentials" from POST /api/v1/auth/login (that path is UnauthorizedException('Invalid credentials') on user-not-found/deleted or bcrypt mismatch; lockout is BadRequestException).

### 7) Test account existence (verified, redacted)

Safe DB query (no password/hash/token selected):

`sql
SELECT id, public_id, username, email, account_status, deleted_at IS NOT NULL AS deleted,
       email_verified_at IS NOT NULL AS email_verified, created_at
FROM users WHERE username IN ('stage22creator1','stage22viewer1') ORDER BY id;
`

Result:
| id | public_id | username | email | account_status | deleted | email_verified | created_at |
|---:|---|---|---|---|---:|---:|---|
| 258 | 29dc0739-4a02-49f2-b8d1-beaa75115578 | stage22viewer1 | stage22viewer1@test.local | active | f | f | 2026-11-19 15:04:47.858936+00 |
| 259 | dc9e428d-0e9c-492f-b68c-6ea3259359cb | stage22creator1 | stage22creator1@test.local | active | f | f | 2026-11-19 15:09:00.217885+00 |

No password values retrieved. Password hashes are not recoverable.

## 401 "Invalid credentials" Assessment

**Verified possible causes by code** (ackend/src/auth/services/auth.service.ts:100-132):
1. User not found by username/email/phone, or deleted_at set → UnauthorizedException('Invalid credentials').
2. crypt.compare(password, user.password) false → UnauthorizedException('Invalid credentials').

**Not caused by**:
- Missing JWT env in dev alone: token generation has dev fallbacks; login 401 is thrown before/independent of missing-JWT-env failure mode.
- Lockout: lockout throws BadRequestException('Too many failed login attempts...'), not 401.
- Account status field is not checked in login path; both test accounts are ctive, not deleted.

**Most likely classification (assumption, not proven without credential test)**: **account/password mismatch** for the supplied credentials against existing active accounts, or wrong identifier format. I did **not** make auth requests with supplied credentials.

## Recommended Startup Command (exact, verified service names)

The running root stack already has postgres/redis/backend/mediamtx healthy. MinIO is defined but missing. **Do not rename services or change infra config.** After approval, start only the missing object-storage service:

`powershell
docker compose -f docker-compose.yml up -d minio
`

If you need to ensure the core dependencies are up (no-op for already-running healthy services):

`powershell
docker compose -f docker-compose.yml up -d postgres redis minio
`

Avoid minio. (invalid selector; correct service name is minio). Avoid docker compose up without reviewing which compose file resolves in CWD; use -f docker-compose.yml explicitly from repo root.

## Unresolved Issues

1. **MinIO container absent** — minio service defined, no 	iknp-minio container. Object storage unavailable until started/created.
2. **JWT secrets missing in backend container env** — JWT_ACCESS_SECRET/JWT_REFRESH_SECRET not present; dev fallback/default behavior applies. Security/config hygiene issue; can affect token consistency across restarts/components. Not diagnosed as cause of 401 login.
3. **MessagingGateway log errors** — JWT access secret not configured appears in backend logs; separate from HTTP auth login.
4. **Stage 3 credentials not available in agent session** — cannot run browser harness; setup requires human/operator in local PowerShell.
5. **HTTP 401 cause not runtime-confirmed** — no credentialed login attempt made. Code path indicates invalid credentials/user lookup mismatch/lockout-different-exception; DB shows target accounts active/not deleted.

## Assumptions

- The operator reporting HTTP 401 was attempting login against http://localhost:3001/api/v1/auth/login with existing test usernames.
- Root docker-compose.yml is the intended local dev stack for Stage 3 (it contains backend+postgres+redis+minio+mediamtx with matching ports).
- No hidden override file (e.g. docker-compose.override.yml) was present; none found by glob.

## Safe Exact PowerShell Commands (user-run)

`powershell
# From repo root
cd C:\Users\Bishal\OneDrive\Desktop\Projects\TikNP

# Inspect compose resolution and services
docker compose -f docker-compose.yml config --services
docker compose -f docker-compose.yml ps --all

# Start missing MinIO only (after approval)
docker compose -f docker-compose.yml up -d minio
docker compose -f docker-compose.yml ps --all

# Read-only readiness checks
docker exec tiknp-backend wget -qO- http://localhost:3001/api/v1/health
docker exec tiknp-postgres pg_isready -U tiknp -d tiknp
docker exec tiknp-redis redis-cli -a <redacted> ping

# Safe redacted account existence check (no password/hash/token columns)
docker exec tiknp-postgres psql -U tiknp -d tiknp -c "SELECT id, public_id, username, email, account_status, deleted_at IS NOT NULL AS deleted, email_verified_at IS NOT NULL AS email_verified, created_at FROM users WHERE username IN ('stage22creator1','stage22viewer1') ORDER BY id;"
`

## Gate

Stage 3 remains **NOT VERIFIED**. No browser E2E executed. No Stage 4 work started.
