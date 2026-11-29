# Stage 3 Test Account Recovery Guide

**Date**: 2026-11-27  
**Scope**: Diagnosis and safe manual recovery procedure only. No browser harness run. No credentials invented/printed/exposed. No automatic account registration. No password resets or user-record modifications performed. No LIVE/MediaMTX architecture changes. No Stage 3 verified. No Stage 4 started.

## Verified Facts

### Existing local test accounts (redacted, DB-verified)

Safe query executed (no password/hash/token columns selected):

`sql
SELECT id, public_id, username, email, account_status, deleted_at IS NOT NULL AS deleted,
       email_verified_at IS NOT NULL AS email_verified, created_at
FROM users WHERE username IN ('stage22creator1','stage22viewer1') ORDER BY id;
`

| id | public_id | username | email | account_status | deleted | email_verified |
|---:|---|---|---|---|---:|---:|
| 258 | 29dc0739-4a02-49f2-b8d1-beaa75115578 | stage22viewer1 | stage22viewer1@test.local | active | f | f |
| 259 | dc9e428d-0e9c-492f-b68c-6ea3259359cb | stage22creator1 | stage22creator1@test.local | active | f | f |

- Both accounts exist, are active, not deleted. Email not verified (not required by login code path).
- Passwords are bcrypt-hashed in DB; **not recoverable**. No password/hash/token was retrieved or exposed.
- Historical docs reference these usernames and some older files contain plaintext credentials; **do not reuse leaked/hardcoded credentials**. Treat any previously committed plaintext credential as compromised for hygiene.

### Auth implementation facts (code-verified)

- **Controller**: ackend/src/auth/auth.controller.ts
  - POST /auth/register accepts body fields ullName, username, email, phoneNumber, password, dateOfBirth; returns { success, message, data } with refresh cookie set; response data excludes efresh_token.
  - POST /auth/login accepts identifier ?? username ?? email and password; returns same shape.
- **Service**: ackend/src/auth/services/auth.service.ts
  - Register requires username matching ^[a-z0-9_]{3,30}$, unique username/email/phone, valid DOB if supplied, age >= 13. Password hashed with bcrypt cost 12.
  - Login looks up by username/email/phone_number lowercased (phone as-is), rejects deleted/not-found with UnauthorizedException('Invalid credentials'), bcrypt-compares password, rejects mismatch with same message. Lockout after >5 attempts/min returns BadRequestException.
  - No DTO classes found under ackend/src/auth/dto; controller uses ny body and service enforces validation.

### 401 diagnosis boundary

- **Observed symptom reported by user**: HTTP 401 during login attempt. I did **not** reproduce with supplied credentials.
- **Code-consistent causes**: user missing/deleted, or password mismatch. Both return 401 "Invalid credentials".
- **Not supported by evidence**: lockout (would be 400), account inactive/deleted (DB shows active/not deleted), missing JWT env in dev (login 401 occurs before token-use by client; token generation has dev fallbacks).

## Safe Manual Recovery Procedure (requires explicit user approval)

Do not run any step that creates/resets/modifies accounts without explicit approval. Do not run browser E2E.

### Option A — Reuse existing accounts if you know correct local passwords

1. Confirm you have the correct, non-leaked passwords for stage22creator1 and stage22viewer1 (or other dedicated local test accounts you control).
2. In a trusted local PowerShell session, dot-source the setup script (interactive; no secrets printed/persisted by script):
   `powershell
   cd C:\Users\Bishal\OneDrive\Desktop\Projects\TikNP
   . .\tools\stage2-2-harness\setup-stage3-local.ps1
   `
3. Choose L (login-check) for existing accounts. If login returns 401/403, stop and do manual review; script will not export credentials.
4. Only after both accounts authenticate and env vars are exported in the same session, run:
   `powershell
   node --check tools/stage2-2-harness/run-stage3.mjs
   node tools/stage2-2-harness/run-stage3.mjs
   `

