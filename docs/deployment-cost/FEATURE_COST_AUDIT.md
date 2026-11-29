# Feature Cost Audit — TikNP

Per-feature breakdown of infrastructure costs at 20,000 MAU. Each feature lists the components it consumes, the cost driver, and the expected monthly cost range across the three usage scenarios.

---

## Methodology

- Compute costs are shared across all features (backend, database, Redis, MediaMTX on same VM)
- Storage costs scale with data volume
- Bandwidth costs scale with egress volume
- Live streaming costs scale with concurrent viewers and duration
- Payment costs scale with transaction volume
- USD/NPR rate: 148.58

---

## 1. Auth & User Management

| Component | Cost Driver | Scenario A | Scenario B | Scenario C |
|-----------|-------------|------------|------------|------------|
| Backend compute (shared) | API requests | Included | Included | Included |
| Database storage | User profiles | Included | Included | Included |
| Redis cache | Sessions | Included | Included | Included |
| Email verification | Not implemented | $0 | $0 | $0 |
| SMS verification | Not implemented | $0 | $0 | $0 |
| OAuth | Not implemented | $0 | $0 | $0 |

**Monthly cost: $0 additional** (shared compute only)

**Notes:** No email/SMS/OAuth implemented. Production requires email service (~$15/mo SendGrid) and SMS (~$50/mo for Nepal).

---

## 2. Posts & Media Upload

| Component | Cost Driver | Scenario A | Scenario B | Scenario C |
|-----------|-------------|------------|------------|------------|
| R2 storage | Video files | $0.75 | $3.38 | $14.06 |
| R2 Class A ops | Upload PUTs | $0.01 | $0.03 | $0.07 |
| R2 Class B ops | Presigned URL GETs | $0.01 | $0.03 | $0.12 |
| Backend compute | Upload handling | Included | Included | Included |
| ffmpeg transcoding | Not available | $0 | $0 | $0 |
| Thumbnail generation | Not available | $0 | $0 | $0 |

**Monthly cost:**
- Scenario A: ~$0.77
- Scenario B: ~$3.44
- Scenario C: ~$14.25

**Notes:** Storage only. No transcoding or thumbnails — videos served as-is. This reduces cost but degrades UX on slow connections.

---

## 3. Feed & Content Discovery

| Component | Cost Driver | Scenario A | Scenario B | Scenario C |
|-----------|-------------|------------|------------|------------|
| Backend compute | Feed queries | Included | Included | Included |
| Database | Post queries (ILIKE) | Included | Included | Included |
| Search | PostgreSQL ILIKE | Included | Included | Included |
| External search | Not implemented | $0 | $0 | $0 |

**Monthly cost: $0 additional** (shared compute only)

**Notes:** ILIKE search on PostgreSQL. At 20,000 MAU with growing post volume, this will become slow. External search engine (Meilisearch/Elasticsearch) would add RAM cost on the VM.

---

## 4. Follows & Social Graph

| Component | Cost Driver | Scenario A | Scenario B | Scenario C |
|-----------|-------------|------------|------------|------------|
| Backend compute | Follow/unfollow | Included | Included | Included |
| Database | Follow relationships | Included | Included | Included |

**Monthly cost: $0 additional** (shared compute only)

---

## 5. Hashtags & Explore

| Component | Cost Driver | Scenario A | Scenario B | Scenario C |
|-----------|-------------|------------|------------|------------|
| Backend compute | Hashtag queries | Included | Included | Included |
| Database | Hashtag/post lookups | Included | Included | Included |

**Monthly cost: $0 additional** (shared compute only)

---

## 6. Notifications (In-App Only)

| Component | Cost Driver | Scenario A | Scenario B | Scenario C |
|-----------|-------------|------------|------------|------------|
| Redis | Unread counts | Included | Included | Included |
| Backend compute | Notification creation | Included | Included | Included |
| Push (FCM) | Not implemented | $0 | $0 | $0 |
| Email | Not implemented | $0 | $0 | $0 |
| SMS | Not implemented | $0 | $0 | $0 |

