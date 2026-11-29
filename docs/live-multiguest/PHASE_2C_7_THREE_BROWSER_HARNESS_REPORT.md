# TIKNP LIVE Phase 2C.7 — Three-Browser Harness Report

**Date:** 2026-11-27  
**Phase:** 2C.7 — Real Browser Verification and Regression  
**Stage:** Three-Browser Harness Preparation (harness ready, scenarios NOT yet executed)  
**Verdict:** HARNESS READY — three-browser harness prepared and syntax-verified; full browser verification NOT yet executed

---

## 1. Preflight Findings

### Environment Status

| Prerequisite | Status | Detail |
|--------------|--------|--------|
| Docker daemon | ✅ RUNNING | WSL2-based, `docker version` 29.9.2, server accessible |
| Docker image architecture | ✅ linux/aarch64 | Confirmed via `docker info` (OS/Arch: linux/aarch64) |
| Docker Compose services | ✅ RUNNING | postgres, redis, backend, mediamtx all healthy |
| Backend health | ✅ 200 | `GET /api/v1/health` → `{"status":"ok","database":"connected","redis":"connected"}` |
| MediaMTX API | ✅ 200 | `GET /v3/config/global/get` → webrtc=true, hls=true |
| MediaMTX WHIP port | ✅ REACHABLE | `http://localhost:8889` (404 on root, expected) |
| MediaMTX HLS port | ✅ REACHABLE | `http://localhost:8888` (404 on root, expected) |
| PostgreSQL | ✅ ACCEPTING | `pg_isready -U tiknp -d tiknp` |
| Redis | ✅ PONG | `redis-cli ping` |
| Edge browser | ✅ AVAILABLE | `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe` |
| Playwright | ❌ NOT INSTALLED | Not required — existing Edge harness is used |

### Environment Variable Presence Report

Variable names only — no values exposed. "Placeholder" indicates the value matches common placeholder patterns.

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

**Correction:** The environment audit previously stated 19 variables. The actual count is **18**. This has been corrected in `PHASE_2C_7_BROWSER_ENVIRONMENT_AUDIT.md`.

**Correction:** Docker architecture is `linux/aarch64` (confirmed by `docker info`). No image rebuild or architecture change was performed.

---

## 2. Existing Harness Architecture

### Files in `tools/stage2-2-harness/`

| File | Purpose |
|------|---------|
| `run.mjs` | Main harness: login, create session, launch 2 browsers (publisher + viewer), WHIP/WHEP verification, DB/Redis/MediaMTX checks, evidence output |
| `run-3-browser.mjs` | **New**: Three-browser harness: login 3 users, host creates session, 2 guests join, launch 3 Edge browsers (host=WHIP, guests=WHEP), verification, cleanup |
| `harness-server.mjs` | Local HTTP server: serves `/publisher`, `/host` (publisher.html), `/viewer`, `/guest1`, `/guest2` (viewer.html); `/config?role=X` endpoint (publisher/viewer/host/guest1/guest2); `/result` POST collector; `/health` |
| `lib/browser-manager.mjs` | `launchBrowser(url, userDataDir, edgePath)` — spawns Edge `--headless=new` with fake media devices; `killBrowser(proc)` |
| `publisher.html` | Browser page: WHIP publish with fake WebRTC media tracks, stats collection. Role read from `?role=` URL param (default `publisher`) |
| `viewer.html` | Browser page: WHEP playback with fake WebRTC media tracks, stats collection. Role read from `?role=` URL param (default `viewer`) |

### Original Harness Limitations (before this stage)

1. **Hardcoded credentials** in `run.mjs` lines 137-138: `stage22creator1` / `TestPass123!` and `stage22viewer1` / `TestPass123!` — **fixed**: replaced with environment variable reads
2. **Only 2 browser contexts** (publisher + viewer) — **extended**: `run-3-browser.mjs` supports 3 browser contexts (host + 2 guests)
3. **No guest routes** in harness server (only `/publisher` and `/viewer`) — **fixed**: added `/host`, `/guest1`, `/guest2` routes plus `config.host` to `/config`
4. **HTML pages hardcoded role** (`role:'publisher'`, `role:'viewer'`) — **fixed**: role now read from `?role=` URL param with sensible defaults
5. **run-3-browser.mjs used `sessionPublicId` in URL paths** where backend expects UUID v4 (`ParseUUIDPipe`) — **fixed**: all 7 session mutation URLs now use `sessionId` (UUID)

