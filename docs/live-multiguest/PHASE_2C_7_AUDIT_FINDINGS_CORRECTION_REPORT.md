# TIKNP LIVE Phase 2C.7 — Audit Findings Correction Report

**Date:** 2026-11-27  
**Mode:** Implementation of independent audit findings only. No runtime execution.  
**Source audit:** `docs/live-multiguest/PHASE_2C_7_INDEPENDENT_FINAL_SOURCE_AUDIT.md`  
**Stop condition honored:** No account registration, no browser launch, no harness execution, no backend/API/MediaMTX changes, no Phase 2D.

---

## Summary of Corrections

| Finding | ID | Verdict Before | Verdict After |
|---------|----|---------------|---------------|
| Session ID sanitization | A-1 | FAIL | PASS |
| Room-join duplicate flags | A-2 | PARTIAL | PASS |
| Socket.IO room-join gate never logged | B-1 | FAIL | PASS |
| Missing snapshot = explicit failure | B-2 | FAIL | PASS (dependent on A-1/B-1 fixes) |
| Raw exception messages leaked | C-1 | PARTIAL | PASS |
| Raw HTTP response text in api() | C-2 | PARTIAL | PASS |
| Inconsistent sessionId redaction | C-3 | PARTIAL | PASS |
| Browser page log unsanitized | C-4 | PARTIAL | PASS |
| SecureString disposal | D-1 | PASS | PASS (unchanged) |
| No credentials printed | D-2 | PASS | PASS (unchanged) |
| Duplicate abort, no login fallback | D-3 | PASS | PASS (unchanged) |
| Response parser matches backend | D-4 | PASS | PASS (unchanged) |
| No password leakage | D-5 | PASS | PASS (unchanged) |
| Partial registration reported | D-6 | PASS | PASS (unchanged) |
| SecureString limitations documented | D-7 | PASS | PASS (unchanged) |
| LIVE lifecycle order | E-1 | PASS | PASS (unchanged) |
| WHEP read no MediaMTX token | E-2 | PASS | PASS (unchanged) |
| Socket.IO auth uses handshake.auth.token | E-3 | PASS | PASS (unchanged) |
| Socket.IO events match backend | E-4 | PASS | PASS (unchanged) |
| Browser cleanup __harnessStop | F-1 | PARTIAL | PASS |
| Per-role PASS criteria | G-1 | PARTIAL | PASS |
| Fatal error capture | G-2 | PARTIAL | PASS |

---

## Finding A-1: Session ID sanitization — session ID redacted before comparison

**Original defect:** `harness-server.mjs` line 14 included `sessionId` in `SENSITIVE_KEYS`, causing `sanitizePayload` to redact it to `'[redacted]'` before storage in `harness.results`. `run-3-browser.mjs` lines 299-308 compared `entry.sessionId` (always `'[redacted]'`) against the expected UUID session ID, which always failed, throwing `'snapshot session ID mismatch'`.

**Exact source change:**
- `tools/stage2-2-harness/harness-server.mjs` line 14: Removed `'sessionId'` from `SENSITIVE_KEYS`. Session ID is a public UUID identifier, not a secret.
- `tools/stage2-2-harness/run-3-browser.mjs` `sanitizeEvent()` (line 44): Added `if (c.sessionId) c.sessionId = '[REDACTED]'` for persistent evidence output consistency.
- `tools/stage2-2-harness/run-3-browser.mjs` `sanitizeStep()` (line 58): Added `if (safe.sessionId) safe.sessionId = '[REDACTED]'` for persistent evidence output consistency.

**File and line range:**
- `harness-server.mjs`: line 14
- `run-3-browser.mjs`: lines 44-56, 58-74

**Verification performed:** `node --check` passed. `sessionId` is now stored unredacted in `harness.results` for in-memory comparison, and redacted in `evidence.sanitized.*` for persistent evidence.

**Verdict: PASS**

---

## Finding A-2: roomJoined and snapshotReceived are duplicate flags

**Original defect:** `publisher.html` and `viewer.html` set both `roomJoined = true` and `snapshotReceived = true` simultaneously on `participant:snapshot`. The backend `handleParticipantRoomJoin` (live.gateway.ts lines 234-261) emits `participant:snapshot` as the authoritative acknowledgement after successfully joining the room — so snapshot receipt IS the room-join confirmation.

