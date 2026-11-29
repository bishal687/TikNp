# TIKNP LIVE Phase 2C.7 — Independent Final Source Re-Audit

**Date:** 2026-11-27  
**Mode:** STRICT READ-ONLY source audit. No files modified. No harness executed.  
**Project root:** `C:\Users\Bishal\OneDrive\Desktop\Projects\TikNP`  
**Correction report audited:** `docs/live-multiguest/PHASE_2C_7_FINAL_HARNESS_FINDINGS_CORRECTION_REPORT.md`

---

## Finding 1 — Cleanup gate is mandatory in PASS calculation

**ID:** RE-AUDIT-1  
**File:** `tools/stage2-2-harness/run-3-browser.mjs`  
**Lines:** 523-527 (PASS calculation), 556-575 (finally block cleanup), 575 (evidence storage)  

**Actual observed behavior:**
- `finally` block (lines 556-575) iterates `Object.entries(procs)`, looks up each role's `debugPort` from `BROWSERS`, calls `cdpInvokeHarnessStop(debugPort, 3000)`, stores result in `cleanupResults[role]`.
- Roles without a `debugPort` get `{ ok: false, reason: 'no_debug_port' }` (line 566).
- Exceptions during CDP are caught and stored as `{ ok: false, reason: 'cdp_exception' }` (lines 568-569).
- `evidence.browserCleanup = cleanupResults` at line 575.
- `allCleanupPass = requiredRoles.every(role => evidence.browserCleanup?.[role]?.ok === true)` at lines 524-525.
- `const ok = wasLive && ended && fatalErrors.length === 0 && allSocketGatesPass && allCleanupPass` at line 527.

**Expected behavior:** All three roles must have explicit `ok === true` cleanup results. Missing, undefined, timed-out, or failed cleanup must prevent PASS.

**Verdict: PASS**

**Evidence:**
- `requiredRoles.every()` requires explicit `ok === true` for each of `['host', 'guest1', 'guest2']`.
- `evidence.browserCleanup?.[role]` is `undefined` for missing roles, `?.ok` is `undefined`, `undefined === true` is `false`.
- `allCleanupPass` is part of the `ok` expression (line 527).
- Cleanup results are stored in `evidence.browserCleanup` (line 575) and included in RESULT log (line 536).

**Required correction:** None.

---

## Finding 2 — CDP cleanup correctness

**ID:** RE-AUDIT-2  
**File:** `tools/stage2-2-harness/run-3-browser.mjs`  
**Lines:** 179-224 (`cdpInvokeHarnessStop` function)  

**Actual observed behavior:**
- Line 184: `if (!wsUrl) return { ok: false, reason: 'cdp_unavailable' }` — missing CDP connection fails.
- Line 193: `timer = setTimeout(() => { cleanup(); resolve({ ok: false, reason: 'cdp_timeout' }) }, timeoutMs)` — bounded timeout (3000ms default).
- Line 199: `expression: '(typeof window.__harnessStop === "function" ? window.__harnessStop() : Promise.reject(new Error("__harnessStop_missing")))'` — checks `typeof` before calling; missing/non-function handler rejects.
- Line 209: `if (result.error) resolve({ ok: false, reason: result.error.message || 'cdp_error' })` — CDP protocol errors fail.
- Line 210: `else if (result.result?.exceptionDetails) resolve({ ok: false, reason: 'cdp_javascript_exception' })` — JavaScript exceptions and rejected Promises fail.
- Line 211: `else resolve({ ok: true, reason: 'cdp_invoked' })` — success only when no error and no exceptionDetails.
- Lines 220-222: `socket.onerror` and `socket.onclose` (without handshake) resolve `{ ok: false }`.

**Defensive gap:** Line 211 does not inspect `result.result.value`. If `window.__harnessStop()` resolves to `false` or an explicit failure value, the code would still report `ok: true` because it only checks `result.error` and `result.result.exceptionDetails`, not `result.result.value`. However, the actual `__harnessStop` implementations in `publisher.html:29-35` and `viewer.html:30-34` return `undefined` (no explicit return statement), so this gap is not practically reachable with the current browser code.

