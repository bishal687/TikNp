# TIKNP LIVE Phase 2C.7 — Independent Final Source Audit

**Date:** 2026-11-27  
**Mode:** READ-ONLY audit. No files modified. No harness executed.  
**Scope:** Verify that the corrections documented in `PHASE_2C_7_FINAL_HARNESS_SECURITY_AND_VERIFICATION_CORRECTION_REPORT.md` are genuinely implemented in source.

---

## A. Session ID Sanitization

### Finding A-1: Session ID redacted before comparison — snapshot session ID check always fails
**ID:** A-1  
**File:** `tools/stage2-2-harness/harness-server.mjs`, lines 14, 30, 78  
**File:** `tools/stage2-2-harness/run-3-browser.mjs`, lines 299-308  
**Actual behavior:**
- `harness-server.mjs` line 14: `SENSITIVE_KEYS` includes `sessionId`
- Line 30: `sanitizePayload` redacts `sessionId` → `'[redacted]'`
- Line 78: `/result` stores `sanitizePayload(payload)` — every stored `sessionId` is `'[redacted]'`
- `run-3-browser.mjs` lines 299-308: reads `harness.results` (already sanitized) and compares `entry.sessionId !== sessionId` — since `entry.sessionId` is `'[redacted]'` and `sessionId` is a UUID, this comparison **always fails**, throwing `'snapshot session ID mismatch'`
**Expected behavior:** Session ID comparison should happen before sanitization, or stored results should retain sessionId for comparison while redacting only in persisted evidence.
**Verdict:** FAIL  
**Required correction:** Either compare session IDs in memory before sending to `/result`, or store an unsanitized copy for comparison and only sanitize for evidence output, or remove `sessionId` from `SENSITIVE_KEYS` (sessionId is a public identifier, not a secret).

### Finding A-2: `roomJoined` and `snapshotReceived` are duplicate flags
**ID:** A-2  
**File:** `tools/stage2-2-harness/publisher.html`, lines 13, 70-74  
**File:** `tools/stage2-2-harness/viewer.html`, lines 14, 70-74  
**Actual behavior:** `socketGates = { connected: false, roomJoined: false, snapshotReceived: false }`. On `participant:snapshot` (lines 70-72), both `roomJoined = true` AND `snapshotReceived = true` are set simultaneously. The backend `handleParticipantRoomJoin` (live.gateway.ts lines 234-261) emits `participant:snapshot` as the authoritative acknowledgement after successfully joining the room — so snapshot receipt IS the room-join confirmation.
**Expected behavior:** The flags are semantically redundant — `snapshotReceived` implies `roomJoined`. Having both as separate gate conditions is redundant but does not cause incorrect behavior.
**Verdict:** PARTIAL  
**Required correction:** None required, but the two flags represent the same state transition. Interpretation is correct per backend contract.

---

## B. Socket.IO Verification

### Finding B-1: `participant_room_join_emitted` event is never logged by browsers
**ID:** B-1  
**File:** `tools/stage2-2-harness/run-3-browser.mjs`, line 289  
**File:** `tools/stage2-2-harness/publisher.html`, lines 58-62  
**File:** `tools/stage2-2-harness/viewer.html`, lines 58-62  
**Actual behavior:**
- `run-3-browser.mjs` line 289: checks `harness.results.some(x => x.role === role && x.event === 'participant_room_join_emitted')` as the `roomJoined` gate condition
- `publisher.html` line 61: `socket.emit('participant:room.join', ...)` — NO `log({event: 'participant_room_join_emitted'})` follows the emit
- `viewer.html` line 62: same — no log for room join emission
- The browser logs `socket_connected` on connect and `snapshot_received` on snapshot, but never logs `participant_room_join_emitted`
**Expected behavior:** The harness checks for `participant_room_join_emitted` as a separate gate condition, but this event is never produced by the browser code. `roomJoined` will always be false.
**Verdict:** FAIL  
**Required correction:** Either (a) add `log({event: 'participant_room_join_emitted', sessionId: cfg.sessionId})` after the `socket.emit()` call in both HTML files, or (b) remove the `roomJoined` check from run-3-browser.mjs since `snapshot_received` already implies room join (per Finding A-2).

