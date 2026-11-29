# Mobile LIVE Testing Strategy

## Test layers

| Layer | What it proves | Status |
|---|---|---|
| Static source audit | Code paths exist | DONE (this audit) |
| Unit tests | Service logic (endSession, authorizePublish, state machine) | PARTIAL — backend has some tests; live lifecycle coverage unverified |
| Integration tests | API + DB + MediaMTX auth hook | PARTIAL — auth endpoint manually verified this session |
| Browser tests (desktop) | WHIP/WHEP, UI flows | PARTIAL — blocked by WHIP 401 under investigation |
| Physical device tests | Real camera, OS lifecycle, network switching | NOT_TESTED — requires devices |

## Device matrix

| Platform | Browser | PWA | Priority |
|---|---|---|---|
| Android 12+ | Chrome | yes | P0 |
| iOS 16+ | Safari | yes (added-to-home-screen) | P0 |
| Android | Samsung Internet | — | P1 |
| iPadOS | Safari | — | P1 |
| Android tablet | Chrome | — | P2 |
| Desktop | Chrome/Edge | — | regression only |

## Host lifecycle test scenarios (physical device required)

For each: start LIVE via + → Go LIVE, then:

1. End LIVE normally → verify room closes, session ENDED, path removed.
2. Home button 10s → return → verify stream resumes or INTERRUPTED→recover.
3. Lock screen 60s → unlock → verify.
4. Receive call mid-LIVE → verify audio interruption handling (expected FAIL today).
5. Toggle airplane mode 15s → restore → verify ICE recovery.
6. Switch Wi-Fi→data → verify reconnect.
7. Reload browser mid-LIVE → verify INTERRUPTED + rejoin path.
8. Force-close browser → wait deadline → verify auto-END (expected FAIL today — no watchdog).
9. Two guests + host drop → verify guest behavior at deadline.
10. Concurrent end requests (two tabs) → verify idempotency.

## Viewer-side scenarios

- Scroll live feed → verify only visible card streams (IntersectionObserver gate).
- Tap card → room opens with WHEP playing.
- Host ends → viewer sees ended state, no zombie playback.

## Pass criteria

A scenario passes only with on-device evidence (screen recording + backend log showing session state transition). Source inspection alone = PARTIAL at best.