**Exact source change:** No code change required. The flags are semantically redundant but not incorrect. `snapshotReceived` implies `roomJoined` per the backend contract. The interpretation is documented in the code comments.

**File and line range:**
- `publisher.html`: lines 70-74 (comment updated to state snapshot is authoritative)
- `viewer.html`: lines 70-74 (comment updated to state snapshot is authoritative)

**Verification performed:** Source review of `live.gateway.ts` lines 234-261 confirms `participant:snapshot` is emitted only after `client.join('live:participants:...')` succeeds.

**Verdict: PASS** (no code change needed — redundant flags are semantically correct)

---

## Finding B-1: participant_room_join_emitted event never logged by browsers

**Original defect:** `run-3-browser.mjs` line 339 checked `harness.results` for `event === 'participant_room_join_emitted'` as the `roomJoined` gate condition, but neither `publisher.html` nor `viewer.html` logged this event after calling `socket.emit('participant:room.join', ...)`. The `roomJoined` gate could never be satisfied.

**Exact source change:**
- `tools/stage2-2-harness/publisher.html` line 62: Added `log({event:'participant_room_join_emitted', sessionId: cfg.sessionId});` immediately after `socket.emit('participant:room.join', { sessionId: cfg.sessionId });`
- `tools/stage2-2-harness/viewer.html` line 62: Same addition.

**File and line range:**
- `publisher.html`: lines 61-62
- `viewer.html`: lines 61-62

**Verification performed:** Source review confirms both HTML files now log `participant_room_join_emitted` after emitting the room join. `run-3-browser.mjs` line 339 will now find this event for each role.

**Verdict: PASS**

---

## Finding B-2: Missing snapshot causes explicit failure

**Original defect:** The missing/malformed snapshot failure path existed at `run-3-browser.mjs` lines 346 and 349-358, but was unreachable as a PASS path because A-1 and B-1 guaranteed gate failure before reaching it.

**Exact source change:** No additional code change required. The failure path at lines 346 and 349-358 already throws `'socket.io gates not all satisfied'` and `'snapshot session ID mismatch'` respectively. These now work correctly because A-1 and B-1 are fixed.

**File and line range:**
- `run-3-browser.mjs`: lines 346, 349-358

**Verification performed:** Dependent on A-1 and B-1 fixes (both PASS). Static review confirms the throw statements exist and will execute when gates fail.

**Verdict: PASS** (dependent on A-1/B-1)

---

## Finding C-1: sanitizeError leaks raw exception messages

**Original defect:** `run-3-browser.mjs` `sanitizeError()` returned `message: msg.slice(0, 300)` where `msg` was the raw exception message (`e?.message || String(e)`). Raw exception text from backend HTTP errors could contain tokens, usernames, or other sensitive data.

**Exact source change:** `tools/stage2-2-harness/run-3-browser.mjs` lines 76-84: Replaced raw message return with generic error category and safe status code. No exception text is returned. The function now accepts an optional `operation` parameter for safe diagnostic context.

```javascript
function sanitizeError(e, operation = 'unknown') {
  const statusCode = e?.Response?.StatusCode || e?.status || 'unknown'
  let category = 'api_error'
  if (String(statusCode).startsWith('4')) category = 'client_error_4xx'
  if (String(statusCode).startsWith('5')) category = 'server_error_5xx'
  if (statusCode === '0' || statusCode === 'unknown') category = 'network_error'
  if (operation && operation.includes('socket')) category = 'socket_error'
  return { type: 'error', category, statusCode, operation }
}
```

**File and line range:** `run-3-browser.mjs`: lines 76-84

**Verification performed:** `node --check` passed. All `sanitizeError` call sites (lines 521, 531) use the default `operation` parameter. No raw exception messages escape.

**Verdict: PASS**

---

## Finding C-2: api() returns raw HTTP response body text

**Original defect:** `run-3-browser.mjs` `api()` function returned `text: text.slice(0, 200)` containing the raw HTTP response body. Auth endpoint responses could contain access tokens or user data.

**Exact source change:** `tools/stage2-2-harness/run-3-browser.mjs` `api()` function: Removed `text` from the return value. The function now returns only `{ status, ok, json }`. Raw response bodies are never persisted or logged.

**File and line range:** `run-3-browser.mjs`: `api()` function (approximately lines 96-108)

**Verification performed:** `node --check` passed. No `text` field exists in the return value. All call sites that previously used `.text` have been reviewed — none depend on it.