---

## 3. Files Changed

| File | Change | Additive? |
|------|--------|-----------|
| `tools/stage2-2-harness/run.mjs` | Replaced hardcoded credentials with environment variable reads (`CREATOR_USERNAME`, `CREATOR_PASSWORD`, `VIEWER_USERNAME`, `VIEWER_PASSWORD`). Fails with clear error if env vars missing. | No (modifies existing) |
| `tools/stage2-2-harness/harness-server.mjs` | Added `/host` route serving `publisher.html`. Added `/guest1` and `/guest2` HTML routes serving `viewer.html`. Added `config.host` to `/config` endpoint (`?role=host`). | Yes |
| `tools/stage2-2-harness/run-3-browser.mjs` | **New**: Three-browser harness with host + 2 guest Edge sessions, env-var credentials, identity verification, session join verification, MediaMTX/DB/Redis checks, sanitized evidence output, full cleanup on success and error. Fixed `sessionPublicId`→`sessionId` (UUID) in all 7 session mutation URLs. URLs now pass `?role=host/guest1/guest2`. | Yes |
| `tools/stage2-2-harness/publisher.html` | Role now read from `?role=` URL param (default `publisher`) instead of hardcoded `role:'publisher'`. Config fetch uses dynamic role. | No (modifies existing) |
| `tools/stage2-2-harness/viewer.html` | Role now read from `?role=` URL param (default `viewer`) instead of hardcoded `role:'viewer'`. Config fetch uses dynamic role. | No (modifies existing) |

### Files NOT changed (scope compliance)
- `tools/stage2-2-harness/lib/browser-manager.mjs` — not modified
- No backend files modified
- No Socket.IO protocol changes
- No database migrations
- No MediaMTX architecture changes

---

## 4. Three-Browser Architecture

### Browser Identities

| Role | Page | Media | User-Data Dir | Auth Token |
|------|------|-------|---------------|------------|
| host | `/host` (publisher.html) | WHIP publish | `_edge_host_<TS>` | HOST_TOKEN |
| guest1 | `/guest1` (viewer.html) | WHEP playback | `_edge_guest1_<TS>` | GUEST1_TOKEN |
| guest2 | `/guest2` (viewer.html) | WHEP playback | `_edge_guest2_<TS>` | GUEST2_TOKEN |

### Orchestration Flow

1. **Authenticate host** via `POST /auth/login` (credentials from `HOST_USERNAME`/`HOST_PASSWORD` env vars)
2. **Authenticate guest1** via `POST /auth/login` (credentials from `GUEST1_USERNAME`/`GUEST1_PASSWORD` env vars)
3. **Authenticate guest2** via `POST /auth/login` (credentials from `GUEST2_USERNAME`/`GUEST2_PASSWORD` env vars)
4. **Verify distinct identities** — all 3 `publicId` values must be unique
5. **Host creates LIVE session** via `POST /live/sessions`
6. **Guest1 joins** via `POST /live/sessions/:id/join`
7. **Guest2 joins** via `POST /live/sessions/:id/join`
8. **Host prepares session** via `POST /live/sessions/:id/prepare` (gets WHIP/WHEP descriptors)
9. **Build per-browser configs** and start harness server
10. **Launch 3 Edge browsers** simultaneously with separate user-data directories
11. **Verify host WHIP publish** (wait for `whip_ok` event)
12. **Verify guest1 WHEP playback** (wait for `whep_ok` event)
13. **Verify guest2 WHEP playback** (wait for `whep_ok` event)
14. **Verify MediaMTX active publisher and readers** via Control API
15. **DB state check** after join
16. **Guest1 leaves** via `POST /live/sessions/:id/leave`
17. **Guest2 leaves** via `POST /live/sessions/:id/leave`
18. **Host ends session** via `POST /live/sessions/:id/end`
19. **Idempotent end check** (repeat end call)
20. **Final DB and Redis state** check
21. **Write sanitized evidence** JSON
22. **Close all browsers** in `finally` block

### Browser Isolation

