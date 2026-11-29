# 10_SECURITY_DESIGN.md

**Date:** 2026-11-14  
**Principle:** NestJS is the authorization authority; MediaMTX enforces media-path access via verified integration; secrets never exposed to frontend.

## 1. Threat model (key risks)

- Unauthorized publishing (stream hijack, impersonation, replay).
- Unauthorized playback/access to private streams.
- Token/stream-key leakage, replay, or long-lived credentials.
- Hook/API spoofing against internal endpoints.
- Abuse: chat spam, gift fraud/duplication, viewer-count manipulation, DoS on signaling/HTTP.
- Lateral movement via exposed management ports (MediaMTX API/metrics, DB/Redis).
- Financial integrity violations in gifts/earnings/wallet flows.

## 2. Stream publishing security

- **Credential issuance:** NestJS generates per-session, per-path, short-TTL publish tokens/keys after authenticating/authorizing the host.
- **Storage:** persist only hashes/metadata (e.g. token id, hash, expiry, revoked_at), never plaintext reusable keys in logs or client-visible long-term storage.
- **Rotation/revocation:** rotate on restart/reconnect policies; revoke on stop, moderation end, compromise suspicion, or expiry.
- **Binding:** bind credentials to `sessionId`, `hostUserId`, `nodeId/path`, protocol/role, and time window.
- **Ingest verification:** MediaMTX publish allowed only after verified auth callback/token check to NestJS (contract per v1.15.0); reject duplicates for active session.

## 3. Playback authorization

- **Access control:** enforce session visibility, user bans/kicks, geo/policy rules (if any), and entitlement checks before issuing playback descriptors.
- **WebRTC:** short-lived access tokens/credentials and authorized endpoint resolution; TURN credentials time-limited and user/session-scoped.
- **HLS:** signed/tokenized URLs or cookie/token mechanisms enforced at CDN/origin; prevent path enumeration and link sharing beyond policy.
- **Expiry/refresh:** clients must refresh on expiry; backend denies stale/invalid tokens.

## 4. NestJS ↔ MediaMTX secure communication

- **Network:** MediaMTX API/metrics and auth hooks reachable only on private networks/VPC/cluster network policies.
- **Authentication:** protect hooks with shared secret (HMAC header), mTLS, or equivalent strong mechanism; validate source/IP allowlists where feasible.
- **Least privilege:** separate credentials for metrics scraping vs control operations; no admin creds in frontend or general app config.
- **Integrity:** idempotent hook handling, replay protection (timestamps/nonces) if supported/required.

## 5. Application/API security

- **AuthN/Z:** reuse existing JWT/guards; strict resource ownership and role checks for moderation/admin/node endpoints.
- **Validation & rate limiting:** DTO validation, payload size limits, and rate limits on auth, session create/start/join, chat, gifts, reports, and token refresh.
- **WebSockets:** authenticate on connect, authorize room joins per session/viewer state, enforce per-user message/gift rates, drop on revoked access.
- **Idempotency:** required for monetary and critical state operations to prevent double-spend/duplicate transitions.
- **Audit logging:** record security-relevant events (token issuance/denial, moderation actions, admin ops, node registration/auth failures) with actor/time/context (no secrets).

## 6. Frontend security requirements

- Never embed stream keys, MediaMTX admin/API credentials, TURN static secrets, or internal node URLs in client bundles.
- Use HTTPS/WSS in non-dev; handle token expiry and re-auth flows securely.
- Apply UI gating only as UX; enforce all permissions server-side.

## 7. Infrastructure and data protection

- **Secrets management:** env-specific secret stores/K8s secrets; rotate JWT/stream/TURN/hook secrets; no secrets in git.
- **Transport:** TLS for public APIs, signaling, HLS, and hooks where traversing untrusted networks.
- **Data:** protect PII and financial records; transactional integrity for wallet/ledger/gifts/earnings; no modification of historical financial data.
- **Dependencies:** pin and scan images/packages (MediaMTX v1.15.0 baseline) in CI/CD later.

## 8. Moderation and abuse controls

