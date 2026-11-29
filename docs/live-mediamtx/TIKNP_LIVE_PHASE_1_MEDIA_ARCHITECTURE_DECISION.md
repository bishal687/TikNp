# TIKNP_LIVE_PHASE_1_MEDIA_ARCHITECTURE_DECISION.md

**TikNP LIVE — Phase 1: Media Architecture Decision**
**Status:** Design only — no code, config, migration, Docker, MediaMTX, LiveKit, env, or API changes.
**Scope:** Decision-only design for the media plane supporting 16 simultaneous interactive video participants + large-audience broadcasting.
**Phase 1 boundary:** This document specifies the target media architecture and contracts. Implementation happens in a later phase (Phase 3 per roadmap). No installation or configuration change occurs in Phase 1.

---

## 1. Decision summary

| Decision | Value |
|----------|-------|
| Interactive room media plane (host + up to 15 guests) | **SFU — LiveKit** (primary selection); mediasoup documented as fallback |
| Broadcast / large-audience one-way delivery | **MediaMTX retained** (LL-HLS + CDN) |
| Host/single-publisher ingest path | Retained on MediaMTX (WHIP) behind feature flag; future SFU-ingress option noted |
| Room capacity enforcement | Backend source of truth (reject 17th video participant before media allocation); SFU admission control as secondary enforcement |
| Participant count boundary | 16 video participants max (host + 15 guests); audience viewers are separate and NOT counted |
| Layouts supported | 2, 4, 6, 9, 16 (client-side grid driven by SFU participant list) |
| NAT traversal / TURN | LiveKit embedded TURN (TLS 5349/443, UDP 443); coturn not configured (placeholder creds only) |
| Recording / egress | LiveKit egress service (separate deployment, Redis queues, MP4/HLS/RTMP/SRT output to S3-compatible storage — NOT to MediaMTX) |
| MediaMTX version | UNKNOWN — conflict between root compose (1.21.3) and docs (v1.15.0); mark UNKNOWN, do not assume |

**Rationale:** MediaMTX is a single-source-per-path media relay, not a conferencing SFU. Sixteen interactive publishers in one room would require 16 paths and up to 240 WebRTC reader connections — not viable. LiveKit is a complete SFU service with selective forwarding, simulcast, built-in TURN, official server/client SDKs, egress, and lower integration risk than building mediasoup from scratch (see Phase 0 doc 2 comparison). MediaMTX is retained for the proven single-publisher broadcast path and LL-HLS large-audience delivery.

---

## 2. Source references

- Phase 0 System Audit: `docs/live-mediamtx/TIKNP_LIVE_PHASE_0_SYSTEM_AUDIT.md` (sections 1-12)
- Phase 0 Media Architecture Comparison: `docs/live-mediamtx/TIKNP_LIVE_PHASE_0_MEDIA_ARCHITECTURE_COMPARISON.md`
- Phase 0 Database and API Gap Analysis: `docs/live-mediamtx/TIKNP_LIVE_PHASE_0_DATABASE_AND_API_GAP_ANALYSIS.md`
- Phase 0 Implementation Roadmap: `docs/live-mediamtx/TIKNP_LIVE_PHASE_0_IMPLEMENTATION_ROADMAP.md`
- Existing backend LIVE module: `backend/src/live/`
- Existing MediaMTX module: `backend/src/mediamtx/`
- MediaMTX config: `infrastructure/docker/mediamtx/mediamtx.yml`
- Root compose: `docker-compose.yml`
- Frontend LIVE: `apps/user/src/features/live/`
- LiveKit official docs (server SDK, AccessToken, RoomServiceClient, egress, TURN/deployment): https://docs.livekit.io
- LiveKit server-sdk-js (npm `livekit-server-sdk`): https://docs.livekit.io/server/sdks/node
- LiveKit room / participant model: https://docs.livekit.io/room/overview
- LiveKit egress service: https://docs.livekit.io/egress/overview
- LiveKit deployment / TURN: https://docs.livekit.io/deploy/self-hosting
- LiveKit ports: 7880/7881 (HTTP/HTTPS), 50000-60000 (RTC/UDP), 3478 (STUN), 5349/443 (TURN/TLS)