- Three distinct Edge processes (separate PIDs)
- Three distinct user-data directories (`_edge_host_<TS>`, `_edge_guest1_<TS>`, `_edge_guest2_<TS>`)
- No shared authentication cookies or localStorage (separate profiles)
- Independent browser logs (collected via `/result` POST to harness server, tagged by role)
- Independent page-error collection
- Explicit browser-to-user identity mapping in `evidence.browserIdentities`
- Deterministic startup (sequential launch) and shutdown (finally block)

---

## 5. Authentication and Test-Account Setup

### Credential Handling

**No hardcoded credentials.** All credentials must be provided via environment variables:

| Env Var | Purpose |
|---------|---------|
| `HOST_USERNAME` | Host account username |
| `HOST_PASSWORD` | Host account password |
| `GUEST1_USERNAME` | Guest 1 account username |
| `GUEST1_PASSWORD` | Guest 1 account password |
| `GUEST2_USERNAME` | Guest 2 account username |
| `GUEST2_PASSWORD` | Guest 2 account password |

If any env var is missing, the harness fails with a clear error message before launching any browsers.

### Test-Account Status

**No dedicated test accounts exist in the codebase.** The following was verified:
- No `*setup*account*` scripts found
- No `*register*` scripts found
- Auth register endpoint: `POST /auth/register` with body `{ fullName, username, email?, phoneNumber?, password, dateOfBirth? }`
- Username validation: 3-30 lowercase letters, numbers, underscores
- The original `run.mjs` referenced `stage22creator1` and `stage22viewer1` but these accounts were never created in any setup script

### Account Setup Requirement

Before running the three-browser harness, three dedicated test accounts must exist in the backend. They must be created via the existing `POST /auth/register` API (not via direct SQL, not by resetting passwords). Credentials must be provided via environment variables at execution time, never persisted to files.

**Stop condition:** If safe account setup cannot be established (e.g., no way to create test accounts without hardcoding credentials), report as blocker.

---

## 6. Browser Isolation Verification

| Isolation Property | Implementation | Verified |
|-------------------|----------------|----------|
| Distinct processes | 3 separate `spawn()` calls | Syntax-verified |
| Distinct user-data dirs | 3 separate `--user-data-dir` paths with timestamp | Syntax-verified |
| Independent auth | Separate login calls with separate credentials | Syntax-verified |
| Independent logs | `/result` POST tagged by `role` field | Syntax-verified |
| No shared cookies/localStorage | Separate Edge profiles per browser | Syntax-verified |
| Identity distinctness check | `Set` of 3 `publicId` values must have size 3 | Syntax-verified |

**Note:** Actual browser launch and isolation has NOT been executed yet (no test accounts available). Syntax validity confirmed via `node --check` on all files.

---

## 7. Media Responsibilities

| Role | Media Direction | Protocol | Media Source | Label |
|------|----------------|----------|--------------|-------|
| host | Publish (send only) | WHIP | Fake WebRTC tracks (fake-device) | Synthetic media |
| guest1 | Playback (receive only) | WHEP | Incoming RTP from host | Synthetic media |
| guest2 | Playback (receive only) | WHEP | Incoming RTP from host | Synthetic media |

### Media Constraints

- **Fake media devices only** (`--use-fake-device-for-media-stream`) — no physical camera/microphone testing
- **Synthetic media** — evidence labeled as synthetic, not real camera validation
- **No claim of 3 simultaneous publishers** — only 1 host publishes; guests are viewers
- **No claim of 16-person capacity** — 3-browser test cannot verify 16 concurrent streams
- **MediaMTX remains the media server** — no LiveKit, no architecture changes

---

## 8. Cleanup Behavior

| Scenario | Cleanup Action |
|----------|---------------|
| Normal completion | All 3 browsers killed in `finally` block; harness server closed |
| Error during execution | All 3 browsers killed in `finally` block; error written to evidence JSON; exit code 1 |
| Guest leave | `POST /live/sessions/:id/leave` for each guest before session end |
| Session end | `POST /live/sessions/:id/end` by host; repeat end call for idempotency check |
| Browser process close | `proc.kill()` with null/killed checks |
| Evidence | Written even on failure (suffix `-failed.json`) |
| Existing evidence | **Never deleted** — Stage 2, 3, 4 evidence preserved |
| Credentials in evidence | **Never logged** — all tokens sanitized via `sanitizeEvent()` |
| Session tokens | **Never written to disk** — held in memory only |

---

## 9. Tests Actually Executed

