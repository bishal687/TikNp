# Monthly Deployment Bill for 20,000 MAU — TikNP

Itemized monthly infrastructure bill for running TikNP at 20,000 monthly active users. Three scenarios: Low (A), Expected (B), High (C). All costs in USD and NPR (1 USD = 148.58 NPR, NRB sell rate 21 Nov 2026).

---

## 1. Executive Summary (Expected Scenario B)

| Item | Monthly Cost (USD) | Monthly Cost (NPR) |
|------|-------------------|-------------------|
| Compute (Hetzner CX33) | $9.16 | Rs 1,361 |
| Additional IPv4 | $0.54 | Rs 80 |
| Object Storage (R2) | $4.00 | Rs 594 |
| CDN (Cloudflare Free) | $0.00 | Rs 0 |
| Domain (.com, amortized) | $1.00 | Rs 149 |
| Payment gateway fees (est.) | $100.96 | Rs 15,000 |
| **Total (Expected)** | **~$115.66** | **~Rs 17,184** |

---

## 2. Scenario A — Low Usage

### Compute

| Item | Specification | Monthly (USD) | Monthly (NPR) |
|------|--------------|---------------|---------------|
| Hetzner CX23 | 2 vCPU / 4 GB RAM / 80 GB NVMe | $5.92 | Rs 880 |
| Additional IPv4 | 1 IP | $0.54 | Rs 80 |
| **Compute subtotal** | | **$6.46** | **Rs 960** |

### Storage (Cloudflare R2)

| Item | Volume | Rate | Monthly (USD) | Monthly (NPR) |
|------|--------|------|---------------|---------------|
| Storage | 62.25 GB | $0.015/GB (52.25 billable after 10 GB free) | $0.78 | Rs 116 |
| Class A ops | 2,000 | $4.50/M | $0.01 | Rs 1 |
| Class B ops | 18,000 | $0.36/M | $0.01 | Rs 1 |
| **Storage subtotal** | | | **$0.80** | **Rs 118** |

### Bandwidth (Cloudflare CDN Free)

| Item | Volume | Rate | Monthly (USD) |
|------|--------|------|---------------|
| CDN egress | 180 GB | Free (unmetered) | $0.00 |
| **Bandwidth subtotal** | | | **$0.00** |

### Domain & DNS

| Item | Rate | Monthly (USD) | Monthly (NPR) |
|------|------|---------------|---------------|
| .com domain (amortized annually) | ~$12/year | $1.00 | Rs 149 |
| **Domain subtotal** | | **$1.00** | **Rs 149** |

### Payment Gateway Fees (Estimated)

| Item | Volume | Avg Amount | Est. Fee Rate | Monthly (NPR) | Monthly (USD) |
|------|--------|------------|---------------|---------------|---------------|
| Wallet recharges | 900/mo | Rs 100 | 2.5% est. | Rs 2,250 | $15.14 |
| Gift transactions | 300/mo | Rs 50 | 2.5% est. | Rs 375 | $2.52 |
| **Payment subtotal** | | | | **Rs 2,625** | **$17.67** |

### Scenario A Total

| Category | USD | NPR |
|----------|-----|-----|
| Compute | $6.46 | Rs 960 |
| Storage | $0.80 | Rs 118 |
| Bandwidth | $0.00 | Rs 0 |
| Domain | $1.00 | Rs 149 |
| Payment fees | $17.67 | Rs 2,625 |
| **TOTAL** | **$25.93** | **Rs 3,852** |

---

## 3. Scenario B — Expected Usage

### Compute

| Item | Specification | Monthly (USD) | Monthly (NPR) |
|------|--------------|---------------|---------------|
| Hetzner CX33 | 4 vCPU / 8 GB RAM / 160 GB NVMe | $9.16 | Rs 1,361 |
| Additional IPv4 | 1 IP | $0.54 | Rs 80 |
| **Compute subtotal** | | **$9.70** | **Rs 1,441** |

### Storage (Cloudflare R2)

| Item | Volume | Rate | Monthly (USD) | Monthly (NPR) |
|------|--------|------|---------------|---------------|
| Storage | 283.5 GB | $0.015/GB (273.5 billable after 10 GB free) | $4.10 | Rs 609 |
| Class A ops | 6,000 | $4.50/M | $0.03 | Rs 4 |
| Class B ops | 81,000 | $0.36/M | $0.03 | Rs 4 |
| **Storage subtotal** | | | **$4.16** | **Rs 617** |

