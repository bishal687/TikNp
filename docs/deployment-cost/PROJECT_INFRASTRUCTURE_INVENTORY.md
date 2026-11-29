# Project Infrastructure Inventory — TikNP

## Overview

Complete inventory of all infrastructure components, services, and configurations for the TikNP project as of November 2026. This document serves as the foundation for deployment cost calculations for up to 20,000 monthly active users.

---

## 1. Application Architecture

### Monorepo Structure

| Component | Path | Technology | Port | Purpose |
|-----------|------|------------|------|---------|
| User App | `apps/user` | React + Vite | 5173 | End-user social app (SPA) |
| Admin App | `apps/admin` | React + Vite | 5174 | Admin dashboard (SPA) |
| Backend | `backend` | NestJS | 3000 | API server (REST + Socket.IO) |
| Shared Package | `packages/shared` | TypeScript | — | Shared types and utilities |

### Backend Modules

| Module | Path | Status | External Dependencies |
|--------|------|--------|----------------------|
| Auth | `backend/src/auth` | Implemented (JWT only) | — |
| Users | `backend/src/users` | Implemented | — |
| Posts | `backend/src/posts` | Implemented | S3-compatible storage |
| Feed | `backend/src/feed` | Implemented | PostgreSQL |
| Follows | `backend/src/follows` | Implemented | PostgreSQL |
| Hashtags | `backend/src/hashtags` | Implemented | PostgreSQL ILIKE |
| Explore | `backend/src/explore` | Implemented | PostgreSQL ILIKE |
| Search | `backend/src/search` | Implemented (ILIKE only) | PostgreSQL |
| Notifications | `backend/src/notifications` | Implemented (in-app only) | Redis (unread counts) |
| Messaging | `backend/src/messaging` | Implemented (Socket.IO) | Socket.IO, S3 (attachments) |
| Wallet | `backend/src/wallet` | Implemented | Khalti, eSewa |
| Earnings | `backend/src/earnings` | Partial (revenue policy pending) | — |
| Gifts | `backend/src/gifts` | Implemented | — |
| Withdrawals | `backend/src/withdrawals` | Implemented (payouts disabled) | — |
| Sidebar | `backend/src/sidebar` | Implemented | — |
| MediaMtx | `backend/src/media-mtx` | Implemented | MediaMTX API |
| Live | `backend/src/live` | Implemented | WebRTC, HLS |
| Media Processing | `backend/src/media-processing` | ffprobe only (no ffmpeg) | ffprobe binary |
| Storage | `backend/src/storage` | Implemented | S3-compatible presigned URLs |
| Observability | `backend/src/observability` | Implemented | — |

### Missing External Services

| Service | Status | Impact |
|---------|--------|--------|
| Email service | Not implemented | No email verification, password reset, marketing |
| SMS service | Not implemented | No phone verification |
| Push notifications (FCM) | Not implemented | In-app notifications only |
| External search engine | Not implemented | PostgreSQL ILIKE only |
| ffmpeg video transcoding | Not installed | ffprobe metadata extraction only |
| Thumbnail generation | Not implemented | No video thumbnails |
| OAuth (Google/Facebook) | Not implemented | Email/password auth only |
| Phone/email verification | Not implemented | Unverified accounts allowed |
| Production monitoring | Not configured | Observability code exists but no production stack |
| CI/CD pipeline | Not configured | No automated deployment |

---

## 2. Infrastructure Components

### Root `docker-compose.yml`

| Service | Image | Role | Ports |
|---------|-------|------|-------|
| backend | Node.js (NestJS) | API server | 3000 |
| postgres | postgres:16-alpine | Primary database | 5432 |
| redis | redis:7-alpine | Cache, session store, unread counts | 6379 |
| minio | minio/minio | S3-compatible object storage | 9000 (API), 9001 (Console) |

### Infrastructure `docker-compose.yml` (additive)

| Service | Image | Role | Ports |
|---------|-------|------|-------|
| mediamtx | bluenviron/mediamtx | WebRTC + HLS streaming server | 8889 (WebRTC), 8882 (HLS), 1935 (RTMP) |
| coturn | coturn/coturn | STUN/TURN relay (optional) | 3478 (UDP/TCP) |

### Optional Monitoring Stack (overlay)

| Service | Image | Role | Ports |
|---------|-------|------|-------|
| Prometheus | prom/prometheus | Metrics collection | 9090 |
| Grafana | grafana/grafana | Dashboards | 3000 |
| Loki | grafana/loki | Log aggregation | 3100 |
| Alertmanager | prom/alertmanager | Alerting | 9093 |
| Promtail | grafana/promtail | Log shipping | 9080 |

---

## 3. Storage

### Object Storage (MinIO — self-hosted in development)

| Setting | Value |
|---------|-------|
| Protocol | S3-compatible |
| Use case | Post media, profile pictures, message attachments, gift assets |
| Access method | Presigned URLs (upload/download) |
| Current provider | Self-hosted MinIO on application server |
| Production alternative | Cloudflare R2 |

