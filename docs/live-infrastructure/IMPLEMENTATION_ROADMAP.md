# IMPLEMENTATION_ROADMAP.md

**Project:** TikNP Dynamic LIVE Streaming Platform  
**Date:** 2026-11-14  
**Status:** Prompt 1 complete (audit & foundation design). Future prompts not implemented.  
**Governance:** Execute sequentially; **STOP after each prompt for explicit approval**. No paid cloud provisioning without explicit approval, configured credentials, and spending limits. No 100,000-viewer capacity claim without real load-test evidence.

## Global prerequisites (all prompts)

- Preserve existing TikNP functionality (auth, profiles/social, messaging, posts/feed/media, wallet/payments/coins/earnings/withdrawals, admin non-LIVE surfaces).
- No destructive DB migrations; additive schema only.
- PostgreSQL = persistent source of truth; Redis = transient coordination.
- No secrets/credentials exposed to frontend; admin infra actions RBAC + audited.
- MediaMTX primary streaming engine; no mandatory paid streaming SDKs.
- Real metrics and evidence-based reporting only.

---

## PROMPT 1 — Architecture audit and foundation (COMPLETE)

- **Objective:** Inspect entire repository, document current state/gaps, and produce target architecture, security, data, autoscaling, hybrid streaming, and implementation roadmap.
- **Files/modules involved:** Repository-wide read-only inspection; documentation under `docs/live-infrastructure/`.
- **Dependencies:** None.
- **Implementation tasks (completed):** Audit frontend/backend/infra/MediaMTX/auth/WebSockets/env; classify gaps; design 4-layer architecture, cloud abstraction, DB/security/autoscaling/hybrid streaming; create required docs and completion report.
- **Testing requirements:** N/A (documentation/audit phase). Verify docs reflect actual repo evidence.
- **Acceptance criteria:** All Prompt 1 required documents created; findings evidence-based; no unintended code changes.
- **Approval checkpoint:** **Explicit approval required before PROMPT 2.**

## PROMPT 2 — Infrastructure foundation and Docker/Kubernetes setup

- **Objective:** Establish local/dev and cluster-ready infrastructure scaffolding for control/streaming/data/observability planes without paid provisioning.
- **Files/modules involved (expected):** `docker-compose*.yml` (dev extensions), `infra/terraform/**` modules/env skeletons, `infra/kubernetes/**` base/overlays, `backend/Dockerfile` (prod-grade path), env templates/docs, networking/TLS/secrets design artifacts.
- **Dependencies:** Prompt 1 approved; environment decisions (namespaces, domains, cert approach).
- **Implementation tasks:** Dev compose additions for MediaMTX/coturn (local), K8s manifests/overlays (dev/staging/prod separation), Terraform module structure + provider abstraction stubs, network segmentation plan, secrets management integration plan, deployment/environment documentation.
- **Testing requirements:** `docker compose config`/local bring-up validation (non-paid), manifest lint/render (`kubectl kustomize`/`helm template` if used), `terraform fmt/validate` (no apply to paid resources), doc walkthrough.
- **Acceptance criteria:** Reproducible dev infra scaffolding, IaC/K8s structure committed, clear env matrix and deployment guide, no cloud resources created.
- **Approval checkpoint:** **STOP for explicit approval before PROMPT 3.**

## PROMPT 3 — NestJS LIVE control plane

- **Objective:** Implement LIVE domain backend: sessions, authorization, node registry, assignment, capacity, health, cost/budget models, scaling/infra orchestration interfaces (integration-ready).
- **Files/modules involved (expected):** `backend/src/live*/**` or approved module layout, entities/migrations, DTOs/controllers/services/guards, Redis coordination utilities, config extensions, admin APIs (RBAC), OpenAPI/docs.
- **Dependencies:** Prompt 2 approved; DB conventions/ID strategy confirmed; auth integration points.
- **Implementation tasks:** Add modules (`LiveSession`, `StreamAuthorization`, `StreamNode`, `StreamAssignment`, `StreamCapacity`, `AutoScaling`, `Infrastructure`, `StreamHealth`, `CostManagement`, `LiveMonitoring`), persistent entities and additive migrations, token issuance/verification, node/heartbeat APIs, assignment logic, budget/spend-limit enforcement, event recording.
- **Testing requirements:** Unit/integration tests for tokens, state transitions, assignment/capacity logic, budget gates; migration dry-run in dev DB; API contract tests; security review of authz paths.
- **Acceptance criteria:** Control-plane APIs functional in dev, PostgreSQL/Redis responsibilities enforced, audited admin actions, no regression to existing modules.
- **Approval checkpoint:** **STOP for explicit approval before PROMPT 4.**