---

## 3. High-level architecture (Mermaid)

### 3.1 Logical planes (interactive room + broadcast)

```mermaid
flowchart TB
    subgraph Client["Client layer (React 19 + Vite)"]
        CB[Creator Studio Page]
        CR[Live Room Page - participant grid]
        CD[Live Discovery Page]
    end

    subgraph Control["Control plane (NestJS 12)"]
        LCTRL[Live Controller /api/v1/live]
        LGW[Live Gateway Socket.IO /live]
        LSFU[LiveKit SFU service (tokens, rooms, participants)]
        LMM[MediaMTX service (auth hook, paths)]
        LAUTH[Auth module JWT]
        LDB[(PostgreSQL 16 - source of truth)]
        LR[(Redis 7 - presence, rate limits)]
    end

    subgraph Media["Media plane (interactive)"]
        LK[LiveKit SFU node(s) + Redis]
        LKT[LiveKit embedded TURN]
        LKE[LiveKit egress service (MP4/HLS/RTMP)]
        LKS3[(S3-compatible / MinIO)]
    end

    subgraph Broadcast["Media plane (broadcast / large audience)"]
        MM[MediaMTX 1.21.3 - single publisher per path]
        MMHLS[MediaMTX LL-HLS 8888]
        CDN[(CDN / origin shield)]
    end

    CB -->|create/start session| LCTRL
    CR -->|join + per-participant token| LCTRL
    CR -->|WebRTC publish/subscribe| LK
    CR -->|Socket.IO chat/presence| LGW
    CD -->|list sessions| LCTRL

    LCTRL -->|room + participant state| LDB
    LCTRL -->|SFU token issuance| LSFU
    LCTRL -->|MediaMTX auth hook| LMM
    LGW -->|presence/count| LR
    LSFU -->|room state ephemeral| LK
    LK -->|TURN fallback| LKT
    LK -->|egress| LKE
    LKE -->|recordings| LKS3

    LMM -->|HLS output| MMHLS
    MMHLS -->|fan-out| CDN
    CDN -->|audience viewers| CR

    style LK fill:#e1f5e1,stroke:#2e7d32
    style MM fill:#fff3e0,stroke:#ef6c00
    style LDB fill:#e3f2fd,stroke:#1565c0
    style LKSFU fill:#f3e5f5,stroke:#7b1fa2
```

### 3.2 Data flow: host starts session + 15 guests join (interactive room)

```mermaid
sequenceDiagram
    participant H as Host (creator)
    participant G as Guest (1..15)
    participant B as Backend (NestJS + Postgres + Redis)
    participant S as LiveKit SFU
    participant M as MediaMTX (broadcast path)

    autonumber
    H->>B: POST /live/sessions (create)
    B->>B: INSERT live_sessions (status=PREPARING, max_video_participants=16)
    B-->>H: sessionId, streamPath
    H->>B: POST /live/sessions/:id/prepare
    B->>B: verify MediaMTX ingest (isPathPublishing)
    B-->>H: publish token (MediaMTX path)
    H->>M: WHIP publish (WebRTC) to live/{public_id}
    M-->>H: SDP answer + ICE
    H->>B: POST /live/sessions/:id/start (requires verified ingest)
    B->>B: UPDATE live_sessions status=LIVE
    B-->>H: LIVE confirmed

    loop for each guest g1..g15
        G->>B: POST /live/sessions/:id/participants (invite/join)
        B->>B: capacity check (count < 16) in transaction
        alt capacity exceeded
            B-->>G: 409 capacity_exceeded
        else ok
            B->>B: INSERT live_participants (role=guest)
            B->>S: RoomServiceClient.createRoom / update metadata
            B-->>G: participantId, role, SFU access token (grants: canPublish, canSubscribe)
            G->>S: WebRTC publish audio/video (LiveKit client SDK)
            S-->>G: selective forwarding of other participants' tracks
            B->>S: Socket.IO live.participant.joined broadcast
        end
    end

    H->>S: WebRTC publish (host)
    S-->>H: selective forwarding of guest tracks
    B->>B: Socket.IO participant events to all room members
    S->>M: (optional) egress/record room to HLS/RTMP (separate egress service)
```

