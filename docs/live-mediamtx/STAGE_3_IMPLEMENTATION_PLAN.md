# Stage 3 Implementation Plan: WebRTC Broadcasting Reliability, ICE Recovery, Reconnection & Stream Health

**Status**: AUDIT COMPLETE — Ready for Implementation Phase 2
**Date**: 2026-11-22
**Stage 2 E2E Evidence**: `tools/stage2-2-harness/evidence/stage2-2-evidence-2026-11-22T13-41-03-511Z.json`
**Master Tracker**: `docs/live-mediamtx/TIKNP_LIVE_MASTER_IMPLEMENTATION_TRACKER.md`

---

## 1. Executive Summary

Stage 2 E2E verification (automated browser harness) **PASSED** all 21 verification steps:
- WHIP publish → backend PREPARING → PUBLISHING → LIVE transition
- WHEP playback → media flowing → heartbeat → viewer leave → session END
- Database/Redis/MediaMTX state correlation verified
- Auth hook functional from both host and container-to-container

**Critical Blocker Resolved**: MediaMTX auth hook now uses `http://backend:3001/api/v1/internal/live/mediamtx/auth` (container-to-container), dev bypass enabled (`MEDIAMTX_ALLOW_INSECURE_HOOK_IN_DEV=true`), hook secret cleared, DTO includes all MediaMTX fields, migration drift fixed.

**Remaining Gap (Teardown Discrepancy)**: After session END, MediaMTX path remains `ready: true` with publisher source still active (`webRTCSession` id `ea5423f3-0f5d-429a-b5e9-574ea345fe8d`). Backend revokes token but does not actively terminate the MediaMTX publisher. Cleanup warning emitted: *"Publisher may still be active in MediaMTX; publish token revoked but active disconnect not confirmed by control plane."*

Stage 3 addresses WebRTC reliability: ICE recovery, graceful reconnection, stream health monitoring, and **complete publisher teardown**.

---

## 2. Current Architecture Audit

### 2.1 WebRTC Publisher (`apps/user/src/features/live/webrtc/webrtc-publisher.ts:1-114`)

**Current Behavior**:
- `WebRtcPublisher` class manages single `RTCPeerConnection`
- `start(maxAttempts=5)` → retry loop with exponential backoff (`connection-state.ts:3-7`)
- `connectOnce()`: creates PC, adds tracks, waits for ICE gathering (2s timeout), POSTs offer to WHIP URL with Bearer token, sets remote answer
- ICE/connection state callbacks emit phases: `ice_connecting` → `connected` → `media_flowing` / `interrupted`
- `stop()`: DELETE WHIP resource (Location header), `safeClosePc()`
- **No ICE restart logic** — on `iceConnectionState === 'failed'` or `disconnected`, only emits `interrupted` phase
- **No renegotiation** — tracks added once at startup, no `addTransceiver`/`replaceTrack` for device changes
- **No stats collection** — Creator Studio collects stats separately via `pc.getStats()` timer (4s interval)

**Deficiencies for Stage 3**:
| Deficiency | Impact | File:Line |
|------------|--------|-----------|
| No ICE restart on failure/disconnect | Permanent publish failure after network flap | `webrtc-publisher.ts:47-57` |
| No `onnegotiationneeded` handling | Cannot recover from renegotiation needs | Missing |
| No `replaceTrack` for device switching mid-session | Device switch requires full reconnect | Missing |
| No proactive stats/health emission | Studio stats timer is separate, not publisher-integrated | Missing |
| `waitForIceGatheringComplete` timeout hardcoded 2s | May cut off trickle ICE candidates | `webrtc-publisher.ts:81-95` |
| No connection state machine — phases only via callbacks | No internal recovery state tracking | Missing |

### 2.2 WebRTC Player (`apps/user/src/features/live/webrtc/webrtc-player.ts:1-104`)

**Current Behavior**:
- `WebRtcPlayer` mirrors publisher structure for WHEP playback
- `play(maxAttempts=5)` → retry loop with backoff
- `connectOnce()`: creates PC, adds recvonly transceivers, POSTs offer to WHEP URL, handles `ontrack`
- ICE/connection state callbacks identical to publisher
- `stop()`: DELETE WHEP resource, `safeClosePc()`

