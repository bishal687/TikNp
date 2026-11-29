# TIKNP LIVE Phase 2B — Termination Consistency Audit

**Date:** 2026-11-27
**Mode:** STRICT AUDIT ONLY — no code modifications
**Scope:** Session termination (END, CANCEL, STOP, FORCE TERMINATE) participant cleanup consistency

---

## 1. Executive Verdict

**FAIL** — Critical consistency defect: When `cleanupParticipantsOnSessionEnd()` fails, the error is swallowed, the session is marked ENDED/CANCELLED in the database, but active `LiveParticipant` rows remain `active`. The controller then emits `participant:leftV2` events claiming those participants left, creating a direct contradiction between emitted events and database state.

---

## 2. Termination Paths Inspected

### 2.1 STOP → `stopSession` → `stopOrEnd`

**File:** `backend/src/live/services/live-sessions.service.ts:358-424`

Flow:
1. Fetch session, verify owner
2. Set status to ENDING, save
3. MediaMTX publisher kick + path deletion (try/catch, warnings only)
4. Expire viewer presence, deactivate endpoints, release assignments (all try/catch)
5. Set status to ENDED, save
6. **`cleanupParticipantsOnSessionEnd()`** — try/catch, warning only on failure (lines 415-419)
7. Redis state cleanup (try/catch)
8. Return

### 2.2 END → `endSession` → `stopOrEnd`

Same flow as STOP (line 242-244 delegates to `stopOrEnd`).

### 2.3 CANCEL → `cancelSession`

**File:** `backend/src/live/services/live-sessions.service.ts:304-356`

Flow:
1. Fetch session, verify owner
2. Revoke publish token, save
3. MediaMTX cleanup (try/catch)
4. Expire viewer presence, deactivate endpoints, release assignments (try/catch)
5. Set status to CANCELLED, save
6. **`cleanupParticipantsOnSessionEnd()`** — try/catch, warning only on failure (lines 344-349)
7. Redis cleanup (try/catch)
8. Return

### 2.4 FORCE TERMINATE → `forceTerminateSession`

**File:** `backend/src/live/services/live-sessions.service.ts:252-302`

Flow:
1. Fetch session
2. Revoke publish token, save
3. MediaMTX cleanup (try/catch)
4. Expire viewer presence, deactivate endpoints, release assignments (try/catch)
5. Set status to ENDED, save
6. **`cleanupParticipantsOnSessionEnd()`** — try/catch, warning only on failure (lines 291-295)
7. Redis cleanup (try/catch)
8. Return

### 2.5 Controller Event Emission

**File:** `backend/src/live/controllers/live.controller.ts:83-131`

For each termination endpoint (`stop`, `end`, `cancel`, `forceTerminate`):

```typescript
const before = await this.participants.getParticipants(id)    // Step 1: read active participants
const data = await this.live.<terminationMethod>(id, ...)     // Step 2: terminate (cleanup may fail silently)
// Step 3: emit events regardless of whether cleanup succeeded
for (const p of before.participants) {
  this.gateway.emitParticipantLeftV2(id, p.publicId, p.userId)
}
```

---

## 3. Critical Consistency Defects

### Defect 1: Participant cleanup failure is swallowed

**Location:** `live-sessions.service.ts` lines 415-419 (END), 291-295 (force-terminate), 344-349 (cancel)

```typescript
try {
  await this.participants.cleanupParticipantsOnSessionEnd(session.public_id)
} catch (err: any) {
  this.logger.warn(`End session ${session.public_id}: participant cleanup failed: ${err?.message ?? err}`)
}
```

- If the database `UPDATE` fails (connection loss, constraint violation, etc.), the catch block only logs a warning
- Execution continues: session status is saved as ENDED/CANCELLED, Redis is updated, and the method returns success
- **Result:** Session is terminated in DB but participant rows remain `active`

### Defect 2: Controller emits leave events even when DB cleanup failed

**Location:** `live.controller.ts` lines 83-91 (stop), 96-104 (end), 109-117 (cancel), 122-130 (force-terminate)

The controller:
1. Reads active participants BEFORE termination (`getParticipants`)
2. Calls termination service (which may fail to clean up participants silently)
3. Emits `participant:leftV2` for every participant read in step 1