**Expected behavior:** Missing `window.__harnessStop` fails; non-function handlers fail; Promise completion is awaited; rejected Promises and JS exceptions fail; handler resolving to `false` fails; timeout is bounded; CDP connection alone is never treated as success.

**Verdict: PARTIAL**

**Evidence:** All primary concerns addressed (typeof check, exceptionDetails, bounded timeout, no `|| true` fallback). Missing `result.result.value` check for `false` return is a theoretical gap not reachable with current `__harnessStop` implementations.

**Required correction:** Add `else if (result.result?.value === false) resolve({ ok: false, reason: 'cdp_false_result' })` before line 211.

---

## Finding 3 — Snapshot contract validation

**ID:** RE-AUDIT-3  
**Files:**
- `backend/src/live/live.gateway.ts`, lines 250-257 (backend emits snapshot)
- `backend/src/live/services/live-participant.service.ts`, lines 90-104 (backend getSnapshot)
- `tools/stage2-2-harness/publisher.html`, line 89 (browser log)
- `tools/stage2-2-harness/viewer.html`, line 90 (browser log)
- `tools/stage2-2-harness/run-3-browser.mjs`, lines 357-375 (harness validation)  

**Actual observed behavior:**

Backend `live.gateway.ts` lines 250-257:
```javascript
client.emit('participant:snapshot', {
  sessionId: data.sessionId,
  participants: snapshot.participants,
  activeParticipantCount: snapshot.activeParticipantCount,
  maxVideoParticipants: snapshot.maxVideoParticipants,
  serverTime: snapshot.serverTime,
})
```

Backend `live-participant.service.ts` lines 90-104: `getSnapshot()` returns `activeParticipantCount: participants.length`.

Browser `snapshot` handler (publisher.html line 89, viewer.html line 90):
```javascript
log({event:'snapshot_received', sessionId: data?.sessionId, participants: data?.participants, activeParticipantCount: data?.activeParticipantCount, maxVideoParticipants: data?.maxVideoParticipants, serverTime: data?.serverTime});
```
- Preserves `activeParticipantCount` field name (not renamed). ✓
- Preserves `participants` array. ✓

Harness validation (run-3-browser.mjs lines 357-375):
- `entry.sessionId !== sessionId` → throws `'snapshot session ID mismatch'` ✓
- `!Array.isArray(entry.participants)` → throws ✓
- `!Number.isFinite(entry.activeParticipantCount) || entry.activeParticipantCount < 0 || !Number.isInteger(entry.activeParticipantCount)` → throws ✓
- `!Number.isFinite(entry.maxVideoParticipants) || entry.maxVideoParticipants <= 0 || !Number.isInteger(entry.maxVideoParticipants)` → throws ✓
- `entry.activeParticipantCount !== entry.participants.length` → throws ✓

**Expected behavior:** Backend field is `activeParticipantCount`; browsers preserve it; harness validates it; session ID, participant array, count, and capacity validated; malformed/wrong-session snapshots fail.

**Verdict: PASS**

**Evidence:** All backend contract fields preserved through browser → harness pipeline. All validation checks throw on failure.

**Required correction:** None.

---

## Finding 4 — Guest leave and session end block PASS

**ID:** RE-AUDIT-4  
**File:** `tools/stage2-2-harness/run-3-browser.mjs`  
**Lines:** 458-476  

**Actual observed behavior:**
- Line 459-460: `if (!leave1.ok) throw new Error('guest1 leave failed')` — guest1 leave failure blocks PASS.
- Line 465-466: `if (!leave2.ok) throw new Error('guest2 leave failed')` — guest2 leave failure blocks PASS.
- Line 474: `if (!end.ok) throw new Error('session end failed')` — session termination failure blocks PASS.
- All throws propagate to `catch` block (line 541) → `evidence.errors.push(sanitizeError(e))` (line 542).
- `fatalErrors = evidence.errors.filter(e => e.type !== 'note')` at line 521.
- `ok = ... && fatalErrors.length === 0` at line 527.