**Deficiencies for Stage 3**:
| Deficiency | Impact | File:Line |
|------------|--------|-----------|
| No ICE restart on failure/disconnect | Viewer stuck on network flap | `webrtc-player.ts:52-62` |
| No `onnegotiationneeded` handling | Cannot adapt to publisher track changes | Missing |
| No quality adaptation (simulcast/SVC) | No bandwidth adaptation | Missing |
| No stats/health emission | No QoE monitoring | Missing |
| No automatic reconnection after `stop()` called externally | Viewer must manually retry | Missing |

### 2.3 ICE Configuration (`apps/user/src/features/live/webrtc/ice-configuration.ts:1-40`)

**Current Behavior**:
- `normalizeIceServers()` parses backend-provided ICE servers (STUN/TURN)
- `withToken()` appends token to WHIP/WHEP URL query param
- `buildConfig()` constructs `WebRtcConnectionConfig`
- Backend provides ICE servers via `MediaMtxConfigService.getIceServers()` (`mediamtx.config.ts:64-82`) from `MEDIAMTX_STUN_URLS`, `MEDIAMTX_TURN_URLS`, credentials

**Deficiencies for Stage 3**:
| Deficiency | Impact | File:Line |
|------------|--------|-----------|
| No ICE candidate filtering/prioritization | Suboptimal path selection | Missing |
| No TURN-TCP/TLS fallback chain | Blocked UDP = no connectivity | Missing |
| No `iceTransportPolicy` configuration | Cannot force relay for testing | Missing |
| Token only in URL query, not SDP | Some servers expect token in SDP | `ice-configuration.ts:18-30` |

### 2.4 Media Device Manager (`apps/user/src/features/live/webrtc/media-device-manager.ts:1-29`)

**Current Behavior**:
- `enumerateDevices()` → cameras/microphones
- `getUserMediaSafe()` with constraint mapping and error normalization
- `stopStream()` stops all tracks
- Creator Studio (`LiveCreatorStudioPage.tsx:325-364`) uses `switchDevice()` to `removeTrack`/`addTrack` on existing stream

**Deficiencies for Stage 3**:
| Deficiency | Impact | File:Line |
|------------|--------|-----------|
| No `replaceTrack` on publisher PC | Device switch recreates stream but publisher doesn't renegotiate | Missing in `webrtc-publisher.ts` |
| No device change detection (`devicechange` event) | Silent device disconnect | Missing |
| No permission state persistence | Re-prompt on every preview | Missing |

### 2.5 Creator Studio (`apps/user/src/features/live/pages/LiveCreatorStudioPage.tsx:126-1040`)

**Current Behavior**:
- Full session lifecycle: create → prepare → preview → broadcast → verify → LIVE → end/cancel
- `startBroadcasting()` (line 448): orchestrates prepare, WHIP config, publisher start, verification polling (12×1.5s)
- Phase state machine: `idle` → `requesting_devices` → `preview_ready` → `authorizing` → `signaling` → `ice_connecting` → `connected` → `media_flowing` → `verifying` → `live` / `reconnecting` / `interrupted` / `failed` / `ended`
- Stats collection timer (4s) calls `pc.getStats()` for RTT/available bitrate
- `stopPublishingResources()` calls `publisher.stop()` → DELETE WHIP resource
- `stopBroadcasting()` / `cancelCurrentSession()` call backend stop/end/cancel with fallback chain

**Deficiencies for Stage 3**:
| Deficiency | Impact | File:Line |
|------------|--------|-----------|
| No publisher ICE restart trigger | On `interrupted` phase, only retries via `startBroadcasting` retry loop | `webrtc-publisher.ts:47-57` |
| Verification polling only, no proactive MediaMTX sync | Relies on backend `verifyPublisher` which queries MediaMTX | Missing |
| No stream health metrics exposed to creator | No bitrate/framerate/RTT alerts | Partial (stats timer only) |
| Device switch doesn't trigger publisher renegotiation | `switchDevice()` updates local stream only | `LiveCreatorStudioPage.tsx:325-364` |
| No graceful degradation (audio-only fallback) | Video failure = full publish failure | Missing |

### 2.6 Live Room / Player (`apps/user/src/features/live/pages/LiveRoomPage.tsx:46-372`)

