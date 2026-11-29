# TIKNP_LIVE_PHASE_0_DATABASE_AND_API_GAP_ANALYSIS.md

**TikNP LIVE — Phase 0: Database and API Gap Analysis**
**Status:** Audit only — no migrations created, no implementation, no API contracts added. Proposed contracts are specifications for a future phase.

---

## 1. Existing entities and APIs (observed)

### 1.1 Live-related tables (migrations applied)

| Table | Migration | Status | Purpose |
|-------|-----------|--------|---------|
| `live_sessions` | 1700000000007 + 20261115014033264 | Applied | Single creator session; stream_path; publish_token_hash/expires/revoked; visibility; config jsonb; peak_viewers; total_comments; total_gifts; version |
| `live_viewers` (legacy) | 1700000000007 | Applied (superseded) | Legacy viewer join; superseded by `live_viewer_sessions` |
| `live_comments` (legacy) | 1700000000007 | Applied (superseded) | Legacy chat; superseded by `live_chat_messages` |
| `live_stream_nodes` | 20261115014033264 | Applied | Streaming node registry |
| `live_stream_assignments` | 20261115014033264 | Applied | Session→node assignment (ingest_origin role) |
| `live_stream_endpoints` | 20261115014033264 | Applied | Per-session WHIP/WHEP/HLS endpoint URLs |
| `live_viewer_sessions` | 20261115014033264 | Applied | Viewer join/leave/presence; state enum (ACTIVE/LEFT/KICKED/BANNED/EXPIRED) |
| `live_session_analytics` | 20261115014033264 | Applied | Per-minute analytics buckets |
| `live_scaling_events` | 20261115014033264 | Applied | Scaling trigger records |
| `live_chat_messages` | 20261115014033264 | Applied (manual creation noted once) | Chat messages; type/status/metadata jsonb |

Key entity fields relevant to capacity:
- `live_sessions.creator_id` — single host only.
- `live_sessions.stream_path` — one path per session.
- `live_sessions.publish_token_hash` — one publish token per session.
- **No** `live_participants` / `room_capacity` / `max_video_participants` / `participant_role` column exists.

### 1.2 Existing LIVE APIs (`backend/src/live/controllers/live.controller.ts`, `/api/v1/live`)

| Endpoint | Method | Auth | Classification |
|----------|--------|------|----------------|
| `/live/sessions` | GET | optional JWT + rate limit | List public LIVE sessions |
| `/live/sessions/:id` | GET | optional JWT + rate limit | Get session |
| `/live/sessions` | POST | JWT + rate limit | Create session |
| `/live/sessions/:id` | PATCH | JWT + rate limit | Update session (owner) |
| `/live/sessions/:id/prepare` | POST | JWT + rate limit | Issue WHIP publish token |
| `/live/sessions/:id/start` | POST | JWT + rate limit | Start (requires verified ingest) |
| `/live/sessions/:id/stop` | POST | JWT + rate limit | Stop/end (owner) |
| `/live/sessions/:id/end` | POST | JWT + rate limit | End (owner) |
| `/live/sessions/:id/cancel` | POST | JWT + rate limit | Cancel (owner) |
| `/live/sessions/:id/force-terminate` | POST | JWT + AdminGuard + rate limit | Admin force terminate |
| `/live/sessions/:id/publisher/verify` | POST | JWT + rate limit | Verify ingest |
| `/live/sessions/:id/connection-status` | GET | JWT + rate limit | Publisher/viewer connection status |
| `/live/sessions/:id/report-connection` | POST | JWT + rate limit | Publisher/viewer connection report |
| `/live/sessions/:id/playback` | GET | optional JWT + rate limit | WHEP/HLS playback URLs |
| `/live/sessions/:id/join` | POST | JWT + rate limit | Viewer join |
| `/live/sessions/:id/leave` | POST | JWT + rate limit | Viewer leave |
| `/live/sessions/:id/heartbeat` | POST | JWT + rate limit | Viewer heartbeat |
| `/live/sessions/:id/viewers/count` | GET | optional JWT + rate limit | Viewer count |
| `/live/sessions/:id/chat/messages` | GET | optional JWT + rate limit | List chat |
| `/live/sessions/:id/chat/messages` | POST | JWT + rate limit | Send chat (rate-limited 8/5s) |
| `/live/creator/me` | GET | JWT | Creator active session |
| `/live/creator/me/history` | GET | JWT | Creator history |

### 1.3 Internal MediaMTX hook APIs (`/api/v1/internal/live`)

| Endpoint | Method | Auth | Purpose |
|----------|--------|------|---------|
| `/internal/live/mediamtx/auth` | POST | hook secret | MediaMTX publish/read authorization |
| `/internal/live/mediamtx/publish` | POST | hook secret | Publish run-on-ready hook |
| `/internal/live/nodes/register` | POST | hook secret | Node registration |
| `/internal/live/nodes/:nodeId/heartbeat` | POST | hook secret | Node heartbeat |
| `/internal/live/nodes` | GET | hook secret | List nodes |

