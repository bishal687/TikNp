# Provider Pricing Sources — TikNP Deployment Cost Audit

All pricing verified as of November 2026. USD/NPR exchange rate: 1 USD = 148.58 NPR (NRB sell rate, 21 Nov 2026).

---

## 1. Hetzner Cloud (Compute)

Source: Hetzner Cloud pricing page, post-June 2026 price increase. Prices are net ex-VAT.

| Server Type | vCPU | RAM | Storage | Monthly Price (EUR) | Monthly Price (USD) |
|-------------|------|-----|---------|---------------------|---------------------|
| CX23 | 2 | 4 GB | 80 GB NVMe | €5.49 | $5.92 |
| CX33 | 4 | 8 GB | 160 GB NVMe | €8.49 | $9.16 |
| CX43 | 8 | 16 GB | 160 GB NVMe | €15.99 | $17.25 |
| CX53 | 16 | 32 GB | 160 GB NVMe | €29.49 | $31.81 |
| Additional IPv4 | — | — | — | €0.50 | $0.54 |

### Network Traffic

| Tier | Included | Overage |
|------|----------|---------|
| Traffic per server | 20 TB | €1.00 per TB |

### EUR to USD Conversion

Using approximate rate: 1 EUR = 1.078 USD (as of Nov 2026)

- CX23: €5.49 × 1.078 = $5.92
- CX33: €8.49 × 1.078 = $9.16
- CX43: €15.99 × 1.078 = $17.25
- CX53: €29.49 × 1.078 = $31.81

---

## 2. Cloudflare R2 (Object Storage)

Source: Cloudflare R2 pricing page.

| Metric | Price |
|--------|-------|
| Storage (first 10 GB-month) | Free |
| Storage (above 10 GB-month) | $0.015 per GB-month |
| Class A operations (per 1M) | $4.50 |
| Class B operations (per 1M) | $0.36 |
| Egress | Free |
| Storage writes (Class A) | PUT, POST, DELETE, LIST |
| Storage reads (Class B) | GET |

### Free Tier

- 10 GB-month storage
- 1,000,000 Class A operations
- 10,000,000 Class B operations

---

## 3. Cloudflare CDN

Source: Cloudflare CDN pricing page.

| Tier | Price | Notes |
|------|-------|-------|
| Free | $0/mo | Unmetered bandwidth, terms restrict disproportionate video delivery |
| Pro | $20/mo | Additional security and performance features |
| Business | $200/mo | Enterprise-grade features |

No per-GB bandwidth charges on self-serve tiers.

---

## 4. Cloudflare Stream (Video)

Source: Cloudflare Stream pricing page.

| Metric | Price |
|--------|-------|
| Storage | $5 per 1,000 minutes stored |
| Delivery | $1 per 1,000 minutes delivered |
| WebRTC delivery | Billed since October 15, 2026 (included in delivery) |

### Free Tier

Not applicable — pay-as-you-go only.

---

## 5. Payment Gateways (Nepal)

| Provider | Status | Fee Structure | Setup Cost |
|----------|--------|---------------|------------|
| Khalti | Sandbox only, no merchant agreement | Not published (est. 1.5%–3.5%) | Est. Rs 20,000–30,000 |
| eSewa | Sandbox only, no merchant agreement | Not published (est. 1.5%–3.5%) | Est. Rs 20,000–30,000 |

### Notes

- Neither provider publishes fee schedules publicly
- Merchant agreement required for production
- One-time setup estimated at Rs 20,000–30,000 per gateway
- Platform fee: 10% applied internally by TikNP (not a provider fee)
- Payout disbursement to creators is currently disabled

---

## 6. Domain & SSL

| Item | Provider | Price | Notes |
|------|----------|-------|-------|
| .com domain | Cloudflare Registrar | ~$9–12/year | At-cost, no markup |
| SSL certificate | Let's Encrypt / Cloudflare | Free | Auto-renewed |
| DNS | Cloudflare | Free | Included |

---

## 7. Email Service (Not Implemented)

| Provider | Price Tier | Notes |
|----------|-----------|-------|
| SendGrid | Free: 100 emails/day | Paid plans from $15/mo |
| Mailgun | Free: 5,000 emails/3 months | Paid plans from $35/mo |
| AWS SES | $0.10 per 1,000 emails | Pay-as-you-go |

Not implemented in TikNP — required for production (verification, password reset, marketing).

---

## 8. SMS Service (Not Implemented)

| Provider | Price | Notes |
|----------|-------|-------|
| Twilio | ~$0.0075 per SMS (US) | Nepal rates vary |
| Vonage/Nexmo | ~$0.05 per SMS (Nepal est.) | Country-dependent |

Not implemented in TikNP — required for production phone verification.

---

## 9. Push Notifications (FCM — Not Implemented)

| Provider | Price | Notes |
|----------|-------|-------|
| Firebase Cloud Messaging | Free (Spark plan) | No charge for FCM itself |

Not implemented — in-app notifications only.

---

## 10. External Search Engine (Not Implemented)

| Provider | Price Tier | Notes |
|----------|-----------|-------|
| Meilisearch (self-hosted) | $0 | Runs on app server, RAM cost only |
| Elasticsearch (self-hosted) | $0 | Runs on app server, RAM cost only |
| Algolia | Free: 10,000 records | Paid from $0.98/1,000 records |

Not implemented — PostgreSQL ILIKE used for search.

---

## 11. USD/NPR Exchange Rate

| Source | Date | Buy Rate | Sell Rate | Rate Used |
|--------|------|----------|-----------|-----------|
| Nepal Rastra Bank | 2026-11-21 | 147.98 | 148.58 | 148.58 |

Conversion: USD amount × 148.58 = NPR amount

---

*Document version: 1.0 | Last updated: November 2026 | All pricing subject to change*