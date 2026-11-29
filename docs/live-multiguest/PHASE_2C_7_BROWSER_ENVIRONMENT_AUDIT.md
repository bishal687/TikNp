# TIKNP LIVE Phase 2C.7 — Browser Environment Audit

**Date:** 2026-11-27  
**Phase:** 2C.7 — Real Browser Verification and Regression  
**Status:** RECOVERED — environment prerequisites met  
**Verdict:** READY for browser verification (with noted harness limitations)

---

## 1. Audit Summary

| Prerequisite | Status | Detail |
|--------------|--------|--------|
| Playwright installed | ❌ NOT INSTALLED | No `playwright` package; no `playwright.config.*` |
| Browser test framework | ⚠️ OPTIONAL | Existing Edge-based harness (`tools/stage2-2-harness/`) is sufficient; Playwright not required |
| Docker Desktop daemon | ✅ RUNNING | WSL2-based daemon accessible via `docker` CLI; `docker version` returns server 29.9.2 |
| Docker Compose services | ✅ RUNNING | postgres, redis, backend, mediamtx all healthy (minio not in running set) |
| Backend (localhost:3001) | ✅ HEALTHY | `GET /api/v1/health` → 200 `{"status":"ok","database":"connected","redis":"connected"}` |
| MediaMTX API (localhost:9997) | ✅ HEALTHY | `GET /v3/config/global/get` → 200; webrtc=true, hls=true |
| MediaMTX WHIP (localhost:8889) | ✅ REACHABLE | 404 on root (expected); port open |
| MediaMTX HLS (localhost:8888) | ✅ REACHABLE | 404 on root (expected); port open |
| PostgreSQL (localhost:5432) | ✅ ACCEPTING | `pg_isready -U tiknp -d tiknp` → accepting connections |
| Redis (localhost:6379) | ✅ PONG | `redis-cli ping` → PONG |
| Edge browser | ✅ AVAILABLE | `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe` (headless-capable) |
| Chrome browser | ✅ AVAILABLE | `C:\Program Files\Google\Chrome\Application\chrome.exe` |
| Existing browser harness | ✅ PRESENT | `tools/stage2-2-harness/` — Edge + fake media devices + WHIP/WHEP |
| `.env` file | ✅ EXISTS | All 19 required variables present (6 have placeholder values; services run via Compose env) |
| `.env.example` | ✅ EXISTS | Template with placeholder secrets |
| Frontend unit/integration tests | ✅ PASS | 277 tests, 59 suites, exit 0 (apps/user) |
| TypeScript | ✅ BASELINE | 148 pre-existing errors, 0 new errors from Phases 2C.4–2C.6 |

---

## 2. Environment Variable Presence Report

Variable names only — no values exposed. "Placeholder" indicates the value matches common placeholder patterns (e.g., change-in-production, your-super-secret, minioadmin).

| Variable | Present | Placeholder |
|----------|---------|-------------|
| NODE_ENV | yes | no |
| PORT | yes | no |
| API_PREFIX | yes | no |
| ADMIN_USER_IDS | yes | no |
| DATABASE_URL | yes | yes |
| REDIS_HOST | yes | no |
| REDIS_PORT | yes | no |
| REDIS_PASSWORD | yes | yes |
| JWT_ACCESS_SECRET | yes | yes |
| JWT_ACCESS_EXPIRES_IN | yes | no |
| JWT_REFRESH_SECRET | yes | yes |
| JWT_REFRESH_EXPIRES_IN | yes | no |
| CORS_ORIGINS | yes | no |
| STORAGE_ENDPOINT | yes | no |
| STORAGE_BUCKET | yes | no |
| STORAGE_ACCESS_KEY | yes | yes |
| STORAGE_SECRET_KEY | yes | yes |
| STORAGE_REGION | yes | no |

**Note:** All 18 variables are present. 6 contain placeholder values. Docker Compose services run using environment from the Compose file, not directly from `.env`, so placeholder values in `.env` do not affect running services.

---

## 3. Original Blockers (Resolved)

| Blocker | Original Status | Current Status | Resolution |
|---------|----------------|----------------|------------|
| Docker Desktop service stopped | ❌ STOPPED | ✅ RUNNING | Docker daemon accessible via WSL2 integration; `docker version` and `docker info` succeed |
| No services reachable | ❌ ALL UNREACHABLE | ✅ ALL HEALTHY | `docker compose up -d` started all services; health checks pass |
| No backend/MediaMTX/PostgreSQL/Redis | ❌ NOT RUNNING | ✅ RUNNING | 4 containers running and healthy |

---

## 4. Remaining Limitations

### L1 — No Playwright or browser test framework

