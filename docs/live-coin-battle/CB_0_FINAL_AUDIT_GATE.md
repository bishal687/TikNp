# CB-0 — Final Audit Gate

## Executive summary

The existing battle system is a **same-room participant battle**: one `live_session_id`, host-vs-guest, scores driven by gifts inside the gift transaction. It is well-built for its scope (locking, idempotency, lazy expiry) but **cannot support cross-room PK battles** without schema + lifecycle + socket changes. No implementation was performed — read-only audit only.

## Verified findings (headline)

1. `live_battles` has exactly one `live_session_id` — VERIFIED IN SOURCE.
2. Opponent must be an active participant of the same session — VERIFIED IN SOURCE.
3. One-battle-per-session enforced in app code, not DB — VERIFIED IN SOURCE (risk: race).
4. Gift→score path is transactional and idempotent — VERIFIED IN SOURCE.
5. Battle events emit to a single session socket room — VERIFIED IN SOURCE.
6. Cross-room pairing, dual-stream UX, cross-room scoring: NOT IMPLEMENTED.

## Blockers / open decisions

- Product decisions list (8 items) must be resolved at CB-1.
- Dual WHEP playback feasibility on mobile needs runtime verification (CB-4 risk).
- Socket dual-room delivery under Redis adapter needs runtime verification (CB-3).
- DB unique constraints for one-active-battle-per-session/creator do not exist — migration required in CB-1/CB-2.

## Deliverables produced

- `CB_0_EXISTING_ARCHITECTURE_AUDIT.md`
- `CB_0_CROSS_ROOM_ARCHITECTURE_PROPOSAL.md`
- `CB_0_DATABASE_AND_EVENT_MODEL.md`
- `CB_0_SECURITY_AND_FINANCIAL_INTEGRITY_AUDIT.md`
- `CB_0_STAGED_IMPLEMENTATION_ROADMAP.md`
- `CB_0_FINAL_AUDIT_GATE.md` (this file)

## Approval request

Requesting approval to proceed to **CB-1 (schema/domain design)** — still no code changes until the design gate approves the entity delta, lifecycle rules, and the 8 product decisions.

**STOP — awaiting explicit approval.**
