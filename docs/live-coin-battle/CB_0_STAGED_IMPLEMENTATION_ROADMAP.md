# CB-0 — Staged Implementation Roadmap

CB-0 audit complete → awaiting approval gate before CB-1.

| Stage | Scope | Gate | Depends on |
|---|---|---|---|
| CB-1 | Schema + domain design approval (entity delta, indexes, lifecycle states, unresolved product decisions) | Design sign-off | CB-0 docs |
| CB-2 | Invite/accept/pairing APIs (`POST /live/battles/invite`, `POST /live/battles/:id/respond` extended, list eligible LIVE creators) + backend tests | Backend tests | CB-1 |
| CB-3 | Lifecycle & sync: session-end coupling, expiry job, dual-room socket emit, reconnect snapshot | Runtime verification | CB-2 |
| CB-4 | Dual playback UX: battle screen with two WHEP streams (split/focus), score HUD, countdown, team select | Browser verification | CB-3 |
| CB-5 | Gift attribution & atomic scoring across two session ids; financial integrity tests | Financial tests | CB-2, CB-4 |
| CB-6 | Countdown/winner/results UX polish, rematch flow | Functional verification | CB-5 |
| CB-7 | Failure injection: disconnects, crashes, Redis loss, concurrent terminate, restart recovery | Failure tests | CB-3–CB-6 |
| CB-8 | Security/load/production audit | Final approval | all |

## Key dependencies & risks

- Dual WHEP playback bandwidth on mobile — verify before CB-4 UX commits (may need HLS fallback or focus-mode).
- `emitBattle` currently targets one session room — CB-3 must add second-room emit.
- `recordScore` signature takes one `sessionInternalId` — CB-5 must accept pair + derive side.
- Session lifecycle hooks (end/disconnect) don't currently know about battles — CB-3 adds listener.

## Unresolved product decisions (must be answered at CB-1 gate)

1. Duration options (3/5/10 min?)
2. Can viewers switch teams mid-battle?
3. Do pre-`active` gifts count?
4. Full coin value = battle points?
5. Temp disconnect grace period?
6. Winner = gift points only?
7. Immediate rematch allowed?
8. >2 creators future?

## Explicit non-goals for CB-1+

- No changes to wallet purchase fees or creator earnings split.
- No merging of the two LIVE sessions or ownership transfer.
- No media mixing server-side — client renders two independent streams.
