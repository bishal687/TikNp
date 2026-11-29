# CONTROL_PLANE_ARCHITECTURE.md

**Layer:** Control Plane  
**Technology:** NestJS + PostgreSQL + Redis  
**Date:** 2026-11-14  
**Status:** Design (Prompt 1). No control-plane LIVE modules implemented in this phase.

## 1. Responsibilities

- **Identity & authorization:** integrate with existing TikNP JWT/user model; issue short-lived, scoped **publish** and **viewer** stream tokens; enforce admin RBAC for infrastructure actions.
- **LIVE session lifecycle:** create/start/update/end sessions, visibility/state, host/guest metadata, ownership, audit trail.
- **Node registry:** register MediaMTX/coturn-capable nodes, capabilities, region, endpoints (internal references), heartbeat/status, drain mode.
- **Stream assignment & routing decisions:** select healthy origin/playback/HLS paths based on capacity, region, protocol, and policy; persist assignments.
- **Capacity management:** aggregate viewer/publisher/connection/bandwidth/load signals; expose available capacity and bottleneck warnings.
- **Scaling decisions:** evaluate multi-metric policies and cooldowns; request scale out/in through infrastructure interfaces (subject to spend limits and approvals).
- **Infrastructure requests & cost controls:** track resources/budgets/estimates, enforce max nodes/spend/rate, emit alerts, require admin approval for budget increases.
- **Monitoring APIs:** serve real-time/historical operational data for admin dashboard (no mock production metrics).
- **Health & recovery coordination:** detect unhealthy nodes/streams, trigger reassignment/drain/reconnect guidance, record scaling and incident-related events.

## 2. Proposed NestJS module decomposition (target)

| Module | Primary responsibility | Key dependencies |
|---|---|---|
| `LiveSessionModule` | Session CRUD/state machine, ownership, public/private identifiers, lifecycle events | TypeORM entities, Auth guards, Redis coordination |
| `StreamAuthorizationModule` | Publish/view token mint/verify/expiry, policy checks, playback entitlement | JWT/crypto config, session/node/assignment data |
| `StreamNodeModule` | Node registration, metadata, heartbeat ingestion, status/drain flags | Redis (heartbeats), PostgreSQL (registry) |
| `StreamAssignmentModule` | Origin/playback/HLS assignment, endpoint selection, reassignment, persistence | Node capacity, session state, Redis hints |
| `StreamCapacityModule` | Capacity models, aggregation, thresholds, available headroom computation | Metrics inputs, node stats, Prometheus adapters (later) |
| `AutoScalingModule` | Policy evaluation, cooldowns, scale recommendations/requests, event recording | Capacity, health, cost/budget checks |
| `InfrastructureModule` | Provider-abstracted provisioning/deprovision requests, resource inventory sync | Cloud provider interfaces, Terraform/K8s adapters |
| `StreamHealthModule` | Stream/node health evaluation, failure classification, recovery orchestration hooks | Node heartbeats, MediaMTX signals, alerts |
| `CostManagementModule` | Budgets, spend estimates (node/bandwidth/CDN), limits, approvals, suspension flags | Infra resource records, admin actions |
| `LiveMonitoringModule` | Admin-facing metrics APIs, summaries, histories, bottleneck reporting | Aggregated stores, Prometheus query layer (later) |

**Integration constraints:** align with existing `ConfigModule`, global prefix/validation, JWT auth patterns, and Socket.IO usage without regressing `MessagingModule`/`/chat`.

## 3. API surface (conceptual)

- **Public/app (authenticated as applicable):** create/start/end session, fetch session state, request publish token/ingest endpoint, request playback endpoints (WebRTC/HLS, recommended mode), viewer join/leave signals as needed.
- **Node/service (authenticated, private):** node register/heartbeat/capacity/stream-status reports, drain acknowledgements.
- **Admin (RBAC + audited):** node inventory and actions (drain/cordon metadata), scaling policy/budget configuration (within approval rules), provisioning enable/disable gates, cost/capacity dashboards data, event histories.
- **Webhooks/callbacks (verified):** MediaMTX auth/publish/playback hooks only if adopted; must be authenticated, replay-protected, and network-restricted.

All endpoints must avoid leaking internal node IPs, credentials, or provider secrets to unauthorized clients.

## 4. Data ownership

| Store | Owns | Examples |
|---|---|---|
| PostgreSQL | Durable records, auditability, billing/capacity history | `LiveSession`, `StreamNode`, `StreamAssignment`, `StreamRegion`, `StreamPlaybackEndpoint`, `ScalingEvent`, `InfrastructureResource`, budget/config records, node health history (as modeled) |
| Redis | Ephemeral/real-time coordination | active viewer/publisher counters, heartbeats/TTL presence, per-node/session capacity hints, distributed locks, short-lived routing caches, rate-limit buckets |

**Rule:** Redis state must be reconstructable or treated as non-authoritative for billing/audit; PostgreSQL remains system of record.

## 5. State machines (target)

- **LiveSession:** e.g. `created -> starting -> live -> ending -> ended` (+ `failed`, `cancelled`) with timestamps and reason codes.
- **StreamNode:** e.g. `provisioning -> registering -> healthy -> draining -> decommissioned` (+ `unhealthy`, `offline`) with heartbeat freshness rules.
- **StreamAssignment:** active/standby/draining/released with stream/node linkage and protocol/role metadata.

Transitions must be validated, idempotent where possible, and recorded for audit/debugging.

## 6. Security boundaries

- Stream tokens: short TTL, audience/scoped claims (session, role publish/view, node/region constraints as needed), revocation/rotation strategy.
- Node-to-control-plane auth: service identity (mTLS or signed tokens/keys) over private network; no shared static secrets in client apps.
- Admin actions: explicit permissions, audit logging, confirmation/approval for spend-impacting changes.
- Webhook verification: shared secret/HMAC or equivalent + source restrictions; reject unsigned/invalid callbacks.

## 7. Scalability and reliability considerations

- Stateless API instances behind load balancer; shared state via Postgres/Redis.
- Socket.IO scaling (if LIVE realtime events added) requires adapter strategy (e.g. Redis adapter) — to be designed/implemented when needed without breaking `/chat`.
- Idempotency keys for create/start/assign/provision operations to tolerate retries.
- Backpressure and rate limiting on token issuance, heartbeats, and public endpoints.
- Graceful degradation: playback endpoint selection must prefer healthy capacity and fail closed on authorization uncertainty.

## 8. Observability hooks (control plane)

Emit metrics/events for: session counts/transitions, token issuance/denials, node registrations/heartbeats, assignment latency/failures, scaling decisions/outcomes, budget threshold crossings, API errors/latency. Integrate with Prometheus/Grafana/Alertmanager in Observability Plane (later stages).
