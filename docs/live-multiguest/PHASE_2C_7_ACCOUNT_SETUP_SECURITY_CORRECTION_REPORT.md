# TIKNP LIVE Phase 2C.7 — Account Setup Security Correction Report

**Date:** 2026-11-27  
**Phase:** 2C.7 — Real Browser Verification and Regression  
**Stage:** Account Setup Security Correction + Read-Only API Audit  
**Mode:** SECURITY CORRECTION + READ-ONLY API AUDIT  
**Stop conditions honored:** No accounts registered, no browsers launched, no harness executed, no backend/API/migration/MediaMTX changes, no Phase 2D work.

---

## 1. Security Defects Found (in original `setup-test-accounts.ps1`)

| # | Defect | Severity | Evidence Label |
|---|--------|----------|----------------|
| 1 | Passwords printed to stdout via `GENERATED_PASSWORD::VARNAME=value` | Critical | VERIFIED BY SOURCE (original script lines) |
| 2 | Shell-compatible `KEY=VALUE` credential assignments printed for sourcing | Critical | VERIFIED BY SOURCE (original script) |
| 3 | Access tokens and refresh tokens printed via `LOGIN_OK::username::publicId::token` | Critical | VERIFIED BY SOURCE (original script) |
| 4 | Hardcoded default usernames (`stage22host1`, `stage22guest1`, `stage22guest2`) | High | VERIFIED BY SOURCE (original script `Get-CredentialPair` default param) |
| 5 | Duplicate registration treated as idempotent success — falls through to login existing account | High | VERIFIED BY SOURCE (original script: `Try-Register` returns false → `Try-Login` called) |
| 6 | Passwords held as plaintext strings for entire script lifetime | Medium | VERIFIED BY SOURCE (original script stores `$password` as plaintext in hashtable) |
| 7 | No backend health check before registration | Medium | VERIFIED BY SOURCE (original script has no health check) |
| 8 | Arbitrary external API URL accepted via `$env:API_BASE` | Medium | VERIFIED BY SOURCE (original script reads `API_BASE` env var with no restriction) |

---

## 2. Corrections Made

### New file created: `tools/stage2-2-harness/setup-test-accounts-secure.ps1`

The original `setup-test-accounts.ps1` was **not modified** (preserved for audit). A new secure script was created with the following corrections:

| Correction | Implementation |
|------------|---------------|
| Passwords never printed | `Read-Host -AsSecureString` used; no password output anywhere |
| Tokens never printed | Registration success verified by checking `public_id` field only; `access_token`/`refresh_token` never referenced |
| No shell credential assignments | No `KEY=VALUE` output emitted |
| Interactive password prompts | `Read-Host -AsSecureString -Prompt` for each of 3 accounts |
| SecureString → plaintext conversion | `[Runtime.InteropServices.Marshal]::SecureStringToBSTR` + `PtrToStringAuto`, called only immediately before constructing the API request body; plaintext variable set to `$null` in `finally` block |
| No hardcoded defaults | No default usernames or passwords; user must enter all three usernames explicitly |
| Username validation | `^[a-z0-9_]{3,30}$` enforced per auth service contract |
| Distinct username enforcement | Script aborts if same username entered for two roles |
| Duplicate registration = abort | Returns `"DUPLICATE"` → script exits with message "No login fallback performed. No existing accounts modified." |
| No existing account reuse | On duplicate, script stops; does not log in to existing account |
| Distinct public ID verification | After registration, all three `public_id` values compared via `Select-Object -Unique`; count must equal 3 |
| No token persistence | Tokens are never stored in variables beyond the registration response scope |
| Backend health check | `GET /api/v1/health` called first; script aborts if status is not `ok` |
| Local backend restriction | `$API_BASE` hardcoded to `http://localhost:3001/api/v1`; no env var override accepted |
| No SQL/password-hash manipulation | Uses only `POST /auth/register` REST endpoint |

### PowerShell syntax validation
- Script parsed successfully via `[System.Management.Automation.Language.Parser]::ParseFile` — **VERIFIED BY TEST**

---

## 3. Password Exposure Review

### Original script — exposures found:
1. `Write-Host "GENERATED_PASSWORD::$UsernameEnv=$password"` — generated password printed in plaintext
2. `Write-Host "$envVarUser=$($r.username)"` and `Write-Host "$envVarPass=$($r.password)"` — shell-compatible credential assignments printed
3. `Write-Host "LOGIN_OK::$($creds.username)::$publicId::$token"` — access token printed
4. Passwords stored as plaintext strings in `$accounts` array and `$results` array for script lifetime

