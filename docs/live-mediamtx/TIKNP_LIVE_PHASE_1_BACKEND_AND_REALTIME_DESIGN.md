# TIKNP_LIVE_PHASE_1_BACKEND_AND_REALTIME_DESIGN.md

**TikNP LIVE — Phase 1: Backend and Realtime Design**
**Status:** Design only — no code, config, migration, or API changes.
**Scope:** Backend service responsibilities, control flow (12 steps), capacity/security design, Socket.IO vs LiveKit separation, API/event contracts for the 16-person interactive room.
**Phase 1 boundary:** Specification only. Implementation happens in later phases (Phase 1 = participant model & capacity per roadmap). No implementation now.

---

## 1. Design principles (carried from Phase 0 roadmap)

| Principle | Statement |
|-----------|-----------|
| Additive only | New tables, endpoints, events are additive; do not modify or remove existing working LIVE broadcast paths unless a migration plan is approved |
| One media plane at a time | Retain MediaMTX for single-publisher broadcast/HLS; introduce LiveKit SFU only for the new 16-person interactive room, behind a feature flag |
| Backend is source of truth | Room capacity, participant roles, session state live in PostgreSQL; SFU/media state is ephemeral and reconciled on session start/end |
| Capacity enforced at backend before media | Reject the 17th video participant with 409 before any SFU/WebRTC allocation |
| No secrets committed | JWT/hook/TURN secrets via env only; never printed or logged |
| Simulated vs real separated | Simulated (HTTP/Socket.IO only) vs real WebRTC test evidence must never be mixed in capacity claims |

---

## 2. Source references

- Phase 0 System Audit: `docs/live-mediamtx/TIKNP_LIVE_SYSTEM_AUDIT.md` (sections 3, 6, 7, 9)
- Phase 0 Database and API Gap Analysis: `docs/live-mediamtx/TIKNP_LIVE_PHASE_0_DATABASE_AND_API_GAP_ANALYSIS.md` (sections 1-6)
- Phase 0 Implementation Roadmap: `docs/live-mediamtx/TIKNP_LIVE_PHASE_0_IMPLEMENTATION_ROADMAP.md` (Phase 1 scope, Phase 2 scope)
- Backend live module: `backend/src/live/`
- Backend mediamtx module: `backend/src/mediamtx/`
- Live controller: `backend/src/live/controllers/live.controller.ts`
- Live internal controller: `backend/src/live/controllers/live-internal.controller.ts`
- Live sessions service: `backend/src/live/services/live-sessions.service.ts`
- Live gateway: `backend/src/live/live.gateway.ts`
- Entities: `backend/src/live/entities/*.ts`
- Migrations: `backend/src/database/migrations/1700000000007-add-live.ts`, `20261115014033264-live-streaming-infra.ts`
- LiveKit server SDK docs: https://docs.livekit.io/server/sdks/node

---

## 3. High-level backend architecture (Mermaid)

```mermaid
flowchart TB
    subgraph API["Public REST API /api/v1/live"]
        LC[Live Controller]
        LIC[Live Internal Controller /api/v1/internal/live]
    end

    subgraph SVC["Services"]
        LSS[Live Sessions Service]
        SAS[Stream Assignment Service]
        SNSS[Streaming Nodes Service]
        LKSFU[LiveKit SFU Service (new)]
        MMSC[MediaMTX Service (existing)]
        GIFT[Gift/Wallet integration (future)]
    end

    subgraph GW["Realtime Gateway Socket.IO /live"]
        LGW[Live Gateway]
        WS[WS auth + rooms per session]
    end

    subgraph DB["Data layer"]
        PG[(PostgreSQL 16 - source of truth)]
        RD[(Redis 7 - presence, rate limits, chat)]
    end

    subgraph Media["Media plane"]
        LK[LiveKit SFU + Redis]
        MM[MediaMTX]
    end

    LC --> LSS
    LC --> LKSFU
    LC --> MMSC
    LIC --> MMSC
    LGW --> LSS
    LSS --> PG
    LSS --> RD
    LKSFU --> LK
    LKSFU --> PG
    SAS --> PG
    SNSS --> PG
    MMSC --> MM
    GW --> RD

    style LSS fill:#e3f2fd,stroke:#1565c0
    style LKSFU fill:#f3e5f5,stroke:#7b1fa2
    style PG fill:#e8f5e9,stroke:#2e7d32
```