### 3.3 Data flow: large audience watches via MediaMTX HLS (audience NOT in 16)

```mermaid
sequenceDiagram
    participant H as Host publishes
    participant M as MediaMTX
    participant B as Backend
    participant A as Audience viewer
    participant C as CDN

    H->>M: WHIP publish to live/{public_id}
    M->>M: package LL-HLS (1s segments, 200ms parts)
    M->>C: HLS manifest + segments (origin)
    A->>B: GET /live/sessions/:id/playback
    B-->>A: HLS playlist URL (MediaMTX/CDN)
    A->>C: fetch HLS playlist + segments
    C-->>A: video playback (one-way, not counted in 16)
```

---

## 4. Technology selection matrix

| Plane | Technology | Role | Version / source |
|-------|-----------|------|------------------|
| Interactive SFU | LiveKit | selective forwarding, simulcast, participant/room model, TURN, egress | docs.livekit.io; server-sdk-js `livekit-server-sdk` |
| Broadcast origin | MediaMTX | single-publisher WHIP ingest, LL-HLS output | `bluenviron/mediamtx:1.21.3` (root compose); version conflict UNKNOWN vs docs v1.15.0 |
| Control plane | NestJS 12 + TypeORM + PostgreSQL 16 + Redis 7 | session/capacity/participant source of truth, token issuance, Socket.IO chat/presence | existing `backend/src/live` |
| Signaling (chat/presence) | Socket.IO `/live` (existing) + LiveKit data messages (future) | audience chat, viewer count, session state | existing |
| TURN | LiveKit embedded TURN (TLS 5349/443, UDP 443) | NAT traversal for restrictive networks | not configured yet |
| Egress / recording | LiveKit egress service (separate deployment) | MP4/HLS/RTMP/SRT to S3-compatible storage | separate deployment, Redis queues |
| Object storage | MinIO / S3-compatible | recordings, gift animations | existing `minio` in compose |

**Why not replace MediaMTX for broadcast:** MediaMTX is already integrated and verified for single-publisher WHIP→LIVE→WHEP/HLS (Phase 0 harness evidence). It is the right fit for host-to-large-audience LL-HLS. Replacing it is out of scope for Phase 1.

**Why not mediasoup:** mediasoup is an SFU library, not a batteries-included service; requires custom signaling, transport/producer/consumer management, router/worker scaling, and TURN. Higher ops risk. Fallback only if team has deep SFU expertise.

---

## 5. Room capacity model

| Concept | Value | Enforced where |
|---------|-------|----------------|
| Max video participants per room | 16 (default) | Backend `live_sessions.max_video_participants` (CHECK 1..16) + SFU admission control |
| Host | 1 video participant | Backend + SFU |
| Guests | up to 15 video participants | Backend + SFU |
| Audience viewers | unlimited (separate, not counted) | `live_viewer_sessions` unchanged |
| 17th video participant | Rejected with 409 `capacity_exceeded` | Backend before media allocation; SFU as secondary guard |

**Capacity rule (backend source of truth):** Before any SFU/WebRTC allocation for a video participant, the backend checks `count(active video participants in session) < max_video_participants` inside a DB transaction/row lock. If at capacity, returns `409 capacity_exceeded` and no media resource is allocated. The SFU enforces the same capacity as a secondary guard (room `maxParticipants` via server API / `createRoom` with `maxParticipants`).

---

## 6. API / event contracts (specification only — not implemented)

### 6.1 Participant management (REST)