**Current Behavior**:
- `useLiveSocket` for realtime viewer count/chat
- `startPlayback()` creates `WebRtcPlayer` with WHEP URL from backend
- Phase tracking: `idle` → `signaling` → `ice_connecting` → `connected` → `media_flowing` / `reconnecting` / `failed` / `ended`
- Session status change (via socket) triggers `player.stop()` on ENDED/FAILED/CANCELLED
- Retry button calls `retryPlayback()` → `startPlayback(playback)`

**Deficiencies for Stage 3**:
| Deficiency | Impact | File:Line |
|------------|--------|-----------|
| No automatic reconnection on `interrupted` | Viewer must click Retry | `LiveRoomPage.tsx:206` |
| No quality selection (simulcast layers) | No manual/auto bitrate switching | Missing |
| No playback stats/QoE display | No viewer-side health visibility | Missing |
| No `pagehide`/`visibilitychange` publisher notification | Backend heartbeat handles leave | Partial |

### 2.7 Backend Session Lifecycle (`backend/src/live/services/live-sessions.service.ts:194-280`)

**Current Behavior**:
- `endSession()` / `stopSession()` → `stopOrEnd()` (line 233):
  1. Transition to `ENDING`
  2. Set `publish_token_revoked_at`
  3. Check `mediaMtx.isPathPublishing(stream_path)` — if publishing, emit cleanup warning
  4. Expire viewer presence, deactivate endpoints, release assignments
  5. Set status `ENDED`, `ended_at`
- `cancelSession()` (line 202): similar but sets `CANCELLED`, skips `ENDING` transition
- `verifyPublisher()` (line 282): calls `verifyPublisherPublishing()` → `mediaMtx.isPathPublishing()` → if publishing, `transitionToLiveIfVerified()`
- `markPublishingByPath()` / `confirmPublishingState()` called from internal controller auth hook

**Deficiencies for Stage 3**:
| Deficiency | Impact | File:Line |
|------------|--------|-----------|
| No active publisher disconnect via MediaMTX API | Token revocation ≠ publisher disconnect | `live-sessions.service.ts:250-263` |
| No idempotent force-terminate endpoint | Cannot guarantee cleanup on retry | Missing |
| `isPathPublishing` only reads, doesn't act | Passive observation only | `mediamtx.service.ts:81-100` |
| No publisher heartbeat / liveness tracking | Backend unaware of publisher stall | Missing |

### 2.8 MediaMTX Integration (`backend/src/mediamtx/`)

**Current Behavior**:
- `MediaMtxClient`: HTTP client for Control API (`/v3/paths/get/:path`, `/v3/paths/list`)
- `MediaMtxService.isPathPublishing()`: checks `ready`, `sourceReady`, `source` fields
- `MediaMtxConfigService`: resolves config, ICE servers, external auth URL
- Auth hook: `LiveInternalController.mediamtxAuth()` (`live-internal.controller.ts:16-42`) handles `publish`/`read` actions, calls `authorizePublish()` → `markPublishingByPath()` → `confirmPublishingState()`
- Optional `mediamtxPublishHook` (`live-internal.controller.ts:44-62`) handles `ready`/`notready` actions

**MediaMTX v1.21.3 Protocol Behavior** (from Stage 2 evidence & source):
- WHIP endpoint: `POST /<path>/whip` → returns 201 + Location header + SDP answer
- WHEP endpoint: `POST /<path>/whep` → returns 201 + Location header + SDP answer
- External auth: `POST /api/v1/internal/live/mediamtx/auth` with `{action, path, token, ...}`
- Path state fields: `ready`, `available`, `online`, `source` (type `webRTCSession`), `readers[]`, `tracks[]`
- Control API: `GET /v3/paths/get/:path` returns full state; `GET /v3/paths/list` returns all paths
- **No DELETE path API in v1.21.3** — paths are config-driven (`pathDefaults`, `paths` regex)
- Publisher disconnect: MediaMTX detects via ICE/TCP close; no control-plane force-disconnect

**Deficiencies for Stage 3**:
| Deficiency | Impact | File:Line |
|------------|--------|-----------|
| No MediaMTX API to force publisher disconnect | Cannot actively terminate orphaned publisher | Protocol limitation |
| Auth hook `notready` action triggers `interruptByPath()` but no guarantee | Reactive only | `live-internal.controller.ts:56-58` |
| No publisher heartbeat from MediaMTX to backend | Backend polls, no push | Missing |
| Token revocation checked on new auth, not existing sessions | Existing publisher continues until disconnect | Protocol behavior |

