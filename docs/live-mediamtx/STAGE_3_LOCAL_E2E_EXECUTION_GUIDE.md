# Stage 3 Local E2E Execution Guide

**Status**: Stage 3 NOT VERIFIED. This guide prepares a safe local credential setup and execution flow; it does not run or pass the browser harness.

## 1. Preconditions

- Run from project root: `C:\Users\Bishal\OneDrive\Desktop\Projects\TikNP`
- Docker services healthy: `tiknp-backend`, `tiknp-postgres`, `tiknp-mediamtx`, `tiknp-redis`
- API reachable: `http://localhost:3001/api/v1`
- MediaMTX WebRTC/control reachable: `http://localhost:8889/`, `http://localhost:9997/v3/paths/list`
- You have two dedicated local E2E accounts (creator/viewer), or you are prepared to explicitly register them as **new** local accounts through the supported local auth endpoint during setup.

## 2. Set Credentials Securely (Same PowerShell Session)

Open PowerShell in the project root and **dot-source** the setup script so process env vars persist in the same session:

```powershell
cd C:\Users\Bishal\OneDrive\Desktop\Projects\TikNP
. .\tools\stage2-2-harness\setup-stage3-local.ps1
```

Script behavior:
- Defaults to local API base `http://localhost:3001/api/v1` and refuses non-local API targets unless `-AllowNonLocalApi` is explicitly passed.
- Uses script-level dot-source detection; on failure, dot-sourced execution returns control to the caller (`LASTEXITCODE=1`) without terminating the interactive session, while direct execution exits nonzero.
- Prompts interactively for creator/viewer usernames and passwords (`Read-Host -AsSecureString`).
- Converts passwords to plain text only in memory for process env vars and optional login/register API calls; clears temporary refs in `finally` and requests GC. Immutable .NET strings cannot be perfectly erased.
- Does not write credentials to files, logs, evidence, or Git.
- Does not invent default credentials.
- Asks per account whether to **login-check existing account (L)** or **register a NEW local E2E account (R)**.
- **Login mode (L)**: attempts `POST /auth/login`. On success, account is ready. On HTTP 401/403, stops for manual review. On network/timeout, 5xx, malformed/unexpected responses, also stops. It never offers registration after a login failure.
- **Register mode (R)**: requires explicit `CREATE` confirmation before calling `POST /auth/register`. After registration success, it verifies the account can authenticate via `POST /auth/login`; if verification fails, it exports nothing and does not auto-retry registration.
- Exports `TEST_CREATOR_USERNAME`, `TEST_CREATOR_PASSWORD`, `TEST_VIEWER_USERNAME`, `TEST_VIEWER_PASSWORD` only after both accounts are authenticated/registered+verified, then verifies presence and fail-closes by clearing partial state on export/verification failure.
- Prints presence only (`True/False`), never values. Never prints raw auth responses, tokens, or credential-bearing URLs.

If the script cannot be used safely, set env vars manually in the same PowerShell session without saving them to disk:

```powershell
$env:TEST_CREATOR_USERNAME = "<creator_username>"
$env:TEST_CREATOR_PASSWORD = "<creator_password>"
$env:TEST_VIEWER_USERNAME  = "<viewer_username>"
$env:TEST_VIEWER_PASSWORD  = "<viewer_password>"
```

## 3. Run Harness (Same Session)

```powershell
node --check tools/stage2-2-harness/run-stage3.mjs
$syntaxExit = $LASTEXITCODE

node tools/stage2-2-harness/run-stage3.mjs
$harnessExit = $LASTEXITCODE

"SYNTAX_EXIT_CODE=$syntaxExit"
"HARNESS_EXIT_CODE=$harnessExit"
```

Do not close the PowerShell session between setup and harness execution.

## 4. Locate Evidence

The harness writes timestamped evidence to:

`tools/stage2-2-harness/evidence/stage3-phase1-evidence-<timestamp>.json`

```powershell
Get-ChildItem tools/stage2-2-harness/evidence -Filter "stage3-phase1-evidence-*.json" |
  Sort-Object LastWriteTime -Descending |
  Select-Object -First 1 -ExpandProperty FullName
```

## 5. Share Only Sanitized Results

Report only:
- Creator/viewer account readiness: success/failure (sanitized).
- Syntax check exit code.
- Harness exit code.
- New timestamped evidence filename.
- PASS / FAIL / NOT_TESTED counts.
- Failed assertion names and sanitized details.
- Cleanup confirmation: browser processes closed, harness server closed, LIVE session terminal state verified, publish token revocation verified, MediaMTX path cleanup verified.

Do **not** share passwords, access tokens, refresh tokens, publish tokens, credential-bearing URLs, or raw auth responses.

## 6. Gate

Stage 3 may be marked **RESTORED** only if the real browser E2E run passes all required assertions and cleanup is verified. If any required assertion fails, is NOT_TESTED, or credentials are unavailable, keep Stage 3 **NOT VERIFIED** and do not start Stage 4.

## 7. Credential Setup Script Verification (2026-11-27)

- **Parser**: `SYNTAX_OK` on `tools/stage2-2-harness/setup-stage3-local.ps1` (415 lines, complete).
- **Safe mocked audit** (no real auth endpoints/accounts): **15 passed, 0 failed, 0 not tested**.
- Covered: parser; `Invoke-JsonPost` minimum safe fields/no raw token retention; login 401/403/timeout/5xx/malformed stops; login failure makes no register call; dot-sourced success exports 4 vars/no secret leak; dot-sourced failure returns to parent, clears 4 vars, sets `LASTEXITCODE=1`; direct execution failure returns nonzero exit; registration success+login verification success exports vars/no leak; registration success+login verification failure exports nothing; partial env export fail-closed cleanup; local API guard.
- **Residual limitation**: immutable .NET strings cannot be perfectly/securely erased from memory.
- **Verdict**: conditionally safe for manual local execution (trusted local PowerShell, dot-sourced, dedicated local test accounts, no `-AllowNonLocalApi` to production, no transcript/secret logging). Not a hardened secret vault.