### 1.4 Socket.IO `/live` events (`live.gateway.ts`)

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

**Missing events:** participant join/leave (guests), participant media state, layout change, participant invite/accept/reject, co-host transfer, hand raise, battle events, game events, gift events, moderation events (mute/kick/ban).

---

## 2. Missing domain models (needed for the Phase 0 target)

None of the following exist in the codebase (grep for guest/participant/battle in LIVE returned only messaging `participant` for 1:1 conversations):

| Domain model | Tables needed | Purpose |
|--------------|---------------|---------|
| Live participants | `live_participants` | Host + guests in a room; role (host/guest/co-host/moderator); media state (mic/cam); joined_at/left_at |
| Room capacity | `live_sessions.max_video_participants` (or room config) | Max 16 video participants; enforce 17th reject |
| Participant permissions | `live_participant_permissions` or role enum | Who can publish video/audio, share screen, moderate |
| Guest invitations | `live_invitations` | Invite/accept/reject/expire flow for co-hosts/guests |
| Battles | `live_battles`, `battle_participants`, `battle_teams` | 1v1 & team battle state, scoring, winner |
| Teams | `battle_teams` | Team membership for team battles |
| Game sessions | `live_game_sessions`, `game_state` (jsonb), `game_moves` | Multiplayer game inside LIVE |
| Gift sends in live | `gift_sends` linked to `live_sessions`/`live_participants` | Monetization in LIVE (wallet/ledger integration) |
| Moderation events | `live_moderation_events` | Mute/kick/ban/report audit |
| Live audit history | `live_audit_log` | Admin/moderation traceability |

**No migrations were created or modified in this phase.**

---

## 3. Proposed API contracts (specification only)

These are proposed for a future implementation phase. They do not exist in the codebase.

### 3.1 Participant / room capacity management

**`POST /api/v1/live/sessions/:id/participants`** (host/moderator, rate-limited)
- Body: `{ userId, role?: 'guest'|'co-host', invite?: boolean }`
- Enforce `max_video_participants` (default 16, max 16). Reject 17th with `409 capacity_exceeded`.
- Response: `{ participantId, role, joinedAt, token }` — per-participant short-lived media token.

**`GET /api/v1/live/sessions/:id/participants`** (optional JWT)
- Response: `{ participants: [{ participantId, userId, role, mediaState: { video: boolean; audio: boolean }, joinedAt, isHost }], count, capacity }`

**`PATCH /api/v1/live/sessions/:id/participants/:participantId`** (host/moderator)
- Body: `{ role?, mediaState?: { video?: boolean; audio?: boolean } }`
- Response: updated participant.

**`DELETE /api/v1/live/sessions/:id/participants/:participantId`** (host/moderator or self)
- Kick/leave participant. Response: `{ ok }`.

**`POST /api/v1/live/sessions/:id/capacity`** (admin/host)
- Body: `{ maxVideoParticipants }` (validate 1..16)
- Update room capacity; cannot reduce below current participant count.

### 3.2 Invitations

**`POST /api/v1/live/sessions/:id/invitations`** (host)
- Body: `{ userId, role: 'guest'|'co-host', expiresInSec }`
- Creates `live_invitations` row; returns invite link/token.

**`POST /api/v1/live/invitations/:inviteId/accept`** (JWT)
- Validates invite, capacity, adds participant.

**`POST /api/v1/live/invitations/:inviteId/decline`** (JWT)
- Marks invite declined.

### 3.3 Participant media token

**`POST /api/v1/live/sessions/:id/participants/:participantId/media-token`** (owner of participant or host)
- Returns short-lived SFU publish token for that participant's audio/video. One token per participant (unlike current single host token).

### 3.4 Battles

**`POST /api/v1/live/sessions/:id/battles`** (host)
- Body: `{ type: '1v1'|'team', opponentUserId?, teamSize? }`
- Creates battle; assigns participants to sides.

**`GET /api/v1/live/sessions/:id/battles/:battleId`** — battle state, score, teams, winner.

**`POST /api/v1/live/battles/:battleId/score`** (host/moderator or game server) — record round/score.

### 3.5 Games

**`POST /api/v1/live/sessions/:id/games`** (host)
- Body: `{ gameType: 'tic-tac-toe'|'quiz'|'chess'|... }`
- Creates game session; server-authoritative state in Redis/PostgreSQL.

**`POST /api/v1/live/games/:gameId/moves`** (participants in game) — server-validated move.

**`GET /api/v1/live/games/:gameId/state`** — current authoritative game state.

### 3.6 Moderation

