# TIKNP_LIVE_PHASE_0_MEDIA_ARCHITECTURE_COMPARISON.md

**TikNP LIVE — Phase 0: Media Architecture Comparison**
**Status:** Audit only — no media component installed, replaced, or configured. Comparison is evidence-based on existing code/config plus documented product capabilities; no source-level verification of MediaMTX upstream was performed (upstream repo not cloned).

---

## 1. Current media infrastructure (observed)

### 1.1 MediaMTX deployment
- Image: `bluenviron/mediamtx:1.21.3` (root `docker-compose.yml` build tag `tiknp-mediamtx:1.21.3-foundation`).
- Config: `infrastructure/docker/mediamtx/mediamtx.yml`.
- Ports: WebRTC HTTP 8889 (WHIP/WHEP signaling), WebRTC UDP/ICE 8189, HLS 8888 (LL-HLS, 1s segments, 200ms parts), RTSP 8554, API 9997 (internal), metrics 9998 (internal).
- Auth: external HTTP hook to NestJS `/api/v1/internal/live/mediamtx/auth` (publish/read authorization).
- Ingest: one WHIP publish per `live/<public_id>` path. Playback: WHEP or HLS per path.
- ICE: STUN only (`stun:stun.l.google.com:19302`); TURN not configured (`MEDIAMTX_TURN_URLS` empty; coturn profile with placeholder `change-me` credentials).
- `webrtcICEServers2: []` in MediaMTX config.

### 1.2 What MediaMTX actually is (observed constraint)
MediaMTX is a media server / relay. Observed behavior from code and config:
- Each `path` has **one source (publisher)** and multiple readers.
- WHIP publishes one stream to one path; WHEP reads one path; HLS packages one path.
- Backend assigns **one ingest origin node per session** (`assignIngestNode`, role `ingest_origin`) and one `stream_path` per `live_sessions` row.
- No selective forwarding, simulcast, layered forwarding, or conference mixing orchestration exists in MediaMTX config or TikNP integration.
- MediaMTX does not expose a multi-party room/participant model; it exposes paths/readers/WebRTC sessions.

### 1.3 Version conflict (Unknown)
- Root `docker-compose.yml` builds/tagges `tiknp-mediamtx:1.21.3-foundation`.
- `docs/live-mediamtx/02_MEDIAMTX_CAPABILITY_AUDIT.md` references pinned `v1.15.0`.
- These conflict. Which version is authoritative/runtime is **Unknown** and requires manual verification before any media decision.

---

## 2. Requirement: 16 simultaneous video participants

| Requirement | Detail |
|-------------|--------|
| Max video participants per room | 16 (1 host + 15 guests) |
| Audience viewers | Separate; do NOT count toward the 16 |
| Required layouts | 2, 4, 6, 9, 16 |
| Backend enforcement | Room capacity must be enforced; 17th video participant rejected |
| Media enforcement/support | Media plane must reliably support 16 upstream publishers in one interactive room |
| Separate large audience | One-to-many delivery for non-participant viewers |

### Why a single WHIP publisher / ordinary MediaMTX path is insufficient
- MediaMTX supports **one publisher per path**. 16 participants = 16 paths (one stream each) if using MediaMTX alone.
- Each participant subscribing to all others = up to 15 WHEP reads per participant. For 16 participants that is up to 240 concurrent WebRTC peer connections/media flows around one room.
- MediaMTX has no selective forwarding: forwarding all 16 streams to all 16 participants wastes bandwidth/CPU and does not provide a composited layout.
- The client would need to mix/decode 15 incoming WebRTC streams — not viable in a browser for 16 participants.
- **Conclusion:** an ordinary MediaMTX broadcast path cannot support 16 interactive video participants. A true SFU (selective forwarding unit) is required for the interactive room.

---

## 3. Comparison: MediaMTX vs LiveKit vs mediasoup

Evaluation dimensions: integration effort, media capabilities, 16-person feasibility, large-audience delivery, scalability, operational complexity, security, cost, migration risk.

### 3.1 Existing MediaMTX architecture

