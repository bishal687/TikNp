# TIKNP LIVE Phase 2B — Security and Authorization Audit

**Date:** 2026-11-27
**Task:** Security and authorization audit of Phase 2B real-time participant implementation
**Scope:** Audit only — no code changes
**Final Verdict:** NOT APPROVED — Phase 2B not implemented; no participant socket authorization exists

---

## 1. Executive Summary

Phase 2B participant socket events have **not been implemented**. There are no `participant:*` Socket.IO handlers, no participant room authorization, no snapshot authorization, and no socket-level participant mutation controls. Authentication for the existing `/live` namespace works (JWT required), but no participant-specific authorization layer exists.

The REST-based participant APIs in `LiveParticipantService` are properly server-authorized, but these are not exposed via Socket.IO.

---

## 2. Authentication Verification

### 2.1 Socket Connection Authentication

**File:** `backend/src/live/live.gateway.ts:44-57`

| Check | Result | Evidence |
|-------|--------|----------|
| JWT token required for connection | PASS | Line 47: `if (!token ...) { client.disconnect(true); return }` |
| Token validated against JWT secret | PASS | Line 50: `this.jwtService.verifyAsync(token, { secret })` |
| Invalid/expired token disconnects client | PASS | Line 54-55: `client.disconnect(true)` in catch block |
| `client.userId` set from payload | PASS | Line 51: `client.userId = String(payload.sub ?? payload.id ?? '')` |
| Empty userId disconnects client | PASS | Line 52: `if (!client.userId) { client.disconnect(true); return }` |
| Socket.IO CORS configured | PASS | Lines 24-31: origin whitelist from `CORS_ORIGINS` env var |

### 2.2 Frontend Socket Authentication

**File:** `apps/user/src/features/live/hooks/useLiveSocket.ts:20-22, 46-49`

| Check | Result | Evidence |
|-------|--------|----------|
| Token from localStorage | PASS | Line 21: `localStorage.getItem('tiknp_access_token')` |
| Token sent in socket auth | PASS | Line 48: `auth: { token }` |
| No token → no connection | PASS | Line 34-37: `if (!token) { setConnected(false); return }` |

---

## 3. Participant Socket Authorization (NOT IMPLEMENTED)

### 3.1 Missing Socket Handlers

The following participant socket events have **no handlers** in `live.gateway.ts`:

| Event | Expected Handler | Status |
|-------|-----------------|--------|
| `participant:room.join` | Join socket room, authorize session access | **NOT IMPLEMENTED** |
| `participant:room.leave` | Leave socket room | **NOT IMPLEMENTED** |
| `participant:snapshot.request` | Return authoritative participant snapshot | **NOT IMPLEMENTED** |
| `participant:media.update` | Update participant media state with authorization | **NOT IMPLEMENTED** |

### 3.2 Authorization Rules That Do Not Exist

The following server-side authorization checks are **absent** at the Socket.IO level:

| Authorization Check | Required For | Status |
|---------------------|--------------|--------|
| Verify user can join participant room for session | `participant:room.join` | **NOT IMPLEMENTED** |
| Verify user is host/co-host/moderator before adding participant | Participant addition via socket | **NOT IMPLEMENTED** |
| Verify user can remove participant (host only or self) | `participant:room.leave` for others | **NOT IMPLEMENTED** |
| Verify user owns participant before media update | Self media update via socket | **NOT IMPLEMENTED** |
| Verify user is host/co-host/moderator before role change | Role change via socket | **NOT IMPLEMENTED** |
| Verify snapshot requester is in the room | `participant:snapshot.request` | **NOT IMPLEMENTED** |

---

## 4. REST-Based Participant Authorization (EXISTING — PASS)

### 4.1 Service-Layer Authorization

**File:** `backend/src/live/services/live-participant.service.ts`

| Operation | Authorization Check | Lines | Result |
|-----------|-------------------|-------|--------|
| `addParticipant` | `actorRole` must be host/co-host/moderator | 29-32 | PASS |
| `addParticipant` | Guest cannot add others | 30-32 | PASS |
| `removeParticipant` | `actorRole` must be host/co-host/moderator | 92-95 | PASS |
| `removeParticipant` | Cannot remove host unless actor is host | 104-107 | PASS |
| `updateMediaState` | Self can update own media | 126-130 | PASS |
| `updateMediaState` | Host/co-host/moderator can update any | 127-130 | PASS |
| `updateMediaState` | Role change requires host/co-host/moderator | 135 | PASS |
| `issueMediaToken` | Host/co-host/moderator only | 145-147 | PASS |
| `setCapacity` | Host/co-host/moderator only | 184-186 | PASS |

### 4.2 Role Resolution

**File:** `backend/src/live/services/live-participant.service.ts:220-227`