### Database (PostgreSQL 16)

| Setting | Value |
|---------|-------|
| Engine | PostgreSQL 16 Alpine |
| Hosting | Self-hosted Docker container |
| Connection | Direct (no connection pooling service yet) |
| Search | ILIKE full-text fallback (no Elasticsearch/Meilisearch) |

### Cache (Redis 7)

| Setting | Value |
|---------|-------|
| Engine | Redis 7 Alpine |
| Use cases | Session caching, notification unread counts, rate limiting |
| Persistence | Not configured (cache-only) |

---

## 4. Streaming Infrastructure

### MediaMTX

| Setting | Value |
|---------|-------|
| Image | bluenviron/mediamtx |
| Protocols | WebRTC, HLS, RTMP, RTSP |
| WebRTC port | 8889 (UDP) |
| HLS port | 8882 (HTTP) |
| RTMP port | 1935 |
| Estimated capacity | ~100–200 WebRTC viewers/server; ~500+ HLS viewers/server |
| Bottleneck | Network bandwidth, not CPU |

### TURN Server (coturn — optional)

| Setting | Value |
|---------|-------|
| Image | coturn/coturn |
| Ports | 3478 (UDP/TCP) |
| Purpose | NAT traversal for WebRTC |
| Status | Optional, not in default compose |

---

## 5. Payment Integrations

| Provider | Integration | Status | Fees |
|----------|-------------|--------|------|
| Khalti | Wallet recharge | Implemented (sandbox) | ~1.5%–3.5% per transaction (not published) |
| eSewa | Wallet recharge | Implemented (sandbox) | ~1.5%–3.5% per transaction (not published) |
| Payouts | Creator withdrawals | Disabled | N/A |
| Platform fee | Creator earnings | 10% | Applied internally |

### Payment Requirements Not Met

- No merchant agreements in place with Khalti/eSewa
- No published fee schedules — requires direct negotiation
- One-time setup estimated at Rs 20,000–30,000 per gateway
- No payout disbursement API integrated

---

## 6. Environment Configuration

| Variable Group | Source | Production Required |
|----------------|--------|---------------------|
| Database | `infrastructure/.env.example` | Yes (PostgreSQL connection string) |
| Redis | `infrastructure/.env.example` | Yes (Redis connection string) |
| JWT | `infrastructure/.env.example` | Yes (secret, expiry) |
| S3/R2 | `infrastructure/.env.example` | Yes (endpoint, keys, bucket) |
| MediaMTX | `infrastructure/mediamtx/mediamtx.yml` | Yes (stream keys, auth) |
| Payment | `infrastructure/.env.example` | Yes (Khalti/eSewa credentials) |
| Observability | `infrastructure/.env.example` | Optional (Prometheus, Grafana, Loki) |

---

## 7. Frontend Deployment

| App | Build Output | Hosting | Notes |
|-----|-------------|---------|-------|
| User App | `apps/user/dist` | Static hosting (Vercel/Netlify/R2) | React SPA, needs SPA fallback routing |
| Admin App | `apps/admin/dist` | Static hosting (Vercel/Netlify/R2) | React SPA, needs SPA fallback routing |

---

## 8. Gaps Summary

| Category | Missing Component | Cost Impact |
|----------|-------------------|-------------|
| Compute | No dedicated production servers | Hetzner CX-class VMs needed |
| Load Balancing | No reverse proxy (nginx/Traefik) | Required for production |
| SSL/TLS | No certificate management | Let's Encrypt or Cloudflare |
| CDN | No edge caching | Cloudflare CDN recommended |
| Object Storage Production | MinIO is dev-only | Cloudflare R2 for production |
| Monitoring | No production stack | Prometheus + Grafana optional |
| Logging | No centralized logging | Loki + Promtail optional |
| Alerting | No alerting rules | Alertmanager optional |
| CI/CD | No pipeline | GitHub Actions recommended |
| Email | No email service | Required for verification/password reset |
| SMS | No SMS service | Required for phone verification |
| Push Notifications | No FCM integration | Mobile push not available |
| Search | ILIKE only | External search engine for scale |
| Video Transcoding | No ffmpeg | Required for adaptive bitrate streaming |
| Thumbnails | No generation | Required for post previews |
| OAuth | No social login | Email/password only |
| Payouts | Disabled | Creator withdrawals not functional |

---

## 9. Current Monthly Run Cost (Development Only)

| Component | Cost | Notes |
|-----------|------|-------|
| Local development | $0 | Docker on developer machine |
| MinIO (self-hosted) | $0 | Runs on same VM as backend |
| PostgreSQL (self-hosted) | $0 | Runs on same VM as backend |
| Redis (self-hosted) | $0 | Runs on same VM as backend |
| MediaMTX (self-hosted) | $0 | Runs on same VM as backend |

**Total development run cost: $0/month** (all services co-located on developer hardware or single VM)

---

*Document version: 1.0 | Last updated: November 2026*