### Bandwidth (Cloudflare CDN Free)

| Item | Volume | Rate | Monthly (USD) |
|------|--------|------|---------------|
| CDN egress | 1,080 GB | Free (unmetered) | $0.00 |
| **Bandwidth subtotal** | | | **$0.00** |

### Domain & DNS

| Item | Rate | Monthly (USD) | Monthly (NPR) |
|------|------|---------------|---------------|
| .com domain (amortized annually) | ~$12/year | $1.00 | Rs 149 |
| **Domain subtotal** | | **$1.00** | **Rs 149** |

### Payment Gateway Fees (Estimated)

| Item | Volume | Avg Amount | Est. Fee Rate | Monthly (NPR) | Monthly (USD) |
|------|--------|------------|---------------|---------------|---------------|
| Wallet recharges | 3,000/mo | Rs 200 | 2.5% est. | Rs 15,000 | $100.96 |
| Gift transactions | 1,200/mo | Rs 100 | 2.5% est. | Rs 3,000 | $20.19 |
| **Payment subtotal** | | | | **Rs 18,000** | **$121.15** |

### Scenario B Total

| Category | USD | NPR |
|----------|-----|-----|
| Compute | $9.70 | Rs 1,441 |
| Storage | $4.16 | Rs 617 |
| Bandwidth | $0.00 | Rs 0 |
| Domain | $1.00 | Rs 149 |
| Payment fees | $121.15 | Rs 18,000 |
| **TOTAL** | **$136.01** | **Rs 20,207** |

---

## 4. Scenario C — High Usage

### Compute

| Item | Specification | Monthly (USD) | Monthly (NPR) |
|------|--------------|---------------|---------------|
| Hetzner CX43 | 8 vCPU / 16 GB RAM / 160 GB NVMe | $17.25 | Rs 2,563 |
| Additional IPv4 | 1 IP | $0.54 | Rs 80 |
| **Compute subtotal** | | **$17.79** | **Rs 2,643** |

### Storage (Cloudflare R2)

| Item | Volume | Rate | Monthly (USD) | Monthly (NPR) |
|------|--------|------|---------------|---------------|
| Storage | 1,170 GB | $0.015/GB (1,160 billable after 10 GB free) | $17.40 | Rs 2,585 |
| Class A ops | 15,000 | $4.50/M | $0.07 | Rs 10 |
| Class B ops | 338,000 | $0.36/M | $0.12 | Rs 18 |
| **Storage subtotal** | | | **$17.59** | **Rs 2,613** |

### Bandwidth (Cloudflare CDN Free)

| Item | Volume | Rate | Monthly (USD) |
|------|--------|------|---------------|
| CDN egress | 4,500 GB | Free (unmetered) | $0.00 |
| **Bandwidth subtotal** | | | **$0.00** |

### Domain & DNS

| Item | Rate | Monthly (USD) | Monthly (NPR) |
|------|------|---------------|---------------|
| .com domain (amortized annually) | ~$12/year | $1.00 | Rs 149 |
| **Domain subtotal** | | **$1.00** | **Rs 149** |

### Payment Gateway Fees (Estimated)

| Item | Volume | Avg Amount | Est. Fee Rate | Monthly (NPR) | Monthly (USD) |
|------|--------|------------|---------------|---------------|---------------|
| Wallet recharges | 7,500/mo | Rs 300 | 2.5% est. | Rs 56,250 | $378.58 |
| Gift transactions | 3,000/mo | Rs 150 | 2.5% est. | Rs 11,250 | $75.72 |
| **Payment subtotal** | | | | **Rs 67,500** | **$454.30** |

### Scenario C Total

| Category | USD | NPR |
|----------|-----|-----|
| Compute | $17.79 | Rs 2,643 |
| Storage | $17.59 | Rs 2,613 |
| Bandwidth | $0.00 | Rs 0 |
| Domain | $1.00 | Rs 149 |
| Payment fees | $454.30 | Rs 67,500 |
| **TOTAL** | **$490.68** | **Rs 72,905** |

---