**Monthly cost: $0 additional** (shared compute only)

**Notes:** In-app notifications only. No push, email, or SMS. Users must open the app to see notifications.

---

## 7. Messaging (Socket.IO WebSocket)

| Component | Cost Driver | Scenario A | Scenario B | Scenario C |
|-----------|-------------|------------|------------|------------|
| Backend compute | WebSocket connections | Included | Included | Included |
| R2 storage | Message attachments | $0.03 | $0.17 | $0.56 |
| R2 Class B ops | Attachment downloads | $0.01 | $0.05 | $0.16 |
| Database | Message history | Included | Included | Included |

**Monthly cost:**
- Scenario A: ~$0.04
- Scenario B: ~$0.22
- Scenario C: ~$0.72

**Notes:** WebSocket connections handled by the backend VM. Message attachments stored in R2. No end-to-end encryption.

---

## 8. Wallet & Payments (Khalti + eSewa)

| Component | Cost Driver | Scenario A | Scenario B | Scenario C |
|-----------|-------------|------------|------------|------------|
| Backend compute | Payment callbacks | Included | Included | Included |
| Database | Transaction records | Included | Included | Included |
| Payment gateway fees | ~2.5% est. per recharge | Est. Rs 3,750 | Est. Rs 15,000 | Est. Rs 37,500 |
| Platform fee | 10% internal | Revenue, not cost | Revenue, not cost | Revenue, not cost |

**Monthly provider fee estimate:**
- Scenario A: ~Rs 3,750 (~$25.24)
- Scenario B: ~Rs 15,000 (~$100.96)
- Scenario C: ~Rs 37,500 (~$252.39)

**Notes:** Gateway fees not published — estimates based on typical Nepal payment processor rates (1.5%–3.5%). One-time setup: Rs 20,000–30,000 per gateway. Payouts to creators are currently disabled.

---

## 9. Earnings (Creator Revenue)

| Component | Cost Driver | Scenario A | Scenario B | Scenario C |
|-----------|-------------|------------|------------|------------|
| Backend compute | Revenue calculation | Included | Included | Included |
| Database | Earnings records | Included | Included | Included |
| Revenue policy | Pending | N/A | N/A | N/A |

**Monthly cost: $0 additional** (shared compute only)

**Notes:** Revenue policy not yet finalized. 10% platform fee applied internally. No payout disbursement implemented.

---

## 10. Gifts

| Component | Cost Driver | Scenario A | Scenario B | Scenario C |
|-----------|-------------|------------|------------|------------|
| Backend compute | Gift transactions | Included | Included | Included |
| Database | Gift records | Included | Included | Included |
| R2 storage | Gift assets | Included in posts | Included in posts | Included in posts |

**Monthly cost: $0 additional** (shared compute only)

---

## 11. Withdrawals

| Component | Cost Driver | Scenario A | Scenario B | Scenario C |
|-----------|-------------|------------|------------|------------|
| Backend compute | Withdrawal requests | Included | Included | Included |
| Database | Withdrawal records | Included | Included | Included |
| Payout API | Disabled | $0 | $0 | $0 |

**Monthly cost: $0 additional**

**Notes:** Payouts disabled — creators cannot withdraw earnings yet.

---

## 12. Live Streaming (MediaMTX)

| Component | Cost Driver | Scenario A | Scenario B | Scenario C |
|-----------|-------------|------------|------------|------------|
| Backend compute | Live session mgmt | Included | Included | Included |
| MediaMTX server | Same VM as backend | Included | Included | Included |
| Bandwidth (WebRTC/HLS) | Viewer minutes | Included in CDN | Included in CDN | Included in CDN |
| TURN server | Optional, not deployed | $0 | $0 | $0 |

**Monthly cost: $0 additional** (shared compute and bandwidth)