### 2.9 Connection State Utilities (`apps/user/src/features/live/webrtc/connection-state.ts:1-15`)

**Current Behavior**:
- `sleep(ms)`, `backoffDelay(attempt, base=1000, cap=15000)` with jitter
- `safeClosePc(pc)`: nulls handlers, calls `pc.close()`

**Deficiencies for Stage 3**:
| Deficiency | Impact | File:Line |
|------------|--------|-----------|
| No ICE restart helper | Manual `pc.restartIce()` not wrapped | Missing |
| No connection health classification | Cannot distinguish transient vs permanent failure | Missing |

---

## 3. Teardown Discrepancy — Root Cause Analysis

**Evidence** (Stage 2 evidence lines 294-361, 749-789):
- Session END API returns `ENDED` with `cleanupWarning`
- DB: `status=ENDED`, `publish_token_revoked_at` set, `failure_reason` = cleanup warning
- Redis: `state=ENDED`
- MediaMTX: `ready=true`, `available=true`, `online=true`, `source={type:"webRTCSession", id:"ea5423f3..."}`, `readers[]` still contains viewer session

**Root Cause**:
1. Backend revokes publish token (`publish_token_revoked_at`) — affects **future** auth requests only
2. Existing WHIP session in MediaMTX continues because:
   - MediaMTX v1.21.3 does not re-authenticate existing WebRTC sessions
   - No control API to kill a specific `webRTCSession` source
   - Token is validated only on new WHIP/WHEP handshake
3. `mediaMtx.isPathPublishing()` reads `ready`/`source` → returns `publishing=true` → cleanup warning
4. Backend marks ENDED anyway (idempotent), but MediaMTX path stays active

**Impact**:
- Resource leak: MediaMTX keeps publisher resources allocated
- Reuse risk: New session with same path UUID would conflict (but UUID is unique per session)
- Security: Revoked token publisher can continue streaming until network disconnect

**Required Fix**: 
- Backend must call MediaMTX to terminate path *source* — but v1.21.3 has no such API
- Workaround: Use `runOnNotReady` hook or rely on ICE failure detection
- Stage 3 must implement **publisher-side graceful disconnect** (WHIP DELETE) + **backend verification** that source is gone

---

## 4. Proposed Recovery State Machine

### 4.1 Publisher Connection States

```
IDLE
  │
  ▼ (start)
SIGNALING ──(offer sent)──▶ ICE_GATHERING ──(complete)──▶ CONNECTING
  │                              │                        │
  │                              │ (timeout/fail)         │ (ICE connected)
  │                              ▼                        ▼
  │                         RETRY (backoff)           CONNECTED
  │                              │                        │
  │                              │ (max attempts)         │ (media flowing)
  ▼                              ▼                        ▼
FAILED ◀──────────────────────────────────────▶ MEDIA_FLOWING
  │                                                       │
  │                    ICE_FAILED / ICE_DISCONNECTED      │
  └──────────────────────────────┬───────────────────────┘
                                 ▼
                           INTERRUPTED
                                 │
                    ┌────────────┴────────────┐
                    ▼                         ▼
             ICE_RESTARTING            RECONNECTING
                    │                         │
          (pc.restartIce())           (new offer/WHIP)
                    │                         │
                    └────────────┬────────────┘
                                 ▼
                           CONNECTING → CONNECTED → MEDIA_FLOWING
```

### 4.2 Player Connection States

```
IDLE
  │
  ▼ (play)
SIGNALING ──(offer sent)──▶ ICE_GATHERING ──▶ CONNECTING ──▶ CONNECTED ──▶ MEDIA_FLOWING
  │                              │                │               │
  │                              │                │               │ (track received)
  │                              │                │               ▼
  │                              │                │         PLAYING
  │                              │                │               │
  │                              ▼                ▼               ▼
  │                         RETRY (backoff)  INTERRUPTED    INTERRUPTED
  │                              │                │               │
  │                              │ (max attempts) │               │
  ▼                              ▼                ▼               ▼
FAILED ◀──────────────────────────────────────────────────────────┘
                                 │
                    ┌────────────┴────────────┐
                    ▼                         ▼
             ICE_RESTARTING            RECONNECTING
                    │                         │
                    └────────────┬────────────┘
                                 ▼
                           CONNECTING → CONNECTED → MEDIA_FLOWING → PLAYING
```

