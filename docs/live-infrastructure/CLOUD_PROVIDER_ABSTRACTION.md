# CLOUD_PROVIDER_ABSTRACTION.md

**Date:** 2026-11-14  
**Status:** Design (Prompt 1). No cloud providers integrated, no credentials stored, no resources provisioned.

## 1. Goals

- Enable dynamic infrastructure provisioning for streaming/control workloads without coupling core LIVE logic to a single vendor.
- Support multiple providers over time (subject to capability validation) while keeping a stable internal contract.
- Enforce safety: provisioning disabled by default, spend limits/approvals required, auditable operations, no secrets in frontend.

## 2. Provider evaluation (high-level, non-exhaustive)

| Provider | Potential strengths | Considerations / risks (must validate) |
|---|---|---|
| **Hetzner Cloud** | Cost-efficient compute/bandwidth in supported regions | Regional footprint, managed K8s/LB/UDP features, API quotas, autoscaler ecosystem fit |
| **DigitalOcean** | Simple APIs, managed K8s options | Network/LB UDP/TURN suitability, bandwidth pricing, node type availability |
| **AWS** | Broad services (EKS, EC2, NLB, autoscaling, global networking) | Complexity/cost, IAM/security configuration burden, egress pricing |
| **Google Cloud** | GKE, networking, global LB options | UDP/WebRTC exposure patterns, cost model, regional availability |
| **Azure** | AKS and enterprise integrations | LB/UDP capabilities, operational complexity, cost variability |

**Non-assumption:** networking models, UDP load balancing, autoscaler integrations (Karpenter vs CA), bandwidth accounting, and managed Kubernetes features differ by provider and region; all must be verified during implementation/testing.

## 3. Abstraction layers

1. **Infrastructure contract (control plane):** provider-neutral requests/results (desired capacity, region, role/pool, constraints, cost estimates, status).
2. **Provisioning adapter (infrastructure module/service):** translates contracts to provider-specific Terraform variables/modules and/or API calls executed in a secure worker context.
3. **IaC modules:** per-provider implementations conforming to common module interfaces/outputs (IDs, endpoints metadata references, tags, capacity attributes).
4. **Credential & identity boundary:** provider credentials/roles stored in secrets manager/K8s secrets (staging/prod), accessed only by authorized infra components; never exposed to clients.

## 4. Proposed interfaces (conceptual)

> Interface names/signatures are illustrative; final forms must align with existing NestJS/TypeScript conventions and security review.

### 4.1 CloudProvider (capability & metadata)
```ts
interface CloudProvider {
  readonly id: string; // e.g. 'hetzner' | 'do' | 'aws' | 'gcp' | 'azure'
  getCapabilities(): Promise<ProviderCapabilities>;
  getRegions(): Promise<RegionInfo[]>;
  estimateCost(input: CostEstimateRequest): Promise<CostEstimateResult>;
  validateCredentials(): Promise<CredentialValidationResult>; // no secret material returned
}
```

### 4.2 ServerProvisioning (lifecycle)
```ts
interface ServerProvisioning {
  provisionServer(req: ProvisionServerRequest): Promise<ProvisionServerAccepted>;
  getProvisioningStatus(req: ProvisioningStatusRequest): Promise<ProvisioningStatusResult>;
  deprovisionServer(req: DeprovisionServerRequest): Promise<DeprovisionAccepted>;
  listServers(req: ListServersRequest): Promise<ServerInventoryPage>;
}
```

### 4.3 ServerHealth (infra-level signals)
```ts
interface ServerHealth {
  getServerHealth(req: ServerHealthRequest): Promise<ServerHealthResult>;
  listUnhealthyServers(req: ListUnhealthyServersRequest): Promise<ServerHealthResult[]>;
}
```

### 4.4 NetworkConfiguration (provider-managed networking hooks)
```ts
interface NetworkConfiguration {
  ensureNodeNetworking(req: EnsureNodeNetworkingRequest): Promise<NetworkConfigurationResult>;
  ensureLoadBalancing(req: EnsureLoadBalancingRequest): Promise<LoadBalancingResult>;
  getNetworkingReadiness(req: NetworkingReadinessRequest): Promise<NetworkingReadinessResult>;
}
```

### 4.5 ResourceCost (inventory & attribution)
```ts
interface ResourceCost {
  getResourceCostSnapshot(req: ResourceCostSnapshotRequest): Promise<ResourceCostSnapshot>;
  listBillableResources(req: ListBillableResourcesRequest): Promise<BillableResource[]>;
}
```

