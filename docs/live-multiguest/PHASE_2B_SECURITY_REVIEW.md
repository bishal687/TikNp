# TIKNP LIVE Phase 2B — Security Review

**Date:** 2026-11-27
**Phase:** 2B — Real-Time Multi-Guest Participant Synchronization
**Status:** REVIEW COMPLETE

---

## 1. Authentication

### 1.1 Socket Connection Authentication

**File:** `backend/src/live/live.gateway.ts:44-57` (`handleConnection`)

| Check | Status | Evidence |
|-------|--------|----------|
| JWT token required | PASS | Line 47: `if (!token ...) { client.disconnect(true); return }` |
| Token validated against secret | PASS | Line 50: `this.jwtService.verifyAsync(token, { secret })` |
| Invalid/expired token disconnects | PASS | Line 54-55: `client.disconnect(true)` in catch block |
| Empty userId disconnects | PASS | Line 52: `if (!client.userId) { client.disconnect(true); return }` |
| Default secret rejected | PASS | Line 49: `secret === 'change-in-production'` disconnects |
| CORS origin whitelist | PASS | Lines 26-28: origin checked against `CORS_ORIGINS` env var |

### 1.2 Frontend Socket Authentication

**File:** `apps/user/src/features/live/hooks/useLiveSocket.ts`

| Check | Status | Evidence |
|-------|--------|----------|
| Token from localStorage | PASS | Line 21: `localStorage.getItem('tiknp_access_token')` |
| Token sent in socket auth | PASS | Line 48: `auth: { token }` |
| No token → no connection | PASS | Lines 34-37: early return without connection |

---

## 2. Socket Room Authorization

### 2.1 Participant Room Join (`participant:room.join`)

**File:** `backend/src/live/live.gateway.ts:172-198` (`handleParticipantRoomJoin`)

| Authorization Check | Status | Evidence |
|---------------------|--------|----------|
| JWT-authenticated socket identity | PASS | Checks `client.userId` (set in `handleConnection`) |
| LIVE session exists | PASS | Calls `this.live.getSession(data.sessionId, client.userId)` |
| User authorized to view session | PASS | `getSession()` enforces visibility/access rules |
| Private session rejection | PASS | `getSession()` throws for unauthorized users |
| Ended session rejection | PASS | `getSession()` throws for non-joinable sessions |
| Client-supplied user ID not trusted | PASS | Uses `client.userId` from JWT, not `data.userId` |
| Duplicate join idempotent | PASS | Checks `client.participantRooms.has(sessionId)` before processing |

### 2.2 Participant Room Leave (`participant:room.leave`)

**File:** `backend/src/live/live.gateway.ts:200-215` (`handleParticipantRoomLeave`)

| Check | Status | Evidence |
|-------|--------|----------|
| Authenticated user required | PASS | Checks `client.userId` |
| Session ID required | PASS | Checks `data?.sessionId` |
| Only leaves rooms socket is in | PASS | Checks `client.participantRooms.has(sessionId)` |
| Viewer room unaffected | PASS | Only leaves `live:participants:{sessionId}`, not `live:{sessionId}` |

### 2.3 Snapshot Request (`participant:snapshot.request`)

**File:** `backend/src/live/live.gateway.ts:217-236` (`handleParticipantSnapshotRequest`)

| Check | Status | Evidence |
|-------|--------|----------|
| Authenticated user required | PASS | Checks `client.userId` |
| Session access verified | PASS | Calls `this.live.getSession(data.sessionId, client.userId)` |
| Snapshot from PostgreSQL | PASS | `this.participants.getSnapshot()` reads from DB |
| No client-trusted data | PASS | All data derived from authoritative records |

---

## 3. Participant Mutation Authorization (REST → Socket Events)

All participant mutations go through REST controllers → `LiveParticipantService` → gateway emitters. Authorization is server-side only.

### 3.1 Service-Level Authorization

**File:** `backend/src/live/services/live-participant.service.ts`

| Operation | Required Role | Enforcement | Status |
|-----------|--------------|-------------|--------|
| `addParticipant` | host, co-host, moderator | `canManageParticipants(actorRole)` | PASS |
| `removeParticipant` | host, co-host, moderator | `canManageParticipants(actorRole)` | PASS |
| `removeParticipant` (host target) | host only | `participant.role === 'host' && !actorIsHost` | PASS |
| `updateMediaState` (self) | Self | `String(participant.user_id) === String(actorId)` | PASS |
| `updateMediaState` (others) | host, co-host, moderator | `canManageParticipants(actorRole)` | PASS |
| `updateMediaState` (role change) | host, co-host, moderator | `canManageParticipants(actorRole)` | PASS |
| `setCapacity` | host, co-host, moderator | `canManageParticipants(actorRole)` | PASS |
| `issueMediaToken` | host, co-host, moderator | `canManageParticipants(actorRole)` | PASS |

### 3.2 Role Resolution

**File:** `backend/src/live/services/live-participant.service.ts:220-227`

- `actorRole` returns `'host'` if `session.creator_id === actorId`
- Otherwise checks `LiveParticipant` record for `role`
- Returns `'audience'` if no participant record exists
- **Roles are never client-supplied** — always derived from PostgreSQL

### 3.3 `canManageParticipants`

