# 04_INTEGRATION_ARCHITECTURE.md

**Date:** 2026-11-14  
**Status:** Target integration design (foundation). Not implemented.

## 1. Design principles

- **MediaMTX = streaming engine only** (ingest, protocol handling, media delivery primitives, node-local metrics/API as verified).
- **NestJS = control plane authority** for TikNP identity, permissions, business rules, sessions, monetization, moderation, notifications, and analytics.
- **TikNP frontend = product UX** (real API/WS data, real device capture, real playback states).
- **PostgreSQL = persistent source of truth**; **Redis = transient realtime/coordination** (presence, viewer counts, locks, short-lived routing/capacity hints) with reconstructable semantics.
- **Hybrid delivery:** WebRTC for low-latency/interactive paths; HLS via CDN for large audiences; backend selects endpoints per policy, authz, and health/capacity.

## 2. Four-layer architecture

```mermaid
flowchart TB
  subgraph A[Layer A: TikNP Frontend (React/TS/Vite)]
    D[Discovery]
    R[Room/Playback]
    C[Creator Studio/Broadcast]
    CH[Chat/Gifts/Moderation UI]
  end

  subgraph B[Layer B: NestJS Control Plane]
    API[REST APIs]
    WS[Realtime Gateway/Events]
    AUTHZ[Session & Stream Authorization]
    NODE[Node Registry/Assignment/Health]
    BIZ[Chat coord, Gifts, Notifications, Moderation, Analytics]
  end

  subgraph C[Layer C: MediaMTX Streaming Plane]
    O[Origin/Ingest Nodes]
    W[WebRTC Playback Paths]
    H[HLS Output Paths]
    M[Metrics/API per node]
  end

  subgraph D[Layer D: Infrastructure Plane]
    DOC[Docker/Compose]
    K8[Kubernetes]
    CDN[CDN]
    TURN[coturn]
    OBS[Prometheus/Grafana]
    PROV[Future Auto-provisioning]
  end

  subgraph DATA[Data Plane]
    PG[(PostgreSQL)]
    RD[(Redis)]
  end

  A <--> API
  A <--> WS
  API --> PG
  API --> RD
  WS --> RD
  AUTHZ -. verify publish/read hooks or signed tokens .-> O
  NODE <--> M
  O --> W
  O --> H
  H --> CDN
  W <--> TURN
  A -->|WebRTC publish/play| O
  A -->|HLS play| CDN
  DOC --> O
  K8 --> O
  OBS --> M
  OBS --> API
```

## 3. Responsibilities and boundaries

| Layer | Owns | Must not own |
|---|---|---|
| **Frontend** | UX, device permissions (camera/mic), WebRTC/HLS clients, real-time UI states, API/WS integration | Secrets, stream-key generation, payment/business rule authority |
| **NestJS** | AuthN/Z, session lifecycle state, stream keys/tokens (issue/verify metadata), node selection/assignment, viewer sessions, chat/gift/moderation/notification/analytics logic, persistence | Media transcoding/packet forwarding internals, CDN caching behavior |
| **MediaMTX** | Protocol ingest/egress per config, path-level media handling, node-local availability | User accounts, wallet/gifts/payments, TikNP social graph, moderation policy decisions |
| **Infrastructure** | Deployment, networking, TLS, TURN, CDN, scaling primitives, observability plumbing | Application authorization logic |

## 4. Key integration flows (target)

### 4.1 Create & start broadcast
1. Creator authenticates (existing TikNP auth) → `POST create session` (NestJS) → DB `LiveSession` created (`created/preparing`).
2. NestJS selects/assigns healthy node & path, generates **short-lived publish credential/token** (never raw reusable secret to untrusted logs), stores hash/metadata.
3. Frontend receives publish endpoint/config → starts WebRTC publish (WHIP/browser flow as verified) to assigned MediaMTX node/path.
4. MediaMTX publish authorization validated via NestJS-controlled mechanism (external auth hook/token validation, version-verified).
5. On confirmed ingest active, NestJS transitions session to `live` (not on button click alone), emits realtime state/notifications.