| Dimension | Assessment |
|-----------|------------|
| Integration effort | **Low** — already integrated with NestJS (`backend/src/mediamtx`), auth hook, WHIP/WHEP/HLS, path/node/assignment entities, migrations applied. |
| Media capabilities | WebRTC media server/relay: WHIP ingest, WHEP read, LL-HLS output, RTSP. One source per path. No selective forwarding/simulcast/conference mixing. |
| 16-person interactive feasibility | **Not supported natively.** Would require 16 paths + up to 240 reader connections per room plus client-side mixing — not viable. |
| Large-audience delivery | **Good** via LL-HLS + CDN/origin shield (one-way broadcast). Not interactive. |
| Scalability (interactive) | Limited; per-connection state on media server. |
| Operational complexity | Low (single binary, Docker, existing compose/k8s scaffolding). |
| Security | External HTTP auth hook implemented; ICE STUN only (no TURN); API/metrics internal. |
| Cost | Low (self-hosted single binary). |
| Migration risk | None (existing). |
| Best-fit use in target architecture | Host ingest (WHIP) + large-audience HLS broadcast; **not** the 16-person interactive room SFU. |

### 3.2 LiveKit

| Dimension | Assessment |
|-----------|------------|
| Integration effort | **Medium-High** — new control plane (LiveKit server + Redis), replaces MediaMTX for interactive rooms; NestJS talks to LiveKit via server SDK/API for tokens, room management, participant metadata. Existing MediaMTX can be retained for HLS broadcast. |
| Media capabilities | Full SFU: selective forwarding, simulcast, layered video, DTMF, data messages, server-side participant/room model, recording/egress (RTMP/HLS), SIP. |
| 16-person interactive feasibility | **Supported natively.** SFU forwards only needed streams; 16 participants in one room is a standard LiveKit capacity. Client SDKs handle layout/Simulcast. |
| Large-audience delivery | LiveKit egress to RTMP/HLS or external CDN; WebRTC for small interactive audiences, HLS/RTMP for large one-way audiences. |
| Scalability (interactive) | High; LiveKit server scales with Redis, multiple nodes, regional deployment. |
| Operational complexity | Medium; room service, Redis, NAT/TURN, egress, token signing, version upgrades. |
| Security | Token-based room access (JWT-like LiveKit tokens), participant permissions, TURN via LiveKit, private control plane. |
| Cost | Self-hosted (ops) or LiveKit Cloud (managed). |
| Migration risk | **High** — replace media plane for interactive rooms, re-signaling (WHIP/WHEP → LiveKit client SDK/token), re-auth mapping, re-configure frontend WebRTC publisher/player to LiveKit SDKs. |
| Best-fit use | 16-person interactive rooms (host + 15 guests), battles, co-host, games inside LIVE. |

### 3.3 mediasoup

| Dimension | Assessment |
|-----------|------------|
| Integration effort | **High** — mediasoup is an SFU library, not a batteries-included service. Requires custom signaling server, transport/producer/consumer management, router/worker scaling, TURN, and frontend WebRTC integration. NestJS would be the signaling layer. |
| Media capabilities | SFU: selective forwarding, simulcast, SVC, RTP/RTCP forwarding, data channels. Low-level; you build the room/participant model. |
| 16-person interactive feasibility | **Supported natively** (SFU), but you must build room management, participant state, reconnection, and migration logic yourself. |
| Large-audience delivery | No built-in HLS/RTMP egress; requires external media gateway/gstreamer pipeline or separate HLS origin (e.g., retain MediaMTX for HLS). |
| Scalability (interactive) | High; multi-worker, multi-node, manual or custom autoscaling. |
| Operational complexity | **High**; self-managed SFU workers, scaling, upgrades, debugging WebRTC media paths. |
| Security | You control auth via signaling; transport-by-token; TURN integration manual. |
| Cost | Self-hosted (ops cost highest of the three). |
| Migration risk | **High** — custom SFU build, new signaling, frontend rewrite of media layer. |
| Best-fit use | Teams with strong WebRTC/SFU expertise wanting full control; overkill if a managed/complete SFU suffices. |

### 3.4 Side-by-side summary

