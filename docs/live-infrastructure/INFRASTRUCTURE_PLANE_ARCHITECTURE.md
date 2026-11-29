# INFRASTRUCTURE_PLANE_ARCHITECTURE.md

**Layer:** Infrastructure Plane  
**Technology:** Kubernetes + Terraform + Karpenter or Cluster Autoscaler (+ cloud provider APIs, load balancing)  
**Date:** 2026-11-14  
**Status:** Design (Prompt 1). No IaC/Kubernetes/cloud automation present in repository.

## 1. Responsibilities

- **Repeatable provisioning:** define and manage cloud/network/cluster resources via Terraform modules (plan/apply workflows gated by approval and environment).
- **Container orchestration:** run control-plane and streaming-plane workloads on Kubernetes with isolation by namespace, node pool, and network policy.
- **Workload scaling:** scale pods/replicas via HPA (and/or custom controllers) based on CPU/memory and **custom metrics** (viewers, connections, bandwidth, queue/capacity signals).
- **Node autoscaling:** provision/remove cloud nodes via Karpenter or Cluster Autoscaler in response to unschedulable pods/capacity demand and safe consolidation policies.
- **Traffic management:** provision/configure load balancers, ingress, DNS, and (where applicable) UDP-aware exposure for WebRTC/TURN; integrate CDN endpoints for HLS delivery.
- **Configuration & secrets:** manage environment-specific manifests/overlays, Kubernetes secrets/external secret integration, and controlled rollout strategies.

## 2. Environment model

| Environment | Purpose | Characteristics |
|---|---|---|
| **Development** | Local integration | Docker Compose baseline today; optional local k8s (kind/minikube) for manifest parity; no paid cloud resources |
| **Staging** | Pre-production validation | Cloud-backed or dedicated cluster, production-like topology at reduced scale, full observability, budget caps, load/synthetic tests |
| **Production** | Live traffic | Hardened clusters, HA where supported, strict RBAC/network policies, audited changes, rollback-ready deployments |

Separate Terraform state/workspaces (or equivalent) and Kubernetes clusters/namespaces per environment; no shared credentials across prod/non-prod.

## 3. Kubernetes logical layout

```mermaid
flowchart TB
  subgraph Cluster[Kubernetes Cluster (per env)]
    subgraph NSC[namespace: live-control]
      CP[NestJS Control Plane Deployments]
      CPHPA[HPA / custom scaling]
    end
    subgraph NSS[namespace: live-streaming]
      OR[MediaMTX Origin StatefulSet/Deployment]
      WR[MediaMTX WebRTC Pool]
      HL[HLS/Edge Pool]
      CT[coturn Deployment/DaemonSet as required]
    end
    subgraph NSD[namespace: live-data-ops]
      PJ[Jobs/CronJobs: migrations, maintenance]
    end
    subgraph NSO[namespace: observability]
      PR[Prometheus]
      GR[Grafana]
      AL[Alertmanager]
      LG[Logging agents]
    end
    ING[Ingress / L4-L7 LB Services]
    NP[NetworkPolicies]
    SEC[Secrets / ExternalSecrets]
  end

  ING --> CP
  ING --> OR
  ING --> WR
  ING --> HL
  CP --> OR
  CP --> WR
  CP --> HL
```

- **Node pools:** separate pools/taints/tolerations for control workloads, streaming origins, WebRTC/TURN-heavy nodes (UDP/network optimized), and observability to reduce noisy-neighbor risk.
- **Scheduling:** affinity/anti-affinity for origins and critical components; pod disruption budgets to protect availability during voluntary disruptions.
- **Storage:** ephemeral/local storage for segments/caches where appropriate; persistent volumes only when justified and backed up (per design).

## 4. Terraform and IaC structure (target)

Proposed repository layout (to be created in approved stage, not created now):

```text
infra/
  terraform/
    modules/
      network/        # VPC/VNet/subnets/firewalls/LB primitives (abstracted)
      kubernetes/     # cluster + node pools
      node_pool/      # streaming/control pool definitions
      dns_tls/        # records/cert integration hooks
      observability/  # managed or self-hosted primitives as selected
    providers/
      <provider>/     # provider-specific implementations behind common interfaces
    envs/
      dev/
      staging/
      prod/
  kubernetes/
    base/
    overlays/
      dev/
      staging/
      prod/
```

- **Provider abstraction:** modules expose consistent inputs/outputs (capacity, networking, tags/labels, cost metadata) so control-plane `InfrastructureModule` can target a common contract.
- **State & locking:** remote state with locking per environment; no local-only state for shared envs.
- **Change control:** `plan` review required; applies restricted by environment and approval; drift detection as operational practice.

## 5. Autoscaling integration

| Mechanism | Scope | Signals (examples) | Notes |
|---|---|---|---|
| **HPA** | Pods (control, streaming pools) | CPU/memory + custom metrics (active viewers, connections, bitrate, request rate) | Requires metrics adapter (Prometheus Adapter/custom) |
| **Karpenter / Cluster Autoscaler** | Nodes | Pending pods, pool constraints, consolidation opportunities | Configure per node pool; respect max nodes/spend policies enforced by control plane gates |
| **Vertical tuning** | Requests/limits, instance types | Profiling and load-test evidence | Avoid CPU-only decisions |

**Coordination:** control-plane scaling decisions must consider spend limits and node health before requesting capacity; infra plane executes approved, policy-compliant changes.

## 6. Networking and exposure

- **Ingress/L7:** HTTPS APIs, HLS endpoints (as applicable), dashboards (admin-restricted).
- **L4/UDP:** WebRTC media and TURN ports/port ranges exposed via appropriate load balancer/service types per provider capabilities.
- **Egress:** controlled egress for package registries, provider APIs (provisioning), and CDN/origin communication; deny-by-default policies where feasible.
- **DNS/TLS:** automated certificate management in staging/prod; environment-specific domains.

## 7. Safety, rollback, and operations

- **Blue/green or canary** rollouts for control plane and stateless components; careful orchestration for stateful/streaming nodes (drain-first).
- **PodDisruptionBudgets, readiness/liveness/startup probes** tuned for MediaMTX and coturn behaviors.
- **Immutable/versioned images** for production; dev Dockerfile/process replaced by hardened build pipelines in later stages.
- **Disaster recovery hooks:** etcd/cluster backup considerations (managed or self-managed), Terraform state backup, documented restore procedures (validated in Stage 8).

## 8. Cost and governance controls (infra alignment)

- Enforce cluster/node pool quotas and max sizes aligned with control-plane budgets.
- Tag/label all provisioned resources for cost attribution (per env/role/region/streaming pool).
- Automatic scale-down only after drain verification and routing removal; record events for audit.
- **Provisioning disabled by default** until credentials, budgets, and explicit approval are in place.

## 9. Current repository status

- **Implemented:** none (no `infra/`, no Kubernetes manifests, no Terraform).
- **Existing baseline:** `docker-compose.yml` for local dev services only; not representative of production infrastructure plane.
- **Next-step dependency:** Stage 1 (approved) to introduce Docker/K8s/Terraform scaffolding and environment documentation without paid resource creation.
