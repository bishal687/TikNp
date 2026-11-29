# 13_IMPLEMENTATION_ROADMAP.md

**Date:** 2026-11-14  
**Context:** Builds on audited state and prior infra foundation (`docs/live-infrastructure`, `infrastructure/*`). Execute in approved stages only; **no stage started automatically by this audit**.

## Guiding rules
- Real frontend + real backend + real streaming integration; no mocks/fake responses.
- Additive DB changes only; preserve auth/wallet/payment/financial records.
- NestJS controls permissions/business logic; MediaMTX is streaming engine.
- Verify MediaMTX v1.15.0 behavior (hooks, WHIP/WHEP, HLS, API/metrics) before binding implementation.
- Evidence-based performance/capacity claims; 100k viewers is a distributed target pending load tests.

## Stage 0 — Foundation verification (prerequisite, BLOCKED items to clear)
- **Objective:** Unblock source-level MediaMTX integration and environment readiness.
- **Tasks:** Clone/access `bluenviron/mediamtx` at pinned version; verify auth hooks, publish/play endpoints, metrics/API; validate local Docker MediaMTX bring-up with existing Postgres/Redis; decide CDN/TURN providers (config-level).
- **Deliverables:** verified capability notes, env/config matrix, updated security hook contract.
- **Dependencies:** repo access, dev environment.
- **Acceptance:** documented verified behaviors; no unverified assumptions.

## Stage 1 — Data model & core control plane (backend)
- **Objective:** Persistent session/node/assignment/viewer/endpoint primitives with real APIs.
- **Tasks:** Additive migrations/entities (reconciling historical live tables/columns), session lifecycle service/state machine, node registry/heartbeat (internal), stream assignment, secure publish/playback token issuance & storage (hashed metadata), internal MediaMTX auth hook endpoint.
- **Deliverables:** NestJS `live` module(s), DB schema, internal APIs, unit/integration tests.
- **Dependencies:** Stage 0 verification, schema reconciliation plan.
- **Acceptance:** sessions created/transitioned correctly in DB; auth hook denies/allows per verified contract; idempotent operations.

## Stage 2 — Streaming integration (MediaMTX + backend)
- **Objective:** Real ingest and playback path provisioning.
- **Tasks:** Wire MediaMTX node config/auth to NestJS; implement start/stop with confirmed-ingest state; playback endpoint selection (WebRTC/HLS descriptors), basic health polling/API integration, Redis-backed realtime counters/presence.
- **Deliverables:** working publish/read authorization flow in dev, node health tracking, playback API responses from real state.
- **Dependencies:** Stage 1, running MediaMTX/TURN (dev).
- **Acceptance:** authenticated publisher can start stream; backend marks live only on confirmed ingest; authorized viewer receives valid endpoints.

## Stage 3 — Frontend LIVE experience (real)
- **Objective:** End-to-end user flows in `apps/user`.
- **Tasks:** LIVE discovery, room, creator broadcast dashboard (getUserMedia + WebRTC publish), WebRTC/HLS playback clients, chat WS integration, viewer list/counts, states (loading/error/reconnect/ended/permission), route/shell integration.
- **Deliverables:** functional LIVE UI wired to real APIs/WS/MediaMTX.
- **Dependencies:** Stages 1–2.
- **Acceptance:** E2E create→publish→watch→chat→end in dev with real media.

## Stage 4 — Gifts, moderation, notifications, analytics
- **Objective:** Complete product behaviors with integrity and safety.
- **Tasks:** LIVE gift send (transactional/idempotent, ledger/earnings integration), moderation actions/reporting enforcement, LIVE notifications, session analytics aggregation/endpoints.
- **Deliverables:** audited realtime events and persisted records.
- **Dependencies:** Stage 3, existing wallet/notifications services.
- **Acceptance:** no duplicate charges, correct balances/earnings, enforced moderation, accurate analytics.

