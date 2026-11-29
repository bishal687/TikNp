# 18 — MediaMTX Health Integration (Prompt 2)

**Date:** 2026-11-14

## 1. Backend integration
- **Service:** `backend/src/mediamtx/mediamtx.service.ts` (`checkHealth`, `getEndpointConfiguration`)
- **Client:** `backend/src/mediamtx/mediamtx.client.ts` (timed probe/GET to internal MediaMTX API)
- **Health endpoint:** `GET /api/v1/health/streaming` (`backend/src/health/controllers/health.controller.ts`, `health.service.ts`)
- Existing `GET /api/v1/health` remains unchanged in behavior (DB check).

## 2. Reported states
| Condition | `status` | `issue` | `reachable` |
|---|---|---|---|
| Integration disabled (`MEDIAMTX_ENABLED=false`) | `disabled` | `disabled` | `false` |
| Missing/invalid config | `degraded` | `configuration_error` | `false` |
| API 401/403 | `degraded` | `authentication_failure` | `false` |
| Timeout/abort | `unhealthy` | `network_timeout` | `false` |
| Connection error/non-OK (other) | `unhealthy` | `unavailable` | `false` |
| Successful probe (`/v3/config/global/get`) | `healthy` | `reachable` | `true` |

## 3. Response shape (actual fields)
```json
{
  "success": true,
  "message": "Streaming health check completed",
  "data": {
    "status": "healthy|degraded|unhealthy|disabled",
    "issue": "reachable|unavailable|authentication_failure|configuration_error|network_timeout|disabled",
    "reachable": true,
    "message": "...",
    "checkedAt": "ISO-8601",
    "latencyMs": 0,
    "api": { "endpoint": "<internal base url>" },
    "endpoints": {
      "publicWebrtcBaseUrl": "...|null",
      "publicHlsBaseUrl": "...|null",
      "publicPlaybackBaseUrl": "...|null",
      "publishBaseUrl": "...|null",
      "metricsConfigured": false,
      "externalAuthEnabled": false
    }
  }
}
```
Notes: does **not** return internal credentials or sensitive secrets. Internal API endpoint value is included for diagnostics; restrict endpoint access in production if needed.

## 4. Probing method
- Default probe: `GET {MEDIAMTX_API_URL}/v3/config/global/get` with optional Basic auth, `Accept: application/json`, bounded timeout.
- **Verification:** path support must be confirmed against running MediaMTX v1.15.0 (NOT TESTED in runtime here).

## 5. Failure detection guarantees
- Distinguishes disabled/config/auth/timeout/unreachable/reachable states as classified above.
- Does **not** guarantee media-plane health (WebRTC ICE, HLS segment generation, publisher presence) — control-plane/API reachability only.

## 6. Testing status
- Unit logic: covered by `backend/test/unit/mediamtx-tests.ts` (mocked). **Execution status:** see completion report.
- Runtime integration with live MediaMTX container: **NOT TESTED/BLOCKED** in this run (see completion report).
---
## Prompt 8 status update (2026-11-15) — Monitoring, Security, Recovery (evidence-backed)
- **Implemented (code/config):** Prometheus scrape/alerting artifacts (`infrastructure/docker/monitoring/prometheus.yml`, `alerts/tiknp-alerts.yml`, `alertmanager/alertmanager.yml`, monitoring compose with Alertmanager), Grafana dashboards (`tiknp-application.json`, `tiknp-live-streaming.json`, `tiknp-live-social.json`) and Loki datasource/provisioning, centralized logging overlay configs (`infrastructure/docker-compose.logging.yml`, Loki/Promtail configs), backup/restore scripts (`infrastructure/scripts/backup-postgres.ps1`, `restore-postgres.ps1`).
- **Backend implemented:** `/api/v1/metrics` + metrics registry/service/interceptor, request-id and security headers middleware, global exception filter (sanitized 5xx), body limits/CORS hardening/shutdown hooks, liveness/readiness/streaming health separation with safer exposure (`/health/live`, `/health/ready`, restricted `/health/streaming`), internal hook-secret enforcement in production.
- **Partially implemented:** WS/gift/chat/notification/live recovery metric emission across all runtime paths, per-route rate limiting and full abuse controls, structured JSON/OTel tracing, DB pool/queue/exporter metrics, container/node/exporter dashboards, comprehensive secret-redaction audit.
- **Blocked/Not tested:** runtime stack validation (Prometheus/Grafana/Alertmanager/Loki), alert firing/external notifications, integration/security/failure simulations (MediaMTX/Redis/PostgreSQL/TURN/HLS/CDN/WS reconnect), restore test, verified MediaMTX/TURN metric names and allocation checks. Build/unit checks passed (`tsc`, `nest build`, existing + mediamtx + live-sessions tests).
- **Evidence:** `docs/live-mediamtx/PROMPT_8_SECURITY_RELIABILITY_GAP_CHECKLIST.md`, `docs/live-mediamtx/PROMPT_8_MONITORING_SECURITY_RECOVERY_REPORT.md`.