---

## 4. Service responsibilities (new vs existing)

| Service | File (existing/planned) | Responsibility | Status |
|---------|------------------------|----------------|--------|
| Live Sessions Service | `backend/src/live/services/live-sessions.service.ts` | Session lifecycle, capacity enforcement, participant CRUD, token issuance, recovery | Existing (extend) |
| LiveKit SFU Service | `backend/src/live/services/livekit-sfu.service.ts` (new) | Mint SFU access tokens, create/update rooms, map `live_sessions.public_id` → LiveKit room, participant metadata | New (Phase 1 spec) |
| MediaMTX Service | `backend/src/mediamtx/mediamtx.service.ts` | MediaMTX health, path auth, publish/read hooks, kick sessions | Existing |
| Stream Assignment Service | `backend/src/live/services/stream-assignment.service.ts` | Ingest node assignment (placeholder nodes) | Existing |
| Streaming Nodes Service | `backend/src/live/services/streaming-nodes.service.ts` | Node registry/heartbeat | Existing |
| Live Gateway | `backend/src/live/live.gateway.ts` | Socket.IO `/live` auth, join/leave/chat/heartbeat, participant events | Existing (extend) |
| Live Controller | `backend/src/live/controllers/live.controller.ts` | Public REST endpoints | Existing (extend) |
| Live Internal Controller | `backend/src/live/controllers/live-internal.controller.ts` | MediaMTX auth/publish hooks, node registry | Existing |

---

## 5. Control flow: 12 steps — host creates session, 15 guests join, capacity enforced

```mermaid
sequenceDiagram
    participant Host as Host (creator)
    participant API as REST API /api/v1/live
    participant SVC as Live Sessions Service
    participant DB as PostgreSQL
    participant RD as Redis
    participant LK as LiveKit SFU
    participant GW as Socket.IO /live
    participant Guest as Guest (1..15)

    autonumber
    Host->>API: 1. POST /live/sessions {title, visibility, maxVideoParticipants?: 1..16}
    API->>SVC: createSession()
    SVC->>DB: INSERT live_sessions (status=PREPARING, max_video_participants COALESCE 16, CHECK 1..16)
    DB-->>SVC: session row (public_id, stream_path)
    SVC-->>API: sessionId, streamPath
    API-->>Host: 201 {sessionId, streamPath}

    Host->>API: 2. POST /live/sessions/:id/prepare
    API->>SVC: prepareSession()
    SVC->>MM: verify MediaMTX ingest (isPathPublishing)
    SVC->>DB: issue publish_token_hash, expires_at (1h)
    SVC-->>API: publish token
    API-->>Host: 3. publish token (MediaMTX path)

    Host->>MM: 4. WHIP publish to live/{public_id}
    MM-->>Host: SDP answer + ICE

    Host->>API: 5. POST /live/sessions/:id/start (requires verified ingest)
    API->>SVC: startSession()
    SVC->>DB: UPDATE status=LIVE
    SVC->>LK: createRoom(live_{public_id}, maxParticipants=16)
    SVC-->>API: LIVE confirmed
    API-->>Host: 6. session LIVE

    loop Guest g1..g15
        Guest->>API: 7. POST /live/sessions/:id/participants {userId, role:guest}
        API->>SVC: addParticipant()
        SVC->>DB: BEGIN transaction; SELECT count(active video participants) FOR UPDATE
        alt count >= max_video_participants
            SVC->>DB: ROLLBACK
            API-->>Guest: 8a. 409 capacity_exceeded
        else count < max
            SVC->>DB: INSERT live_participants (role=guest, media_state={video:true,audio:true})
            SVC->>DB: COMMIT
            SVC->>LK: updateRoom participant metadata
            SVC->>LK: mint AccessToken (canPublish, canSubscribe, subject=participantId)
            API-->>Guest: 8b. {participantId, role, sfuToken, joinedAt}
            Guest->>LK: 9. WebRTC publish audio/video (LiveKit client SDK)
            LK-->>Guest: selective forwarding of other tracks
            SVC->>GW: emit live.participant.joined to room members
            GW-->>Guest: participant joined event
        end
    end

    Host->>LK: WebRTC publish (host track)
    LK-->>Host: selective forwarding of guest tracks
    GW->>All: live.participant.joined / live.participant.left / live.participant.media-state
```

