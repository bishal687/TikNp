# Testing Guide

## Table of Contents
1. [Overview](#overview)
2. [Backend Testing](#backend-testing)
3. [Frontend Testing](#frontend-testing)
4. [Verify Scripts](#verify-scripts)
5. [Stage 2.2 Browser Harness](#stage-22-browser-harness)
6. [Stage 3 Local E2E](#stage-3-local-e2e)
7. [Test Outcomes Summary](#test-outcomes-summary)
8. [Current Status vs Planned](#current-status-vs-planned)
9. [Cross-References](#cross-references)

---

## Overview

TikNP testing spans unit, integration, and end-to-end layers across backend (NestJS) and frontend (React/Vite) workspaces. This guide consolidates commands, scripts, and known outcomes from source documentation.

**Key Sources:**
- `backend/package.json` scripts
- `docs/backend/TESTING_AUDIT.md` (placeholder — backend not in workspace at time of writing)
- `docs/backend/pages/FOLLOWING_PAGE_TEST_REPORT.md` (12 unit tests passing, 2026-era)
- `docs/backend/pages/FOLLOWING_PAGE_BACKEND.md` (test file listing)
- `tools/stage2-2-harness/README.md` (browser WebRTC harness)
- `docs/live-mediamtx/STAGE_3_LOCAL_E2E_EXECUTION_GUIDE.md` (Stage 3 E2E guide, 2026-11-27)

---

## Backend Testing

### Commands (from `backend/package.json`)

| Command | Description |
|---------|-------------|
| `npm test` | Run unit tests: `node test/unit/run-tests.js && node test/unit/explore-tests.js` |
| `npm run test:watch` | Watch mode with Vitest |
| `npm run test:cov` | Coverage with Vitest |
| `npm run test:debug` | Debug with inspector |
| `npm run test:e2e` | E2E tests with Vitest (`vitest.config.e2e.ts`) |

### Test Files (from `FOLLOWING_PAGE_BACKEND.md`)

| File | Description |
|------|-------------|
| `backend/test/unit/run-tests.js` | Unit test runner (12 tests, all passing) |
| `backend/test/unit/explore-tests.js` | Additional exploration tests |
| `backend/src/follows/services/__tests__/follows.service.spec.ts` | Follows service TypeScript tests |
| `backend/src/posts/services/__tests__/posts.service.spec.ts` | Posts service TypeScript tests |
| `backend/src/auth/services/__tests__/auth.service.spec.ts` | Auth service TypeScript tests |
| `backend/test/unit/live-sessions-tests.ts` | LIVE sessions unit tests (PASS as of 2026-11-16) |
| `backend/test/unit/mediamtx-tests.ts` | MediaMTX unit tests (5 passed, 2026-11-16) |

### Test Environment (from `FOLLOWING_PAGE_TEST_REPORT.md`)

- **Node.js:** v24.14.0
- **npm:** 11.9.0
- **TypeScript compilation:** Passed (0 errors)
- **NestJS build:** Passed
- **Test database:** Mock repositories (PostgreSQL not available in test environment)
- **Redis:** Not available; caching not tested

### Known Limitations (from `FOLLOWING_PAGE_TEST_REPORT.md`)

- PostgreSQL database not available in test environment; tests use mocked repositories
- Redis not available; caching not tested
- E2E tests against a real database not yet implemented
- Media storage service not implemented; media URLs are placeholder paths

---

## Frontend Testing

### Commands (from workspace conventions)

| Command | Description |
|---------|-------------|
| `node --test test/*.test.ts` | Run Node.js native tests (if configured) |
| `tsc -b` | TypeScript build check (project references) |
| `vite build` | Production build verification |

### Workspace Scripts (from root `package.json`)

```json
{
  "scripts": {
    "dev:user": "npm run dev --workspace apps/user",
    "dev:admin": "npm run dev --workspace apps/admin",
    "build:user": "npm run build --workspace apps/user",
    "build:admin": "npm run build --workspace apps/admin",
    "build": "npm run build:user && npm run build:admin"
  }
}
```

> **Note:** Frontend test scripts are not explicitly defined in root `package.json`. Check `apps/user/package.json` and `apps/admin/package.json` for project-specific test commands (typically `vitest` or `npm test`).

---

## Verify Scripts

These TypeScript verification scripts are referenced in the codebase for manual/runtime validation of specific domains. They are **not** part of automated `npm test`.

| Script | Domain | Purpose |
|--------|--------|---------|
| `wallet.verify.ts` | Wallet | Verify wallet operations (balance, transactions, fees) |
| `earnings.verify.ts` | Earnings | Verify creator earnings calculations and payouts |
| `withdrawals.verify.ts` | Withdrawals | Verify withdrawal requests, processing, fee application |
| `live.verify.ts` | Live | Verify LIVE session lifecycle, tokens, WebRTC |
| `gift.verify.ts` | Gifts | Verify gift sending, receiving, conversion to diamonds/coins |
| `admin-rbac.verify.ts` | Admin RBAC | Verify admin role-based access control enforcement |

**Execution pattern (example):**
```bash
cd backend
npx tsx verify/wallet.verify.ts
```

> **Status:** These scripts are referenced in documentation but their current implementation state and pass/fail outcomes are **NOT TESTED** in this consolidation. They require manual execution against a running backend with valid data.

---

## Stage 2.2 Browser Harness

**Source:** `tools/stage2-2-harness/README.md`

### Description
Isolated verification harness for TikNP Live Stage 2 runtime evidence.

- **Not production code** — not part of Creator Studio or production WebRTC UI
- Uses real authenticated backend APIs, real MediaMTX v1.21.3 WHIP/WHEP signaling
- Headless browser WebRTC with **synthetic fake-device media tracks** (`--use-fake-device-for-media-stream`)
- Generates actual WebRTC publish/read traffic
- Does **not** modify session state directly in DB/Redis
- Does **not** log publishing/JWT secrets

### Run Command
```bash
# From repo root
node tools/stage2-2-harness/run.mjs
```

### Output
Sanitized evidence JSON/log snapshots under `tools/stage2-2-harness/evidence/`.

### Status
- Harness exists and is runnable
- Evidence generation confirmed
- **NOT EXECUTED** in this consolidation

---

## Stage 3 Local E2E

**Source:** `docs/live-mediamtx/STAGE_3_LOCAL_E2E_EXECUTION_GUIDE.md` (2026-11-27)

### Status
**Stage 3 NOT VERIFIED.** This guide prepares safe local credential setup and execution flow; it does not run or pass the browser harness.

### Preconditions
- Docker services healthy: `tiknp-backend`, `tiknp-postgres`, `tiknp-mediamtx`, `tiknp-redis`
- API reachable: `http://localhost:3001/api/v1`
- MediaMTX WebRTC/control reachable: `http://localhost:8889/`, `http://localhost:9997/v3/paths/list`
- Two dedicated local E2E accounts (creator/viewer) or ability to register new accounts

### Credential Setup
```powershell
# From project root, dot-source to persist env vars in session
cd C:\Users\Bishal\OneDrive\Desktop\Projects\TikNP
. .\tools\stage2-2-harness\setup-stage3-local.ps1
```

Script behavior:
- Defaults to local API base `http://localhost:3001/api/v1`; refuses non-local unless `-AllowNonLocalApi`
- Prompts for creator/viewer usernames/passwords (`Read-Host -AsSecureString`)
- Per account: **Login (L)** existing or **Register (R)** new with explicit `CREATE` confirmation
- Exports `TEST_CREATOR_USERNAME`, `TEST_CREATOR_PASSWORD`, `TEST_VIEWER_USERNAME`, `TEST_VIEWER_PASSWORD` only after both accounts authenticated
- Never writes credentials to files, logs, evidence, or Git

### Harness Execution
```powershell
node --check tools/stage2-2-harness/run-stage3.mjs
$syntaxExit = $LASTEXITCODE

node tools/stage2-2-harness/run-stage3.mjs
$harnessExit = $LASTEXITCODE

"SYNTAX_EXIT_CODE=$syntaxExit"
"HARNESS_EXIT_CODE=$harnessExit"
```

### Evidence Location
```
tools/stage2-2-harness/evidence/stage3-phase1-evidence-<timestamp>.json
```

### Gate
Stage 3 may be marked **RESTORED** only if real browser E2E run passes all required assertions and cleanup is verified. If any required assertion fails, is NOT_TESTED, or credentials unavailable, keep Stage 3 **NOT VERIFIED** and do not start Stage 4.

---

## Test Outcomes Summary

### Following Page Backend (2026-era, from `FOLLOWING_PAGE_TEST_REPORT.md`)

| Category | Tests | Passed | Failed | Date |
|----------|-------|--------|--------|------|
| FollowsService | 9 | 9 | 0 | 2026-era |
| AuthService | 3 | 3 | 0 | 2026-era |
| **Total** | **12** | **12** | **0** | |

**Test Coverage Details:**
- Follow public user returns accepted
- Reject self-follow
- Reject follow of non-existent user
- Reject follow of blocked user
- Create pending follow for private account
- Unfollow returns unfollowed status
- Unfollow non-followed user returns not_following
- Reject self-unfollow
- getFollowStatus returns following
- getFollowStatus returns null when no follow
- Generate tokens returns access token
- Validate user returns null when not found

### LIVE Sessions Unit Tests (2026-11-16, from `LIVE_RUNTIME_ERRORS_REPAIR_REPORT.md`)

| Test Suite | Command | Result |
|------------|---------|--------|
| LIVE sessions | `npx tsx test/unit/live-sessions-tests.ts` | **PASS** |
| MediaMTX | `npx tsx test/unit/mediamtx-tests.ts` | **PASS** (5 passed, 0 failed) |
| Backend build | `npm run build` | **PASS** |
| Backend typecheck | `npx tsc -p tsconfig.json --noEmit` | **PASS** (with pre-existing TS5107 warning) |
| Frontend typecheck | `npx tsc -b --pretty false` (apps/user) | **PASS** |
| Frontend production build | `vite build` | **NOT EXECUTED** |

### Gift Tests (referenced in repair report)

| Test | Status |
|------|--------|
| Gift tests | 3 tests (referenced, outcome not detailed) |

### Element Color Tests (referenced in repair report)

| Test | Status |
|------|--------|
| Element color | 77 tests (referenced, outcome not detailed) |

### Mocks (referenced in repair report)

| Area | Mocks |
|------|-------|
| Following | 12/12 mocks passing |

---

## Untested Areas (Explicitly Marked)

| Area | Status | Notes |
|------|--------|-------|
| PostgreSQL integration tests | **NOT TESTED** | Tests use mocked repositories; no real DB in test env |
| Redis caching tests | **NOT TESTED** | Redis not available in test environment |
| E2E tests against real database | **NOT TESTED** | Not yet implemented |
| Media storage service | **NOT TESTED** | Not implemented; media URLs are placeholders |
| Frontend component tests | **NOT TESTED** | No test commands documented in root package.json |
| Frontend E2E (Playwright/Cypress) | **NOT TESTED** | Not documented |
| Admin RBAC verification script | **NOT TESTED** | Referenced only; no execution evidence |
| Wallet/earnings/withdrawals verify scripts | **NOT TESTED** | Referenced only; no execution evidence |
| Gift verify script | **NOT TESTED** | 3 tests referenced; no details |
| Stage 2.2 harness full run | **NOT TESTED** | Harness exists; not executed in consolidation |
| Stage 3 Local E2E | **NOT VERIFIED** | Guide exists; no browser run executed |
| Authenticated browser Socket.IO handshake | **NOT RUNTIME VERIFIED** | Code fixes applied; no browser/E2E automation |
| Authenticated browser join/connection-status/chat | **NOT RUNTIME VERIFIED** | Requires interactive session with valid credentials |

---

## Current Status vs Planned

| Area | Current Status | Planned / Gap |
|------|----------------|---------------|
| Backend unit tests | 12 passing (Follows/Auth); LIVE/MediaMTX passing | Add integration tests with real DB |
| Backend E2E tests | `test:e2e` script exists (Vitest config) | Implement E2E scenarios |
| Frontend tests | Not documented in root scripts | Add vitest/playwright to workspace scripts |
| Verify scripts | 6 scripts referenced | Execute and document outcomes |
| Stage 2.2 harness | Runnable, produces evidence | Integrate into CI for Live regression |
| Stage 3 E2E | Guide ready, NOT VERIFIED | Execute with valid credentials |
| Test database | Mock only | Provision test PostgreSQL for integration |
| Coverage reporting | `test:cov` script exists | Enforce coverage thresholds in CI |

---

## Cross-References

- [Development Setup](../development/DEVELOPMENT_SETUP.md) — Running services for testing
- [Environment Configuration](../development/ENVIRONMENT_CONFIGURATION.md) — Test environment variables
- [Troubleshooting](../development/TROUBLESHOOTING.md) — Test failures and fixes
- [Backend Architecture](../architecture/BACKEND_ARCHITECTURE.md) — Module structure under test
- [Live Testing and Verification](../live/LIVE_TESTING_AND_VERIFICATION.md) — Stage 2.2 harness details, Stage 3 E2E guide
- [Following Page Backend](../backend/pages/FOLLOWING_PAGE_BACKEND.md) — Test file listing and commands
- [Following Page Test Report](../backend/pages/FOLLOWING_PAGE_TEST_REPORT.md) — 12-test baseline