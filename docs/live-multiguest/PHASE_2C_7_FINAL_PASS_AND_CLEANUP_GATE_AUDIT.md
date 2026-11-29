# TIKNP LIVE Phase 2C.7 — Final PASS and Cleanup Gate Audit

**Date:** 2026-11-27  
**Mode:** READ-ONLY audit. No files modified. No harness executed.  
**Project root:** `C:\Users\Bishal\OneDrive\Desktop\Projects\TikNP`  
**Scope:** Verify cleanup is mandatory in PASS, snapshot field names match backend contract, CDP cleanup is correct, and PASS calculation is complete.

---

## Finding 1 — Cleanup is NOT a mandatory PASS condition

**ID:** FINDING-1  
**File:** `tools/stage2-2-harness/run-3-browser.mjs`, lines 508-509  
**File:** `tools/stage2-2-harness/run-3-browser.mjs`, lines 533-556  

**Actual behavior:**
- Line 509: `const ok = wasLive && ended && fatalErrors.length === 0 && allSocketGatesPass`
- `browserCleanup` is stored at line 554 (`evidence.browserCleanup = cleanupResults`) but is NEVER referenced in the PASS calculation at line 509.
- A browser can have `cleanupResults[role] = { ok: false, reason: 'cdp_timeout' }` and the harness can still report PASS.
- Cleanup is attempted independently for each role (lines 536-553 iterate all roles in `procs`), but failures do not affect PASS.

**Expected behavior:** Cleanup must be mandatory. All three roles must have `browserCleanup[role].ok === true` for PASS. A failed or unverified cleanup must prevent PASS.

**Verdict: FAIL**  
**Required correction:** Add `allCleanupPass` check to the PASS calculation:
```javascript
const allCleanupPass = Object.values(cleanupResults).every(r => r.ok === true)
const ok = wasLive && ended && fatalErrors.length === 0 && allSocketGatesPass && allCleanupPass
```

---

## Finding 2 — Snapshot field name transformation (browser renames backend field)

**ID:** FINDING-2  
**File:** `backend/src/live/live.gateway.ts`, lines 250-257  
**File:** `backend/src/live/services/live-participant.service.ts`, lines 90-104  
**File:** `tools/stage2-2-harness/publisher.html`, line 89  
**File:** `tools/stage2-2-harness/viewer.html`, line 90  
**File:** `tools/stage2-2-harness/run-3-browser.mjs`, lines 362-364  

**Actual behavior:**
- Backend `handleParticipantRoomJoin` (live.gateway.ts lines 250-257) emits `participant:snapshot` with field `activeParticipantCount`:
  ```javascript
  client.emit('participant:snapshot', {
    sessionId: data.sessionId,
    participants: snapshot.participants,
    activeParticipantCount: snapshot.activeParticipantCount,
    maxVideoParticipants: snapshot.maxVideoParticipants,
    serverTime: snapshot.serverTime,
  })
  ```
- Backend `getSnapshot()` (live-participant.service.ts lines 90-104) returns `activeParticipantCount: participants.length`.
- Browser `snapshot` handler (publisher.html line 89, viewer.html line 90) RENAMES the field:
  ```javascript
  log({event:'snapshot_received', sessionId: data?.sessionId, participantCount: data?.activeParticipantCount, ...})
  ```
  The browser extracts `data?.activeParticipantCount` and logs it under the key `participantCount`.
- Harness validation (run-3-browser.mjs line 362) checks `entry.participantCount` — the renamed field, not the backend's actual field name.

**Expected behavior:** The harness should validate against the backend's actual contract field names, or at minimum document the transformation. The current approach works because the browser performs the rename, but if the backend stops sending `activeParticipantCount`, `participantCount` becomes `undefined` and the harness correctly rejects it. The harness does NOT validate `activeParticipantCount` directly — it validates what the browser logged.

**Verdict: PARTIAL**  
**Required correction:** Either (a) document the field name transformation explicitly in code comments, or (b) validate `activeParticipantCount` in the snapshot handler before renaming. Current behavior correctly rejects missing/undefined values but does not validate the backend's actual field name at the harness level.

---

## Finding 3 — CDP cleanup can report success when `__harnessStop` is missing

**ID:** FINDING-3  
**File:** `tools/stage2-2-harness/run-3-browser.mjs`, lines 179-223  

**Actual behavior:**
- Line 199: `expression: '(window.__harnessStop && window.__harnessStop()) || true'` — The `|| true` fallback means if `window.__harnessStop` is `undefined`, the expression evaluates to `true`, and the CDP call resolves successfully.
- Line 210: `resolve({ ok: true, reason: 'cdp_invoked' })` — Reports success regardless of whether `__harnessStop` actually existed or ran. The CDP request being sent is treated as success.
- No check that `window.__harnessStop` is a function before invocation.
- No distinction between "CDP connected and function called" vs "CDP connected but function missing."

**Expected behavior:** CDP cleanup should report `ok: false` when `window.__harnessStop` is missing or not a function. A successful CDP connection alone is not cleanup success. The expression should be:
```javascript
expression: '(typeof window.__harnessStop === "function" ? window.__harnessStop() : Promise.reject(new Error("__harnessStop missing")))'
```

