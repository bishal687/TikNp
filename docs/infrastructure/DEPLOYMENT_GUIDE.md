# Deployment Guide

**Consolidated from:** `docs/live-infrastructure/CLOUD_PROVISIONING_READINESS.md`, `CLOUD_PROVIDER_ABSTRACTION.md`, `INFRASTRUCTURE_PLANE_ARCHITECTURE.md`, `PROMPT_1_COMPLETION_REPORT.md`, `PROMPT_2_COMPLETION_REPORT.md`, `docs/architecture/INDEPENDENT_DEPLOYMENT_GUIDE.md`, `infrastructure/terraform/README.md`, k8s overlays READMEs.  
**Date:** consolidated 2026-11-27.  
**Status:** Scaffolding only. k8s apply and terraform apply NOT TESTED / not executed.

## Table of Contents

1. [Build and deploy separate apps](#build-deploy)
2. [Kubernetes deploy](#k8s-deploy)
3. [Terraform (scaffolding only)](#terraform)
4. [Cloud provisioning readiness](#cloud-readiness)
5. [Provider abstraction](#provider-abstraction)
6. [Safety gates](#safety-gates)
7. [Current status vs planned](#current-status-vs-planned)

## Build and deploy separate apps

Frontend and backend built/deployed independently (`dist/` outputs). Backend image from `infrastructure/docker/backend/Dockerfile` (multi-stage, `npm ci`, build, runtime prod deps only, non-root `app`, healthcheck, `node dist/main`). Build context = repo root. Root `backend/Dockerfile` remains dev-oriented. Independent deployment guide: `docs/architecture/INDEPENDENT_DEPLOYMENT_GUIDE.md`. No cloud deployment performed.

## Kubernetes deploy

Render first, then apply only on a test cluster:
```powershell
kubectl kustomize infrastructure/kubernetes/base
kubectl kustomize infrastructure/kubernetes/overlays/development
kubectl kustomize infrastructure/kubernetes/overlays/staging
kubectl kustomize infrastructure/kubernetes/overlays/production
# test cluster only:
kubectl apply -k infrastructure/kubernetes/overlays/development
kubectl -n tiknp rollout status deploy/dev-tiknp-backend
kubectl -n tiknp rollout status deploy/dev-tiknp-mediamtx
```
Cluster apply/functional deployment: NOT TESTED. Overlays: development (single replicas, reduced requests, port-forward), staging (moderate replicas, placeholders for HPA/PDB/ingress/node selectors), production (higher replicas/limits, production CORS placeholder; requires secrets mgmt, TLS ingress, UDP LB, observability, PDB/HPA/custom metrics, node pools). Secrets must be provisioned securely before apply; `secrets.example.yaml` is example only — never apply real secrets from git.

## Terraform (scaffolding only)

`infrastructure/terraform/` is scaffolding only — no applies. `providers/example/README.md` documents provider setup. State backend, modules, and resource definitions exist as templates. Safety gates: no `terraform apply` without explicit approval; validate/plan only:
```powershell
terraform -chdir=infrastructure/terraform fmt -check
terraform -chdir=infrastructure/terraform validate
terraform -chdir=infrastructure/terraform plan
```
No cloud resources provisioned. Cost/infra values are estimates.

## Cloud provisioning readiness

Workflow (from `CLOUD_PROVISIONING_READINESS.md`): validate config → render manifests → plan terraform → provision (manual, approved) → deploy (test cluster) → verify health. Readiness checklist: secrets management, TLS/ingress, UDP load balancer, observability, backups, rollback. Current: scaffolding complete; provisioning NOT executed.

## Provider abstraction

Supports Hetzner, DigitalOcean, AWS, GCP, Azure via abstraction layer (`CLOUD_PROVIDER_ABSTRACTION.md`). Provider selection affects compute/network/storage costs and managed services. Terraform provider modules are templates; switching providers requires updating variables and network/storage assumptions. No provider-specific resources provisioned.

## Safety gates

- Never run `terraform apply` or `kubectl apply` to production without explicit approval and tested rollback.
- Never commit real secrets; use secure provisioning (ExternalSecrets/vault) — not implemented.
- Never scale down/drain MediaMTX nodes with active LIVE sessions (future control-plane enforcement).
- DB migrations run on startup (current app config); plan carefully for multi-replica rollouts.
- Preserve data volumes: never `down -v` unless data loss intended.

## Current status vs planned

- Build artifacts and infra Dockerfiles: created (Prompt 2).
- Kubernetes manifests: render PASS; apply NOT TESTED.
- Terraform: scaffolding only; no applies.
- Cloud provisioning: not executed.
- Provider abstraction: documented; no resources provisioned.
- Ingress/TLS/cert-manager/ExternalSecrets/PDB/HPA/ServiceMonitor: not implemented.
- 100k concurrency target: NOT TESTED (see `SCALABILITY_AND_CAPACITY.md`).

## Cross-links

Siblings: `DOCKER_AND_LOCAL_INFRASTRUCTURE.md`, `STORAGE_AND_MEDIA_PROCESSING.md`, `MONITORING_AND_OBSERVABILITY.md`, `SCALABILITY_AND_CAPACITY.md`. Related: `../live/LIVE_WEBRTC_AND_MEDIAMTX.md`, `../development/ENVIRONMENT_CONFIGURATION.md`.