### 4.6 CredentialManagement (references only, no secret values)
```ts
interface CredentialManagement {
  getCredentialRef(req: GetCredentialRefRequest): Promise<CredentialRef>; // pointer/id only
  rotateCredentialRef(req: RotateCredentialRefRequest): Promise<CredentialRef>;
  revokeCredentialRef(req: RevokeCredentialRefRequest): Promise<void>;
}
```

## 5. Proposed DTOs (conceptual)

### 5.1 Common
- `ProviderCapabilities { supportsKubernetes, supportsUdpLoadBalancing, supportsAutoscalerIntegration, supportedInstanceFamilies[], maxNodesPerRegion?, notes[] }`
- `RegionInfo { providerId, regionId, displayName, available: boolean, zones?: string[] }`
- `CredentialRef { providerId, refId, type: 'k8s_secret'|'external_secret'|'vault_path'|'iam_role', scope: 'staging'|'prod', createdAt }` (never includes secret bytes)

### 5.2 Provisioning
- `ProvisionServerRequest { requestId, providerId, regionId, poolRole: 'control'|'origin'|'webrtc'|'hls'|'turn'|'observability', instanceProfile, minCapacityHints?, labels/tags, networkProfileRef, budgetContext: { budgetId?, maxHourlyCost?, currency }, dryRun: boolean }`
- `ProvisionServerAccepted { requestId, providerResourceId?, operationId, status: 'accepted'|'pending'|'rejected', reason? }`
- `ProvisioningStatusResult { operationId, status: 'pending'|'running'|'succeeded'|'failed'|'cancelled', providerResourceId?, nodeNameHint?, failureCode?, message? }`
- `DeprovisionServerRequest { requestId, providerId, providerResourceId, drainVerified: boolean, reason }`
- `DeprovisionAccepted { requestId, status: 'accepted'|'rejected', reason? }`

### 5.3 Health & networking
- `ServerHealthRequest { providerId, providerResourceId }`
- `ServerHealthResult { providerResourceId, state: 'healthy'|'unhealthy'|'unknown'|'terminated', observedAt, signals?: Record<string, number|string|boolean> }`
- `EnsureNodeNetworkingRequest { providerId, regionId, poolRole, ports: PortRule[], firewallPolicyRef }`
- `EnsureLoadBalancingRequest { providerId, regionId, exposure: 'api'|'hls'|'webrtc'|'turn', backendTargetRef, healthCheckRef }`

### 5.4 Cost
- `CostEstimateRequest { providerId, regionId, resources: ResourceSpec[], durationHours, bandwidthGbEstimate?, cdnGbEstimate? }`
- `CostEstimateResult { currency, estimatedTotal, breakdown: CostLineItem[], confidence: 'low'|'medium'|'high', assumptions[] }`
- `ResourceCostSnapshot { providerId, periodStart, periodEnd, currency, total, breakdown: CostLineItem[], source: 'provider_api'|'internal_model' }`

## 6. Control-plane integration

- `InfrastructureModule` depends on interfaces, not concrete providers; provider selection/config is environment-scoped and admin-controlled.
- All provisioning/deprovision actions must pass: **policy check → spend/budget check → approval gate (as configured) → idempotent execution → event recording**.
- `ScalingEvent` and `InfrastructureResource` records in PostgreSQL capture requests, outcomes, timing, and operator/system actor (auditable).
- Emergency kill-switch: disable automated provisioning globally/per-environment.

## 7. Terraform alignment

- One module contract per resource domain (network, cluster, node pool, LB/DNS hooks) with provider-specific implementations.
- Outputs mapped to control-plane inventory fields (resource IDs, region, pool role, labels/tags) without exposing sensitive endpoints publicly.
- Dry-run/plan workflows supported; applies require explicit approval and environment targeting.

## 8. Security and compliance requirements

- Credentials: least-privilege IAM/service principals; short-lived tokens where possible; rotation procedures documented.
- No provider secrets in source control, CI logs, frontend bundles, or general application logs.
- Network egress from provisioning workers restricted to required provider APIs/endpoints.
- All infra mutations audited (who/what/when/why/request IDs).

## 9. Open decisions (to resolve in later stages)

- Initial provider/region shortlist and managed vs self-managed Kubernetes choice.
- Karpenter vs Cluster Autoscaler per provider/cluster type.
- CDN vendor integration strategy and how CDN costs/metrics are ingested.
- Billing data source of truth (provider billing APIs vs estimates) for `CostManagementModule`.

## 10. Current repository status

- No provider SDKs, Terraform, or credential handling implemented. This document defines the target abstraction only.
