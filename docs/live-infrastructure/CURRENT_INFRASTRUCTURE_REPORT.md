# CURRENT_INFRASTRUCTURE_REPORT.md

**Project:** TikNP  
**Date:** 2026-11-14  
**Basis:** Actual repository inspection (Prompt 1). Runtime/cloud state outside this repo is not asserted.

## 1. Compute & application runtime

| Component | Current state | Evidence |
|---|---|---|
| Backend service | NestJS app, HTTP + Socket.IO, prefix `/api/v1`, port 3001 default | `backend/src/main.ts`, `backend/src/config/index.ts`, `docker-compose.yml` |
| Backend container image/build | Dev Dockerfile (`node:20-alpine`, `npm run start:dev`, source copied) | `backend/Dockerfile` |
| Frontend app | React/Vite SPA (`apps/user`), dev/build scripts; separate admin app exists in workspace | `apps/user/package.json`, root `package.json` |
| Process model | Single backend process assumptions in code paths (e.g. in-memory socket connection maps in messaging gateway) | `backend/src/messaging/messaging.gateway.ts` |
| Horizontal scaling support | Not implemented (no Socket.IO Redis adapter observed, no stateless session strategy documented) | code inspection |

## 2. Containers and local orchestration

| Item | Current state | Evidence |
|---|---|---|
| Docker Compose | Present (single file, dev-oriented) | `docker-compose.yml` |
| Services | `backend`, `postgres`, `redis`, `minio` | `docker-compose.yml` |
| Network | `tiknp-network` bridge | `docker-compose.yml` |
| Volumes | `tiknp_postgres_data`, `tiknp_redis_data`, `tiknp_minio_data` | `docker-compose.yml` |
| Backend runtime command (compose) | `node dist/main` with mounted `src/dist/node_modules` and config files | `docker-compose.yml` (overrides Dockerfile CMD) |
| Healthchecks | Backend HTTP `/api/v1/health`; Postgres `pg_isready`; Redis `PING`; MinIO `/minio/health/live` | `docker-compose.yml` |
| Kubernetes / Swarm / Nomad | Not present | repo scan |

## 3. Data stores

| Store | Current state | Evidence |
|---|---|---|
| PostgreSQL | 16-alpine in compose; TypeORM migrations on startup; `synchronize:false` | `docker-compose.yml`, `backend/src/app.module.ts` |
| Redis | 7-alpine, AOF, password-protected in compose; used for messaging presence/coordination and media-processing jobs | `docker-compose.yml`, `messaging.service.ts`, `media-processing.service.ts` |
| Object storage | MinIO (S3-compatible), console 9001, API 9000; bucket/CORS ensured by `StorageService` | `docker-compose.yml`, `backend/src/storage/storage.service.ts` |
| Backups/replication/HA | Not defined in repo | N/A |

## 4. Networking, ingress, and TLS

| Item | Current state | Evidence |
|---|---|---|
| Public ingress / reverse proxy | Not defined | no nginx/Caddy/traefik/ingress files |
| TLS termination / certificates | Not defined | no cert-manager/ACME/TLS configs |
| Service exposure (dev) | Host ports mapped: 3001, 5432, 6379, 9000, 9001 | `docker-compose.yml` |
| Private/public network segmentation | Not defined | single bridge network |
| UDP/WebRTC/TURN networking | Not defined | no coturn/MediaMTX services |

## 5. CI/CD and deployment automation

| Item | Current state | Evidence |
|---|---|---|
| CI workflows | None found in repo | no `.github/workflows` (outside node_modules) |
| CD / GitOps / deployment pipelines | Not defined | repo scan |
| IaC (Terraform/CloudFormation/Pulumi) | Not present | repo scan |
| Environment promotion (dev/staging/prod) | Not codified as separate infra stacks | compose + `.env.example` only |

## 6. Observability and operations

| Item | Current state | Evidence |
|---|---|---|
| Metrics collection | Not implemented (no Prometheus exporters/scrape configs in repo) | repo scan |
| Dashboards | Not implemented (no Grafana provisioning) | repo scan |
| Alerting | Not implemented (no Alertmanager) | repo scan |
| Centralized logging | Not defined (Nest default logging; no ELK/Loki/vector configs) | code/config scan |
| Tracing | Not defined | repo scan |

## 7. Security and secrets posture (in-repo)

| Item | Current state | Evidence |
|---|---|---|
| Auth | JWT access/refresh, Passport strategy/guard | `backend/src/auth/**` |
| Secrets management | Env vars and compose-embedded dev credentials; no vault/KMS/external-secrets integration | `.env.example`, `docker-compose.yml` |
| CORS | Configurable origins, credentials enabled | `backend/src/main.ts`, config |
| Input validation | Global Nest `ValidationPipe` with whitelist/forbid/transform | `backend/src/main.ts` |
| Rate limiting / WAF / network policies | Not evident in repo | scan |

## 8. Streaming and real-time infrastructure

| Item | Current state | Evidence |
|---|---|---|
| MediaMTX | Absent from repo and compose | scan, `docs/live-removal/*` |
| coturn/STUN/TURN | Absent | scan |
| WebRTC/HLS delivery stack | Absent | frontend/backend scans |
| CDN integration | Absent | scan |
| Existing realtime | Socket.IO `/chat` for messaging/presence/sidebar updates | `messaging.gateway.ts`, frontend socket usage |
| LIVE control/streaming entities & APIs | Absent in source (removed); migration history remains | migrations/entities/controllers/modules inventory |

## 9. Gaps vs target LIVE platform (summary)

- No distributed streaming plane (MediaMTX origins/replicas, TURN, HLS packaging/CDN).
- No Kubernetes/Terraform/cloud abstraction or autoscaling controllers.
- No observability plane (Prometheus/Grafana/Alertmanager/logging).
- No stream authorization/publish-view token services or node registry/capacity/routing.
- No dev/staging/prod infra separation, TLS/ingress, or hardened production images/pipelines.
- Existing realtime is messaging-centric and not designed for multi-node LIVE fanout/capacity coordination.

## 10. Verification notes

- Runtime status of any external servers, cloud accounts, or previously deployed MediaMTX instances cannot be confirmed from repository contents alone.
- `apps/user/dist`, `backend/dist`, and historical docs may not reflect current source; treat as non-authoritative unless rebuilt from source.
