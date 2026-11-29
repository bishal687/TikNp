# TIKNP_LIVE_PHASE_0_IMPLEMENTATION_ROADMAP.md

**TikNP LIVE — Phase 0: Implementation Roadmap**
**Status:** Planning only — no implementation started. Ordered phases, dependencies, risks, testing strategy, acceptance criteria, and rollback considerations.

---

## 0. Current state (baseline)

Existing TikNP LIVE is a **single-publisher broadcast** system:
- One host publishes via WHIP to MediaMTX; session becomes LIVE only after verified ingest.
- Viewers play back via WHEP/HLS; chat and viewer presence over Socket.IO `/live` with Redis TTL presence.
- Backend: NestJS + TypeORM + PostgreSQL + Redis; frontend: React + Vite.
- MediaMTX is a media relay, **not** a conferencing SFU; it cannot support 16 simultaneous interactive video participants.
- No participant/guest model, no room capacity, no battles, no games, no live moderation, no live gift settlement.

**Phase 0 goal:** Audit complete. Phase 1 begins only on explicit user approval. No code/config changes made in Phase 0.

---

## 1. Implementation principles

- **Additive only:** new tables, endpoints, events are additive; do not modify or remove existing working LIVE broadcast paths unless a migration plan is approved.
- **One media plane at a time:** retain MediaMTX for single-publisher broadcast/HLS; introduce an SFU only for the new 16-person interactive room, behind a feature flag.
- **Backend is source of truth:** room capacity, participant roles, session state live in PostgreSQL; SFU/media state is ephemeral and reconciled on session start/end.
- **Capacity enforced at backend before media:** reject the 17th video participant with 409 before any SFU/WebRTC allocation.
- **No secrets committed:** JWT/hook/TURN secrets via env only; never printed or logged.

---

## 2. Ordered development phases

### Phase 1 — Participant model & room capacity (foundation)
**Scope:**
- Add `live_participants` table (session_id, user_id, role host/guest/co-host/moderator, media_state jsonb, joined_at/left_at, max capacity).
- Add `max_video_participants` column to `live_sessions` (CHECK 1..16, default 16).
- Backend service: add/remove participant, enforce capacity (reject 17th with 409), role-based permissions.
- Per-participant short-lived media token endpoint.
- Frontend: participant list UI, layout selector (2/4/6/9/16), guest join/invite flow.
- Additive migration(s) only.

**Dependencies:** Phase 0 complete (this audit); explicit approval to start Phase 1.

**Risks:**
- Capacity race condition under concurrent joins → use DB transaction/row lock or atomic counter.
- Media token issuance before SFU selected → define token contract now, bind to SFU in Phase 3.

**Acceptance criteria:**
- Backend rejects >16 video participants (409 `capacity_exceeded`).
- Participant CRUD + role enforcement covered by unit + API tests.
- Frontend participant list + layout selector renders.
- Build/typecheck/lint pass.

**Rollback:** Migration is additive; can be left unused by feature flag. No data loss.

---

### Phase 2 — Realtime participant events & Socket.IO scaling
**Scope:**
- Add Socket.IO events: participant joined/left/updated, media-state, layout-changed, capacity-reached.
- Add Socket.IO Redis adapter (`createAdapter` + ioredis pub/sub) so multiple backend instances share rooms/presence.
- Duplicate-event/idempotency handling (`clientMessageId` dedup).
- Frontend: consume participant events, sync media state, layout changes.

**Dependencies:** Phase 1 complete.

**Risks:**
- Introducing Redis adapter changes socket behavior; must test room/presence consistency across instances.
- Event storms with 16 participants → rate-limit participant media-state events.

**Acceptance criteria:**
- Participant events delivered to all room members across 2+ backend instances.
- Duplicate join/leave events deduped.
- Viewer count remains consistent under simulated reconnects.
- Lint/build/test pass.

**Rollback:** Revert adapter config; events are additive.

---

### Phase 3 — SFU selection & 16-person interactive room (media plane)
**Scope:**
- Resolve MediaMTX version conflict (1.21.3 vs v1.15.0 docs) and confirm runtime version.
- Select SFU (LiveKit recommended; mediasoup alternative). No installation in Phase 0; selection decision recorded here.
- Backend: SFU room/token service mapping `live_sessions.public_id` + participant role → SFU token.
- Frontend: replace WHIP/WHEP publisher/player for interactive room with SFU client SDK per participant; keep MediaMTX WHIP for single-publisher broadcast behind feature flag.
- Enforce room capacity at SFU admission control + backend check.
- TURN credentials issued by backend (replace empty TURN config).