### 4.3 Backend Session States (Extended)

```
CREATED → PREPARING → PUBLISHING → LIVE → ENDING → ENDED
                    │              │        │
                    │              │        └── CANCELLED (force)
                    │              │
                    │              └── INTERRUPTED (publisher lost, not yet ENDED)
                    │
                    └── FAILED (prepare/start error)
```

**New Transitions for Stage 3**:
- `LIVE` → `INTERRUPTED`: Publisher ICE disconnect detected (via auth hook `notready` or verification poll)
- `INTERRUPTED` → `LIVE`: Publisher ICE restart succeeds within grace period (configurable, default 30s)
- `INTERRUPTED` → `ENDING` → `ENDED`: Grace period expires, no recovery
- `ENDED`/`CANCELLED`/`FAILED` are terminal; idempotent re-call returns current state

---

## 5. Exact Files Requiring Changes

### 5.1 Frontend — WebRTC Core

| File | Changes Required |
|------|------------------|
| `apps/user/src/features/live/webrtc/webrtc-publisher.ts` | Add `restartIce()`, `onnegotiationneeded` handler, `replaceTrack()`, health stats emission, ICE restart state machine, configurable ICE gathering timeout |
| `apps/user/src/features/live/webrtc/webrtc-player.ts` | Add `restartIce()`, `onnegotiationneeded`, automatic reconnection on `interrupted`, quality adaptation hooks, health stats emission |
| `apps/user/src/features/live/webrtc/ice-configuration.ts` | Add `iceTransportPolicy`, TURN-TCP/TLS fallback chain, token-in-SDP option, candidate filtering |
| `apps/user/src/features/live/webrtc/connection-state.ts` | Add `restartIce(pc)`, `classifyConnectionHealth(pc)`, `ICE_RESTART_GRACE_MS` constant |
| `apps/user/src/features/live/webrtc/webrtc-types.ts` | Add `ICE_RESTART_GRACE_MS`, `HealthMetrics`, `RecoveryAction` types |
| `apps/user/src/features/live/webrtc/media-device-manager.ts` | Add `devicechange` listener, `replaceTrack` helper, permission persistence |

### 5.2 Frontend — Pages

| File | Changes Required |
|------|------------------|
| `apps/user/src/features/live/pages/LiveCreatorStudioPage.tsx` | Integrate publisher ICE restart callbacks, expose stream health metrics (bitrate/RTT/framerate), device switch → `publisher.replaceTrack()`, graceful degradation (audio-only), automatic reconnection UI |
| `apps/user/src/features/live/pages/LiveRoomPage.tsx` | Auto-reconnect on `interrupted` (configurable attempts), quality selector (simulcast layers), playback stats display, `pagehide`/`visibilitychange` → graceful leave |

### 5.3 Backend — Session Lifecycle

| File | Changes Required |
|------|------------------|
| `backend/src/live/services/live-sessions.service.ts` | Add `forceTerminatePublisher(path)` — calls MediaMTX to disrupt source (via config reload or path manipulation), `publisherHeartbeat(path)`, `getPublisherHealth(path)`, idempotent `endSession` with verified disconnect |
| `backend/src/live/services/live-sessions.service.ts` | Extend `stopOrEnd`: wait for `isPathPublishing=false` with timeout, then force cleanup warning if stuck |
| `backend/src/live/controllers/live-internal.controller.ts` | Enhance `mediamtxPublishHook`: on `notready`/`disconnect`, call `interruptByPath` with reason, emit `publisher.interrupted` event for gateway |
| `backend/src/live/live.gateway.ts` | Add `emitPublisherInterrupted(sessionId, reason)` for real-time Studio notification |

### 5.4 Backend — MediaMTX Integration

| File | Changes Required |
|------|------------------|
| `backend/src/mediamtx/mediamtx.client.ts` | Add `terminatePathSource(path)` — attempts POST `/v3/paths/kick/:path` if available in v1.21.3, else config-reload trigger |
| `backend/src/mediamtx/mediamtx.service.ts` | Add `forceDisconnectPublisher(path)`, `waitForPublisherDisconnect(path, timeoutMs)` |
| `backend/src/mediamtx/mediamtx.config.ts` | Add `publisherDisconnectTimeoutMs`, `iceRestartGracePeriodMs` config |