### Secure script — exposure eliminated:
- Passwords exist only as `System.Security.SecureString` objects
- Plaintext conversion occurs only inside the `Register-Account` call, immediately before `Invoke-RestMethod`
- Plaintext variable is nulled in `finally` block after the call
- No password, token, or credential value is ever passed to `Write-Host`
- No output contains any secret material

---

## 4. Duplicate-Account Behavior

### Original (defective):
- `Try-Register` catches "already taken"/"already registered" errors and returns `$false`
- Script then calls `Try-Login` on the existing account
- Result: existing account is logged in, token returned, treated as successful setup
- Violates: "Do not reset, modify, delete, or reuse existing accounts" and "Do not treat duplicate registration as successful idempotency"

### Secure (corrected):
- `Register-Account` returns `"DUPLICATE"` string on duplicate username/email/phone
- Script immediately aborts with exit code 1
- Message: "No login fallback performed. No existing accounts modified."
- No accounts beyond the duplicate point are created
- No existing accounts are touched

---

## 5. Registration Contract (VERIFIED BY SOURCE)

**Endpoint:** `POST /auth/register`  
**Controller:** `AuthController.register` — `backend/src/auth/auth.controller.ts:27`  
**Service:** `AuthService.register` — `backend/src/auth/services/auth.service.ts:55`

**Request body:**
```json
{
  "fullName": "string",
  "username": "string (3-30 lowercase letters, numbers, underscores)",
  "email": "string?",
  "phoneNumber": "string?",
  "password": "string",
  "dateOfBirth": "YYYY-MM-DD (must be 13+ years old)"
}
```

**Username validation:** `^[a-z0-9_]{3,30}$` (auth.service.ts:57)  
**Age validation:** Must be 13+ years old (auth.service.ts:77-78)

**Response (success):**
```json
{
  "success": true,
  "message": "Registered",
  "data": {
    "access_token": "string",
    "refresh_token": "string",
    "expires_in": "15m",
    "token_type": "Bearer",
    "user": {
      "public_id": "uuid",
      "username": "string",
      ...other safe user fields (password excluded via toSafeUser)
    }
  }
}
```

**Error cases (VERIFIED BY SOURCE):**
- Username already taken → `BadRequestException('Username already taken')`
- Email already registered → `BadRequestException('Email already registered')`
- Phone already registered → `BadRequestException('Phone number already registered')`
- Invalid username format → `BadRequestException('Invalid username...')`
- Under 13 years old → `BadRequestException('You must be at least 13 years old')`

**Login contract** (for harness use, not setup): `POST /auth/login` with `{ identifier, password }` — returns same response shape.

---

## 6. LIVE Lifecycle API Contract (VERIFIED BY SOURCE)

All session endpoints use `ParseUUIDPipe({ version: '4' })` on `:id` — **must be UUID, not public_id**.

### 6.1 Session Creation
| Item | Value |
|------|-------|
| Endpoint | `POST /live/sessions` |
| Controller | `LiveController.create` — live.controller.ts:52 |
| Guard | `JwtAuthGuard` + `SimpleRateLimitGuard(6, 60_000, 'live-create')` |
| Service | `live.createSession(userId, dto)` |
| Request body | `CreateLiveSessionDto`: `{ title: string (max 120), description?: string (max 2000), visibility?: 'public'|'followers_only'|'private', category?: string (max 60) }` |
| Response | `{ success: true, message: 'Live session created', data: { id: UUID, public_id: string, status: string, streamPath: string, creatorId: ... } }` |
| Harness URL param | Uses `sessionId` (UUID) — **VERIFIED CORRECT in fixed run-3-browser.mjs** |

### 6.2 Guest Join
| Item | Value |
|------|-------|
| Endpoint | `POST /live/sessions/:id/join` |
| Controller | `LiveController.join` — live.controller.ts:160 |
| Guard | `JwtAuthGuard` + `SimpleRateLimitGuard(30, 60_000, 'live-join')` |
| Service | `live.join(id, userId, dto)` |
| Request body | `JoinLiveSessionDto`: `{ mode?: 'webrtc' | 'hls' }` |
| Response | `{ success: true, message: 'Joined live session', data: { viewerSessionId: string, viewerCount: number, playback?: ..., iceServers?: ... } }` |
| Side effect | `gateway.emitViewerCountUpdate(id)` |
| Harness URL param | Uses `sessionId` (UUID) — **VERIFIED CORRECT in fixed run-3-browser.mjs** |

