# Deployment Architecture for 20,000 MAU — TikNP

Two deployment options for running TikNP at 20,000 monthly active users on Hetzner Cloud.

---

## Option 1: Single Server (All-in-One)

All services co-located on one Hetzner CX33 VM. Simplest architecture, lowest cost, no high availability.

### Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                    Hetzner CX33 (4 vCPU, 8 GB RAM)          │
│  €8.49/mo + €0.50 IPv4 = €8.99/mo (~$9.70/mo)              │
│                                                             │
│  ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌──────────────┐  │
│  │ Backend │  │ Postgres│  │ Redis   │  │ MediaMTX     │  │
│  │ (NestJS)│  │ (16-alp)│  │ (7-alp) │  │ (WebRTC/HLS) │  │
│  │ port 3000│ │ port 5432││ port 6379││ port 8889/8882│  │
│  └────┬────┘  └────┬────┘  └────┬────┘  └──────┬───────┘  │
│       └────────────┴────────────┴─────────────┘           │
│                    Docker Compose                           │
│                                                             │
│  External: Cloudflare DNS → Cloudflare CDN (Free) → Server  │
│  External: Cloudflare R2 (object storage)                   │
└─────────────────────────────────────────────────────────────┘
```

### Resource Allocation

| Service | RAM | CPU | Notes |
|---------|-----|-----|-------|
| Backend (Node.js) | 2 GB | 1 vCPU | NestJS + Socket.IO |
| PostgreSQL | 2 GB | 1 vCPU | 16 Alpine, shared buffers |
| Redis | 512 MB | 0.25 vCPU | Cache-only, no persistence |
| MediaMTX | 1 GB | 0.5 vCPU | WebRTC + HLS |
| OS + Docker | 1.5 GB | 0.25 vCPU | Ubuntu/Debian base |
| **Total** | **7 GB** | **3 vCPU** | Fits within 8 GB / 4 vCPU |

### Capacity Limits

| Metric | Limit | Notes |
|--------|-------|-------|
| Concurrent WebSocket connections | ~2,000 | Node.js on 4 vCPU |
| Concurrent WebRTC viewers | ~100–200 | MediaMTX on same VM |
| Concurrent HLS viewers | ~300–500 | MediaMTX on same VM |
| Database connections | ~100 | PostgreSQL default |
| RPS (API) | ~500–1,000 | Depends on endpoint complexity |

### When to Use

- Up to ~10,000 MAU comfortably
- Up to 20,000 MAU with low-to-moderate engagement (Scenario A/B)
- Budget-constrained deployments
- Single-region (Nepal or nearby) user base

### Pros

- Lowest cost (~$9.70/mo compute)
- Simple deployment (single docker-compose)
- No inter-service networking latency
- Easy to debug

### Cons

- Single point of failure
- No horizontal scaling
- Resource contention between services
- MediaMTX competes with backend for CPU/RAM

---

## Option 2: Two-Server Split (Backend + Streaming)

Backend services on one VM, MediaMTX on a separate VM. Better isolation and scalability for live streaming.

### Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│  Server 1: Hetzner CX33 (4 vCPU, 8 GB) — €8.99/mo (~$9.70)     │
│                                                                 │
│  ┌─────────┐  ┌─────────┐  ┌─────────┐                         │
│  │ Backend │  │ Postgres│  │ Redis   │                         │
│  │ (NestJS)│  │ (16-alp)│  │ (7-alp) │                         │
│  └────┬────┘  └────┬────┘  └────┬────┘                         │
│       └────────────┴────────────┘                              │
│                    Docker Compose                               │
└──────────────┬──────────────────────────────────────────────────┘
               │ Private network (Hetzner vSwitch)
┌──────────────▼──────────────────────────────────────────────────┐
│  Server 2: Hetzner CX23 (2 vCPU, 4 GB) — €5.99/mo (~$6.46)     │
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │  MediaMTX (WebRTC + HLS)                                │   │
│  │  ports: 8889 (WebRTC), 8882 (HLS), 1935 (RTMP)          │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                 │
│  Docker container                                               │
└─────────────────────────────────────────────────────────────────┘

External: Cloudflare DNS → Cloudflare CDN (Free) → Server 1
External: Cloudflare R2 (object storage)
```

### Resource Allocation

