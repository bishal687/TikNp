# Stage 4 Recovery Browser Harness — Usage Guide

## Environment Variables

```powershell
$env:TEST_CREATOR_USERNAME = 'stage22creator1'
$env:TEST_CREATOR_PASSWORD = '<set-securely>'
$env:API_BASE = 'http://localhost:3001/api/v1'
```

## Prerequisites

1. **Docker services running**: backend, postgres, mediamtx, redis
2. **Edge browser**: `C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`
3. **Node.js**: v20+ (backend uses v20.18.1)
4. **Test accounts**: Set via environment variables `TEST_CREATOR_USERNAME` and `TEST_CREATOR_PASSWORD`

## Execution

```powershell
cd C:\Users\Bishal\OneDrive\Desktop\Projects\TikNP\tools\stage2-2-harness
node run-stage4-recovery-browser.mjs
```

## Harness Architecture

- Reuses `harness-server.mjs` for WHIP/WHEP signaling
- Reuses `api()`, `dbQuery()`, `redisQuery()` patterns from existing harnesses
- Uses Edge headless with fake media devices
- Separate browser contexts for creator and viewer
- Bounded health polling for backend recovery (90s timeout)
- Docker log polling for `LIVE recovery:` completion message

## Evidence

Output: `tools/stage2-2-harness/evidence/stage4-recovery-browser-*.json`

## Known Limitations

1. Edge browser required (Windows only)
2. Fake media devices may not produce real RTP in all configurations
3. Docker restart during test can cause temporary connectivity loss
4. Recovery takes 25-50 seconds
5. MediaMTX publisher survival after backend restart depends on backend not sending kick command during recovery

## Implemented vs Executed

| Test | Implemented | Executed | Result |
|------|-------------|----------|--------|
| A (Real publisher recovery) | Yes | No | NOT TESTED |
| I (Real viewer presence) | Yes | No | NOT TESTED |
| Test C (10 concurrent END) | Yes | No | OPEN |
| E2 (Redis-optional) | Documented | No | NOT TESTED |
