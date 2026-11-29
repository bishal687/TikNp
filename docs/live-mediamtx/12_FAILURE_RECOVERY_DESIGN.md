# 12_FAILURE_RECOVERY_DESIGN.md

**Date:** 2026-11-14  
**Goal:** Detect, contain, recover, and communicate failures across client, control plane, streaming nodes, and dependencies without false "live" states.

## 1. State model (source of truth = NestJS + verified signals)

Distinguish and persist/emit states:
- **created** → session record exists, not publishing
- **preparing/starting** → publish credentials issued, ingest not yet confirmed
- **live** → ingest/publish **confirmed active** (hook/health/API signal) and session not ended
- **interrupted/reconnecting** → previously live but ingest/health lost within grace period
- **ending** → stop requested/in progress
- **ended** → clean termination with final stats
- **failed** → unrecoverable error (reason recorded)

**Rule:** UI must never mark live solely on user action; it reflects backend-confirmed state.

## 2. Failure scenarios and handling

| Scenario | Detection | Backend response | Frontend/UX | Recovery |
|---|---|---|---|---|
| **Creator disconnect/network loss** | Missing ingest heartbeat/hook, MediaMTX path inactive | Transition live→interrupted, start grace timer, notify viewers | "Reconnecting…" state, countdown/grace indicator | Auto-resume if publisher reconnects with valid token within window; else end/fail |
| **Viewer disconnect** | WS disconnect, missed heartbeats | Mark viewer session inactive, decrement realtime counts (idempotent) | Reconnect flow, resume playback on rejoin | Re-issue playback descriptor/token; resync chat/counts |
| **Temporary network failures** | Client errors, timeouts, ICE failures | No false state change unless ingest/viewer truth changes | Retry/backoff, fallback (WebRTC→HLS) when allowed | Exponential backoff, endpoint refresh |
| **MediaMTX node failure** | Heartbeat loss, API/metrics unreachable, health probe fail | Mark node unhealthy, stop new assignments, invalidate affected endpoints, mark sessions interrupted/failed per impact | "Stream interrupted/unavailable", reconnect attempts | Reassign/restart node (ops), issue new endpoints; viewers/publisher reconnect; drain before removal |
| **Redis interruption** | Client errors/timeouts in services | Degrade realtime counts/presence (fallback to DB/polling where safe), protect critical transactions in Postgres | Possible delayed counts/chat delivery indicators | Reconnect Redis, rebuild transient state from DB/active signals |
| **Backend interruption** | 5xx/timeouts, WS drops | N/A (clients detect) | Global retry/offline states, preserve local UI context | Stateless recovery on restart; idempotent retries; reconcile session state from DB + node signals |
| **Expired stream authorization** | 401/403 on publish/play or hook deny | Deny access, audit event | Prompt refresh/rejoin; clear error messaging | Request new token/endpoint; rotate credentials if needed |
| **Duplicate stream publishing** | Second publish attempt for same session/path | Reject/terminate conflicting publisher per policy, keep authoritative ingest | Show conflict error to duplicate publisher | Enforce single-publisher lock/assignment in DB/Redis |
| **Reconnection (publisher/viewer)** | Valid resumed session within policy | Validate tokens/state, rebind viewer/publisher session | Seamless/visible reconnect UX | Issue fresh credentials/endpoints; resync timeline/chat metadata as applicable |
| **Session recovery after partial outage** | Reconciler compares DB state vs node active streams | Correct drift (e.g. mark ended if node confirms gone, or interrupted) with audit | Updated session status | Periodic reconciliation jobs and on-demand admin repair tools (future) |

## 3. Timeouts and grace periods (configurable)

- Publish startup timeout (preparing→failed if no ingest).
- Ingest heartbeat/grace window (live→interrupted→ended).
- Viewer heartbeat TTL for realtime count accuracy.
- Token TTLs (short) with refresh paths.
- Reconciliation interval for node/session drift.

## 4. Data consistency and idempotency

- **Transactions:** session transitions with uniqueness constraints; all monetary operations atomic and idempotent.
- **Event handling:** hooks/callbacks and WS events processed idempotently (dedupe keys/sequence where possible).
- **Redis:** treat as cache/coordination; rebuildable from DB and current node truth.
- **Analytics:** tolerate minor transient count inaccuracies; reconcile with persisted snapshots/events.

## 5. Operational recovery

- **Node drain:** stop new assignments, wait for sessions to end or migrate (if supported), then remove.
- **Rollback:** config/deployment rollbacks for MediaMTX/control plane with compatibility checks.
- **Runbooks (future):** restart procedures, credential rotation, incident escalation, CDN/origin failover.
- **Backups:** Postgres backups/WAL and restore drills (out of scope to execute here; required before production).

## 6. User-facing communication

- Clear, specific states: connecting, live, reconnecting, ended, unavailable, permission denied.
- Actionable errors (retry, rejoin, check permissions/device) without exposing sensitive internals.
- Preserve trust: no optimistic "live" without confirmation.

## 7. Testing requirements (implementation stage)

- Chaos/failure injection: kill publisher, drop node, expire tokens, Redis outage, duplicate publish attempts.
- Verify idempotency, no double charges, correct state transitions, and UI accuracy.
- Load-test reconnect storms and grace-period behavior.

---
## Prompt 8 status update (2026-11-15) — Monitoring, Security, Recovery (evidence-backed)
- **Implemented (code/config):** Prometheus scrape/alerting artifacts (`infrastructure/docker/monitoring/prometheus.yml`, `alerts/tiknp-alerts.yml`, `alertmanager/alertmanager.yml`, monitoring compose with Alertmanager), Grafana dashboards (`tiknp-application.json`, `tiknp-live-streaming.json`, `tiknp-live-social.json`) and Loki datasource/provisioning, centralized logging overlay configs (`infrastructure/docker-compose.logging.yml`, Loki/Promtail configs), backup/restore scripts (`infrastructure/scripts/backup-postgres.ps1`, `restore-postgres.ps1`).
- **Backend implemented:** `/api/v1/metrics` + metrics registry/service/interceptor, request-id and security headers middleware, global exception filter (sanitized 5xx), body limits/CORS hardening/shutdown hooks, liveness/readiness/streaming health separation with safer exposure (`/health/live`, `/health/ready`, restricted `/health/streaming`), internal hook-secret enforcement in production.
- **Partially implemented:** WS/gift/chat/notification/live recovery metric emission across all runtime paths, per-route rate limiting and full abuse controls, structured JSON/OTel tracing, DB pool/queue/exporter metrics, container/node/exporter dashboards, comprehensive secret-redaction audit.
- **Blocked/Not tested:** runtime stack validation (Prometheus/Grafana/Alertmanager/Loki), alert firing/external notifications, integration/security/failure simulations (MediaMTX/Redis/PostgreSQL/TURN/HLS/CDN/WS reconnect), restore test, verified MediaMTX/TURN metric names and allocation checks. Build/unit checks passed (`tsc`, `nest build`, existing + mediamtx + live-sessions tests).
- **Evidence:** `docs/live-mediamtx/PROMPT_8_SECURITY_RELIABILITY_GAP_CHECKLIST.md`, `docs/live-mediamtx/PROMPT_8_MONITORING_SECURITY_RECOVERY_REPORT.md`.
