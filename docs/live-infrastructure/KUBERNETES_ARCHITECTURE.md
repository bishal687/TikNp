# KUBERNETES_ARCHITECTURE.md

**Prompt:** 2 — Kubernetes foundation (manifests, not deployed)  
**Date:** 2026-11-14

## 1. Structure

```
infrastructure/kubernetes/
  base/
    namespace.yaml
    service-account.yaml
    configmap.yaml
    backend-deployment.yaml
    backend-service.yaml
    mediamtx-deployment.yaml
    mediamtx-service.yaml
    network-policy.yaml
    secrets.example.yaml          # documentation/example only
    kustomization.yaml
  overlays/
    development/ (kustomization + README)
    staging/ (kustomization)
    production/ (kustomization + README)
```

Kustomize chosen for low complexity and clear env overlays; Helm not required at this stage.

## 2. Base resources

| Resource | Purpose |
|---|---|
| Namespace `tiknp` | Dedicated namespace, labeled `app.kubernetes.io/part-of=tiknp-live` |
| ServiceAccounts | `tiknp-backend`, `tiknp-mediamtx` (`automountServiceAccountToken: false`) |
| ConfigMaps | `tiknp-backend-config` (non-secret env), `tiknp-mediamtx-config` (mounted `mediamtx.yml`) |
| Secret (reference) | `tiknp-backend-secrets` expected via env-specific secure provisioning (see `secrets.example.yaml`) |
| Deployments | `tiknp-backend` (control/API), `tiknp-mediamtx` (streaming node foundation) |
| Services | Backend `ClusterIP:3001`; MediaMTX public-ports `ClusterIP` + internal `ClusterIP` for API/metrics |
| NetworkPolicies | Baseline ingress/egress for backend and MediaMTX pods (requires enforcing CNI) |

## 3. Workload configuration

### Backend
- Replicas: 2 (base), rolling updates, requests/limits set, `runAsNonRoot`, `seccomp RuntimeDefault`, drop capabilities, `no-new-privileges` implied via container securityContext, startup/liveness/readiness probes on `/api/v1/health`.
- Graceful termination: 30s; tmp volume mounted.

### MediaMTX
- Replicas: 1 (foundation; multi-node/stateful patterns deferred), rolling update tuned conservatively, probes against internal API `:9997/v3/config/global/get`.
- Ports: 8888/TCP, 8889/TCP, 8189/UDP, 8554/TCP, 9997/TCP, 9998/TCP.
- Resources sized for streaming baseline; **must be tuned from measurements**. No privileged mode.
- Recordings volume: `emptyDir` in base (replace with PVC/object storage strategy per environment).

## 4. Networking model (K8s)

- **ClusterIP services** provided for in-cluster routing. **WebRTC media (UDP 8189) and TURN** cannot rely on HTTP-only ingress; production exposure requires UDP-capable LoadBalancer/services, gateway/firewall rules, and correct `webrtcIPs`/ICE config.
- **Internal APIs/metrics** isolated to `tiknp-mediamtx-internal`; never exposed publicly.
- **NetworkPolicies:** baseline allow rules scoped to namespace selectors/ports; overlays/environments must refine for ingress controllers, Prometheus scraping namespaces, DNS, and external dependencies.

## 5. Environment overlays

| Overlay | Intent |
|---|---|
| `development` | Single replicas, reduced backend requests, local cluster/port-forward usage |
| `staging` | Moderate replicas, placeholders for HPA/PDB/ingress/node selectors |
| `production` | Higher backend replicas/limits, production CORS placeholder; requires secrets mgmt, TLS ingress, UDP LB, observability, PDB/HPA/custom metrics, node pools |

## 6. Scaling foundation (pods vs nodes)

- **Pod scaling:** Deployments support replica adjustment; HPA (CPU/memory + custom metrics) to be added in later stages. CPU alone is insufficient for streaming.
- **Node/VM provisioning:** requires compatible autoscaler (Karpenter or Cluster Autoscaler) and cloud integration (Terraform/provider) — **documented only, not implemented**. No automatic scale-down that can terminate active LIVE sessions.

## 7. Not implemented in-cluster

- Redis/PostgreSQL/MinIO manifests (reuse existing managed/data services or add separately with explicit approval; avoid duplication).
- Ingress/TLS, cert-manager, ExternalSecrets, PodDisruptionBudgets, HPA, ServiceMonitor/PodMonitor CRDs, coturn manifests, multi-region/node-pool taints/affinity.

## 8. Validation

- `kubectl kustomize infrastructure/kubernetes/base|overlays/*` → **PASS** (all). No cluster apply performed (**NOT TESTED** for deployment).
