# SECURITY_AUDIT.md

**Consolidated security posture for TikNP.** Sources: `docs/backend/SECURITY_AUDIT.md` (placeholder), `docs/backend/PAYMENT_SECURITY.md`, `docs/backend/MESSAGING_SECURITY.md`, `docs/architecture/USER_ADMIN_SECURITY_BOUNDARIES.md`, `docs/live-infrastructure/LIVE_SECURITY_ARCHITECTURE.md`, `docs/live-mediamtx/PROMPT_8_SECURITY_RELIABILITY_GAP_CHECKLIST.md`, `docs/live-mediamtx/10_SECURITY_DESIGN.md`.

## Table of Contents
- [AuthN/AuthZ](#authnauthz)
- [Security Boundaries (FE vs BE)](#security-boundaries-fe-vs-be)
- [Payment Security](#payment-security)
- [Messaging Security](#messaging-security)
- [LIVE Security](#live-security)
- [Infra Security](#infra-security)
- [Prompt 8 Gap List](#prompt-8-gap-list)
- [Findings Table](#findings-table)
- [Current status vs planned](#current-status-vs-planned)

## AuthN/AuthZ
- Backend NestJS 12 + JWT access/refresh; guards in `backend/src/auth/**`.
- **CRITICAL:** No backend RBAC/role model. `User` entity has no role. Admin endpoints rely on JWT auth only (`docs/architecture/USER_ADMIN_SECURITY_BOUNDARIES.md`).
- Frontend guards are UX only; backend is final authority.
- Do not rely on localStorage role values.

## Security Boundaries (FE vs BE)
- Frontend guards UX-only; backend remains final authority.
- Recommended: add role/permission model + guards for admin endpoints (not implemented).

## Payment Security
- Server-side verification via provider APIs; amounts/currency/refs verified against stored orders.
- Idempotency keys + unique provider references prevent duplicates; pessimistic locks prevent double-crediting.
- State machine rejects invalid transitions; ledger idempotency check before crediting; user ownership checks; secrets server-only env vars.
- Replay: repeated verify on SUCCESS short-circuits, returns `alreadyCredited=true` without re-crediting.
- **Unresolved:** per-endpoint rate limiting; webhook signature verification (NOT implemented; polling used); refund/chargeback policies; creator revenue-share %.

## Messaging Security
- REST + WS gateway require valid JWT.
- Conversation access restricted to two participants (403 otherwise); edit/delete sender-only; read marking recipient-scoped.
- Block relationships enforced in `MessagingService.checkBlock`.
- Soft-delete (`deleted_at`), content cleared; history filters `deleted_at IS NULL`.
- Shared posts validated for availability/visibility.
- Profile exposure limited to public fields.
- Rate limiting not wired (global auth guard only).
- UUID `public_id` for conversations/messages (enumeration protection).
- DTOs class-validator; message content max 5000 chars.
- **Unresolved:** hard vs soft delete; archived visibility; 15-min edit window; push notifications (no provider).

## LIVE Security
- Short-lived publish tokens bound to session/host/role; revocation on end/ban/expiry (design).
- Hook auth via shared secret header only; no mTLS/replay/IP allowlist; insecure hook allowed in dev.
- TURN credentials: empty/not configured in dev compose; time-limited creds planned, not implemented.
- MediaMTX management/metrics ports 9997/9998 exposed on host in compose.
- Hardcoded test creds in harnesses/docs (`TestPass123!`); rotation unconfirmed.
- Admin force-terminate guarded by `JwtAuthGuard, AdminGuard, SimpleRateLimitGuard` (code-verified).
- `/api/v1/health/streaming` exposes internal status without auth (gap).

## Infra Security
- Dev compose default credentials + exposed ports; not production-secure.
- No Helmet/security headers (gap, partially addressed Prompt 8).
- No global rate limiting beyond Nest defaults.
- CORS origins env-loaded; credentials enabled; messaging uses CORS `*` (gap).
- No dependency/container vulnerability scanning evidence.
- Secrets via env/.env examples.

## Prompt 8 Gap List
From `PROMPT_8_SECURITY_RELIABILITY_GAP_CHECKLIST.md` (2026-11-15): no Helmet (partial), no global/API rate limiting or request size limits, CORS hardening review, JWT weak-secret fallback allowed, internal hook secret optional, unauth health/streaming exposure, MediaMTX RTSP exposed by default, WS per-event validation/rate limits/room auth rechecks, no structured logging/correlation/redaction, no vuln scanning, no metrics endpoint (partial), monitoring foundation only, no backup/restore evidence (partial), no security/failure simulation tests.

## Findings Table
| ID | Area | Finding | Severity | Status |
|---|---|---|---|---|
| S-01 | AuthZ | No backend RBAC/role model; admin endpoints JWT-only | Critical | Open |
| S-02 | AuthZ | Frontend guards UX-only; backend final authority (design ok) | Medium | Partial |
| S-03 | Payments | Webhook signature verification not implemented (polling used) | High | Open |
| S-04 | Payments | Per-endpoint rate limiting not wired | Medium | Open |
| S-05 | Messaging | Rate limiting not wired | Medium | Open |
| S-06 | Messaging | CORS `*` on messaging | Medium | Open |
| S-07 | Messaging | No attachment MIME validation | Medium | Open (unknown if attachments exist) |
| S-08 | Messaging | IDOR on `conversation:join` (reported) | High | Open |
| S-09 | LIVE | Hook auth shared-secret only; no mTLS/replay/IP allowlist | High | Partial |
| S-10 | LIVE | TURN credentials empty/not configured | High | Open |
| S-11 | LIVE | MediaMTX 9997/9998 exposed on host | Medium | Open (dev) |
| S-12 | LIVE | Hardcoded test creds in harness/docs; rotation unconfirmed | High | Open |
| S-13 | Infra | Weak JWT secret fallback allowed | High | Partial (Prompt 8) |
| S-14 | Infra | No global rate limiting | Medium | Partial (Prompt 8) |
| S-15 | Infra | No Helmet/headers (partial) | Medium | Partial |
| S-16 | Chat | Privacy/block/mute/archive not persisted (Phase 3 stubs) | Medium | Open |

## Current status vs planned
- **Implemented:** baseline JWT auth, CORS, validation, messaging socket JWT checks, payment idempotency/verification, messaging participant authz, Prompt 8 partial hardening (metrics, headers, health separation, hook secret enforcement in prod).
- **Not implemented:** RBAC, webhook signatures, per-endpoint rate limiting, TURN, mTLS, audit logging for infra, network segmentation.
- **Unknown:** attachment MIME validation scope (no evidence of attachment feature); production deployment config (not verified).

Cross-links: `QUALITY_STATUS.md`, `KNOWN_ISSUES.md`, `../architecture/SECURITY_ARCHITECTURE.md` (not present; see `../architecture/USER_ADMIN_SECURITY_BOUNDARIES.md`), `../live/LIVE_REMAINING_GAPS.md`, `../business/MONETIZATION_POLICY.md`.
