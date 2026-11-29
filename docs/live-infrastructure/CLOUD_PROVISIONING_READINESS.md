# CLOUD_PROVISIONING_READINESS.md

**Date:** 2026-11-14  
**Prompt 2 status:** Readiness/design scaffolding only. **Automatic cloud provisioning NOT implemented, NOT enabled, NO cloud accounts connected, NO resources created.**

## 1. Future provisioning workflow (target)

1. Control plane detects insufficient capacity (multi-signal) and checks budgets/limits.
2. Provisioning request approved by policy/gates → infrastructure controller selects provider/region/pool.
3. Terraform/provider adapter creates or scales node capacity (VM/node pool) per abstract contract.
4. Node joins Kubernetes (or managed pool becomes ready) with correct labels/taints.
5. Streaming workload (MediaMTX/coturn role) deployed/configured via manifests/operators.
6. Health checks pass (k8s readiness + MediaMTX API/metrics + control-plane heartbeat).
7. Node registered and marked available for assignments.
8. LIVE sessions assigned based on capacity/region/protocol.
9. Continuous utilization/health monitoring feeds scaling decisions.
10. Scale-down: mark draining, stop new assignments, wait for sessions to end/migrate, verify empty, remove from routing, terminate resources, record event.

## 2. Kubernetes pod scaling vs VM/node provisioning

| Concern | Mechanism | Notes |
|---|---|---|
| Pod replica scaling | HPA / custom controllers | Fast; limited by existing node capacity; requires metrics adapter |
| Node/VM capacity | **Karpenter or Cluster Autoscaler** + cloud APIs (via Terraform/IaC workflows) | Slower/cost-impacting; requires provider integration, IAM, quotas, budgets |

Both must coordinate; **CPU-only scaling is insufficient** for streaming (consider bandwidth, connections, viewers/publishers, session counts, health).

## 3. Terraform and abstraction readiness

- Scaffolding created under `infrastructure/terraform/` (modules for network/kubernetes/streaming_node_pool/observability, env roots, provider placeholder).
- Interfaces/contracts align with `docs/live-infrastructure/CLOUD_PROVIDER_ABSTRACTION.md`.
- **No backend/state configured with credentials, no providers wired, no `plan/apply` against cloud.**

## 4. Integration points (future stages)

- NestJS `InfrastructureModule`/`AutoScalingModule` (Prompt 3+) to request capacity via provider-neutral DTOs.
- Secure provisioning worker/runner with isolated credentials and audit logging.
- Budget enforcement (`CostManagementModule`) and emergency suspension before any scale-out.
- Node registry/heartbeat APIs (control plane) to transition `provisioning → registering → healthy → draining → decommissioned`.

## 5. Prerequisites before enabling provisioning

- [ ] Approved provider(s), regions, and network/LB/UDP capabilities validated
- [ ] Remote Terraform state + locking and CI/change-control process
- [ ] Least-privilege cloud credentials in secure secret store (never in repo/frontend)
- [ ] Spending limits, alerts, max node/rate caps, and admin approvals configured
- [ ] Observability and tested capacity models in place
- [ ] Documented rollback/runbooks and failure handling

## 6. Safety statement

No automatic server creation, no cloud account connection, and no automatic spending are enabled or possible from the artifacts delivered in Prompt 2.
