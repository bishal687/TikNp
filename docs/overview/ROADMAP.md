# TikNP Roadmap

## Table of Contents

1. [Purpose and Status Convention](#1-purpose-and-status-convention)
2. [Source Inputs (dates preserved verbatim)](#2-source-inputs-dates-preserved-verbatim)
3. [DONE vs PLANNED Summary](#3-done-vs-planned-summary)
4. [Architecture Blueprint Phases](#4-architecture-blueprint-phases)
5. [LIVE Stage Roadmap (Stages 0–6)](#5-live-stage-roadmap-stages-0–6)
6. [LIVE Infrastructure Prompt Roadmap (Prompts 1–10)](#6-live-infrastructure-prompt-roadmap-prompts-1–10)
7. [Cost Optimization Roadmap (P1–P6)](#7-cost-optimization-roadmap-p1–p6)
8. [Design System Upgrade Phases (Phases 0–3)](#8-design-system-upgrade-phases-phases-0–3)
9. [Consolidated Phased Roadmap](#9-consolidated-phased-roadmap)
10. [Current Status vs Planned](#10-current-status-vs-planned)
11. [Related Documents](#11-related-documents)

---

## 1. Purpose and Status Convention

This roadmap merges multiple dated source documents into a single phased view. Status convention:

- **DONE** — explicitly marked complete in a source (e.g. audit completed, build/tests passing, doc produced). Does NOT imply production-ready or runtime-verified.
- **PLANNED** — specified but not executed; not started; or blocked.
- **BLOCKED** — explicitly blocked in a source (awaits approval, verification, or provider decision).

Convention: implemented ≠ production-ready; sandbox ≠ production; Stage 4 ≠ approved; Stage 6 ≠ production-ready. No status is upgraded.

---

## 2. Source Inputs (dates preserved verbatim)

| Source | Path | Date | Status |
|---|---|---|---|
| Architecture Blueprint | `docs/architecture/TIKNP_ARCHITECTURE_BLUEPRINT.md` | 2026-10-29 | Draft — pending review and approval |
| Architecture Decision Register | `docs/architecture/TIKNP_ARCHITECTURE_DECISION_REGISTER.md` | 2026-10-29 | Draft — pending review and approval |
| Open Decisions and Assumptions | `docs/architecture/TIKNP_OPEN_DECISIONS_AND_ASSUMPTIONS.md` | 2026-10-29 | Draft — pending review and approval |
| Requirements Specification | `docs/requirements/TIKNP_REQUIREMENTS_SPECIFICATION.md` | 2026-10-29 | Draft — pending review and approval |
| Requirements Traceability Matrix | `docs/requirements/TIKNP_REQUIREMENTS_TRACEABILITY_MATRIX.md` | 2026-10-29 | Draft — pending review and approval |
| Frontend–Backend Integration Matrix | `docs/integration/TIKNP_FRONTEND_BACKEND_INTEGRATION_MATRIX.md` | 2026-11-15 | PARTIALLY IMPLEMENTED (discovery started) |
| LIVE Complete Design Audit | `docs/live/TIKNP_LIVE_COMPLETE_DESIGN_AUDIT.md` | 2026-11-27 | Phase 1 only |
| LIVE MediaMTX Implementation Roadmap | `docs/live-mediamtx/13_IMPLEMENTATION_ROADMAP.md` | 2026-11-14 | Stages 0–6 defined |
| LIVE Infrastructure Implementation Roadmap | `docs/live-infrastructure/IMPLEMENTATION_ROADMAP.md` | 2026-11-14 | Prompt 1 complete |
| Cost Optimization Report | `docs/deployment-cost/COST_OPTIMIZATION_REPORT.md` | November 2026 (v1.0) | v1.0 |
| Design System Upgrade Plan | `docs/design/UPGRADE_PLAN.md` | Created 2026-11-21 | Phases 0–3 |

---

## 3. DONE vs PLANNED Summary

### DONE (per sources)

- Architecture baseline documents drafted (2026-10-29): blueprint, decision register, open decisions, requirements spec, traceability matrix.
- Decision register: ADR-001..ADR-018 accepted (Flutter/Dart, NestJS, PostgreSQL, Redis, Docker Compose, modular monolith, rule-based recommendation, Nepal-first, 10% fee, 20% commission, age 16 self-declared, min payout NPR 2,000 proposed, eSewa/Khalti subject to approval, financial correctness, E2EE requirement accepted design pending, separate admin interface, no mandatory Kafka/K8s/service mesh, replaceable components). ADR-019, ADR-020 proposed.
- Integration matrix audit produced (2026-11-15): 14 features mapped; several code fixes applied (live publish URL malformed path fixed; WS event contract aligned).
- LIVE Stage 1: `LiveModule` + entities/enums/DTOs/controllers/service; additive migration `20261115014033264-live-streaming-infra.ts`; core session APIs; publish token hash issuance; internal MediaMTX auth hook; `AppModule` registration. Build/typecheck and unit tests PASS (21/0, mediamtx-tests 5/0, live-sessions-tests).
- LIVE Stage 3 partial: real WebRTC modules; Creator Studio (getUserMedia preview/device select, WHIP publish, publisher verification polling); Viewer room (WHEP playback, retry/cleanup/end-state). NOT TESTED for real browser↔MediaMTX streaming.
- LIVE design audit Phase 1 complete (2026-11-27): routes, pages, components, API integration, mock data, design plan documented.
- LIVE Infrastructure Prompt 1 complete (architecture audit and foundation).
- Design system Phase 0 in progress: token/primitive unification (`--ds-*`), CSS contracts, a11y baseline, route/nav integrity partially done.
- Cost Optimization Report v1.0 produced (November 2026): current cost profile $136.01/mo at 20,000 MAU; optimization strategies P1–P6; optimized bill $57–85/mo.

### PLANNED / NOT DONE (per sources)

- All 75 functional requirements (FR-AUTH .. FR-ADMIN) and NFRs: `not started` at authoring (2026-10-29). Current code exists but runtime verification incomplete.
- LIVE Stage 0: BLOCKED — verified upstream MediaMTX auth-hook contract/payload for pinned 1.21.3 (vs 1.15.0 policy); TURN/ICE/CDN/public TLS; runtime E2E publish/playback.
- LIVE Stage 2: NOT started.
- LIVE Stage 3: PARTIAL / NOT TESTED (real E2E not executed).
- **LIVE Stage 4: NOT approved** (gifts, moderation, notifications, analytics). Not started.
- LIVE Stage 5: NOT started.
- **LIVE Stage 6: NOT production-ready** (no load/capacity reports, SLOs, production readiness review).
- Payments sandbox: NOT run. eSewa/Khalti proposed / awaiting provider approval. Idempotent verification NOT TESTED.
- No regulatory approval claimed (D-09 unresolved).
- No 100,000-viewer capacity claim without real load-test evidence.

---

## 4. Architecture Blueprint Phases

The architecture blueprint (draft 2026-10-29) is a single canonical baseline (Revision 0.1) rather than a phased delivery plan. Its deployment direction (§23–24):

- Local development: Docker Compose (backend, PostgreSQL, Redis) — DONE as config (`docker-compose.yml` at root); bring-up NOT verified for LIVE stack.
- Staging/Production: TBD — managed PostgreSQL/Redis, containerized backend behind load balancer, CDN for media; specific cloud vendor TBD; CI/CD TBD; no Kubernetes/service mesh mandated.

There are no numbered phases in the blueprint. The phased delivery is represented by the LIVE stage roadmap (§5), infra prompt roadmap (§6), cost optimization (§7), and design upgrade phases (§8).

Source: `docs/architecture/TIKNP_ARCHITECTURE_BLUEPRINT.md` (§23, §24), 2026-10-29.

---

## 5. LIVE Stage Roadmap (Stages 0–6)

Per `docs/live-mediamtx/13_IMPLEMENTATION_ROADMAP.md` (2026-11-14). Guiding rules: real frontend + real backend + real streaming (no mocks); additive DB changes only; NestJS controls permissions/business logic, MediaMTX is streaming engine; verify MediaMTX behavior before binding; 100k viewers is a distributed target pending load tests.

| Stage | Objective | Status | Key deliverables / notes |
|---|---|---|---|
| Stage 0 | Foundation verification (prerequisite; BLOCKED items to clear) | BLOCKED | Clone/access `bluenviron/mediamtx` pinned version; verify auth hooks, publish/play endpoints, metrics/API; validate local Docker MediaMTX bring-up with Postgres/Redis; decide CDN/TURN providers. BLOCKED: verified upstream MediaMTX auth-hook contract/payload for pinned 1.21.3 vs 1.15.0 policy; TURN/ICE/CDN/public TLS; runtime E2E publish/playback. |
| Stage 1 | Data model & core control plane (backend) | PARTIAL (implemented, runtime NOT verified) | Additive migrations/entities, session lifecycle service/state machine, node registry/heartbeat, stream assignment, secure publish/playback token issuance & storage, internal MediaMTX auth hook endpoint. Implemented PARTIAL: LiveModule, migration `20261115014033264-live-streaming-infra.ts`, core session APIs, publish token hash issuance, internal auth hook, AppModule registration. Tests PASS (tsc, build, 21/0 unit, mediamtx-tests 5/0, live-sessions-tests). NOT IMPLEMENTED/NOT TESTED: DB migration execution & runtime persistence, full node registry/assignment/heartbeat, confirmed-ingest-only LIVE transition with real MediaMTX callbacks, Redis realtime/presence/rate limits, LIVE chat/gifts/moderation/analytics APIs & WS namespace, idempotency persistence, full authz, frontend integration. |
| Stage 2 | Streaming integration (MediaMTX + backend) | NOT started | Wire MediaMTX node config/auth to NestJS; start/stop with confirmed-ingest state; playback endpoint selection (WebRTC/HLS); basic health polling/API integration; Redis-backed realtime counters/presence. |
| Stage 3 | Frontend LIVE experience (real) | PARTIAL / NOT TESTED | LIVE discovery, room, creator broadcast dashboard, WebRTC/HLS playback clients, chat WS integration, viewer list/counts, states, route/shell integration. Real WebRTC modules, Creator Studio, Viewer room present. Real browser↔MediaMTX streaming NOT E2E executed. |
| Stage 4 | Gifts, moderation, notifications, analytics | **NOT approved** | LIVE gift send (transactional/idempotent, ledger/earnings), moderation actions/reporting, LIVE notifications, session analytics aggregation. NOT approved per roadmap governance (explicit approval required before next stage); not started. |
| Stage 5 | Hybrid scale-out readiness (HLS/CDN/TURN/multi-node) | NOT started | HLS packaging/CDN integration & signed access, TURN credential service/coturn, multi-node assignment & drain, region-aware config, observability dashboards/alerts for streaming metrics. |
| Stage 6 | Hardening, load testing & controlled autoscaling | **NOT production-ready** | Security hardening/pen-test fixes, failure-injection tests, progressive load tests (WebRTC/HLS), capacity models, autoscaling/provisioning enablement with budgets/approvals, runbooks. NOT production-ready; no load/capacity reports, SLOs, or production readiness review. 100k only if demonstrated. |

Cross-cutting checkpoints: after each stage, update docs, run tests/builds, record risks, obtain explicit approval before next stage. Never run destructive migrations, modify financial record history, or expose secrets. Keep `/chat`, auth, wallet, and non-LIVE features regression-free.

Stage 1 status update (2026-11-14, foundation implementation started) and Prompt 5 status update (2026-11-15) recorded in source.

---

## 6. LIVE Infrastructure Prompt Roadmap (Prompts 1–10)

Per `docs/live-infrastructure/IMPLEMENTATION_ROADMAP.md` (2026-11-14). Governance: execute sequentially; STOP after each prompt for explicit approval. No paid cloud provisioning without explicit approval, configured credentials, and spending limits. No 100,000-viewer capacity claim without real load-test evidence.

| Prompt | Objective | Status |
|---|---|---|
| Prompt 1 | Architecture audit and foundation | COMPLETE (audit & foundation design; required docs created) |
| Prompt 2 | Infrastructure foundation and Docker/Kubernetes setup | PLANNED (not implemented) — dev compose additions for MediaMTX/coturn, K8s manifests/overlays, Terraform module structure, networking/TLS/secrets design |
| Prompt 3 | NestJS LIVE control plane | PLANNED — sessions, authorization, node registry, assignment, capacity, health, cost/budget models, scaling/infra orchestration interfaces |
| Prompt 4 | MediaMTX multi-node deployment | PLANNED — origin + WebRTC/HLS node pools, auth hook integration, node registration/heartbeat, coturn deployment, health probes |
| Prompt 5 | Hybrid WebRTC and HLS integration | PLANNED — playback API consumption, WebRTC/HLS players, recommended-mode logic, token refresh/reconnect, CDN cache/origin shielding |
| Prompt 6 | Automatic cloud provisioning | PLANNED — provisioning controller/workers, provider adapters, Terraform apply (gated), Karpenter/CA, HPA/custom metrics, budget/cost services |
| Prompt 7 | Dynamic load balancing and stream routing | PLANNED — capacity-aware scheduler, geo/latency-aware routing, drain-aware rebalancing, LB/CDN steering |
| Prompt 8 | Monitoring and infrastructure dashboard | PLANNED — Prometheus/Grafana/Alertmanager, exporters, logging stack, admin dashboard UI, monitoring APIs, RBAC |
| Prompt 9 | Cost management and security hardening | PLANNED — budget/cost services, secrets rotation, TLS/mTLS hardening, rate limits, vulnerability remediation, compliance logging/retention |
| Prompt 10 | Load testing and production readiness | PLANNED — progressive load tests (100→100k viewers as feasible), WebRTC/HLS measurements, failure/recovery drills, go/no-go report |

Global prerequisites: preserve existing functionality (auth, profiles/social, messaging, posts/feed/media, wallet/payments/coins/earnings/withdrawals, admin non-LIVE); no destructive DB migrations (additive only); PostgreSQL = persistent source of truth; Redis = transient coordination; no secrets to frontend; admin infra actions RBAC + audited; MediaMTX primary streaming engine; real metrics only.

---

## 7. Cost Optimization Roadmap (P1–P6)

Per `docs/deployment-cost/COST_OPTIMIZATION_REPORT.md` (v1.0, November 2026). Current cost profile at 20,000 MAU (Scenario B): total $136.01/mo (payment gateway fees $121.15 = 89.1%; compute $9.70; storage $4.16; domain $1.00; bandwidth $0.00 Cloudflare Free).

| Priority | Action | Effort | Monthly savings (USD) | One-time cost | Status |
|---|---|---|---|---|---|
| P1 | Negotiate payment gateway MDR to 1.5% (Khalti/eSewa) | High | $24–72 | $0 | PLANNED (requires registered business in Nepal) |
| P2 | Right-size VM to CX23 (Scenario A/B) | Low | $3.24 | $0 | PLANNED |
| P2 | 1-year Hetzner reserved instance | Low | $0.97–$1.94 | $0 | PLANNED |
| P3 | R2 storage lifecycle (90-day retention for inactive users) | Medium | $2–5 | $0 | PLANNED |
| P3 | Client-side video compression | Medium | $1–3 | Dev time | PLANNED |
| P4 | Keep self-hosted MediaMTX (do not switch to Cloudflare Stream) | N/A | $141+ avoided | $0 | DONE (already self-hosted; no change needed) |
| P5 | Don't add monitoring/search/transcoding yet | N/A | $0 avoided | $0 | DONE (deferred) |
| P6 | Domain & DNS optimization (multi-year registration, Cloudflare Registrar) | Low | ~$0–$2/year | $0 | PLANNED |

Total potential savings: $31–85/mo. Optimized monthly cost: $57–85 (down from $136) — 58%–62% reduction.

Implementation timeline (planned): Week 1 contact Khalti/eSewa; Week 2 resize VM; Week 3 R2 retention cron; Week 4 client-side compression; Week 5+ monitor and adjust.

Risks & trade-offs and "what NOT to optimize" documented in source (§5, §6).

---

## 8. Design System Upgrade Phases (Phases 0–3)

Per `docs/design/UPGRADE_PLAN.md` (created 2026-11-21, source audit `DESIGN_AUDIT.md`).

| Phase | Focus | Status |
|---|---|---|
| Phase 0 | Foundation (in progress) | IN PROGRESS — token/primitive unification (`--ds-*`, 0 hex literals), `ui/Button`/`ui/Input` aligned, `ui/Card` tokenized; CSS contracts added (wallet/recharge classes); a11y baseline (Dialog, Tabs, Input/Textarea, Tooltip, Progress); route/nav integrity partially done (dead `/short-dramas` fixed, `/terms`, `/privacy`, `/admin/governance` added); encoding/corruption batch PENDING (25 files); doc sync PENDING |
| Phase 1 | Shared layout & state patterns | PLANNED — standardize page shells, loading/error/empty states, chart/table wrappers |
| Phase 2 | Page-group migration (by priority) | PLANNED — Auth/settings/help; Wallet/earnings; Feed/discovery/profile/social; Creator/LIVE; Admin centres |
| Phase 3 | Cleanup | PLANNED — remove dead routers/pages/components, consolidate style systems, visual regression pass at 375/430/768/1024/1440 with reduced-motion and keyboard checks |

Verification per batch: `git diff --check`; `pnpm -C apps/user lint` / `typecheck` / `build`; manual keyboard pass; grep guards (no new hardcoded hex; no U+FFFD/BOM).

---

## 9. Consolidated Phased Roadmap

| Phase / Stage | Scope | Sources | Status |
|---|---|---|---|
| Phase A — Foundations (baseline docs) | Architecture blueprint, decision register, open decisions, requirements spec & traceability matrix drafted | docs/architecture/*, docs/requirements/* (2026-10-29) | DONE (draft, pending review/approval) |
| Phase B — Integration audit | 14-feature frontend↔backend matrix; code fixes (publish URL, WS contract) | docs/integration/* (2026-11-15) | DONE (audit; PARTIALLY IMPLEMENTED / NOT TESTED) |
| Phase C — LIVE Stage 0 | Foundation verification | docs/live-mediamtx/* (2026-11-14) | BLOCKED |
| Phase D — LIVE Stage 1 | Data model & core control plane | docs/live-mediamtx/* (2026-11-14) | PARTIAL (code + tests pass; runtime NOT verified) |
| Phase E — LIVE Stage 3 partial | Frontend LIVE (discovery/studio/room) | docs/live-mediamtx/*, docs/live/* (2026-11-14 / 2026-11-27) | PARTIAL / NOT TESTED |
| Phase F — Design System Phase 0 | Foundation tokens, a11y, route integrity | docs/design/* (2026-11-21) | IN PROGRESS |
| Phase G — Cost optimization P1–P6 | Payment MDR negotiation, right-sizing, storage lifecycle, MediaMTX retention | docs/deployment-cost/* (Nov 2026) | PLANNED (P4/P5 already in effect) |
| Phase H — LIVE Infrastructure Prompts 2–10 | Docker/K8s, control plane, MediaMTX multi-node, WebRTC/HLS, provisioning, routing, monitoring, cost/security hardening, load testing | docs/live-infrastructure/* (2026-11-14) | PLANNED (Prompt 1 DONE; sequential, approval-gated) |
| Phase I — LIVE Stage 4 | Gifts, moderation, notifications, analytics | docs/live-mediamtx/* (2026-11-14) | **NOT approved** / not started |
| Phase J — LIVE Stage 5 | Hybrid scale-out readiness | docs/live-mediamtx/* (2026-11-14) | NOT started |
| Phase K — LIVE Stage 6 | Hardening, load testing, controlled autoscaling | docs/live-mediamtx/* (2026-11-14) | **NOT production-ready** |
| Phase L — Requirements implementation | All 75 FRs + NFRs (all `not started` at authoring) | docs/requirements/* (2026-10-29) | NOT started / runtime verification incomplete |
| Phase M — Payments production | eSewa/Khalti sandbox run, provider approval, idempotent verification | docs/integration/*, docs/requirements/* | sandbox NOT run; NOT TESTED |

---

## 10. Current Status vs Planned

| Roadmap element | Planned | Current status | Confidence |
|---|---|---|---|
| Architecture baseline | Draft 2026-10-29, pending review/approval | Draft 2026-10-29, pending review/approval | Draft |
| 16 accepted ADRs | Accepted (ADR-001..018) | Recorded as accepted; client stack (Flutter vs React) discrepancy NOT VERIFIED | NOT VERIFIED |
| All FRs + NFRs | `not started` at authoring | `not started` at authoring; current code present but runtime verification incomplete | NOT TESTED |
| LIVE Stage 0 | Foundation verification | BLOCKED | BLOCKED |
| LIVE Stage 1 | Control plane + migration | PARTIAL implemented; build/tests PASS; runtime NOT verified | NOT TESTED |
| LIVE Stage 2 | Streaming integration | NOT started | NOT TESTED |
| LIVE Stage 3 | Frontend LIVE experience | PARTIAL / NOT TESTED | NOT TESTED |
| LIVE Stage 4 | Gifts/moderation/notifications/analytics | **NOT approved**; not started | NOT approved |
| LIVE Stage 5 | Hybrid scale-out | NOT started | NOT TESTED |
| LIVE Stage 6 | Hardening/load testing/autoscaling | **NOT production-ready** | NOT TESTED |
| Infra Prompts 2–10 | Sequential, approval-gated | Prompt 1 DONE; Prompts 2–10 PLANNED | PLANNED |
| Cost optimization P1–P6 | $136→$57–85/mo | P4/P5 in effect; P1–P3, P6 PLANNED | PLANNED |
| Design phases 0–3 | Foundation → migration → cleanup | Phase 0 IN PROGRESS; Phases 1–3 PLANNED | IN PROGRESS |
| Payments sandbox | eSewa/Khalti provider approval | sandbox NOT run; idempotent verification NOT TESTED | NOT TESTED |

---

## 11. Related Documents

- Project overview: `PROJECT_OVERVIEW.md`
- Product requirements: `PRODUCT_REQUIREMENTS.md`
- Features and modules: `FEATURES_AND_MODULES.md`
- Architecture blueprint: `../architecture/TIKNP_ARCHITECTURE_BLUEPRINT.md`
- Architecture decision register: `../architecture/TIKNP_ARCHITECTURE_DECISION_REGISTER.md`
- Open decisions and assumptions: `../architecture/TIKNP_OPEN_DECISIONS_AND_ASSUMPTIONS.md`
- Requirements specification: `../requirements/TIKNP_REQUIREMENTS_SPECIFICATION.md`
- Requirements traceability matrix: `../requirements/TIKNP_REQUIREMENTS_TRACEABILITY_MATRIX.md`
- Frontend–backend integration matrix: `../integration/TIKNP_FRONTEND_BACKEND_INTEGRATION_MATRIX.md`
- LIVE complete design audit: `../live/TIKNP_LIVE_COMPLETE_DESIGN_AUDIT.md`
- LIVE MediaMTX implementation roadmap: `../live-mediamtx/13_IMPLEMENTATION_ROADMAP.md`
- LIVE infrastructure implementation roadmap: `../live-infrastructure/IMPLEMENTATION_ROADMAP.md`
- Cost optimization report: `../deployment-cost/COST_OPTIMIZATION_REPORT.md`
- Design system upgrade plan: `../design/UPGRADE_PLAN.md`

---

*Document control: consolidated roadmap. Dates and evidence filenames preserved verbatim. Unknowns marked UNKNOWN / NOT VERIFIED / NOT TESTED / PENDING / NOT approved / NOT production-ready. No status upgraded (planned ≠ implemented; implemented ≠ production-ready; sandbox ≠ production; Stage 4 NOT approved; Stage 6 NOT production-ready; code-reviewed ≠ runtime-verified).*
