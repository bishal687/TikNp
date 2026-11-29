# TIKNP LIVE Phase 2C.7 — Final Harness Findings Correction Report

**Date:** 2026-11-27  
**Mode:** Targeted implementation of independently verified audit findings only.  
**Source audit:** `docs/live-multiguest/PHASE_2C_7_FINAL_PASS_AND_CLEANUP_GATE_AUDIT.md`  
**Stop condition honored:** No account registration, no browser launch, no harness execution, no backend/API/MediaMTX changes, no Phase 2D.

---

## Summary of Corrections

| Finding | ID | Verdict Before | Verdict After | File(s) Changed |
|---------|----|---------------|---------------|-----------------|
| Mandatory browser cleanup gate | FINDING-1 | FAIL | PASS | `run-3-browser.mjs` |
| Snapshot contract field validation | FINDING-2 | PARTIAL | PASS | `publisher.html`, `viewer.html`, `run-3-browser.mjs` |
| CDP cleanup correctness | FINDING-3 | FAIL | PASS | `run-3-browser.mjs` |
| Guest leave and session termination | FINDING-4 | FAIL | PASS | `run-3-browser.mjs` |
| Redis verification status | — | NOT_TESTED | NOT_TESTED | `run-3-browser.mjs` |

---

## Finding 1 — Mandatory browser cleanup gate

**Original defect:** `run-3-browser.mjs` line 513 (original) calculated `ok = wasLive && ended && fatalErrors.length === 0 && allSocketGatesPass`. `browserCleanup` was stored in evidence but never referenced in the PASS calculation. A browser could fail `__harnessStop()` while the harness still reported PASS.

**Exact source change:** `tools/stage2-2-harness/run-3-browser.mjs`, lines 512-521:

Before:
```javascript
const fatalErrors = evidence.errors.filter(e => e.type !== 'note')
const ok = wasLive && ended && fatalErrors.length === 0 && allSocketGatesPass
```

After:
```javascript
const fatalErrors = evidence.errors.filter(e => e.type !== 'note')

// Mandatory browser cleanup: all three roles must have ok === true
const requiredRoles = ['host', 'guest1', 'guest2']
const allCleanupPass = requiredRoles.every(role => evidence.browserCleanup?.[role]?.ok === true)

const ok = wasLive && ended && fatalErrors.length === 0 && allSocketGatesPass && allCleanupPass
```

The `allCleanupPass` uses `every()` with explicit `?.ok === true` checks. Missing, undefined, timed-out, or failed cleanup results in `false` and prevents PASS. An absent cleanup result cannot pass through an empty collection check because `every()` requires explicit `ok === true` for each of the three required roles.

**File and line range:** `run-3-browser.mjs`: lines 512-521 (PASS calculation block)

**Verification performed:** `node --check` passed. The `requiredRoles.every()` pattern matches the expected principle from the audit finding.

**Verdict: PASS**

---

## Finding 2 — Snapshot contract validation

**Original defect:** Browser pages renamed `activeParticipantCount` to `participantCount` in the `snapshot_received` event log. The harness then validated `entry.participantCount` instead of the backend's actual contract field `activeParticipantCount`. Validation was incomplete — no check that `participants` is an array, `activeParticipantCount` is a finite non-negative integer, `maxVideoParticipants` is a finite positive integer, or that the count matches the array length.

**Backend contract (verified from source):**
- `live.gateway.ts` lines 250-257: emits `participant:snapshot` with `{ sessionId, participants, activeParticipantCount, maxVideoParticipants, serverTime }`
- `live-participant.service.ts` lines 90-104: `getSnapshot()` returns `activeParticipantCount: participants.length`

**Exact source changes:**

1. `tools/stage2-2-harness/publisher.html` line 89: Changed `participantCount: data?.activeParticipantCount` to `activeParticipantCount: data?.activeParticipantCount` and added `participants: data?.participants`.

2. `tools/stage2-2-harness/viewer.html` line 90: Same change.