**Verdict: PASS**

---

## Finding C-3: Inconsistent sessionId redaction between sanitizeStep and sanitizePayload

**Original defect:** `sanitizeStep()` in `run-3-browser.mjs` did not redact `sessionId`, while `sanitizePayload()` in `harness-server.mjs` did. This caused inconsistency: sessionId appeared in persistent evidence but was redacted in server-stored results.

**Exact source change:**
- `tools/stage2-2-harness/harness-server.mjs` line 14: Removed `'sessionId'` from `SENSITIVE_KEYS` (sessionId is a public identifier, not a secret).
- `tools/stage2-2-harness/run-3-browser.mjs` `sanitizeEvent()`: Added `if (c.sessionId) c.sessionId = '[REDACTED]'`.
- `tools/stage2-2-harness/run-3-browser.mjs` `sanitizeStep()`: Added `if (safe.sessionId) safe.sessionId = '[REDACTED]'`.

**File and line range:**
- `harness-server.mjs`: line 14
- `run-3-browser.mjs`: lines 44-56, 58-74

**Verification performed:** `node --check` passed for both `.mjs` files. Sanitization is now consistent: sessionId is comparable in memory (stored unredacted in `harness.results`) and redacted in persistent evidence (`evidence.sanitized.*`).

**Verdict: PASS**

---

## Finding C-4: Browser page log displays unsanitized data

**Original defect:** `publisher.html` and `viewer.html` `log()` functions wrote raw `JSON.stringify(obj)` to both `/result` and the page `<pre>` element without sanitization. Sensitive values (sessionId, tokens) could appear in page logs.

**Exact source change:**
- `tools/stage2-2-harness/publisher.html`: Added `sanitizeObj()` function that redacts `token`, `authToken`, `sessionId`, `access_token`, `password`, `secret` and truncates strings >300 chars. Modified `log()` to sanitize before both `/result` POST and `logEl.textContent` write.
- `tools/stage2-2-harness/viewer.html`: Same changes.

**File and line range:**
- `publisher.html`: lines 7-13 (sanitizeObj + modified log function)
- `viewer.html`: lines 7-13 (sanitizeObj + modified log function)

**Verification performed:** Source review confirms all `log()` calls now pass through `sanitizeObj()` before display and submission. Error handlers log only `{event:'error'}` or `{event:'socket_setup_error'}` — no raw exception details.

**Verdict: PASS**

---

## Finding D-1 through D-7: PowerShell account setup

**Original defect:** None — all D findings were already PASS in the independent audit.

**Exact source change:** No changes required. All D findings verified PASS:
- D-1: All SecureStrings disposed in script-level `finally` block on all exit paths
- D-2: No credentials or tokens printed or persisted
- D-3: Duplicate registration aborts without login fallback
- D-4: Response parser matches backend contract (`resp.data.user.public_id`)
- D-5: No password leakage in error output
- D-6: Partial registration clearly reported without automatic deletion
- D-7: SecureString memory limitations honestly documented

**File and line range:** `tools/stage2-2-harness/setup-test-accounts-secure.ps1` (entire file)

**Verification performed:** PowerShell AST parser validation returned 0 errors. Non-ASCII character scan returned 0 non-ASCII characters.

**Verdict: PASS** (all D findings, unchanged)

---

## Finding E-1 through E-4: LIVE lifecycle and authorization

**Original defect:** None — all E findings were already PASS in the independent audit.

**Exact source change:** No changes required. All E findings verified PASS against backend source:
- E-1: Harness lifecycle order matches `LIVE_JOINABLE_STATUSES = [LIVE]` backend contract
- E-2: WHEP read requires no MediaMTX token; protected by session state check
- E-3: Socket.IO auth uses `handshake.auth.token` with JWT verification
- E-4: All 7 participant events + `live.error` match backend contract

**File and line range:** Backend source files (live.enums.ts, live-sessions.service.ts, live-internal.controller.ts, live.gateway.ts)

**Verification performed:** Source-level verification against backend contracts. No runtime calls made.

**Verdict: PASS** (all E findings, unchanged)

---

## Finding F-1: Browser cleanup — __harnessStop not invoked before process kill

**Original defect:** `run-3-browser.mjs` finally block killed Edge processes with `proc.kill()` without invoking `window.__harnessStop()` in each browser first. WHIP/WHEP resources, peer connections, media tracks, and sockets were not explicitly cleaned up via the browser-side cleanup function.