### Option B — Create NEW dedicated local E2E accounts (explicit approval required)

Only if you explicitly approve creating new local test accounts and accept that this creates DB records:

1. Use the setup script in register mode (R) for the affected role(s). The script requires typing CREATE, prompts for required registration fields, registers, then verifies login before exporting env vars.
2. Required fields: username (^[a-z0-9_]{3,30}$), password, email, full name, dateOfBirth (age >=13).
3. Do **not** reuse leaked historical plaintext credentials. Use fresh dedicated local credentials.
4. If registration/login verification fails, script clears env vars and exports nothing.

### Option C — Manual password/account remediation (approval required, sensitive)

I do **not** recommend or perform automatic password reset. If you cannot authenticate existing accounts:
- Preferred: create new dedicated local test users via Option B.
- If you must reset an existing account, do it only with explicit approval through a reviewed, local-only, audited path; never via ad-hoc SQL that stores plaintext; never expose password hashes. This requires a separate approved change/script — **not performed here**.

## Credential Setup Script Audit (	ools/stage2-2-harness/setup-stage3-local.ps1)

| Check | Result | Evidence |
|---|---|---|
| Safe credential handling | **Pass (code-reviewed + mocked)** | Passwords read with Read-Host -AsSecureString; converted to plain text only in-memory for env export/API calls; cleared in inally; no values printed. |
| Correct env var export | **Pass** | Exports TEST_CREATOR_USERNAME, TEST_CREATOR_PASSWORD, TEST_VIEWER_USERNAME, TEST_VIEWER_PASSWORD via [Environment]::SetEnvironmentVariable(...,'Process') only after both accounts ready; verifies presence. |
| Fail-closed behavior | **Pass** | Clear-Stage3CredentialEnv on start/failure/partial export; dot-sourced failure returns with LASTEXITCODE=1; direct failure exits nonzero; no export on login/register/verify failure. |
| No credential persistence/logging | **Pass (by design)** | No file writes, no raw auth response/token logging. Invoke-JsonPost returns only Ok, StatusCode, Category, SafeMessage. Residual: immutable .NET strings cannot be perfectly erased. |
| Login/register verification correctness | **Pass (mocked)** | Login 401/403/timeout/5xx/malformed stop; no register after login failure. Register requires CREATE, verifies login before export; verification failure exports nothing. |

**Mocked audit (2026-11-27)**: 15 passed, 0 failed, 0 not tested. No real endpoints/accounts contacted.

## Unresolved Issues

1. **Actual 401 root cause unconfirmed** — no credentialed login attempt performed. Most likely password mismatch for supplied credentials against existing accounts; confirm manually via setup script in local session.
2. **Existing account passwords unknown/unrecoverable** — DB stores bcrypt hashes only. Reuse requires known passwords or an approved recovery path.
3. **Leaked historical plaintext credentials in old docs/evidence** — hygiene risk; do not reuse. Rotation/retirement is an operator decision outside this audit.

## Exact PowerShell Commands (user-run, safe)

`powershell
# Safe redacted account existence check
docker exec tiknp-postgres psql -U tiknp -d tiknp -c "SELECT id, public_id, username, email, account_status, deleted_at IS NOT NULL AS deleted, email_verified_at IS NOT NULL AS email_verified, created_at FROM users WHERE username IN ('stage22creator1','stage22viewer1') ORDER BY id;"

# Interactive credential setup (dot-source, same session as harness)
cd C:\Users\Bishal\OneDrive\Desktop\Projects\TikNP
. .\tools\stage2-2-harness\setup-stage3-local.ps1

# After successful setup only:
node --check tools/stage2-2-harness/run-stage3.mjs
node tools/stage2-2-harness/run-stage3.mjs
`

## Gate

Stage 3 remains **NOT VERIFIED**. No browser E2E executed. No account created/reset/modified. No Stage 4 work started.