## Stage 5 — Hybrid scale-out readiness (HLS/CDN/TURN/multi-node)
- **Objective:** Production-oriented delivery topology.
- **Tasks:** HLS packaging/CDN integration & signed access, TURN credential service/coturn deployment, multi-node assignment & drain, region-aware config, observability dashboards/alerts for streaming metrics.
- **Deliverables:** staging topology with CDN-backed HLS and WebRTC TURN support.
- **Dependencies:** Stages 2–4, infra/procurement decisions.
- **Acceptance:** measured improvement in fan-out/reliability; failover/drain behaviors validated.

## Stage 6 — Hardening, load testing & controlled autoscaling
- **Objective:** Evidence-based performance, resilience, and cost-safe scaling.
- **Tasks:** Security hardening/pen-test fixes, failure-injection tests, progressive load tests (WebRTC/HLS), capacity models, autoscaling/provisioning enablement with budgets/approvals (per infra roadmap), runbooks.
- **Deliverables:** load/capacity reports, SLOs, production readiness review.
- **Dependencies:** Stage 5, observability and staging environment.
- **Acceptance:** verified metrics at tested scales; documented limits; 100k only claimed if demonstrated.

## Cross-cutting checkpoints
- After each stage: update docs, run tests/builds relevant to scope, record risks, and obtain explicit approval before next stage.
- Never run destructive migrations, modify financial record history, or expose secrets.
- Keep `/chat`, auth, wallet, and non-LIVE features regression-free.

### Stage 1 status update (2026-11-14, foundation implementation started)
- **Implemented (PARTIAL):** `LiveModule` + entities/enums/DTOs/controllers/service, additive migration `backend/src/database/migrations/20261115014033264-live-streaming-infra.ts`, core session APIs (create/list/get/start/stop/playback/join/leave/viewers count), publish token hash issuance + endpoint metadata, internal `POST /api/v1/internal/live/mediamtx/auth` publish/read checks, `AppModule` registration.
- **Tests (executed):** `cd backend; npx tsc -p tsconfig.build.json --noEmit` PASS; `npm run build` PASS; `node test/unit/run-tests.js` PASS (21/0); `npx tsx test/unit/mediamtx-tests.ts` PASS (5/0); `npx tsx test/unit/live-sessions-tests.ts` PASS.
- **NOT IMPLEMENTED / NOT TESTED:** DB migration execution & runtime persistence, full node registry/assignment/heartbeat APIs, confirmed-ingest-only LIVE transition verified with real MediaMTX callbacks, Redis realtime/presence/rate limits, LIVE chat/gifts/moderation/analytics APIs & WS namespace, idempotency persistence, full authz (visibility/ban/mod/admin scopes), frontend integration.
- **BLOCKED:** verified upstream MediaMTX auth-hook contract/payload for pinned version (1.21.3 vs 1.15.0 policy), TURN/ICE/CDN/public TLS, runtime E2E publish/playback.


## Prompt 5 status update (2026-11-15)
- **Frontend:** Added real WebRTC modules pps/user/src/features/live/webrtc/{webrtc-types,ice-configuration,media-device-manager,connection-state,webrtc-publisher,webrtc-player}.ts; Creator Studio implements getUserMedia preview/device select/mute/camera toggle, WHIP publish flow, backend publisher verification polling, connection/status/duration UI (pps/user/src/features/live/pages/LiveCreatorStudioPage.tsx); Viewer room implements WHEP playback, autoplay/unmute/fullscreen/retry/cleanup/end-state handling (pps/user/src/features/live/pages/LiveRoomPage.tsx).
- **Backend:** Publish/playback descriptors now include WHIP/WHEP/HLS URLs, ICE servers, transport metadata; added POST /api/v1/live/sessions/:id/publisher/verify, GET /api/v1/live/sessions/:id/connection-status, POST /api/v1/live/sessions/:id/report-connection (ackend/src/live/controllers/live.controller.ts, services/live-sessions.service.ts, dto/session-actions.dto.ts); ICE config/env parsing (ackend/src/config/index.ts, mediamtx/mediamtx.config.ts, mediamtx.service.ts, mediamtx.types.ts).
- **Status:** **PARTIALLY IMPLEMENTED / NOT TESTED** for real browser↔MediaMTX streaming (no runtime Docker+DB+Redis+MediaMTX E2E executed here). Unit/build checks PASS (see Prompt 5 report).
