# STREAMING_NETWORK_REQUIREMENTS.md

**Date:** 2026-11-14  
**Context:** Foundation for MediaMTX WebRTC/HLS; actual topology validated in later stages.

## 1. Protocol and port requirements

| Flow | Protocol/Port | Direction | Notes |
|---|---|---|---|
| WebRTC signaling (WHIP/WHEP-style HTTP as provided by MediaMTX) | TCP 8889 | Client ↔ MediaMTX (edge/LB) | TLS termination recommended; auth required |
| WebRTC ICE/UDP media | UDP 8189 (configurable) | Client ↔ MediaMTX | Requires UDP-capable exposure; NAT traversal via STUN/TURN |
| HLS delivery | TCP 8888 (origin) | Client/CDN ↔ origin | Typically behind reverse proxy/CDN; cache-control tuned; auth/signed URLs as designed |
| RTSP (optional) | TCP 8554 | Tools ↔ MediaMTX | Restrict/disable in prod if unused |
| MediaMTX API | TCP 9997 | Internal only | Control/health; **never public** |
| MediaMTX metrics | TCP 9998 | Internal only | Prometheus scrape on private network |
| TURN (coturn) STUN/TURN | UDP/TCP 3478 (and relay ports/ranges as configured) | Client ↔ coturn | Requires public reachability as designed, TLS certs for turns where used, time-limited creds |
| Backend API | TCP 3001 | Client/Admin ↔ backend | HTTPS in non-dev |

## 2. Kubernetes networking considerations

- **HTTP ingress controllers** handle L7/TCP HTTP(S) well but do **not** automatically solve WebRTC UDP media paths.
- **UDP exposure options (environment/provider dependent):** `Service type LoadBalancer` with UDP support, dedicated UDP ingress/gateway, node pools with public networking, or provider-specific annotations — must be validated per cluster/provider.
- **`webrtcIPs`:** must advertise correct reachable IPs/candidates per environment (LB/public IPs) in MediaMTX config.
- **ICE servers:** configure STUN/TURN endpoints per environment; TURN credentials issued dynamically by control plane in future stages.
- **Internal service-to-service:** control plane to MediaMTX API/auth hooks over private network with authentication.

## 3. CDN and HLS

- CDN should cache segments per policy while protecting origin; playlists require careful TTL/freshness (especially LL-HLS).
- Origin shielding and signed access to prevent unauthorized playback/leeching.
- Separate CDN domains/certs from internal management endpoints.

## 4. Multi-node / multi-region (future)

- Per-region ingress and node pools; geo-aware routing/DNS as applicable.
- Origin-edge replication behavior is MediaMTX- and protocol-specific; test before assuming global fanout patterns.
- Inter-node traffic restricted and authenticated; no flat public mesh.

## 5. Validation checklist (before production)

- [ ] UDP reachability for WebRTC and TURN from target client networks
- [ ] Correct ICE candidate advertisement (`webrtcIPs`) behind LB/NAT
- [ ] TLS for signaling/HLS/API endpoints as required
- [ ] No public exposure of 9997/9998, DB, Redis, or admin dashboards
- [ ] Load-tested bandwidth and connection limits per node/region
