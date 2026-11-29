# Environment Configuration

## Table of Contents
1. [Overview](#overview)
2. [Environment Variable Matrix](#environment-variable-matrix)
3. [Dev vs Prod Separation](#dev-vs-prod-separation)
4. [Secrets Policy](#secrets-policy)
5. [Configuration Sources](#configuration-sources)
6. [Current Status vs Planned](#current-status-vs-planned)
7. [Cross-References](#cross-references)

---

## Overview

TikNP uses environment variables for all runtime configuration across three deployment tiers: local development, staging, and production. This document consolidates variables from root `.env.example`, `backend/.env.example`, Docker Compose, and the live infrastructure configuration.

**Date of live-infrastructure source:** 2026-11-14

---

## Environment Variable Matrix

### Core Application

| Variable | Required | Dev Default | Description |
|----------|----------|-------------|-------------|
| `NODE_ENV` | No | `development` | Application environment |
| `PORT` | No | `3001` | Server port |
| `API_PREFIX` | No | `api/v1` | API route prefix |

### Database

| Variable | Required | Dev Default | Description |
|----------|----------|-------------|-------------|
| `DATABASE_URL` | **Yes** | `postgresql://tiknp:tiknp@localhost:5432/tiknp` | PostgreSQL connection string (TypeORM) |

> **Note:** The `pgcrypto` extension must be enabled in the database (`CREATE EXTENSION IF NOT EXISTS pgcrypto;`) for `gen_random_uuid()` used in entity defaults.

### Redis

| Variable | Required | Dev Default | Description |
|----------|----------|-------------|-------------|
| `REDIS_HOST` | No | `localhost` | Redis host |
| `REDIS_PORT` | No | `6379` | Redis port |
| `REDIS_PASSWORD` | No | *(empty)* | Redis password (configured via `--requirepass` in Docker) |

### Authentication (JWT)

| Variable | Required | Dev Default | Description |
|----------|----------|-------------|-------------|
| `JWT_ACCESS_SECRET` | **Yes** | `change-in-production` | JWT access token signing secret |
| `JWT_ACCESS_EXPIRES_IN` | No | `15m` | Access token expiration |
| `JWT_REFRESH_SECRET` | **Yes** | `change-in-production` | JWT refresh token signing secret |
| `JWT_REFRESH_EXPIRES_IN` | No | `7d` | Refresh token expiration |

> **Critical:** The dev defaults (`change-in-production`, `fallback-secret`, `fallback-refresh-secret`) are **insecure placeholders**. They must be replaced before any non-development use. Backend code in `auth.service.ts` and `auth.module.ts` falls back to these values in development but throws in production/staging if unset or default.

### CORS

| Variable | Required | Dev Default | Description |
|----------|----------|-------------|-------------|
| `CORS_ORIGINS` | No | `http://localhost:5173` | Comma-separated allowed origins |

### Storage (S3/MinIO)

| Variable | Required | Dev Default | Description |
|----------|----------|-------------|-------------|
| `STORAGE_ENDPOINT` | No | `http://localhost:9000` | Backend-to-S3-compatible endpoint |
| `STORAGE_PUBLIC_ENDPOINT` | No | Same as `STORAGE_ENDPOINT` | Browser-reachable endpoint for presigned upload and media URLs |
| `STORAGE_BUCKET` | No | `tiknp` | Bucket name |
| `STORAGE_ACCESS_KEY` | No | `minioadmin` | Access key (MinIO default) |
| `STORAGE_SECRET_KEY` | No | `minioadmin` | Secret key (MinIO default) |
| `STORAGE_REGION` | No | `us-east-1` | Region (required by AWS SDK) |

### MediaMTX (Live Streaming)

| Variable | Required | Dev Default | Description |
|----------|----------|-------------|-------------|
| `MEDIAMTX_API_URL` | No | `http://localhost:8889` | MediaMTX control API |
| `MEDIAMTX_RTSP_URL` | No | `rtsp://localhost:8554` | RTSP ingest URL |
| `MEDIAMTX_WHIP_URL` | No | `http://localhost:8889/whip` | WHIP endpoint |
| `MEDIAMTX_WHEP_URL` | No | `http://localhost:8889/whep` | WHEP endpoint |

### Payment Integrations

| Variable | Required | Dev Default | Description |
|----------|----------|-------------|-------------|
| `KHALTI_SECRET_KEY` | No | *(placeholder)* | Khalti payment gateway secret |
| `ESEWA_MERCHANT_ID` | No | *(placeholder)* | eSewa merchant ID |
| `ESEWA_SECRET_KEY` | No | *(placeholder)* | eSewa secret key |

### Wallet / Earnings

| Variable | Required | Dev Default | Description |
|----------|----------|-------------|-------------|
| `WALLET_FEE_PERCENT` | No | `5` | Platform fee percentage on withdrawals |

---

## Dev vs Prod Separation

| Aspect | Local Development | Staging | Production |
|--------|-------------------|---------|------------|
| **Runtime** | Root `docker-compose.yml` (postgres, redis, backend, minio, mediamtx) | Kubernetes overlay `staging` | Kubernetes overlay `production` |
| **Data Services** | Docker containers (named volumes) | Managed services per env | Managed HA services, backups, restricted access |
| **Secrets** | `.env`/`.env.example` placeholders; **never commit real secrets** | External secrets manager / sealed secrets / K8s secrets | External secrets + rotation, least privilege, audited access |
| **Domains/Endpoints** | `localhost` ports | Staging domains/TLS, non-public admin where possible | Production domains, TLS everywhere, CDN for HLS |
| **CORS** | Dev origins (5173, 5174, 3000) | Explicit staging origins | Explicit production origins only |
| **Resource Limits** | Low (dev overlay/compose) | Sized from tests, moderate | Sized from load tests, enforced quotas |
| **Storage** | Named Docker volumes / emptyDir | PVCs with retention/backup | Durable storage + backup/restore drills |
| **Logging/Monitoring** | Optional local Prometheus/Grafana | Full observability stack, alerts | Full stack, SLO alerts, on-call/runbooks |
| **Network Exposure** | Limited host ports | Controlled ingress/LB, restricted admin | Strict segmentation, WAF/rate limits, UDP LB for WebRTC/TURN |
| **Credentials Policy** | Dev placeholders only | No dev creds; separate principals | No dev creds; break-glass procedures audited |

**Source:** `docs/live-infrastructure/ENVIRONMENT_CONFIGURATION.md` (2026-11-14)

---

## Secrets Policy

1. **Never commit `.env` or any file containing real secrets.** Both root and backend `.gitignore` include `.env`.
2. **All `.env.example` files use placeholders only.** Replace every placeholder before deployment.
3. **Development fallbacks are intentional but insecure.** The backend allows `change-in-production` and `fallback-secret` in `NODE_ENV=development` only. `auth.module.ts` throws on startup in production/staging if secrets are missing or default.
4. **JWT secrets must be unique per environment.** Do not reuse dev secrets in staging/production.
5. **Rotate secrets regularly in non-dev environments.** Use external secrets managers (AWS Secrets Manager, HashiCorp Vault, Kubernetes Sealed Secrets).
6. **Database credentials in compose are for local development only.** Use managed database credentials in staging/production.
6. **MinIO default credentials (`minioadmin`/`minioadmin`) are dev-only.** Change for any exposed deployment.

---

## Configuration Sources

| Layer | Files | Purpose |
|-------|-------|---------|
| **Docker Compose (Root)** | `docker-compose.yml`, `.env.example`, `.env` | Local dev stack: postgres, redis, backend, minio, mediamtx |
| **Docker Compose (Infrastructure)** | `infrastructure/docker-compose*.yml`, `infrastructure/.env.example`, mounted `mediamtx.yml` | Additive LIVE infra, monitoring, logging overlays |
| **Kubernetes** | `base` ConfigMaps (non-secrets), `Secret` `tiknp-backend-secrets` (per env), overlay patches | Staging/production deployment |
| **Application (Backend)** | `backend/.env.example`, `backend/.env` | Backend-specific config; keep aligned with root where services integrate |
| **Application (Frontend)** | `apps/user/.env.example`, `apps/admin/.env.example` | Vite env vars (`VITE_API_URL`, etc.) |

**Alignment Rule:** Remove/harden dev defaults for non-dev environments. Keep root and backend `.env.example` in sync for shared variables (`DATABASE_URL`, `REDIS_*`, `JWT_*`, `CORS_ORIGINS`, `STORAGE_*`).

---

## Current Status vs Planned

| Item | Current Status | Planned / Gap |
|------|----------------|---------------|
| Root `.env.example` | Exists with placeholders | Verify completeness against this matrix |
| Backend `.env.example` | Exists with placeholders | Verify completeness against this matrix |
| Frontend `.env.example` | Not audited | Audit and align `VITE_API_URL` etc. |
| JWT secret validation | Dev fallbacks; throws in prod/staging | Ensure CI enforces non-default secrets in non-dev |
| CORS origins | `http://localhost:5173` hardcoded in some docs | Make fully configurable per env |
| MinIO credentials | Default `minioadmin` in compose | Document rotation procedure |
| MediaMTX auth | Not integrated (anonymous publish allowed) | Secure MediaMTX auth integration (no anonymous publish) |
| TLS/HTTPS | Not configured locally | Enable TLS for API, HLS, signaling in staging/prod |
| Secrets manager | Not configured | Integrate external secrets manager for staging/prod |

---

## Cross-References

- [Development Setup](../development/DEVELOPMENT_SETUP.md) — Prerequisites, install, run commands
- [Testing Guide](../development/TESTING_GUIDE.md) — Test environment variables
- [Troubleshooting](../development/TROUBLESHOOTING.md) — Common config issues (Redis password mismatch, CORS, JWT secrets)
- [Independent Deployment Guide](../architecture/INDEPENDENT_DEPLOYMENT_GUIDE.md) — Build and deploy separation
- [Live Infrastructure Environment Configuration](../live-infrastructure/ENVIRONMENT_CONFIGURATION.md) — Original staging/prod matrix (2026-11-14)