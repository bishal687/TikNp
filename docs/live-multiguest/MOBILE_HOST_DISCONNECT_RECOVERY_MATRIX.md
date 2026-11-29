# Mobile Host Disconnect Recovery Matrix

Maps every host interruption scenario to expected vs actual behavior. "Actual" = current implementation state from source audit.

| # | Scenario | Detectable signals | Current behavior | Expected behavior | Status |
|---|---|---|---|---|---|
| 1 | End LIVE pressed | explicit API call | Full termination, idempotent | Same | PASS |
| 2 | Brief notification shade pull | none (app stays foreground) | Session unaffected | Unaffected | PASS |
| 3 | Home button / app switch <30s | `visibilitychange` hidden | Publisher keeps running; OS may throttle encode | Keep session; allow resume | PARTIAL — no explicit grace handling; relies on MediaMTX continuity |
| 4 | App switch >30s (iOS) | `visibilitychange` + likely track `ended` | iOS suspends capture → MediaMTX sees publish loss → INTERRUPTED | INTERRUPTED + recovery window | PARTIAL — INTERRUPTED reached but no deadline |
| 5 | Screen lock | same as #4 | Same as #4 | Same | PARTIAL |
| 6 | Phone call (audio interruption) | `track.onmute`/`onaudioprocess` interruption | No handler — audio may drop silently; video may continue | Pause/notify; resume after call | FAIL — no audio-interruption handling |
| 7 | Wi-Fi → mobile data | ICE `disconnected`→`failed` | Publisher ICE restart → reconnecting → recovered if quick | Auto-recover | PARTIAL — works if <ICE timeout; no UI in quick-start |
| 8 | Total network loss | ICE failed, socket disconnect | INTERRUPTED after MediaMTX poll | INTERRUPTED + deadline | PARTIAL |
| 9 | Network returns <deadline | publisher reconnect or re-prepare | Session resumable via prepare+publish | Resume within grace | PARTIAL — path exists, UX unverified |
| 10 | Browser reload | page unload (unreliable) | Publisher GC'd → MediaMTX loss → INTERRUPTED | Same + guided rejoin | PARTIAL |
| 11 | Tab close (mobile browser) | unreliable | Same as #10 | Same | PARTIAL |
| 12 | Force-close / PWA kill | none client-side | Same as #10 — server-side detection only | Same + deadline | PARTIAL |
| 13 | Never reconnects | — | **INTERRUPTED forever** | Auto-END after deadline | **FAIL** |
| 14 | Guest present during host drop | guest WHEP continues | Guests keep watching frozen/orphaned stage; can keep publishing to path until session ends | Guests notified; publishing paused; session ends at deadline | PARTIAL |
| 15 | Second device same account | two publishers same path | Unverified — MediaMTX may allow path conflict or kick | Defined policy needed | NOT_TESTED |
| 16 | Backend restart mid-LIVE | startup recovery | `recoverRuntimeState` reconciles sessions | Same | PASS |
| 17 | MediaMTX restart | path loss | Sessions → INTERRUPTED/failed via state poll | Recover or terminate | PARTIAL |
| 18 | Redis restart | presence loss | Viewer counts reset; sessions unaffected (DB authoritative) | Same | PARTIAL — NOT_TESTED under real restart |

## Recovery deadline recommendation

No existing config value found (`LIVE_READ_TOKEN_TTL_SECONDS=120` is viewer-token TTL only). Recommend:

```
LIVE_INTERRUPTED_RECOVERY_MINUTES = 10   (env-configurable)
LIVE_WATCHDOG_INTERVAL_SECONDS   = 60
```

Trade-offs: <5 min kills legitimate lock-screen resumes on slow devices; >15 min leaves dead streams in discovery. 10 min is the common live-streaming convention. Watchdog must use Redis-based distributed lock (e.g. `SET NX EX`) so only one instance sweeps — the current in-memory `recoveryInProgress` flag is insufficient for multi-instance deploys.