| Criterion | MediaMTX (existing) | LiveKit | mediasoup |
|-----------|---------------------|---------|-----------|
| 16 interactive participants | ❌ Not supported | ✅ Native SFU | ✅ Native SFU (self-built room model) |
| Large audience (one-way) | ✅ LL-HLS + CDN | ⚠️ Egress/CDN required | ❌ No built-in egress |
| Integration with existing NestJS | ✅ Already done | ⚠️ Medium-High | ❌ High (custom build) |
| Operational complexity | Low | Medium | High |
| 17th participant rejection | ❌ Not enforceable at media plane (backend must enforce) | ✅ Room capacity via server API | ✅ Router max consumers/producers (self-enforced) |
| Layout support (2/4/6/9/16) | ❌ Client must mix/decode | ✅ Client SDK + SFU | ⚠️ Client handles mixing/selective subscribe |
| TURN/NAT | ❌ Not configured | ✅ Built-in TURN support | ⚠️ Manual |
| Migration risk | None | High | High |
| Cost (self-hosted) | Low | Medium | High (ops) |

---

## 4. Recommended architecture (recommendation only — not implemented)

**Hybrid: keep MediaMTX for broadcast/HLS; adopt an SFU (LiveKit preferred) for the 16-person interactive room.**

| Plane | Technology | Role |
|-------|------------|------|
| Interactive room (16 video participants) | SFU — LiveKit (recommended) or mediasoup | Host + up to 15 guests publish WebRTC to SFU; SFU selectively forwards streams; server enforces room capacity and participant roles; data messages for chat/gifts/moderation within room. |
| Host ingest to room | SFU publish (or WHIP→SFU gateway if LiveKit ingress used) | Host and guests publish their own WebRTC track(s). |
| Large audience viewing the room | MediaMTX HLS + CDN (retained) OR LiveKit egress to HLS/RTMP | One-way broadcast to non-participant viewers; audience does not count toward 16. |
| Chat & presence (non-media) | Existing Socket.IO `/live` + Redis | Audience chat, viewer count, session state. To be unified with SFU data messages long-term. |
| Recording | SFU egress / MediaMTX record | Per-platform recording strategy. |

**Why LiveKit over mediasoup for TikNP:** LiveKit is a complete SFU service with a server SDK, room/participant model, built-in TURN, egress, and official client SDKs — lower integration and operational risk than building a mediasoup-based room from scratch. mediasoup is the fallback if the team has deep SFU expertise and needs maximum control.

**Why retain MediaMTX:** already integrated, verified for single-publisher WHIP→LIVE→WHEP/HLS; ideal for host-to-large-audience HLS broadcast and as the HLS origin. Do not replace it for broadcast unless evidence shows it cannot meet load.

---

## 5. 16-person feasibility verdict

- **MediaMTX alone cannot support 16 simultaneous interactive video participants in one room.** It is not a conferencing SFU; one source per path, no selective forwarding, no room capacity concept.
- **The backend must enforce the 16-participant room capacity** regardless of media plane (reject the 17th video participant with a safe error).
- **The media plane must enforce or reliably support the same capacity** — an SFU is required.
- A 17th video participant must be rejected at the backend (capacity check) before any media connection is established.

---

## 6. Migration risks (if SFU adopted in Phase 1+)

| Risk | Description | Mitigation (future phase) |
|------|-------------|---------------------------|
| Media plane replacement | Replacing MediaMTX for interactive rooms means two media planes run in parallel (MediaMTX for HLS/broadcast, SFU for interactive). | Feature-flag interactive rooms; keep single-publisher LIVE path for existing sessions. |
| Client media rewrite | Frontend `webrtc-publisher.ts`/`webrtc-player.ts` (WHIP/WHEP against MediaMTX) must be replaced with SFU client SDK per participant. | Abstract media client behind an adapter; migrate room page first, keep discovery/studio working. |
| Auth/token mapping | LiveKit/Mediasoup tokens differ from MediaMTX publish tokens. | Backend mints SFU session tokens mapping to `live_sessions.public_id` + participant role. |
| Version drift | MediaMTX version conflict (1.21.3 vs v1.15.0 docs) must be resolved before any media change. | Pin and record exact MediaMTX version; verify against running instance. |
| Operational complexity | Adding SFU + Redis + TURN increases infra footprint. | Start single-region SFU; add autoscaling and monitoring in later phase. |
| Data consistency | Room state split between PostgreSQL (`live_sessions`) and SFU room state. | Backend is source of truth for session/capacity; SFU is ephemeral media state; reconcile on session start/end. |

**No media component was selected, installed, or replaced in Phase 0.**
