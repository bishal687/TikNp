# HYBRID_STREAMING_ARCHITECTURE.md

**Date:** 2026-11-14  
**Status:** Design (Prompt 1). No hybrid streaming implementation in repository.

## 1. Rationale

TikNP requires both **interactive, low-latency** experiences and **large-audience, cost-efficient** distribution:
- **WebRTC:** best suited for broadcaster interactivity, host/guest flows, and low-latency viewing when capacity and connectivity permit.
- **HLS:** best suited for high fan-out public audiences via CDN caching, absorbing viewer scale without linearly increasing origin connection load.

The platform must select and operate protocols based on session intent, measured capacity, and health — with verified behavior per MediaMTX configuration.

## 2. Protocol roles

| Dimension | WebRTC | HLS |
|---|---|---|
| Primary use | Low-latency broadcast/view, interactive sessions, host/guest communication | Large public audiences, popular events, CDN delivery, high-volume playback |
| Latency | Low (target sub-second to low-seconds depending on tuning/network) | Higher (segment/playlist driven; LL-HLS can reduce but adds complexity) |
| Fan-out scaling | Constrained by per-node connections/CPU/bandwidth; requires careful replication/topology | Scales via CDN edge caching; origin protected from viewer fan-out |
| Network sensitivity | High (UDP, NAT/TURN, packet loss) | Moderate (HTTP/TCP/QUIC via CDN) |
| Client complexity | ICE/STUN/TURN, reconnection/state | HLS.js/player, buffering/retry logic |

## 3. End-to-end flow

```mermaid
flowchart TB
  subgraph Publish[Broadcast]
    HOST[Host Publisher]
  end

  subgraph Control[Control Plane]
    AUTH[AuthZ + Token Service]
    ASSIGN[Assignment & Endpoint API]
  end

  subgraph Origin[Streaming Origin]
    O[MediaMTX Origin Node]
  end

  subgraph Dist[Distribution]
    WN[WebRTC Playback Nodes]
    HN[HLS Packaging/Origin Path]
    TURN[coturn]
    CDN[CDN]
  end

  subgraph Playback[Viewers]
    VW[WebRTC Viewers]
    VH[HLS Viewers]
  end

  HOST -->|1. request publish| AUTH --> ASSIGN
  ASSIGN -->|2. publish endpoint + token| HOST
  HOST -->|3. WebRTC ingest| O
  O -->|4a. stream available for WebRTC path (as supported)| WN
  O -->|4b. HLS segments/playlists (as supported)| HN
  HN --> CDN

  VW -->|request playback| ASSIGN
  ASSIGN -->|WebRTC endpoint + token| VW
  VW <--> WN
  VW <-. relay .-> TURN

  VH -->|request playback| ASSIGN
  ASSIGN -->|HLS URL/tokenized access| VH
  VH --> CDN --> HN
```

## 4. Stream origin and replicas

- **Origin:** single authoritative ingest point per active broadcast (unless an explicitly supported redundant ingest design is validated later). Selected by control plane based on health/capacity/region.
- **WebRTC distribution:** may involve additional MediaMTX nodes/paths depending on validated replication or routing capabilities; do not assume transparent multi-node WebRTC fanout without testing.
- **HLS distribution:** origin/packager produces cacheable objects; CDN serves viewers; replicas/edge caches reduce origin load. Origin shielding and cache hierarchy configured per CDN/environment.

## 5. Playback endpoint API (target contract)

Control plane returns (conceptually):
- `sessionId` (public UUID), `streamState`, `protocolsAvailable[]` (`webrtc`, `hls`)
- Per protocol: `endpointUrl` or connection descriptor, `expiresAt`, `auth` requirements (token/header/signed URL), `region/nodeHints` (non-sensitive, optional)
- `recommendedMode` (`webrtc` | `hls`) with reason codes (latency preference, capacity, audience size, health)
- `reconnect` guidance (backoff hints, alternate endpoints if available)

Endpoints must be time-limited, scoped, and revocable on session end or policy changes.

## 6. Protocol selection strategy

| Condition | Preferred mode | Notes |
|---|---|---|
| Interactive/host-guest/low-latency priority | WebRTC | Subject to WebRTC capacity and connectivity health |
| Large public audience / viral event | HLS (CDN) | Protect origin; WebRTC may be limited or offered selectively |
| Viewer on constrained network / WebRTC failures | HLS fallback (if available) | Preserve playback continuity where possible |
| Regional capacity imbalance | Region-aware endpoint selection | May influence protocol availability |
| Degraded streaming plane health | Safest available protocol/path | Fail closed on auth; prefer healthy nodes/edges |

**State preservation:** when switching protocols (auto or user-initiated), client should attempt to preserve playback position/context where feasible (e.g. live edge) and avoid silent drops; behavior must be explicitly implemented and tested.

## 7. Authentication and access control

- Publish and view access mediated by control-plane tokens/authorization decisions.
- WebRTC: token-bound endpoint/ICE/session establishment as designed.
- HLS: signed/tokenized manifests/segments, short TTLs, CDN/origin enforcement; no public guessable paths.
- Admin/moderation actions (mute/kick/end) enforced by control plane with audited operations.

## 8. Reconnection and error recovery

- **Client behavior:** exponential backoff with jitter, max retry windows, clear error states, re-fetch endpoints/tokens on expiry or 401/403.
- **Server/network events:** node drain/failure triggers endpoint refresh and reassignment; origins protected during transitions.
- **Protocol fallback:** configurable policy for WebRTC→HLS fallback (and reattempt) based on failure type (ICE/TURN/auth/capacity) without infinite thrash loops.
- **Observability:** track join success, time-to-first-frame, rebuffering, reconnect counts, and failure reasons per protocol.

## 9. Regional routing and CDN integration

- DNS/Anycast or geo-aware LB/CDN routing for HLS edges; control plane may return region-preferred endpoints.
- Multi-region origins/replicas introduced only with validated replication and failover procedures.
- CDN configuration: cache keys/rules, origin shield, TLS, token validation integration (as supported), logging/metrics export.

## 10. MediaMTX limitations and validation requirements

- Replication, clustering, and protocol support vary by MediaMTX version and configuration; **must be tested**, not assumed.
- WebRTC and HLS scaling characteristics differ (connection-oriented vs HTTP segment delivery); capacity planning requires separate measurements.
- TURN dependency for WebRTC in restrictive networks; coturn capacity and networking must be provisioned and monitored.
- Any advanced features (recording, simulcast, SVC, LL-HLS tuning) require explicit design, compatibility checks, and load/security testing.

## 11. Current repository status

- No WebRTC/HLS players, no playback APIs, no MediaMTX/HLS pipeline, no CDN/TURN integration in source. Prior LIVE UI/runtime removed during cleanup.
- This architecture is a target for Prompt 5+ implementation, dependent on control plane, streaming infrastructure, and security foundations from earlier approved stages.
