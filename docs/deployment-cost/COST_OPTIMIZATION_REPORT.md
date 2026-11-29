# Cost Optimization Report — TikNP

Strategies to reduce the monthly deployment cost for TikNP at 20,000 MAU, ranked by impact and implementation effort.

---

## 1. Current Cost Profile (Expected Scenario B)

| Category | Monthly Cost (USD) | % of Total | Optimization Potential |
|----------|-------------------|------------|----------------------|
| Payment gateway fees | $121.15 | 89.1% | High (negotiate rates) |
| Compute | $9.70 | 7.1% | Medium (right-size, reserve) |
| Storage | $4.16 | 3.1% | Medium (lifecycle, compression) |
| Domain | $1.00 | 0.7% | Low (already minimal) |
| Bandwidth | $0.00 | 0.0% | N/A (Cloudflare Free) |
| **Total** | **$136.01** | **100%** | |

**Key insight:** Payment gateway fees dominate at 89% of the bill. Infrastructure is only ~11% (~$15.86/mo).

---

## 2. Optimization Strategies

### P1 — Payment Gateway Fee Negotiation (Highest Impact)

| Action | Current | Optimized | Monthly Savings |
|--------|---------|-----------|-----------------|
| Negotiate Khalti/eSewa MDR | 2.5% est. | 1.5% | ~$48.46 (Scenario B) |
| Consolidate to one gateway | 2 gateways | 1 gateway | ~$0 (setup savings only) |
| Encourage wallet balance usage | Direct recharges | Preloaded wallets | ~$0 (fee on recharge only) |

**Estimated savings:** $24–72/month (Scenario B), depending on negotiated rate

**Implementation:** Contact Khalti and eSewa merchant sales. Requires registered business in Nepal.

**Effort:** High (business development, legal agreements)

---

### P2 — Right-Size Compute (Medium Impact)

| Action | Current | Optimized | Monthly Savings |
|--------|---------|-----------|-----------------|
| CX33 → CX23 (Scenario A/B) | 4 vCPU / 8 GB | 2 vCPU / 4 GB | $3.24/mo |
| Hetzner reserved instance (1 yr) | On-demand | 1-year reserved | ~10–20% off |
| Hetzner reserved instance (3 yr) | On-demand | 3-year reserved | ~20–30% off |

**Estimated savings:** $3.24–$2.91/mo (compute only)

**Implementation:** Change docker-compose, resize Hetzner server. Downtime during resize (~5–10 min).

**Effort:** Low

---

### P3 — R2 Storage Lifecycle (Medium Impact)

| Action | Current | Optimized | Monthly Savings |
|--------|---------|-----------|-----------------|
| Delete inactive user content | No retention policy | 90-day deletion for inactive users | ~$1–2/mo |
| Compress videos before upload | Original files | Compress client-side | ~$1–3/mo |
| Use R2 Intelligent-Tiering | N/A | Not available on R2 | N/A |

**Estimated savings:** $2–5/month

**Implementation:** Add retention cron job, client-side compression in React app

**Effort:** Medium

---

### P4 — Cloudflare Stream vs Self-Hosted MediaMTX

For live streaming, compare costs:

| Option | Storage | Delivery | Total (Scenario C: 135,000 HLS min) |
|--------|---------|----------|-------------------------------------|
| Self-hosted MediaMTX on Hetzner | $0 (included in VM) | $0 (included in 20 TB) | $0 additional |
| Cloudflare Stream | $6.75 (135K/1K × $5) | $135.00 (135K/1K × $1) | $141.75 |

**Recommendation:** Keep self-hosted MediaMTX on Hetzner. Cloudflare Stream is ~100× more expensive for this volume.

**Implementation:** No change needed — already self-hosted.

---

### P5 — Eliminate Unnecessary Services

| Service | Status | Cost | Action |
|---------|--------|------|--------|
| Monitoring (Prometheus/Grafana/Loki) | Not deployed | $0 | Keep not deployed until needed |
| External search engine | Not deployed | $0 | Keep ILIKE until search volume justifies RAM upgrade |
| ffmpeg transcoding | Not installed | $0 | Keep not installed (saves cost, degrades UX) |
| Email service | Not implemented | $0 | Add only when verification required |
| SMS service | Not implemented | $0 | Add only when phone verification required |
| TURN server (coturn) | Not deployed | $0 | Deploy only if WebRTC connectivity issues |