## PROMPT 4 — MediaMTX multi-node deployment

- **Objective:** Deploy and integrate distributed MediaMTX + coturn with secure ingest/playback foundations.
- **Files/modules involved (expected):** MediaMTX/coturn configs, K8s manifests/charts for streaming pools, backend integration/services for node health and auth hooks, networking/LB/UDP configs, runbooks.
- **Dependencies:** Prompts 2–3 approved; staging environment available; secrets/TLS strategy.
- **Implementation tasks:** Origin + WebRTC/HLS-capable node pools, auth hook integration, node registration/heartbeat, stream routing primitives, coturn deployment and credential flow, health/readiness probes, protocol-specific validation.
- **Testing requirements:** End-to-end publish/playback in dev/staging (WebRTC direct/TURN, HLS generation), failover/drain simulations (non-destructive), security tests for auth hooks and private APIs.
- **Acceptance criteria:** Multi-node streaming topology operational in test environment, secure token-based access, documented limitations/validated behaviors.
- **Approval checkpoint:** **STOP for explicit approval before PROMPT 5.**

## PROMPT 5 — Hybrid WebRTC and HLS integration

- **Objective:** Deliver end-user playback flows with intelligent protocol selection and CDN-ready HLS delivery.
- **Files/modules involved (expected):** `apps/user` player components/hooks, playback endpoint integration in backend, HLS.js integration, CDN configuration/IaC hooks, caching/auth rules, reconnect/error handling.
- **Dependencies:** Prompts 3–4 approved; CDN/provider decisions as applicable.
- **Implementation tasks:** Playback API consumption, WebRTC and HLS players, recommended-mode logic, token refresh/reconnect, quality/error telemetry, CDN cache/origin shielding configuration (where in scope).
- **Testing requirements:** Cross-browser/device playback tests, protocol fallback and reconnect scenarios, latency/buffer measurements, authorization negative tests, CDN cache behavior verification.
- **Acceptance criteria:** Reliable hybrid playback in staging, measured behavior documented, no regression to existing video/feed features.
- **Approval checkpoint:** **STOP for explicit approval before PROMPT 6.**

## PROMPT 6 — Automatic cloud provisioning

- **Objective:** Implement budget-gated automatic provisioning and node lifecycle management integrated with Kubernetes autoscaling.
- **Files/modules involved (expected):** Provisioning controller/workers, provider adapters, Terraform apply workflows (gated), Karpenter/CA configs, HPA/custom metrics adapters, budget/cost services and events.
- **Dependencies:** Prompts 2–4 approved; provider credentials (secure), budgets/limits configured, observability signals available.
- **Implementation tasks:** Multi-signal scaling evaluation, provision/deprovision workflows, safe drain/termination guards, spend estimation/enforcement, admin enable/disable and approvals, audit/event persistence.
- **Testing requirements:** Simulated scale events in staging, failure/rollback drills, cost-limit enforcement tests, idempotency/concurrency tests, security review of credential handling.
- **Acceptance criteria:** Automated scaling operates only within configured limits, no unsafe terminations, full audit trail, provisioning disabled by default until explicitly enabled.
- **Approval checkpoint:** **STOP for explicit approval before PROMPT 7.**

## PROMPT 7 — Dynamic load balancing and stream routing

