# STREAMING_PLANE_ARCHITECTURE.md

**Layer:** Streaming Plane  
**Technology:** MediaMTX + coturn (+ CDN for HLS delivery)  
**Date:** 2026-11-14  
**Status:** Design (Prompt 1). No active MediaMTX/coturn deployment in repository.

## 1. Responsibilities

- **Broadcast ingestion:** accept authenticated publisher streams on assigned origin nodes (WebRTC ingest primary; alternative ingest protocols only if explicitly approved and validated).
- **WebRTC playback:** serve low-latency viewers from healthy nodes with ICE/STUN/TURN support and reconnect handling.
- **HLS generation & delivery support:** produce playlists/segments for HLS-capable paths; integrate with CDN caching and origin protection.
- **Stream replication/routing:** distribute streams across nodes/roles according to control-plane assignments and MediaMTX-validated topology.
- **TURN connectivity:** provide relay for restrictive NAT/firewall cases via coturn with time-limited credentials.
- **Operational health:** expose health/readiness signals and metrics for control/observability planes.

## 2. Target topology (logical)

```mermaid
flowchart LR
  subgraph Publishers
    P[Host/Publisher Client]
  end

  subgraph Streaming[Streaming Plane]
    subgraph Origins[Origin Pool]
      O1[MediaMTX Origin A]
      O2[MediaMTX Origin B]
    end
    subgraph WebRTC[WebRTC Playback/Edge Pool]
      W1[MediaMTX WebRTC Node]
      W2[MediaMTX WebRTC Node]
    end
    subgraph HLS[HLS Packaging/Origin-Cache Pool]
      H1[HLS-capable Node/Path]
    end
    T[coturn Cluster]
  end

  subgraph Delivery[Delivery]
    CDN[CDN Edge Cache]
    Vw[WebRTC Viewers]
    Vh[HLS Viewers]
  end

  P -->|authenticated ingest| O1
  P -. failover/reassign .-> O2
  O1 -->|replication/distribution as supported| W1
  O1 --> H1
  H1 --> CDN --> Vh
  W1 <--> T
  W2 <--> T
  W1 --> Vw
  W2 --> Vw
```

**Note:** Actual origin-to-edge replication mechanisms, protocol support, and fanout limits are **MediaMTX-configuration-specific** and must be validated by testing; do not assume identical behavior for WebRTC and HLS.

## 3. Node roles

| Role | Purpose | Scaling considerations |
|---|---|---|
| **Origin** | Authoritative ingest point per stream/broadcast; source for downstream distribution | Protect from overload; never terminate with active broadcasts; scale by adding origins and rebalancing new sessions |
| **WebRTC playback/replica** | Serve interactive/low-latency viewers; may relay/subscribe per supported topology | Sensitive to CPU, memory, UDP/network, concurrent connections; TURN availability critical |
| **HLS packaging/delivery node** | Segment/playlist availability and origin responses for CDN | Optimize for egress/cacheability; shield origin with CDN; scale with request/origin load |
| **coturn** | TURN relay for WebRTC | Scale with relayed session count/bandwidth; monitor allocation/port usage; secure credentials |

Pools may be combined or separated by deployment profile (dev/staging/prod) based on validated performance and cost.

## 4. MediaMTX integration points (target)

- **Publishing auth:** control plane issues publish tokens/credentials; MediaMTX validates via configured auth mechanism (e.g. external auth/webhook/JWT flow as supported) over private, authenticated channels.
- **Playback auth:** viewer access controlled by tokenized playback endpoints and/or signed URLs (especially for HLS/CDN); prevent unauthorized path guessing.
- **Path/stream naming:** deterministic, non-enumerable identifiers mapped to internal session/assignment records; avoid leaking sensitive metadata.
- **Health/metrics:** node and stream-level metrics exported/scraped for Prometheus; readiness/liveness for Kubernetes.
- **API surface:** MediaMTX management/control APIs kept private (cluster-internal/VPN/admin-only) and authenticated.

## 5. Protocol-specific design

### 5.1 WebRTC (interactive/low-latency)
- **Ingest:** secure WebRTC publish to assigned origin; handle ICE negotiation, permissions, and reconnects.
- **Playback:** assign healthy playback node/endpoint; support STUN for discovery and TURN for relay; monitor connection success/failure reasons.
- **Networking:** require UDP capacity planning; define port ranges/firewall/LB behavior for media and TURN; validate direct vs relayed ratios.
- **Limitations:** per-node connection and bandwidth ceilings must be measured; large fanout may require replication strategy validated in MediaMTX and/or protocol-appropriate distribution (do not assume infinite fanout on a single node).

### 5.2 HLS (large-audience/CDN)
- **Generation:** produce LL-HLS/HLS profiles as selected and supported; tune segment/part durations for latency vs stability tradeoffs (test-driven).
- **Caching:** correct `Cache-Control`, playlist/segment caching rules, and CDN behaviors to minimize origin load while preserving freshness.
- **Authorization:** signed/tokenized manifest/segment access or equivalent edge enforcement; short expirations.
- **Scaling:** CDN absorbs viewer fanout; origins/packagers scale on ingest, packaging, and cache-miss/origin-request rates.

## 6. Stream assignment and routing

- Control plane selects **origin** per broadcast based on health/capacity/region/policy and records assignment in PostgreSQL; transient routing hints may be cached in Redis.
- Playback endpoint API returns protocol-specific URLs/endpoints, expirations, and recommended mode.
- **Draining:** nodes marked draining stop receiving new publishers/viewers; existing sessions complete or migrate only through explicitly supported, tested reconnect/migration workflows.
- **Failover:** on node/stream failure, control plane issues new assignments/endpoints and clients follow reconnection logic; protect broadcast continuity where possible.

## 7. Security controls (streaming plane)

- Private networking for node-to-node and node-to-control-plane traffic where feasible.
- No public exposure of MediaMTX management APIs, raw internal endpoints, or TURN static secrets.
- Short-lived publish/view credentials; rotate/revoke on end/ban/admin action.
- Rate limiting and abuse protections at ingress/LB and application layers (as applicable).
- TLS for HTTP-based signaling/endpoints (WHIP/WHEP/HLS/control callbacks) in staging/prod.

## 8. Observability requirements

Per-node and per-stream metrics (target): active publishers/viewers/connections, CPU/RAM, ingress/egress bitrate, packet loss/retransmits where available, HLS request/cache indicators (at CDN/origin as measurable), TURN allocations/relay bandwidth, error rates, startup/join latency, reconnect counts. Feed Prometheus and visualize in Grafana; alert on saturation, health failures, and auth anomalies.

## 9. Current repository status

- **Implemented:** none (MediaMTX/coturn not present).
- **Dependencies:** requires Control Plane (tokens/assignment/registry), Infrastructure Plane (deployment/networking/secrets), and Observability Plane for production operation.
- **Validation required later:** actual MediaMTX version/config behavior for replication, WebRTC/HLS coexistence, auth hooks, and performance ceilings via load testing.
