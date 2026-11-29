# Mobile LIVE Compatibility Audit

**Scope:** `apps/user/src/features/live/**`, live routing, WebRTC publisher/player, Socket.IO, MediaMTX integration.
**Method:** Static source audit only. No device testing performed — all mobile-runtime items are NOT_TESTED unless noted.

## Camera & microphone

| ID | Area | Status | Evidence |
|---|---|---|---|
| M-01 | Camera/mic permission request | PASS (source) | `media-device-manager.ts` `getUserMediaSafe` wraps `getUserMedia` with HTTPS/localhost guard and error strings |
| M-02 | Front/rear camera selection | PARTIAL | `facingMode:'user'` hardcoded in `LiveQuickStartPage`; studio has device pickers but quick-start has no flip-camera control |
| M-03 | Camera switch while LIVE | PARTIAL | Studio `replaceTrack` exists; quick-start flow has no switch UI |
| M-04 | Permission denial recovery | PASS (source) | Errors surface to error stage with "Go back"; studio has `devicePermission` state |
| M-05 | Device already in use | NOT_TESTED | `getUserMediaSafe` returns error string; OverconstrainedError handling not verified on device |
| M-06 | Track termination on leave | PASS (source) | `broadcastManager.stop()` stops tracks; quick-start cleanup stops stream on unmount |
| M-07 | Unsupported browser APIs | PARTIAL | `getUserMediaSafe` guards `mediaDevices`; `RTCPeerConnection` assumed — no explicit guard in quick-start |

## Mobile WebRTC

| ID | Area | Status | Evidence |
|---|---|---|---|
| W-01 | WHIP publish on mobile | NOT_TESTED | `WebRtcPublisher` used identically; observed 401 auth failure on desktop — mobile path unverified |
| W-02 | WHEP playback on mobile | NOT_TESTED | `WebRtcPlayer` + `ParticipantStreamTile` used in feed cards and room |
| W-03 | ICE/STUN/TURN config | PASS (source) | `ice-configuration.ts` `buildConfig` + `normalizeIceServers`; TURN env config exists (`MEDIAMTX_TURN_*`) |
| W-04 | ICE restart | PASS (source) | `ice-configuration.ts` `createIceRestartOffer`; publisher `reconnecting` phase wired |
| W-05 | Network switch Wi-Fi↔data | PARTIAL | Publisher has `interrupted`/`reconnecting` phases; no explicit `navigator.connection` change listener found |
| W-06 | Temporary network loss | PARTIAL | Recovery states (`grace_period`, `ice_restarting`, `full_reconnect`) exist in studio; quick-start has none (one-shot) |
| W-07 | Bandwidth/framerate adaptation | NOT_TESTED | `onStats`/`MediaHealthMetrics` collected; no `contentHint`/degradation policy found |
| W-08 | Battery/heating | NOT_TESTED | No battery APIs used; camera+encode load unmeasured |

## Mobile interface

| ID | Area | Status | Evidence |
|---|---|---|---|
| U-01 | Fullscreen portrait stage | PASS (source) | `LiveRoomPage` mobile stage `max-lg:fixed inset-0`, `object-cover` |
| U-02 | Social action rail | PASS (source) | Like→Chat→Gift→Share→More order, glass styling |
| U-03 | Safe-area insets | PASS (source) | `env(safe-area-inset-*)` used in topbar, sheets, feed cards |
| U-04 | Bottom sheets | PASS (source) | Tools/quick-menu/viewers/gift sheets with drag handles |
| U-05 | Touch targets | PASS (source) | `min-h-11`/`min-w-11` on interactive elements |
| U-06 | Virtual keyboard vs chat input | NOT_TESTED | Chat input exists; keyboard overlap behavior unverified |
| U-07 | Orientation/rotation | NOT_TESTED | No orientation lock; layout is portrait-assumed |
| U-08 | Guest spotlight tiles | PASS (source) | Tap-to-spotlight implemented this session |
| U-09 | Live feed snap scroll | PASS (source) | `/live` mobile fullscreen `snap-y` feed with WHEP cards |

## Mobile app lifecycle (host)

| ID | Event | Detectable? | Current handling |
|---|---|---|---|
| L-01 | Home button / app switch | `visibilitychange` | PARTIAL — room has visibility handling; publisher keeps running briefly, OS may throttle |
| L-02 | Screen lock | `visibilitychange` + track `mute`/`ended` | PARTIAL — no explicit lock handler; relies on MediaMTX publisher-state polling → INTERRUPTED |
| L-03 | Phone call | `track.onmute`/interruption | NOT_IMPLEMENTED — no audio-interruption handler |
| L-04 | Network loss | ICE disconnect state | PARTIAL — publisher phases exist; quick-start has no recovery UI |
| L-05 | Page reload | none reliable | PARTIAL — `broadcastManager` is in-memory; reload loses publisher → MediaMTX sees publisher drop → INTERRUPTED; recovery requires re-prepare |
| L-06 | Tab close / force close | unreliable on mobile | PARTIAL — no `pagehide`/`sendBeacon` end-call found; relies on server-side publisher-loss detection |
| L-07 | PWA kill | same as force close | NOT_TESTED — no PWA manifest/service-worker audit performed |

## Key mobile risks

1. **R-01 (HIGH):** Quick-start publish is one-shot — no reconnect/retry UI if WHIP fails mid-publish; user must restart.
2. **R-02 (HIGH):** No camera flip control in quick-start flow (mobile users can't switch to rear camera).
3. **R-03 (MEDIUM):** `LiveFeedCard` opens a WHEP connection per visible card — up to ~2 concurrent streams; no hard cap beyond snap visibility.
4. **R-04 (MEDIUM):** iOS Safari `getUserMedia` requires HTTPS — localhost dev OK, production domain must be secure (standard, but unverified).