**Notes:** MediaMTX runs on the same VM as the backend. Bandwidth counted under CDN/egress. At higher scale, MediaMTX may need a dedicated server.

---

## 13. Media Processing

| Component | Cost Driver | Scenario A | Scenario B | Scenario C |
|-----------|-------------|------------|------------|------------|
| ffprobe | Metadata extraction | $0 | $0 | $0 |
| ffmpeg transcoding | Not installed | $0 | $0 | $0 |
| Thumbnail generation | Not implemented | $0 | $0 | $0 |

**Monthly cost: $0**

**Notes:** Only ffprobe available for metadata. No video transcoding or thumbnail generation. Videos served at original quality and format.

---

## 14. Storage (S3-compatible Presigned URLs)

| Component | Cost Driver | Scenario A | Scenario B | Scenario C |
|-----------|-------------|------------|------------|------------|
| Backend compute | URL generation | Included | Included | Included |
| R2 storage | Object storage | See Posts section | See Posts section | See Posts section |

**Monthly cost: $0 additional** (storage counted per feature)

---

## 15. Observability

| Component | Cost Driver | Scenario A | Scenario B | Scenario C |
|-----------|-------------|------------|------------|------------|
| Prometheus | Not deployed | $0 | $0 | $0 |
| Grafana | Not deployed | $0 | $0 | $0 |
| Loki | Not deployed | $0 | $0 | $0 |
| Alertmanager | Not deployed | $0 | $0 | $0 |
| Application logging | Stdout only | $0 | $0 | $0 |

**Monthly cost: $0**

**Notes:** Observability code exists but no production monitoring stack deployed. Optional: Prometheus + Grafana on same VM adds ~0.5–1 GB RAM usage.

---

## 16. Feature Cost Summary

| Feature | Scenario A | Scenario B | Scenario C | Primary Cost Driver |
|---------|------------|------------|------------|---------------------|
| Auth & Users | $0 | $0 | $0 | Shared compute |
| Posts & Media | $0.77 | $3.44 | $14.25 | R2 storage |
| Feed & Discovery | $0 | $0 | $0 | Shared compute |
| Follows | $0 | $0 | $0 | Shared compute |
| Hashtags & Explore | $0 | $0 | $0 | Shared compute |
| Notifications | $0 | $0 | $0 | Shared compute (Redis) |
| Messaging | $0.04 | $0.22 | $0.72 | R2 storage (attachments) |
| Wallet & Payments | $25.24 | $100.96 | $252.39 | Gateway fees (est.) |
| Earnings | $0 | $0 | $0 | Shared compute |
| Gifts | $0 | $0 | $0 | Shared compute |
| Withdrawals | $0 | $0 | $0 | Shared compute |
| Live Streaming | $0 | $0 | $0 | Shared compute + CDN |
| Media Processing | $0 | $0 | $0 | None (ffprobe only) |
| Storage | $0 | $0 | $0 | R2 (counted above) |
| Observability | $0 | $0 | $0 | None (not deployed) |
| **Feature subtotal** | **$26.05** | **$104.62** | **$267.36** | |

---

## 17. Implementation Gaps Affecting Cost

| Gap | Feature Affected | Cost Impact if Fixed |
|-----|-----------------|---------------------|
| No ffmpeg transcoding | Posts | +$0 (saves cost, degrades UX) |
| No thumbnails | Posts | +$0 (saves cost, degrades UX) |
| No email service | Auth | ~$15/mo (SendGrid) |
| No SMS service | Auth | ~$50/mo (Nepal SMS) |
| No push notifications | Notifications | $0 (FCM free) |
| No external search | Search | +RAM on VM (~$0) |
| No CDN | Posts/Live | $0 (Cloudflare free tier) |
| No payouts | Withdrawals | $0 (disabled) |
| No production monitoring | Observability | $0 (optional stack) |

---

*Document version: 1.0 | Last updated: November 2026*