# TikNP Security Architecture

## Document Control

| Field | Value |
|-------|-------|
| Document | TikNP Security Architecture (Consolidated) |
| Path | `docs/architecture/SECURITY_ARCHITECTURE.md` |
| Version | 1.0 |
| Status | Current as of 2026-11-27 |
| Source documents | `TIKNP_ARCHITECTURE_BLUEPRINT.md` (sec 15, 21), `USER_ADMIN_SECURITY_BOUNDARIES.md`, `BACKEND_ARCHITECTURE.md`, `NESTJS_SETUP.md`, `AUTH_API.md`, `MESSAGING_SECURITY.md`, `PAYMENT_SECURITY.md`, `LIVE_SECURITY_ARCHITECTURE.md`, `INFRASTRUCTURE_SECURITY.md`, `08_API_SPECIFICATION.md` (live-mediamtx) |

---

## Table of Contents

1. [Architecture Status](#1-architecture-status)
2. [AuthN/AuthZ Model](#2-authn-authz-model)
3. [Backend RBAC Gap (Critical)](#3-backend-rbac-gap-critical)
4. [Security Boundaries](#4-security-boundaries)
5. [Messaging Security](#5-messaging-security)
6. [Payment Security](#6-payment-security)
7. [LIVE Security](#7-live-security)
8. [Infrastructure Security](#8-infrastructure-security)
9. [Data Protection & Privacy](#9-data-protection--privacy)
10. [Secrets & Configuration](#10-secrets--configuration)
11. [Audit Logging](#11-audit-logging)
12. [Unresolved Items](#12-unresolved-items)
13. [Current Status vs Planned](#13-current-status-vs-planned)
14. [Cross-References](#14-cross-references)

---

## 1. Architecture Status

**Status**: Foundational controls implemented (JWT auth, bcrypt, CORS, input validation, HTTPS). **Critical gaps remain**: No backend RBAC (admin endpoints accept any valid JWT), no per-endpoint rate limiting, no webhook signature verification, LIVE security controls not runtime-verified. Infrastructure security baseline applied in Docker/K8s manifests but not production-hardened.

---

## 2. AuthN/AuthZ Model

### 2.1 Authentication (Implemented)
| Component | Implementation |
|-----------|----------------|
| **Credential Verification** | bcrypt cost 12; email/phone/username as identifier |
| **Token Issuance** | JWT access (15m) + refresh (7d) |
| **Token Storage** | Access: memory/localStorage (client); Refresh: HttpOnly cookie (prod) / localStorage (dev) |
| **Token Rotation** | Refresh rotates on each use; old hash revoked in Redis |
| **Session Metadata** | Redis: token hash, device info, IP, expiry, revocation status |
| **Lockout** | 5 failed attempts/minute per identifier (Redis) |
| **OAuth** | Google/Facebook endpoints exist; providers not configured |

### 2.2 Authorization (Partial)
| Layer | Status | Details |
|-------|--------|---------|
| **Route-Level (Backend)** | ✅ Implemented | `JwtAuthGuard` on all personalized endpoints |
| **Resource-Level (Backend)** | ✅ Partial | Ownership checks (user owns post/conversation/wallet); block enforcement in follows/feed/messaging |
| **Role-Based (Backend)** | ❌ **NOT IMPLEMENTED** | No role model on `User` entity; no `RolesGuard` |
| **Permission-Based (Backend)** | ❌ **NOT IMPLEMENTED** | No permission system |
| **Route-Level (Frontend)** | ✅ Implemented | `AuthenticatedUserGuard`, `AdminGuard`, `PublicOnlyGuard`, `PermissionGuard` (UX only) |

### 2.3 Token Claims (Current)
```json
{
  "sub": 12345,              // BIGINT user.id
  "public_id": "uuid...",    // UUID user.public_id
  "type": "access",          // or "refresh"
  "iat": 1732673268,
  "exp": 1732674168
}
```
**Planned**: Add `role` and `permissions` claims when RBAC implemented.

---

## 3. Backend RBAC Gap (Critical)

### 3.1 Current State
- **No role column** on `users` table
- **No permission system** in backend
- **Admin endpoints** (`/api/v1/admin/*`) accept **any valid JWT**
- **Frontend `AdminGuard`** only blocks navigation — provides **zero API protection**

### 3.2 Attack Scenario
Any authenticated user can:
```
GET /api/v1/admin/users          → List all users
GET /api/v1/admin/finance        → View financial data
POST /api/v1/admin/withdrawals   → Approve/reject withdrawals
GET /api/v1/admin/audit          → View audit logs
```

### 3.3 Required Implementation
| Task | Priority | Description |
|------|----------|-------------|
| Add `role` to `User` entity | CRITICAL | Enum: `user`, `creator`, `moderator`, `admin`, `finance_operator` |
| Create `RolesGuard` | CRITICAL | Check `user.role` against endpoint requirements |
| Protect admin endpoints | CRITICAL | Apply `RolesGuard('admin')` to `/api/v1/admin/*` |
| Add `permissions` JSONB column | HIGH | Fine-grained permissions for moderators/finance |
| Update JWT claims | HIGH | Include `role` and `permissions` in access token |
| Frontend: sync role from `/auth/me` | HIGH | Remove `localStorage` role reliance |

### 3.4 Evidence (from `USER_ADMIN_SECURITY_BOUNDARIES.md`)
> - Frontend guards are UX only; backend remains final authority.
> - No role model exists in backend User entity; admin endpoints currently rely on JWT authentication only.
> - Recommended backend work: add role/permission model and guards for admin endpoints.
> - Do not rely on localStorage role values.

---

## 4. Security Boundaries

### 4.1 User/Admin Frontend Separation
| Boundary | Enforcement |
|----------|-------------|
| **Route Guards** | `AuthenticatedUserGuard` (user), `AdminGuard` (admin) — UX only |
| **Layouts** | Independent `UserDashboardLayout` / `AdminDashboardLayout` |
| **API Services** | Scoped service folders (`dashboards/user/services`, `dashboards/admin/services`) |
| **Shared Package** | No navigation/pages — only transport, types, utils |

### 4.2 Backend API Boundaries
| Boundary | Enforcement |
|----------|-------------|
| **Public vs Private** | `JwtAuthGuard` on all personalized endpoints |
| **Ownership** | Service-layer checks (e.g., `post.userId === currentUserId`) |
| **Block Enforcement** | `FollowsModule`, `FeedModule`, `MessagingModule` check `user_blocks` |
| **Private Accounts** | Feed/post queries filter by follow status |
| **Admin Endpoints** | **NO ENFORCEMENT** — any JWT accepted (see Section 3) |

### 4.3 Data Exposure Boundaries
| Rule | Implementation |
|------|----------------|
| **No internal IDs** | API returns only UUID `public_id`; BIGINT `id` never serialized |
| **Minimal profile data** | Public endpoints return: username, display_name, avatar, verified status |
| **Soft-delete filtering** | All queries filter `deleted_at IS NULL` |
| **Financial data** | Wallet balance, ledger, earnings only visible to owner (or admin via RBAC) |

---

## 5. Messaging Security (from `MESSAGING_SECURITY.md`)

### 5.1 Implemented
| Control | Status |
|---------|--------|
| JWT on REST + WebSocket | ✅ |
| Conversation access = 2 participants only | ✅ |
| Message edit/delete = sender only | ✅ |
| Read marking = recipient only | ✅ |
| Block check on create/send | ✅ |
| Soft delete (content cleared) | ✅ |
| Shared post validation | ✅ |
| Public profile fields only | ✅ |
| UUID public_ids (no enumeration) | ✅ |
| DTO validation (class-validator) | ✅ |

### 5.2 Unresolved
| Item | Status | Notes |
|------|--------|-------|
| Per-endpoint rate limiting | ❌ NOT WIRED | Global auth guard only |
| Hard vs soft delete decision | ❌ UNRESOLVED | Currently soft-delete with content cleared |
| Archived conversation visibility | ❌ UNRESOLVED | Flagged but still returned |
| Edit window (15 min) approval | ❌ UNRESOLVED | Not approved |
| Push notifications | ❌ NOT IMPLEMENTED | No push provider configured |

---

## 6. Payment Security (from `PAYMENT_SECURITY.md`)

### 6.1 Principles
- Never trust client-provided payment status
- All verification server-side via provider APIs
- Amounts, currency, references verified against stored orders
- Idempotency keys and unique provider references prevent duplicates
- Pessimistic locks prevent concurrent double-crediting

### 6.2 Implemented Protections
| Protection | Implementation |
|------------|----------------|
| Idempotency key on `payment_orders` | ✅ UK constraint |
| Unique `provider_reference` | ✅ UK constraint (where not null) |
| State machine (pending→verified→completed/failed) | ✅ Service-layer |
| Ledger idempotency check before crediting | ✅ `wallet_ledgers.idempotency_key` UK |
| User ownership checks | ✅ All endpoints |
| Server-only secret keys | ✅ Env vars only |

### 6.3 Replay/Duplicate Handling
- Repeated verify calls on SUCCESS order short-circuit → return `alreadyCredited=true` without re-crediting

### 6.4 Unresolved
| Item | Status | Notes |
|------|--------|-------|
| Per-endpoint rate limiting | ❌ UNRESOLVED | |
| Webhook signature verification | ❌ NOT IMPLEMENTED | Polling verification used instead |
| Refund/chargeback policies | ❌ UNRESOLVED | |
| Creator revenue-sharing percentage | ❌ UNDECIDED | Not hardcoded (see `DATABASE_FINANCIAL_DESIGN.md`) |

---

## 7. LIVE Security (from `LIVE_SECURITY_ARCHITECTURE.md`)

### 7.1 Trust Boundaries
```
Untrusted: Browser/App Clients, Publisher Devices, Public Internet
Edge: CDN, Load Balancers
Control Plane (Private): NestJS API, PostgreSQL, Redis
Streaming Plane (Private): MediaMTX Nodes, coturn
Infra/Admin (Highly Restricted): K8s API, Terraform, Cloud APIs
```

**Rule**: MediaMTX management, K8s, Terraform, cloud credentials **never reachable from public clients**.

### 7.2 Authentication & Authorization

#### 7.2.1 Stream Publishing Tokens
| Property | Implementation |
|----------|----------------|
| **Issuance** | Control plane issues short-lived JWT bound to `sessionPublicId`, `hostUserId`, `role=publisher` |
| **Claims** | `exp`, `nbf`, `jti`, audience/scope; signed with dedicated rotatable secret |
| **Delivery** | Authenticated HTTPS only; never logged; never in shared URLs |
| **Validation** | MediaMTX validates via internal auth hook (private network) |
| **Revocation** | End session/ban/security event → invalidate via Redis blacklist or versioned session secrets |

#### 7.2.2 Viewer Authorization
- WebRTC: Token/session checked by control plane on playback endpoint issuance
- HLS: Signed/tokenized manifests/segments (short TTL) at CDN/origin
- Path enumeration prevented

#### 7.2.3 Node-to-Control-Plane
- mTLS, workload identity, or signed service tokens
- Nodes authenticate on registration + every heartbeat
- Per-node capability authorization

#### 7.2.4 TURN Credentials
- Time-limited (ephemeral username/password via REST/shared-secret)
- Scoped to session/user/time window
- Rate-limited issuance

### 7.3 Secrets Management
| Secret Type | Storage | Access |
|-------------|---------|--------|
| Cloud/provider credentials | Secret manager / K8s secrets | Provisioning components only |
| MediaMTX API tokens | Secrets | Rotated; management endpoints private |
| JWT/signing keys | Separate keys for app auth vs stream tokens | Rotation + `kid` support |
| Database/Redis credentials | Environment-specific, least privilege | No hardcoded prod secrets |
| Frontend | Short-lived scoped tokens only | No infra/provider secrets |

### 7.4 Network Security
- Segmentation: Separate namespaces/VPC subnets/SGs for control, streaming, data, observability
- Ingress: Public exposure limited to API/CDN/HLS/WebRTC/TURN; admin surfaces IP/VPN-restricted
- East-west: K8s NetworkPolicies / firewall rules
- Private APIs: MediaMTX control/metrics, Prometheus, admin infra not publicly routable
- TLS: HTTPS/TLS for external APIs; secure WebSocket; cert automation in staging/prod

### 7.5 Rate Limiting & Abuse Prevention
- Rate limits on: login/auth, stream token issuance, session create/start, playback requests, node heartbeats, admin actions
- Connection quotas per IP/user/session
- TURN allocation limits + bandwidth policing
- Idempotency + replay protection for webhooks/provisioning callbacks

### 7.6 Data Protection
- Minimize sensitive data in logs/metrics (no tokens, passwords, TURN secrets, provider keys)
- Encrypt in transit (TLS) and at rest (DB volumes, backups, secrets stores)
- Retention policies for operational records; avoid unnecessary viewer PII in telemetry
- Preserve financial audit trails — LIVE features must not weaken them

### 7.7 Audit Logging (Append-Only)
Record for: admin actions (scaling, provisioning, node drain, policy updates), security events (token anomalies, auth failures, webhook failures, unauthorized access), infra events (provision/deprovision, scaling decisions), session lifecycle (create/start/end/fail with actor/reason).

### 7.8 Current Repository Status (from `LIVE_SECURITY_ARCHITECTURE.md`)
> **Implemented**: Baseline app auth/JWT, CORS, validation, messaging socket JWT checks.
> **NOT Implemented**: LIVE stream auth, TURN, infra secret management, audit logging for infra, network segmentation/IaC security controls.
> **Risk**: Dev compose contains default credentials and exposed ports; must not be treated as production-secure.

---

## 8. Infrastructure Security (from `INFRASTRUCTURE_SECURITY.md`)

### 8.1 Controls Implemented in Foundation
| Control | Implementation |
|---------|----------------|
| No hardcoded credentials | Dockerfiles/configs use env/mounted config; `.env.example` placeholders only |
| Non-root containers | Backend runtime user `app`; MediaMTX user `mediamtx` |
| Least-privilege K8s pods | `runAsNonRoot`, `seccomp RuntimeDefault`, drop ALL capabilities, `automountServiceAccountToken: false` |
| No privileged containers | ✅ |
| Internal management not exposed | MediaMTX API/metrics ports not host-published in compose; separate internal K8s service |
| Network segmentation (baseline) | Dedicated Docker/K8s namespaces/networks and NetworkPolicy manifests (CNI-dependent) |
| Restart/health | Healthchecks/probes configured; graceful stop periods set |
| Secrets separation | K8s `secrets.example.yaml` template only; real secrets must be external/secure |

### 8.2 Explicit Prohibitions Satisfied
- No public PostgreSQL/Redis/Kubernetes dashboard exposure
- No anonymous MediaMTX publishing for production (auth integration pending)
- No real credentials added; no secrets committed
- No unnecessary management endpoints exposed publicly

### 8.3 Remaining Risks / Required Hardening
| Risk | Status |
|------|--------|
| Root compose/env examples include dev credentials/host port mappings | ❌ RESTRICT IN NON-DEV |
| TLS/mTLS not terminated/configured in foundation manifests | ❌ REQUIRED FOR PROD |
| MediaMTX auth integration with control-plane tokens/webhooks | ❌ PENDING |
| TURN static user/pass in compose is placeholder | ❌ REQUIRES TIME-LIMITED CREDS |
| Image supply chain: pinning applied; scanning, SBOMs, signed images needed | ❌ CI/CD LATER |
| RBAC/PSA/OPA cluster-level policies beyond manifests | ❌ NOT CONFIGURED |
| Rate limiting/WAF/audit logging at application/edge | ❌ LATER STAGES |
| Grafana/Prometheus default/admin handling must be hardened | ❌ SSO, RESTRICTED NETWORKS, SECRET ROTATION |

### 8.4 Safe Operations
- Do not apply `secrets.example.yaml` with placeholders to shared environments
- Do not publish ports 9997/9998, 5432, 6379 to public internet
- Validate NetworkPolicy enforcement in target clusters (some CNIs ignore policies)

---

## 9. Data Protection & Privacy

| Control | Implementation |
|---------|----------------|
| **TLS Everywhere** | HTTPS for all external APIs; secure WebSocket; cert automation TBD for prod |
| **Encryption at Rest** | Managed DB volumes, backups, secrets stores (provider-dependent) |
| **PII Minimization** | No PII in logs; minimal profile data in public APIs |
| **Password Hashing** | bcrypt cost 12 |
| **Financial Data** | Append-only ledgers; NUMERIC types; no floating-point |
| **Payout Account Encryption** | `creator_payout_accounts.account_reference_encrypted` via application encryption |
| **Stream Secrets** | `live_streams.stream_key_hash` — hash only, never plaintext |
| **E2EE Messaging** | Schema only (D-07 unresolved); server stores ciphertext only |
| **Age Policy / Legal Verification** | D-09 unresolved |
| **Data Retention** | Partitioning + retention policies for high-volume tables (see `DATABASE_ARCHITECTURE.md`) |

---

## 10. Secrets & Configuration

| Aspect | Implementation |
|--------|----------------|
| **Config Validation** | `@nestjs/config` with validation schema at startup |
| **Environment Separation** | `.env.development`, `.env.production`, etc. |
| **Secret Storage** | Local: `.env` (gitignored); Prod: External secret manager (AWS Secrets Manager, Vault, etc.) |
| **Client Bundles** | No secrets in frontend builds; only public config via Vite `import.meta.env` |
| **Key Rotation** | JWT secrets rotatable; stream token keys separate + rotatable |
| **Credential Leakage Prevention** | `.env` in `.gitignore`; Docker/K8s secrets not in repo; CI/CD secret scanning planned |

---

## 11. Audit Logging

| Log Type | Table | Retention | Tamper-Evidence |
|----------|-------|-----------|-----------------|
| **Admin Actions** | `audit_logs` | Indefinite | Append-only; JSONB metadata |
| **Financial** | `wallet_ledgers`, `creator_earnings_ledgers`, `withdrawal_transactions` | Indefinite | Append-only; compensating entries only |
| **Auth Events** | `user_sessions` (login/logout/revocation) | 1 year | Standard |
| **LIVE Security** | Planned (separate table or `audit_logs`) | Indefinite | Append-only/event-sourced |
| **Infrastructure** | Planned (K8s audit, cloud provider logs) | Per compliance | Cloud provider native |

**Current**: `audit_logs` table defined; basic actor/action/target/metadata capture. **Not Implemented**: Comprehensive admin action capture, LIVE security events, tamper-evident storage.

---

## 12. Unresolved Items

| # | Item | Source | Severity | Status |
|---|------|--------|----------|--------|
| 1 | **Backend RBAC** — role model, `RolesGuard`, admin endpoint protection | `USER_ADMIN_SECURITY_BOUNDARIES.md` | CRITICAL | NOT STARTED |
| 2 | Per-endpoint rate limiting (all domains) | `BACKEND_ARCHITECTURE.md`, `MESSAGING_SECURITY.md`, `PAYMENT_SECURITY.md` | HIGH | NOT STARTED |
| 3 | Webhook signature verification (payments) | `PAYMENT_SECURITY.md` | HIGH | NOT IMPLEMENTED |
| 4 | Refund/chargeback policies | `PAYMENT_SECURITY.md`, `DATABASE_FINANCIAL_DESIGN.md` | HIGH | UNRESOLVED (D-02) |
| 5 | Creator revenue-sharing percentage | `DATABASE_FINANCIAL_DESIGN.md`, `PAYMENT_SECURITY.md` | HIGH | NOT HARDCODED, PENDING APPROVAL |
| 6 | E2EE messaging protocol | `TIKNP_ARCHITECTURE_BLUEPRINT.md` (D-07) | MEDIUM | UNRESOLVED |
| 7 | MediaMTX auth hook runtime verification | `08_API_SPECIFICATION.md` | MEDIUM | BLOCKED |
| 8 | TURN time-limited credentials | `LIVE_SECURITY_ARCHITECTURE.md`, `INFRASTRUCTURE_SECURITY.md` | MEDIUM | NOT IMPLEMENTED |
| 9 | TLS/mTLS termination in infrastructure | `INFRASTRUCTURE_SECURITY.md` | HIGH | NOT CONFIGURED |
| 10 | Network segmentation / NetworkPolicy enforcement | `INFRASTRUCTURE_SECURITY.md` | MEDIUM | BASELINE ONLY |
| 11 | Audit logging for LIVE/infra security events | `LIVE_SECURITY_ARCHITECTURE.md` | MEDIUM | NOT IMPLEMENTED |
| 12 | Push notification delivery for messaging | `MESSAGING_SECURITY.md` | LOW | NO PROVIDER |
| 13 | Message edit/delete policy (hard vs soft, window) | `MESSAGING_SECURITY.md` | LOW | UNRESOLVED |
| 14 | Age policy / legal verification | `TIKNP_ARCHITECTURE_BLUEPRINT.md` (D-09) | HIGH | UNRESOLVED |
| 15 | Provider selections (media, LIVE, payment, notification) | `TIKNP_ARCHITECTURE_BLUEPRINT.md` (D-04, D-14) | HIGH | UNRESOLVED |

---

## 13. Current Status vs Planned

| Area | Current | Planned / Unresolved |
|------|---------|---------------------|
| Authentication | JWT + bcrypt + refresh rotation | OAuth provider config, passkeys/WebAuthn |
| Backend Authorization | Route-level only (JWT) | **RBAC + permissions (CRITICAL)** |
| Frontend Authorization | UX guards only | Sync with backend RBAC |
| Messaging Security | Participant isolation, blocks, validation | Rate limiting, edit policy, push |
| Payment Security | Server verification, idempotency, locks | Webhook signatures, refund policy, revenue share |
| LIVE Security | Token design, trust boundaries documented | **Runtime verification, TURN, mTLS, audit** |
| Infrastructure | Baseline non-root, secrets template, NetworkPolicy | **TLS, hardening, scanning, RBAC, WAF** |
| Data Protection | TLS, encryption at rest (provider), PII minimization | E2EE messaging, age verification |
| Audit Logging | `audit_logs` table, basic capture | Comprehensive admin/LIVE/infra events, tamper-evidence |
| Secrets | Env-based, gitignored, external prod | Rotation automation, scanning |

---

## 14. Cross-References

- `SYSTEM_ARCHITECTURE.md` — Request flows, trust boundaries
- `FRONTEND_ARCHITECTURE.md` — Route guards (UX only), shared package boundaries
- `BACKEND_ARCHITECTURE.md` — Module security implementation, gaps
- `DATABASE_ARCHITECTURE.md` — Financial integrity rules, append-only ledgers
- `API_ARCHITECTURE.md` — Auth headers, error codes, admin endpoints
- `../features/AUTHENTICATION.md` — Auth flow details
- `../features/MESSAGING.md` — Messaging security details
- `../features/PAYMENTS.md` — Payment security details
- `../features/LIVE.md` — LIVE security details
- `../live-infrastructure/LIVE_SECURITY_ARCHITECTURE.md` — LIVE security design
- `../live-infrastructure/INFRASTRUCTURE_SECURITY.md` — Infra security baseline
- `../quality/SECURITY_AUDIT.md` — Security audit findings (when available)

---

*End of SECURITY_ARCHITECTURE.md*