# TikNP LIVE — Architecture

## Table of Contents
- [4-plane architecture](#4-plane-architecture)
- [Authority model](#authority-model)
- [Responsibilities and boundaries](#responsibilities-and-boundaries)
- [Hybrid WebRTC/HLS](#hybrid-webrtchls)
- [SFU comparison (16 participants)](#sfu-comparison-16-participants)
- [Data plane](#data-plane)
- [Key integration flows](#key-integration-flows)
- [Current status vs planned](#current-status-vs-planned)
- [Cross-links](#cross-links)

## 4-plane architecture

```mermaid
flowchart TB
  subgraph FE[Frontend React/TS/Vite]
    D[Discovery]
    R[Room/Playback]
    C[Creator Studio/Broadcast]
    CH[Chat/Gifts/Moderation UI]
  end
  subgraph CP[NestJS Control Plane]
    API[REST APIs]
    WS[Realtime Gateway /live]
    AUTHZ[Session & Stream Authorization]
    NODE[Node Registry/Assignment/Health]
    BIZ[Chat coord, Gifts, Notifications, Moderation, Analytics]
  end
  subgraph SP[MediaMTX Streaming Plane 1.21.3]
    O[Origin/Ingest Nodes]
    W[WebRTC Playback Paths]
    H[HLS Output Paths]
    M[Metrics/API per node]
  end
  subgraph IP[Infrastructure Plane]
    DOC[Docker/Compose]
    K8[Kubernetes]
    CDN[CDN]
    TURN[coturn]
    OBS[Prometheus/Grafana]
  end
  subgraph DATA[Data Plane]
    PG[(PostgreSQL)]
    RD[(Redis)]
  end
  FE <--> API
  FE <--> WS
  API --> PG
  API --> RD
  WS --> RD
  AUTHZ -. verify publish/read .-> O
  NODE <--> M
  O --> W
  O --> H
  H --> CDN
  W <--> TURN
  FE -->|WebRTC publish/play| O
  FE -->|HLS play| CDN
  DOC --> O
  K8 --> O
  OBS --> M
  OBS --> API
```

Layers: Frontend (product UX), NestJS control plane, MediaMTX streaming plane, Infrastructure plane, with Postgres/Redis data plane.

## Authority model

- MediaMTX = streaming engine only (ingest, protocol handling, media delivery primitives, node-local metrics/API).
- NestJS = control plane authority: identity, permissions, business rules, sessions, monetization, moderation, notifications, analytics.
- Frontend = product UX (real API/WS data, real device capture, real playback states).
- Postgres = persistent source of truth; Redis = transient realtime/coordination (presence, viewer counts, locks, short-lived routing/capacity hints) with reconstructable semantics.
- External HTTP auth hook from MediaMTX to backend (`authHTTPAddress backend:3001`).

## Responsibilities and boundaries

| Layer | Owns | Must not own |
|---|---|---|
| Frontend | UX, device permissions, WebRTC/HLS clients, realtime UI states, API/WS integration | Secrets, stream-key generation, payment/business rule authority |
| NestJS | AuthN/Z, session lifecycle state, stream keys/tokens issue/verify, node selection/assignment, viewer sessions, chat/gift/moderation/notification/analytics, persistence | Media transcoding/packet forwarding internals, CDN caching behavior |
| MediaMTX | Protocol ingest/egress per config, path-level media handling, node-local availability | User accounts, wallet/gifts/payments, social graph, moderation policy decisions |
| Infrastructure | Deployment, networking, TLS, TURN, CDN, scaling primitives, observability plumbing | Application authorization logic |

## Hybrid WebRTC/HLS

- Primary path: WebRTC (WHIP publish, WHEP playback) on :8889 with ICE restart via PATCH trickle-ice-sdpfrag; track replacement supported.
- Fallback: HLS on :8888 (CDN/origin).
- Backend selects endpoints per policy, authz, health/capacity; playback descriptor returns options[] (webrtc/hls) + recommended mode.

## SFU comparison (16 participants)

Comparison of MediaMTX vs LiveKit vs mediasoup for a 16-participant SFU scenario. Decision: **LiveKit-primary — DESIGN ONLY, not implemented.** MediaMTX remains the current streaming engine (WHIP/WHEP/HLS). Migration to LiveKit is a future design; no code or deployment exists for it today.

## Data plane

- WHIP: `POST /{path}/whip` publish (SDP offer/answer).
- WHEP: `POST /{path}/whep` playback (SDP offer/answer).
- ICE restart: `PATCH trickle-ice-sdpfrag`.
- Track replacement: supported via MediaMTX endpoints.
- Token passed as query `?token=` and/or hook fields; endpoints built from `MEDIAMTX_PUBLIC_WEBRTC_BASE_URL`.

## Key integration flows

### Create & start broadcast
1. Creator authenticates → `POST /live/sessions` (NestJS) → DB `LiveSession` created (created/preparing).
2. NestJS selects/assigns healthy node & path, generates short-lived publish credential/token (hash/metadata stored).
3. Frontend receives publish endpoint/config → starts WebRTC publish (WHIP) to assigned MediaMTX node/path.
4. MediaMTX publish authorization validated via NestJS-controlled external auth hook.
5. On confirmed ingest active, NestJS transitions session to `live` (not on button click alone), emits realtime state/notifications.

### Viewer join & playback
1. Viewer requests session/playback → NestJS authorizes (visibility, bans, policy) and records viewer session.
2. NestJS returns authorized playback descriptor: WebRTC (WHEP/ICE/TURN hints) and/or HLS URL, plus recommended mode.
3. Frontend connects via chosen protocol; reconnects use refreshed/validated endpoints.
4. Heartbeats/presence update viewer counts (Redis + periodic DB/analytics persistence).

### Chat, gifts, moderation
- Chat/messages persisted and fanout via NestJS (WS/Redis) with rate limits and moderation filters; MediaMTX not used for TikNP chat.
- Gifts: idempotent, transactional wallet/ledger operations in NestJS/Postgres; realtime overlay/event to room.
- Moderation: NestJS-enforced actions (mute/kick/ban/end/report), audited, propagated to realtime clients and stream access decisions.

### Node health & assignment
- Nodes report/register with capacity/heartbeat; NestJS tracks status in DB/Redis.
- Assignment prefers healthy capacity/region; draining nodes stop receiving new sessions; failures trigger reassignment/recovery flows.

## Current status vs planned

- Implemented (code): lifecycle, WHIP publish, WHEP playback, publisher verification, ICE config, track replace, chat+socket, join/leave/heartbeat.
- Runtime-verified: Stage 2.2 harness 2026-11-22.
- Design-only / not implemented: LiveKit-primary SFU migration, 16-participant SFU, node registry/assignment at scale, CDN/TURN vendor finals.
- Stage 4 NOT APPROVED — see `LIVE_REMAINING_GAPS.md`.

## Cross-links

`LIVE_OVERVIEW.md`, `LIVE_BACKEND.md`, `LIVE_FRONTEND.md`, `LIVE_WEBRTC_AND_MEDIAMTX.md`, `LIVE_RECOVERY_AND_RELIABILITY.md`, `LIVE_SECURITY.md`, `LIVE_TESTING_AND_VERIFICATION.md`, `LIVE_REMAINING_GAPS.md`, `../architecture/SYSTEM_ARCHITECTURE.md`.
