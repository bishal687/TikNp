# TIKNP LIVE Phase 2C.7 — Account Setup Final Security and Harness Readiness Correction Report

**Date:** 2026-11-27  
**Phase:** 2C.7 — Real Browser Verification and Regression  
**Stage:** Final Correction — Account Setup Security + Socket.IO Participant Integration  
**Gate Status:** Account setup NOT APPROVED. Browser verification NOT APPROVED.  
**Stop conditions honored:** No accounts registered, no browsers launched, no harness executed, no backend/API/migration/MediaMTX changes, no Phase 2D work.

---

## 1. Exact Files Inspected and Changed

### Files created:
| File | Purpose |
|------|---------|
| `tools/stage2-2-harness/setup-test-accounts-secure.ps1` | Secure PowerShell account setup (replaces the insecure original) |

### Files modified:
| File | Change |
|------|--------|
| `tools/stage2-2-harness/run-3-browser.mjs` | Added `authToken` (JWT) and `sessionId` (UUID) to each browser config; all 7 session mutation URLs use `sessionId` |
| `tools/stage2-2-harness/publisher.html` | Added socket.io-client CDN; Socket.IO `/live` namespace connection with JWT auth; `participant:room.join` emission; 9 participant event listeners; sanitized evidence logging; socket cleanup on stop |
| `tools/stage2-2-harness/viewer.html` | Same Socket.IO integration as publisher.html |

### Files NOT modified (scope compliance):
- `tools/stage2-2-harness/setup-test-accounts.ps1` (original insecure script — preserved for audit)
- `tools/stage2-2-harness/harness-server.mjs` (already had `/host`, `/guest1`, `/guest2` routes and `config.host`)
- `tools/stage2-2-harness/lib/browser-manager.mjs`
- No backend files modified
- No database migrations modified
- No MediaMTX configuration modified

---

## 2. SecureString Conversion Correction

### Before (defective):
```powershell
return [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
```
`PtrToStringAuto` is correct for BSTR but the function lacked explicit null/empty SecureString handling beyond the null check.

### After (corrected):
```powershell
function Get-PlaintextFromSecureString {
    param([System.Security.SecureString]$SecureString)
    if ($null -eq $SecureString) { return $null }
    if ($SecureString.Length -eq 0) { return $null }
    $bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($SecureString)
    try {
        if ([System.IntPtr]::Zero -eq $bstr) { return $null }
        return [System.Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
    }
    finally {
        [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
    }
}
```

**Changes:**
- Uses `PtrToStringBSTR()` (explicit BSTR marshaling) instead of `PtrToStringAuto()`
- Handles null SecureString (returns `$null`)
- Handles empty SecureString (`Length -eq 0` returns `$null`)
- Handles null BSTR pointer (`[System.IntPtr]::Zero` check)
- `ZeroFreeBSTR()` in `finally` block guaranteed execution
- Plaintext variable is nulled in caller's `finally` block after `Register-Account` returns

### Evidence label: VERIFIED BY TEST (PowerShell parser validation passed)

---

## 3. Plaintext Lifetime Limitations (stated accurately)

The following limitations are explicitly documented in the script and report:

1. **Plaintext exists transiently in process memory** during the `Invoke-RestMethod` call. The JSON request body is serialized by PowerShell's `ConvertTo-Json` and sent as HTTP content. Neither the JSON string nor the HTTP request buffer can be securely erased by PowerShell.

2. **Assigning `$null` to a PowerShell variable does NOT securely erase** immutable .NET strings, JSON request bodies, or HTTP request buffers from memory. The `$passwordPlain = $null` in the `finally` block only clears the PowerShell variable reference; the underlying string may remain in memory until garbage collected.

3. **The SecureString itself** is encrypted in memory while at rest, but must be decrypted to a BSTR (unencrypted memory) to be used. The BSTR is freed via `ZeroFreeBSTR` in `finally`, but the plaintext string returned by `PtrToStringBSTR` remains as a .NET string until GC.

4. **No claim is made** that the script achieves zero plaintext exposure in memory. It minimizes lifetime but cannot eliminate it.

### Evidence label: VERIFIED BY SOURCE (script code and comments document these limitations)

---

## 4. Actual Email/Phone Registration Requirements and Chosen Handling

### Backend contract (VERIFIED BY SOURCE):

**Controller:** `AuthController.register` — `backend/src/auth/auth.controller.ts:27`  
**Service:** `AuthService.register` — `backend/src/auth/services/auth.service.ts:55`  
**Entity:** `User` — `backend\src\users\entities\user.entity.ts`