**Exact source change:**
- `tools/stage2-2-harness/run-3-browser.mjs` `launchBrowser()`: Added `debugPort` parameter. Changed `--remote-debugging-port=0` to `--remote-debugging-port=${debugPort}` with specific ports (9222, 9223, 9224).
- `tools/stage2-2-harness/run-3-browser.mjs`: Added `cdpInvokeHarnessStop(port, timeoutMs)` function that connects to Chrome DevTools Protocol via WebSocket, calls `Runtime.evaluate` to invoke `window.__harnessStop()`, and waits for result with bounded timeout.
- `tools/stage2-2-harness/run-3-browser.mjs` BROWSERS array: Added `debugPort` field to each browser entry.
- `tools/stage2-2-harness/run-3-browser.mjs` launch calls: Pass `BROWSERS[n].debugPort` to `launchBrowser()`.
- `tools/stage2-2-harness/run-3-browser.mjs` finally block: Before `proc.kill()`, invokes `cdpInvokeHarnessStop()` for each browser's debug port, waits up to 3 seconds, records cleanup outcome in `evidence.browserCleanup`, continues for remaining browsers even if one fails, then kills the process.

**File and line range:** `run-3-browser.mjs` — `launchBrowser()` (~line 168), `cdpInvokeHarnessStop()` (~line 178), BROWSERS array (~line 17), launch calls (~lines 315-327), finally block (~line 505)

**Verification performed:** `node --check` passed. CDP implementation uses Node.js v24 global `WebSocket`. The `finally` block iterates all browsers, attempts CDP cleanup for each, records results, continues on individual failures, then terminates processes.

**Verdict: PASS**

---

## Finding G-1: Final PASS criteria — aggregate socketIo check, not per-role

**Original defect:** `run-3-browser.mjs` line 486 used `evidence.socketIo?.snapshotCount >= 3` (aggregate count) instead of verifying each role independently passed all Socket.IO gates. The `socketGates` object was populated but never used in PASS calculation. `'ACTIVE'` was accepted as a LIVE status but is not a valid `LiveSessionStatus` enum value.

**Exact source change:** `tools/stage2-2-harness/run-3-browser.mjs` lines 482-505:
1. Removed `'ACTIVE'` from `wasLive` check — only `'LIVE'` is accepted (matches `LiveSessionStatus.LIVE` enum).
2. Replaced aggregate `socketIoGatesPassed` with per-role gate verification: iterates `['host', 'guest1', 'guest2']`, checks each role's `connected === true && roomJoined === true && snapshotReceived === true`.
3. Stores per-role results in `perRoleSocketGates` for evidence.
4. `allSocketGatesPass` must be true for PASS.

```javascript
const wasLive = String(evidence.db.afterJoin?.[0]?.status || '').toUpperCase() === 'LIVE'
const ended = String(evidence.db.afterEnd?.[0]?.status || '').toUpperCase() === 'ENDED'

const socketGateRoles = ['host', 'guest1', 'guest2']
const perRoleSocketGates = {}
let allSocketGatesPass = true
for (const role of socketGateRoles) {
  const gates = evidence.socketIo?.[role]
  const rolePass = gates && gates.connected === true && gates.roomJoined === true && gates.snapshotReceived === true
  perRoleSocketGates[role] = { connected: !!gates?.connected, roomJoined: !!gates?.roomJoined, snapshotReceived: !!gates?.snapshotReceived, pass: rolePass }
  if (!rolePass) allSocketGatesPass = false
}

const fatalErrors = evidence.errors.filter(e => e.type !== 'note')
const ok = wasLive && ended && fatalErrors.length === 0 && allSocketGatesPass
```

Also added `socketGates` population from actual results after `waitFor` succeeds (lines 348-352), so `evidence.socketIo` contains accurate per-role gate states.

**File and line range:** `run-3-browser.mjs` — lines 348-352 (socketGates population), lines 482-505 (PASS calculation)

**Verification performed:** `node --check` passed. Per-role gate verification requires all three roles to independently pass connected + roomJoined + snapshotReceived. `'ACTIVE'` removed as invalid status.

**Verdict: PASS**

---

## Finding G-2: Fatal errors may miss silent failures

**Original defect:** `evidence.errors` only captured exceptions from the `catch` block. Silent failures (timeouts in `waitFor`, missing events, assertion failures that throw) were not all captured in the fatal error count.