`POST /api/v1/live/sessions/:id/participants` — host/moderator, rate-limited
- Body: `{ userId, role?: 'guest'|'co-host', invite?: boolean }`
- Enforces `max_video_participants` (default 16). Rejects 17th with `409 capacity_exceeded`.
- Response: `{ participantId, role, joinedAt, sfuToken }`

`GET /api/v1/live/sessions/:id/participants` — optional JWT
- Response: `{ participants: [{ participantId, userId, role, mediaState: { video, audio }, joinedAt, isHost }], count, capacity }`

`PATCH /api/v1/live/sessions/:id/participants/:participantId` — host/moderator
- Body: `{ role?, mediaState?: { video?: boolean; audio?: boolean } }`

`DELETE /api/v1/live/sessions/:id/participants/:participantId` — host/moderator or self

`POST /api/v1/live/sessions/:id/capacity` — admin/host
- Body: `{ maxVideoParticipants }` (validate 1..16; cannot reduce below current count)

`POST /api/v1/live/sessions/:id/participants/:participantId/media-token` — owner or host
- Returns short-lived SFU publish token for that participant's audio/video. One token per participant.

### 6.2 Socket.IO `/live` new events (specification only)

| Event | Direction | Payload | Purpose |
|-------|-----------|---------|---------|
| `live.participant.joined` | S→C | `{ sessionId, participantId, userId, role, mediaState, joinedAt }` | New video participant |
| `live.participant.left` | S→C | `{ sessionId, participantId, userId }` | Participant left/kicked |
| `live.participant.updated` | S→C | `{ sessionId, participantId, role?, mediaState? }` | Role/media change |
| `live.participant.media-state` | S→C | `{ participantId, mediaState: { video, audio } }` | Mic/cam toggle |
| `live.layout.changed` | S→C | `{ sessionId, layout: '2'|'4'|'6'|'9'|'16' }` | Layout selection |
| `live.capacity.reached` | S→C | `{ sessionId, count, capacity }` | Room at capacity |
| `live.session.capacity-exceeded` | S→C | `{ sessionId, capacity }` | 17th reject notice |

### 6.3 LiveKit token contract (backend mints)

- AccessToken with `RoomServiceClient` grants: `canPublish`, `canSubscribe`, `roomAdmin` (host only), `maxParticipants: 16`
- Subject = `participantId`; room = `live_{sessionId}`; ttl short-lived (e.g., 1 hour, refreshed on reconnect)
- Metadata includes `userId`, `role`, `sessionId`

---

## 7. Security requirements

| ID | Requirement |
|----|-------------|
| SEC-1 | JWT access/refresh secrets must not be placeholders in production (rotate `change-in-production`) |
| SEC-2 | MediaMTX hook secret must not be placeholder; `MEDIAMTX_ALLOW_INSECURE_HOOK_IN_DEV` off in prod |
| SEC-3 | Per-participant SFU tokens are short-lived, one per participant, validated by LiveKit on join |
| SEC-4 | Room capacity enforced in DB transaction before media allocation; 17th rejected with 409 |
| SEC-5 | Role-based authorization: only host/co-host can add participants, start battles, mute/kick/ban |
| SEC-6 | TURN credentials issued by backend, time-bounded; never hardcoded |
| SEC-7 | No secrets committed to git; env-only; never logged |
| SEC-8 | Socket.IO `/live` JWT auth on handshake; add Redis adapter before multi-instance |
| SEC-9 | SFU control plane not exposed publicly; only backend calls LiveKit server API |
| SEC-10 | Egress recordings written to S3-compatible storage with access controls |

---

## 8. Failure scenarios