**Dependencies:** Phase 2 complete; media architecture decision (doc 2); approved SFU selection.

**Risks:**
- Two media planes (MediaMTX broadcast + SFU interactive) increase ops complexity.
- Client media rewrite is large; browser compatibility (Safari replaceTrack, mobile WebRTC) must be tested.
- SFU per-participant CPU/bandwidth cost for 16 participants must be load-tested.

**Acceptance criteria:**
- 16 real WebRTC participants in one room with selective forwarding; layouts 2/4/6/9/16 work.
- 17th participant rejected (backend + SFU).
- TURN fallback works for restricted NAT.
- Per-participant media token validated end-to-end.
- Build/typecheck/lint pass.

**Rollback:** Feature-flag off interactive room; fall back to MediaMTX single-publisher broadcast (already working).

---

### Phase 4 — Battles (1v1 & team)
**Scope:**
- `live_battles`, `battle_participants`, `battle_teams` tables.
- Battle lifecycle: create, accept, start, round, score, end/winner.
- Socket.IO battle events (started/round/ended).
- Server-authoritative scoring (no client-authoritative results).
- Frontend: battle UI, team view, scoreboard.

**Dependencies:** Phase 3 (room/participants); optional SFU for battle video.

**Risks:**
- Cheating via client-authoritative score → enforce server-side validation.
- Battle state vs session state consistency → reconcile on session end.

**Acceptance criteria:**
- 1v1 and team battles create/start/end with server-validated scores.
- Battle events delivered in-room.
- Unit + API tests for battle state machine.

**Rollback:** Battle tables additive; disable battle endpoints via feature flag.

---

### Phase 5 — Multiplayer games inside LIVE
**Scope:**
- Game session model (`live_game_sessions`, `game_state` jsonb, `game_moves`).
- Server-authoritative game engine (turn-based first: Tic Tac Toe, Quiz, Chess; real-time later: Pool/Carrom/Ludo).
- Moves validated via Socket.IO; state broadcast to game participants.
- First games: Tic Tac Toe (simplest, validates engine), Quiz battles (reuses existing quiz/infra), Chess (well-defined).

**Dependencies:** Phase 4 (battles can host games) or Phase 3 (room participants).

**Risks:**
- Real-time game sync latency → start with turn-based.
- Determinism/cheating → server-authoritative, move validation.

**Acceptance criteria:**
- At least Tic Tac Toe + Quiz battle playable end-to-end with server-validated moves.
- Game state reconciles on reconnect.
- Tests pass.

**Rollback:** Game tables additive; disable via feature flag.

---

### Phase 6 — Gifts & wallet settlement in LIVE
**Scope:**
- `gift_sends` table linked to `live_sessions`/`live_participants`.
- Atomic wallet debit + creator credit (idempotent, transactional).
- Socket.IO `live.gift.sent` event; gift panel UI.
- Reuse existing wallet/ledger/earnings modules; do not modify financial records.

**Dependencies:** Phase 3 (participants); wallet module exists.

**Risks:**
- Financial integrity: must use DB transaction; idempotency keys; never credit on client say-so.
- Gift animation/asset pipeline (storage/MinIO).

**Acceptance criteria:**
- Gift send atomically debits sender wallet, credits creator, records `gift_sends`.
- Idempotent on retry (same clientMessageId).
- Gift event delivered in-room.
- Financial tests pass; no ledger corruption.

**Rollback:** Disable gift endpoints; existing wallet untouched.

---

### Phase 7 — Moderation & safety
**Scope:**
- `live_moderation_events` table; mute/kick/ban enforcement at participant + SFU level.
- Moderation permissions (host/co-host/moderator/admin).
- Reports & appeals UI (reuse generic moderation surfaces).
- Audit log for moderator actions.

**Dependencies:** Phase 1 (participant roles).

**Risks:**
- Moderator impersonation → enforce role checks server-side; admin only for ban.
- SFU kick must propagate to client (SFU transport close + backend event).

**Acceptance criteria:**
- Mute/kick/ban enforced and reflected in participant media_state + SFU.
- Moderation events immutable in audit log.
- Permission tests (unauthorized moderation rejected 403).

**Rollback:** Moderation tables additive; disable via feature flag.

---