**Server 1 (Backend + DB + Redis):**

| Service | RAM | CPU | Notes |
|---------|-----|-----|-------|
| Backend | 2.5 GB | 1.5 vCPU | NestJS + Socket.IO |
| PostgreSQL | 2.5 GB | 1 vCPU | 16 Alpine |
| Redis | 512 MB | 0.25 vCPU | Cache-only |
| OS + Docker | 1.5 GB | 0.25 vCPU | Base |
| **Total** | **7 GB** | **3 vCPU** | Fits within 8 GB / 4 vCPU |

**Server 2 (MediaMTX):**

| Service | RAM | CPU | Notes |
|---------|-----|-----|-------|
| MediaMTX | 2 GB | 1 vCPU | WebRTC + HLS |
| OS + Docker | 1 GB | 0.5 vCPU | Base |
| **Total** | **3 GB** | **1.5 vCPU** | Fits within 4 GB / 2 vCPU |

### Capacity Limits

| Metric | Server 1 | Server 2 | Combined |
|--------|----------|----------|----------|
| Concurrent WebSocket connections | ~2,000 | — | ~2,000 |
| Concurrent WebRTC viewers | — | ~150–250 | ~150–250 |
| Concurrent HLS viewers | — | ~500–800 | ~500–800 |
| Database connections | ~150 | — | ~150 |
| RPS (API) | ~800–1,500 | — | ~800–1,500 |

### When to Use

- 10,000–20,000 MAU with moderate-to-high live streaming (Scenario B/C)
- When live streaming needs isolation from API traffic
- When you need to scale streaming independently

### Pros

- Better resource isolation
- Can scale MediaMTX independently
- Backend not affected by streaming traffic spikes
- Private network between servers (no public bandwidth cost between them)

### Cons

- Higher cost (~$16.16/mo compute)
- More complex deployment (two docker-compose files)
- Inter-server latency for MediaMTX API calls
- Two servers to maintain and patch

---

## Option Comparison

| Criterion | Option 1 (Single) | Option 2 (Split) |
|-----------|-------------------|------------------|
| Monthly compute cost | ~$9.70 | ~$16.16 |
| Servers | 1 | 2 |
| Complexity | Low | Medium |
| HA | None | None |
| Streaming capacity | ~100–200 WebRTC | ~150–250 WebRTC |
| Best for | Scenario A/B (low-mid) | Scenario B/C (mid-high) |
| Scaling path | Vertical (upgrade VM) | Horizontal (add MediaMTX nodes) |

---

## Network & DNS

| Component | Provider | Cost | Notes |
|-----------|----------|------|-------|
| Domain (.com) | Cloudflare Registrar | ~$1/mo (annual) | At-cost |
| DNS | Cloudflare | Free | Included |
| CDN | Cloudflare Free | $0 | Unmetered, terms restrict video |
| SSL | Cloudflare / Let's Encrypt | Free | Auto-managed |
| Object Storage | Cloudflare R2 | $0.015/GB-month | First 10 GB free |

---

## Production Readiness Gaps

| Gap | Severity | Mitigation |
|-----|----------|------------|
| No load balancer | High | Add nginx/Traefik in front of backend |
| No SSL termination at edge | Medium | Use Cloudflare SSL (Full/Strict) |
| No health checks | Medium | Add Docker healthchecks + restart policy |
| No automated backups | High | pg_dump + R2 cron backup |
| No CI/CD | Medium | GitHub Actions for container build/deploy |
| No monitoring | Medium | Deploy Prometheus + Grafana on same VM |
| No log aggregation | Low | Docker logs + Loki optional |
| No rate limiting | Medium | Implement in NestJS middleware |
| No DDoS protection | Low | Cloudflare Free provides basic protection |

---

## Recommended Path

1. **Start with Option 1** (single CX33, ~$9.70/mo compute) for launch
2. **Add Cloudflare R2** for production object storage (replace MinIO)
3. **Add Cloudflare CDN** (Free tier) for edge caching
4. **Migrate to Option 2** when live streaming exceeds ~150 concurrent WebRTC viewers
5. **Add monitoring stack** (Prometheus + Grafana) before production launch
6. **Set up automated backups** before production launch

---

*Document version: 1.0 | Last updated: November 2026*