### 5.5 Configuration & Infrastructure

| File | Changes Required |
|------|------------------|
| `infrastructure/docker/mediamtx/mediamtx.yml` | Add `runOnNotReady` hook to backend `mediamtx/publish` endpoint, configure `webrtcICEServers2` with TURN-TCP/TLS |
| `docker-compose.yml` | Ensure `MEDIAMTX_WEBRTC_ICESERVERS_JSON` includes TURN-TCP/TLS for production |

---

## 6. Test Strategy

### 6.1 Unit Tests (Backend)
- `live-sessions.service.spec.ts`: `stopOrEnd` waits for publisher disconnect, force-terminate path, idempotent end/cancel
- `mediamtx.service.spec.ts`: `forceDisconnectPublisher`, `waitForPublisherDisconnect` with mocked client
- `live-internal.controller.spec.ts`: `mediamtxPublishHook` handles `notready`/`disconnect` → `interruptByPath`

### 6.2 Unit Tests (Frontend)
- `webrtc-publisher.spec.ts`: ICE restart triggered on `failed`/`disconnected`, `replaceTrack` works, stats emitted
- `webrtc-player.spec.ts`: Auto-reconnect on `interrupted`, quality adaptation hooks called
- `ice-configuration.spec.ts`: TURN-TCP/TLS fallback chain, token-in-SDP
- `media-device-manager.spec.ts`: `devicechange` listener fires, `replaceTrack` helper

### 6.3 Integration Tests (Automated Browser Harness — Extend Stage 2)
**New Test Scenarios** (add to `tools/stage2-2-harness/`):
| Scenario | Steps | Verification |
|----------|-------|--------------|
| ICE Recovery | 1. Start broadcast → LIVE<br>2. Simulate network flap (block UDP)<br>3. Wait for ICE restart<br>4. Verify media flowing resumes | Publisher phase: `interrupted` → `ice_restarting` → `connected` → `media_flowing`<br>Backend status stays `LIVE`<br>Viewer sees no interruption |
| Graceful Reconnect | 1. Start broadcast → LIVE<br>2. Close publisher tab<br>3. Reopen Studio, resume same session<br>4. Start broadcasting again | New WHIP connection succeeds<br>Backend verifies new publisher<br>Old publisher cleaned up |
| Publisher Teardown | 1. Start broadcast → LIVE<br>2. Call END API<br>3. Poll MediaMTX path until `ready=false` or timeout | `isPathPublishing` returns `false` within 10s<br>No cleanup warning<br>MediaMTX path source = null |
| Device Switch Mid-Session | 1. Start broadcast → LIVE<br>2. Switch camera in Studio<br>3. Verify publisher renegotiates | `replaceTrack` called<br>No ICE restart<br>Viewer sees new camera |
| Viewer Auto-Reconnect | 1. Join live room → PLAYING<br>2. Simulate network flap<br>3. Verify auto-reconnect | Player phase: `interrupted` → `reconnecting` → `connected` → `playing`<br>No manual retry click |
| Concurrent Viewers + Publisher Flap | 1. 3 viewers join → PLAYING<br>2. Publisher network flap<br>3. Verify all viewers recover | All viewers auto-reconnect<br>Viewer count stable<br>No session END |

### 6.4 Runtime Verification Checklist (Post-Implementation)
- [ ] Backend unit tests PASS (`npm run test` in backend)
- [ ] Frontend typecheck/build PASS (`npm run typecheck && npm run build` in user)
- [ ] Automated browser harness: all Stage 2 + Stage 3 scenarios PASS
- [ ] Teardown verification: 5 consecutive END sessions → MediaMTX path clean each time
- [ ] ICE recovery: 10 network flap simulations → 100% recovery within grace period
- [ ] Reconnection: 5 publisher tab close/reopen → 100% resume success
- [ ] Device switch: 5 mid-session switches → 100% seamless (no viewer glitch)
- [ ] Load test: 10 concurrent sessions, 5 viewers each → all healthy

---