### 6.3 Session Preparation
| Item | Value |
|------|-------|
| Endpoint | `POST /live/sessions/:id/prepare` |
| Controller | `LiveController.prepare` — live.controller.ts:66 |
| Guard | `JwtAuthGuard` + `SimpleRateLimitGuard(30, 60_000, 'live-mutate')` |
| Service | `live.prepareSession(id, userId, dto)` |
| Request body | `PrepareLiveSessionDto`: `{ idempotencyKey?: string (max 64) }` |
| Response | `{ success: true, message: 'Live session prepared', data: { session: { status: string }, publish: { token: string, whipUrl: string, whepUrl: string, streamPath: string, iceServers: [] }, tokenReturned?: boolean, expiresAt?: ... } }` |
| Side effect | `gateway.emitSessionState(id, data.session.status)` |
| Harness URL param | Uses `sessionId` (UUID) — **VERIFIED CORRECT in fixed run-3-browser.mjs** |

### 6.4 Guest Leave
| Item | Value |
|------|-------|
| Endpoint | `POST /live/sessions/:id/leave` |
| Controller | `LiveController.leave` — live.controller.ts:168 |
| Guard | `JwtAuthGuard` + `SimpleRateLimitGuard(60, 60_000, 'live-leave')` |
| Service | `live.leave(id, userId, viewerSessionId)` |
| Request body | `LeaveLiveSessionDto`: `{ viewerSessionId?: string }` |
| Response | `{ success: true, message: 'Left live session', data: { viewerCount: number } }` |
| Side effect | `gateway.emitViewerCountUpdate(id)` |
| Harness URL param | Uses `sessionId` (UUID) — **VERIFIED CORRECT in fixed run-3-browser.mjs** |

### 6.5 Session Termination (End)
| Item | Value |
|------|-------|
| Endpoint | `POST /live/sessions/:id/end` |
| Controller | `LiveController.end` — live.controller.ts:95 |
| Guard | `JwtAuthGuard` + `SimpleRateLimitGuard(20, 60_000, 'live-mutate')` |
| Service | `live.endSession(id, userId, dto)` |
| Request body | `EndLiveSessionDto`: `{ reason?: string (max 300) }` |
| Response | `{ success: true, message: 'Live session ended', data: { status: string, endedAt: ... } }` |
| Side effects | `gateway.emitSessionState(id, status)`, `gateway.emitViewerCountUpdate(id)`, `gateway.emitParticipantLeftV2(id, publicId, userId)` for each participant |
| Harness URL param | Uses `sessionId` (UUID) — **VERIFIED CORRECT in fixed run-3-browser.mjs** |

### 6.6 Lifecycle Order (harness orchestration)
1. Host authenticates via `POST /auth/login`
2. Guest1 authenticates via `POST /auth/login`
3. Guest2 authenticates via `POST /auth/login`
4. Host creates session via `POST /live/sessions` → gets `sessionId` (UUID) and `sessionPublicId`
5. Guest1 joins via `POST /live/sessions/{sessionId}/join`
6. Guest2 joins via `POST /live/sessions/{sessionId}/join`
7. Host prepares session via `POST /live/sessions/{sessionId}/prepare` → gets WHIP/WHEP descriptors
8. Host ends session via `POST /live/sessions/{sessionId}/end`
9. Idempotent end check via `POST /live/sessions/{sessionId}/end` (repeat)

---

## 7. Participant Presence: Socket.IO Room Joining Required (VERIFIED BY SOURCE)

**Finding:** REST API `POST /live/sessions/:id/join` does **NOT** automatically join the Socket.IO participant room. A separate WebSocket event is required.

**Evidence:** `LiveGateway.handleParticipantRoomJoin` — `live.gateway.ts:234`
- `@SubscribeMessage('participant:room.join')` 
- Client joins room `live:participants:${sessionId}` via `client.join()`
- Server emits `participant:snapshot` to the joining client with current participants
- The REST `/join` handler (`LiveController.join`) only calls `live.join()` and emits viewer count — it does not touch Socket.IO rooms

**Implication for three-browser harness:**
- After REST `POST /join`, each browser client must emit WebSocket `participant:room.join` with `{ sessionId }` to receive participant snapshots and join the participant room
- The harness HTML pages (publisher.html, viewer.html) do **not** currently implement `participant:room.join` — they only handle WHIP/WHEP media
- This is a pre-existing limitation, not introduced by this phase

---

## 8. Socket.IO Event Contract for Participant Actions (VERIFIED BY SOURCE)

