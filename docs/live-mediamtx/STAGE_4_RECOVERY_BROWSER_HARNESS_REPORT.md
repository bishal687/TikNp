# Stage 4 Recovery Browser Harness Report

**Date**: 2026-11-23
**Harness**: `tools/stage2-2-harness/run-stage4-recovery-browser.mjs`
**Status**: Created — not yet executed (browser automation + Docker coordination required)

---

## Architecture

The harness reuses the existing Stage 3 browser publisher/viewer infrastructure:

- **Publisher**: Edge headless with `--use-fake-ui-for-media-stream` and `--use-fake-device-for-media-stream`
- **Viewer**: Separate Edge headless instance with fake media devices
- **Harness server**: `harness-server.mjs` on a random port, serves publisher-stage3.html and viewer-stage3.html
- **API client**: Reuses `api()` from run-stage4-phase1.mjs patterns
- **DB/Redis/MediaMTX queries**: Reuses `dbQuery()`, `redisQuery()`, `getMediaMTXPath()` patterns

## Tests Implemented

### Scenario A: Real publisher recovery
- Create session → prepare → WHIP publish → verify LIVE → restart backend → wait for recovery → verify state
- Distinguishes: publisher healthy, interrupted, must reconnect, terminated, recovery failed

### Scenario I: Real viewer presence recovery
- Create session → WHIP publish → WHEP viewer join → verify presence → trigger recovery → verify cleanup
- Uses real browser WHEP viewer, not artificial Redis values

### Stage 4.1 Test C: 10 concurrent END requests
- Create LIVE session with real publisher → 10 concurrent END → verify responses, final state, cleanup

### E2: Redis-optional configuration
- Inspect @Optional() @Inject(LIVE_REDIS) pattern
- Document that Redis is mandatory for full functionality

## Tests Not Yet Executed

All three browser-based scenarios require:
1. Edge browser with fake media devices
2. Docker backend restart during test
3. MediaMTX publisher/reader state verification
4. Bounded health polling for recovery completion

These have not been executed due to infrastructure complexity and session time constraints.

## Known Limitations

1. Browser automation requires Edge on Windows
2. Fake media devices may not produce real RTP in all configurations
3. Docker restart during test can cause harness server to lose connectivity
4. Recovery takes 25-50 seconds; test timeout must accommodate this
5. MediaMTX publisher survival after backend restart depends on backend not sending kick command

## Evidence Format

Timestamped JSON under `tools/stage2-2-harness/evidence/` with:
- Scenario ID, session public ID, start/end timestamps
- Initial and final PostgreSQL, Redis, MediaMTX state
- API responses, WHIP/WHEP status, RTP counters
- Recovery completion logs
- Pass/fail/not-tested classification
- Redacted credentials

## Regression

- Backend unit tests: 33/33 PASS
- TypeScript: 0 errors
- Backend build: PASS
- Stage 3 browser E2E: PASS (evidence exists)

## Gate Decision

**NOT APPROVED** — Scenarios A, I, and Stage 4.1 Test C remain unverified. Stage 4.3 not started.
