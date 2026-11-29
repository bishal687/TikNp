# LIVE Security

**Project:** TikNP LIVE  
**Scope:** Threat model, publish/view tokens, hook auth, TURN/ICE, mTLS/service tokens, kill-switches, Stage 2.5 controls, Prompt 8 gap checklist, CORS/port exposure, hardcoded creds  
**Canonical status source:** `docs/live-mediamtx/STAGE_4_READINESS_GATE_REPORT.md` (2026-11-27) — **Stage 4 NOT APPROVED, not production-ready**  
**MediaMTX:** v1.21.3 (WHIP/WHEP)  
**Backend:** NestJS control plane; Postgres authoritative; Redis presence  

---

## Table of Contents

1. [Current status vs planned](#current-status-vs-planned)
2. [Threat model](#threat-model)
3. [Short-lived publish/view tokens](#short-lived-publish-view-tokens)
4. [Hook auth (fail-closed, timingSafeEqual, dev bypass)](#hook-auth)
5. [TURN/ICE (empty creds = HIGH)](#turn-ice)
6. [mTLS / service tokens](#mtls-service-tokens)
7. [Kill-switches](#kill-switches)
8. [Stage 2.5 controls](#stage-25-controls)
9. [Prompt 8 security gap checklist](#prompt-8-security-gap-checklist)
10. [CORS / 9997-9998 exposure risks](#cors-9997-9998-exposure-risks)
11. [Hardcoded test credentials finding](#hardcoded-test-credentials-finding)
12. [Cross-references](#cross-references)
13. [Unknowns](#unknowns)

---

## Current status vs planned

| Area | Current status (canonical, 2026-11-27) | Planned |
|------|----------------------------------------|---------|
| Threat model | Documented (`10_SECURITY_DESIGN.md`, `LIVE_SECURITY_ARCHITECTURE.md`); design-stage, not pen-tested | Production pen-test |
| Publish/view tokens | Short-lived, hashed in DB, claims (sessionPublicId, hostUserId, role, exp/nbf/jti); revocation on end; runtime publish-path security blocked by WHIP auth timeout (2026-11-19) | Real MediaMTX publish E2E verification |
| Hook auth | Fail-closed, `timingSafeEqual`, `MEDIAMTX_ALLOW_INSECURE_HOOK_IN_DEV` dev-only; prod rejects missing secret | Runtime hook allow/deny verification |
| TURN/ICE | Empty/missing TURN credentials = HIGH risk; TURN-TCP/TLS fallback chain not verified | TURN credential service, prod ICE config |
| mTLS/service tokens | Design only (`LIVE_SECURITY_ARCHITECTURE.md` 3.4); not implemented in repo | mTLS/workload identity for node-to-control-plane |
| Kill-switches | Design only (`LIVE_SECURITY_ARCHITECTURE.md` 10): disable provisioning/sessions, drain mode, revoke tokens | Implemented runbooks |
| Stage 2.5 controls | ParseUUIDPipe, rate-limit guards, visibility/block checks — code added, unit-tested, runtime NOT verified | Distributed rate limiting, runtime security E2E |
| Prompt 8 gap checklist | 23 security gaps identified; baseline hardening implemented (headers, CIDs, sanitized 5xx, liveness/readiness); rate limiting partial; secrets in logs not audited | Full audit, global rate limiting, secret redaction |
| CORS / 9997-9998 | MediaMTX API/metrics exposed to host (9997/9998) in dev compose; CORS origins from env, no explicit hardening review | Bind to 127.0.0.1 in prod, strict CORS |
| Hardcoded test creds | `stage22creator1` / `TestPass123!` in harnesses + docs; rotation NOT confirmed | Credential rotation, env var injection |

> "COMPLETE"/"ALL GATES PASSED" claims from earlier reports (e.g. `STAGE_4_BASELINE_AUDIT.md` 2026-11-22) are **superseded history**. The 2026-11-27 readiness gate is canonical: **Stage 4 NOT APPROVED**.

---

## Threat model

Source: `10_SECURITY_DESIGN.md` (2026-11-14, section 1), `LIVE_SECURITY_ARCHITECTURE.md` (2026-11-14, section 1).

### Key risks

| # | Threat | Description |
|---|--------|-------------|
| 1 | Unauthorized publishing | Stream hijack, impersonation, replay |
| 2 | Unauthorized playback | Access to private streams without entitlement |
| 3 | Token/stream-key leakage | Replay or long-lived credentials |
| 4 | Hook/API spoofing | Spoofing internal MediaMTX auth hook / control endpoints |
| 5 | Abuse | Chat spam, gift fraud/duplication, viewer-count manipulation, DoS on signaling/HTTP |
| 6 | Lateral movement | Exposed management ports (MediaMTX API/metrics, DB/Redis) |
| 7 | Financial integrity | Gifts/earnings/wallet flow violations |

### Trust boundaries

```
Untrusted (Browser/App Clients, Publisher Devices, Public Internet)
  --> Edge (CDN, Load Balancers/Ingress) --> Control Plane (NestJS LIVE APIs, PostgreSQL, Redis)
  --> Streaming Plane (MediaMTX Nodes, coturn)
Control Plane --> Streaming Plane (private auth hooks)
Infra (K8s API, Terraform, Cloud APIs) -- highly restricted, never reachable from public clients
```

**Rules:** MediaMTX management APIs, Kubernetes APIs, Terraform runners, and cloud credentials are never reachable from public clients. Dev compose contains default credentials and exposed ports; must not be treated as production-secure (`LIVE_SECURITY_ARCHITECTURE.md` section 11).

---

## Short-lived publish/view tokens

Source: `LIVE_SECURITY_ARCHITECTURE.md` (2026-11-14, section 3.2), `10_SECURITY_DESIGN.md` (2026-11-14, section 2), `STAGE_2_SESSION_MANAGEMENT_IMPLEMENTATION_REPORT.md` (2026-11-16, section 4.2/4.6).

### Publish tokens

- NestJS generates per-session, per-path, short-TTL publish tokens/keys after authenticating/authorizing the host
- Storage: persist only hashes/metadata (token id, hash, expiry, `revoked_at`), never plaintext reusable keys in logs or client-visible long-term storage
- Rotation/revocation: rotate on restart/reconnect; revoke on stop, moderation end, compromise suspicion, or expiry
- Binding: bound to `sessionId`, `hostUserId`, `nodeId/path`, protocol/role, and time window
- Ingest verification: MediaMTX publish allowed only after verified auth callback/token check to NestJS; reject duplicates for active session

### Token claims

| Claim | Purpose |
|-------|---------|
| `sessionPublicId` | Bound session |
| `hostUserId` | Publisher/creator identity |
| `role` | `publisher` or `viewer` |
| `exp` / `nbf` | Validity window |
| `jti` | Replay tracking (if needed) |
| audience/scope | Protocol/ingest type constraints |

### Viewer playback authorization

- Access control enforces session visibility, user bans/kicks, geo/policy rules, entitlement before issuing playback descriptors
- WebRTC: short-lived access tokens/credentials and authorized endpoint resolution; TURN credentials time-limited and user/session-scoped
- HLS: signed/tokenized URLs or cookie/token mechanisms at CDN/origin; prevent path enumeration and link sharing beyond policy
- Expiry/refresh: clients must refresh on expiry; backend denies stale/invalid tokens

### Revocation

- `publish_token_revoked_at` set on END/CANCEL/force-terminate
- `authorizePublish` checks `publish_token_revoked_at`; revoked token denies new publish
- Read denied for inactive/ended sessions
- **Rule: revoked tokens are never restored** (authority rule #7)
- Late auth callback after terminal state rejected (`markPublishingByPath`/`confirmPublishingState` guard terminal states)

### Limitations

- Publisher-token runtime verification against real MediaMTX blocked by WHIP auth callback timeout (Stage 2.2, 2026-11-19); no claim of production publish security E2E
- Token revocation checked on new auth requests only; existing MediaMTX sessions continue until disconnect (MediaMTX v1.21.3 does not re-authenticate existing WebRTC sessions)
- Multi-node key/token distribution and revocation latency not designed/tested

---

## Hook auth

Source: `STAGE_1_CRITICAL_INTEGRATION_REPAIR_REPORT.md` (2026-11-15, GAP-006/SEC-02), `STAGE_1_IMPLEMENTATION_REPORT_2026-11-16.md` (2026-11-16, section 6), `STAGE_4_READINESS_GATE_REPORT.md` (2026-11-27, security review), `PROMPT_8_MONITORING_SECURITY_RECOVERY_REPORT.md` (2026-11-15, section 2).

### Endpoint

`POST /api/v1/internal/live/mediamtx/auth` — MediaMTX external HTTP auth hook, called by MediaMTX for `publish`/`read` actions with payload `{ip, user, password, token, action, path, protocol, id, query, userAgent}`.

### Fail-closed enforcement

- Hook secret validated via header or `hookSecret` query parameter
- `crypto.timingSafeEqual` used for secret comparison (constant-time)
- Missing/misconfigured secret rejected in secure environments (`production`, `staging`)
- Rejected by default in development **unless** `MEDIAMTX_ALLOW_INSECURE_HOOK_IN_DEV=true` explicitly set (local-dev-only escape hatch)
- Missing auth header/query secret rejected; incorrect secret rejected
- Publish denied for invalid/expired/revoked token, unknown/invalid path/state (`authorizePublish`)
- Read denied for unknown/inactive/ended sessions (`authorizeRead`)
- Node endpoints (`/register`, `/heartbeat`, list) require valid hook secret
- No secret values logged/printed

### Dev bypass

- `MEDIAMTX_ALLOW_INSECURE_HOOK_IN_DEV=true` + empty hook secret in `docker-compose.yml` — dev-only, must not be production config
- Readiness gate (2026-11-27): dev auth bypass in prod config = **PASS — code verified only** (no production deployment config verified); CAUTION
- MediaMTX v1.21.3 doesn't support `authHTTPHookSecret`; dev bypass enabled, hook secret cleared (`STAGE_2_RUNTIME_VERIFICATION_AND_COMPLETION_REPORT.md`, 2026-11-22)

### Auth hook timeout blocker (Stage 2.2, 2026-11-19)

- MediaMTX external HTTP auth callback to backend times out during actual WHIP publish: `Post "http://host.docker.internal:3001/api/v1/internal/live/mediamtx/auth": context deadline exceeded`
- MediaMTX rejects publish with 401; no active publisher confirmed; backend cannot verify/transition to LIVE
- Resolved by 2026-11-22 (auth hook uses container-to-container `http://backend:3001/...`; `STAGE_2_RUNTIME_VERIFICATION_AND_COMPLETION_REPORT.md`)

### Limitations

- In production/staging, missing `MEDIAMTX_HOOK_SECRET` causes request rejection at hook boundary; strict startup-failure-on-misconfig not globally enforced beyond `MediaMtxConfigService.validateForUse()`
- No mTLS, replay protection, IP allowlist, or strict auth required when secret unset in misconfig (Prompt 8 gap)
- Dedicated automated tests for hook controller cases (valid/missing/invalid secret, revoked/expired token) **NOT ADDED/EXECUTED**

---

## TURN/ICE (empty creds = HIGH)

Source: `LIVE_SECURITY_ARCHITECTURE.md` (2026-11-14, section 3.5), `17_STREAMING_SECURITY_CONFIGURATION.md` (2026-11-14), `STAGE_4_READINESS_GATE_REPORT.md` (2026-11-27), `STAGE_3_IMPLEMENTATION_PLAN.md` (2026-11-22).

### TURN credentials

- Use time-limited TURN credentials (ephemeral username/password via REST/shared-secret scheme) issued by control plane; **never static long-lived creds in clients**
- Scope credentials to session/user/time window; rate-limit issuance
- Restrict TURN ports/protocols per deployment policy; monitor abuse
- TURN allocation limits and bandwidth policing per allocation/user/session to reduce relay abuse

### ICE configuration

- Backend provides ICE servers via `MediaMtxConfigService.getIceServers()` from `MEDIAMTX_STUN_URLS`, `MEDIAMTX_TURN_URLS`, credentials
- `normalizeIceServers()` parses backend-provided ICE servers (STUN/TURN); `withToken()` appends token to WHIP/WHEP URL query param
- `iceTransportPolicy: 'all' | 'relay'` for controlled relay testing (Stage 3 Phase 1)
- TURN-TCP/TLS fallback chain: **code structure exists, NOT verified** (`STAGE_4_BASELINE_AUDIT.md` 2026-11-22, known limitation)
- Token only in URL query, not SDP (not required by MediaMTX)

### Risk rating

- **Empty/missing TURN credentials = HIGH** (readiness gate security review)
- TURN-TCP/TLS not verified in dev; config structure exists, production env will validate (known limitation)
- WebRTC TURN cost and relay saturation at scale risk (`11_SCALABILITY_DESIGN.md`)

---

## mTLS / service tokens

Source: `LIVE_SECURITY_ARCHITECTURE.md` (2026-11-14, section 3.4), `10_SECURITY_DESIGN.md` (2026-11-14, section 4).

### Node-to-control-plane authentication

- Mutual trust via **mTLS**, workload identity, or signed service tokens/keys provisioned through secrets management
- Nodes authenticate on registration and every heartbeat/report; control plane rejects unknown or stale identities
- Authorize per-node capabilities (which sessions/regions/actions it may report or serve)

### Service tokens

- MediaMTX credentials/API tokens stored as secrets; rotated; management endpoints bound to private interfaces
- JWT/signing keys: separate keys for app auth vs stream tokens where appropriate; support rotation and key IDs (`kid`)
- Database/Redis credentials: environment-specific, least privilege, rotated; no hardcoded prod secrets in repo
- Frontend may receive only short-lived, scoped stream/playback tokens and public config; no infrastructure or provider secrets

### Implementation status

**NOT IMPLEMENTED in repository** (`LIVE_SECURITY_ARCHITECTURE.md` section 11: "No LIVE stream auth, no TURN, no infra secret management, no audit logging for infra, no network segmentation/IaC security controls"). Design-only target.

---

## Kill-switches

Source: `LIVE_SECURITY_ARCHITECTURE.md` (2026-11-14, section 10).

### Kill-switches (design, not implemented)

- Disable provisioning
- Disable new session creation
- Force drain mode
- Revoke stream tokens/sessions

### Runbooks (design)

- Compromised node, token leak suspicion, TURN abuse, CDN/origin overload, budget breach, provider API failure
- Forensic data: preserve relevant logs/metrics/audit records per retention and legal/policy requirements

### Implementation status

**NOT IMPLEMENTED.** No runbooks, no kill-switch controls in repo. Admin force-terminate endpoint exists (protected by `AdminGuard`) but is a session-level tool, not a platform kill-switch.

---

## Stage 2.5 controls

Source: `STAGE_2_5_SECURITY_AND_ACCESS_CONTROL_REPORT.md` (2026-11-21).

### Outcome

**STAGE 2.5 PARTIALLY VERIFIED** — targeted code-level security controls added/fixed; unit/build checks pass; required runtime security/E2E verification and full abuse/load validation not executed. Existing Stage 2 media runtime blocker (WHIP auth timeout) remains unresolved.

### Controls implemented

| Control | Implementation | Status |
|---------|---------------|--------|
| `ParseUUIDPipe({version:'4'})` | LIVE session path params in `live.controller.ts` | Fixed in code; runtime not re-verified |
| `SimpleRateLimitGuard` scopes | LIVE routes (read/create/mutate/join/leave/heartbeat/chat/status) | Fixed in code; in-memory, per-process, IP-keyed only |
| `OptionalJwtAuthGuard` | Public-read LIVE endpoints | Fixed in code |
| `assertCanViewSession` | Service-level access checks (private owner-only, followers-only accepted follow, blocked-user denial, suspended/deleted account denial) | Applied to getSession, playback, viewerCount, listChat, join, sendChat |
| Follow/Block/User repository deps | Added to `LiveModule` and `LiveSessionsService` | Fixed in code |
| Unit tests | Extended `live-sessions-tests.ts` for visibility/access cases | PASS |

### Threats identified / findings

| Severity | Finding | Status |
|----------|---------|--------|
| High | Public LIVE session detail/playback/chat/count endpoints did not enforce visibility/access rules | Fixed in code (unit-tested) |
| High | Malformed session UUIDs could surface as 500 in LIVE routes | Mitigated with `ParseUUIDPipe`; runtime not re-verified |
| Medium | LIVE endpoints lacked explicit per-route rate limits | Fixed with scoped in-memory guards; distributed/runtime not verified |
| Medium | Followers-only visibility not fully enforceable | Implemented in service (Follow accepted status); unit-tested |
| Medium | Blocked/suspended user checks missing from LIVE view/join/chat | Implemented in service; unit-tested |
| Medium | Socket.IO gateway: limited event payload validation, no socket-level rate limiting/spam controls | **Open** |
| Medium | `SimpleRateLimitGuard` process-local, IP-keyed, no Redis/shared state, no Retry-After | **Open/partial** for production-scale |
| Low | Public `getSession` endpoint (OptionalJwtAuthGuard) — visibility now enforced in service | Fixed in code |
| Info | LIVE gifting not end-to-end; catalog only, no send controller/service/wallet debit | **Dependency / not implemented** |
| Info | Stage 2 media runtime E2E blocked by MediaMTX WHIP auth callback timeout | **Open blocker** |

### Controls still missing / not verified

- Distributed/Redis-backed HTTP rate limiting with standard 429/Retry-After semantics across instances
- Socket.IO event DTO validation, per-event/socket rate limits, message size enforcement, abuse telemetry
- Full runtime verification for expired/revoked JWT, logout/refresh consistency during live sessions, cross-session socket room isolation
- Publisher token runtime verification against real MediaMTX (blocked)
- Followers-only access real follow-graph verification (unit test only)
- LIVE gift financial flow security (idempotent debit/ledger/catalog/session attribution) — **not implemented**
- Moderation actions (ban/mute/kick) not verified end-to-end; schema-only capabilities must not be claimed
- Security tests: invalid/expired JWT, cross-session socket authz, chat spam over socket, duplicate joins under concurrency, rate-limit enforcement, malformed IDs at runtime, private session access at runtime, gift idempotency

---

## Prompt 8 security gap checklist

Source: `PROMPT_8_SECURITY_RELIABILITY_GAP_CHECKLIST.md` (2026-11-15), `PROMPT_8_MONITORING_SECURITY_RECOVERY_REPORT.md` (2026-11-15, section 7).

### Security gaps (pre-implementation)

| # | Gap | Status (Prompt 8 report) |
|---|-----|-------------------------|
| 1 | No Helmet/security headers middleware in backend bootstrap | **IMPLEMENTED (baseline)** — `request-context.ts`, `main.ts` |
| 2 | No global/API rate limiting or request size limits beyond Nest defaults | **PARTIALLY IMPLEMENTED** — `simple-rate-limit.guard.ts` added, not globally wired |
| 3 | CORS origins from env, no explicit method/header hardening review; credentials enabled | **PARTIALLY IMPLEMENTED** — `main.ts` explicit CORS, `x-powered-by` disabled |
| 4 | `ValidationPipe` global (whitelist/forbid/transform) present; per-endpoint DTO coverage needs verification | Not comprehensively verified |
| 5 | JWT access token secret fallback 'change-in-production'/'fallback-secret' allowed; weak-secret startup enforcement missing | Partially addressed (secure-env validation guard) |
| 6 | Refresh token cookie SameSite lax in non-prod; secure cookies depend on NODE_ENV only | Not fully hardened |
| 7 | Internal live/mediamtx hook protected by optional shared secret header only; no mTLS/replay protection/IP allowlist | **Implemented** hook-secret enforcement with timing-safe compare; mTLS/IP allowlist not added |
| 8 | `/api/v1/health/streaming` exposes internal reachability/status without auth; no liveness/readiness separation | **Implemented** `/health/live`, `/health/ready`, restricted `/health/streaming` |
| 9 | MediaMTX management/metrics ports not host-published in infra compose (good); RTSP exposed by default; external auth/publish-read not fully verified end-to-end | Ports unpublished in infra compose; root compose publishes 9997/9998 (dev) |
| 10 | WebSocket /live authenticates on connect but lacks per-event payload validation, per-user/event rate limits, room rechecks, token expiry handling beyond initial verify, cross-room isolation | **Open** |
| 11 | Structured logging/request-correlation IDs not implemented; sensitive-field redaction policy not enforced centrally | **Implemented** request-id middleware; redaction policy not centrally enforced |
| 12 | No dependency/container image vulnerability scanning evidence; secrets management relies on env/.env examples | Not implemented |

### Observability & monitoring gaps

- No Prometheus metrics endpoint/instrumentation (pre-Prompt 8) → **implemented** `/api/v1/metrics` + interceptor
- Monitoring stack foundation-only → **implemented** Prometheus/Alertmanager/Loki/Grafana configs + dashboards (runtime not tested)
- No application metrics → **implemented** (defined; emission partial across runtime paths)
- MediaMTX metrics scrape configured but metric names/availability not verified against pinned version

### Health, recovery, resilience gaps

- Only basic health; no `/health/live`, `/health/ready`, readiness separation → **implemented**
- No graceful shutdown hooks → **implemented** `enableShutdownHooks()` in `main.ts`
- Redis disconnect/reconnect: no recovery metrics, circuit-breaker/retry/backoff → **partial**
- PostgreSQL failure handling: TypeORM defaults; no explicit pool limits/transaction retry/idempotency audit → **partial**
- No automated node-failure recovery orchestration → **partial**
- HLS/CDN/TURN failure monitoring/recovery limited to config/health hints → **not implemented**

### Backup, testing, evidence gaps

- No backup/restore scripts → **implemented** `backup-postgres.ps1`, `restore-postgres.ps1` (restore not tested)
- No security/failure simulation test suites → **not implemented**
- Documentation not updated with Prompt 8 evidence → **implemented** (reports created)

### Prompt 8 security findings vs fixes (`PROMPT_8_MONITORING_SECURITY_RECOVERY_REPORT.md` section 7)

| Finding | Status | Evidence |
|---------|--------|----------|
| Missing security headers / x-powered-by exposed | IMPLEMENTED (baseline) | `request-context.ts`, `main.ts` |
| No request correlation IDs | IMPLEMENTED | `request-context.ts`, exception filter |
| 5xx/internal details leakable to clients | PARTIALLY IMPLEMENTED | `all-exceptions.filter.ts` sanitizes 5xx |
| No liveness/readiness separation; streaming health leaked internals | IMPLEMENTED | `health.controller.ts`, `health.service.ts` |
| Internal hook endpoint allowed without secret in prod misconfig | IMPLEMENTED (guard) | `live-internal.controller.ts` |
| Missing body size limits / CORS header tightening | IMPLEMENTED (baseline) | `main.ts` |
| No metrics/auth-failure/rate-limit observability | PARTIALLY IMPLEMENTED | metrics module + HTTP interceptor |
| API/WS/chat/gift rate limiting and payload/rate hardening end-to-end | PARTIALLY IMPLEMENTED | guard artifact, existing chat Redis limits |
| Secrets/tokens in logs, full payload logging | NOT TESTED | no full audit proof |
| MediaMTX publish/read external auth runtime verification, RTSP exposure hardening | BLOCKED/NOT IMPLEMENTED | depends on verified MediaMTX hook/runtime config |
| WebSocket reconnect/token-expiry/re-authorization depth | NOT TESTED | existing gateway inspected only |
| Container non-root/read-only/resource limits across all services | PARTIALLY IMPLEMENTED | compose review, not comprehensively applied |

---

## CORS / 9997-9998 exposure risks

Source: `STAGE_4_READINESS_GATE_REPORT.md` (2026-11-27, security review), `17_STREAMING_SECURITY_CONFIGURATION.md` (2026-11-14), `STAGE_2_RUNTIME_VERIFICATION_AND_COMPLETION_REPORT.md` (2026-11-22).

### MediaMTX port exposure

- `docker-compose.yml` publishes `9997:9997` (API) and `9998:9998` (metrics) to host
- `docker port tiknp-mediamtx` confirms `0.0.0.0/[::]` bindings
- Readiness gate (2026-11-27): **FAIL** (dev host exposure present); acceptable only if intentionally dev-only; risky if reused beyond trusted local dev
- `STAGE_2_RUNTIME_VERIFICATION_AND_COMPLETION_REPORT.md` (2026-11-22): host API/metrics ports bound to `127.0.0.1` in prod; current compose uses `0.0.0.0` for local dev — prod should use `127.0.0.1`
- `17_STREAMING_SECURITY_CONFIGURATION.md`: MediaMTX API 9997 and metrics 9998 = No (not public); no host publish; private network only. RTSP 8554 = dev only, disable/restrict in prod.
- `STAGE_1_IMPLEMENTATION_REPORT_2026-11-16.md`: infrastructure compose keeps 9997/9998 unpublished to host; root compose unchanged.

### CORS

- CORS origins loaded from env; no explicit method/header hardening review beyond defaults; credentials enabled (Prompt 8 gap #3)
- `main.ts`: explicit CORS allow headers, `x-powered-by` disabled
- Dev-permissive origins in media config; tighten per environment (`17_STREAMING_SECURITY_CONFIGURATION.md`)
- Backend `/api/v1/health/streaming` exposed on backend API; reveals reachability/status without credentials — restrict behind auth/network in production hardening (`17_STREAMING_SECURITY_CONFIGURATION.md` section 4)

### Other exposed endpoints

- WebRTC 8889/8189: Yes (scoped); AuthZ required (pending), firewall/TLS
- HLS 8888: Yes (scoped); CDN/tokenization later, firewall/TLS
- RTSP 8554: Dev only; disable/restrict in prod
- MediaMTX management APIs never publicly routable in infra design

---

## Hardcoded test credentials finding

Source: `STAGE_4_READINESS_GATE_REPORT.md` (2026-11-27, security review), `STAGE_4_RECOVERY_BROWSER_HARNESS_CODE_AUDIT.md` (2026-11-23), `STAGE_3_TEST_ACCOUNT_SETUP_REPORT.md` (2026-11-27).

### Finding

Hardcoded/test credentials present in harnesses and documentation:

| File | Credential |
|------|------------|
| `tools/stage2-2-harness/run-stage3.mjs` | `stage22creator1` / `TestPass123!` |
| `tools/stage2-2-harness/run-stage4-phase1.mjs` | `stage22creator1` / `TestPass123!` |
| `tools/stage2-2-harness/run-stage4-phase2.mjs` | `stage22creator1` / `TestPass123!` |
| `tools/stage2-2-harness/run-stage4-recovery-browser.mjs` | default viewer password fallback `TestPass123!` (file does not exist; described in usage guide) |
| `docs/live-mediamtx/STAGE_4_RECOVERY_BROWSER_HARNESS_USAGE.md` | contained `stage22creator1 / TestPass123!` — **FIXED** (removed, replaced with env var instructions) |
| Multiple older Stage 2/3/4 reports | contain credentials |

### Status

- Readiness gate (2026-11-27): **FAIL** — hardcoded test credentials present in harnesses/docs; **rotation not confirmed**
- `STAGE_4_RECOVERY_BROWSER_HARNESS_CODE_AUDIT.md`: No credential rotation performed; exposed credentials should be rotated
- `STAGE_3_TEST_ACCOUNT_SETUP_REPORT.md`: Do not reuse leaked/hardcoded credentials; treat any previously committed plaintext credential as compromised; prefer fresh dedicated local E2E credentials
- Existing local test accounts `stage22creator1` (id 259) / `stage22viewer1` (id 258) exist and are active; passwords bcrypt-hashed, not recoverable
- `STAGE_4_READINESS_GATE_REPORT.md`: test account credentials previously exposed in documentation flagged for rotation — **FAIL (flagged, not rotated)**

### Recommendation

- Rotate all exposed test credentials
- Replace hardcoded credentials with environment variables (`TEST_CREATOR_USERNAME`, `TEST_CREATOR_PASSWORD`, `TEST_VIEWER_USERNAME`, `TEST_VIEWER_PASSWORD`)
- Do not commit secrets to Git; `.env.example` files contain placeholders only

---

## Cross-references

- `LIVE_OVERVIEW.md` — LIVE program overview (sibling)
- `LIVE_RECOVERY_AND_RELIABILITY.md` — session state machine, recovery, concurrency (sibling)
- `LIVE_TESTING_AND_VERIFICATION.md` — full dated verification history (sibling)
- `LIVE_REMAINING_GAPS.md` — current blockers including credential hygiene (sibling)
- `../quality/KNOWN_ISSUES.md` — consolidated known issues (sibling; verify existence)

---

## Unknowns

- Whether production deployment config exists with hook secret enforcement (NOT VERIFIED)
- Whether `MEDIAMTX_HOOK_SECRET` is set in production (NOT VERIFIED)
- Whether mTLS/service tokens are implemented anywhere (NOT IMPLEMENTED per design docs)
- Whether kill-switches are implemented (NOT IMPLEMENTED)
- Whether distributed rate limiting with Redis/shared state and Retry-After is implemented (NOT IMPLEMENTED)
- Whether full secret-redaction logging audit has been performed (NOT TESTED)
- Whether TURN credential service is implemented (NOT IMPLEMENTED)
- Whether credentials have been rotated (NOT CONFIRMED)
- Whether MediaMTX 9997/9998 are bound to 127.0.0.1 in any production config (NOT VERIFIED)