**File:** `backend/src/live/services/live-participant.service.ts:229-231`

```typescript
private canManageParticipants(role: string): boolean {
  return ['host', 'co-host', 'moderator'].includes(role)
}
```

Guests and audience are excluded from all privileged operations.

---

## 4. Socket Event Security

### 4.1 Event-to-Room Mapping

| Event | Target Room | Access |
|-------|-------------|--------|
| `participant:joined` | `live:participants:{sessionId}` | Only sockets that joined the participant room |
| `participant:left` | `live:participants:{sessionId}` | Only sockets that joined the participant room |
| `participant:updated` | `live:participants:{sessionId}` | Only sockets that joined the participant room |
| `participant:media-state` | `live:participants:{sessionId}` | Only sockets that joined the participant room |
| `participant:role-changed` | `live:participants:{sessionId}` | Only sockets that joined the participant room |
| `participant:capacity-reached` | `live:participants:{sessionId}` | Only sockets that joined the participant room |
| `participant:snapshot` | Specific client (direct emit) | Only the requesting client |

### 4.2 No Sensitive Data in Events

| Field | Exposed? | Reason |
|-------|----------|--------|
| `publicId` | Yes | Public identifier, safe for clients |
| `userId` | Yes | Needed for client-side identification |
| `role` | Yes | Needed for UI permission display |
| `mediaState` | Yes | Needed for media UI controls |
| `state` | Yes | Needed for participant list display |
| `joinedAt` | Yes | Needed for ordering/display |
| `isHost` | Yes | Needed for UI host indicators |
| `id` (internal DB) | No | Not exposed in snapshot |
| `live_session_id` (internal FK) | No | Not exposed |
| `user_id` (internal FK) | No | Replaced by `userId` string |
| `media_token_hash` | No | Credential, never exposed |
| `media_token_expires_at` | No | Credential, never exposed |

---

## 5. Capacity Security

| Check | Status | Evidence |
|-------|--------|----------|
| Server-side capacity enforcement | PASS | `addParticipant` checks `activeCount >= max_video_participants` |
| Transactional capacity check | PASS | `pessimistic_write` lock on session row |
| 17th participant rejected | PASS | `ConflictException` with `capacity_exceeded` |
| Capacity range validated | PASS | `setCapacity` validates `1 <= max <= 16` |
| Cannot reduce below active | PASS | `setCapacity` rejects `max < activeCount` |
| Database CHECK constraint | PASS | Migration adds `chk_live_sessions_max_video_participants` |
| Audience doesn't consume capacity | PASS | `LiveViewerSession` separate from `LiveParticipant` |
| Client-supplied capacity not trusted | PASS | `setCapacity` validates server-side only |

---

## 6. Session Termination Security

| Check | Status | Evidence |
|-------|--------|----------|
| Only session owner can terminate | PASS | `stopOrEnd` checks `session.creator_id === userId` |
| Participants transitioned on terminate | PASS | `cleanupParticipantsOnSessionEnd` sets all to `left` |
| Idempotent termination | PASS | Terminal status check returns early |
| No duplicate leave events | PASS | Controller fetches participants before termination; second call finds none active |
| Existing MediaMTX cleanup preserved | PASS | Unchanged in `stopOrEnd` |
| Existing viewer cleanup preserved | PASS | `expireAllViewerPresence` unchanged |

---

## 7. Data Exposure Review

### 7.1 Snapshot Payload

**File:** `backend/src/live/services/live-participant.service.ts:toSnapshotEntry()`

| Field | Exposed in Snapshot |
|-------|---------------------|
| `publicId` | Yes |
| `userId` | Yes |
| `role` | Yes |
| `mediaState` | Yes |
| `state` | Yes |
| `joinedAt` | Yes |
| `isHost` | Yes |
| `id` | No |
| `live_session_id` | No |
| `user_id` | No |
| `media_token_hash` | No |
| `media_token_expires_at` | No |
| `version` | No |
| `created_at` | No |
| `updated_at` | No |
| `left_at` | No |
| `sfu_identity_at` | No |

### 7.2 Event Payloads

No event exposes publish tokens, credentials, internal secrets, or unnecessary database fields.

---

## 8. Threat Model

| Threat | Mitigation | Status |
|--------|------------|--------|
| Unauthorized socket connection | JWT verification on connect | PASS |
| Impersonation via client-supplied userId | `client.userId` from JWT only | PASS |
| Accessing private sessions | `getSession()` visibility check | PASS |
| Bypassing capacity limits | Server-side transactional enforcement | PASS |
| Privileged actions by guests | `canManageParticipants()` role check | PASS |
| Data exposure in events | Public fields only in payloads | PASS |
| Replay/duplicate events | Idempotent service operations | PASS |
| Stale state after reconnect | `participant:snapshot` on join/reconnect | PASS |

---

## 9. Limitations

- **No rate limiting on participant socket events:** The `SimpleRateLimitGuard` is applied to REST endpoints but not to Socket.IO `@SubscribeMessage` handlers. Socket event rate limiting could be added in a future phase.
- **No per-socket operation tracking:** Duplicate socket events are handled at the service layer (idempotent), but no socket-level deduplication window exists.
- **Redis adapter not runtime-tested:** Multi-instance synchronization security depends on Redis adapter which is not tested with two backend instances.