### Finding B-2: Missing snapshot causes explicit failure — but the failure is guaranteed by A-1 and B-1
**ID:** B-2  
**File:** `tools/stage2-2-harness/run-3-browser.mjs`, lines 285-296, 299-308  
**Actual behavior:**
- Lines 285-294: `waitFor` checks all three roles have `socket_connected`, `participant_room_join_emitted`, and `snapshot_received` events
- Line 296: `if (!socketGateOk.ok) throw new Error('socket.io gates not all satisfied')`
- Lines 299-308: session ID mismatch check throws `'snapshot session ID mismatch'`
**Expected behavior:** Missing or malformed snapshot should cause explicit failure — this logic exists but is unreachable as a PASS path because A-1 and B-1 guarantee failure.
**Verdict:** FAIL (due to A-1 and B-1)  
**Required correction:** Fix A-1 and B-1 first; then the missing-snapshot failure path works correctly.

### Finding B-3: Main harness cannot report PASS if Socket.IO gates fail
**ID:** B-3  
**File:** `tools/stage2-2-harness/run-3-browser.mjs`, lines 285-296  
**Actual behavior:** `socketGateOk.ok` being false throws at line 296, which goes to the `catch` block (line 441), setting `process.exitCode = 1`. The harness never reaches the PASS calculation (line 437).
**Expected behavior:** Correct — a failed Socket.IO gate prevents PASS. However, this protection is moot because A-1 and B-1 ensure gates always fail.
**Verdict:** PASS (logic correct, but gates always fail due to A-1/B-1)

---

## C. Error and Evidence Sanitization

### Finding C-1: `sanitizeError` leaks raw exception messages
**ID:** C-1  
**File:** `tools/stage2-2-harness/run-3-browser.mjs`, lines 74-78  
**Actual behavior:**
```javascript
function sanitizeError(e) {
  const msg = e?.message || String(e)
  ...
  return { type: 'error', category: 'api_error', statusCode, message: msg.slice(0, 300) }
}
```
- Returns the raw exception message (truncated to 300 chars). If an exception wraps an HTTP error response containing tokens, passwords, or other sensitive data in its message, that data leaks into evidence.
**Expected behavior:** Exception messages should be generic/sanitized, not raw. Only status codes and generic categories should be reported.
**Verdict:** PARTIAL  
**Required correction:** Replace `message: msg.slice(0, 300)` with a generic message derived from the error category, not the raw exception text.

### Finding C-2: `api()` returns raw response body text
**ID:** C-2  
**File:** `tools/stage2-2-harness/run-3-browser.mjs`, lines 89-93  
**Actual behavior:**
```javascript
let text = ''
try { text = await res.text() } catch { text = '' }
...
return { status: res.status, ok: res.ok, json, text: text.slice(0, 200) }
```
- The raw HTTP response body is included (truncated to 200 chars). Response bodies from auth/login endpoints could contain access tokens, user data, or error details.
**Expected behavior:** Response text should not be included in returned objects, or should be sanitized like `sanitizeStep` does for `body` and `text`.
**Verdict:** PARTIAL  
**Required correction:** Remove `text` from the return value, or sanitize it to exclude sensitive content.

### Finding C-3: `sanitizeStep` does not redact `sessionId` (inconsistent with `sanitizePayload`)
**ID:** C-3  
**File:** `tools/stage2-2-harness/run-3-browser.mjs`, lines 57-73  
**File:** `tools/stage2-2-harness/harness-server.mjs`, lines 14, 30  
**Actual behavior:** `sanitizeStep` redacts `token`, `access_token`, `refresh_token` but NOT `sessionId`. `sessionId` passes through to `evidence.steps` and `evidence.sanitized.*` arrays. Meanwhile `harness-server.mjs` `sanitizePayload` redacts `sessionId` → `[redacted]`.
**Expected behavior:** Inconsistent redaction of `sessionId` between the two sanitization functions. Since `sessionId` is a public identifier (not a secret), the inconsistency is cosmetic but should be aligned.
**Verdict:** PARTIAL  
**Required correction:** Either add `sessionId` redaction to `sanitizeStep` (matching `sanitizePayload`), or remove `sessionId` from `SENSITIVE_KEYS` in `harness-server.mjs` (matching `sanitizeStep`). Given that `sessionId` is needed for comparison (Finding A-1), removing it from `SENSITIVE_KEYS` resolves both issues.