### 4.2 Viewer join & playback
1. Viewer requests session/playback → NestJS authorizes (visibility, bans, geo/policy as applicable) and records viewer session.
2. NestJS returns **authorized playback descriptor**: WebRTC (WHEP/ICE/TURN hints) and/or HLS URL (CDN/origin, signed/tokenized as designed), plus recommended mode.
3. Frontend connects via chosen protocol; reconnects use refreshed/validated endpoints.
4. Heartbeats/presence update viewer counts (Redis + periodic DB/analytics persistence).

### 4.3 Chat, gifts, moderation
- Chat/messages: persisted and fanout via NestJS (WS/Redis) with rate limits and moderation filters; MediaMTX not used for TikNP chat.
- Gifts: idempotent, transactional wallet/ledger operations in NestJS/Postgres; realtime overlay/event to room; earnings ingestion consistent with existing financial models.
- Moderation: NestJS-enforced actions (mute/kick/ban/end/report), audited, propagated to realtime clients and stream access decisions.

### 4.4 Node health & assignment
- Nodes report/register (or are discovered) with capacity/heartbeat; NestJS tracks status in DB/Redis.
- Assignment prefers healthy capacity/region; draining nodes stop receiving new sessions; failures trigger reassignment/recovery flows (design).

## 5. Security integration points

- Private network access from NestJS to MediaMTX API/metrics/hooks; no public management exposure.
- Publish/read tokens: scoped (session, path, role, node), short TTL, rotatable/revocable, stored as hashes where applicable.
- Hook endpoints authenticated/verified (shared secret/HMAC/mTLS/network policy as chosen) and idempotent.
- Frontend receives only necessary endpoints/tokens; **no stream keys or MediaMTX admin credentials in browser**.

## 6. Environment/deployment alignment

- **Dev:** Docker Compose (existing services + infra MediaMTX foundation) for integration testing.
- **Staging/Prod:** Kubernetes + CDN + TURN + observability per `docs/live-infrastructure/*`; multi-node MediaMTX pools and future autoscaling/provisioning (disabled until approved/configured).

## 7. Open integration dependencies

- Upstream MediaMTX v1.15.0 verification (external auth, WHIP/WHEP specifics, API/metrics, hooks).
- CDN and TURN vendor/config decisions.
- Final schema reconciliation with historical live tables/columns (additive migration strategy).


## Prompt 5 status update (2026-11-15)
- **Frontend:** Added real WebRTC modules pps/user/src/features/live/webrtc/{webrtc-types,ice-configuration,media-device-manager,connection-state,webrtc-publisher,webrtc-player}.ts; Creator Studio implements getUserMedia preview/device select/mute/camera toggle, WHIP publish flow, backend publisher verification polling, connection/status/duration UI (pps/user/src/features/live/pages/LiveCreatorStudioPage.tsx); Viewer room implements WHEP playback, autoplay/unmute/fullscreen/retry/cleanup/end-state handling (pps/user/src/features/live/pages/LiveRoomPage.tsx).
- **Backend:** Publish/playback descriptors now include WHIP/WHEP/HLS URLs, ICE servers, transport metadata; added POST /api/v1/live/sessions/:id/publisher/verify, GET /api/v1/live/sessions/:id/connection-status, POST /api/v1/live/sessions/:id/report-connection (ackend/src/live/controllers/live.controller.ts, services/live-sessions.service.ts, dto/session-actions.dto.ts); ICE config/env parsing (ackend/src/config/index.ts, mediamtx/mediamtx.config.ts, mediamtx.service.ts, mediamtx.types.ts).
- **Status:** **PARTIALLY IMPLEMENTED / NOT TESTED** for real browser↔MediaMTX streaming (no runtime Docker+DB+Redis+MediaMTX E2E executed here). Unit/build checks PASS (see Prompt 5 report).
