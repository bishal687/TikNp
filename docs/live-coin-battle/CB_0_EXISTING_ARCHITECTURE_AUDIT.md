# CB-0 — Existing Architecture Audit

Scope: TikTok-style cross-room (PK) coin battles. Read-only audit of current implementation.

## 1. Existing battle implementation — VERIFIED IN SOURCE

### Backend
- Entity `backend/src/live/entities/live-battle.entity.ts` → table `live_battles`:
  - `public_id` uuid unique; `live_session_id` bigint FK → `live_sessions` (single session only, `onDelete: CASCADE`)
  - `side_a_user_id`, `side_b_user_id` (bigint user ids — no FK)
  - `side_a_score`, `side_b_score` bigint default 0
  - `status`: `'pending' | 'active' | 'ended' | 'cancelled'` varchar(20)
  - `duration_seconds` int default 300; `ends_at` timestamptz nullable; `winner_side` char(1) 'a'|'b'|null
  - Index: `(live_session_id, status)` — **no unique constraint on active battle per session** (enforced in app code only)
- Service `backend/src/live/services/live-battles.service.ts`:
  - `getCurrent(sessionPublicId)` — latest battle for session; lazy `settleIfExpired` on read.
  - `create(sessionPublicId, actorId, opponentUserId, durationSeconds)` — requires session `status === LIVE`; actor role host/co-host/moderator; **opponent MUST be an active `live_participants` row in the SAME session and not the host** → same-room guest battle only.
  - `respond(battlePublicId, actorId, accept)` — only side A/B users; pending → active (+`ends_at = now + duration`) or cancelled.
  - `end(battlePublicId, actorId)` — participants or session managers; idempotent for ended/cancelled; computes winner by score.
  - `recordScore(battlePublicId, sessionInternalId, side, coins)` — `pessimistic_write` lock; requires `public_id + live_session_id + status='active'`; auto-ends if `ends_at` passed; increments side score by `coins`.
  - `emitUpdate` → `gateway.emitBattle(sessionPublic_id, payload)` — emits to **one** socket room only.
- Controller surface (from `liveApi.ts`): `GET /live/sessions/:id/battle`, `POST /live/sessions/:id/battles`, `POST /live/battles/:id/respond`, `POST /live/battles/:id/end`.
- Migration `backend/src/database/migrations/20261129000000000-live-battles.ts` creates the table.

### Frontend
- `apps/user/src/features/live/pages/LiveRoomPage.tsx` — battle state, "Start battle" panel (host/manager only, `canManageChat`), opponent picker from same-room `participants`, duration select, pending/active/ended UI, score bar, countdown via `battleTick`, `endBattleNow`, socket `onBattle` handler.
- `apps/user/src/features/live/components/LiveGiftSheet.tsx` — when `battle.status==='active'`, shows Team A/B selector (`giftSide`) and passes `battleId`/`battleSide` to `liveApi.sendGift`.
- `apps/user/src/features/live/api/liveApi.ts` — `getBattle`, `createBattle` (POST `/live/sessions/:id/battles`), `respondBattle`, `endBattle`, `sendGift` accepts `{battleId, battleSide}`.

## 2. Classification

- **Same-room participant battles: VERIFIED IN SOURCE** (opponent must be active participant of the same `live_session_id`).
- **Cross-room session battles: NOT IMPLEMENTED** — no second session FK, no session-pairing API, no cross-room socket fan-out.
- **Partial implementation: VERIFIED** — entity/service assume exactly one `live_session_id`; scores are user-vs-user within one room, not session-vs-session.

## 3. Complete existing flow (same-room)

create (host/co-host/mod selects participant) → `live_battles` row `pending`, emit to session room → opponent `respond(accept)` → `active` + `ends_at` → gifts with `battleId/battleSide` → `recordScore` inside gift tx → `settleIfExpired`/`end` → `ended` + `winner_side` → emit update.

## 4. LIVE session architecture (relevant excerpts)

- Sessions: `live-session.entity.ts`, statuses in `live.enums.ts` (`LiveSessionStatus.LIVE` etc.).
- Gateway: `live.gateway.ts` — `/live` namespace; `emitBattle(sessionPublicId, …)` targets per-session rooms.
- Redis: `live-redis.module.ts` adapter for multi-instance socket fan-out.
- Media: WHIP publish / WHEP playback via MediaMTX; playback returns `options[]` (webrtc/hls) — see `liveApi.playback`.
- Viewer presence: `live-viewer-session.entity.ts`; chat: `live-chat-message.entity.ts`.

## 5. Gaps for Option B (cross-room)

NOT IMPLEMENTED: second `live_session_id`; invite/expiry entity; cross-room socket events; dual-stream client; battle↔two-sessions scoring split; lifecycle coupling to two sessions.

VERIFIED reusable: battle entity shape, `recordScore` locking pattern, gift idempotency + ledger, socket emit pattern, frontend battle UI components.

## 6. Evidence required later

Runtime verification of: WHEP dual-subscription on one client; MediaMTX path isolation; socket dual-room delivery; battle end ≠ session end.
