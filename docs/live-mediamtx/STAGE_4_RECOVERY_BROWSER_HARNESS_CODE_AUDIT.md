# Stage 4 Recovery Browser Harness — Code Audit

**Date**: 2026-11-23
**Auditor**: Kilo Code
**Scope**: Code-level audit of planned browser recovery harness

---

## Files Inspected

| File | Exists | Notes |
|------|--------|-------|
| `tools/stage2-2-harness/run-stage4-recovery-browser.mjs` | NO | Not yet created — harness is planned but not implemented |
| `tools/stage2-2-harness/harness-server.mjs` | YES | Existing WHIP/WHEP signaling server |
| `tools/stage2-2-harness/run-stage4-phase1.mjs` | YES | Stage 4.1 concurrency harness |
| `tools/stage2-2-harness/run-stage4-phase2.mjs` | YES | Stage 4.2 recovery harness |
| `docs/live-mediamtx/STAGE_4_RECOVERY_BROWSER_HARNESS_REPORT.md` | YES | Created earlier this session |
| `docs/live-mediamtx/STAGE_4_RECOVERY_BROWSER_HARNESS_USAGE.md` | YES | Created earlier this session |

## Critical Finding: Harness Not Implemented

The file `tools/stage2-2-harness/run-stage4-recovery-browser.mjs` does not exist. The report and usage guide describe a planned harness that has not been written. No browser recovery tests have been implemented or executed.

## Security Findings

1. **Plaintext credential in usage guide** (FIXED): `STAGE_4_RECOVERY_BROWSER_HARNESS_USAGE.md` contained `stage22creator1 / TestPass123!`. Removed and replaced with environment variable instructions.

2. **Credential in existing harness**: `run-stage4-phase1.mjs` and `run-stage4-phase2.mjs` contain hardcoded credentials (`stage22creator1` / `TestPass123!`). These predate this task and are in existing files. Recommend rotating these credentials.

3. **No credential rotation has been performed.** The exposed credentials should be rotated.

## Harness Implementation Defects

1. **Harness file does not exist** — Cannot audit implementation that doesn't exist.
2. **No real browser WHIP publishing** in recovery harness — Stage 3 harness has this but it's not integrated.
3. **No WHEP viewer integration** — No viewer browser context in recovery harness.
4. **No concurrent END request implementation** — Stage 4.1 Test C not implemented.

## Missing Assertions

- No assertion that publisher RTP packets increase after recovery
- No assertion that viewer count matches actual MediaMTX readers
- No assertion that 10 concurrent END requests produce exactly one terminal transition
- No assertion that publish token is rejected after reuse

## Redis Architecture

Redis is **mandatory** for the current LIVE feature set:
- Viewer presence tracking (`live:session:{id}:viewer_count`)
- Viewer sets (`live:session:{id}:viewers`)
- Session state caching (`live:session:{id}:state`)
- Heartbeat TTL management

Without Redis: viewer presence, viewer counts, and ephemeral state unavailable. Database remains authoritative for session lifecycle. Recovery can proceed without Redis (skips Redis reconciliation) but viewer features are degraded.

## Safety Assessment

**The harness is NOT safe to execute** because it does not exist. The documentation describes a planned implementation that has not been written.

## PowerShell Environment Setup (Safe)

```powershell
$env:TEST_CREATOR_USERNAME = 'stage22creator1'
$env:TEST_CREATOR_PASSWORD = '<set-securely>'
$env:API_BASE = 'http://localhost:3001/api/v1'
```

## Gate Decision

**NOT APPROVED** — Harness not implemented. Stage 4.3 not started. A, I, Test C remain unverified.
