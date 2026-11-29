# Mobile LIVE Audit — Final Approval Gate

## Executive summary

The mobile LIVE **experience layer is strong** — fullscreen stage, snap-scroll discovery feed with real WHEP playback, TikTok-style rail/sheets/gestures, safe-area handling, direct Go LIVE flow. The **lifecycle layer is half-complete**: explicit termination is robust and verified, but automatic host-departure handling has a critical hole — INTERRUPTED sessions never expire.

## Blocking findings

| ID | Severity | Finding |
|---|---|---|
| F-01 | **CRITICAL** | No periodic watchdog: force-closed/backgrounded-killed hosts leave sessions INTERRUPTED forever (live-sessions.service.ts — recovery only at startup, ~L112) |
| F-02 | **HIGH** | WHIP publish 401 unresolved — auth chain fixed (proxy→local backend) but publish token validation still fails; Go LIVE cannot complete until diagnosed |
| F-03 | **HIGH** | `RedisRateLimitGuard` crashes on LiveGateway (`remoteAddress` undefined) — WS rate limiting broken |
| F-04 | **MEDIUM** | No audio-interruption (phone call) handling on mobile hosts |
| F-05 | **MEDIUM** | Quick-start flow lacks camera-flip and reconnect UI |
| F-06 | **MEDIUM** | `recoveryInProgress` flag is per-instance — unsafe for multi-instance deployment |

## What works (verified)

- Explicit End LIVE: full lifecycle, idempotent, token revocation, MediaMTX cleanup — **verified live**
- Startup recovery reconciles stale sessions (49 reconciled on boot)
- Mobile UI: safe areas, snap feed, sheets, gestures, guest spotlight — source-verified
- Backend auth endpoint correctly rejects invalid tokens (manually tested)

## Recommended first implementation phase

**Phase A — Lifecycle watchdog (backend-only, lowest risk):**
1. Add `LIVE_INTERRUPTED_RECOVERY_MINUTES` (default 10) + `LIVE_WATCHDOG_INTERVAL_SECONDS` (default 60) config.
2. Periodic sweep: find INTERRUPTED sessions older than deadline → call existing `endSession` path.
3. Redis `SET NX EX` distributed lock so one instance sweeps.
4. Fix `RedisRateLimitGuard` WS `remoteAddress` crash.

**Phase B — Publish auth fix:** add temporary `authorizePublish` reason logging, retry Go LIVE, fix token path.

**Phase C — Mobile resilience:** camera flip in quick-start, audio-interruption handler, reconnect UI.

## Decision

**NOT APPROVED — CRITICAL LIFECYCLE OR MOBILE DEFECTS**

Reason: F-01 (zombie INTERRUPTED sessions) and F-02 (Go LIVE cannot complete) are release-blocking. The UI work is ahead of the infrastructure — publish auth and session expiry must be fixed before mobile LIVE can be called reliable.