**Verdict: FAIL**  
**Required correction:** Replace the `|| true` fallback with an explicit check that `window.__harnessStop` is a function, and reject if missing.

---

## Finding 4 — Final PASS calculation is incomplete

**ID:** FINDING-4  
**File:** `tools/stage2-2-harness/run-3-browser.mjs`, lines 386-395, 447-470, 489-518  

**Actual behavior:**

| Condition | Checked? | How |
|-----------|----------|-----|
| Session creation | PASS (throws) | Line 282: `if (!create.ok) throw` |
| Session preparation | PASS (throws) | Line 295: `if (!prep.ok) throw` |
| WHIP publishing | PASS (throws) | Line 382: `waitFor` throws on timeout/failure |
| Backend LIVE confirmation | PASS (throws) | Line 389: `if (!verifyPub.ok) throw`; line 391: checks status === 'LIVE' |
| 3 Socket.IO connections + snapshots | PASS (throws) | Lines 335-346: `waitFor` throws if gates not satisfied |
| Snapshot session ID match | PASS (throws) | Lines 357-359: throws on mismatch |
| Snapshot structure | PASS (throws) | Lines 362-364: throws if `participantCount`/`maxVideoParticipants` undefined |
| Guest WHEP playback | PASS (throws) | Lines 412-428: `waitFor` throws on timeout/failure |
| Guest leave | PARTIAL (logs only) | Lines 448-456: logs result, does NOT throw on failure |
| Session termination | PARTIAL (logs only) | Lines 461-470: logs result, does NOT throw on failure |
| Database state (LIVE after join) | PASS | Line 489: `wasLive` check |
| Database state (ENDED after end) | PASS | Line 490: `ended` check |
| Browser cleanup (all 3 roles) | FAIL (not in PASS) | Line 509: `browserCleanup` not referenced |
| Redis checks | PARTIAL (stored, not checked) | Line 477: `evidence.redis.afterEnd` stored but not in PASS calc |
| Fatal errors | PASS | Line 508: `fatalErrors.length === 0` |

**Critical gaps:**
1. Guest leave failure (line 449) does not throw — `leave1.ok` could be false and execution continues.
2. Session end failure (line 461) does not throw — `end.ok` could be false and execution continues.
3. Browser cleanup not in PASS calculation (FINDING-1).
4. Redis state not checked in PASS — `evidence.redis.afterEnd` is stored but never validated.

**Expected behavior:** PASS must require all mandatory conditions. Failed leave, failed end, failed cleanup, or invalid Redis state must prevent PASS.

**Verdict: FAIL**  
**Required correction:** 
1. Add `if (!leave1.ok) throw new Error('guest1 leave failed')` and `if (!leave2.ok) throw new Error('guest2 leave failed')` after leave calls.
2. Add `if (!end.ok) throw new Error('session end failed')` after end call.
3. Add `allCleanupPass` to PASS calculation (see FINDING-1).
4. Either add Redis state validation to PASS or mark Redis as NOT TESTED in the report.

---

## Audit Summary

| Finding | ID | File | Line(s) | Verdict |
|---------|----|------|---------|---------|
| Cleanup not mandatory in PASS | FINDING-1 | `run-3-browser.mjs` | 508-509, 533-556 | FAIL |
| Snapshot field name transformation | FINDING-2 | `live.gateway.ts`, `publisher.html`, `viewer.html`, `run-3-browser.mjs` | 250-257, 89, 90, 362-364 | PARTIAL |
| CDP reports success when `__harnessStop` missing | FINDING-3 | `run-3-browser.mjs` | 179-223, 199 | FAIL |
| PASS calculation incomplete | FINDING-4 | `run-3-browser.mjs` | 386-395, 447-470, 489-518 | FAIL |

---

## Verdict

**NOT APPROVED — CORRECTIONS REQUIRED**

Three FAIL findings and one PARTIAL finding prevent approval:

1. **FINDING-1 (FAIL):** Browser cleanup is not a mandatory PASS condition. A browser can fail `__harnessStop()` while the harness still reports PASS.
2. **FINDING-3 (FAIL):** `cdpInvokeHarnessStop()` uses `|| true` fallback, reporting success when `window.__harnessStop` is missing.
3. **FINDING-4 (FAIL):** Guest leave and session end failures do not throw; Redis state is not validated in PASS calculation.
4. **FINDING-2 (PARTIAL):** Snapshot field name `activeParticipantCount` is renamed to `participantCount` in the browser log; the harness validates the renamed field, not the backend's actual contract field name.

**Required corrections before resubmission:**
1. Add `allCleanupPass` (all three roles `browserCleanup[role].ok === true`) to the PASS calculation.
2. Fix `cdpInvokeHarnessStop()` to reject when `window.__harnessStop` is not a function (remove `|| true` fallback).
3. Add throw-on-failure for guest leave and session end API calls.
4. Either validate Redis state in PASS or explicitly mark it NOT TESTED.
5. Document the snapshot field name transformation or validate `activeParticipantCount` directly.

Even after corrections, this approves only for **account setup preflight review** — not for browser execution or full Phase 2C.7 verification.