| Scenario | Detection | Mitigation / rollback |
|----------|-----------|-----------------------|
| SFU node unavailable | Backend SFU client error / health check fail | Feature-flag off interactive room; fall back to MediaMTX single-publisher broadcast |
| 17th participant join attempt | Backend capacity check returns 409 | No media allocated; client shows "room full" |
| Backend restart mid-session | `recoverRuntimeState()` on module init | Reconcile PostgreSQL session/participant state; SFU state ephemeral, rebuild from DB |
| Redis down | Presence TTL failures | Fall back to DB viewer count; degrade gracefully |
| MediaMTX version conflict unresolved | Cannot confirm 1.21.3 vs v1.15.0 | Mark UNKNOWN; do not assume; verify before Phase 3 |
| TURN not configured | ICE connectivity failure on restrictive NAT | Client falls back to STUN only; relay media may fail; document as known gap |
| Egress service failure | Egress job stuck / Redis queue backup | Recording unavailable; interactive room continues without recording |
| Capacity race (concurrent joins) | Duplicate participant inserts | DB transaction + row lock; atomic counter; reject 17th deterministically |

---

## 9. Acceptance criteria (Phase 1 design)

| # | Criterion |
|---|-----------|
| AC-1 | Hybrid architecture documented: LiveKit SFU for 16-person interactive room; MediaMTX retained for broadcast/HLS |
| AC-2 | Capacity model (16 video participants, audience separate, 17th rejected at backend) specified |
| AC-3 | API/event contracts for participants, capacity, media tokens, LiveKit tokens specified |
| AC-4 | Mermaid diagrams for logical planes, interactive join flow, audience HLS flow included |
| AC-5 | Security requirements (SEc-1..10) and failure scenarios documented |
| AC-6 | Migration/rollback strategy specified (additive only, feature flags, MediaMTX fallback) |
| AC-7 | Source references and official LiveKit doc links included |
| AC-8 | MediaMTX version conflict explicitly marked UNKNOWN (not assumed) |
| AC-9 | No code/config/migration/infrastructure changes made in this design phase |

---

## 10. Migration / rollback strategy

- **Additive only:** All new tables/columns (`live_participants`, `max_video_participants`, invitations, battles, games, moderation events) are additive migrations; no existing LIVE broadcast path modified or removed.
- **Feature flags:** Interactive room, SFU media client, battles, games, gifts, moderation all gated behind feature flags.
- **Rollback order (reverse):** Disable Phase N features → leave additive schema unused → drop unused additive tables only after a separate approved migration plan.
- **Media rollback:** Feature-flag off SFU interactive room → clients fall back to MediaMTX single-publisher broadcast (already working, verified in Phase 0).
- **No rollback requires modifying Phase 0 audit documents.**

---

## 11. Open unknowns (do not assume)

1. **MediaMTX authoritative version:** root compose says 1.21.3; infra docs say v1.15.0. Confirm which is deployed/runtime before Phase 3. Mark UNKNOWN.
2. **Running stack:** Whether a local `docker compose up` stack exists for non-destructive verification — UNKNOWN.
3. **TURN deployment:** No TURN configured; confirm whether coturn can be deployed or a managed TURN service is required — UNKNOWN.
4. **Socket.IO Redis adapter:** Confirm no `createAdapter`/Redis adapter exists before adding in Phase 2.
5. **SFU vendor final selection:** LiveKit recommended; mediasoup fallback. Requires team WebRTC expertise assessment and, if LiveKit Cloud considered, pricing/terms review — not done in Phase 0.

---

## 12. Official documentation references

- LiveKit server SDK (Node.js): https://docs.livekit.io/server/sdks/node — `livekit-server-sdk` npm package, `AccessToken`, `RoomServiceClient`
- LiveKit room & participant model: https://docs.livekit.io/room/overview
- LiveKit egress: https://docs.livekit.io/egress/overview (separate deployment, Redis queues, MP4/HLS/RTMP/SRT, S3-compatible output)
- LiveKit self-hosting deployment: https://docs.livekit.io/deploy/self-hosting (ports 7880/7881, 50000-60000, 3478, 5349/443; embedded TURN)
- MediaMTX docs: https://mediamtx.com (WHIP/WHEP/HLS, API on 9997, version in use UNKNOWN)

---

**End of Phase 1 Document 1 — Media Architecture Decision. Design only; no changes made.**