---

## 6. Capacity enforcement specification

### 6.1 Backend rule (source of truth)

Before any SFU/WebRTC allocation for a video participant:

```
BEGIN;
SELECT count(*) FROM live_participants
WHERE live_session_id = :sessionId
  AND state = 'ACTIVE'
  AND role IN ('host','guest','co-host','moderator')
FOR UPDATE;

IF count >= live_sessions.max_video_participants THEN
    ROLLBACK;
    RETURN 409 { error: 'capacity_exceeded', capacity: 16 };
END IF;

INSERT INTO live_participants (...);
COMMIT;
```

- Default `max_video_participants` = 16; CHECK constraint 1..16.
- Capacity cannot be reduced below current active participant count.
- Audience viewers (`live_viewer_sessions`) are NOT counted toward the 16.
- The 17th video participant is rejected at the backend BEFORE any SFU token or media allocation.

### 6.2 SFU secondary guard

LiveKit room `maxParticipants` set to 16 via server API on room creation. LiveKit rejects join beyond capacity as a defense-in-depth measure. Backend remains authoritative.

### 6.3 Race condition mitigation

- DB transaction with `FOR UPDATE` row lock on `live_sessions` (or atomic counter) to prevent concurrent join races.
- Idempotency key on participant add (`clientMessageId`) to prevent duplicate joins from retries.
- Socket.IO `clientMessageId`-based dedup for participant events.

---

## 7. Data model additions (specification only — no migrations created)

### 7.1 `live_participants` table (new)

| Column | Type | Notes |
|--------|------|-------|
| id | UUID PK | participantId |
| live_session_id | UUID FK → live_sessions.id | |
| user_id | UUID FK → users.id | |
| role | enum host/guest/co-host/moderator | default guest |
| media_state | jsonb | { video: boolean, audio: boolean, screenShare: boolean } |
| state | enum ACTIVE/LEFT/KICKED/BANNED/EXPIRED | default ACTIVE |
| joined_at | timestamptz | |
| left_at | timestamptz | nullable |
| sfu_identity | text | LiveKit participant identity |
| client_meta | jsonb | device, userAgent |

### 7.2 `live_sessions` additions (new columns)

| Column | Type | Notes |
|--------|------|-------|
| max_video_participants | integer | CHECK 1..16, default 16 |
| sfu_room_id | text | LiveKit room name (live_{public_id}) |
| sfu_room_created_at | timestamptz | nullable |

### 7.3 New tables (specification only, future phases)

- `live_invitations` — invite/accept/reject/expire
- `live_battles`, `battle_participants`, `battle_teams` — battle state
- `live_game_sessions`, `game_state` (jsonb), `game_moves` — game state
- `gift_sends` — linked to session/participant + wallet
- `live_moderation_events` — mute/kick/ban audit
- `live_audit_log` — admin traceability

No migrations created or modified in Phase 1.

---

## 8. API contracts (specification only)

### 8.1 Participant management

`POST /api/v1/live/sessions/:id/participants`
- Auth: JWT (host/moderator), rate-limited
- Body: `{ userId, role?: 'guest'|'co-host', invite?: boolean }`
- Enforces `max_video_participants`; 17th → `409 capacity_exceeded`
- Response: `{ participantId, role, joinedAt, sfuToken }`

`GET /api/v1/live/sessions/:id/participants`
- Auth: optional JWT
- Response: `{ participants: [{ participantId, userId, role, mediaState, joinedAt, isHost }], count, capacity }`

`PATCH /api/v1/live/sessions/:id/participants/:participantId`
- Auth: JWT (host/moderator)
- Body: `{ role?, mediaState?: { video?, audio? } }`

`DELETE /api/v1/live/sessions/:id/participants/:participantId`
- Auth: JWT (host/moderator or self)

`POST /api/v1/live/sessions/:id/capacity`
- Auth: JWT (admin/host)
- Body: `{ maxVideoParticipants }` (validate 1..16; cannot reduce below current count)

