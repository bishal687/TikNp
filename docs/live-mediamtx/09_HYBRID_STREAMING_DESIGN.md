# 09_HYBRID_STREAMING_DESIGN.md

**Date:** 2026-11-14  
**Goal:** Hybrid delivery — **WebRTC** for low-latency/interactive viewing and broadcasting, **HLS (+ CDN)** for scalable large-audience playback.

## 1. Delivery paths

### 1.1 WebRTC (low latency / interactive)
- **Use cases:** creator ingest (browser publish), interactive viewers, host/moderator near-real-time monitoring, small-to-medium audiences where capacity allows.
- **Components:** MediaMTX WebRTC endpoints (WHIP publish / WHEP read as verified for v1.15.0), ICE (STUN), TURN (coturn) for NAT traversal.
- **Characteristics:** lower latency, higher per-connection resource cost (CPU/bandwidth/state) on streaming nodes.

### 1.2 HLS + CDN (scale)
- **Use cases:** large/public audiences, cost-efficient fan-out, compatibility playback, viewers tolerant of higher latency.
- **Components:** MediaMTX HLS/LL-HLS output → origin shielding → CDN edge caching → players (HLS.js/native).
- **Characteristics:** seconds-level latency (tunable with LL-HLS), scales with CDN; origin protected from direct viewer fan-out.

## 2. Backend playback selection

NestJS determines and returns authorized playback options based on:
- Session configuration/intent (interactive vs broadcast-scale)
- Viewer authorization and policy (visibility, geo/restrictions if any)
- Real-time node health and available capacity (WebRTC slots/bw vs HLS availability)
- Client hints/capabilities and requested mode
- Operational flags (force HLS during incidents, disable WebRTC when saturated)

**Response includes:** available protocols, endpoint URLs/descriptors, expirations, auth tokens/signed URL parameters (as designed), ICE/TURN info for WebRTC, and `recommendedMode`.

## 3. Ingest architecture

- **Primary:** browser/app WebRTC publish to assigned MediaMTX origin node using backend-issued short-lived credentials.
- **Optional (verified/approved):** RTMP/other ingest for encoders/tools; normalized into same session/path model.
- **Constraint:** single authoritative ingest per session unless a verified redundancy design is introduced later.

## 4. Multi-node and multi-region design (target)

- **Per-session assignment:** one ingest origin node; playback served via node-local WebRTC and/or HLS paths per topology.
- **Regional nodes:** deploy pools per region; route publishers/viewers by proximity/policy and capacity.
- **Replication:** do not assume automatic cross-node WebRTC/HLS replication; validate MediaMTX v1.15.0 behavior and implement explicit origin/edge or CDN-origin patterns as needed.
- **CDN:** pull/cache HLS from designated origins/packagers; tokenized access at edge/origin to prevent unauthorized playback.

## 5. TURN and networking

- **coturn:** required for reliable WebRTC across NAT/firewalls; deploy with TLS/ports and time-limited credentials (TURN REST/shared-secret pattern) issued via NestJS.
- **ICE:** provide STUN/TURN servers in playback config; separate TCP/UDP exposure planning.
- **MediaMTX:** configure `webrtcIPs`/ICE servers per environment; keep API/metrics private.

## 6. Failure and fallback behavior

| Scenario | Behavior |
|---|---|
| WebRTC connect/ICE failure | Retry with backoff; refresh credentials/endpoints; fallback to HLS if allowed/available |
| HLS errors/buffering | Player retry; CDN/origin failover if configured; UI reconnect state |
| Node saturation/unhealthy | Backend stops issuing new WebRTC assignments to node, prefers HLS or alternate healthy nodes |
| Ingest drop | Session transitions to interrupted; controlled reconnect window; end if not recovered per policy |

## 7. Observability and tuning

- Measure: join time, publish/startup time, bitrate, packet loss/RTT (where available), WebRTC failure reasons, HLS segment latency/cache hit, viewer concurrency per mode.
- Tune LL-HLS segment/part duration, WebRTC bitrate limits, and node capacity thresholds from load tests.

## 8. Capacity and CDN notes

- WebRTC capacity bounded per node (connections/CPU/NIC) — **must be measured**.
- HLS scale primarily bounded by CDN and origin egress/cache efficiency; origins still require protection and scaling.
- 100,000 concurrent viewers is a **distributed design target** (multi-node + CDN + regions), not a single-node guarantee.

## 9. Verification dependencies

- Confirm MediaMTX v1.15.0 WHIP/WHEP/HLS endpoints, auth integration, and recommended LL-HLS settings.
- Validate end-to-end in Docker/staging before production claims.


## 10. Prompt 5 status (2026-11-15)

| Requirement | Frontend | Backend | Database | Tests | Status |
|---|---|---|---|---|---|
| WebRTC low-latency publish/playback path (WHIP/WHEP) selection & endpoint issuance | pps/user/src/features/live/webrtc/*, LiveCreatorStudioPage.tsx, LiveRoomPage.tsx | LiveSessionsService.publishDescriptor/playback issues WebRTC URLs/ICE; node assignment best-effort | endpoints/session refs | build PASS | **PARTIALLY IMPLEMENTED** |
| HLS fallback descriptor | playback option includes HLS URL when configured | playback returns HLS option | — | — | **PARTIALLY IMPLEMENTED** (HLS player integration deferred to Prompt 6) |
| Multi-node assignment compatibility | no hardcoded node IPs in client | StreamAssignmentService.assignIngestNode used in start | live_stream_assignments/nodes | — | **PARTIALLY IMPLEMENTED / NOT TESTED** |
| Backend recommends mode (WebRTC when available, else HLS) | client requests/prefers WebRTC | playback.recommended computed from config/mode | — | compile PASS | **PARTIALLY IMPLEMENTED** |
