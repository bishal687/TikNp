# STAGE 2.2 — CONTROLLED PUBLISHER & SESSION LIFECYCLE VERIFICATION REPORT

**Date:** 2026-11-19 (local Windows dev host, Asia/Kathmandu +05:45; controlled harness runs ~15:21Z–17:10Z, analysis to ~17:30Z)  
**Scope:** Controlled, temporary, test-only real WebRTC publisher/viewer verification of existing Stage 2 backend + MediaMTX behavior. **Not production Creator Studio and not Stage 3 implementation.**  
**Result:** **INCOMPLETE — exact technical blocker prevents successful real publish/auth through MediaMTX WHIP hook path in this runtime.** No fake publisher evidence. No session manually set LIVE. No Stage 3 started.

## 1. Verified MediaMTX version and protocol (pinned v1.21.3)

| Item | Verified value / evidence |
|---|---|
| MediaMTX version | **v1.21.3** (`docker exec tiknp-mediamtx /usr/local/bin/mediamtx --version` → `v1.21.3`; image `tiknp-mediamtx:1.21.3-foundation`, container healthy, FailingStreak 0) |
| Publish protocol | **WHIP (WebRTC-HTTP Ingestion Protocol)** — `POST http(s)://<webrtc-base>/<streamPath>/whip?token=<publishToken>` with `Content-Type: application/sdp`, SDP offer body → SDP answer; `Location` resource on success (verified against pinned v1.21.3 `internal/servers/webrtc/http_server.go`) |
| Read protocol | **WHEP** — `POST http(s)://<webrtc-base>/<streamPath>/whep?token=<publishToken>` (SDP offer/answer) |
| Publishing/read endpoint type (actual config) | WebRTC HTTP signaling on `:8889` (`http://localhost:8889/<path>/whip|whep` in local dev), HLS `:8888` |
| Session/path format | `live/<session-public-uuid>` (e.g. `live/c2c99f9b-09c1-4b95-a801-d7301657431f`) |
| Auth hook (actual) | `authMethod: http` → `POST http://host.docker.internal:3001/api/v1/internal/live/mediamtx/auth` JSON `{ip,user,password,token,action,path,protocol,id,query,userAgent}` (v1.21.3 `internal/auth/request.go`/`manager.go`). Publish/read actions authorized by backend; `api/metrics/pprof` excluded for internal control/health |
| Active publisher detection | Control API `GET /v3/paths/get/<urlEncodedPath>` (`ready, source, sourceType, sourceId, readers, bytesReceived`) and `GET /v3/paths/list` (reachable, 200) |
| Runtime services | PostgreSQL 16.15 healthy, Redis 7.4.12 healthy, backend NestJS healthy (`/api/v1/health` 200, db+redis connected), MediaMTX healthy; control `:9997`/metrics `:9998` reachable (localhost-bound) |

## 2. Test publisher/viewer implementation (isolated, test-only)

- **Location:** `tools/stage2-2-harness/` — `run.mjs` (orchestrator), `harness-server.mjs`, `publisher.html`, `viewer.html`, `README.md`, `evidence/`. Not part of production frontend/backend modules or Creator Studio.
- **Publisher:** headless Microsoft Edge (`--headless=new`, `--use-fake-ui-for-media-stream`, `--use-fake-device-for-media-stream`) acquiring **real synthetic WebRTC audio/video tracks** and performing **actual WHIP SDP negotiation** against real MediaMTX `:8889` with real backend-issued short-lived publish token (query transport) and correct session path. No DB/Redis state manipulation; no manual session status changes.
- **Viewer:** headless Edge WHEP `recvonly` client with RTP inbound stats (implemented in harness; could not complete LIVE playback because publish/LIVE was blocked).
- **Orchestration:** real authenticated API calls (login, create, prepare, start/verify, playback/join/heartbeat/leave/end), MediaMTX Control API inspection, PostgreSQL/Redis correlation, sanitized evidence JSON/log output. Tokens/secrets not logged.
- **Safety:** dedicated test accounts with no pre-existing active sessions used (`stage22creator1` public_id `dc9e428d-0e9c-492f-b68c-6ea3259359cb`, `stage22viewer1` public_id `29dc0739-4a02-49f2-b8d1-beaa75115578`). Existing user/session data not deleted. Harness-created test sessions that did not reach a valid LIVE lifecycle were safely ended/cancelled by authorized flows/cleanup (publish tokens revoked, ended timestamps/failure reasons recorded) to avoid leaving active publishing state.