- **Objective:** Optimize placement and traffic routing across origins/edges/regions with health- and capacity-aware decisions.
- **Files/modules involved (expected):** Assignment/routing services, LB/ingress/DNS configs, endpoint resolution/caching, region-aware policies, client reconnection guidance.
- **Dependencies:** Prompts 3–6 approved; multi-node/region topology available for testing.
- **Implementation tasks:** Capacity-aware scheduler enhancements, geo/latency-aware routing (as feasible), drain-aware rebalancing for new sessions, integration with LB/CDN steering, resilience to node/zone failures.
- **Testing requirements:** Routing correctness under load, failover and drain scenarios, regional simulations (if applicable), performance impact analysis.
- **Acceptance criteria:** Stable routing with measurable improvements/targets met in staging, no session placement on unhealthy/draining nodes, documented constraints.
- **Approval checkpoint:** **STOP for explicit approval before PROMPT 8.**

## PROMPT 8 — Monitoring and infrastructure dashboard

- **Objective:** Deliver production-grade observability and a real-data admin infrastructure dashboard.
- **Files/modules involved (expected):** Prometheus/Grafana/Alertmanager configs, exporters/instrumentation, logging stack configs, `apps/user`/admin dashboard UI, monitoring APIs, RBAC.
- **Dependencies:** Prompts 2–7 signals available; metric schemas stabilized.
- **Implementation tasks:** Instrument control/streaming/infra, deploy/configure observability stack, build dashboards (overview, nodes, autoscaling, cost, capacity), alert rules/runbooks, secure access controls.
- **Testing requirements:** Metric correctness/coverage checks, alert firing tests, dashboard data validation against known loads, access control tests.
- **Acceptance criteria:** Dashboards and alerts reflect real telemetry; admin-only sensitive controls enforced; no mock production metrics.
- **Approval checkpoint:** **STOP for explicit approval before PROMPT 9.**

## PROMPT 9 — Cost management and security hardening

- **Objective:** Finalize cost governance and harden security across all planes for production readiness.
- **Files/modules involved (expected):** Budget/cost services, provider billing/estimate integrations (as approved), secrets/rotation tooling, network policies, audit logging enhancements, penetration/remediation items, documentation.
- **Dependencies:** Prompts 6–8 approved; operational policies defined.
- **Implementation tasks:** Enforce budgets/approvals/suspensions, refine estimates vs actuals, secrets rotation, TLS/mTLS hardening, rate limits, webhook/auth hardening, vulnerability remediation, compliance-oriented logging/retention.
- **Testing requirements:** Security testing (authz, token, network exposure), cost guardrail simulations, audit log verification, backup/restore procedure validation (where applicable).
- **Acceptance criteria:** Documented hardened posture, verified cost controls, no critical unresolved security findings for in-scope components.
- **Approval checkpoint:** **STOP for explicit approval before PROMPT 10.**

## PROMPT 10 — Load testing and production readiness

- **Objective:** Validate scalability, resilience, and operational readiness with evidence; produce go/no-go report.
- **Files/modules involved (expected):** Load test harness/scripts, test environment configs, results/reports under `docs/live-infrastructure/`, runbooks and SLOs as defined.
- **Dependencies:** Prompts 2–9 approved; staging/prod-like environment and observability in place.
- **Implementation tasks:** Progressive load tests (100 → 1k → 5k → 10k → 25k → 50k → 100k viewers as feasible), WebRTC (direct/TURN) and HLS (CDN/origin split) measurements, failure/recovery drills, rollback and backup verification, final readiness assessment.
- **Testing requirements:** Real playback verification (no simulated success), metric capture for CPU/RAM/network/packet loss/latency/success rates/cache/origin/recovery/cost; repeatability where possible.
- **Acceptance criteria:** Evidence-backed capacity/cost results, completed readiness checklist, final status **READY / CONDITIONALLY READY / NOT READY** with justification.
- **Approval checkpoint:** Final stakeholder approval for production launch based on report.

---

## Documentation and reporting cadence (future prompts)

Each prompt must deliver: files created/modified/removed, build/test results, blockers, and a prompt completion report in `docs/live-infrastructure/` (or as specified), then await explicit approval.
