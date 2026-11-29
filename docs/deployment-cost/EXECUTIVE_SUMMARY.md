# TikNP Deployment Cost Executive Summary — 20,000 MAU

**Date:** November 2026 | **Exchange Rate:** 1 USD = 148.58 NPR (NRB sell rate)

---

## The Nine Answers

### 1. What is the total monthly cost to deploy and operate TikNP at 20,000 MAU?

| Scenario | Monthly Cost (USD) | Monthly Cost (NPR) |
|----------|-------------------|-------------------|
| Low (A) | $25.93 | Rs 3,852 |
| Expected (B) | $136.01 | Rs 20,207 |
| High (C) | $490.68 | Rs 72,905 |

**Expected monthly cost: ~$136 / Rs 20,207**

---

### 2. What is the breakdown of the monthly bill (Expected Scenario)?

| Category | USD/month | NPR/month | % of Total |
|----------|-----------|-----------|------------|
| Payment gateway fees | $121.15 | Rs 18,000 | 89.1% |
| Compute (Hetzner CX33) | $9.70 | Rs 1,441 | 7.1% |
| Storage (Cloudflare R2) | $4.16 | Rs 617 | 3.1% |
| Domain (.com) | $1.00 | Rs 149 | 0.7% |
| Bandwidth (Cloudflare CDN) | $0.00 | Rs 0 | 0.0% |
| **Total** | **$136.01** | **Rs 20,207** | **100%** |

**Key insight:** Payment gateway fees dominate at 89% of the bill. Pure infrastructure (compute + storage + domain) is only ~$15.86/month (~Rs 2,356).

---

### 3. What is the cost per MAU?

| Scenario | Cost per MAU (USD) | Cost per MAU (NPR) |
|----------|-------------------|-------------------|
| Low (A) | $0.0013 | Rs 0.19 |
| Expected (B) | $0.0068 | Rs 1.01 |
| High (C) | $0.0245 | Rs 3.65 |

**Expected: ~$0.0068 / Rs 1.01 per MAU per month**

---

### 4. What are the one-time setup costs?

| Item | Estimated Cost (NPR) | Estimated Cost (USD) |
|------|---------------------|---------------------|
| Khalti merchant setup | Rs 20,000–30,000 | $135–202 |
| eSewa merchant setup | Rs 20,000–30,000 | $135–202 |
| Domain registration (1 year) | Rs 1,486–1,783 | $10–12 |
| **Total one-time** | **Rs 41,486–61,783** | **$279–416** |

---

### 5. What is the recommended deployment architecture?

**Option 1: Single Server (Recommended for launch)**

- 1 × Hetzner CX33 (4 vCPU, 8 GB RAM, 160 GB NVMe) — €8.49 + €0.50 IPv4 = €8.99/mo (~$9.70)
- All services co-located: Backend (NestJS), PostgreSQL 16, Redis 7, MediaMTX
- Cloudflare R2 for object storage (replaces MinIO in production)
- Cloudflare CDN (Free tier) for edge caching and DDoS protection
- Cloudflare DNS + SSL (Free)

**Option 2: Two-Server Split (When live streaming scales)**

- Server 1: Hetzner CX33 — Backend + PostgreSQL + Redis
- Server 2: Hetzner CX23 — MediaMTX (WebRTC/HLS only)
- Combined: ~$16.16/mo

**Start with Option 1, migrate to Option 2 when concurrent WebRTC viewers exceed ~150.**

---

### 6. What is NOT included in the cost?

| Item | Estimated Additional Cost | Status |
|------|--------------------------|--------|
| Email service (SendGrid) | ~$15/mo | Not implemented |
| SMS service (Nepal) | ~$50/mo | Not implemented |
| External search engine | RAM cost on VM (free if self-hosted) | Not implemented (ILIKE only) |
| ffmpeg video transcoding | Compute cost if added | Not installed (ffprobe only) |
| Thumbnail generation | Storage + compute if added | Not implemented |
| OAuth (Google/Facebook) | Dev time only | Not implemented |
| Phone/email verification | Dev time + SMS/email costs | Not implemented |
| Payout disbursement to creators | Dev time + gateway fees | Disabled |
| CI/CD pipeline | GitHub Actions (free for public) | Not configured |
| Kubernetes | Not needed at 20K MAU | Not deployed |
| Automated backups | R2 storage for pg_dump (~$1/mo) | Not configured |
| Developer maintenance labor | Not included | N/A |