### Finding C-4: Browser page logs display un-sanitized data in `<pre>` element
**ID:** C-4  
**File:** `tools/stage2-2-harness/publisher.html`, line 11  
**File:** `tools/stage2-2-harness/viewer.html`, line 12  
**Actual behavior:** The `log` function does `logEl.textContent += '\n' + JSON.stringify(obj)` — the raw object (including `sessionId` from snapshot events) is written to the browser page DOM. While this is local to the browser and not persisted server-side, it is visible in the page log.
**Expected behavior:** Page logs should not display sensitive identifiers. `sessionId` in page logs is low-risk (public identifier) but inconsistent with the sanitization principle.
**Verdict:** PARTIAL  
**Required correction:** Apply the same sanitization to page log output as is applied to `/result` payloads.

---

## D. PowerShell Account Setup

### Finding D-1: All SecureString instances disposed in finally on every exit path
**ID:** D-1  
**File:** `tools/stage2-2-harness/setup-test-accounts-secure.ps1`, lines 212-349  
**Actual behavior:**
- All SecureStrings registered via `Register-SecureStringForCleanup` (lines 256, 261-262)
- Script-level `finally` block (lines 345-349) calls `Dispose-AllSecureStrings` on all exit paths
- Early `exit 1` calls (lines 217, 233, 238, 242, 258, 287, 298, 325) all trigger the `finally` block because they are inside the `try` block
**Expected behavior:** All SecureStrings disposed regardless of success, failure, duplicate detection, or early termination.
**Verdict:** PASS

### Finding D-2: No credentials or tokens printed or persisted
**ID:** D-2  
**File:** `tools/stage2-2-harness/setup-test-accounts-secure.ps1`, lines 183-195, 290-296, 301-307, 331-342  
**Actual behavior:**
- Registration success path returns only `public_id` (line 195), not tokens
- Summary prints usernames only (lines 331-335), explicitly stating "no credentials"
- Error paths print only category and status code, never response bodies (lines 202, 206)
- Duplicate detection prints usernames of created accounts but no tokens (lines 290-296)
**Expected behavior:** No passwords, access tokens, or refresh tokens printed or persisted.
**Verdict:** PASS

### Finding D-3: Duplicate registration aborts without login fallback
**ID:** D-3  
**File:** `tools/stage2-2-harness/setup-test-accounts-secure.ps1`, lines 287-298  
**Actual behavior:** On `DUPLICATE` result, prints "Stopping safely — no login fallback" and `exit 1`. No `Invoke-RestMethod` to `/auth/login` is attempted.
**Expected behavior:** Duplicate registration aborts safely without attempting login.
**Verdict:** PASS

### Finding D-4: Response parser matches actual backend contract
**ID:** D-4  
**File:** `tools/stage2-2-harness/setup-test-accounts-secure.ps1`, lines 153-195  
**File:** `backend/src/auth/auth.controller.ts`, lines 27-40  
**Actual behavior:**
- Script checks `resp.success -eq $true` then `resp.data.user.public_id` (lines 183-195)
- Backend returns `{ success: true, message: 'Registered', data: { access_token, expires_in, token_type, user: { public_id, ... } } }` (auth.controller.ts line 39)
- Script correctly navigates `resp.data.user.public_id`
**Expected behavior:** Parser matches the actual backend response contract.
**Verdict:** PASS