### Phase 8 — Notifications & creator analytics
**Scope:**
- Follower live notifications (reuse notifications module).
- Live session analytics rollup (aggregate `live_session_analytics` buckets).
- Admin analytics dashboard for live concurrency, gifts, battles.

**Dependencies:** Phase 1-6; notifications module exists.

**Risks:**
- Analytics rollup load on PostgreSQL → consider materialized views/read replica in later phase.

**Acceptance criteria:**
- Follower notified when followed creator goes LIVE.
- Analytics dashboard reads accurate aggregated data.

**Rollback:** Notification/analytics are additive.

---

### Phase 9 — Observability, recovery, scalability
**Scope:**
- LIVE-specific Prometheus metrics (sessions, participants, publish/playback success, SFU capacity).
- Recovery tests after backend/Redis/SFU restart.
- Load tests: 16-participant rooms + large audience HLS.
- Autoscaling for backend and SFU nodes.

**Dependencies:** All prior phases.

**Risks:**
- Load test may require real WebRTC clients (browser harness), not simulated.
- SFU node saturation under 16-participant concurrency.

**Acceptance criteria:**
- Recovery test: backend restart → sessions reconciled, participants rejoin, capacity preserved.
- Load test evidence: N concurrent 16-participant rooms; M large-audience HLS viewers.
- Dashboards/alerts in place.

**Rollback:** Observability additive.

---

### Phase 10 — End-to-end validation & production readiness
**Scope:**
- Full E2E suite (simulated + real WebRTC clients).
- Chaos/failure injection (backend, Redis, SFU, MediaMTX restarts).
- Security review (JWT, hooks, TURN, rate limits, capacity).
- Production readiness sign-off; rollback runbook.

**Dependencies:** Phase 9 complete.

**Acceptance criteria:**
- All acceptance criteria from Phases 1-9 met and evidenced.
- 17th participant rejection tested with real WebRTC clients.
- Security-critical gaps closed (see doc 1 section 9).
- Production runbook and rollback plan documented.

**Rollback:** Documented per-incident; feature flags allow disabling interactive rooms.

---

## 3. Dependencies summary (order matters)

```
Phase 0 (audit, done)
  │
  ▼
Phase 1: participant model + capacity
  │
  ▼
Phase 2: participant events + Socket.IO Redis adapter
  │
  ▼
Phase 3: SFU selection + 16-person interactive room + TURN
  │
  ├─► Phase 4: Battles (1v1/team)
  ├─► Phase 5: Multiplayer games
  ├─► Phase 6: Gifts + wallet settlement
  ├─► Phase 7: Moderation + safety
  │
  ▼
Phase 8: Notifications + analytics
  │
  ▼
Phase 9: Observability + recovery + scalability + load tests
  │
  ▼
Phase 10: E2E validation + production readiness
```

Cross-phase dependencies:
- SFU selection (Phase 3) must be decided before Phase 3 implementation; media comparison is in doc 2.
- Wallet/gift settlement (Phase 6) depends on existing wallet/ledger modules (already present).
- Battles/games depend on participant model (Phase 1) and realtime events (Phase 2).

---

## 4. Risks

| Risk | Severity | Mitigation |
|------|----------|------------|
| MediaMTX version conflict (1.21.3 vs v1.15.0) | High | Resolve authoritative version before Phase 3; record pinned version. |
| MediaMTX is not an SFU; cannot do 16 interactive | Critical | Do not attempt 16-way on MediaMTX; adopt SFU in Phase 3 behind feature flag. |
| Socket.IO single instance (no Redis adapter) | High | Add Redis adapter in Phase 2 before horizontal scaling. |
| TURN not configured | High | Issue TURN credentials in Phase 3; test restricted NAT. |
| Capacity race conditions | High | Atomic DB transaction / row lock; reject 17th before media allocation. |
| Client media rewrite (WHIP/WHEP → SFU SDK) | High | Abstract media client; migrate room page first; feature flag. |
| Financial ledger corruption (gifts) | Critical | DB transaction + idempotency keys; server-side only; financial tests. |
| Cheating in battles/games (client-authoritative state) | High | Server-authoritative validation; never trust client scores/moves. |
| Placeholder JWT/hook secrets | Critical | Rotate before production; never commit secrets. |
| Two media planes ops complexity | Medium | Feature flag; runbook; monitor both. |

---

## 5. Testing strategy