| Event | Direction | Room | Payload |
|-------|-----------|------|---------|
| `participant:room.join` | Client → Server | N/A (join room) | `{ sessionId: string }` |
| `participant:snapshot` | Server → Client | Client socket | `{ sessionId, participants[], activeParticipantCount, maxVideoParticipants, serverTime }` |
| `participant:joined` (V2) | Server → Client | `live:participants:${sessionId}` | `{ sessionId, participantId, userId, role, isHost }` |
| `participant:left` (V2) | Server → Client | `live:participants:${sessionId}` | `{ sessionId, participantId, userId }` |
| `participant:updated` (V2) | Server → Client | `live:participants:${sessionId}` | `{ sessionId, participantId, role, mediaState }` |
| `participant:media-state` | Server → Client | `live:participants:${sessionId}` | `{ sessionId, participantId, userId, mediaState: { video?, audio? } }` |
| `participant:role-changed` | Server → Client | `live:participants:${sessionId}` | `{ sessionId, participantId, userId, previousRole, newRole }` |
| `participant:capacity-reached` | Server → Client | `live:participants:${sessionId}` | `{ sessionId, count, capacity }` |

**Participant ID format:** All `participantId` values in payloads are `publicId` (not internal DB id), consistent with the frontend `LiveParticipant` model — **VERIFIED BY SOURCE** (participant.dto.ts:31-43, live.controller.ts:230-232, 253-256, 272-273)

---

## 9. Harness Route and Role Audit (VERIFIED BY SOURCE)

### 9.1 Routes in `harness-server.mjs` (after fix)

| Route | Method | Serves | Role Config |
|-------|--------|--------|-------------|
| `/publisher` | GET | publisher.html | `config.publisher` |
| `/host` | GET | publisher.html | `config.host` |
| `/viewer` | GET | viewer.html | `config.viewer` |
| `/guest1` | GET | viewer.html | `config.guest1` |
| `/guest2` | GET | viewer.html | `config.guest2` |
| `/config?role=X` | GET | JSON config | publisher/viewer/host/guest1/guest2 |
| `/result` | POST | Event collector | N/A |
| `/health` | GET | Health check | N/A |

**Fix applied:** Added `/host` route (was missing — would return 404). Added `config.host` to `/config` endpoint (was missing).

### 9.2 HTML Page Role Handling (after fix)

| Page | Role Source | Default | Config Fetch |
|------|-------------|---------|--------------|
| publisher.html | `?role=` URL param | `publisher` | `/config?role=<harnessRole>` |
| viewer.html | `?role=` URL param | `viewer` | `/config?role=<harnessRole>` |

**Fix applied:** Both pages now read `role` from `URLSearchParams` instead of hardcoding `role:'publisher'`/`role:'viewer'`. The `log()` function tags events with the dynamic role. Config fetch uses the dynamic role.

### 9.3 Browser URLs in `run-3-browser.mjs` (after fix)

| Browser | URL | Role |
|---------|-----|------|
| host | `/host?role=host` | host |
| guest1 | `/guest1?role=guest1` | guest1 |
| guest2 | `/guest2?role=guest2` | guest2 |

**Fix applied:** URLs now include `?role=host/guest1/guest2` query params.

**Fix applied:** All 7 session mutation URLs changed from `sessionPublicId` to `sessionId` (UUID required by `ParseUUIDPipe`).

### 9.4 Media Direction (VERIFIED BY SOURCE)

| Role | Page | Protocol | Direction | Media Source |
|------|------|----------|-----------|--------------|
| host | publisher.html | WHIP | Publish (send only) | Fake WebRTC tracks (`--use-fake-device-for-media-stream`) |
| guest1 | viewer.html | WHEP | Playback (receive only) | Incoming RTP from host |
| guest2 | viewer.html | WHEP | Playback (receive only) | Incoming RTP from host |

**Constraint:** Only 1 host publishes; guests are viewers only. Not a 16-person capacity test.

---

## 10. Harness `sessionId` vs `sessionPublicId` Verification (VERIFIED BY SOURCE)

**Bug found and fixed:** Original `run-3-browser.mjs` used `sessionPublicId` in all 7 session mutation URL paths:
- `/live/sessions/${encodeURIComponent(sessionPublicId)}/join`
- `/live/sessions/${encodeURIComponent(sessionPublicId)}/prepare`
- `/live/sessions/${encodeURIComponent(sessionPublicId)}/leave`
- `/live/sessions/${encodeURIComponent(sessionPublicId)}/end`

All four endpoints use `ParseUUIDPipe({ version: '4' })` on `:id` — a public_id (which may not be a v4 UUID) would be rejected.

**Fix:** Changed all 7 occurrences to `sessionId` (the UUID from `session.id` in the create response). `sessionPublicId` is retained only for non-URL contexts: evidence logging, direct SQL `public_id=$1` queries, and Redis key patterns.