## 7. Risks & Rollback Plan

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| ICE restart causes renegotiation failure (SDP mismatch) | Medium | High | Test with Chrome/Firefox/Safari; fallback to full reconnect on `negotiationneeded` error |
| MediaMTX v1.21.3 lacks force-disconnect API | High | Medium | Implement publisher-side WHIP DELETE + backend poll verification; document as known limitation |
| TURN-TCP/TLS not configured in dev | Low | Medium | Add to docker-compose; CI validates ICE servers config |
| Device switch `replaceTrack` not supported on Safari | Medium | Medium | Detect Safari → fallback to full publisher restart |
| Verification polling race (publisher disconnects between polls) | Low | Low | Reduce poll interval during `INTERRUPTED` state; use auth hook push |

**Rollback Plan**:
1. Git tag `stage-3-pre-implementation` before changes
2. Feature flags: `WEBRTC_ICE_RESTART_ENABLED`, `WEBRTC_AUTO_RECONNECT_ENABLED`, `PUBLISHER_FORCE_TERMINATE_ENABLED`
3. If critical regression: disable flags, deploy hotfix, investigate
4. Full rollback: `git checkout stage-3-pre-implementation` → rebuild/deploy

---

## 8. Implementation Phases

### Phase 1: Core WebRTC Reliability (Week 1)
- `webrtc-publisher.ts`: ICE restart, `onnegotiationneeded`, health stats
- `webrtc-player.ts`: ICE restart, auto-reconnect, health stats
- `connection-state.ts`: `restartIce()`, health classification
- `ice-configuration.ts`: TURN-TCP/TLS, token-in-SDP
- Unit tests for all above

### Phase 2: Publisher Teardown & Backend Sync (Week 1-2)
- `live-sessions.service.ts`: `forceTerminatePublisher`, wait-for-disconnect in `stopOrEnd`
- `mediamtx.client.ts` / `mediamtx.service.ts`: `terminatePathSource`, `waitForPublisherDisconnect`
- `live-internal.controller.ts`: enhanced `mediamtxPublishHook` for `notready`/`disconnect`
- `live.gateway.ts`: `emitPublisherInterrupted`
- Integration tests for teardown verification

### Phase 3: Frontend Integration & UX (Week 2)
- `LiveCreatorStudioPage.tsx`: health metrics display, device switch → `replaceTrack`, graceful degradation
- `LiveRoomPage.tsx`: auto-reconnect, quality selector, playback stats
- `media-device-manager.ts`: `devicechange` listener, `replaceTrack` helper
- Browser harness: ICE recovery, graceful reconnect, device switch, teardown scenarios

### Phase 4: Runtime Verification & Documentation (Week 2-3)
- Full automated harness run (Stage 2 + Stage 3 scenarios)
- Load test: 10 concurrent sessions
- Update `STAGE_3_RUNTIME_VERIFICATION_REPORT.md`
- Update `TIKNP_LIVE_MASTER_IMPLEMENTATION_TRACKER.md` → Stage 3 COMPLETE
- Stage 4 prerequisites gate check

---

## 9. Configuration Parameters (New)

```typescript
// frontend: apps/user/src/features/live/webrtc/connection-state.ts
export const ICE_RESTART_GRACE_MS = 30000;           // Grace period before INTERRUPTED → ENDING
export const ICE_GATHERING_TIMEOUT_MS = 5000;        // Increased from 2000
export const MAX_ICE_RESTART_ATTEMPTS = 3;           // Before full reconnect
export const PUBLISHER_HEALTH_POLL_MS = 4000;        // Stats collection interval
export const VIEWER_AUTO_RECONNECT_ATTEMPTS = 5;     // Viewer-side

// backend: backend/src/mediamtx/mediamtx.config.ts
publisherDisconnectTimeoutMs: 10000,                 // Wait for source gone after token revoke
iceRestartGracePeriodMs: 30000,                      // Matches frontend
```

---

## 10. Acceptance Criteria (Definition of Done)

| Criterion | Verification Method |
|-----------|---------------------|
| Publisher survives 10s network flap (UDP block) without manual intervention | Automated harness: ICE recovery scenario |
| Viewer auto-reconnects within 5s after network flap | Automated harness: Viewer auto-reconnect scenario |
| Session END → MediaMTX path `ready=false` within 10s, no cleanup warning | Automated harness: Publisher teardown scenario (5× consecutive) |
| Camera/microphone switch mid-session → seamless (no viewer glitch) | Automated harness: Device switch scenario |
| Stream health metrics (bitrate, RTT, framerate) visible in Studio | Manual + automated assertion |
| All Stage 2 scenarios still PASS (no regression) | Full harness run |
| Backend unit tests PASS, Frontend typecheck/build PASS | CI pipeline |
| Load test: 10 sessions × 5 viewers = 50 concurrent WebRTC connections stable | Manual load test |