**Result:** If cleanup failed in step 2, the DB still shows participants as `active`, but clients receive `participant:left` events claiming they left. The emitted events contradict the database.

### Defect 3: No rollback or compensation on cleanup failure

- The termination transaction is not atomic with participant cleanup
- `cleanupParticipantsOnSessionEnd` runs in its own transaction (inside `LiveParticipantService`)
- If it fails, there is no retry, no rollback of session termination, and no compensating event
- The session is left in an inconsistent state: ENDED/CANCELLED with active participants

---

## 4. Questions Answered

| # | Question | Answer |
|---|----------|--------|
| 1 | Can a session become ENDED or CANCELLED while active participant rows remain active? | **YES** — if `cleanupParticipantsOnSessionEnd` throws, the error is swallowed and the session is still terminated |
| 2 | If participant cleanup fails, is the failure swallowed? | **YES** — try/catch logs a warning only; does not rethrow or abort termination |
| 3 | Can the controller emit `participant:left` even though DB rows were not transitioned to `left`? | **YES** — controller reads participants before termination, then emits leave events for all of them regardless of cleanup success |
| 4 | Are participant cleanup changes committed before leave events are emitted? | **ONLY IF cleanup succeeds** — if cleanup fails, no DB change occurs but events are still emitted |
| 5 | Are repeated termination requests idempotent? | **YES** — terminal status check returns early for already-terminated sessions |
| 6 | Can concurrent termination requests produce duplicate or contradictory events? | **PARTIAL** — `getOrCreateTerminationPromise` deduplicates same-type concurrent calls, but different-type calls (e.g., STOP then CANCEL) could each read and emit events for the same participants |
| 7 | Does cleanup preserve existing MediaMTX publisher termination and viewer-presence cleanup? | **YES** — existing cleanup code unchanged |

---

## 5. Evidence from Source Code

### 5.1 `live-participant.service.ts:238-247` — cleanup method

```typescript
async cleanupParticipantsOnSessionEnd(sessionPublicId: string): Promise<number> {
  const session = await this.requireSession(sessionPublicId)
  return this.dataSource.transaction(async (manager) => {
    const result = await manager.update(LiveParticipant, {
      live_session_id: session.id,
      state: 'active',
    } as any, { state: 'left', left_at: new Date() } as any)
    return result.affected ?? 0
  })
}
```

This method is correct in isolation — it transitions all active participants to `left` within a transaction. The defect is in how its failures are handled by callers.

### 5.2 `live-sessions.service.ts:415-419` — END path failure handling

```typescript
try {
  await this.participants.cleanupParticipantsOnSessionEnd(session.public_id)
} catch (err: any) {
  this.logger.warn(`End session ${session.public_id}: participant cleanup failed: ${err?.message ?? err}`)
}
```

### 5.3 `live.controller.ts:83-92` — STOP endpoint event emission

```typescript
const before = await this.participants.getParticipants(id)
const data = await this.live.stopSession(id, String(user?.id || user?.sub), dto)
// ...
for (const p of before.participants) {
  this.gateway.emitParticipantLeftV2(id, p.publicId, p.userId)
}
```

---

## 6. Required Fixes (Not Implemented — Audit Only)

1. **Make participant cleanup failure fail the termination** — If `cleanupParticipantsOnSessionEnd` fails, the termination should not report success, or at minimum should not emit leave events
2. **Emit leave events only after confirmed DB cleanup** — The controller should verify that participants were actually transitioned before emitting `participant:left` events
3. **Add compensating logic** — If cleanup fails after session termination, schedule a retry or emit a reconciliation event
4. **Make termination atomic** — Wrap session status change and participant cleanup in a single transaction

---

## 7. Classification

| Finding | Classification |
|---------|---------------|
| Cleanup failure swallowed | FAIL |
| Events contradict DB state on failure | FAIL |
| No rollback/compensation | FAIL |
| Idempotent repeated termination | PASS |
| Existing MediaMTX/viewer cleanup preserved | PASS |

**Termination Consistency Verdict: FAIL** — A successful session termination must not leave contradictory participant state. The current implementation allows the session to be marked ENDED/CANCELLED while participants remain active, and emits leave events that contradict the database.