| Test | Command | Result |
|------|---------|--------|
| Syntax check — run.mjs | `node --check tools/stage2-2-harness/run.mjs` | PASS |
| Syntax check — harness-server.mjs | `node --check tools/stage2-2-harness/harness-server.mjs` | PASS |
| Syntax check — run-3-browser.mjs | `node --check tools/stage2-2-harness/run-3-browser.mjs` | PASS |
| Syntax check — browser-manager.mjs | `node --check tools/stage2-2-harness/lib/browser-manager.mjs` | PASS |
| Service health — backend | `curl.exe http://localhost:3001/api/v1/health` | PASS (200) |
| Service health — MediaMTX API | `curl.exe http://localhost:9997/v3/config/global/get` | PASS (200) |
| Service health — PostgreSQL | `docker exec tiknp-postgres pg_isready` | PASS |
| Service health — Redis | `docker exec tiknp-redis redis-cli ping` | PASS |

**Browser launch test:** NOT EXECUTED — requires test accounts (credentials via env vars). No browser processes were started.

**Full Phase 2C.7 scenarios (A–F):** NOT EXECUTED — per stop condition, this preparation stage does not run the full scenarios.

---

## 10. Remaining Blockers

| Blocker | Detail |
|---------|--------|
| Test accounts not created | Three dedicated test accounts must exist in backend before harness can authenticate. Must be created via `POST /auth/register` API, not hardcoded. |
| Credentials not configured | `HOST_USERNAME`, `HOST_PASSWORD`, `GUEST1_USERNAME`, `GUEST1_PASSWORD`, `GUEST2_USERNAME`, `GUEST2_PASSWORD` env vars not set. |
| 3-browser execution not run | `run-3-browser.mjs` is syntax-verified but not executed. No browser processes launched. |
| Full scenarios A–F not run | Per stop condition, full Phase 2C.7 verification is deferred to a separate stage. |

---

## 11. Exact Commands for Full Phase 2C.7 Verification Run

All commands from repo root (`C:\Users\Bishal\OneDrive\Desktop\Projects\TikNP`):

```powershell
# 1. Verify all services are running
docker ps --format "table {{.Names}}\t{{.Status}}"

# 2. Verify backend health
curl.exe -s -o $null -w "BACKEND: %{http_code}\n" http://localhost:3001/api/v1/health

# 3. Create test accounts (via existing auth/register API — example, credentials not shown)
#    POST http://localhost:3001/api/v1/auth/register with {fullName, username, password}
#    Do this 3 times for host, guest1, guest2

# 4. Run the three-browser harness (credentials via environment variables)
$env:HOST_USERNAME="<host-username>"
$env:HOST_PASSWORD="<host-password>"
$env:GUEST1_USERNAME="<guest1-username>"
$env:GUEST1_PASSWORD="<guest1-password>"
$env:GUEST2_USERNAME="<guest2-username>"
$env:GUEST2_PASSWORD="<guest2-password>"
node tools/stage2-2-harness/run-3-browser.mjs

# 5. Evidence output location
#    tools/stage2-2-harness/evidence/three-browser-evidence-<TS>.json

# 6. Run frontend regression tests
cd apps/user && node --test test/*.test.ts

# 7. Run TypeScript check
cd apps/user && npx tsc -b
```

---

## 12. Summary

**Three-browser harness: PREPARED and SYNTAX-VERIFIED.**

- `run-3-browser.mjs` created — supports host + 2 guest Edge sessions with separate profiles, env-var credentials, identity verification, session management, MediaMTX/DB/Redis checks, sanitized evidence, full cleanup
- `run.mjs` fixed — hardcoded credentials replaced with environment variable reads
- `harness-server.mjs` extended — additive `/guest1` and `/guest2` routes, `?role=guest1`/`?role=guest2` config support
- All 4 harness files pass `node --check` syntax validation
- All 4 Docker services healthy and running

**Browser verification: NOT YET EXECUTED.** Requires:
1. Three dedicated test accounts created via `POST /auth/register`
2. Credentials provided via environment variables
3. Execution of `run-3-browser.mjs`
4. Evidence collection under `tools/stage2-2-harness/evidence/`

**Stop condition honored:** Full Phase 2C.7 scenarios (A–F) not executed. No new feature phase begun. No application functionality modified. Report submitted for independent review.
