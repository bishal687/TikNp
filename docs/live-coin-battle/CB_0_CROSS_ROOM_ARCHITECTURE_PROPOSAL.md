# CB-0 — Cross-Room Architecture Proposal

## Decision
Extend `live_battles` into a cross-room battle entity OR add a linking table. Recommendation: **evolve `live_battles`** — add `live_session_b_id` (nullable → backfill same-room semantics) plus dedicated columns for the remote session, keeping one table for scores/lifecycle.

## Proposed entity delta (design only — no migration in CB-0)

```
live_battles
  + challenger_session_id  bigint FK → live_sessions   (room that sent invite)
  + opponent_session_id    bigint FK → live_sessions   (room that accepted)
  + invited_by_user_id     bigint
  + invite_expires_at      timestamptz
  + ended_reason           varchar  (completed|declined|expired|session_ended|admin)
  UNIQUE partial index: one pending/active battle per session (both columns)
```

Same-room battles become the degenerate case `challenger_session_id = opponent_session_id` (or keep `live_session_id` as "primary room" = challenger). Side A = challenger creator, Side B = opponent creator.

## Lifecycle (paper design)

```
CREATOR_A (LIVE room A) ──invite──▶ CREATOR_B (LIVE room B)
   battle:invite {battleId, sessionA, sessionB, expiresAt}
        │                              │
        │                    accept → status=active, ends_at=now+duration
        │                    decline/expire → cancelled
        ▼                              ▼
   viewers in room A ◀── battle:snapshot ──▶ viewers in room B
        │                              │
        └──── gifts → side score (server-authoritative) ────┘
   ends_at reached / either host ends / either session dies
        → status=ended, winner_side, emit battle:ended + battle:result to BOTH rooms
```

## Rules to encode

- One active battle per session AND per creator (DB partial unique indexes).
- Battle end never touches either `live_sessions` row — separate aggregate, no cascade except battle row cleanup on session delete (decide: keep row for audit vs cascade — recommend restrict + ended_reason).
- Session end → battle `ended` with `ended_reason='session_ended'` (hook session lifecycle service).
- Scoring stays inside gift transaction (`recordScore` pattern), extended to validate `battle.sessionA/B == gift's session`.

## Unresolved product decisions (carry to CB-1 gate)

Durations (3/5/10m), team switching mid-battle, pre-start gift counting, full coin value = points?, temp disconnect grace, winner metric, rematch rules, >2 creators future.