- Real-time enforcement: mute/kick/ban reflected in chat and playback authorization.
- Reporting pipeline with admin review; rate-limit reports.
- Automated safeguards (optional/future): flood detection, content/rate heuristics, anomaly alerts.

## 9. Residual risks / open items

- Exact MediaMTX v1.15.0 external-auth/hook capabilities must be verified (blocking for secure integration design finalization).
- CDN tokenization model depends on provider choice.
- TURN abuse/cost control requires quotas and monitoring.
- Multi-node key/token distribution and revocation latency in distributed deployments need design/testing.


## Prompt 5 status update (2026-11-15)
- **Frontend:** Added real WebRTC modules pps/user/src/features/live/webrtc/{webrtc-types,ice-configuration,media-device-manager,connection-state,webrtc-publisher,webrtc-player}.ts; Creator Studio implements getUserMedia preview/device select/mute/camera toggle, WHIP publish flow, backend publisher verification polling, connection/status/duration UI (pps/user/src/features/live/pages/LiveCreatorStudioPage.tsx); Viewer room implements WHEP playback, autoplay/unmute/fullscreen/retry/cleanup/end-state handling (pps/user/src/features/live/pages/LiveRoomPage.tsx).
- **Backend:** Publish/playback descriptors now include WHIP/WHEP/HLS URLs, ICE servers, transport metadata; added POST /api/v1/live/sessions/:id/publisher/verify, GET /api/v1/live/sessions/:id/connection-status, POST /api/v1/live/sessions/:id/report-connection (ackend/src/live/controllers/live.controller.ts, services/live-sessions.service.ts, dto/session-actions.dto.ts); ICE config/env parsing (ackend/src/config/index.ts, mediamtx/mediamtx.config.ts, mediamtx.service.ts, mediamtx.types.ts).
- **Status:** **PARTIALLY IMPLEMENTED / NOT TESTED** for real browser↔MediaMTX streaming (no runtime Docker+DB+Redis+MediaMTX E2E executed here). Unit/build checks PASS (see Prompt 5 report).

---
## Prompt 8 status update (2026-11-15) — Monitoring, Security, Recovery (evidence-backed)
- **Implemented (code/config):** Prometheus scrape/alerting artifacts (`infrastructure/docker/monitoring/prometheus.yml`, `alerts/tiknp-alerts.yml`, `alertmanager/alertmanager.yml`, monitoring compose with Alertmanager), Grafana dashboards (`tiknp-application.json`, `tiknp-live-streaming.json`, `tiknp-live-social.json`) and Loki datasource/provisioning, centralized logging overlay configs (`infrastructure/docker-compose.logging.yml`, Loki/Promtail configs), backup/restore scripts (`infrastructure/scripts/backup-postgres.ps1`, `restore-postgres.ps1`).
- **Backend implemented:** `/api/v1/metrics` + metrics registry/service/interceptor, request-id and security headers middleware, global exception filter (sanitized 5xx), body limits/CORS hardening/shutdown hooks, liveness/readiness/streaming health separation with safer exposure (`/health/live`, `/health/ready`, restricted `/health/streaming`), internal hook-secret enforcement in production.
- **Partially implemented:** WS/gift/chat/notification/live recovery metric emission across all runtime paths, per-route rate limiting and full abuse controls, structured JSON/OTel tracing, DB pool/queue/exporter metrics, container/node/exporter dashboards, comprehensive secret-redaction audit.
- **Blocked/Not tested:** runtime stack validation (Prometheus/Grafana/Alertmanager/Loki), alert firing/external notifications, integration/security/failure simulations (MediaMTX/Redis/PostgreSQL/TURN/HLS/CDN/WS reconnect), restore test, verified MediaMTX/TURN metric names and allocation checks. Build/unit checks passed (`tsc`, `nest build`, existing + mediamtx + live-sessions tests).
- **Evidence:** `docs/live-mediamtx/PROMPT_8_SECURITY_RELIABILITY_GAP_CHECKLIST.md`, `docs/live-mediamtx/PROMPT_8_MONITORING_SECURITY_RECOVERY_REPORT.md`.
