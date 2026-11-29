# TIKNP LIVE Phase 2C — Audit Approval Gate

**Date:** 2026-11-27
**Phase:** 2C — Real-Time Multi-Guest LIVE Participant Synchronization (Frontend)
**Mode:** STRICT AUDIT ONLY — no application code modified
**Prerequisite:** Phase 2B backend APPROVED WITH LIMITATIONS

---

## Final Verdict

**APPROVED FOR PHASE 2C.1 IMPLEMENTATION**

The frontend architecture and backend contracts are sufficiently understood to begin Stage 2C.1 (shared participant state and TypeScript contracts). Approval means the audit is complete and the implementation path is clear. It does **not** mean participant synchronization is implemented or runtime-verified.

---

## Audit Documents Created

| Document | Path |
|----------|------|
| Frontend Architecture Audit | `docs/live-multiguest/PHASE_2C_FRONTEND_ARCHITECTURE_AUDIT.md` |
| Backend-Frontend Contract Audit | `docs/live-multiguest/PHASE_2C_BACKEND_FRONTEND_CONTRACT_AUDIT.md` |
| Participant Layout Audit | `docs/live-multiguest/PHASE_2C_PARTICIPANT_LAYOUT_AUDIT.md` |
| Reconnection and State Audit | `docs/live-multiguest/PHASE_2C_RECONNECTION_AND_STATE_AUDIT.md` |
| Implementation Plan | `docs/live-multiguest/PHASE_2C_IMPLEMENTATION_PLAN.md` |
| Audit Approval Gate | `docs/live-multiguest/PHASE_2C_AUDIT_APPROVAL_GATE.md` (this document) |

---

## Blocking Findings (Resolved by Plan)

No CRITICAL findings block starting Stage 2C.1. All CRITICAL gaps are addressed in the staged plan:

| Finding ID | Severity | Gap | Addressed By |
|------------|----------|-----|--------------|
| F04 | CRITICAL | Participant room never joined | Stage 2C.2 |
| F07 | CRITICAL | No participant event listeners | Stage 2C.2 |
| F10 | CRITICAL | No shared participant state source of truth | Stage 2C.1 |
| F18 | CRITICAL | ParticipantList no socket integration | Stage 2C.4 |
| R01 | CRITICAL | No participant room re-join on reconnect | Stage 2C.2 |
| R02 | CRITICAL | No snapshot request on reconnect | Stage 2C.3 |
| R03 | CRITICAL | No shared participant state source of truth | Stage 2C.1 |

---

## Implementation Sequence (Recommended)

1. **Stage 2C.1** — Types + context (no socket dependency, verifiable in isolation)
2. **Stage 2C.2** — Socket participant room + listeners
3. **Stage 2C.3** — Snapshot + reconnect reconciliation
4. **Stage 2C.4** — ParticipantList consumes context
5. **Stage 2C.5** — Layout persistence + invite button fix
6. **Stage 2C.6** — Host/guest interaction integration
7. **Stage 2C.7** — Browser verification + regression testing

Each stage is independently verifiable. Do not skip stages.

---

## Key Contract Facts for Implementation

| Contract | Detail |
|----------|--------|
| Socket namespace | `/live` |
| Participant room | `live:participants:{sessionId}` |
| Viewer room | `live:{sessionId}` |
| Join participant room | Emit `participant:room.join { sessionId }` |
| Leave participant room | Emit `participant:room.leave { sessionId }` |
| Request snapshot | Emit `participant:snapshot.request { sessionId }` |
| Snapshot response | `participant:snapshot` → `ParticipantSnapshotResponse` |
| Participant joined | `participant:joined` → `ParticipantResponse` |
| Participant left | `participant:left` → `{ participantId, userId }` |
| Participant updated | `participant:updated` → `{ participantId, patch }` |
| Media state | `participant:media-state` → `{ participantId, userId, mediaState }` |
| Role changed | `participant:role-changed` → `{ participantId, userId, previousRole, newRole }` |
| Capacity reached | `participant:capacity-reached` → `{ count, capacity }` |
| Layouts | `'2' \| '4' \| '6' \| '9' \| '16'` |
| Max participants | 16 (1 host + 15 guests) |

---

## Files to Modify / Create (Planned)

### New files:
- `apps/user/src/features/live/contexts/LiveParticipantContext.tsx`

### Modified files:
- `apps/user/src/features/live/types/live.types.ts` — type extensions
- `apps/user/src/features/live/hooks/useLiveSocket.ts` — participant listeners + room join/leave
- `apps/user/src/features/live/components/ParticipantList.tsx` — context consumer, REST fallback only
- `apps/user/src/features/live/components/LayoutSelector.tsx` — `updateCapacity` API call
- `apps/user/src/features/live/pages/LiveRoomPage.tsx` — context provider, wire callbacks

### NOT to be modified:
- Backend code (any file under `backend/`)
- `apps/user/src/features/live/components/ParticipantTile.tsx` (presentational, no change needed)
- `apps/user/src/features/live/webrtc/` (WHIP/WHEP media transport)
- `apps/user/src/contexts/SidebarDataContext.tsx` (chat socket)

---

## Limitations (Documented, Non-Blocking)

| Limitation | Impact |
|------------|--------|
| Redis adapter runtime not verified (Phase 2B limitation) | Participant events may not arrive in multi-instance production; frontend gracefully degrades to REST-only |
| No real Socket.IO client test | Browser verification required in Stage 2C.7 |
| No 16-person media forwarding verification | MediaMTX limitation; Phase 2C is participant sync only, not media forwarding |
| Staging database migration not applied | Backend participant table may not exist in staging; frontend API calls may fail until migration applied |

---

## Next Step

Begin **Stage 2C.1**: Create `LiveParticipantContext.tsx` and extend `live.types.ts` with `newlyCreated`, `previousMediaState`, `previousRole`, and `LiveParticipantSnapshot`.