---

## 12. Phase 1 Implementation Complete — Verified MediaMTX v1.21.3 Findings (Additive Correction)

**Date**: 2026-11-22  
**Status**: Phase 1 implementation complete, ready for browser runtime verification.

### 12.1 Verified MediaMTX v1.21.3 Protocol Behavior

Based on source inspection (`internal/servers/webrtc/http_server.go`, `internal/auth/manager.go`) and Stage 2 evidence:

| Feature | Supported | Details |
|---------|-----------|---------|
| WHIP endpoint | ✅ | `POST /<path>/whip` → 201 + Location + SDP answer |
| WHEP endpoint | ✅ | `POST /<path>/whep` → 201 + Location + SDP answer |
| WHIP ICE restart | ✅ | PATCH to resource URL (`Location` header) with `Content-Type: application/trickle-ice-sdpfrag`, `If-Match: <ETag>` |
| WHEP ICE restart | ⚠️ | Code exists in MediaMTX but reader session handling unverified; Phase 1 implements code path but defaults to full reconnect |
| Path-kick API | ❌ | No `/v3/paths/kick` endpoint in v1.21.3 |
| Token re-auth on existing sessions | ❌ | Token validated only on new WHIP/WHEP handshake; existing sessions continue until ICE/TCP close |
| Path cleanup | Config-driven | Paths via `pathDefaults` + `paths` regex (`~^live/.+$`); no DELETE path API |

### 12.2 Phase 1 Implementation Summary

**Files Modified** (see `STAGE_3_PHASE_1_IMPLEMENTATION_REPORT.md` for full details):

| Module | Key Changes |
|--------|-------------|
| `webrtc-types.ts` | New phases, `MediaHealthMetrics`, `RecoveryConfig`, `TrackReplaceResult`, callbacks |
| `connection-state.ts` | Generation guards, grace timer, media flow detector, `collectMediaStats`, `shouldRetryOnError` |
| `ice-configuration.ts` | `iceTransportPolicy`, `extractIceCredentialsFromSdp`, `createIceRestartOffer` |
| `webrtc-publisher.ts` | WHIP ICE restart (PATCH), grace timer, `replaceTrack()`, `getStats()`, resource cleanup |
| `webrtc-player.ts` | WHEP ICE restart code path (disabled), full reconnect fallback, `markSessionEnded()` |
| `media-device-manager.ts` | `replaceTrack()` helper, `onDeviceChange()` listener |

**Test Results**:
- 25/25 unit tests pass (`test/webrtc-core.test.ts`)
- TypeScript: `npx tsc -b --pretty false` ✅
- Build: `npm run build` ✅

**Browser Runtime Verification**: Pending (requires live infrastructure)

### 12.3 Corrections to Original Audit Assumptions

| Original Assumption | Verified Reality | Implementation Decision |
|---------------------|------------------|-------------------------|
| WHIP ICE restart may not be supported | **Supported** in v1.21.3 via PATCH to resource URL | Implemented per RFC 9725 / MediaMTX behavior |
| WHEP ICE restart assumed similar to WHIP | **Unverified** for reader sessions | Code path implemented but `checkWhepRestartSupport()` returns `false`; defaults to full reconnect |
| Token in SDP might be needed | **Not required** by MediaMTX | Not implemented; token via URL query + Authorization header |
| Path-kick API might exist | **Does not exist** in v1.21.3 | Phase 2 must use publisher-side WHIP DELETE + backend poll verification |
| `onnegotiationneeded` needed for track changes | `replaceTrack()` works without renegotiation for same-kind tracks | Implemented `replaceTrack()`; no `onnegotiationneeded` handler added |

### 12.4 Updated Next Actions

1. **Browser Runtime Verification**: Run extended harness (`publisher-stage3.html`, `viewer-stage3.html`) against live MediaMTX v1.21.3
2. **Phase 2**: Backend publisher force-terminate, MediaMTX path cleanup, session state machine
3. **Phase 3**: Frontend UX integration (health metrics display, device switch UI)
4. **Phase 4**: Full automated verification, load testing, documentation

---

**End of Additive Correction** — Original audit history preserved above.