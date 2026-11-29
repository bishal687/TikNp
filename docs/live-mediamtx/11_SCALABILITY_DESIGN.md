# 11_SCALABILITY_DESIGN.md

**Date:** 2026-11-14  
**Target:** Design a **verified path** toward **100,000 concurrent viewers** across distributed infrastructure. This is **not** a guaranteed or currently supported capacity.

## 1. Capacity principles

- **No single-node assumption:** one MediaMTX instance cannot be assumed to serve 100k viewers; limits depend on protocol, bitrate, hardware, network, and config (must be measured).
- **Separate scaling dimensions:** ingest/origin, WebRTC fan-out, HLS origin/packaging, CDN edge, control plane, DB, Redis, and realtime gateways scale differently.
- **Evidence-based:** all capacity claims require load-test results in staging/prod-like environments.

## 2. Protocol-specific scaling

### 2.1 WebRTC
- **Bottlenecks:** CPU (encode/relay/SRTP), memory, UDP bandwidth/pps, file descriptors, TURN relay capacity.
- **Design:** cap viewers per WebRTC node/role; assign sessions/viewers to healthy nodes; prefer WebRTC for interactive/low-latency subset; overflow or large audiences routed to HLS.
- **Limits:** establish per-node safe maxima via benchmarking (publishers, subscribers, aggregate bitrate).

### 2.2 HLS + CDN
- **Bottlenecks:** origin egress and request rate (if cache-miss), segment generation/IO, CDN configuration.
- **Design:** CDN caches segments/playlists at edge; origin shielding; short, tuned LL-HLS settings balanced against origin load; scale origins horizontally by region/role.
- **Benefit:** primary mechanism for very large viewer counts with predictable cost/performance when cached.

## 3. Streaming node architecture

- **Node roles:** ingest/origin, WebRTC playback, HLS origin/packager (roles may be combined initially but separable).
- **Registry & health:** nodes register with region/capabilities/capacity; heartbeats report streams, viewers, CPU/mem/bw; unhealthy/draining nodes excluded from new assignments.
- **Assignment:** NestJS selects nodes per session/mode using policy + real-time capacity; persists assignments for audit/recovery.
- **Multi-region:** deploy regional pools; geo/policy-aware routing; CDN global edge for HLS.

## 4. Control plane and data scalability

| Component | Strategy |
|---|---|
| **NestJS API** | Stateless replicas behind LB; horizontal pod scaling (HPA/custom metrics) |
| **WebSockets (LIVE/chat)** | Dedicated namespace, room-based fanout, Redis adapter/pub-sub for multi-instance consistency; backpressure/rate limits |
| **PostgreSQL** | Proper indexes, connection pooling, read replicas for analytics/discovery if needed, partitioning/archival for high-volume tables (chat/viewer/analytics) |
| **Redis** | Namespaced keys/TTLs, cluster/sentinel for HA, separation of hot realtime counters from durable data; avoid unbounded memory growth |

## 5. Infrastructure and autoscaling (future, gated)

- **Kubernetes:** separate node pools (control, streaming origins, WebRTC, TURN, observability); pod autoscaling for services.
- **Node provisioning:** Karpenter/Cluster Autoscaler + Terraform/provider abstractions (per `docs/live-infrastructure/*`) — **disabled until approved, budgeted, and instrumented**.
- **Safe scaling:** never terminate nodes with active ingest/sessions; drain, migrate (if supported), then deprovision; cooldowns and max-rate limits.
- **Cost controls:** budgets, caps per region/pool, CDN/bw monitoring, automatic suspension on threshold breach.

## 6. Network and bandwidth planning

- Model per-viewer bitrate by mode/quality; aggregate ingress (publish) and egress (WebRTC/HLS origin misses).
- Provision NIC capacity and UDP/TURN port ranges; validate LB/anycast/DNS behavior for media paths.
- CDN egress dominates at scale for HLS; track cache hit ratio and origin offload.

## 7. Observability for scale

- Metrics: concurrent viewers (by mode/region/node), publishers, sessions, join/start latency, error/reconnect rates, node saturation, Redis/DB latency, CDN hit/origin bw.
- Alerts: capacity thresholds, auth failures, stream drop spikes, node heartbeat loss, budget anomalies.
- Dashboards: real-time ops view and historical capacity trends (no mock production data).

## 8. Milestones to 100k (indicative)

1. **Single-node baseline:** verified WebRTC/HLS limits and stability.
2. **Multi-node:** assignment, health, failover, and HLS origin scaling in one region.
3. **CDN-backed HLS:** large-audience tests with measured cache/origin behavior.
4. **Multi-region + autoscaling:** controlled load tests (e.g. 1k→10k→50k→100k) with evidence, rollback plans, and cost validation.

## 9. Risks

- WebRTC TURN cost and relay saturation at scale.
- Redis/DB hotspots for counters, chat, and heartbeats.
- MediaMTX per-node performance and undocumented limits at target versions/configs.
- Control-plane bottlenecks during spikes (thundering herds on join/playback).
- Incomplete verification of multi-node/replication behavior.

---
## Prompt 8 status update (2026-11-15) — Monitoring, Security, Recovery (evidence-backed)
- **Implemented (code/config):** Prometheus scrape/alerting artifacts (`infrastructure/docker/monitoring/prometheus.yml`, `alerts/tiknp-alerts.yml`, `alertmanager/alertmanager.yml`, monitoring compose with Alertmanager), Grafana dashboards (`tiknp-application.json`, `tiknp-live-streaming.json`, `tiknp-live-social.json`) and Loki datasource/provisioning, centralized logging overlay configs (`infrastructure/docker-compose.logging.yml`, Loki/Promtail configs), backup/restore scripts (`infrastructure/scripts/backup-postgres.ps1`, `restore-postgres.ps1`).
- **Backend implemented:** `/api/v1/metrics` + metrics registry/service/interceptor, request-id and security headers middleware, global exception filter (sanitized 5xx), body limits/CORS hardening/shutdown hooks, liveness/readiness/streaming health separation with safer exposure (`/health/live`, `/health/ready`, restricted `/health/streaming`), internal hook-secret enforcement in production.
- **Partially implemented:** WS/gift/chat/notification/live recovery metric emission across all runtime paths, per-route rate limiting and full abuse controls, structured JSON/OTel tracing, DB pool/queue/exporter metrics, container/node/exporter dashboards, comprehensive secret-redaction audit.
- **Blocked/Not tested:** runtime stack validation (Prometheus/Grafana/Alertmanager/Loki), alert firing/external notifications, integration/security/failure simulations (MediaMTX/Redis/PostgreSQL/TURN/HLS/CDN/WS reconnect), restore test, verified MediaMTX/TURN metric names and allocation checks. Build/unit checks passed (`tsc`, `nest build`, existing + mediamtx + live-sessions tests).
- **Evidence:** `docs/live-mediamtx/PROMPT_8_SECURITY_RELIABILITY_GAP_CHECKLIST.md`, `docs/live-mediamtx/PROMPT_8_MONITORING_SECURITY_RECOVERY_REPORT.md`.
