# CB-0 — Database & Event Model

## Current schema (VERIFIED IN SOURCE)

`live_battles` (migration `20261129000000000-live-battles.ts`): single `live_session_id`, two user ids, scores, status, duration, ends_at, winner_side. Index `(live_session_id,status)` only.

`live_participants` links users↔sessions with roles (host/co-host/moderator) — used for same-room opponent validation.

`live_sessions` owns media paths, status, creator_id.

## Proposed model

Keep `live_battles` as the single aggregate; add:

| column | type | note |
|---|---|---|
| `challenger_session_id` | bigint FK | room A (invite sender's session) |
| `opponent_session_id` | bigint FK | room B |
| `invite_expires_at` | timestamptz | pending TTL |
| `ended_reason` | varchar | audit |

Backfill: existing rows get `challenger_session_id = live_session_id`, `opponent_session_id = live_session_id` (same-room = self-pair) OR keep `live_session_id` as canonical "primary" and treat null second-session as same-room. Prefer explicit pair columns; deprecate `live_session_id` later.

New indexes:
- `UNIQUE (challenger_session_id) WHERE status IN ('pending','active')`
- `UNIQUE (opponent_session_id) WHERE status IN ('pending','active')`
- `UNIQUE (challenger user) / (opponent user)` via join — enforce in service + optional trigger.

Optional `live_battle_events` table for audit (invite/accept/score batches/end) — defer unless required for dispute resolution.

## Socket events (follow existing `emitBattle` → per-session room pattern; extend to emit to BOTH session rooms)

Candidates (naming per existing conventions):
`battle:invite`, `battle:invite:accepted`, `battle:invite:declined`, `battle:started`, `battle:score:updated`, `battle:time:updated`, `battle:ended`, `battle:result`, `battle:snapshot`

Cross-room delivery: gateway emits payload to `live:{sessionA}` and `live:{sessionB}` rooms; Redis adapter already supports multi-room fan-out (VERIFIED adapter exists; multi-instance delivery NEEDS RUNTIME VERIFICATION).

## Transaction boundaries

- Invite create: single insert + uniqueness check (Serializable or `SELECT … FOR UPDATE` on sessions).
- Accept: conditional update `pending→active` (optimistic `WHERE status='pending'`).
- Score: existing `recordScore` pessimistic_write inside gift tx — extend WHERE to accept either session id and map gift→side by session ownership.
- End/expire: single conditional update; idempotent.