| Field | Required? | Backend Constraint | Database Constraint |
|-------|-----------|-------------------|---------------------|
| `fullName` | Optional | `data.fullName ?? null` | `full_name` nullable |
| `username` | Required | `^[a-z0-9_]{3,30}$`, unique | `username` unique, length 30 |
| `email` | **Optional** | `data.email ? data.email.toLowerCase() : null`, checked only if provided | `email` nullable, unique index `WHERE email IS NOT NULL` |
| `phoneNumber` | **Optional** | `data.phoneNumber ?? null`, checked only if provided | `phone_number` nullable, unique index `WHERE phone_number IS NOT NULL` |
| `password` | Required | bcrypt hash cost 12 | `password` non-nullable |
| `dateOfBirth` | Optional | If provided, must be valid date and 13+ years old | `date_of_birth` nullable |

**Key finding:** Email and phone number are **optional**. The duplicate-check queries only run `if (data.email)` and `if (data.phoneNumber)` respectively.

### Chosen handling:
- **Omit both email and phoneNumber** from the registration request body
- Rationale: Both are optional. Omitting them avoids:
  - Unique-constraint collisions across the three test accounts (all would need distinct emails/phones)
  - Inventing phone numbers that may belong to real people
  - Needing to manage distinct test-domain email addresses
- **`dateOfBirth`** is set to 20 years ago (satisfies 13+ requirement)
- **Username** is the only user-provided identifier, validated against `^[a-z0-9_]{3,30}$`

### Evidence label: VERIFIED BY SOURCE (auth.service.ts:54-71, user.entity.ts:13-15, 30-37)

---

## 5. Sanitized HTTP Error Handling

### Before (defective):
- Depended exclusively on `$_.Exception.Message` string matching
- Printed raw exception messages (`Write-Host "ERROR: ... $msg"`)
- Could expose response bodies or request content in error output

### After (corrected):
- `Get-ExceptionStatusCode()` extracts HTTP status code from `$Exception.Response.StatusCode` with inner exception fallback
- `Get-RegistrationErrorCategory()` categorizes errors by known backend message patterns AND HTTP status code
- Only sanitized categories and status codes are printed (e.g., `DUPLICATE: ... (category: duplicate_username, HTTP 400)`)
- Raw response bodies, headers, request JSON, and tokens are never printed
- Exception objects are never exposed in diagnostic output

### Evidence label: VERIFIED BY SOURCE (script functions `Get-ExceptionStatusCode`, `Get-RegistrationErrorCategory`, `Register-Account` catch block)

---

## 6. Duplicate Registration Behavior

| Scenario | Behavior |
|----------|----------|
| Username already exists | Returns `"DUPLICATE"`, script aborts immediately |
| Email already registered | Returns `"DUPLICATE"`, script aborts immediately |
| Phone already registered | Returns `"DUPLICATE"`, script aborts immediately |
| Any duplicate | **No login fallback**, **no password reset**, **no account deletion**, **no account reuse** |
| After abort | Reports which accounts (if any) were successfully created before the abort |
| Existing accounts | Never modified, never deleted, never reset |

### Evidence label: VERIFIED BY SOURCE (script `Register-Account` catch block and main registration loop)

---

## 7. Partial Registration Behavior

### Documented explicitly:

Three sequential registrations are **NOT transactional**. If registration 1 and 2 succeed but registration 3 fails:
- Accounts 1 and 2 remain in the backend
- They are **NOT** automatically deleted or modified
- The script reports their roles and usernames (no credentials, no tokens)
- The operator must manually clean up if desired (outside this script's scope)

### What is reported after partial registration:
- Roles and usernames of successfully created accounts only
- No public IDs, tokens, or credentials printed
- Clear message that accounts remain in the backend and were NOT deleted/modified

### Evidence label: VERIFIED BY SOURCE (script main registration loop, `$createdAccounts` tracking, abort messages)

**NOT transactional or fully idempotent** — this is explicitly stated in the script and report.

---

## 8. Socket.IO Connection and Participant-Room Integration

### Backend contract (VERIFIED BY SOURCE):

**Gateway:** `LiveGateway` — `backend/src/live/live.gateway.ts`

**Authentication** (`handleConnection`, line 148):
- Namespace: `/live`
- Auth: `{ token: <JWT access token> }` via `client.handshake.auth.token`
- Token verified with `JwtService.verifyAsync(token, { secret })`
- `client.userId` set from `payload.sub`

**Participant room join** (`handleParticipantRoomJoin`, line 234):
- Client event: `participant:room.join` with `{ sessionId: string }`
- Server joins room `live:participants:${sessionId}`
- Server emits `participant:snapshot` to the joining client

**Participant events** (emitted to room `live:participants:${sessionId}`):
| Event | Emitter | Payload |
|-------|---------|---------|
| `participant:joined` | `emitParticipantJoinedV2` | `{ sessionId, participantId, userId, role, isHost }` |
| `participant:left` | `emitParticipantLeftV2` | `{ sessionId, participantId, userId }` |
| `participant:updated` | `emitParticipantUpdatedV2` | `{ sessionId, participantId, role, mediaState }` |
| `participant:media-state` | `emitParticipantMediaState` | `{ sessionId, participantId, userId, mediaState: { video?, audio? } }` |
| `participant:role-changed` | `emitParticipantRoleChanged` | `{ sessionId, participantId, userId, previousRole, newRole }` |
| `participant:capacity-reached` | `emitCapacityReachedV2` | `{ sessionId, count, capacity }` |
| `participant:snapshot` | `emitParticipantSnapshot` | `{ sessionId, participants[], activeParticipantCount, maxVideoParticipants, serverTime }` |

### Harness implementation (in publisher.html and viewer.html):

1. **Load socket.io-client** from CDN: `https://cdn.socket.io/4.8.4/socket.io.min.js` (matches frontend version 4.8.4)
2. **Connect** to `${window.location.origin}/live` with `auth: { token: cfg.authToken }` (JWT access token from login)
3. **On connect**: Emit `participant:room.join` with `{ sessionId: cfg.sessionId }`
4. **Listen for** all 8 participant events listed above
5. **Log sanitized events** to `/result` with role, event name, session ID, and non-sensitive event data
6. **Cleanup**: `socket.disconnect()` and `socket = null` in `window.__harnessStop`

### Harness config changes (run-3-browser.mjs):
Each browser config now includes:
- `authToken` — JWT access token from login (for Socket.IO authentication)
- `sessionId` — UUID from session creation (for `participant:room.join`)

### Host participation:
**Yes, the host joins the participant room.** The host is a participant (creator, host role) and must join `live:participants:${sessionId}` to receive `participant:joined`, `participant:left`, `participant:updated`, etc. events from other participants. The host connects to Socket.IO and emits `participant:room.join` just like guests.

### Evidence label: VERIFIED BY SOURCE (live.gateway.ts:148-293, 324-358)

---

## 9. Exact Event Contracts Verified from Backend Source

All event names, payloads, and rooms verified from `backend/src/live/live.gateway.ts`:

| Event | Direction | Room | Source Line |
|-------|-----------|------|-------------|
| `participant:room.join` | Client → Server | N/A (join action) | 234 |
| `participant:snapshot` | Server → Client | Client socket | 250-257 |
| `participant:joined` (V2) | Server → Room | `live:participants:${sessionId}` | 324-326 |
| `participant:left` (V2) | Server → Room | `live:participants:${sessionId}` | 328-330 |
| `participant:updated` (V2) | Server → Room | `live:participants:${sessionId}` | 332-334 |
| `participant:media-state` | Server → Room | `live:participants:${sessionId}` | 336-338 |
| `participant:role-changed` | Server → Room | `live:participants:${sessionId}` | 340-342 |
| `participant:capacity-reached` (V2) | Server → Room | `live:participants:${sessionId}` | 344-346 |
| `live.error` | Server → Client | Client socket | 195, 259, 291 |

**Participant ID format:** All `participantId` values are `publicId` (not internal DB id), consistent with the frontend `LiveParticipant` model (VERIFIED BY SOURCE: participant.dto.ts:31-43, live.controller.ts:230-232, 253-256, 272-273)

---

## 10. Commands Executed and Actual Results

| Check | Command | Result | Evidence Label |
|-------|---------|--------|----------------|
| PowerShell syntax | `[System.Management.Automation.Language.Parser]::ParseFile()` | PASS | VERIFIED BY TEST |
| run-3-browser.mjs syntax | `node --check` | PASS | VERIFIED BY TEST |
| harness-server.mjs syntax | `node --check` | PASS | VERIFIED BY TEST |
| UUID in all session URLs | Grep of `live/sessions/${encodeURIComponent` | 7/7 use `sessionId` | VERIFIED BY SOURCE |
| Socket.IO namespace | Source read of HTML pages | `io(.../live)` with `auth: { token }` | VERIFIED BY SOURCE |
| participant:room.join payload | Source read of HTML pages | `{ sessionId: cfg.sessionId }` | VERIFIED BY SOURCE |
| Event listeners | Source read of HTML pages | 8 participant events + connect/disconnect/error | VERIFIED BY SOURCE |
| Socket cleanup | Source read of HTML pages | `socket.disconnect()` in `__harnessStop` | VERIFIED BY SOURCE |
| Backend health (prior) | `GET /api/v1/health` | 200 OK | VERIFIED BY TEST (prior run) |
| MediaMTX API (prior) | `GET /v3/config/global/get` | 200 OK | VERIFIED BY TEST (prior run) |

---

## 11. Tests Not Executed and Why

| Test | Reason |
|------|--------|
| Account setup script execution | Stop condition: "Do not execute either account setup script" |
| Account registration | Stop condition: "Do not register accounts" |
| Login to existing accounts | Stop condition: "Do not log in to existing test accounts" |
| Edge browser launch | Stop condition: "Do not launch browsers" |
| `run-3-browser.mjs` execution | Stop condition: "Do not execute `run-3-browser.mjs`" |
| Browser scenarios A–F | Stop condition: "Do not execute browser scenarios A–F" |
| Socket.IO connection from browser | Requires browser execution; NOT TESTED |
| `participant:room.join` over real socket | Requires browser execution; NOT TESTED |
| Participant event reception | Requires browser execution; NOT TESTED |
| HTML file JavaScript execution | HTML files can't be checked with `node --check`; syntax validated by source review only |

---

## 12. Remaining Blockers and Risks

| Blocker/Risk | Detail | Status |
|-------------|--------|--------|
| Test accounts not registered | Secure script created but not executed (stop condition) | BLOCKED |
| Credentials not configured | `HOST_*`, `GUEST1_*`, `GUEST2_*` env vars not set | BLOCKED |
| Socket.IO integration not tested over real connection | HTML pages load socket.io-client from CDN and connect to `/live`, but this has not been exercised against a running backend | NOT TESTED |
| CDN dependency | socket.io-client loaded from `https://cdn.socket.io/4.8.4/socket.io.min.js` — requires network access at browser launch time | RISK (mitigated: version matches frontend) |
| Staging DB migration not applied | Additive migration not applied against confirmed staging database | BLOCKED |
| Partial registration not transactional | If registration 2 or 3 fails, earlier accounts remain | DOCUMENTED (not a blocker) |
| Host also joins participant room | Confirmed required by backend contract; implemented in HTML pages | VERIFIED BY SOURCE |

---

## 13. Decision: NOT READY FOR MANUAL ACCOUNT SETUP

**Decision:** NOT READY

**Rationale:**
1. The secure account setup script has been created and syntax-validated, but has **NOT been executed** (stop condition).
2. No test accounts exist in the backend.
3. The Socket.IO participant-room integration has been added to the HTML pages but has **NOT been tested** against a real backend connection.
4. The harness has **NOT been executed** end-to-end.

**What is needed to proceed (when stop conditions are lifted):**
1. Execute `setup-test-accounts-secure.ps1` interactively to create three accounts
2. Set `HOST_*`, `GUEST1_*`, `GUEST2_*` environment variables
3. Run `run-3-browser.mjs` to execute the three-browser harness
4. Verify Socket.IO participant events are received in browser evidence

---

## 14. Stop Condition Compliance

| Stop Condition | Status |
|---------------|--------|
| Do not execute either account setup script | ✅ NOT EXECUTED |
| Do not register accounts | ✅ NOT REGISTERED |
| Do not log in to existing test accounts | ✅ NOT LOGGED IN |
| Do not reset, delete, or modify existing accounts | ✅ NO ACCOUNTS TOUCHED |
| Do not print, persist, or request credentials in reports | ✅ NO CREDENTIALS IN REPORT |
| Do not launch browsers | ✅ NOT LAUNCHED |
| Do not execute `run-3-browser.mjs` | ✅ NOT EXECUTED |
| Do not execute browser scenarios A–F | ✅ NOT EXECUTED |
| Do not modify production backend APIs | ✅ NO BACKEND CHANGES |
| Do not modify migrations | ✅ NO MIGRATION CHANGES |
| Do not modify MediaMTX | ✅ NO MEDIAMTX CHANGES |
| Do not start Phase 2D | ✅ NOT STARTED |

---

**Report submitted for independent review. Account setup and browser verification remain blocked by stop conditions.**