## 3. Controlled runtime steps and results

| Step | Result | Evidence (sanitized) |
|---|---|---|
| Protocol/config verification | **PASS** | Pinned v1.21.3 WHIP/WHEP/auth-hook format and Control API paths verified (source/docs + live config/endpoints) |
| Authenticated login (creator/viewer) | **PASS** | Real `/api/v1/auth/login` succeeded for `stage22creator1`, `stage22viewer1` |
| Session create (authorized, fresh creator) | **PASS** | `POST /live/sessions` created sessions with correct `live/<uuid>` stream path (e.g. `c2c99f9b-09c1-4b95-a801-d7301657431f`, status CREATED) |
| Session prepare + publishing credential issuance | **PASS** | `POST /live/sessions/:id/prepare` → PREPARING with WHIP/WHEP/HLS descriptors, `tokenReturned:true`, expiry set, token not disclosed in logs |
| Negative: start without verified ingest | **PASS (rejected)** | `POST /start` → **409** “Publisher is not connected. Session cannot be marked LIVE until actual ingest is verified.” |
| Negative: unauthorized/wrong-creator start | **PASS (rejected)** | `POST /start` with viewer token → **403** “Not session owner” |
| Real browser WHIP publish to actual MediaMTX | **FAIL (blocked)** | Headless browser acquired fake-device media tracks and sent WHIP POST to `http://localhost:8889/live/c2c99f9b-09c1-4b95-a801-d7301657431f/whip?token=<issued>` (correct path). MediaMTX rejected publish with 401 auth error; log: `INF [WebRTC] [session 505d02ff] closed: failed to authenticate: HTTP request failed: Post "http://host.docker.internal:3001/api/v1/internal/live/mediamtx/auth": context deadline exceeded (Client.Timeout exceeded while awaiting headers)` |
| Actual publisher path / MediaMTX publisher evidence | **NOT OBSERVED** | `/v3/paths/list` remained empty for test path; no ready/source publisher confirmed |
| Positive backend LIVE transition (server-side verified) | **NOT COMPLETED (blocked)** | Backend correctly did not mark LIVE without verified ingest; no successful publish to verify |
| Viewer playback (actual WHEP read) | **NOT COMPLETED (blocked)** | Depends on LIVE session and authorized read path |
| Viewer join/heartbeat/leave/count (LIVE) | **NOT COMPLETED (blocked)** | LIVE-only lifecycle not reachable |
| Redis presence/TTL/count correlation | **NOT COMPLETED for LIVE flow** | No successful LIVE viewer presence flow; Redis healthy |
| PostgreSQL state correlation | **PASS (partial)** | Created/prepared/attempted sessions recorded with correct stream paths/status/timestamps/token metadata (hash redacted) and safe cancellation/cleanup after failed attempts |
| Creator end & cleanup | **PARTIAL (safe cleanup only)** | Test sessions from failed attempts safely cancelled/cleaned (tokens revoked, ended/cancelled timestamps and reasons recorded). Full end-of-verified-LIVE-broadcast cleanup not exercisable without successful publish→LIVE |
| Repeated end/idempotency (LIVE case) | **NOT VERIFIED** | Blocked by no verified LIVE session |

## 4. Exact technical blocker

**Blocker:** Real WHIP publish to pinned MediaMTX v1.21.3 cannot complete because **MediaMTX external HTTP auth callback to the backend times out during actual WHIP authentication**, causing MediaMTX to reject publish with 401.