## 5. Scenario Comparison

| Category | Scenario A (Low) | Scenario B (Expected) | Scenario C (High) |
|----------|-----------------|----------------------|-------------------|
| Compute (USD) | $6.46 | $9.70 | $17.79 |
| Compute (NPR) | Rs 960 | Rs 1,441 | Rs 2,643 |
| Storage (USD) | $0.80 | $4.16 | $17.59 |
| Storage (NPR) | Rs 118 | Rs 617 | Rs 2,613 |
| Bandwidth (USD) | $0.00 | $0.00 | $0.00 |
| Bandwidth (NPR) | Rs 0 | Rs 0 | Rs 0 |
| Domain (USD) | $1.00 | $1.00 | $1.00 |
| Domain (NPR) | Rs 149 | Rs 149 | Rs 149 |
| Payment fees (USD) | $17.67 | $121.15 | $454.30 |
| Payment fees (NPR) | Rs 2,625 | Rs 18,000 | Rs 67,500 |
| **Total (USD)** | **$25.93** | **$136.01** | **$490.68** |
| **Total (NPR)** | **Rs 3,852** | **Rs 20,207** | **Rs 72,905** |
| Per MAU (USD) | $0.0013 | $0.0068 | $0.0245 |
| Per MAU (NPR) | Rs 0.19 | Rs 1.01 | Rs 3.65 |

---

## 6. Cost Breakdown by Category (Expected Scenario B)

```
Monthly Bill — Scenario B (Expected, 20,000 MAU)

Payment Gateway Fees    $121.15  (89.1%)  ━━━━━━━━━━━━━━━━━━━━━━━
Compute                 $  9.70   (7.1%)  ━━━━
Storage                 $  4.16   (3.1%)  ━━
Domain                  $  1.00   (0.7%)  ━
Bandwidth               $  0.00   (0.0%)
                              -----------
                              $136.01 (100%)
```

**Key insight:** Payment gateway fees dominate the bill (89% in Scenario B). Infrastructure (compute + storage + domain) is only ~$15.86/month (~Rs 2,356).

---

## 7. One-Time Setup Costs (Not Monthly)

| Item | Estimated Cost (NPR) | Estimated Cost (USD) | Notes |
|------|---------------------|---------------------|-------|
| Khalti merchant setup | Rs 20,000–30,000 | $135–202 | One-time |
| eSewa merchant setup | Rs 20,000–30,000 | $135–202 | One-time |
| Domain registration (1 year) | Rs 1,486–1,783 | $10–12 | Annual |
| SSL certificate | Rs 0 | $0 | Let's Encrypt / Cloudflare |
| **Total one-time** | **Rs 41,486–61,783** | **$279–416** | |

---

## 8. Cost Assumptions & Caveats

| Assumption | Value | Risk |
|------------|-------|------|
| USD/NPR exchange rate | 148.58 | Rate fluctuates daily |
| Payment gateway fee rate | 2.5% (est.) | Not published; actual 1.5%–3.5% |
| Hetzner EUR/USD rate | 1.078 | Fluctuates with forex |
| Cloudflare CDN Free tier | $0 unmetered | Terms restrict disproportionate video |
| Cloudflare R2 first 10 GB free | Yes | Confirmed |
| No ffmpeg transcoding costs | $0 | Saves cost but degrades UX |
| No monitoring stack | $0 | Optional Prometheus+Grafana on same VM |
| No external search engine | $0 | ILIKE only; may need RAM upgrade at scale |

---

## 9. What's NOT Included

- Email service (SendGrid ~$15/mo if needed)
- SMS service (~$50/mo for Nepal)
- Push notifications (FCM is free but not implemented)
- External search engine (RAM cost on VM if self-hosted)
- ffmpeg video transcoding (compute cost if added)
- Thumbnail generation (storage + compute if added)
- CI/CD pipeline (GitHub Actions free for public repos, paid for private)
- Kubernetes (not deployed; single VM only)
- Load balancer (Cloudflare Free provides basic L7)
- Automated backups (storage cost for pg_dump + R2)
- One-time payment gateway setup (Rs 40,000–60,000)
- Developer time / maintenance labor

---

*Document version: 1.0 | Last updated: November 2026 | All estimates subject to actual usage and provider rate changes*