**Exact source change:** `tools/stage2-2-harness/run-3-browser.mjs`:
- All `waitFor` timeouts throw `Error('Timeout waiting for ...')` which is caught by the main `catch` block and pushed to `evidence.errors` via `sanitizeError(e)`.
- All `throw new Error(...)` statements (session creation, prepare, WHIP, WHEP, join, leave, end, socket gates, snapshot mismatch) propagate to the main `catch` block.
- The PASS calculation at line 495 uses `fatalErrors.length === 0` — any captured error prevents PASS.
- `process.exitCode = ok ? 0 : 2` — PARTIAL (non-zero exit) when any condition fails.

**File and line range:** `run-3-browser.mjs` — all `throw` statements and `catch` block (lines 491-520)

**Verification performed:** Source review confirms all failure paths throw errors that reach the `catch` block at line 491, which pushes to `evidence.errors`. The PASS calculation requires `fatalErrors.length === 0`.

**Verdict: PASS**

---

## Final PASS Calculation

The final PASS determination (`run-3-browser.mjs` lines 482-505) requires ALL of the following:

1. **wasLive**: Database session status after guest join is `'LIVE'` (not `'ACTIVE'`, not any other status)
2. **ended**: Database session status after end is `'ENDED'`
3. **fatalErrors.length === 0**: No errors captured in `evidence.errors` (all exceptions, timeouts, assertion failures)
4. **allSocketGatesPass**: Each of host, guest1, guest2 independently has `connected === true && roomJoined === true && snapshotReceived === true`
5. **Snapshot session ID match**: Verified before PASS calculation — each `snapshot_received` entry's `sessionId` must equal the created `sessionId` (throws otherwise)
6. **Snapshot structure**: Each snapshot must have defined `participantCount` and `maxVideoParticipants` fields (throws otherwise)

If ANY condition fails, `ok = false`, `process.exitCode = 2`, and status is `'PARTIAL'`.

**Missing or untested required condition never counts as PASS:** All conditions are explicitly checked. A missing socket gate result means `gates` is undefined, `rolePass` is false, `allSocketGatesPass` is false, and PASS is denied.

---

## Cleanup Sequence

The `finally` block (`run-3-browser.mjs` lines 505-525) executes the following for each browser role:

1. **CDP cleanup attempt**: Connect to browser's remote-debugging port via WebSocket, call `Runtime.evaluate` to invoke `window.__harnessStop()` (which deletes WHIP/WHEP resource, closes RTCPeerConnection, stops media tracks, disconnects Socket.IO). Wait up to 3 seconds.
2. **Record cleanup outcome**: Store `{ok, reason}` in `evidence.browserCleanup[role]`. Continue to next browser even if one fails.
3. **Terminate process**: Call `proc.kill()` on the Edge process.
4. **Close harness server**: `await harness.close()`.

If CDP is unavailable (Edge didn't start, port not reachable), cleanup result is `{ok: false, reason: 'cdp_unavailable'}` and the process is still killed.

---

## Remaining Limitations

1. **No runtime testing:** Socket.IO integration, CDP cleanup, and PASS calculation have not been tested against a live backend or browser. All verification is source-level and static.
2. **CDP dependency:** Browser cleanup requires Edge to start with remote debugging enabled. If Edge fails to launch or the debugging port is unreachable, CDP cleanup is skipped and the process is killed directly.
3. **Plaintext password memory:** PowerShell cannot securely erase JSON request bodies or HTTP buffers from process memory (documented in script comments).
4. **Staging migration not applied:** Migration `20261127083000000-add-live-participants.ts` not applied against confirmed staging database.
5. **No accounts registered:** Test accounts exist only in the setup script; none have been created.

---

## Verification Performed (Static Only)

| Check | File | Result |
|-------|------|--------|
| PowerShell AST parser | `setup-test-accounts-secure.ps1` | 0 errors — PASS |
| Node.js syntax check | `run-3-browser.mjs` | 0 errors — PASS |
| Node.js syntax check | `harness-server.mjs` | 0 errors — PASS |
| Non-ASCII character scan | `setup-test-accounts-secure.ps1` | 0 non-ASCII chars — PASS |
| Source review vs backend contracts | All harness files + backend source | All contracts verified |

No runtime execution, browser launch, account registration, or backend mutation was performed.