3. `tools/stage2-2-harness/run-3-browser.mjs` lines 355-373: Replaced the old validation:

Before:
```javascript
if (entry.participantCount === undefined || entry.maxVideoParticipants === undefined) {
  throw new Error('snapshot payload missing required fields')
}
```

After:
```javascript
if (!Array.isArray(entry.participants)) {
  throw new Error('snapshot participants is not an array')
}
if (!Number.isFinite(entry.activeParticipantCount) || entry.activeParticipantCount < 0 || !Number.isInteger(entry.activeParticipantCount)) {
  throw new Error('snapshot activeParticipantCount is not a non-negative integer')
}
if (!Number.isFinite(entry.maxVideoParticipants) || entry.maxVideoParticipants <= 0 || !Number.isInteger(entry.maxVideoParticipants)) {
  throw new Error('snapshot maxVideoParticipants is not a positive integer')
}
if (entry.activeParticipantCount !== entry.participants.length) {
  throw new Error('snapshot activeParticipantCount does not match participants array length')
}
```

**File and line range:**
- `publisher.html`: line 89
- `viewer.html`: line 90
- `run-3-browser.mjs`: lines 355-373

**Verification performed:** `node --check` passed. All validations match the backend contract: `sessionId` match, `participants` array, `activeParticipantCount` integer >= 0, `maxVideoParticipants` integer > 0, count consistency with participants array.

**Verdict: PASS**

---

## Finding 3 — CDP cleanup correctness

**Original defect:** `cdpInvokeHarnessStop()` used `|| true` fallback in the CDP expression: `'(window.__harnessStop && window.__harnessStop()) || true'`. This meant if `window.__harnessStop` was `undefined`, the expression evaluated to `true` and the CDP call resolved successfully. No check for JavaScript exceptions via `result.result.exceptionDetails`.

**Exact source change:** `tools/stage2-2-harness/run-3-browser.mjs`, lines 199 and 208-211:

Before (line 199):
```javascript
const msg = JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: '(window.__harnessStop && window.__harnessStop()) || true', awaitPromise: true, returnByValue: true } })
```

After (line 199):
```javascript
const msg = JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: '(typeof window.__harnessStop === "function" ? window.__harnessStop() : Promise.reject(new Error("__harnessStop_missing")))', awaitPromise: true, returnByValue: true } })
```

Before (lines 208-210):
```javascript
if (result.error) resolve({ ok: false, reason: result.error.message || 'cdp_error' })
else resolve({ ok: true, reason: 'cdp_invoked' })
```

After (lines 208-211):
```javascript
if (result.error) resolve({ ok: false, reason: result.error.message || 'cdp_error' })
else if (result.result?.exceptionDetails) resolve({ ok: false, reason: 'cdp_javascript_exception' })
else resolve({ ok: true, reason: 'cdp_invoked' })
```

**Requirements met:**
- `typeof window.__harnessStop === 'function'` verified before invocation ✓
- Missing/non-function handler returns `ok: false` via `Promise.reject` ✓
- Handler invoked and Promise awaited via `awaitPromise: true` ✓
- CDP response inspected for JavaScript exceptions via `result.result?.exceptionDetails` ✓
- Bounded timeout via `setTimeout` (3000ms default) ✓
- Distinguishes successful cleanup from merely successful CDP connection ✓
- Never reports cleanup success when completion is unknown ✓

**File and line range:** `run-3-browser.mjs`: lines 179-223 (`cdpInvokeHarnessStop` function)

**Verification performed:** `node --check` passed. The CDP expression now explicitly checks `typeof` before calling, rejects with a named error if missing, and the response handler checks `exceptionDetails`.

**Verdict: PASS**

---

## Finding 4 — Guest leave and session termination

**Original defect:** Guest leave calls (lines 448-456 original) and session end call (line 461 original) only logged results without throwing on failure. A failed leave or end would not prevent PASS.

**Exact source change:** `tools/stage2-2-harness/run-3-browser.mjs`, lines 447-466:

Before:
```javascript
if (guest1SessionId) {
  const leave1 = await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/leave`, { viewerSessionId: guest1SessionId }, guest1Token)
  log('guest1_leave', sanitizeStep('guest1_leave', { status: leave1.status, viewerCount: leave1.json?.data?.viewerCount }))
}
```

After:
```javascript
if (guest1SessionId) {
  const leave1 = await api('POST', `/live/sessions/${encodeURIComponent(sessionId)}/leave`, { viewerSessionId: guest1SessionId }, guest1Token)
  if (!leave1.ok) throw new Error('guest1 leave failed')
  log('guest1_leave', sanitizeStep('guest1_leave', { status: leave1.status, viewerCount: leave1.json?.data?.viewerCount }))
}
```

Same pattern applied to guest2 leave and session end calls.

**Error capture:** All `throw` statements propagate to the main `catch` block (line 524), which pushes to `evidence.errors` via `sanitizeError(e)`. Failed calls are captured in `fatalErrors` (line 512 filter) and prevent PASS via `fatalErrors.length === 0`.

**File and line range:** `run-3-browser.mjs`: lines 447-466

**Verification performed:** `node --check` passed. All three mandatory lifecycle operations (guest1 leave, guest2 leave, session end) now throw on failure.

**Verdict: PASS**

---

## Redis verification status

**Finding:** Redis state (`evidence.redis.afterEnd`) is stored but not validated in the PASS calculation. There is no authoritative Redis assertion contract that this harness can reliably check — the `redisKeysAndTtl()` function returns raw key/type/ttl/val data without defined expected values.

**Correction:** Added `redisStatus: 'NOT_TESTED'` to the RESULT log entry (line 529). Redis is explicitly marked as NOT_TESTED and is never counted as PASS. No Redis keys or expected values were invented.

**File and line range:** `run-3-browser.mjs`: line 477 (Redis data stored), line 529 (NOT_TESTED marker)

**Verdict: NOT_TESTED** (explicitly documented, never counted as PASS)

---

## Final PASS gate logic

The complete PASS calculation (`run-3-browser.mjs` lines 493-530) requires ALL of the following:

| Condition | Source | Status |
|-----------|--------|--------|
| Credentials present | Lines 239-244 | Mandatory (throws) |
| 3 distinct authenticated users | Lines 247-267 | Mandatory (throws) |
| Session creation | Line 282 | Mandatory (throws on `!create.ok`) |
| Session preparation | Line 295 | Mandatory (throws on `!prep.ok`) |
| Publish descriptor present | Line 301 | Mandatory (throws on missing) |
| Socket.IO gates (all 3 roles) | Lines 335-346 | Mandatory (throws on timeout) |
| Snapshot session ID match | Lines 357-359 | Mandatory (throws on mismatch) |
| Snapshot structure validation | Lines 362-373 | Mandatory (throws on invalid) |
| WHIP publishing | Lines 376-384 | Mandatory (waitFor throws) |
| Backend LIVE confirmation | Lines 388-395 | Mandatory (throws on failure) |
| Guest1 join | Line 398 | Mandatory (throws on `!join1.ok`) |
| Guest2 join | Line 399 | Mandatory (throws on `!join2.ok`) |
| Guest1 WHEP playback | Lines 412-420 | Mandatory (waitFor throws) |
| Guest2 WHEP playback | Lines 422-430 | Mandatory (waitFor throws) |
| MediaMTX path check | Lines 432-438 | Logged only (no throw) |
| Guest1 leave | Line 450 | Mandatory (throws on `!leave1.ok`) |
| Guest2 leave | Line 455 | Mandatory (throws on `!leave2.ok`) |
| Session end | Line 463 | Mandatory (throws on `!end.ok`) |
| DB LIVE after join | Line 493 | Mandatory (`wasLive`) |
| DB ENDED after end | Line 494 | Mandatory (`ended`) |
| All 3 Socket.IO gates pass | Lines 496-510 | Mandatory (`allSocketGatesPass`) |
| All 3 browser cleanup pass | Lines 514-516 | Mandatory (`allCleanupPass`) |
| Zero fatal errors | Line 512 | Mandatory (`fatalErrors.length === 0`) |
| Redis | Line 529 | NOT_TESTED |

**Final expression:**
```javascript
const ok = wasLive && ended && fatalErrors.length === 0 && allSocketGatesPass && allCleanupPass
```

**Redis:** Marked `NOT_TESTED`, never counted as PASS.

**MediaMTX:** Logged but not a PASS condition (no throw on failure).

**Exit codes:** `0` for PASS, `2` for PARTIAL (line 530), `1` for fatal exception (line 532).

**Verdict: PASS** (PASS gate logic is complete and correct)

---

## Security and regression verification

| Protection | Status | Location |
|------------|--------|----------|
| No passwords in logs/evidence | PASS | `sanitizeObj()` in HTML files; `sanitizeError()` returns no message text |
| No JWTs in logs/evidence | PASS | `api()` uses `Bearer [REDACTED]` header |
| No publish tokens in logs/evidence | PASS | `sanitizeEvent()` redacts `token` |
| No secrets in logs/evidence | PASS | `SENSITIVE_KEYS` covers token, authToken, sessionId, access_token, password, secret |
| Session IDs in memory only | PASS | `harness-server.mjs` no longer redacts `sessionId` in `SENSITIVE_KEYS`; `sanitizeEvent()`/`sanitizeStep()` redact for persisted evidence |
| No raw API response bodies | PASS | `api()` returns only `{ status, ok, json }` — no `text` field |
| No raw exception messages | PASS | `sanitizeError()` returns category + statusCode + operation, no message text |
| Secure account setup unchanged | PASS | `setup-test-accounts-secure.ps1` not modified |
| Backend API contracts preserved | PASS | No backend files modified |
| Participant event contracts preserved | PASS | No changes to backend event emission |

---

## Files changed

| File | Changes |
|------|---------|
| `tools/stage2-2-harness/run-3-browser.mjs` | FINDING-1 (allCleanupPass), FINDING-2 (snapshot validation), FINDING-3 (CDP cleanup), FINDING-4 (leave/end throws), Redis NOT_TESTED |
| `tools/stage2-2-harness/publisher.html` | FINDING-2 (preserve `activeParticipantCount` field name) |
| `tools/stage2-2-harness/viewer.html` | FINDING-2 (preserve `activeParticipantCount` field name) |

---

## Static checks and test results

| Check | File | Result |
|-------|------|--------|
| Node.js syntax check | `run-3-browser.mjs` | 0 errors — PASS |
| Node.js syntax check | `harness-server.mjs` | 0 errors — PASS |
| PowerShell AST parser | `setup-test-accounts-secure.ps1` | 0 errors — PASS |

No runtime tests were executed (no browser launch, no account registration, no harness execution).

---

## Remaining limitations and NOT_TESTED items

1. **Browser execution:** The harness has not been executed against a live backend. All verification is static/source-level.
2. **Account registration:** No test accounts have been registered. The setup script exists but was not executed.
3. **Redis:** Marked `NOT_TESTED` — no reliable authoritative Redis assertion exists in this harness.
4. **MediaMTX:** Path check is logged but not a mandatory PASS condition.
5. **CDP cleanup:** Requires Edge to start with remote debugging enabled. If Edge fails to launch, CDP cleanup reports `ok: false` and PASS is denied.
6. **No runtime Socket.IO testing:** Socket.IO gate logic is source-verified only.

---

## Verdict

`CORRECTIONS IMPLEMENTED — READY FOR INDEPENDENT READ-ONLY AUDIT`

All four findings (FINDING-1 through FINDING-4) have been corrected. Redis is explicitly marked NOT_TESTED. Static checks pass. The PASS gate now requires all mandatory conditions including browser cleanup for all three roles.

**This approves the source for independent read-only audit only. It does not authorize browser execution or full Phase 2C.7 verification.**