---

## 11. Checks Actually Executed

| Check | Method | Result | Evidence Label |
|-------|--------|--------|----------------|
| PowerShell script syntax | `[System.Management.Automation.Language.Parser]::ParseFile` | PASS | VERIFIED BY TEST |
| Harness JS syntax | `node --check` on all 4 mjs/html files | PASS (prior) | VERIFIED BY TEST (prior run) |
| Backend health endpoint | `GET /api/v1/health` | 200 OK (prior) | VERIFIED BY TEST (prior run) |
| MediaMTX API | `GET /v3/config/global/get` | 200 OK (prior) | VERIFIED BY TEST (prior run) |
| PostgreSQL readiness | `pg_isready` via docker exec | PASS (prior) | VERIFIED BY TEST (prior run) |
| Redis readiness | `redis-cli ping` | PONG (prior) | VERIFIED BY TEST (prior run) |
| Backend API contract audit | Source code read of all controllers, DTOs, guards, services | COMPLETE | VERIFIED BY SOURCE |
| Harness route/role audit | Source code read of run-3-browser.mjs, harness-server.mjs, publisher.html, viewer.html | COMPLETE | VERIFIED BY SOURCE |
| `sessionId` vs `sessionPublicId` URL check | Grep of all `live/sessions/${` patterns in run-3-browser.mjs | 7/7 use sessionId | VERIFIED BY SOURCE |

**Not executed (per stop conditions):**
- Account setup script execution — NOT TESTED (stop condition)
- Account registration — NOT TESTED (stop condition)
- Edge browser launch — NOT TESTED (stop condition)
- `run-3-browser.mjs` execution — NOT TESTED (stop condition)
- Scenarios A–F — NOT TESTED (stop condition)
- Socket.IO `participant:room.join` from browser — NOT TESTED (requires browser execution)

---

## 12. Remaining Blockers

| Blocker | Detail | Status |
|---------|--------|--------|
| Test accounts not registered | Three dedicated accounts must exist before harness can authenticate. Secure script created but not executed (stop condition). | BLOCKED |
| Credentials not configured | `HOST_*`, `GUEST1_*`, `GUEST2_*` env vars not set. | BLOCKED |
| `participant:room.join` not implemented in HTML pages | Publisher/viewer pages do not emit Socket.IO `participant:room.join` after REST join. Participant snapshots and room-scoped events will not be received. | NOT TESTED — pre-existing limitation |
| Full browser verification not run | `run-3-browser.mjs` syntax-verified but not executed. | BLOCKED (stop condition) |
| Staging DB migration not applied | Additive migration `20261127083000000-add-live-participants.ts` not applied against confirmed staging database. | BLOCKED |

---

## 13. Files Created/Modified

| File | Action |
|------|--------|
| `tools/stage2-2-harness/setup-test-accounts-secure.ps1` | **Created** — secure account setup with Read-Host -AsSecureString, no credential output, no idempotent login fallback |
| `docs/live-multiguest/PHASE_2C_7_ACCOUNT_SETUP_SECURITY_CORRECTION_REPORT.md` | **Created** — this report |
| `tools/stage2-2-harness/setup-test-accounts.ps1` | **Not modified** — preserved for audit comparison |
| `tools/stage2-2-harness/run-3-browser.mjs` | **Previously modified** — `sessionPublicId`→`sessionId` in URLs, `?role=` query params |
| `tools/stage2-2-harness/harness-server.mjs` | **Previously modified** — `/host` route, `config.host` |
| `tools/stage2-2-harness/publisher.html` | **Previously modified** — dynamic role from `?role=` param |
| `tools/stage2-2-harness/viewer.html` | **Previously modified** — dynamic role from `?role=` param |

No backend files, migrations, or MediaMTX configuration were modified.

---

## 14. Stop Condition Compliance

| Stop Condition | Status |
|---------------|--------|
| Do not execute the account setup script | ✅ NOT EXECUTED |
| Do not register accounts | ✅ NOT REGISTERED |
| Do not launch Edge | ✅ NOT LAUNCHED |
| Do not run `run-3-browser.mjs` | ✅ NOT RUN |
| Do not execute scenarios A–F | ✅ NOT EXECUTED |
| Do not change application features | ✅ NO CHANGES |
| Do not change backend APIs | ✅ NO CHANGES |
| Do not change migrations | ✅ NO CHANGES |
| Do not change MediaMTX | ✅ NO CHANGES |
| Do not start Phase 2D | ✅ NOT STARTED |

---

**Report submitted for independent review. Account registration and browser verification remain blocked by stop conditions.**
