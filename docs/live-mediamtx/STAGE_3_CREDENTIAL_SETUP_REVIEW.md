# Stage 3 Credential Setup Review

**Date**: 2026-11-27 (final source-to-report verification)  
**Scope**: Working-tree source audit, parser validation, and safe mocked tests for Stage 3 credential setup artifacts. No real accounts created. No login/register endpoints called. No browser harness executed. No LIVE lifecycle code changed. No MediaMTX config changed. No Stage 4 work started.

## Exact Files Inspected

- `tools/stage2-2-harness/setup-stage3-local.ps1` (actual working-tree file; **415 lines**; tail verified complete — includes export verification, fail-closed cleanup, success output, and final `finally`)
- `tools/stage2-2-harness/run-stage3.mjs` (inspected for env var consumption/sanitization behavior)
- `docs/live-mediamtx/STAGE_3_LOCAL_E2E_EXECUTION_GUIDE.md` (updated to match verified behavior)
- `docs/live-mediamtx/STAGE_3_CREDENTIAL_SETUP_REVIEW.md` (this report)

## Source Verification

- **Truncation check**: `setup-stage3-local.ps1` is complete (415 lines). It does **not** end at `$viewerPlain = $null`; it ends with the top-level `finally` cleanup.
- **Parser validation (actual working-tree file)**: `System.Management.Automation.Language.Parser::ParseFile` on `tools/stage2-2-harness/setup-stage3-local.ps1` returned **`SYNTAX_OK`** (0 errors).
- **Dot-source detection**: Script sets `$script:IsDotSourced = ($MyInvocation.InvocationName -eq '.')` at script level; dot-sourced failures return with `LASTEXITCODE=1` and cleared env vars, direct failures exit nonzero.

## Findings and Fixes

| Finding | Severity | Status | Fix / Evidence |
|---|---|---|---|
| `Invoke-JsonPost` previously returned raw `Body`/parsed `Json`/transport/parse details, allowing credential-bearing response retention | **High** | **Fixed** | `Invoke-JsonPost` returns only minimum safe fields: `Ok`, `StatusCode`, `Category`, `SafeMessage`. Raw body/parsed JSON/transport/parse fields not returned; temp refs cleared in `finally`. |
| Login caller referenced missing helpers `Get-SafeApiMessage` / `Get-LoginFailureCategory` after refactor | **High** | **Fixed** | `Confirm-Or-RegisterAccount` now uses `$login.SafeMessage` and `$login.Category` directly. Parser and mocked audit pass after fix. |
| Callers could retain credential-bearing response objects/tokens | **High** | **Fixed** | Login/register/verification callers use only safe fields. Post-registration verification does not export credentials on failure and clears refs in `finally`. |
| Registration must be verified before export | **High** | **Verified** | Register mode requires explicit `CREATE`; after register, script verifies login before export; verification failure exports nothing and does not auto-retry. |
| Failures must clear all four env vars and not partially export | **High** | **Verified** | `Clear-Stage3CredentialEnv` used at start and on failure paths; export verification is fail-closed. Mocked partial-export test confirms full clear. |
| Login 401/403/network/timeout/5xx/malformed/unexpected must stop safely | **High** | **Verified** | Login mode returns safe failure categories and never calls register. Mocked tests pass. |
| Local-only API guard required by default | **Medium** | **Verified** | Localhost/127.0.0.1/::1 canonical forms allowed; non-local rejected unless `-AllowNonLocalApi`. Mocked guard test passes. |
| Immutable .NET string erasure claim risk | **Medium** | **Addressed in report** | Report states plainly: temp refs are cleared and GC is requested, but immutable .NET strings cannot be perfectly/securely erased. |

## Mock Test Results

Safe mocked tests were run with `Invoke-WebRequest` overridden; **no real network calls, no real account creation, no login/register endpoints contacted**. Temporary mock scripts were removed after execution.

| Test | Result | Detail |
|---|---:|---|
| PowerShell parser validation (actual working-tree file) | PASS | `SYNTAX_OK` |
| Invoke-JsonPost returns minimum safe fields only; no raw/token retention | PASS | keys=`Category,Ok,SafeMessage,StatusCode`; no Body/Json; no leaked token strings |
| Login 401 stops; no registration; no token leak in output | PASS | `login_rejected_manual_review|401` |
| Login 403 stops | PASS | `login_rejected_manual_review|403` |
| Network/timeout stops | PASS | `login_check_failed|network_or_timeout` |
| 5xx stops | PASS | `login_check_failed|server_error` |
| Malformed response stops | PASS | `login_check_failed|malformed_or_unexpected` |
| Login failure makes no register call | PASS | only `/auth/login` URI recorded |
| Dot-sourced success exports 4 vars in current process; no secret leak | PASS | `CU=creator1;CP=True;VU=viewer1;VP=True;LEC=0`; no secret leak |
| Dot-sourced failure returns to parent, clears 4 vars, sets LASTEXITCODE=1 | PASS | `CONTINUED=yes;all vars empty;LEC=1` |
| Direct execution failure returns nonzero exit code | PASS | `exit=1` |
| Registration success + login verification success exports vars; no leak | PASS | `CU=newc;VU=newv`; no secret leak |
| Registration success + login verification failure exports nothing | PASS | `CONTINUED=yes;all vars empty` |
| Partial env export cleanup (fail-closed) | PASS | `0|TEST_VIEWER_PASSWORD` |
| Local API guard allows local, rejects prod-like | PASS | `True|False|True` |

**Summary**: 15 passed, 0 failed, 0 not tested.

## Unresolved Findings

- **No unresolved code defects found** in the audited setup-script scope.
- **Residual limitation (not secure erasure)**: PowerShell/.NET immutable strings may remain in memory until GC/runtime behavior reclaims them. The script minimizes exposure by avoiding persistence/logging and clearing references in `finally`, but cannot guarantee perfect in-memory erasure.

## Safe for Manual Local Execution?

**Yes — conditionally safe for manual local execution** in the intended local-dev workflow, with these conditions:
- Dot-source the script in a trusted local PowerShell session: `. .\tools\stage2-2-harness\setup-stage3-local.ps1`
- Use dedicated local test accounts only; do not reuse leaked historical plaintext credentials.
- Do not pass `-AllowNonLocalApi` to a production endpoint.
- Do not enable PowerShell transcript/secret logging.
- Treat this as a convenience helper, not a hardened secret vault; immutable .NET strings cannot be perfectly erased.

## Gate

**Stage 3 remains NOT VERIFIED.** Browser harness not executed. Real credentialed browser E2E must pass all required assertions and cleanup before any claim that Stage 3 is restored. Do not start Stage 4.