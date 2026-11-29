# Docker and Local Infrastructure

**Consolidated from:** `docs/live-infrastructure/DOCKER_INFRASTRUCTURE.md`, `DOCKER_COMPOSE_GUIDE.md`, `KUBERNETES_ARCHITECTURE.md`, `KUBERNETES_DEPLOYMENT_GUIDE.md`, `MEDIAMTX_CONTAINER_CONFIGURATION.md` (see cross-links).  
**Date:** 2026-11-14 (foundation), consolidated 2026-11-27.  
**Status:** Foundation scaffolding. No cloud resources provisioned; container runtime build/deploy NOT TESTED.

## Table of Contents

1. [Overview](#overview)
2. [Root dev stack (docker-compose.yml)](#root-dev-stack)
3. [Infra stack (infrastructure/docker-compose.yml)](#infra-stack)
4. [Build / start / stop / logs](#build-start-stop-logs)
5. [Health checks](#health-checks)
6. [Volumes and networks](#volumes-and-networks)
7. [Dev vs prod](#dev-vs-prod)
8. [MediaMTX container (1.21.3)](#mediamtx-container)
9. [Kubernetes base and overlays](#kubernetes)
10. [Port reference](#port-reference)
11. [Current status vs planned](#current-status-vs-planned)

## Overview

Two compose stacks coexist. The root `docker-compose.yml` remains the primary local dev stack (backend, `postgres:16-alpine`, `redis:7-alpine`, `minio`). The additive `infrastructure/docker-compose.yml` provides an infra-oriented stack (backend built from infra Dockerfile, MediaMTX, optional coturn) on a separate network/volumes and does not duplicate data services.

## Root dev stack

Services: `backend`, `postgres:16-alpine`, `redis:7-alpine`, `minio`. Network: `tiknp-network`. Named volumes: `tiknp_postgres_data`, `tiknp_redis_data`, `tiknp_minio_data`. Host ports: 3001/5432/6379/9000/9001. Backend mounts source/dist/node_modules and runs `node dist/main` (compose override). Dockerfile: `backend/Dockerfile` (dev-oriented, `node:20-alpine`, `npm run start:dev`). Preserved unchanged.

## Infra stack

`infrastructure/docker-compose.yml` + optional `infrastructure/docker-compose.monitoring.yml`. Network: `tiknp-live-infra` (bridge, isolated). Volumes: `tiknp_mediamtx_recordings`, `tiknp_prometheus_data`, `tiknp_grafana_data`. Services: `backend` (infra image), `mediamtx`, optional `coturn` (profile `turn`), `prometheus`/`grafana` (overlay). Backend expects external Postgres/Redis/object storage via `DATABASE_URL`, `REDIS_*`, `STORAGE_*`. Never duplicate data services unintentionally.

## Build start stop logs

```powershell
# Validate
docker compose -f infrastructure/docker-compose.yml --env-file infrastructure/.env.example config --quiet
docker compose -f infrastructure/docker-compose.yml -f infrastructure/docker-compose.monitoring.yml --env-file infrastructure/.env.example config --quiet

# Build + start
docker compose -f infrastructure/docker-compose.yml --env-file infrastructure/.env.example up -d --build
docker compose -f infrastructure/docker-compose.yml -f infrastructure/docker-compose.monitoring.yml --env-file infrastructure/.env.example up -d --build
docker compose -f infrastructure/docker-compose.yml --env-file infrastructure/.env.example --profile turn up -d

# Stop (preserves volumes; NEVER use -v unless data loss intended)
docker compose -f infrastructure/docker-compose.yml -f infrastructure/docker-compose.monitoring.yml --env-file infrastructure/.env.example down
# docker compose ... down -v   # DANGEROUS

# Restart/rebuild one service
docker compose -f infrastructure/docker-compose.yml --env-file infrastructure/.env.example restart mediamtx
docker compose -f infrastructure/docker-compose.yml --env-file infrastructure/.env.example up -d --build backend

# Logs/status
docker compose -f infrastructure/docker-compose.yml --env-file infrastructure/.env.example logs -f --tail=200
docker compose -f infrastructure/docker-compose.yml --env-file infrastructure/.env.example logs -f mediamtx
docker compose -f infrastructure/docker-compose.yml --env-file infrastructure/.env.example ps
docker inspect --format "{{json .State.Health}}" tiknp-live-backend
docker inspect --format "{{json .State.Health}}" tiknp-mediamtx
```

## Health checks

- Backend: HTTP `/api/v1/health` (and `/api/v1/health/live`, `/ready`, `/streaming`).
- MediaMTX: API `:9997`.
- Prometheus: `/-/healthy`; Grafana: `/api/health`.
- Image tags pinned: `node:20.18.1-alpine3.21`, `alpine:3.21.3`, `bluenviron/mediamtx:v1.15.0` (foundation), `prom/prometheus:v2.55.1`, `grafana/grafana:11.3.0`, `coturn/coturn:4.6.3-alpine`. Hardening: non-root users (`app`, `mediamtx`), `no-new-privileges`, `init`, `tmpfs /tmp`, graceful stop periods. Secrets via env interpolation only.

## Volumes and networks

| Stack | Network | Volumes |
|---|---|---|
| Root | `tiknp-network` | `tiknp_postgres_data`, `tiknp_redis_data`, `tiknp_minio_data` |
| Infra | `tiknp-live-infra` | `tiknp_mediamtx_recordings`, `tiknp_prometheus_data`, `tiknp_grafana_data` |

`docker compose down` without `-v` preserves volumes. MediaMTX API/metrics (9997/9998) internal-only, not host-published by default.

## Dev vs prod

- Root compose: dev credentials/port exposures remain (unchanged, to be hardened separately).
- Infra compose: production-oriented multi-stage image (`npm ci`, build, prod deps only). Backend runs `node dist/main`.
- MediaMTX auth hooks, TURN credential integration, multi-node routing, CDN not implemented (future). No anonymous production publishing; control-plane auth integration deferred.
- PostgreSQL/Redis/MinIO not duplicated in infra stack; connect via env overrides.

## MediaMTX container

Foundation image `bluenviron/mediamtx:v1.15.0` (binaries copied into `alpine:3.21.3`), non-root `mediamtx`, config mounted at `/config/mediamtx.yml` (not baked). Config: API/metrics internal, WebRTC+HLS enabled, RTSP on, RTMP off, placeholder path policy `~^live/.+$`, no hardcoded public IPs/domains. Ports: 8889 (WebRTC HTTP signaling), 8189/UDP (ICE media), 8888 (HLS), 8554 (RTSP), 9997 (API, internal), 9998 (metrics, internal). WebRTC UDP and TURN cannot rely on HTTP-only ingress; production requires UDP-capable LB/firewall and correct `webrtcIPs`/ICE config. Note: `MEDIAMTX_CONTAINER_CONFIGURATION.md` is a separate source; pin version 1.21.3 referenced in task spec — reconcile with foundation v1.15.0 before deploy (unknown which is current; verify before release).

## Kubernetes

Manifests under `infrastructure/kubernetes/` (base + overlays dev/staging/production). Kustomize (Helm not required). Namespace `tiknp`. ServiceAccounts `tiknp-backend`, `tiknp-mediamtx` (`automountServiceAccountToken: false`). ConfigMaps `tiknp-backend-config`, `tiknp-mediamtx-config`. Secret `tiknp-backend-secrets` provisioned securely (example only). Deployments: `tiknp-backend` (replicas 2 base), `tiknp-mediamtx` (replicas 1). Services: backend `ClusterIP:3001`; MediaMTX public-ports `ClusterIP` + internal `ClusterIP`. NetworkPolicies baseline (requires enforcing CNI). Backend probes on `/api/v1/health`; MediaMTX probes against `:9997/v3/config/global/get`. MediaMTX ports 8888/8889/8189/8554/9997/9998. Recordings volume `emptyDir` in base (replace with PVC/object storage per env). Redis/Postgres/MinIO not deployed in base. Ingress/TLS, cert-manager, ExternalSecrets, PDB, HPA, ServiceMonitor, coturn, multi-region not implemented.

Render/apply:
```powershell
kubectl kustomize infrastructure/kubernetes/base
kubectl kustomize infrastructure/kubernetes/overlays/development
kubectl kustomize infrastructure/kubernetes/overlays/staging
kubectl kustomize infrastructure/kubernetes/overlays/production
# test cluster only:
kubectl apply -k infrastructure/kubernetes/overlays/development
kubectl -n tiknp get ns,sa,cm,deploy,svc,netpol,pods
kubectl -n tiknp rollout status deploy/dev-tiknp-backend
kubectl -n tiknp rollout status deploy/dev-tiknp-mediamtx
# port-forward dev
kubectl -n tiknp port-forward svc/dev-tiknp-backend 3001:3001
kubectl -n tiknp port-forward svc/dev-tiknp-mediamtx 8888:8888 8889:8889
# rollback
kubectl -n tiknp rollout undo deploy/<deployment-name>
```
Overlay `namePrefix` changes resource names (e.g. `dev-tiknp-backend`). WebRTC UDP (8189) and TURN generally require LB/NodePort with UDP or host networking; not exercisable via simple port-forward.

## Port reference

| Service | Port | Proto | Purpose |
|---|---|---|---|
| backend | 3001 | TCP | NestJS API `/api/v1` |
| mediamtx | 8889 | TCP | WebRTC HTTP signaling |
| mediamtx | 8189 | UDP | WebRTC ICE/UDP media |
| mediamtx | 8888 | TCP | HLS |
| mediamtx | 8554 | TCP | RTSP (optional/debug) |
| mediamtx | 9997 | TCP | Control API (internal, never public) |
| mediamtx | 9998 | TCP | Prometheus metrics (internal) |
| coturn | 3478 | TCP/UDP | STUN/TURN |
| prometheus | 9090 | TCP | Metrics UI/API |
| grafana | 3002→3000 | TCP | Dashboards |
| postgres | 5432 | TCP | Postgres |
| redis | 6379 | TCP | Redis |
| minio | 9000/9001 | TCP | S3 API / console |

## Current status vs planned

- Compose config validation PASS (infra, infra+monitoring, root). Runtime build/up and end-to-end health verification NOT TESTED.
- Kubernetes manifest rendering (`kustomize`) PASS (base/dev/staging/production). Cluster apply/functional deployment NOT TESTED.
- Cloud provisioning, ingress/TLS, secrets management, HPA, autoscaling NOT IMPLEMENTED (documented only).
- MediaMTX version pin reconciliation (v1.15.0 foundation vs 1.21.3 spec) unknown — verify before release.

## Cross-links

Siblings: `STORAGE_AND_MEDIA_PROCESSING.md`, `DEPLOYMENT_GUIDE.md`, `MONITORING_AND_OBSERVABILITY.md`, `SCALABILITY_AND_CAPACITY.md`. Related: `../live/LIVE_WEBRTC_AND_MEDIAMTX.md`, `../development/ENVIRONMENT_CONFIGURATION.md`.
