# INFRASTRUCTURE_GAP_ANALYSIS.md

**Project:** TikNP  
**Date:** 2026-11-14  
**Target:** Self-hosted, dynamically scalable LIVE platform (MediaMTX + WebRTC/HLS + CDN) with verified path toward 100,000 concurrent viewers (evidence required).  
**Method:** Compared actual repository evidence against target architecture (Prompt 1). No assumptions presented as implemented functionality.

## Classification legend

- **IMPLEMENTED** — Present and materially usable in current repo (scope-limited).
- **PARTIALLY IMPLEMENTED** — Present but incomplete for target, dev-only, or not production-ready.
- **MISSING** — Not found in repository.
- **NEEDS REPLACEMENT** — Exists but unsuitable for target/production approach.
- **NEEDS VERIFICATION** — Evidence insufficient from repo alone or artifacts/stale state require confirmation.

## Component evaluation

| # | Component | Classification | Evidence (repo paths) | Gap / required action |
|---|---|---|---|---|
| 1 | NestJS control plane (LIVE) | MISSING | `backend/src/app.module.ts` has no LIVE/stream modules; no `LiveSession/Stream*` entities/controllers | Implement modular LIVE control plane (sessions, authz, nodes, assignment, capacity, scaling, infra, health, cost, monitoring APIs) in approved stages |
| 2 | MediaMTX streaming engine | MISSING | No `mediamtx` in `docker-compose.yml`; no `mediamtx*.yml`; no backend MediaMTX config/integration | Design and deploy distributed MediaMTX (origin/replicas) with tested configs |
| 3 | WebRTC publishing | MISSING | No WHIP/publish endpoints, no ingest token flow, no publisher UI/runtime | Implement secure ingest assignment, credentials, and WebRTC publish path |
| 4 | WebRTC playback | MISSING | No WHEP/playback endpoints or WebRTC player integration in active frontend source | Implement playback API, player, ICE/STUN/TURN, reconnect/recovery |
| 5 | HLS generation | MISSING | No HLS packaging/playlist/segment pipeline configured | Configure MediaMTX/origin HLS outputs, storage/cache headers, auth |
| 6 | CDN delivery | MISSING | No CDN provider/config/invalidation/cache rules in repo | Introduce CDN integration for HLS (and any approved assets) with origin shielding strategy |
| 7 | Stream authorization | MISSING | JWT auth exists for app APIs/sockets (`backend/src/auth/**`, `messaging.gateway.ts`) but no publish/view stream tokens or playback authz | Implement short-lived, scoped publish/viewer tokens and endpoint authorization |
| 8 | Node registration | MISSING | No `StreamNode` model/registry APIs | Add node identity, registration, metadata, region, capabilities, secure node-to-control-plane auth |
| 9 | Node health monitoring | MISSING | App health endpoint exists (`/api/v1/health`); no streaming node health ingestion | Implement node heartbeats/health checks, status transitions, failure detection |
| 10 | Dynamic stream assignment | MISSING | No assignment service/endpoints/entities | Implement capacity-aware placement, persistence, reassignment/drain workflows |
| 11 | Kubernetes orchestration | MISSING | No manifests/helm/kustomize | Create cluster manifests/overlays separating control/streaming/data/monitoring planes |
| 12 | Cloud provisioning | MISSING | No Terraform/cloud modules/provider integrations | Provider-abstracted IaC and provisioning controller (disabled by default, no creds/resources now) |
| 13 | Autoscaling | MISSING | No HPA/Karpenter/Cluster Autoscaler/custom metrics pipelines | Implement workload + node autoscaling driven by multi-signal metrics and spend limits |
| 14 | Load balancing | MISSING | No ingress/LB configs; compose exposes ports directly | Define L4/L7 balancing for APIs, signaling, WebRTC/TURN, HLS/CDN origins |
| 15 | TURN infrastructure | MISSING | No coturn config/deployment | Deploy/configure coturn, credential strategy, UDP/TCP/TLS as required, NAT traversal validation |
| 16 | Prometheus monitoring | MISSING | No Prometheus configs/exporters | Instrument control/streaming planes, scrape configs, recording/alert rules |
| 17 | Grafana dashboards | MISSING | No Grafana provisioning/dashboards | Build dashboards for viewers/publishers/nodes/bandwidth/capacity/cost/scaling |
| 18 | Infrastructure cost management | MISSING | No budget models, spend tracking, alerts, or provider cost interfaces in code | Implement budget entities/APIs, estimates, limits, approvals, emergency suspension |
| 19 | Failure recovery | PARTIALLY IMPLEMENTED | Basic container restarts in compose; app-level retries/timeouts in limited areas | NEEDS REPLACEMENT for streaming HA: node failover, drain, reconnect, rollback/runbooks, backup/restore validation |
| 20 | Multi-node streaming | MISSING | Single compose dev topology; no origin/replica routing | Design and validate distributed topology (MediaMTX protocol-specific behavior tested) |

## Cross-cutting gaps

| Area | Classification | Evidence | Notes |
|---|---|---|---|
| PostgreSQL as persistent store | PARTIALLY IMPLEMENTED | TypeORM + migrations + Postgres in compose | Solid base; needs LIVE infra schema, indexes, retention, HA/backup strategy for prod |
| Redis for real-time coordination | PARTIALLY IMPLEMENTED | `ioredis` in messaging/media-processing | Needs shared abstraction, namespacing, TTLs, pub/sub or streams for scaling/capacity/presence as designed |
| Authentication/authorization (app) | IMPLEMENTED | JWT/Passport, guards, socket auth in messaging | Must be extended to stream/node/admin-infra contexts without exposing secrets |
| WebSocket infrastructure | PARTIALLY IMPLEMENTED | `/chat` gateway only | LIVE signaling/events and multi-instance scaling (adapter) not present |
| Media upload/storage (VOD) | IMPLEMENTED | S3/MinIO + presign + processing pipeline | Separate from LIVE ingest; preserve |
| Docker/local dev | PARTIALLY IMPLEMENTED | compose + dev Dockerfile | Needs prod-grade images, multi-env compose/K8s parity |
| CI/CD, IaC, GitOps | MISSING | repo scan | Required for repeatable staging/prod deployments |
| Security hardening (prod) | PARTIALLY IMPLEMENTED | validation/CORS/JWT basics | Missing network isolation, secret manager, TURN/MediaMTX hardening, audit logging, rate limits |
| Existing LIVE cleanup completeness | NEEDS VERIFICATION | `docs/live-removal/*` incomplete set; stale `dist`/historical docs | Resolve artifacts/docs in approved cleanup to avoid rebuild ambiguity |

## Priority findings (Prompt 1)

1. **Streaming and cloud planes are entirely absent** (MediaMTX/coturn/CDN/K8s/Terraform/autoscaling/monitoring).
2. **Control-plane LIVE domain is absent** (entities, APIs, tokening, node registry, assignment, cost/capacity/scaling logic).
3. **Current infra is dev-only** (single compose, embedded secrets, no TLS/ingress/HA/observability/CI-CD).
4. **Data and financial systems must be preserved** while introducing new additive schema and services in future approved stages.

## Evidence limitations

- No runtime inspection of deployed environments performed.
- Provider capabilities/costs and actual network performance require external validation during later stages.
- `dist/` outputs and historical documentation are not treated as proof of current behavior.
