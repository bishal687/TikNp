# TIKNP LIVE Phase 2C.7 — Account Setup Preflight Report

**Date:** 2026-11-27  
**Phase:** 2C.7 — Real Browser Verification and Regression  
**Stage:** Account Setup Preflight (no test accounts exist yet)  
**Verdict:** PREFLIGHT READY — PowerShell script created; accounts NOT yet registered; credentials NOT yet configured

---

## 1. Purpose

Phase 2C.7 requires three dedicated backend test accounts (host, guest1, guest2) before the three-browser harness (`run-3-browser.mjs`) can authenticate. No account setup script existed. This report documents the account setup approach, the PowerShell script created, the remaining steps to register accounts, and the credential handling model.

---

## 2. Account Requirements

Three distinct user identities, verified by distinct `publicId` values:

| Role | Purpose | Env Vars |
|------|---------|----------|
| host | Creates LIVE session, WHIP publisher | `HOST_USERNAME`, `HOST_PASSWORD` |
| guest1 | Joins session, WHEP viewer | `GUEST1_USERNAME`, `GUEST1_PASSWORD` |
| guest2 | Joins session, WHEP viewer | `GUEST2_USERNAME`, `GUEST2_PASSWORD` |

All six env vars are read by `run-3-browser.mjs` at startup. If any is missing, the harness fails with a clear error before launching any browsers.

---

## 3. Registration API Contract

Endpoint: `POST /auth/register`  
Controller: `AuthController.register` (`backend/src/auth/auth.controller.ts:27`)  
Service: `AuthService.register` (`backend/src/auth/services/auth.service.ts:55`)

Request body:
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

Response (on success):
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
      ...other safe user fields (password excluded)
    }
  }
}
```

Login endpoint: `POST /auth/login` with `{ identifier, password }` — returns same shape.

---

## 4. Setup Script Created

**File:** `tools/stage2-2-harness/setup-test-accounts.ps1`

### Behavior

1. Reads credentials from environment variables `HOST_USERNAME`/`HOST_PASSWORD`, `GUEST1_USERNAME`/`GUEST1_PASSWORD`, `GUEST2_USERNAME`/`GUEST2_PASSWORD`
2. If an env var is unset, generates a cryptographically random 24-character password and prints `GENERATED_PASSWORD::VARNAME=value` to stdout
3. For each account:
   a. Attempts `POST /auth/register` with `{fullName, username, email, phoneNumber, password, dateOfBirth}`
   b. If registration fails with "already taken"/"already registered", treats as existing account
   c. Calls `POST /auth/login` to obtain `access_token` and `publicId`
   d. Verifies all three `publicId` values are distinct
4. Prints shell-compatible `KEY=VALUE` assignments for sourcing into the harness environment

### Security properties

- **No hardcoded credentials** — all values come from env vars or runtime generation
- **No credentials persisted to disk** — only printed to stdout for caller capture
- **Idempotent** — re-running skips existing accounts and logs in instead
- **Distinct identity enforcement** — fails if any two accounts share the same `publicId`
- **Generated passwords are ephemeral** — never stored, only shown once at setup time

### Example usage

```powershell
# Option A: Provide your own credentials
$env:HOST_USERNAME="stage22host1"
$env:HOST_PASSWORD="<strong-password>"
$env:GUEST1_USERNAME="stage22guest1"
$env:GUEST1_PASSWORD="<strong-password>"
$env:GUEST2_USERNAME="stage22guest2"
$env:GUEST2_PASSWORD="<strong-password>"
.\tools\stage2-2-harness\setup-test-accounts.ps1

# Option B: Let the script generate passwords (capture the GENERATED_PASSWORD:: lines)
.\tools\stage2-2-harness\setup-test-accounts.ps1
```

---

## 5. Steps to Complete Account Setup

| Step | Action | Command/Method |
|------|--------|----------------|
| 1 | Verify backend is healthy | `curl.exe http://localhost:3001/api/v1/health` → 200 |
| 2 | Run account setup script | `.\tools\stage2-2-harness\setup-test-accounts.ps1` |
| 3 | Capture generated credentials | Copy `GENERATED_PASSWORD::` lines or `KEY=VALUE` output |
| 4 | Export credentials for harness | `$env:HOST_USERNAME="..."; $env:HOST_PASSWORD="..."; ...` |
| 5 | Run three-browser harness | `node tools/stage2-2-harness/run-3-browser.mjs` |

---

## 6. Credential Handling — Both Harnesses

| Harness | Credential Source | Hardcoded? | Missing Env Var Behavior |
|---------|------------------|------------|-------------------------|
| `run.mjs` | `CREATOR_USERNAME`, `CREATOR_PASSWORD`, `VIEWER_USERNAME`, `VIEWER_PASSWORD` | No | Throws clear error, no browsers launched |
| `run-3-browser.mjs` | `HOST_USERNAME`, `HOST_PASSWORD`, `GUEST1_USERNAME`, `GUEST1_PASSWORD`, `GUEST2_USERNAME`, `GUEST2_PASSWORD` | No | Throws clear error, no browsers launched |
| `test-whip.mjs` | Hardcoded `stage22creator1` / `TestPass123!` | **YES** | N/A — **must not be used or replicated** |

`test-whip.mjs` is explicitly excluded from scope. Its hardcoded credentials must never be copied into any script, env var default, or report.

---

## 7. Remaining Items Before 2C.7 Execution

1. **Accounts not yet registered** — The setup script exists but has not been executed. No `HOST_*`, `GUEST1_*`, `GUEST2_*` env vars are configured.
2. **No verification of distinct identities** — Cannot verify 3 distinct `publicId` values until accounts exist.
3. **Browser launch not executed** — `run-3-browser.mjs` is syntax-verified but not executed; no browser processes started.
4. **Full scenarios A–F not run** — Per stop condition, full Phase 2C.7 verification is deferred to a separate stage.

---

## 8. Stop Condition Compliance

- ✅ No production accounts created or modified
- ✅ No secrets hardcoded in any script
- ✅ No backend files modified
- ✅ No database migrations applied
- ✅ No MediaMTX changes
- ✅ No Phase 2D work started
- ✅ No Edge browser launched (only syntax verification performed)
- ✅ No harness execution performed (only preparation)

---

## 9. Files Created/Modified

| File | Action |
|------|--------|
| `tools/stage2-2-harness/setup-test-accounts.ps1` | **Created** — idempotent account registration/login PowerShell script |
| `docs/live-multiguest/PHASE_2C_7_ACCOUNT_SETUP_PREFLIGHT_REPORT.md` | **Created** — this report |

No existing files were modified for account setup.

---

**Report submitted for independent review. Account registration pending env var configuration.**