### 5.1 Test categories (do not rerun destructive tests or modify evidence)
- **Unit tests:** service logic (capacity enforcement, role checks, battle state machine, gift transaction).
- **API/contract tests:** supertest against NestJS; validate new endpoints, 409 capacity reject, 403 authorization.
- **Socket.IO tests:** simulated clients for participant events, duplicate handling, reconnect, count consistency.
- **Simulated WebRTC clients:** API/Socket.IO only, no media (for capacity/battle/game flow).
- **Real WebRTC participants:** browser harness (extend `tools/stage2-2-harness`) launching real `RTCPeerConnection` publishers/readers against SFU; verify 16 participants, layouts, 17th reject, TURN fallback, ICE restart, reconnect.
- **Recovery tests:** backend/Redis/SFU restart; session and participant state reconciled; no data loss.
- **Load tests:** concurrent 16-participant rooms; large-audience HLS viewers via MediaMTX/CDN.
- **Security tests:** JWT/hook validation, rate limits, capacity bypass attempts, moderation permission bypass.

### 5.2 Simulated vs real WebRTC (must be separated in evidence)
- **Simulated:** HTTP + Socket.IO clients only; no `RTCPeerConnection`; used for API, capacity, battle, game, gift flows.
- **Real WebRTC:** actual browser `RTCPeerConnection` publishing/subscribing media; used only for media-plane verification (Phase 3, Phase 10).
- Evidence JSONs must label each test as `simulated` or `real-webrtc`; never mix them in capacity claims.

### 5.3 Existing evidence to preserve
- `tools/stage2-2-harness/evidence/*.json` — single-publisher WebRTC evidence (do not modify/delete).
- `backend/test/unit/live-sessions-tests.ts`, `mediamtx-tests.ts` — keep passing.
- `docs/live-mediamtx/*` stage reports — reference only.

---

## 6. Acceptance criteria per phase (summary)

| Phase | Must pass before next phase |
|-------|-----------------------------|
| 1 | Capacity reject (409), participant CRUD, role tests, build/lint |
| 2 | Socket.IO Redis adapter, participant events across instances, dedup |
| 3 | 16 real WebRTC participants, layouts, 17th reject, TURN, per-participant token |
| 4 | 1v1 + team battle server-validated, battle events |
| 5 | Tic Tac Toe + Quiz battle server-authoritative, reconnect sync |
| 6 | Atomic gift settlement, idempotency, financial tests |
| 7 | Mute/kick/ban enforced, audit log, 403 permission tests |
| 8 | Follower notifications, analytics dashboard reads |
| 9 | Recovery after restarts, load test evidence, dashboards/alerts |
| 10 | E2E suite, chaos tests, security sign-off, production runbook |

---

## 7. Rollback considerations

- All new tables/columns are additive; no existing LIVE broadcast path is removed.
- Feature flags gate: interactive room, SFU media client, battles, games, gifts, moderation.
- Rollback order (reverse): disable Phase N features → leave additive schema unused → drop unused additive tables only after a separate approved migration plan.
- Media rollback: feature-flag off SFU interactive room → clients fall back to MediaMTX single-publisher broadcast (already working).
- Financial rollback: never reverse committed wallet ledger; correct via compensating transaction recorded in audit log, not by mutating history.
- No rollback requires modifying Phase 0 audit documents.

---

## 8. Unknowns requiring manual verification (before Phase 1)

1. **MediaMTX authoritative version:** root compose says 1.21.3; infra docs say v1.15.0. Confirm which is deployed/runtime.
2. **Whether a running stack exists locally** (docker compose up) to run non-destructive verification; prior reports indicate runtime was blocked at times.
3. **Socket.IO adapter absence:** confirm no `createAdapter`/Redis adapter anywhere before adding one in Phase 2.
4. **SFU vendor selection:** LiveKit vs mediasoup decision requires team WebRTC expertise assessment and, if LiveKit Cloud is considered, pricing/terms review (not done in Phase 0).
5. **TURN deployment:** no TURN configured; confirm whether coturn can be deployed or a managed TURN service is required.
6. **Migration drift state:** confirm `live_chat_messages` table state and `provider` column drift across target environments.
7. **Secret rotation plan:** JWT_ACCESS_SECRET, MEDIAMTX_HOOK_SECRET, TURN credentials are placeholders; confirm rotation process before production.

---

## 9. Confirmation

No application code, configuration, migration, database, or infrastructure was changed, created, deleted, or overwritten during this Phase 0 audit. The four deliverable documents were created under `docs/live-mediamtx/` only.

**STOP after Phase 0. Await explicit user approval before beginning Phase 1.**