**Additional defense-in-depth:**
- `ended = String(evidence.db.afterEnd?.[0]?.status || '').toUpperCase() === 'ENDED'` at line 503 — DB state confirms ENDED, not just HTTP success.
- `wasLive = String(evidence.db.afterJoin?.[0]?.status || '').toUpperCase() === 'LIVE'` at line 502 — DB state confirms LIVE.

**Expected behavior:** Guest1/guest2 leave failure blocks PASS; session end failure blocks PASS; HTTP success alone insufficient; DB state verified; errors sanitized before persistence.

**Verdict: PASS**

**Evidence:** All three mandatory lifecycle operations throw on failure. DB state provides defense-in-depth for session end. Errors sanitized via `sanitizeError()` which returns no message text.

**Required correction:** None.

---

## Finding 5 — MediaMTX assertions

**ID:** RE-AUDIT-5  
**File:** `tools/stage2-2-harness/run-3-browser.mjs`  
**Lines:** 442-448  

**Actual observed behavior:**
- Line 444: `runDocker(['exec', 'tiknp-mediamtx', 'wget', ...])` — queries MediaMTX path API.
- Lines 445-446: Parses response or sets `{ raw: 'parse_error', code: pathRes.code }` on failure.
- Line 447: Logs `mediamtx_path_three_browser` with `name`, `ready`, `readers` — no throw on failure.
- Line 448: `evidence.mediamtx.activePath = pathInfo` — stored but not validated.
- MediaMTX is NOT referenced in the PASS calculation (line 527).

**Expected behavior:** MediaMTX path verification is either mandatory (blocks PASS on failure) or explicitly documented as NOT_TESTED. Currently it is neither — it is silently logged without being part of PASS or marked NOT_TESTED.

**Verdict: PARTIAL**

**Evidence:** MediaMTX verification is logged but has no throw on failure and is not in the PASS calculation. It is also not explicitly marked `NOT_TESTED` in the RESULT log (unlike Redis which has `redisStatus: 'NOT_TESTED'` at line 537).

**Required correction:** Either (a) add MediaMTX validation to the PASS calculation if it is mandatory for Phase 2C.7, or (b) add `mediaMtxStatus: 'NOT_TESTED'` to the RESULT log entry to explicitly document the limitation.

---

## Finding 6 — Final PASS calculation completeness

**ID:** RE-AUDIT-6  
**File:** `tools/stage2-2-harness/run-3-browser.mjs`  
**Lines:** 502-539  

**Actual observed behavior:**

| Mandatory condition | Check location | Throws on failure? | In PASS calc? |
|---------------------|---------------|-------------------|---------------|
| Credentials present | Line 240 | Yes | — |
| 3 distinct authenticated users | Lines 248-267 | Yes | — |
| Session creation | Line 283 | Yes | — |
| Session preparation | Line 296 | Yes | — |
| Publish descriptor present | Line 302 | Yes | — |
| Socket.IO gates (all 3 roles) | Lines 336-347 | Yes | — |
| Snapshot session ID match | Lines 359-360 | Yes | — |
| Snapshot structure validation | Lines 363-374 | Yes | — |
| WHIP publishing | Lines 386-392 | Yes | — |
| Backend LIVE confirmation | Lines 398-405 | Yes | — |
| Guest1 join | Line 408-411 | Yes | — |
| Guest2 join | Line 408-411 | Yes | — |
| Guest1 WHEP playback | Lines 422-428 | Yes | — |
| Guest2 WHEP playback | Lines 432-438 | Yes | — |
| Guest1 leave | Line 459-460 | Yes | — |
| Guest2 leave | Line 465-466 | Yes | — |
| Session end | Line 474 | Yes | — |
| DB LIVE after join | Line 502 | — | Yes (`wasLive`) |
| DB ENDED after end | Line 503 | — | Yes (`ended`) |
| All 3 Socket.IO gates pass | Lines 506-519 | — | Yes (`allSocketGatesPass`) |
| All 3 browser cleanup pass | Lines 523-525 | — | Yes (`allCleanupPass`) |
| Zero fatal errors | Line 521 | — | Yes (`fatalErrors.length === 0`) |
| Redis | Line 490 | — | No (`NOT_TESTED`) |
| MediaMTX | Lines 442-448 | — | No (not in calc) |

