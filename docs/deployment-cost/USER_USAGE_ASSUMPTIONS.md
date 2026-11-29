# User Usage Assumptions — TikNP 20,000 MAU

Three usage scenarios (A, B, C) for cost modeling at 20,000 monthly active users. Assumptions are based on typical short-form social video app behavior and Nepal market characteristics.

---

## 1. Common Assumptions (All Scenarios)

| Parameter | Value | Rationale |
|-----------|-------|-----------|
| Monthly Active Users (MAU) | 20,000 | Target scale |
| Daily Active Users (DAU) | 6,000 | 30% DAU/MAU ratio |
| Average session duration | 15 minutes | Short-form video consumption |
| Sessions per user per day | 3 | Typical social app engagement |
| Days per month | 30 | Standard billing month |
| Platform fee (creator earnings) | 10% | Internal platform take rate |
| USD/NPR exchange rate | 148.58 | NRB sell rate, 21 Nov 2026 |

### User Segments

| Segment | % of MAU | Behavior |
|---------|----------|----------|
| Passive viewers | 70% | Watch videos, minimal interaction |
| Casual creators | 25% | Post 1–2 videos/week, engage occasionally |
| Power creators | 5% | Post daily, go live weekly, receive gifts |

---

## 2. Scenario A — Low Usage

### Profile

Conservative estimate: low video consumption, minimal live streaming, few payments.

| Parameter | Value |
|-----------|-------|
| Videos uploaded per day | 200 |
| Average video size | 10 MB |
| Average video duration | 30 seconds |
| Video views per day | 6,000 |
| Live streams per day | 2 |
| Average live viewers per stream | 15 |
| Average live duration | 20 minutes |
| Messages per day | 1,500 |
| Average message size | 50 KB |
| Wallet recharges per day | 30 |
| Average recharge amount | Rs 100 |
| Gift transactions per day | 10 |
| Average gift value | Rs 50 |
| Withdrawals per month | 5 |
| Average withdrawal | Rs 1,000 |

### Monthly Volume Summary

| Metric | Monthly Total |
|--------|---------------|
| Video storage | 60 GB (200 × 10 MB × 30) |
| Video bandwidth (egress) | 180 GB (6,000 views × 10 MB × 30) |
| Live WebRTC minutes | 1,200 (2 streams × 20 min × 30 days) |
| Live HLS minutes | 900 (15 viewers × 20 min × 30 days) |
| Message storage | 2.25 GB (1,500 × 50 KB × 30) |
| Payment transactions | 1,200 recharges + 300 gifts = 1,500 |

---

## 3. Scenario B — Expected Usage

### Profile

Realistic estimate: balanced mix of viewing, creation, live streaming, and monetization.

| Parameter | Value |
|-----------|-------|
| Videos uploaded per day | 600 |
| Average video size | 15 MB |
| Average video duration | 45 seconds |
| Video views per day | 24,000 |
| Live streams per day | 8 |
| Average live viewers per stream | 40 |
| Average live duration | 30 minutes |
| Messages per day | 6,000 |
| Average message size | 75 KB |
| Wallet recharges per day | 100 |
| Average recharge amount | Rs 200 |
| Gift transactions per day | 40 |
| Average gift value | Rs 100 |
| Withdrawals per month | 25 |
| Average withdrawal | Rs 2,500 |

### Monthly Volume Summary

| Metric | Monthly Total |
|--------|---------------|
| Video storage | 270 GB (600 × 15 MB × 30) |
| Video bandwidth (egress) | 1,080 GB (24,000 views × 15 MB × 30) |
| Live WebRTC minutes | 7,200 (8 streams × 30 min × 30 days) |
| Live HLS minutes | 28,800 (40 viewers × 30 min × 30 days) |
| Message storage | 13.5 GB (6,000 × 75 KB × 30) |
| Payment transactions | 3,000 recharges + 1,200 gifts = 4,200 |

---

## 4. Scenario C — High Usage

### Profile

Aggressive estimate: high video consumption, heavy live streaming, active monetization.

| Parameter | Value |
|-----------|-------|
| Videos uploaded per day | 1,500 |
| Average video size | 25 MB |
| Average video duration | 60 seconds |
| Video views per day | 60,000 |
| Live streams per day | 20 |
| Average live viewers per stream | 100 |
| Average live duration | 45 minutes |
| Messages per day | 15,000 |
| Average message size | 100 KB |
| Wallet recharges per day | 250 |
| Average recharge amount | Rs 300 |
| Gift transactions per day | 100 |
| Average gift value | Rs 150 |
| Withdrawals per month | 60 |
| Average withdrawal | Rs 5,000 |

### Monthly Volume Summary

| Metric | Monthly Total |
|--------|---------------|
| Video storage | 1,125 GB (1,500 × 25 MB × 30) |
| Video bandwidth (egress) | 4,500 GB (60,000 views × 25 MB × 30) |
| Live WebRTC minutes | 27,000 (20 streams × 45 min × 30 days) |
| Live HLS minutes | 135,000 (100 viewers × 45 min × 30 days) |
| Message storage | 45 GB (15,000 × 100 KB × 30) |
| Payment transactions | 7,500 recharges + 3,000 gifts = 10,500 |

---

## 5. Scenario Comparison Table

| Metric | Scenario A (Low) | Scenario B (Expected) | Scenario C (High) |
|--------|-----------------|----------------------|-------------------|
| MAU | 20,000 | 20,000 | 20,000 |
| DAU | 6,000 | 6,000 | 6,000 |
| Videos/day | 200 | 600 | 1,500 |
| Video views/day | 6,000 | 24,000 | 60,000 |
| Live streams/day | 2 | 8 | 20 |
| Avg live viewers | 15 | 40 | 100 |
| Messages/day | 1,500 | 6,000 | 15,000 |
| Recharges/day | 30 | 100 | 250 |
| Gifts/day | 10 | 40 | 100 |
| Video storage/month | 60 GB | 270 GB | 1,125 GB |
| Video egress/month | 180 GB | 1,080 GB | 4,500 GB |
| Live WebRTC min/month | 1,200 | 7,200 | 27,000 |
| Live HLS min/month | 900 | 28,800 | 135,000 |
| Message storage/month | 2.25 GB | 13.5 GB | 45 GB |
| Payment tx/month | 1,500 | 4,200 | 10,500 |

---

## 6. Resource Requirements by Scenario

### Compute (Backend + Database + Redis + MediaMTX)

| Scenario | Recommended Server | vCPU | RAM | Monthly Cost (EUR) |
|----------|-------------------|------|-----|-------------------|
| A (Low) | CX23 | 2 | 4 GB | €5.49 |
| B (Expected) | CX33 | 4 | 8 GB | €8.49 |
| C (High) | CX43 | 8 | 16 GB | €15.99 |

### Storage

| Scenario | R2 Storage (GB) | R2 Class A Ops (M) | R2 Class B Ops (M) |
|----------|----------------|--------------------|--------------------|
| A (Low) | 62.25 | ~0.002 | ~0.018 |
| B (Expected) | 283.5 | ~0.006 | ~0.081 |
| C (High) | 1,170 | ~0.015 | ~0.338 |

### Bandwidth

| Scenario | CDN Egress (GB) |
|----------|----------------|
| A (Low) | 180 GB |
| B (Expected) | 1,080 GB |
| C (High) | 4,500 GB |

---

*Document version: 1.0 | Last updated: November 2026*