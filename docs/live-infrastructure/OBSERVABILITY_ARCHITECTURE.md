# OBSERVABILITY_ARCHITECTURE.md

**Layer:** Observability Plane  
**Technology:** Prometheus + Grafana + Alertmanager + Centralized Logging  
**Date:** 2026-11-14  
**Status:** Design (Prompt 1). No observability stack configured in repository.

## 1. Objectives

- Provide **real-time and historical visibility** into control, streaming, and infrastructure health and capacity.
- Enable **data-driven autoscaling** (custom metrics) and safe operations (drain/failover decisions supported by signals).
- Detect incidents early (saturation, failures, auth anomalies, cost/budget thresholds) and support root-cause analysis.
- Supply **real backend metrics** for the admin infrastructure dashboard (no mock production metrics).

## 2. Architecture overview

```mermaid
flowchart LR
  subgraph Sources[Metric & Log Sources]
    CP[NestJS Control Plane\n/metrics, app metrics]
    OR[MediaMTX Origins]
    WR[WebRTC Nodes]
    HL[HLS Nodes]
    TU[coturn]
    K8[Kubernetes components\nkube-state-metrics, node-exporter]
    LB[Ingress/LB/CDN metrics where available]
  end

  subgraph Collect[Collection]
    PROM[Prometheus\nscrape + rules]
    AM[Alertmanager]
    LOGS[Log collectors/agents\n(Loki/ELK/vector - selection TBD)]
  end

  subgraph Use[Consumption]
    GRAF[Grafana Dashboards]
    API[Control Plane Monitoring APIs]
    SCALE[Autoscaling Controller\ncustom metrics adapter]
    ONCALL[On-call / Admin notifications]
  end

  CP --> PROM
  OR --> PROM
  WR --> PROM
  HL --> PROM
  TU --> PROM
  K8 --> PROM
  LB --> PROM
  PROM --> AM --> ONCALL
  PROM --> GRAF
  PROM --> SCALE
  PROM --> API
  CP --> LOGS
  OR --> LOGS
  WR --> LOGS
  HL --> LOGS
  TU --> LOGS
  K8 --> LOGS
  LOGS --> GRAF
```

## 3. Metrics domains

### 3.1 Control plane (NestJS)
- HTTP: request rate, latency (p50/p95/p99), error rates (4xx/5xx), saturation.
- LIVE domain: active sessions, session state transitions, publish/view token issuance/denials, assignment latency/failures, node registry counts by status/region.
- Scaling/cost: scaling events, provisioning outcomes, budget utilization/threshold breaches, policy evaluation results.
- Dependencies: PostgreSQL pool/latency/errors (as instrumented), Redis latency/errors, external API call metrics (provider/CDN hooks if applicable).

### 3.2 Streaming plane (MediaMTX + coturn)
- Per-node: CPU, memory, network in/out, disk (if relevant), process health, restarts.
- Streams: active publishers, active viewers/subscribers, bitrate in/out, packet loss/retransmits/jitter (where exposed), connection/setup failures, reconnect rates.
- WebRTC: ICE success/failure, direct vs TURN-relayed ratios (if measurable), DTLS/SRTP errors (as available).
- HLS: playlist/segment generation health, origin request rates, error responses; CDN cache hit/miss and egress (via CDN metrics integration) tracked separately from origin.
- coturn: allocations, relay bandwidth, authentication failures, port exhaustion indicators.

### 3.3 Infrastructure plane (Kubernetes/cloud)
- Cluster/node: node readiness, allocatable vs requested resources, pod scheduling latency, evictions, autoscaler events.
- Workloads: replica counts, HPA status, rollout health, pod restarts/OOM kills.
- Networking/LB: connection counts, errors, latency (where available), UDP health signals relevant to WebRTC/TURN.

### 3.4 Business/capacity (derived, evidence-based)
- Concurrent viewers (global/region/stream/node), concurrent publishers, streams by protocol/mode.
- Estimated headroom vs tested safe capacity (clearly labeled as estimate vs verified).
- Cost estimates and actuals (when billing data integrated) — never fabricated.

## 4. Logging

- **Structured logs** (JSON) from control plane and supporting services with correlation IDs (request/session/stream/node IDs where safe).
- **Streaming components:** collect MediaMTX and coturn logs; normalize fields for search and alert correlation.
- **Retention & privacy:** define retention per environment; redact tokens, secrets, PII; restrict access by role.
- **Central store:** select and deploy stack (e.g. Loki+Promtail, ELK/OpenSearch, or managed equivalent) in approved stage; ensure staging/prod parity where feasible.

## 5. Alerting (Alertmanager)

Initial alert categories (thresholds tuned from baselines/load tests):
- **Availability:** control API down, node heartbeat loss, stream ingest/playback failures spike.
- **Saturation:** CPU/memory/network/connection capacity approaching limits, HPA/max nodes reached, TURN exhaustion.
- **Errors:** elevated 5xx, token/auth failures, webhook validation failures, provisioning failures.
- **Scaling/cost:** scale-up/down failures, budget thresholds, unexpected resource growth, provisioning disabled/blocked states.
- **Security signals:** anomalous admin actions, repeated unauthorized access attempts (coordinated with audit logs).

Routing/escalation policies and runbook links must be maintained per environment.

## 6. Dashboards (Grafana) — admin/ops alignment

- **LIVE Overview:** concurrent viewers/publishers/streams, active nodes, protocol mix, error rates.
- **Node/Server Management:** per-node CPU/memory/network, health, assignments, region, drain status.
- **Autoscaling:** current vs min/max capacity, scaling events/history, pending/provisioning failures.
- **Cost Management:** estimates vs limits, breakdown (compute/bandwidth/CDN where available), projections (labeled).
- **Capacity:** tested capacity markers, estimated headroom, bottleneck indicators, historical trends.
- **Playback quality:** WebRTC connect success, latency/join time, reconnects; HLS latency/buffer indicators and CDN/origin split.

Dashboards must query real data sources; environments without production traffic must be labeled accordingly.

## 7. Integration with autoscaling

- Expose custom metrics via Prometheus Adapter or equivalent for HPA/controller consumption (e.g. viewers-per-node, bandwidth utilization, connection headroom).
- Scaling controller consumes both metrics and control-plane state (spend limits, node health, drain status) — metrics alone are insufficient for safe decisions.
- Record scaling recommendations/actions as events in PostgreSQL for audit and dashboard history.

## 8. Security and access control

- Metrics and logs endpoints authenticated and network-restricted; no public Prometheus/Grafana/admin endpoints.
- RBAC for dashboard viewing vs infrastructure configuration actions.
- Audit logs for admin changes to budgets, scaling policies, and node operations (stored durably).

## 9. Current repository status

- **Implemented:** basic HTTP health check only (`backend/src/health/**`, compose healthchecks). No Prometheus/Grafana/Alertmanager/logging stack.
- **Dependencies:** instrumentation in NestJS/MediaMTX/coturn, Kubernetes/service discovery, and metric adapters introduced in later approved stages.
- **Evidence rule:** performance/capacity/cost claims in future reports must cite measurements from this observability pipeline and controlled load tests.