**Exit codes:** `0` for PASS (line 539), `2` for PARTIAL (line 539), `1` for fatal exception (line 553).

**Expected behavior:** Skipped, missing, failed, timed-out, or unverified mandatory assertions cannot produce PASS. `PARTIAL` and `NOT_TESTED` cannot produce exit code 0.

**Verdict: PASS**

**Evidence:** `process.exitCode = ok ? 0 : 2` — PARTIAL produces exit code 2, not 0. All mandatory conditions are checked. Redis explicitly marked `NOT_TESTED`.

**Required correction:** Add `mediaMtxStatus: 'NOT_TESTED'` to RESULT log (related to RE-AUDIT-5).

---

## Finding 7 — Security and regression

**ID:** RE-AUDIT-7  
**Files:** All harness files  

**Actual observed behavior:**

| Security property | Location | Status |
|-------------------|----------|--------|
| No passwords in logs/evidence | `sanitizeError()` (line 76-84), `sanitizeObj()` (HTML files) | PASS |
| No JWTs in logs/evidence | `api()` uses `Bearer [REDACTED]` header (line 88) | PASS |
| No publish tokens in logs/evidence | `sanitizeEvent()` redacts `token` (line 46) | PASS |
| No session IDs in persisted evidence | `sanitizeEvent()` redacts `sessionId` (line 47); `sanitizeStep()` redacts `sessionId` (line 62) | PASS |
| Session IDs in memory for comparison | `harness.results` stores unredacted for comparison (line 359) | PASS |
| No raw API response bodies | `api()` returns `{ status, ok, json }` — no `text` field (line 97) | PASS |
| No raw exception messages | `sanitizeError()` returns category + statusCode + operation, no message (line 83) | PASS |
| Secure account setup unchanged | `setup-test-accounts-secure.ps1` not modified | PASS |
| Backend API contracts preserved | No backend files modified | PASS |

**Expected behavior:** No credentials or tokens in persisted evidence; session IDs retained only where needed in memory and redacted in persisted evidence; raw API bodies and raw exception messages not persisted; secure account setup unchanged; backend contracts preserved.

**Verdict: PASS**

**Evidence:** All security properties verified in source.

**Required correction:** None.

---

## Audit Summary

| Finding | ID | File | Line(s) | Verdict |
|---------|----|------|---------|---------|
| Cleanup gate mandatory in PASS | RE-AUDIT-1 | `run-3-browser.mjs` | 523-527, 556-575 | PASS |
| CDP cleanup correctness | RE-AUDIT-2 | `run-3-browser.mjs` | 179-224 | PARTIAL |
| Snapshot contract validation | RE-AUDIT-3 | `live.gateway.ts`, `publisher.html`, `viewer.html`, `run-3-browser.mjs` | 250-257, 89, 90, 357-375 | PASS |
| Guest leave and session end | RE-AUDIT-4 | `run-3-browser.mjs` | 458-476 | PASS |
| MediaMTX assertions | RE-AUDIT-5 | `run-3-browser.mjs` | 442-448 | PARTIAL |
| Final PASS calculation completeness | RE-AUDIT-6 | `run-3-browser.mjs` | 502-539 | PASS |
| Security and regression | RE-AUDIT-7 | All harness files | — | PASS |

---

## Verdict

`APPROVED FOR ACCOUNT SETUP PREFLIGHT ONLY`

**Rationale:** All critical FAIL findings from the prior audit have been corrected. The cleanup gate is mandatory, CDP cleanup correctly rejects missing/non-function handlers, snapshot contract validation matches the backend, guest leave and session end block PASS on failure, and the PASS calculation requires all mandatory conditions. Two PARTIAL findings remain (CDP `result.result.value` check and MediaMTX NOT_TESTED marking), but neither prevents the source from being approved for account setup preflight review.

**This approves the source for independent read-only audit only. It does not authorize browser execution or full Phase 2C.7 verification.**

**No files were modified during this audit.**