`POST /api/v1/live/sessions/:id/participants/:participantId/media-token`
- Auth: JWT (owner of participant or host)
- Returns short-lived SFU publish token for that participant's audio/video

### 8.2 Internal MediaMTX hooks (existing, unchanged)

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/internal/live/mediamtx/auth` | POST | MediaMTX publish/read authorization |
| `/internal/live/mediamtx/publish` | POST | Publish run-on-ready hook |
| `/internal/live/nodes/register` | POST | Node registration |
| `/internal/live/nodes/:nodeId/heartbeat` | POST | Node heartbeat |
| `/internal/live/nodes` | GET | List nodes |

---

## 9. Socket.IO `/live` event contracts

### 9.1 Existing events (unchanged)

| Direction | Event | Purpose |
|-----------|-------|---------|
| C→S | `live.session.join` | Viewer joins session |
| C→S | `live.session.leave` | Viewer leaves session |
| C→S | `live.chat.send` | Send chat |
| C→S | `live.viewer.heartbeat` | Viewer heartbeat |
| S→C | `live.session.joined` | Join confirmation + playback |
| S→C | `live.session.updated` | Session state change |
| S→C | `live.viewer.joined` | Viewer joined broadcast |
| S→C | `live.viewer.left` | Viewer left broadcast |
| S→C | `live.viewer.count.updated` | Viewer count |
| S→C | `live.chat.message` | Incoming chat |
| S→C | `live.chat.ack` | Chat ack |
| S→C | `live.error` | Error |

### 9.2 New events (specification only)

| Direction | Event | Payload | Purpose |
|-----------|-------|---------|---------|
| S→C | `live.participant.joined` | `{ sessionId, participantId, userId, role, mediaState, joinedAt }` | New video participant |
| S→C | `live.participant.left` | `{ sessionId, participantId, userId }` | Participant left/kicked |
| S→C | `live.participant.updated` | `{ sessionId, participantId, role?, mediaState? }` | Role/media change |
| S→C | `live.participant.media-state` | `{ participantId, mediaState: { video, audio } }` | Mic/cam toggle |
| S→C | `live.layout.changed` | `{ sessionId, layout: '2'|'4'|'6'|'9'|'16' }` | Layout selection |
| S→C | `live.capacity.reached` | `{ sessionId, count, capacity }` | Room at capacity |
| S→C | `live.session.capacity-exceeded` | `{ sessionId, capacity }` | 17th reject notice |

### 9.3 Socket.IO scaling requirement

- Add Socket.IO Redis adapter (`createAdapter` + ioredis pub/sub) so multiple backend instances share rooms/presence (Phase 2 per roadmap).
- Until then, backend is single-instance for `/live`; horizontal scaling breaks socket room/presence consistency.
- Duplicate-event/idempotency: `clientMessageId` dedup at WS layer (none exists currently).

---

## 10. LiveKit integration contracts

### 10.1 Token issuance (backend mints)

```
AccessToken(apiKey, apiSecret)
  .setIdentity(participantId)
  .setName(userId)
  .setTTL(1h)
  .addGrant({
    room: `live_${sessionPublicId}`,
    roomJoin: true,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true,
    maxParticipants: 16
  })
  .toJwt()
