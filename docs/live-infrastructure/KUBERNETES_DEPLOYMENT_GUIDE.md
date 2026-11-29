# KUBERNETES_DEPLOYMENT_GUIDE.md

**Status:** Foundation manifests validated with `kubectl kustomize`. **No cluster deployment executed in Prompt 2.**

## 1. Prerequisites

- `kubectl` (client) and access to a target cluster (dev: kind/minikube recommended for validation).
- Container registry/reachable images for `tiknp-backend:infra-foundation` and `tiknp-mediamtx:1.15.0-foundation` (or updated tags).
- A CNI that enforces NetworkPolicy if policies are expected to take effect.
- **Secrets provisioned securely** before applying workloads that reference `tiknp-backend-secrets` (see `infrastructure/kubernetes/base/secrets.example.yaml` — example only, do not apply real secrets from git).

## 2. Render and review

```powershell
# Base
kubectl kustomize infrastructure/kubernetes/base

# Overlays
kubectl kustomize infrastructure/kubernetes/overlays/development
kubectl kustomize infrastructure/kubernetes/overlays/staging
kubectl kustomize infrastructure/kubernetes/overlays/production
```

Review rendered output for image tags, domains, CORS, storage, and secret references per environment.

## 3. Apply (test cluster only, when ready)

```powershell
# Example: development overlay
kubectl apply -k infrastructure/kubernetes/overlays/development

# Verify
kubectl -n tiknp get ns,sa,cm,deploy,svc,netpol,pods
kubectl -n tiknp rollout status deploy/dev-tiknp-backend
kubectl -n tiknp rollout status deploy/dev-tiknp-mediamtx
```

> Note: overlay `namePrefix` changes resource names (e.g. `dev-tiknp-backend`). Adjust secret/config references and selectors consistently if customizing.

## 4. Local access patterns (dev)

```powershell
# Backend API
kubectl -n tiknp port-forward svc/dev-tiknp-backend 3001:3001

# MediaMTX HLS/WebRTC HTTP (TCP only via port-forward; UDP ICE requires special handling)
kubectl -n tiknp port-forward svc/dev-tiknp-mediamtx 8888:8888 8889:8889
```

**WebRTC UDP (8189) and TURN** generally require LoadBalancer/NodePort with UDP support or host networking strategies — not fully exercisable via simple port-forward. Documented in `STREAMING_NETWORK_REQUIREMENTS.md`.

## 5. Persistent storage considerations

| Component | Base behavior | Production recommendation |
|---|---|---|
| PostgreSQL | Not deployed in base | Use existing managed DB/service; no replacement/duplication without plan |
| Redis | Not deployed in base | Existing managed/service or dedicated StatefulSet with persistence (separate decision) |
| Object storage (MinIO/S3) | Not deployed in base | Managed S3-compatible storage; configure credentials via secrets |
| MediaMTX recordings/cache | `emptyDir` | PVC, object storage, or stateless edge strategy depending on design; evaluate durability needs |
| Prometheus/Grafana | Not in K8s base | Stateful PVCs, retention policies, backup/restore |

## 6. Rollback and safe operations

```powershell
kubectl -n tiknp rollout undo deploy/<deployment-name>
kubectl -n tiknp rollout history deploy/<deployment-name>
```

- Do not scale down or drain MediaMTX nodes with active LIVE sessions (future control-plane enforcement).
- Coordinate DB migrations with application rollouts (migrations run on startup per current app config; plan carefully for multi-replica).

## 7. Validation results (Prompt 2)

- Manifest rendering (`kustomize`): **PASS** (base/dev/staging/production).
- Cluster apply/functional deployment: **NOT TESTED** (no target cluster deployment performed).
