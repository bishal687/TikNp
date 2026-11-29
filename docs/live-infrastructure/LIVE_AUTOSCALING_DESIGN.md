# LIVE_AUTOSCALING_DESIGN.md

**Date:** 2026-11-14  
**Status:** Design (Prompt 1). No autoscaling controller, HPA/custom metrics, or cloud provisioning automation implemented.

## 1. Objectives

- Maintain stream availability and playback quality by adding capacity **before** user-visible saturation where possible.
- Reduce cost by removing unused capacity safely.
- Protect active broadcasts and financial/operational integrity (no unsafe termination, no unbounded spend).
- Base decisions on **multi-signal** telemetry and tested capacity models, not CPU alone.

## 2. Inputs and signals

| Signal | Source (target) | Use |
|---|---|---|
| CPU utilization | Prometheus/node/pod metrics | Secondary indicator; detect compute saturation |
| Memory utilization | Prometheus/node/pod metrics | Leak/pressure detection; scale or alert |
| Network throughput (in/out) | Node/NIC/CNI metrics, streaming metrics | Primary for streaming; detect egress/ingress saturation |
| Active connections | MediaMTX/coturn/control plane | Connection capacity limits |
| Active publishers | Control plane + MediaMTX | Origin/ingest capacity |
| Active viewers (by protocol/region) | Control plane/metrics/CDN-derived where available | Fanout and delivery planning |
| Available capacity/headroom | Capacity model + live metrics | Placement and scale decisions |
| Node health/status | Heartbeats, probes, k8s readiness | Exclude unhealthy/draining nodes |
| CDN delivery metrics | CDN/origin telemetry | HLS offload effectiveness, origin request pressure |
| Regional capacity | Per-region aggregates | Geo-aware scaling/routing |
| Budget/spend state | CostManagement/Budget records | Hard gate for scale-out |

All metrics must be real; thresholds calibrated from staging and load-test evidence.

## 3. Configurable policy model

Policies stored as versioned, auditable configuration (admin-controlled, RBAC-protected):

- **Thresholds:** per-metric and composite (e.g. sustained CPU, memory, network % of *measured safe capacity*, viewer/connection headroom).
- **Windows & cooldowns:** evaluation intervals, stabilization windows, scale-out/in cooldowns to prevent flapping.
- **Step sizes:** min/max nodes/pods per action, max scaling rate per time window.
- **Limits:** min/max node counts per pool/region, global max servers, max concurrent provisioning operations.
- **Budget gates:** max hourly/daily/monthly estimates, hard-stop thresholds, approval-required increases, emergency suspension flag.
- **Safety:** never scale in nodes with active assignments; require drain verification.

**Example initial policies (illustrative, must be tuned):**
- CPU > 70% sustained (e.g. 5 min) on relevant pool → *consider* scale-out (if other signals confirm).
- Memory > 80% → investigate/alert and/or scale-out depending on profile.
- Network > 70% of **measured safe capacity** → scale-out.
- Low utilization (multi-signal) sustained (e.g. 15 min) → *consider* scale-in **only** for eligible drained/empty nodes.

## 4. Scale-up workflow

```mermaid
flowchart TD
  A[1. Detect insufficient capacity\nmetrics + health + headroom] --> B[2. Calculate required capacity\npool/region/role, protocol mix]
  B --> C{3. Spend & policy limits OK?}
  C -- No --> C1[Reject/defer action\nalert + record event]
  C -- Yes --> D[4. Request infrastructure\nTerraform/K8s intent via provider abstraction]
  D --> E[5. Wait for server/node readiness\nprovisioning status + timeouts]
  E --> F[6. Deploy/register streaming workloads\nMediaMTX/coturn as required]
  F --> G[7. Verify health & capacity\nheartbeats, probes, smoke checks]
  G --> H{Healthy?}
  H -- No --> H1[Mark failed\nretry/rollback per policy\nrecord ScalingEvent]
  H -- Yes --> I[8. Mark node available\nupdate registry + routing eligibility]
  I --> J[9. Enable traffic routing/assignment\ncontrol plane updates]
  J --> K[Record ScalingEvent success]
```