**`POST /api/v1/live/sessions/:id/moderation/mute`** (host/moderator)
**`POST /api/v1/live/sessions/:id/moderation/kick`** (host/moderator)
**`POST /api/v1/live/sessions/:id/moderation/ban`** (host/moderator/admin)
**`GET /api/v1/live/sessions/:id/moderation/events`** (admin) — audit list.

---

## 4. Proposed realtime event contracts (Socket.IO `/live`, specification only)

Additional events needed (do not exist):

| Event | Direction | Payload (proposed) | Purpose |
|-------|-----------|-------------------|---------|
| `live.participant.joined` | S→C | `{ sessionId, participantId, userId, role, mediaState, joinedAt }` | New video participant |
| `live.participant.left` | S→C | `{ sessionId, participantId, userId }` | Participant left/kicked |
| `live.participant.updated` | S→C | `{ sessionId, participantId, role?, mediaState? }` | Role/media change |
| `live.participant.media-state` | S→C | `{ participantId, mediaState: { video, audio } }` | Mic/cam toggle |
| `live.layout.changed` | S→C | `{ sessionId, layout: '2'|'4'|'6'|'9'|'16' }` | Layout selection |
| `live.capacity.reached` | S→C | `{ sessionId, count, capacity }` | Room at capacity |
| `live.invitation.created` | S→C | `{ sessionId, invitationId, inviterId, inviteeId, role }` | Invite notification |
| `live.invitation.responded` | S→C | `{ invitationId, decision: 'accepted'|'declined' }` | Invite response |
| `live.battle.started` / `.round` / `.ended` | S→C | battle payload | Battle events |
| `live.game.state` | S→C | `{ gameId, state }` | Authoritative game state |
| `live.gift.sent` | S→C | `{ sessionId, fromUserId, giftId, coinAmount, animatedUrl }` | Gift in room |
| `live.moderation.action` | S→C | `{ action: 'mute'|'kick'|'ban', targetParticipantId, actorId, reason }` | Moderation |
| `live.session.capacity-exceeded` | S→C | `{ sessionId, capacity }` | 17th reject notice |

**Duplicate-event / idempotency:** clientMessageId-based dedup should be added at the WS layer; none exists currently.

---

## 5. Capacity and authorization requirements (for implementation)

| Requirement | Where enforced | Notes |
|-------------|---------------|-------|
| Max 16 video participants per room | Backend service + DB check before creating participant | Reject 17th with 409 `capacity_exceeded` |
| Audience viewers separate from 16 | `live_viewer_sessions` unchanged (not counted) | Viewers are viewers, not participants |
| Per-participant media token | New media-token endpoint; SFU/hook validates | One token per participant |
| Host can add/remove guests | Backend authorization on participant endpoints | Role-based (host/moderator) |
| 17th participant rejected safely | Service returns 409 before media allocation | No partial state |
| Room capacity configurable up to 16 | `max_video_participants` column with CHECK constraint 1..16 | Migration needed |
| Participant role enforcement | `role` enum: host/guest/co-host/moderator | Only host/co-host can publish video by default |

**Authorization model gap:** Current model has only `creator` (host) and `viewer`. Need `host`, `co-host`, `guest`, `moderator`, `audience` roles with granular permissions (publish video/audio, mute others, kick, ban, start battle, start game).

---

## 6. Schema drift and migration notes (observed, not acted on)

- `live_chat_messages` table was created manually in runtime DB at one point despite migration record present → migration state drift across environments (Unknown current drift state).
- Legacy tables `live_viewers` and `live_comments` coexist with superseded `live_viewer_sessions`/`live_chat_messages`.
- `provider` column drift on `live_stream_nodes` was previously fixed by additive migration `20261122120000000`.
- MediaMTX version conflict between root compose (1.21.3) and infra docs (v1.15.0) — Unknown which is authoritative.

All of the above require manual verification; no migrations were created or modified in this phase.

---

## 7. Summary of gaps

| Layer | Existing | Missing |
|-------|----------|---------|
| Participants | Creator + viewer only | `live_participants`, roles, media state, capacity |
| Capacity | None | `max_video_participants`, 17th reject |
| Media tokens | One host publish token/session | Per-participant SFU token |
| Battles | None | `live_battles`, teams, scoring |
| Games | None | Game sessions, state, moves |
| Gifts in live | `total_gifts` counter only | `gift_sends` linked to session/participant + wallet settlement |
| Moderation | `state` enum (KICKED/BANNED) only | Moderation events, enforcement, audit |
| Realtime events | Viewer count, chat, join/leave/heartbeat | Participant, battle, game, gift, moderation, layout events |
| API | Session lifecycle + chat | Participant, invitation, battle, game, moderation, media-token endpoints |
| DB migrations | 22 applied | Additive migrations needed for all new models (not created in Phase 0) |

**No implementation was performed in this phase.**