```

- Host additionally gets `roomAdmin: true`.
- Guest/co-host get `canPublish: true` if mediaState.video/audio enabled.
- Audience viewers get `canPublish: false, canSubscribe: true` (receive-only).

### 10.2 Room management (backend → LiveKit server API)

- `RoomServiceClient.createRoom({ name: `live_${publicId}`, maxParticipants: 16, emptyTimeout, metadata })` on session start
- `RoomServiceClient.updateRoom` on capacity/participant changes
- `RoomServiceClient.deleteRoom` on session end
- Room metadata includes `sessionId`, `maxVideoParticipants`, `createdBy`

### 10.3 Participant metadata (LiveKit)

- `participant.identity` = `participantId`
- `participant.metadata` = JSON `{ userId, role, sessionId, mediaState }`
- LiveKit room state is ephemeral; backend PostgreSQL is source of truth; reconcile on session start/end.

---

## 11. Security requirements

| ID | Requirement |
|----|-------------|
| SEC-1 | JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must not be `change-in-production` in production |
| SEC-2 | MEDIAMTX_HOOK_SECRET must not be placeholder; `MEDIAMTX_ALLOW_INSECURE_HOOK_IN_DEV` off in prod |
| SEC-3 | Per-participant SFU tokens short-lived (1h), one per participant, validated by LiveKit on join |
| SEC-4 | Room capacity enforced in DB transaction before media allocation; 17th rejected with 409 |
| SEC-5 | Role-based authorization: only host/co-host can add participants, start battles, mute/kick/ban; admin for ban |
| SEC-6 | TURN credentials issued by backend, time-bounded; never hardcoded |
| SEC-7 | No secrets committed to git; env-only; never logged |
| SEC-8 | Socket.IO `/live` JWT auth on handshake; add Redis adapter before multi-instance |
| SEC-9 | LiveKit control plane not exposed publicly; only backend calls LiveKit server API |
| SEC-10 | Idempotency key (`clientMessageId`) on participant add and chat send |

---

## 12. Failure scenarios

| Scenario | Detection | Mitigation / rollback |
|----------|-----------|-----------------------|
| 17th participant join | Backend capacity check returns 409 | No media allocated; client shows "room full" |
| Concurrent join race | DB `FOR UPDATE` / atomic counter | Deterministic reject; idempotency key prevents duplicates |
| LiveKit SFU unavailable | SFU client error / health check | Feature-flag off interactive room; fall back to MediaMTX broadcast |
| Backend restart mid-session | `recoverRuntimeState()` on module init | Reconcile PG session/participant state; SFU state ephemeral, rebuild from DB |
| Redis down | Presence TTL failures | Fall back to DB viewer count; degrade gracefully |
| Socket.IO single instance | No Redis adapter | Horizontal scaling breaks room/presence; add adapter in Phase 2 |
| Capacity reduced below active count | Backend validation | Reject capacity update with 400 |
| Malformed UUID | ParseUUIDPipe on all :id params | 400 bad request (re-confirm across all live routes) |
| WS connection flood | No WS rate limiting (gap) | Add WS connection rate limiting (future) |

---

## 13. Acceptance criteria (Phase 1 design)

| # | Criterion |
|---|-----------|
| AC-1 | Backend service responsibilities mapped: session lifecycle, capacity, participant CRUD, LiveKit SFU token service, MediaMTX service |
| AC-2 | 12-step control flow documented (create → prepare → WHIP → start → guest joins ×15 → selective forwarding) |
| AC-3 | Capacity enforcement: DB transaction + row lock, 409 `capacity_exceeded` on 17th, SFU `maxParticipants: 16` secondary guard |
| AC-4 | API contracts for participants, capacity, media tokens specified |
| AC-5 | Socket.IO existing + new participant event contracts specified |
| AC-6 | LiveKit token, room, participant metadata contracts specified |
| AC-7 | Security requirements SEC-1..10 documented |
| AC-8 | Failure scenarios with detection/mitigation documented |
| AC-9 | Data model additions (`live_participants`, `max_video_participants`, future tables) specified |
| AC-10 | No code/config/migration/infrastructure changes made in this design phase |

---

## 14. Migration / rollback strategy

- **Additive only:** New tables/columns additive; no existing LIVE broadcast path removed.
- **Feature flags:** Interactive room, SFU media client, participant endpoints gated behind feature flags.
- **Rollback:** Disable Phase N features → leave additive schema unused → drop unused additive tables only after separate approved migration plan.
- **Media rollback:** Feature-flag off SFU interactive room → clients fall back to MediaMTX single-publisher broadcast (already working).
- **No rollback requires modifying Phase 0 audit documents.**

---

## 15. Open unknowns (do not assume)

1. **MediaMTX authoritative version:** 1.21.3 (root compose) vs v1.15.0 (docs) — UNKNOWN.
2. **Running stack:** Whether local `docker compose up` exists — UNKNOWN.
3. **Socket.IO Redis adapter absence:** Confirm no `createAdapter`/Redis adapter before adding in Phase 2.
4. **TURN deployment:** coturn or managed TURN — UNKNOWN.
5. **SFU vendor final selection:** LiveKit recommended; mediasoup fallback — team expertise/pricing review pending.

---

**End of Phase 1 Document 2 — Backend and Realtime Design. Design only; no changes made.**