**Estimated savings:** $0 (already not deployed) — avoid adding prematurely

---

### P6 — Domain & DNS Optimization

| Action | Current | Optimized | Savings |
|--------|---------|-----------|---------|
| Register domain for multiple years | 1 year | 2–5 years | ~$0–$2/year |
| Use Cloudflare Registrar (at-cost) | Already using | Continue | Already optimal |

**Estimated savings:** Minimal (~$1/year)

---

## 3. Optimization Roadmap

| Priority | Action | Effort | Monthly Savings (USD) | One-Time Cost |
|----------|--------|--------|----------------------|---------------|
| P1 | Negotiate payment gateway MDR to 1.5% | High | $24–72 | $0 |
| P2 | Right-size VM to CX23 (if Scenario A/B) | Low | $3.24 | $0 |
| P2 | 1-year Hetzner reserved instance | Low | $0.97–$1.94 | $0 |
| P3 | R2 storage lifecycle (90-day retention) | Medium | $2–5 | $0 |
| P3 | Client-side video compression | Medium | $1–3 | Dev time |
| P4 | Keep self-hosted MediaMTX (don't switch to Stream) | N/A | $141+ avoided | $0 |
| P5 | Don't add monitoring/search/transcoding yet | N/A | $0 avoided | $0 |
| **Total potential savings** | | | **$31–85/mo** | **$0** |

---

## 4. Optimized Bill (Expected Scenario B)

| Category | Current | Optimized | Savings |
|----------|---------|-----------|---------|
| Payment gateway fees | $121.15 | $48.46–$72.69 | $48.46–$72.69 |
| Compute | $9.70 | $6.46–$8.73 | $0.97–$3.24 |
| Storage | $4.16 | $1.16–$2.16 | $2–3 |
| Domain | $1.00 | $1.00 | $0 |
| Bandwidth | $0.00 | $0.00 | $0 |
| **Total** | **$136.01** | **$57.08–$84.58** | **$51.43–$78.93** |

**Optimized monthly cost: $57–85 (down from $136)** — 58%–62% reduction

---

## 5. Risks & Trade-offs

| Optimization | Risk | Mitigation |
|--------------|------|------------|
| Negotiate lower MDR | May require volume commitment | Start with 1.5%, renegotiate at scale |
| Right-size to CX23 | Performance degradation at peak | Monitor CPU/RAM, scale up if needed |
| 90-day content retention | User content loss | Clear policy communication, export option |
| Client-side compression | Upload failures on slow network | Fallback to original upload, quality settings |
| No transcoding | Poor UX on slow connections | Adaptive bitrate via client, warn users |
| No monitoring | Blind to outages | Add Prometheus+Grafana before production |
| No external search | Slow search at scale | Add Meilisearch when ILIKE becomes slow |

---

## 6. What NOT to Optimize (Already Free/Optimal)

| Item | Current Cost | Why Not to Change |
|------|-------------|-------------------|
| Cloudflare CDN | $0 | Free tier is unmetered |
| Cloudflare DNS | $0 | Already free |
| SSL (Let's Encrypt/Cloudflare) | $0 | Already free |
| FCM push notifications | $0 | Free (not yet implemented) |
| MediaMTX self-hosted | $0 (in VM) | 100× cheaper than Cloudflare Stream |
| Hetzner 20 TB traffic | Included | 20,000 MAU won't exceed 20 TB |

---

## 7. Implementation Timeline

| Week | Action |
|------|--------|
| Week 1 | Contact Khalti/eSewa for merchant rates |
| Week 2 | Resize VM to CX23 if usage is Scenario A/B |
| Week 3 | Implement R2 90-day retention cron job |
| Week 4 | Add client-side video compression |
| Week 5+ | Monitor and adjust based on actual usage |

---

*Document version: 1.0 | Last updated: November 2026*