### Finding D-5: No request body or exception response leaks password
**ID:** D-5  
**File:** `tools/stage2-2-harness/setup-test-accounts-secure.ps1`, lines 179-208  
**Actual behavior:**
- `Invoke-RestMethod` sends `$body` containing password, but on success the response is parsed for `public_id` only
- On error, `Get-ExceptionStatusCode` and `Get-RegistrationErrorCategory` extract only status code and category — `Exception.Message` is used for pattern matching but not printed raw
- `Write-Host` on error paths (lines 202, 206) prints only category and status code, never the response body
**Expected behavior:** No password or request body leakage in error output.
**Verdict:** PASS

### Finding D-6: Partial registration clearly reported without automatic deletion
**ID:** D-6  
**File:** `tools/stage2-2-harness/setup-test-accounts-secure.ps1`, lines 290-296, 301-307, 320-326  
**Actual behavior:** On abort (duplicate or failure), script prints "PARTIAL REGISTRATION" with the list of accounts created before the abort, explicitly states "These accounts remain in the backend. They were NOT deleted or modified." No `Remove-Item` or delete API call is made.
**Expected behavior:** Partial registration reported without automatic cleanup.
**Verdict:** PASS

### Finding D-7: SecureString memory limitations honestly documented
**ID:** D-7  
**File:** `tools/stage2-2-harness/setup-test-accounts-secure.ps1`, lines 10-15, 52-55, 337-338  
**Actual behavior:** Comments explicitly state that `.Dispose()` does not securely erase memory, that `$null` assignment does not erase immutable .NET strings, and that plaintext exists transiently during the API call.
**Expected behavior:** Limitations documented accurately, no false claims of secure erasure.
**Verdict:** PASS

---

## E. LIVE Lifecycle and Authorization

### Finding E-1: LIVE lifecycle order matches backend contract
**ID:** E-1  
**File:** `tools/stage2-2-harness/run-3-browser.mjs`, lines 231-406  
**File:** `backend/src/live/enums/live.enums.ts`, lines 61-63  
**File:** `backend/src/live/services/live-sessions.service.ts`, lines 573-591  
**Actual behavior:**
- `LIVE_JOINABLE_STATUSES = [LIVE]` only (backend line 61-63)
- Harness order: create (231) → prepare (244) → WHIP publish via browser → verify publisher (331) → guest join (341-342) → WHEP playback via browser → leave guests (391-398) → end session (404)
- `join()` checks `LIVE_JOINABLE_STATUSES.includes(session.status)` (live-sessions.service.ts line 579), throwing `'Session is not joinable'` if not LIVE
**Expected behavior:** Guests cannot join until status is LIVE. Correct order confirmed.
**Verdict:** PASS

### Finding E-2: WHEP read authorization requires no MediaMTX token — intentional
**ID:** E-2  
**File:** `backend/src/live/services/live-sessions.service.ts`, lines 750-756  
**File:** `backend/src/live/controllers/live-internal-controller.ts`, lines 39-41  
**Actual behavior:**
- `authorizeRead(path)` (lines 750-756): checks session status is LIVE/INTERRUPTED/ENDING, **no token validation**
- `authorizePublish(path, token)` (lines 735-748): validates publish token hash via `createHash('sha256').update(token).digest('hex')` comparison
- MediaMTX hook (live-internal.controller.ts lines 39-41): calls `authorizeRead` for read actions, no token check
**Expected behavior:** WHEP read is protected by session state (must be LIVE), not by token. Socket.IO JWT auth is separate from MediaMTX read auth. This is intentional and appropriately protected.
**Verdict:** PASS

### Finding E-3: Socket.IO auth uses `handshake.auth.token` with JWT
**ID:** E-3  
**File:** `backend/src/live/live.gateway.ts`, lines 148-161  
**File:** `tools/stage2-2-harness/publisher.html`, lines 52-54  
**File:** `tools/stage2-2-harness/viewer.html`, lines 52-54  
**Actual behavior:**
- Backend `handleConnection` (line 150): `const token = (client.handshake.auth && client.handshake.auth.token) || (client.handshake.query && client.handshake.query.token)`
- Browsers: `auth: { token: cfg.authToken }` where `cfg.authToken` is the user's JWT access token from login
- Backend verifies JWT via `this.jwtService.verifyAsync(token, { secret })` (line 154)
**Expected behavior:** Correct — Socket.IO uses JWT auth via `handshake.auth.token`.
**Verdict:** PASS

