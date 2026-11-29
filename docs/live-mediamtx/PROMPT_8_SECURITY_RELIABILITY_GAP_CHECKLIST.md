# Prompt 8 - Security and Reliability Gap Checklist (Pre-Implementation)
Date: 2026-11-15
Scope: Monitoring, security hardening, alerting, health management, failure recovery for TikNP LIVE (Prompt 8)

## Inspection Sources
- Docs reviewed: 10_SECURITY_DESIGN.md, 11_SCALABILITY_DESIGN.md, 12_FAILURE_RECOVERY_DESIGN.md, 14_MEDIAMTX_DOCKER_IMPLEMENTATION.md, 16_STREAMING_NETWORK_CONFIGURATION.md, 17_STREAMING_SECURITY_CONFIGURATION.md, 18_MEDIAMTX_HEALTH_INTEGRATION.md, 19_LOCAL_STREAMING_SETUP.md, PROMPT_1-3 reports.
- Implementation inspected: backend NestJS (app/bootstrap, health, mediamtx adapter, auth/jwt/refresh, live gateway/service/controller/internal hooks, wallet/earnings/gifts/notifications), root+infrastructure Docker compose, monitoring overlay (Prometheus/Grafana foundation only), MediaMTX config.
- Prior prompt completion reports missing: PROMPT_4/5/6/7 reports not found in docs/live-mediamtx; current LIVE social/gift/moderation implementation state must be verified from source and treated as potentially incomplete.

## Gaps (Security)
- [ ] No Helmet/security headers middleware configured in backend bootstrap.
- [ ] No global/API rate limiting or request size limits beyond Nest defaults; auth/WS/chat/gift endpoints lack explicit throttling guards.
- [ ] CORS origins loaded from env but no explicit method/header hardening review beyond defaults; credentials enabled.
- [ ] ValidationPipe configured globally (whitelist/forbid/transform) - present; per-endpoint DTO coverage for all live/internal paths needs verification.
- [ ] JWT strategy rejects missing user but access token secret fallback 'change-in-production'/'fallback-secret' allowed in code paths; weak-secret startup enforcement missing.
- [ ] Refresh token cookie set under /api/v1/auth path (good) but SameSite lax in non-prod; secure cookies depend on NODE_ENV only.
- [ ] Internal live/mediamtx hook endpoint protected by optional shared secret header only; no mTLS, replay protection, IP allowlist, or strict auth required when secret unset in misconfig.
- [ ] /api/v1/health/streaming exposes internal reachability/status info without auth; liveness/readiness separation not implemented.
- [ ] MediaMTX management/metrics ports not host-published in infra compose (good), but RTSP exposed by default in infra compose; MediaMTX external auth/publish-read authorization integration not fully verified end-to-end.
- [ ] WebSocket /live authenticates on connect but lacks per-event payload validation guards, per-user/event rate limits, room authorization rechecks on all events, token expiry handling beyond initial verify, and cross-room isolation hardening review.
- [ ] Structured logging/request-correlation IDs not implemented; sensitive-field redaction policy not enforced centrally.
- [ ] No dependency/container image vulnerability scanning evidence in repo; secrets management relies on env/.env examples.

## Gaps (Observability & Monitoring)
- [ ] No Prometheus metrics endpoint/instrumentation in backend (no prom-client/metrics module).
- [ ] Monitoring stack is foundation-only: Prometheus scrapes placeholders, Grafana has single markdown dashboard, no Alertmanager, no Loki/Promtail/log aggregation, no OpenTelemetry.
- [ ] No application metrics (HTTP, latency, errors, auth failures, rate limits, DB pool, Redis, WS, queues) and no LIVE/gift/chat/notification operational metrics.
- [ ] MediaMTX metrics scrape configured but metric names/availability not verified against running pinned version.
- [ ] No dashboards for application, live streaming, or live social ops; no alert rules.

## Gaps (Health, Recovery, Resilience)
- [ ] Only basic health (DB SELECT 1) and streaming dependency probe endpoints exist; no /health/live, /health/ready, dependency/readiness separation, or safe unauthenticated responses.
- [ ] No graceful shutdown hooks for HTTP/WS/Redis/DB/background workers.
- [ ] Redis disconnect/reconnect behavior partially logged but no recovery metrics, presence/chat coordination recovery strategy, or circuit-breaker/retry/backoff controls for live flows.
- [ ] PostgreSQL failure handling relies on TypeORM/runtime defaults; no explicit pool limits/transaction retry/idempotency audit for all critical live/gift paths in this prompt scope.
- [ ] No automated node-failure recovery orchestration beyond existing services (if any); no recovery event logging/metrics with bounded retries.
- [ ] HLS/CDN and TURN failure monitoring/recovery limited to config/health hints; TURN alloc checks not implemented.
- [ ] Frontend live connection/error UX states not audited/updated in this pass.

## Gaps (Backup, Testing, Evidence)
- [ ] No backup/restore scripts, schedules, retention/encryption config, or restore-test evidence in repo for PostgreSQL/config/monitoring.
- [ ] No security/failure simulation test suites added for Prompt 8 criteria; no runtime integration/failure test execution possible without test environment (Docker/DB/Redis/MediaMTX/TURN).
- [ ] Documentation not yet updated with Prompt 8 evidence; implementation report not yet created.

## Planned Remediation (this pass)
- Add metrics/logging/health/security hardening primitives in backend with safe defaults and env-driven config.
- Expand infrastructure monitoring configs (Prometheus/Alertmanager/Loki/Grafana dashboards) as code artifacts; mark runtime validation as NOT TESTED/BLOCKED where applicable.
- Implement/strengthen recovery-safe behaviors in live/media/auth hot paths where low-risk.
- Add targeted tests for implemented logic; run available unit/build checks.
- Update original docs with evidence-backed statuses and create PROMPT_8_MONITORING_SECURITY_RECOVERY_REPORT.md.