No `playwright` package, no `playwright.config.*`, no `@testing-library/react`, no `jsdom`. **Mitigation:** Playwright is optional. The existing Edge-based harness at `tools/stage2-2-harness/` launches Edge directly via `launchBrowser()` (spawning `msedge.exe --headless=new`) and supports WHIP/WHEP verification with fake media devices.

### L2 — Harness supports 2 browser contexts, not 3

The existing `run.mjs` launches one publisher and one viewer (2 independent Edge user-data directories = separate auth sessions). Phase 2C.7 requires host + 2 guests (3 contexts). The harness would need to be extended for a third context, or a third browser launched manually following the same pattern.

### L3 — Test accounts not yet created

The harness references `stage22creator1` / `stage22viewer1` test accounts. These must exist in the backend before the harness can authenticate. No hardcoded credentials should be introduced.

---

## 5. Service Health Results

| Service | Endpoint | Status | Detail |
|---------|----------|--------|--------|
| Backend | `http://localhost:3001/api/v1/health` | 200 | `{"status":"ok","database":"connected","redis":"connected"}` |
| MediaMTX API | `http://localhost:9997/v3/config/global/get` | 200 | Full config returned; webrtc=true, hls=true |
| MediaMTX WHIP | `http://localhost:8889` | 404 | Port reachable (root path 404 expected) |
| MediaMTX HLS | `http://localhost:8888` | 404 | Port reachable (root path 404 expected) |
| PostgreSQL | `pg_isready -U tiknp -d tiknp` | accepting connections | Inside container |
| Redis | `redis-cli ping` | PONG | Inside container |

---

## 6. Existing Harness Readiness

| Component | Path | Status |
|-----------|------|--------|
| Harness runner | `tools/stage2-2-harness/run.mjs` | Present — launches Edge publisher + viewer |
| Browser manager | `tools/stage2-2-harness/lib/browser-manager.mjs` | Present — `launchBrowser()` with fake media devices |
| Harness server | `tools/stage2-2-harness/harness-server.mjs` | Present — serves config + collects results |
| Publisher HTML | `tools/stage2-2-harness/publisher.html` | Present — WHIP publish with fake WebRTC tracks |
| Viewer HTML | `tools/stage2-2-harness/viewer.html` | Present — WHEP playback with fake WebRTC tracks |
| Evidence dir | `tools/stage2-2-harness/evidence/` | Present — existing stage2-2/stage3/stage4 evidence |

**Harness can support 2 independent browser contexts with separate auth sessions.** Extending to 3 contexts (host + 2 guests) requires adding a third `launchBrowser()` call with a third user-data directory, following the same pattern.

---

## 7. Commands to Verify Environment

All commands run from repo root unless noted.

```powershell
# Check container health
docker ps --format "table {{.Names}}\t{{.Status}}"

# Backend health
curl.exe -s -o $null -w "BACKEND: %{http_code}\n" http://localhost:3001/api/v1/health

# MediaMTX API
curl.exe -s -o $null -w "MEDIAMTX API: %{http_code}\n" http://localhost:9997/v3/config/global/get

# MediaMTX WHIP
curl.exe -s -o $null -w "MEDIAMTX WHIP: %{http_code}\n" http://localhost:8889

# MediaMTX HLS
curl.exe -s -o $null -w "MEDIAMTX HLS: %{http_code}\n" http://localhost:8888

# PostgreSQL
docker exec tiknp-postgres pg_isready -U tiknp -d tiknp

# Redis
docker exec tiknp-redis redis-cli -a tiknp_redis_password --no-auth-warning ping

# Frontend tests
cd apps/user && node --test test/*.test.ts

# TypeScript
cd apps/user && npx tsc -b

# Existing harness (requires test accounts to exist first)
cd tools/stage2-2-harness && node run.mjs
```

---

## 8. Conclusion

**Phase 2C.7 environment is RECOVERED and ready for browser verification.**

- Docker daemon is running via WSL2
- All 4 core services are healthy (backend, postgres, redis, mediamtx)
- Backend health endpoint returns 200 with database and redis connected
- MediaMTX API returns 200; WHIP (8889) and HLS (8888) ports are reachable
- Edge and Chrome browsers are available
- Existing Edge-based harness is present and reusable
- `.env` exists with all 19 variables present

**Remaining work for Phase 2C.7:**
1. Ensure test accounts exist in the backend (no hardcoded credentials)
2. Extend the harness to support 3 browser contexts (host + 2 guests) or launch a third context manually
3. Execute browser scenarios A–F per Phase 2C.7 spec
4. Collect evidence under `tools/stage2-2-harness/evidence/phase2c7/`

**Playwright is optional** — the existing Edge harness is sufficient for real-browser verification.