### Finding E-4: Socket.IO participant room events match backend contract
**ID:** E-4  
**File:** `tools/stage2-2-harness/publisher.html`, lines 70-95  
**File:** `tools/stage2-2-harness/viewer.html`, lines 70-95  
**File:** `backend/src/live/live.gateway.ts`, lines 234-358  
**Actual behavior:**
- Client emits `participant:room.join` with `{ sessionId }` (browser line 61/62)
- Backend `handleParticipantRoomJoin` (lines 234-261): verifies session, joins room, emits `participant:snapshot` with `{ sessionId, participants, activeParticipantCount, maxVideoParticipants, serverTime }`
- Browser listens for all 7 participant events + `live.error`
**Expected behavior:** All 7 participant events (`participant:joined`, `participant:left`, `participant:updated`, `participant:media-state`, `participant:role-changed`, `participant:capacity-reached`, `live.error`) plus `participant:snapshot` are correctly implemented.
**Verdict:** PASS

---

## F. Browser Cleanup

### Finding F-1: `__harnessStop` not invoked before process kill
**ID:** F-1  
**File:** `tools/stage2-2-harness/run-3-browser.mjs`, lines 454-461  
**File:** `tools/stage2-2-harness/publisher.html`, lines 14-19  
**File:** `tools/stage2-2-harness/viewer.html`, lines 15-19  
**Actual behavior:**
- `finally` block (lines 454-461) kills browser processes with `proc.kill()` but never calls `window.__harnessStop()`
- `__harnessStop` would send DELETE to resource URL (WHIP/WHEP), close `RTCPeerConnection`, stop media tracks, disconnect Socket.IO
- Process termination implicitly closes TCP/WebSocket connections but does NOT send the WHIP/WHEP resource DELETE request to MediaMTX, so the MediaMTX path may linger until timeout
**Expected behavior:** The harness should invoke `__harnessStop` in each browser before killing the process, to explicitly release WHIP/WHEP resources and peer connections.
**Verdict:** PARTIAL  
**Required correction:** Before `proc.kill()`, navigate each browser to a cleanup URL or use Chrome DevTools Protocol to invoke `__harnessStop()`, then wait briefly before killing the process.

---

## G. Final PASS Criteria

### Finding G-1: PASS calculation uses aggregate socketIo check, not per-role verification
**ID:** G-1  
**File:** `tools/stage2-2-harness/run-3-browser.mjs`, lines 432-439  
**Actual behavior:**
```javascript
const socketIoGatesPassed = evidence.socketIo?.snapshotCount >= 3
const ok = wasLive && ended && fatalErrors.length === 0 && socketIoGatesPassed
```
- Only checks `snapshotCount >= 3` (aggregate count across all roles)
- `socketGates` object (lines 279-283) tracks per-role `connected`/`roomJoined`/`snapshotReceived` but is never consulted in the PASS calculation
- `evidence.socketIo` stores the gate objects but only `snapshotCount` is checked
- `wasLive` checks for `'LIVE'` or `'ACTIVE'` — `'ACTIVE'` is not a valid `LiveSessionStatus` (valid: CREATED, PREPARING, PUBLISHING, LIVE, INTERRUPTED, ENDING, ENDED, FAILED, CANCELLED)
**Expected behavior:** PASS should require all three roles to independently pass all Socket.IO gates (connected + roomJoined + snapshotReceived for each role). `'ACTIVE'` should be removed as it is not a valid status.
**Verdict:** PARTIAL  
**Required correction:** Change PASS check to verify each role's `socketGates` object has all three flags true. Remove `'ACTIVE'` from the `wasLive` check.