---

### 7. What can be optimized, and how much can be saved?

| Optimization | Effort | Monthly Savings (USD) |
|--------------|--------|----------------------|
| Negotiate payment gateway MDR (2.5% → 1.5%) | High | $24–72 |
| Right-size VM (CX33 → CX23) | Low | $3.24 |
| 1-year Hetzner reserved instance | Low | $0.97–$1.94 |
| R2 90-day content retention | Medium | $2–5 |
| Client-side video compression | Medium | $1–3 |
| **Total potential savings** | | **$31–85/mo** |

**Optimized expected bill: $57–85/month (58%–62% reduction from $136)**

**Critical:** Do not switch to Cloudflare Stream for live streaming — self-hosted MediaMTX on Hetzner is ~100× cheaper at this volume.

---

### 8. What infrastructure gaps exist before production launch?

**Critical (must fix before launch):**
- No load balancer / reverse proxy (nginx/Traefik)
- No automated database backups
- No CI/CD pipeline
- No rate limiting on API endpoints
- No health checks / auto-restart policies

**High priority (add soon after launch):**
- Email service for verification and password reset
- SMS service for phone verification
- Monitoring stack (Prometheus + Grafana)
- Centralized logging (Loki + Promtail)

**Medium priority:**
- External search engine (when ILIKE becomes slow)
- ffmpeg video transcoding (for adaptive bitrate)
- Thumbnail generation
- Push notifications (FCM)

---

### 9. What is the bottom-line recommendation?

**TikNP can be deployed and operated at 20,000 MAU for approximately $136/month (Rs 20,207) in the expected usage scenario, with infrastructure costs of only ~$16/month.**

The dominant cost driver is payment gateway fees (~89%), not infrastructure. Before launching to production:

1. **Negotiate payment gateway rates** with Khalti/eSewa — this is the single largest lever
2. **Start with Option 1 architecture** (single Hetzner CX33, ~$9.70/mo compute)
3. **Use Cloudflare R2 + Free CDN** — $0 bandwidth, minimal storage cost
4. **Do not add Cloudflare Stream** — self-hosted MediaMTX is ~100× cheaper
5. **Address critical production gaps** (backups, load balancer, CI/CD, rate limiting) before launch
6. **Optimize after launch** based on actual usage data, not assumptions

---

## Related Documents

| Document | Path |
|----------|------|
| Project Infrastructure Inventory | `docs/deployment-cost/PROJECT_INFRASTRUCTURE_INVENTORY.md` |
| Feature Cost Audit | `docs/deployment-cost/FEATURE_COST_AUDIT.md` |
| User Usage Assumptions | `docs/deployment-cost/USER_USAGE_ASSUMPTIONS.md` |
| Provider Pricing Sources | `docs/deployment-cost/PROVIDER_PRICING_SOURCES.md` |
| Deployment Architecture 20K | `docs/deployment-cost/DEPLOYMENT_ARCHITECTURE_20K.md` |
| Monthly Deployment Bill 20K | `docs/deployment-cost/MONTHLY_DEPLOYMENT_BILL_20K.md` |
| Cost Optimization Report | `docs/deployment-cost/COST_OPTIMIZATION_REPORT.md` |
| Cost Calculator (CSV) | `docs/deployment-cost/monthly-cost-calculator.csv` |
| Cost Calculator (Excel) | `docs/deployment-cost/monthly-cost-calculator.xlsx` |

---

*Document version: 1.0 | Last updated: November 2026 | All estimates subject to actual usage and provider rate changes*