**Idempotency:** each request carries a unique operation/request ID; retries must not create duplicate uncontrolled resources.

## 5. Scale-down workflow

```mermaid
flowchart TD
  A[1. Identify underutilized node(s)\nmulti-signal, cooldown satisfied] --> B[2. Mark draining\nstop new publishers/viewers/assignments]
  B --> C[3. Drain active sessions\nwait for natural end or explicitly supported migration/reconnect]
  C --> D{4. No active workload?\nassignments=0, connections=0, verified}
  D -- No --> D1[Continue draining\nrespect max drain time/escalate]
  D -- Yes --> E[5. Remove from routing/registry eligibility]
  E --> F[6. Deprovision workloads & terminate resource\nvia IaC/provider adapter]
  F --> G{Termination succeeded?}
  G -- No --> G1[Alert + retry/manual intervention\nrecord failure]
  G -- Yes --> H[7. Record ScalingEvent\nupdate inventory/cost state]
```

**Hard rule:** never terminate nodes with active streams/assignments; origins require special protection to preserve broadcasts.

## 6. Failure and rollback scenarios

| Scenario | Detection | Response |
|---|---|---|
| Provisioning timeout/failure | Operation status, no healthy heartbeat | Mark failed, release reservations, alert, optional retry with backoff/limit, do not route traffic |
| Node unhealthy after deploy | Failed probes/heartbeats/metrics | Cordon/drain if partially used, replace via new scale-out, deprovision failed node when safe |
| MediaMTX service crash/loop | Liveness/readiness, error logs/metrics | Restart policy, reschedule, reassign streams per supported recovery path |
| Capacity misestimation (under-scale) | Rising errors/latency/saturation | Accelerated scale-out (within rate/budget limits), temporary admission controls/load shedding policies (designed later) |
| Over-scale / cost spike | Budget alerts, low utilization | Halt further scale-out, accelerate safe scale-in, require admin review |
| Control plane unavailable | API/DB/Redis health | Fail-safe: disable automated provisioning changes; preserve existing routing where possible; manual runbooks |
| Provider API errors/quotas | Provisioner errors | Backoff, circuit-breaker behavior, alert, record events; no infinite retry loops |
| Partial drain/migration failure | Active connections remain | Keep node draining, extend timeout per policy, notify ops, avoid forced termination of active origins |

Rollback actions must be explicit, audited, and environment-aware (staging auto-retry policies may differ from production).

## 7. Control-plane components (target)

- **Policy engine:** evaluates signals vs thresholds/windows/cooldowns and produces recommendations.
- **Admission & budget guard:** enforces max counts/rates/spend and provisioning-enabled flags before any infra mutation.
- **Provisioning orchestrator:** drives idempotent workflows against `InfrastructureModule` adapters and records `ScalingEvent`/`InfrastructureResource` updates.
- **Reconciler:** periodically aligns desired vs actual inventory (nodes registered, k8s state, provider state) and detects drift/orphans (reporting/alerting; corrective actions gated).

## 8. HPA and node autoscaling relationship

- **HPA/custom metrics:** adjust pod replicas within existing node capacity (fast reaction for workload concurrency).
- **Cluster autoscaler/Karpenter:** add/remove nodes when pods unschedulable or consolidation safe (slower, higher cost impact).
- Both must respect pool separation (origin vs WebRTC vs HLS vs TURN) and anti-affinity/placement rules; scaling one pool must not starve another.

## 9. Observability and audit requirements

- Emit metrics: desired vs actual capacity, scale decisions, queue/pending provisions, success/failure rates, time-to-ready, drain durations.
- Persist `ScalingEvent` records with reason codes, metric snapshots (bounded), actor (system/admin), and linkage to resources.
- Dashboards: current counts, limits, recent events, failures, budget status; alerts on repeated failures or budget breaches.

## 10. Current repository status

- No autoscaling logic, no custom metrics pipeline, no HPA/Karpenter/CA manifests, no provisioning controller. Docker Compose provides only static local services.
- Implementation deferred to approved stages (notably Stage 4/6/7 dependencies) with mandatory safety gates and evidence from load testing.