### Finding G-2: Fatal errors filter may miss non-exception failures
**ID:** G-2  
**File:** `tools/stage2-2-harness/run-3-browser.mjs`, lines 435, 442  
**Actual behavior:** `fatalErrors = evidence.errors.filter(e => e.type !== 'note')` — `evidence.errors` only captures exceptions from the `catch` block (line 442). Silent failures (e.g., timeout in `waitFor` that returns `{ok: false}` without throwing) are not recorded in `evidence.errors`.
**Expected behavior:** All failure modes (timeouts, missing events, assertion failures) should contribute to the fatal error count.
**Verdict:** PARTIAL  
**Required correction:** Ensure all failure paths push to `evidence.errors` before the PASS calculation.

---

## Summary of Critical Findings

| Finding ID | Severity | Description |
|------------|----------|-------------|
| A-1 | FAIL | Session ID redacted in stored results before comparison — snapshot session ID check always fails |
| B-1 | FAIL | `participant_room_join_emitted` event never logged by browsers — roomJoined gate always false |
| A-2 | PARTIAL | `roomJoined` and `snapshotReceived` are duplicate flags (semantically correct but redundant) |
| C-1 | PARTIAL | `sanitizeError` leaks raw exception messages |
| C-2 | PARTIAL | `api()` returns raw response body text |
| C-3 | PARTIAL | Inconsistent `sessionId` redaction between `sanitizeStep` and `sanitizePayload` |
| C-4 | PARTIAL | Browser page logs display un-sanitized data |
| D-1 | PASS | All SecureStrings disposed in finally on all exit paths |
| D-2 | PASS | No credentials or tokens printed or persisted |
| D-3 | PASS | Duplicate registration aborts without login fallback |
| D-4 | PASS | Response parser matches actual backend contract |
| D-5 | PASS | No password leakage in error output |
| D-6 | PASS | Partial registration reported without automatic deletion |
| D-7 | PASS | SecureString memory limitations honestly documented |
| E-1 | PASS | LIVE lifecycle order matches backend contract |
| E-2 | PASS | WHEP read authorization requires no MediaMTX token (intentional) |
| E-3 | PASS | Socket.IO auth uses `handshake.auth.token` with JWT |
| E-4 | PASS | Socket.IO participant room events match backend contract |
| F-1 | PARTIAL | `__harnessStop` not invoked before process kill |
| G-1 | PARTIAL | PASS uses aggregate socketIo check, not per-role; `'ACTIVE'` is not a valid status |
| G-2 | PARTIAL | Silent failures not captured in fatal error count |

---

## Verdict

**NOT APPROVED — CORRECTIONS REQUIRED**

The two FAIL findings (A-1 and B-1) are critical and interrelated:

- **A-1**: `sessionId` is redacted by `sanitizePayload` in `harness-server.mjs` before `run-3-browser.mjs` can compare it against the expected session ID. The comparison `entry.sessionId !== sessionId` will always be true (comparing `'[redacted]'` against a UUID), causing `'snapshot session ID mismatch'` to always be thrown.

- **B-1**: The browser code never logs `participant_room_join_emitted`, but `run-3-browser.mjs` checks for this event as the `roomJoined` gate condition. This gate will always be false.

Together, these mean the Socket.IO gate verification (`waitFor` at line 285) will always fail, throwing `'socket.io gates not all satisfied'` at line 296. The harness will **never reach the PASS calculation** — it will always exit with code 1.

**Required corrections before approval:**
1. Fix A-1: Remove `sessionId` from `SENSITIVE_KEYS` in `harness-server.mjs` (or compare session IDs before sanitization), since sessionId is a public identifier needed for verification.
2. Fix B-1: Add `log({event: 'participant_room_join_emitted', sessionId: cfg.sessionId})` after `socket.emit('participant:room.join', ...)` in both `publisher.html` and `viewer.html`, OR remove the `roomJoined` check from `run-3-browser.mjs`.
3. Address PARTIAL findings C-1, C-2, C-3, C-4, F-1, G-1, G-2 as appropriate.

Even after these corrections, this audit only approves the source for **account setup preflight review** — it does not authorize browser execution or full Phase 2C.7 verification.