- `actorRole` returns `'host'` if `session.creator_id === actorId`
- Otherwise checks `LiveParticipant` record for `role`
- Returns `'audience'` if no participant record exists
- **PASS:** Roles are never client-supplied; always derived from DB

### 4.3 `canManageParticipants`

**File:** `backend/src/live/services/live-participant.service.ts:229-231`

```typescript
private canManageParticipants(role: string): boolean {
  return ['host', 'co-host', 'moderator'].includes(role)
}
```

- **PASS:** Only host, co-host, and moderator can manage participants
- Guests and audience are excluded

---

## 5. Authorization Gaps (Phase 2B Not Implemented)

### Gap 1: No Socket-Level Participant Room Authorization

Any authenticated WebSocket client can connect to `/live`, but there is no socket handler that validates whether a specific user is authorized to be a video participant in a specific session. The `live.session.join` handler (line 70) authorizes **viewer** access, not **participant** access.

### Gap 2: No Socket-Level Participant Mutation Authorization

If participant mutation events were added via Socket.IO (as planned in Phase 2B), there is no existing authorization middleware or handler pattern to validate:
- That the socket user matches the participant being modified
- That the socket user has host/co-host/moderator privileges for privileged actions
- That the target session exists and is in a joinable state

### Gap 3: No Socket-Level Duplicate Protection

No socket-level tracking of in-flight participant operations exists. Duplicate `participant:join` or `participant:leave` events from a client would each be processed independently (though the service layer's idempotency protects the DB for REST calls).

### Gap 4: No Authorization on Emit Helpers

The gateway emit helpers (`emitParticipantJoined`, `emitParticipantLeft`, `emitParticipantUpdated`, `emitCapacityReached`) at lines 131-145 have no authorization checks — they are called from controllers after REST authorization, but if called from socket handlers (future), they would need their own authorization.

---

## 6. Positive Authorization Paths (Existing REST)

| Scenario | Expected | Actual | Result |
|----------|----------|--------|--------|
| Host adds guest participant | Allowed | Service allows (actorRole = 'host') | PASS |
| Co-host adds guest participant | Allowed | Service allows (actorRole = 'co-host') | PASS |
| Moderator adds guest participant | Allowed | Service allows (actorRole = 'moderator') | PASS |
| Guest adds another participant | Rejected (403) | Service rejects (`canManageParticipants` false) | PASS |
| Guest removes another participant | Rejected (403) | Service rejects | PASS |
| Non-host removes host participant | Rejected (403) | Service rejects (line 105-107) | PASS |
| Guest changes own media | Allowed | Service allows (isSelf = true) | PASS |
| Guest changes another's media | Rejected (403) | Service rejects | PASS |
| Guest changes role | Rejected (403) | Service rejects (line 135) | PASS |
| Host changes capacity to 17 | Rejected (400) | Service validates range 1-16 | PASS |
| Guest changes capacity | Rejected (403) | Service rejects | PASS |

---

## 7. Negative Authorization Paths (Existing REST)

| Scenario | Expected | Actual | Result |
|----------|----------|--------|--------|
| Unauthenticated REST call | 401 | `JwtAuthGuard` on controller methods | PASS |
| Invalid JWT on socket | Disconnect | `handleConnection` catch block | PASS |
| Tampered JWT signature | Disconnect | `jwtService.verifyAsync` throws | PASS |
| Expired JWT | Disconnect | `jwtService.verifyAsync` throws | PASS |

---

## 8. Data Exposure Risk

### 8.1 Snapshot Data (Future — Not Implemented)

No participant snapshot exists, so no data exposure risk currently. If implemented, the snapshot must exclude:
- Publish tokens/hashes
- Internal database IDs beyond `public_id`
- User credentials
- SFU identity data (`sfu_identity_at`)

### 8.2 Participant Event Payloads (Future — Not Implemented)

No participant events are emitted, so no data exposure risk currently. If implemented, events must not include:
- Publish tokens
- User passwords or hashes
- Internal session configuration beyond what the client needs

---

## 9. Classification Summary

| Area | Classification | Evidence |
|------|---------------|----------|
| Socket connection authentication | PASS | `live.gateway.ts:44-57` |
| REST participant authorization | PASS | `live-participant.service.ts:29-32, 92-95, 126-130, 145-147, 184-186` |
| Socket participant room authorization | FAIL | No handlers exist |
| Socket participant mutation authorization | FAIL | No handlers exist |
| Socket duplicate protection | FAIL | No handlers exist |
| Snapshot authorization | FAIL | No snapshot mechanism |
| Data exposure in events | N/A | No events exist |

---

## 10. Conclusion

**Phase 2B security authorization does not exist.** The REST-based participant authorization in `LiveParticipantService` is correct and server-authoritative, but no Socket.IO participant authorization layer has been built. Any Phase 2C frontend work that relies on socket-based participant synchronization would need the Phase 2B authorization layer implemented first.
