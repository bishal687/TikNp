# Stage 3 Test Account Setup Report

**Date**: 2026-11-27  
**Scope**: Prepare dedicated local test accounts/credentials for `tools/stage2-2-harness/run-stage3.mjs`. No Stage 3 browser harness executed. No LIVE lifecycle/MediaMTX/auth behavior changed. No Stage 4 work started.

## 1. Harness Credential Requirements (Confirmed)

`tools/stage2-2-harness/run-stage3.mjs` requires all four environment variables and exits before running if any are missing:

- `TEST_CREATOR_USERNAME`
- `TEST_CREATOR_PASSWORD`
- `TEST_VIEWER_USERNAME`
- `TEST_VIEWER_PASSWORD`

The harness uses these only for `POST /api/v1/auth/login` (`identifier`, `password`) and does not accept hardcoded/default credentials.

## 2. Existing Account / Seed Discovery

| Source | Finding | Safe use |
|---|---|---|
| Local PostgreSQL `users` table | Two dedicated Stage 2/3-era accounts exist and are active/not deleted: `stage22creator1` (public_id `dc9e428d-0e9c-492f-b68c-6ea3259359cb`, email `stage22creator1@test.local`, active, verified=false) and `stage22viewer1` (public_id `29dc0739-4a02-49f2-b8d1-beaa75115578`, email `stage22viewer1@test.local`, active, verified=false). No password/token/secret values were retrieved or exposed. | Can be reused **only if you already know their passwords** or reset them through a secure local process you control. |
| `backend/src/auth/auth.controller.ts` / `auth.service.ts` | Supported registration endpoint exists: `POST /api/v1/auth/register`. Login endpoint: `POST /api/v1/auth/login` accepts `identifier` + `password`. | Preferred supported path for creating new dedicated local E2E accounts. |
| Backend scripts | No dedicated seed/create-test-user script found in `backend/package.json` scripts or `backend/scripts/`. | Do not assume a seed command exists. |
| Historical docs/evidence | Older Stage 2/3/4 docs and evidence reference `stage22creator1`/`stage22viewer1` and some older files contain plaintext credentials. | **Do not reuse leaked/hardcoded credentials.** Treat any previously committed plaintext credential as compromised for security hygiene; rotate or use fresh dedicated local passwords/accounts. |

## 3. Required Creator/Viewer Permissions

The Stage 3 harness exercises normal authenticated LIVE session flows:

- **Creator account**: active authenticated user able to create a LIVE session (`POST /live/sessions`), prepare (`/prepare`), verify/start/end own session, and call publisher verification/connection endpoints. These routes use `JwtAuthGuard` and owner checks; no admin role is required by the inspected Stage 3 flow.
- **Viewer account**: active authenticated user able to fetch playback, join, heartbeat, and leave a LIVE session. No admin role required.
- **Admin not required**: `AdminGuard` exists for admin-only endpoints (e.g. force-terminate), but Stage 3 harness does not require admin privileges. `ADMIN_USER_IDS` is configured in local compose for unrelated admin flows; do not repurpose it for Stage 3 credentials.

Both accounts must be able to log in via `/api/v1/auth/login` with the identifier/password you set.

## 4. Supported Account Creation Method (Local Dev)

### Option A — Create two new dedicated local E2E accounts (recommended)

Use the existing registration API against the local backend. Pick fresh, unique usernames/emails/passwords that are not committed to Git. Example placeholders:

```powershell
# Run in a local PowerShell session. Replace placeholders before running.
$api = "http://localhost:3001/api/v1"

$creatorBody = @{
  fullName    = "Stage3 E2E Creator"
  username    = "<stage3_creator_username>"   # 3-30 chars: lowercase letters, numbers, underscores
  email       = "<stage3_creator_email@example.local>"
  password    = "<strong_unique_password>"
  dateOfBirth = "2000-01-01"                   # must satisfy age validation (>=13)
} | ConvertTo-Json

$viewerBody = @{
  fullName    = "Stage3 E2E Viewer"
  username    = "<stage3_viewer_username>"
  email       = "<stage3_viewer_email@example.local>"
  password    = "<strong_unique_password>"
  dateOfBirth = "2000-01-01"
} | ConvertTo-Json

Invoke-RestMethod -Method Post -Uri "$api/auth/register" -ContentType "application/json" -Body $creatorBody
Invoke-RestMethod -Method Post -Uri "$api/auth/register" -ContentType "application/json" -Body $viewerBody
```

Registration validation (from `AuthService.register`): username must match `^[a-z0-9_]{3,30}$`; email/phone must be unique if provided; DOB must be valid and age >= 13; password is hashed by backend.

### Option B — Reuse existing local `stage22creator1` / `stage22viewer1` accounts

These accounts already exist and are active in the local DB. Passwords are stored hashed and cannot be recovered. Reuse only if you already know the current passwords. If you do not know them, do **not** guess or extract secrets from old files; instead create new dedicated accounts (Option A) or perform a secure local password reset through a supported/manual local-dev process you control.

A local-dev password reset is possible only through supported flows. The normal forgot/reset flow requires email delivery/token handling; in dev it may expose reset token only when `NODE_ENV=development` and `ALLOW_DEV_OTP=true`. Because that depends on local env/config and mail/token behavior, treat it as a manual local-dev step and verify carefully; do not weaken auth or enable insecure settings outside local dev.

## 5. Exact PowerShell Commands to Set Harness Env Vars (Placeholders)

Set these in the **same PowerShell session** that will run the harness:

```powershell
$env:TEST_CREATOR_USERNAME = "<stage3_creator_username>"
$env:TEST_CREATOR_PASSWORD = "<strong_unique_password>"
$env:TEST_VIEWER_USERNAME  = "<stage3_viewer_username>"
$env:TEST_VIEWER_PASSWORD  = "<strong_unique_password>"

# Optional:
# $env:API_BASE = "http://localhost:3001/api/v1"

# Verify presence only (does not print secrets):
'TEST_CREATOR_USERNAME','TEST_CREATOR_PASSWORD','TEST_VIEWER_USERNAME','TEST_VIEWER_PASSWORD' |
  ForEach-Object { "$_=" + (-not [string]::IsNullOrEmpty([Environment]::GetEnvironmentVariable($_))) }
```

Do not commit these values. Do not put them in source files, evidence, or docs.

## 6. Remaining Manual Steps

1. Choose Option A (new dedicated accounts) or confirm you securely know credentials for existing active accounts.
2. Create accounts locally via supported registration flow if needed.
3. Set the four env vars in the same PowerShell session used for the harness.
4. Confirm backend/Postgres/Redis/MediaMTX are healthy and no conflicting active LIVE test session exists for the creator.
5. Run Stage 3 preflight and harness only after credentials are set:

```powershell
node --check tools/stage2-2-harness/run-stage3.mjs
node tools/stage2-2-harness/run-stage3.mjs
```

## 7. Security / Safety Notes

- No credentials were invented, hardcoded, or printed.
- Existing password hashes/tokens/secrets were not exposed.
- Older repo/docs may contain leaked plaintext test credentials; do not reuse them. Prefer fresh dedicated local E2E credentials and rotate any compromised local test account passwords.
- No production data/auth behavior was modified. No Stage 3 harness was executed. No Stage 4 work started.
