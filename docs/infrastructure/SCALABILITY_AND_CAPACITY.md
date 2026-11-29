# Scalability and Capacity

**Consolidated from:** `docs/live-infrastructure/LIVE_AUTOSCALING_DESIGN.md`, `docs/live-mediamtx/11_SCALABILITY_DESIGN.md`, `docs/deployment-cost/*`.  
**Date:** cost study Nov 2026 (1 USD = 148.58 NPR). Consolidated 2026-11-27.  
**Status:** Design + cost estimates. 100k concurrency NOT TESTED. Prices are dated estimates, not quotes.

## Table of Contents

1. [Scaling dimensions](#scaling-dimensions)
2. [Autoscaling design](#autoscaling)
3. [100k target](#100k)
4. [Deployment cost study (20k MAU)](#cost-study)
5. [Assumptions (20k MAU)](#assumptions)
6. [Monthly bill scenarios](#monthly-bill)
7. [Provider pricing](#provider-pricing)
8. [Optimization P1-P6](#optimization)
9. [Current status vs planned](#current-status-vs-planned)

## Scaling dimensions

- API/backend horizontal replicas (HPA on CPU/memory + custom metrics).
- MediaMTX streaming nodes (WebRTC/HLS capacity) — stateful-ish; multi-node routing deferred.
- Data layer: Postgres connections, Redis throughput, object storage bandwidth.
- Network: UDP 8189 media, TURN (3478), ingress/CDN.
- Node/VM provisioning via autoscaler (Karpenter/Cluster Autoscaler) — documented only, not implemented.

## Autoscaling design

Multi-signal autoscaling (CPU alone insufficient for streaming): CPU, memory, active streams/viewers, WebRTC sessions, HLS connections, ICE failures, queue depth. HPA for backend pods; custom metrics for MediaMTX. Karpenter/Cluster Autoscaler for nodes. Safety: no scale-down/drain of MediaMTX nodes with active LIVE sessions (future control-plane enforcement). Pod scaling via replica adjustment; node scaling requires cloud integration (Terraform/provider) — documented, not implemented.

## 100k target

100k concurrent target NOT TESTED. No load test evidence. Capacity numbers below are estimates. Multi-node MediaMTX, TURN at scale, CDN, and DB tuning required and unimplemented.

## Deployment cost study (20k MAU)

Study: 20,000 MAU, Hetzner primary, Nov 2026, 1 USD = 148.58 NPR. Scenarios A/B/C. See `docs/deployment-cost/*` for full detail.

## Assumptions (20k MAU)

- DAU 6,000 (30% of MAU).
- Usage assumptions per `USER_USAGE_ASSUMPTIONS.md`: video uploads, feed views, live sessions, messages, gifts, storage growth.
- Provider pricing sources dated Nov 2026; Hetzner primary. Prices are estimates.

## Monthly bill scenarios

| Scenario | Monthly (USD) | Notes |
|---|---|---|
| A | $25.93 | Minimal / lowest-cost |
| B | $136.01 | Recommended baseline (use this; source §1 vs §3 mismatch noted — use $136.01 for B) |
| C | $490.68 | Full-featured / higher scale |

Note: source documents show a §1 vs §3 mismatch for scenario B; consolidated value used: $136.01. Preserve original numbers when citing.

## Provider pricing

Hetzner primary (Nov 2026, 1 USD = 148.58 NPR). Alternatives: DigitalOcean, AWS, GCP, Azure (higher). Pricing sources: `PROVIDER_PRICING_SOURCES.md`. All figures dated estimates; verify before procurement.

## Optimization P1-P6

Optimization report lists P1-P6 actions saving $31-85/mo (e.g., right-sizing, reserved instances, CDN caching, storage lifecycle, autoscale-to-zero non-prod, DB tuning). Apply incrementally; measure before/after. See `COST_OPTIMIZATION_REPORT.md`.

## Current status vs planned

- Cost study: documented estimates only; no real billing.
- Autoscaling: design documented; not implemented (HPA/Karpenter absent).
- 100k concurrency: NOT TESTED.
- Multi-node MediaMTX, TURN at scale, CDN: not implemented.
- Prices dated Nov 2026; revalidate before any purchase.

## Cross-links

Siblings: `DOCKER_AND_LOCAL_INFRASTRUCTURE.md`, `STORAGE_AND_MEDIA_PROCESSING.md`, `DEPLOYMENT_GUIDE.md`, `MONITORING_AND_OBSERVABILITY.md`. Related: `../live/LIVE_WEBRTC_AND_MEDIAMTX.md`, `../development/ENVIRONMENT_CONFIGURATION.md`.
