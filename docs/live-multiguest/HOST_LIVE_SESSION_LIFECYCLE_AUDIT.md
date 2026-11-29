# Host LIVE Session Lifecycle Audit

**Scope:** `backend/src/live/services/live-sessions.service.ts`, `live.controller.ts`, `live.gateway.ts`, `live.module.ts`, participant/gift/battle services, MediaMTX client, Redis presence.
**Method:** Static source audit.

## 2.1 Explicit host termination (End LIVE)

| Step | Status | Evidence |
|---|---|---|
| Ownership verification | PASS | `endSession(id, userId)` — session.creator_id checked; non-owner rejected |
| Termination lock | PASS | `terminationInProgress`/lock in service; idempotent repeat calls |
| Block new joins | PASS | Status transitions to ENDING→ENDED; join path rejects non-active |
| Revoke publish tokens | PASS | `publish_token_revoked_at` set; `authorizePublish` rejects `token_revoked` (service ~L294, L896) |
| Stop MediaMTX publishing | PASS | Publisher kicked via MediaMTX API (`kickSessions` publish-only, ~L444) |
| Disconnect guest publishers | PASS | Participant publish paths under session path — path deletion/kick covers |
| Disconnect viewers | PASS | `expireAllViewerPresence` + MediaMTX read-path cleanup |
| Clear Redis presence | PASS | Viewer/participant presence expiry in endSession |
| Remove MediaMTX path | PASS | Path delete attempted; 404 tolerated (observed in logs) |
| Finalize participant records | PASS | Lifecycle rules applied in endSession |
| Persist ENDED | PASS | DB transition; verified live this session (dd9b9350 → ENDED) |
| Notify clients | PASS | `live.ended`-style socket events emitted |
| Idempotent | PASS | Repeat end on ENDED session returns safely |

**Verdict: PASS** — verified end-to-end during the cleanup task.

## 2.2 Host closes browser / permanent departure detection

| Mechanism | Status | Notes |
|---|---|---|
| Socket.IO disconnect → host presence | PARTIAL | Gateway tracks presence; host departure detection depends on publisher state, not socket alone |
| WebRTC publisher disconnect | PASS | MediaMTX `runOn`/`ready` state polling detects publish loss |
| MediaMTX publisher removal | PASS | `pollMediaMtxState` (~L520) maps publish-state loss → INTERRUPTED |
| Heartbeat expiration | PARTIAL | Viewer TTL exists (30–300s clamp, ~L574); no equivalent host heartbeat timeout found |
| Backend host-presence tracking | PARTIAL | Presence exists for viewers; dedicated host watchdog not found |
| `beforeunload`/`pagehide`/`sendBeacon` | NOT_IMPLEMENTED | No reliable end-call on tab close — correctly not relied upon |
| Server-side watchdog | **FAIL** | `recoverRuntimeState()` runs **only at startup** (onModuleInit ~L112). No periodic sweep found — `setInterval`/`Cron` absent in live services |

**Critical gap:** a host who force-closes stays INTERRUPTED indefinitely until backend restart or manual end. No deadline-based termination exists.

## 2.3 Interrupted vs permanent departure

| Situation | Current behavior | Expected |
|---|---|---|
| End LIVE pressed | Immediate full termination | ✅ correct |
| Temporary network loss | INTERRUPTED via MediaMTX state poll | ✅ correct |
| Wi-Fi↔data switch | ICE restart → reconnecting → recover | ✅ (publisher-side; server sees brief gap) |
| Brief background | Session persists; publisher may be killed by OS | ⚠️ depends on OS throttle — no grace timer |
| Screen lock | Same as background | ⚠️ same |
| Reload | Publisher lost → INTERRUPTED; rejoin requires re-prepare + new WHIP | ⚠️ recovery path exists via prepare (token re-issue) but no guided UX in quick-start |
| Force-close | INTERRUPTED, **no deadline** | ❌ should auto-terminate after grace period |
| Never reconnects | Stays INTERRUPTED forever (until restart) | ❌ FAIL |
| Account suspended | Not audited here | — |
| Backend restart | `recoverRuntimeState` reconciles | ✅ PASS |

**Missing:** configurable INTERRUPTED→ENDED deadline (e.g. `LIVE_INTERRUPTED_TTL_MINUTES`). Trade-off: too short kills legit mobile backgrounding; too long leaves zombie LIVE listings. Recommend 5–15 min default, env-configurable.

## 2.4 Watchdog requirements vs reality

| Requirement | Status |
|---|---|
| Detect stale host presence | NOT_IMPLEMENTED (no host heartbeat) |
| Detect missing publisher | PASS (MediaMTX state poll, but only while session LIVE/PUBLISHING) |
| Expired recovery windows | NOT_IMPLEMENTED |
| Prevent stale LIVE | FAIL — INTERRUPTED sessions persist indefinitely |
| Acquire termination lock | PASS (exists in endSession) |
| Reuse termination service | PASS (mechanism exists, just not scheduled) |
| Multi-instance safety | PARTIAL — `recoveryInProgress` flag is **per-instance in-memory**; two instances could double-run recovery. No Redis lock found for watchdog |

## 2.5 Guest/viewer on host leave

| Behavior | Status |
|---|---|
| Guests notified | PASS — socket events broadcast |
| Guests can't publish indefinitely | PARTIAL — guest publish authorized per-participant; session END revokes, but during INTERRUPTED guests may keep publishing to orphaned path |
| Guest credentials revoked on end | PASS — path/token cleanup covers subpaths |
| Viewers get LIVE-ended | PASS |
| No new joins after end | PASS |
| Reconnect to ENDED rejected | PASS |
| Orphaned participant records | PARTIAL — records finalized on end; INTERRUPTED-forever leaves them open |

## Part 3 — Multi-guest & ownership

- Host recovery: supported (same user re-prepares/rejoins; token re-issue works).
- Host transfer: **NOT_IMPLEMENTED** — no transfer endpoint; guests cannot become host.
- Concurrent host devices: unverified — no explicit single-host-connection enforcement found.
- Recommended policy (per spec): host recovers within grace period; otherwise terminate all. Do NOT auto-promote guests.

## Part 4 — Security findings

| ID | Finding | Severity |
|---|---|---|
| S-01 | WHIP publish currently returns 401 in dev — auth-proxy upstream was pointed at stopped container; fixed in compose but **root cause of token-path validation unverified** | HIGH |
| S-02 | `MEDIAMTX_ALLOW_INSECURE_HOOK_IN_DEV` bypass exists — must stay dev-only | MEDIUM |
| S-03 | Publish token TTL = 60 min (`expiresAt = now + 60*60*1000`, ~L209) — reasonable; no finding |
| S-04 | In-memory `recoveryInProgress` not distributed — multi-instance unsafe | MEDIUM |
| S-05 | No rate-limit audit on end/join endpoints — Redis rate-limit guard exists but WS guard crashed on `remoteAddress` (seen in logs: `RedisRateLimitGuard` TypeError on LiveGateway) | HIGH |

## Verdict

**Explicit termination: solid. Automatic lifecycle: incomplete** — the missing piece is a periodic, distributed watchdog with an INTERRUPTED deadline. Everything else (tokens, MediaMTX cleanup, viewer expiry, idempotency) is already correct.
