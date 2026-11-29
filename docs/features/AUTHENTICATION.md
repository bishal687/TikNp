# Authentication

Consolidated documentation for TikNP authentication: backend NestJS auth endpoints, token/cookie handling, security controls, and the frontend split-screen auth redesign.

> Ground truth: backend NestJS 12 + TypeORM + PostgreSQL + Redis + JWT (access 15m / refresh 7d, bcrypt cost 12, refresh token SHA-256 hashed + rotated, login lockout 5/min). Frontend React 19 + Vite + Tailwind 4.

## Table of Contents

- [Overview](#overview)
- [Architecture Summary](#architecture-summary)
- [Backend Endpoints](#backend-endpoints)
- [Authentication Flows](#authentication-flows)
- [OAuth (UI-only)](#oauth-ui-only)
- [Cookies and Token Storage](#cookies-and-token-storage)
- [Security Controls](#security-controls)
- [Password Rules](#password-rules)
- [Frontend Auth Redesign](#frontend-auth-redesign)
- [Accessibility](#accessibility)
- [Current status vs planned](#current-status-vs-planned)
- [Known issues / limitations](#known-issues--limitations)
- [Related Docs](#related-docs)

## Overview

TikNP authentication is provided by a NestJS backend under base path `/api/v1/auth` and consumed by a React (Vite) user app. The frontend presents a single `/auth` route whose panel is shared between the full page and an in-app modal. Most auth endpoints do not require a JWT; `GET /auth/me`, `POST /auth/send-email-verification`, and `POST /auth/verify-email` do.

Sources consolidated:
- `docs/backend/AUTH_API.md`
- `docs/frontend/AUTHENTICATION_DESIGN_UPGRADE_REPORT.md`
- `docs/design/PAGES/auth.md`

## Architecture Summary

| Layer | Technology | Notes |
|---|---|---|
| Backend framework | NestJS 12 | Auth module under `/api/v1/auth` |
| ORM / DB | TypeORM + PostgreSQL | Users, refresh tokens, reset tokens |
| Cache / rate state | Redis | Lockout counters, reset tokens, OTPs (TTL) |
| Tokens | JWT | Access 15m, refresh 7d |
| Password hashing | bcrypt | Cost 12 |
| Refresh token storage | SHA-256 hash + rotation | Hashed at rest, rotated on refresh |
| Frontend | React 19 + Vite + Tailwind 4 | User app at `apps/user` |

## Backend Endpoints

Base path: `/api/v1/auth`. 13 endpoints are documented.

| # | Method | Path | Auth | Body / Params |
|---|---|---|---|---|
| 1 | POST | `/auth/register` | No | `{ fullName, username, email?, phoneNumber?, password, dateOfBirth? }` |
| 2 | POST | `/auth/login` | No | `{ identifier (or username/email), password }` |
| 3 | POST | `/auth/refresh` | No (cookie) | `{ refreshToken }` — also reads `refresh_token` cookie |
| 4 | POST | `/auth/logout` | No | `{ refreshToken }` — clears `refresh_token` cookie |
| 5 | GET | `/auth/me` | Yes | Current user |
| 6 | POST | `/auth/forgot-password` | No | `{ email }` |
| 7 | POST | `/auth/reset-password` | No | `{ token, newPassword }` |
| 8 | POST | `/auth/send-email-verification` | Yes | — |
| 9 | POST | `/auth/verify-email` | Yes | `{ code }` |
| 10 | POST | `/auth/send-phone-otp` | No | `{ phoneNumber }` |
| 11 | POST | `/auth/verify-phone-otp` | No | `{ phoneNumber, code }` |
| 12 | POST | `/auth/oauth/google` | No | `{ id, email?, name?, avatarUrl? }` |
| 13 | POST | `/auth/oauth/facebook` | No | Same shape as Google |

Note on OTP: `verify-phone-otp` returns `{ success: true }` with no access token — phone OTP never issued a session. Endpoints exist server-side but cannot be started from the current UI (see [Frontend Auth Redesign](#frontend-auth-redesign)).

## Authentication Flows

| Flow | Endpoint(s) | Behavior |
|---|---|---|
| Register | `POST /auth/register` | Creates account; collects fullName, username, email/phone, password, dateOfBirth (backend enforces ≥ 13). |
| Login | `POST /auth/login` | Identifier (username or email) + password; issues access + refresh tokens. |
| Refresh | `POST /auth/refresh` | Rotates refresh token; reads cookie or body. |
| Logout | `POST /auth/logout` | Clears `refresh_token` cookie; invalidates refresh token. |
| Forgot password | `POST /auth/forgot-password` | Email-based reset link. |
| Reset password | `POST /auth/reset-password` | Token + new password. |
| Email verification | `POST /auth/send-email-verification`, `POST /auth/verify-email` | Code-based (auth required). |
| Phone OTP | `POST /auth/send-phone-otp`, `POST /auth/verify-phone-otp` | Code-based; no session issued. |

## OAuth (UI-only)

OAuth is **not configured**. `POST /auth/oauth/google` and `POST /auth/oauth/facebook` exist server-side and "work with profile data", but require provider client IDs that are not set. In the frontend, the Google and Facebook buttons are present but surface a "… login is coming soon." message rather than simulating a connection. Apple is not offered (matches the prior popup design).

Status: **PLANNED / NOT CONFIGURED** — actual OAuth flow implementation pending backend integration and provider credentials.

## Cookies and Token Storage

### Backend cookie configuration

| Property | Value |
|---|---|
| Cookie name | `refresh_token` |
| Path scope | `/api/v1/auth` |
| HttpOnly | Yes |
| Secure | Production only |
| SameSite | `Lax` (dev) / `Strict` (prod) |
| Expiry | 7 days |
| Refresh reads cookie | Yes (`/auth/refresh`) |
| Logout clears cookie | Yes (`/auth/logout`) |
| CORS credentials | Enabled |

### Token handling note (transitional)

The source `AUTH_API.md` contains a transitional note: the backend "currently returns refresh tokens in JSON," with the recommended production change being an HttpOnly/Secure/SameSite cookie and removal from the JSON body. The cookie configuration section, however, states the refresh token **is** set as an HttpOnly cookie on `/api/v1/auth` paths. These two statements coexist in the source and are **NOT FULLY RECONCILED** here — treat the exact production response shape as **NOT VERIFIED**.

### Frontend token storage

- Access token: held in memory / localStorage (interim).
- Refresh token: localStorage (interim).
- Session persistence uses `apps/user/src/lib/authStorage.ts` (shared by `services/api.ts` and `contexts/AuthContext.tsx`):
  - "Remember me" **off** (default) → `sessionStorage`, cleared when tab closes.
  - "Remember me" **on** → `localStorage`, survives browser restart.
  - A key lives in exactly one store; writing removes it from the other.
  - Silent refreshes update the token in place (a session-only login is never promoted to persistent).
- CSRF protection should be added when cookie-based refresh is enabled (planned).

## Security Controls

| Control | Implementation | Source |
|---|---|---|
| Password hashing | bcrypt, cost 12 | `AUTH_API.md` |
| Refresh token at rest | SHA-256 hashed | `AUTH_API.md` |
| Refresh rotation | Rotated on every refresh | `AUTH_API.md` |
| Login lockout | 5 failed attempts / minute / identifier (Redis) | `AUTH_API.md` |
| Reset tokens & OTPs | Stored in Redis with TTL | `AUTH_API.md` |
| Access token lifetime | 15 minutes | Ground truth |
| Refresh token lifetime | 7 days | Ground truth |
| Cookie flags | HttpOnly, Secure (prod), SameSite | `AUTH_API.md` |
| CORS | Credentials enabled | `AUTH_API.md` |

CSRF protection when cookie-based refresh is enabled: **PLANNED**.

## Password Rules

| Layer | Rule | Source |
|---|---|---|
| Client (signup) | ≥ 6 characters (client-only guard) | `auth.md`, design report |
| Backend | Accepts any non-empty password | `auth.md` Known gaps |

**Discrepancy (UNRESOLVED):** the client enforces ≥ 6 on signup, but the backend enforces only non-empty. Password minimum length is **unenforced in the backend**. Client-side strength meter is cosmetic only; server-side strength validation should be added (planned).

## Frontend Auth Redesign

The `/auth` experience was redesigned into a premium, split-screen, TikTok-inspired system while preserving all API contracts, context interfaces, and session management (no breaking changes, no new dependencies).

### Route and component model

| Concern | File |
|---|---|
| Page frame (`/auth`) | `apps/user/src/pages/Auth.tsx` |
| Shared card body (page + modal) | `apps/user/src/components/auth/AuthPanel.tsx` |
| Dialog frame | `apps/user/src/components/AuthModal.tsx` |
| Modal state | `apps/user/src/contexts/AuthModalContext.tsx` |
| Auth state / tokens | `apps/user/src/contexts/AuthContext.tsx` |
| HTTP client (token refresh) | `apps/user/src/services/api.ts` |
| Token/user persistence | `apps/user/src/lib/authStorage.ts` |

The `/auth` page and the in-app sign-in popup render the **same** `AuthPanel`. Restyle the card in `AuthPanel.tsx` and both surfaces change together.

### Modes (`?mode=`)

| URL | PanelMode | Behavior |
|---|---|---|
| *(none)* / `?mode=login` | `login` | `POST /auth/login`, then redirect |
| `?mode=signup` (or `register`) | `signup` | `POST /auth/register`, then redirect |
| `?mode=forgot` | `forgot-password` | `POST /auth/forgot-password` |
| `?mode=reset&token=…` | `reset` | `POST /auth/reset-password` |

Mode lives in the URL so browser back/forward moves between panels; switching clears the previous panel's fields/errors/success.

### New components (`components/auth/new/`)

`AuthBackground`, `AuthBrandPanel`, `AuthCard`, `AuthTabs`, `AuthInput`, `PasswordInput`, `AuthPrimaryButton`, `SocialAuthButtons`, `AuthFooter`, `AuthLayout`, `LoginForm`, `SignupForm`, `ForgotPasswordForm`, `ResetPasswordForm`, `index.ts` (barrel).

Component conventions: `ForwardRef` inputs, TypeScript prop interfaces, `Auth*` prefix, barrel exports.

### Design tokens (`--ds-auth-*`)

25+ auth-specific CSS variables prefixed `--ds-auth-*` were added to `design-system/tokens.css`, plus 200+ lines of auth utility classes in `base.css`. Key colors:

| Token | Value |
|---|---|
| `--ds-auth-bg` | `#08090D` |
| `--ds-auth-bg-secondary` | `#101116` |
| `--ds-auth-glass` | `rgba(255,255,255,0.045)` |
| `--ds-auth-surface` | `#191B23` |
| `--ds-accent` | `#F23868` |
| `--ds-accent-secondary` | `#FF6B91` |
| `--ds-text-primary` | `#FFFFFF` |
| `--ds-text-secondary` | `#A1A1AA` |
| `--ds-auth-border` | `rgba(255,255,255,0.09)` |

Note: the design-spec page (`docs/design/PAGES/auth.md`) describes a later single-card "glass" treatment using `tnl-*` classes and a four-stop spectrum (`#FFA3BE → #F23868 → #D92080 → #9D3BE8`) rather than the split-screen `--ds-auth-*` system. Both descriptions exist in the sources; which is the live implementation is **NOT VERIFIED** here. The design spec also states ~2,000 lines of legacy `.auth-page` CSS and `features/auth/*` are dead code (no importers).

### Responsive behavior and tested viewports

| Breakpoint | Layout |
|---|---|
| ≥1024px (Desktop) | Split-screen: brand panel (55%) + auth card (45%) |
| 768–1023px (Tablet) | Stacked: compact brand header + auth card |
| <768px (Mobile) | Auth card only, brand panel hidden |
| <430px | Reduced padding, smaller inputs, compact buttons |

Tested viewport widths (all marked ✓ in source): **1920, 1440, 1024, 768, 430, 390, 360 px**.

### Validation (client)

| Field | Rule |
|---|---|
| Email/username (login) | required |
| Password (login) | required |
| Full name, username, email, password (signup) | all required |
| Username (signup) | `/^[a-z0-9_]{3,30}$/` after trim + lowercase |
| Password (signup) | ≥ 6 chars (client-only guard) |
| Confirm | must equal password |
| Reset token + new password | required; new password must match confirm |

Date of birth collected on signup, sent as `dateOfBirth`; backend enforces ≥ 13. No terms checkbox, no phone field in the popup.

### Verification evidence (from design report)

- `tsc -b` — no errors; `vite build` — successful production build.
- `feed-utils` suite: 5 tests passed.
- Manual verification checklist: login/registration/forgot/reset validation, mode switching, loading/error/success states, social buttons, remember-me, keyboard nav, mobile responsive, reduced motion — all marked done in the source. These are **REPORTED** results, not independently re-run here.

## Accessibility

Present (per design spec):
- Modal is `role="dialog"` + `aria-modal`, labelled by `#auth-panel-title`; Escape and backdrop clicks close it.
- First field receives focus on mount and on panel change.
- Password reveal buttons carry `aria-label="Show/Hide password"`.
- Social buttons have visible text labels (icons need no `aria-label`).
- `prefers-reduced-motion` overrides present; `forced-colors: active` falls back to `CanvasText`; `background-clip: text` has solid-color fallbacks.

**A11y gaps (UNRESOLVED):** only basic ARIA attributes are present; a full WCAG 2.1 AA audit is **recommended / NOT DONE**. Decorative floating icons (10) may affect low-end device performance (mitigated by reduced-motion). Mobile brand panel is hidden <768px (no compact logo header yet).

## Current status vs planned

| Capability | Status |
|---|---|
| Register / login / refresh / logout / forgot / reset | Implemented |
| Email verification (send/verify) | Implemented (auth required) |
| Phone OTP endpoints | Implemented server-side; **not startable from UI**; never issues a session |
| Cookie-based refresh (HttpOnly, SameSite, Secure prod) | Implemented per cookie section; JSON-response note unreconciled (NOT VERIFIED) |
| Login lockout (5/min) | Implemented (Redis) |
| Password rules | Client ≥6; **backend only non-empty** (mismatch) |
| OAuth (Google/Facebook) | **PLANNED — UI-only, not configured** |
| Apple OAuth | Not offered (by design) |
| Client-side rate limiting | **PLANNED — none; relies on backend** |
| Server-side password strength | **PLANNED** |
| CSRF protection (for cookie refresh) | **PLANNED** |
| Production email deep-linking for reset | **PLANNED** (dev trusts pasted token) |
| Passkey/WebAuthn, Captcha, analytics, i18n | **PLANNED (future enhancements)** |
| Full WCAG 2.1 AA audit | **PLANNED / NOT DONE** |

## Known issues / limitations

1. **OAuth not configured** — Google/Facebook buttons are UI-only; no real flow (PLANNED).
2. **Password minimum length unenforced in backend** — client requires ≥6; API accepts any non-empty (UNRESOLVED).
3. **No client-side rate limiting** — relies on backend; lockout message surfaced verbatim, no client cooldown (PLANNED).
4. **Accessibility** — basic ARIA only; full WCAG 2.1 AA audit recommended, not done (UNRESOLVED).
5. **Reset flow trusts a pasted token** — fine in dev; production needs email deep-linking (PLANNED).
6. **Cookie vs JSON refresh-token response shape** — source is internally inconsistent; production shape NOT VERIFIED.
7. **Dead CSS / components** — ~2,000 lines of legacy `.auth-page` CSS and `features/auth/*` have no importers (cleanup pending; separate decision).
8. **Mobile brand panel hidden** <768px — no compact logo header (minor).
9. **Floating icons** — 10 decorative icons may impact very low-end devices (mitigated by reduced-motion).

## Related Docs

- Sibling: [`USER_PROFILES.md`](USER_PROFILES.md)
- Architecture: [`../architecture/API_ARCHITECTURE.md`](../architecture/API_ARCHITECTURE.md), [`../architecture/SECURITY_ARCHITECTURE.md`](../architecture/SECURITY_ARCHITECTURE.md)
- Quality: [`../quality/KNOWN_ISSUES.md`](../quality/KNOWN_ISSUES.md)
- Sources: `docs/backend/AUTH_API.md`, `docs/frontend/AUTHENTICATION_DESIGN_UPGRADE_REPORT.md`, `docs/design/PAGES/auth.md`