- **Observed:** Browser WHIP POST reaches MediaMTX (`:8889`) and a WebRTC session is created, but MediaMTX fails auth with: `failed to authenticate: HTTP request failed: Post "http://host.docker.internal:3001/api/v1/internal/live/mediamtx/auth": context deadline exceeded (Client.Timeout exceeded while awaiting headers)`. Harness received `whip_failed` status 401 (`{"status":"error","error":"authentication error"}`).
- **Controls working:** Backend `/api/v1/health` 200 (DB/Redis connected). Auth hook endpoint responds quickly to direct host/container probes in isolation (e.g. 400/403 responses with expected payloads). MediaMTX control/metrics/path APIs healthy. Session create/prepare, token issuance, ownership, and start-without-ingest rejection work correctly.
- **Impact:** Without successful MediaMTX-side publish authorization, MediaMTX never confirms an active publisher on the correct session path; backend cannot verify/transition to LIVE; viewer playback and full LIVE viewer lifecycle/cleanup correlation cannot be evidenced.
- **Likely area (environment-specific, not conclusively isolated):** container-to-host auth callback path/timing (`host.docker.internal:3001`) under WHIP auth in this Windows Docker Desktop + host-backend runtime. Requires targeted investigation (e.g. backend in same compose network with service DNS for hook URL, capture backend access timing during WHIP, or MediaMTX auth timeout/config review if applicable). No unsafe production changes were made.

## 5. Minimal verification-enabling fixes applied (not Stage 3)

| File | Change | Purpose |
|---|---|---|
| `backend/src/live/dto/live-requests.dto.ts` | Accept optional `userAgent` in `MediaMtxAuthHookDto` | MediaMTX v1.21.3 hook payload includes `userAgent`; whitelist previously rejected it (400) during real WHIP |
| `backend/src/live/enums/live.enums.ts` | Removed duplicated/corrupted enum tail | Restored clean build after unintended corruption |
| `backend/src/live/services/live-sessions.service.ts` | Restored `endSession`/`stopSession`/`cancelSession` wrappers (preserving existing stop/end semantics) | Restored controller contract after accidental removal during enum fix context |
| `tools/stage2-2-harness/**` | Added isolated test-only harness and sanitized evidence outputs | Controlled real WHIP/WHEP verification attempt |

Backend rebuilt/restarted as needed. No WebRTC broadcasting/publisher product implementation, no MediaMTX auth disabled, no fake streaming, no DB data deleted, no destructive migrations.

## 6. Evidence artifacts (sanitized)

- Harness evidence/logs: `tools/stage2-2-harness/evidence/` (failed-run JSONs including `stage2-2-evidence-2026-11-19T17-10-22-742Z-failed.json`, `run-latest.log`).
- Representative sanitized publisher events (final attempt): media acquired (fake audio/video tracks), WHIP request sent to correct session path, `whip_failed` status 401 with auth error (no token values recorded).
- DB correlation (sanitized): harness sessions for creator `stage22creator1` recorded with correct `live/<uuid>` paths and safe cancellation/cleanup states after failed attempts (e.g. `c2c99f9b-09c1-4b95-a801-d7301657431f` CANCELLED, publish token revoked, failure reason documenting auth-timeout blocker).
- MediaMTX: healthy v1.21.3, control API paths list empty for test sessions at/after attempts.

## 7. Known limitations

- No successful real publish/read traffic completion due to blocker above; therefore no confirmed active publisher, no positive LIVE transition, and no verified LIVE viewer playback/heartbeat/leave/Redis/cleanup E2E.
- Harness uses synthetic fake-device media tracks in headless browser (real WebRTC/WHIP flow) — suitable as controlled test harness, not production Creator Studio.
- Test-harness verification is distinct from production Creator Studio implementation (Stage 3).

## 8. Stop condition

**STAGE 2 RUNTIME EVIDENCE NOT COMPLETE (BLOCKED).** Exact technical blocker reported. No evidence faked. No session set LIVE manually. No Stage 3 implemented. **STOP — awaiting blocker resolution, complete runtime evidence, and explicit user approval.**
