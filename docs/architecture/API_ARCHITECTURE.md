# TikNP API Architecture

## Document Control

| Field | Value |
|-------|-------|
| Document | TikNP API Architecture (Consolidated) |
| Path | `docs/architecture/API_ARCHITECTURE.md` |
| Version | 1.0 |
| Status | Current as of 2026-11-27 |
| Source documents | `BACKEND_ARCHITECTURE.md`, `NESTJS_SETUP.md`, `AUTH_API.md`, `API_INVENTORY.md`, `08_API_SPECIFICATION.md` (live-mediamtx), `FRONTEND_ARCHITECTURE.md` (transport) |

---

## Table of Contents

1. [Architecture Status](#1-architecture-status)
2. [REST Conventions](#2-rest-conventions)
3. [Response Envelope](#3-response-envelope)
4. [Authentication](#4-authentication)
5. [Pagination](#5-pagination)
6. [Error Handling](#6-error-handling)
7. [Rate Limiting](#7-rate-limiting)
8. [Versioning](#8-versioning)
9. [API Domain Index](#9-api-domain-index)
10. [LIVE API Specification](#10-live-api-specification)
11. [Current Status vs Planned](#11-current-status-vs-planned)
12. [Cross-References](#12-cross-references)

---

## 1. Architecture Status

**Status**: REST API implemented for core domains (Auth, Users, Follows, Posts, Feed). Extended domains (Explore, Hashtags, Comments, Notifications, Messaging, Wallet, Earnings, Gifts, Search, Withdrawals, Sidebar, Live) have controllers/DTOs that compile but **runtime NOT TESTED**. API prefix: `/api/v1`. Base URL: `http://localhost:3001/api/v1` (local), production TBD.

---

## 2. REST Conventions

| Convention | Rule |
|------------|------|
| **Base Path** | `/api/v1` |
| **Protocol** | HTTPS only (HTTP allowed local dev) |
| **Content-Type** | `application/json` |
| **Auth** | `Authorization: Bearer <access_token>` (JWT) |
| **Refresh Token** | HttpOnly cookie `refresh_token` (production) / JSON (dev) |
| **Idempotency** | `Idempotency-Key` header for mutating operations (payments, gifts, LIVE start) |
| **IDs in API** | UUID `public_id` only — **never** internal BIGINT `id` |
| **Timestamps** | ISO 8601 (`TIMESTAMPTZ` → `2026-11-27T09:47:48.123Z`) |
| **Enums** | Lowercase strings (`public`, `followers_only`, `private`) |
| **Booleans** | `true`/`false` (not 1/0) |
| **Deleted Resources** | 404 (soft-deleted filtered at query level) |

---

## 3. Response Envelope

### 3.1 Success Response
```json
{
  "success": true,
  "message": "string (human-readable, optional)",
  "data": { ... } | [ ... ] | null
}
```

### 3.2 Error Response
```json
{
  "success": false,
  "message": "string (error description)",
  "data": null,
  "errors": [ { "field": "string", "message": "string" } ]  // validation errors only
}
```

### 3.3 HTTP Status Codes
| Code | Use Case |
|------|----------|
| 200 | Successful GET, PUT, PATCH |
| 201 | Successful POST (resource created) |
| 204 | Successful DELETE |
| 400 | Validation error (DTO failed) |
| 401 | Unauthenticated (missing/invalid token) |
| 403 | Forbidden (authenticated but not authorized) |
| 404 | Resource not found |
| 409 | Conflict (duplicate, invalid state transition) |
| 422 | Unprocessable (business rule violation) |
| 429 | Rate limited |
| 500 | Internal server error |
| 503 | Service unavailable (downstream provider) |

---

## 4. Authentication

### 4.1 Access Token
- JWT (RS256 or HS256), 15-minute expiry
- Header: `Authorization: Bearer <access_token>`
- Claims: `sub` (user BIGINT `id`), `public_id` (UUID), `role` (planned), `type: "access"`, `iat`, `exp`

### 4.2 Refresh Token
- Opaque token, 7-day expiry
- **Production**: HttpOnly, Secure, SameSite=Strict cookie on `/api/v1/auth` paths
- **Development**: Returned in JSON body (`refreshToken`)
- Rotation: New refresh token issued on each `/auth/refresh`; old token hash revoked

### 4.3 Endpoints (from `AUTH_API.md`)
| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/auth/register` | Public | Register new user |
| POST | `/auth/login` | Public | Login (identifier + password) |
| POST | `/auth/refresh` | Refresh cookie | Rotate access + refresh tokens |
| POST | `/auth/logout` | Refresh cookie | Revoke refresh token |
| GET | `/auth/me` | Access token | Current user profile |
| POST | `/auth/forgot-password` | Public | Initiate password reset |
| POST | `/auth/reset-password` | Public | Complete password reset |
| POST | `/auth/send-email-verification` | Access token | Send verification email |
| POST | `/auth/verify-email` | Access token | Verify email code |
| POST | `/auth/send-phone-otp` | Public | Send SMS OTP |
| POST | `/auth/verify-phone-otp` | Public | Verify phone OTP |
| POST | `/auth/oauth/google` | Public | Google OAuth login |
| POST | `/auth/oauth/facebook` | Public | Facebook OAuth login |

---

## 5. Pagination

### 5.1 Cursor Pagination (Standard)
Used for all list endpoints (feed, posts, comments, messages, LIVE sessions, etc.).

**Request**:
```
GET /api/v1/feed/following?cursor=eyJpZCI6MTIzfQ&limit=20
```
- `cursor`: Opaque base64-encoded cursor (optional, first page omits)
- `limit`: Page size (default 20, max 50)

**Response**:
```json
{
  "success": true,
  "message": "",
  "data": {
    "items": [ ... ],
    "nextCursor": "eyJpZCI6MTQ1fQ" | null,
    "hasMore": true
  }
}
```

### 5.2 Offset Pagination (Legacy/Internal)
Not used in public API. Admin exports may use offset for simplicity.

---

## 6. Error Handling

### 6.1 Global Exception Filter
All exceptions caught by global filter → normalized to error envelope.

### 6.2 Validation Errors (400)
```json
{
  "success": false,
  "message": "Validation failed",
  "data": null,
  "errors": [
    { "field": "email", "message": "Email is required" },
    { "field": "password", "message": "Password must be at least 8 characters" }
  ]
}
```

### 6.3 Business Rule Errors (422)
```json
{
  "success": false,
  "message": "Insufficient coin balance",
  "data": null,
  "errors": [
    { "field": "coin_balance", "message": "Current balance: 50, required: 100" }
  ]
}
```

### 6.4 Correlation ID
- `X-Correlation-ID` header echoed in response for tracing
- Generated per request if not provided

---

## 7. Rate Limiting

### 7.1 Current Implementation
| Endpoint | Limit | Window | Store |
|----------|-------|--------|-------|
| `/auth/login` | 5 attempts | 1 minute | Redis (per identifier) |
| `/auth/register` | 5 attempts | 1 minute | Redis (per IP) |
| `/auth/refresh` | 10 requests | 1 minute | Redis (per user) |

### 7.2 Planned / Unresolved
- Per-endpoint rate limiting for all API routes
- Tiered limits (authenticated vs anonymous)
- WebSocket connection limits
- Live token issuance limits

---

## 8. Versioning

**Strategy**: URL prefix versioning (`/api/v1`). No header-based versioning.

- **Breaking changes**: New version (`/api/v2`)
- **Additive changes**: Same version (new fields, new endpoints)
- **Deprecation**: 90-day notice via `Deprecation` header + changelog

**Status**: Versioning strategy documented but not formally enforced (no v2 exists).

---

## 9. API Domain Index

### 9.1 Auth (`/api/v1/auth`)
| Endpoint | Method | Auth | Feature Doc |
|----------|--------|------|-------------|
| `/register` | POST | Public | `../features/AUTHENTICATION.md` |
| `/login` | POST | Public | `../features/AUTHENTICATION.md` |
| `/refresh` | POST | Refresh cookie | `../features/AUTHENTICATION.md` |
| `/logout` | POST | Refresh cookie | `../features/AUTHENTICATION.md` |
| `/me` | GET | Access token | `../features/AUTHENTICATION.md` |
| `/forgot-password` | POST | Public | `../features/AUTHENTICATION.md` |
| `/reset-password` | POST | Public | `../features/AUTHENTICATION.md` |
| `/send-email-verification` | POST | Access token | `../features/AUTHENTICATION.md` |
| `/verify-email` | POST | Access token | `../features/AUTHENTICATION.md` |
| `/send-phone-otp` | POST | Public | `../features/AUTHENTICATION.md` |
| `/verify-phone-otp` | POST | Public | `../features/AUTHENTICATION.md` |
| `/oauth/google` | POST | Public | `../features/AUTHENTICATION.md` |
| `/oauth/facebook` | POST | Public | `../features/AUTHENTICATION.md` |

### 9.2 Users (`/api/v1/users`)
| Endpoint | Method | Auth | Feature Doc |
|----------|--------|------|-------------|
| `/me/profile` | GET/PATCH | Access token | `../features/USER_PROFILE.md` |
| `/me/settings` | GET/PATCH | Access token | `../features/USER_SETTINGS.md` |
| `/me/privacy` | GET/PATCH | Access token | `../features/PRIVACY.md` |
| `/me/blocks` | GET/POST/DELETE | Access token | `../features/BLOCKS.md` |
| `/:publicId` | GET | Access token | `../features/USER_PROFILE.md` |
| `/:publicId/follow` | POST/DELETE | Access token | `../features/FOLLOWS.md` |
| `/:publicId/follow-status` | GET | Access token | `../features/FOLLOWS.md` |

### 9.3 Posts (`/api/v1/posts`)
| Endpoint | Method | Auth | Feature Doc |
|----------|--------|------|-------------|
| `/` | POST | Access token | `../features/POSTS.md` |
| `/:publicId` | GET/PATCH/DELETE | Access token | `../features/POSTS.md` |
| `/:publicId/media` | POST | Access token | `../features/MEDIA_UPLOAD.md` |
| `/:publicId/like` | POST/DELETE | Access token | `../features/ENGAGEMENT.md` |
| `/:publicId/bookmark` | POST/DELETE | Access token | `../features/ENGAGEMENT.md` |
| `/:publicId/share` | POST | Access token | `../features/ENGAGEMENT.md` |

### 9.4 Feed (`/api/v1/feed`)
| Endpoint | Method | Auth | Feature Doc |
|----------|--------|------|-------------|
| `/following` | GET | Access token | `../features/FEED.md` |
| `/explore` | GET | Access token | `../features/EXPLORE.md` |

### 9.5 Hashtags (`/api/v1/hashtags`)
| Endpoint | Method | Auth | Feature Doc |
|----------|--------|------|-------------|
| `/` | GET | Access token | `../features/HASHTAGS.md` |
| `/:name` | GET | Access token | `../features/HASHTAGS.md` |
| `/trending` | GET | Access token | `../features/HASHTAGS.md` |

### 9.6 Comments (`/api/v1/comments`)
| Endpoint | Method | Auth | Feature Doc |
|----------|--------|------|-------------|
| `/posts/:postPublicId` | GET | Access token | `../features/COMMENTS.md` |
| `/posts/:postPublicId` | POST | Access token | `../features/COMMENTS.md` |
| `/:publicId` | PATCH/DELETE | Access token | `../features/COMMENTS.md` |
| `/:publicId/like` | POST/DELETE | Access token | `../features/ENGAGEMENT.md` |
| `/:publicId/replies` | GET | Access token | `../features/COMMENTS.md` |

### 9.7 Messaging (`/api/v1/messages`)
| Endpoint | Method | Auth | Feature Doc |
|----------|--------|------|-------------|
| `/conversations` | GET | Access token | `../features/MESSAGING.md` |
| `/conversations` | POST | Access token | `../features/MESSAGING.md` |
| `/conversations/:publicId` | GET | Access token | `../features/MESSAGING.md` |
| `/conversations/:publicId/messages` | GET | Access token | `../features/MESSAGING.md` |
| `/conversations/:publicId/messages` | POST | Access token | `../features/MESSAGING.md` |
| `/conversations/:publicId/read` | POST | Access token | `../features/MESSAGING.md` |
| **WebSocket** | `/ws/messaging` | JWT handshake | `../features/MESSAGING.md` |

### 9.8 Notifications (`/api/v1/notifications`)
| Endpoint | Method | Auth | Feature Doc |
|----------|--------|------|-------------|
| `/` | GET | Access token | `../features/NOTIFICATIONS.md` |
| `/:publicId/read` | POST | Access token | `../features/NOTIFICATIONS.md` |
| `/read-all` | POST | Access token | `../features/NOTIFICATIONS.md` |

### 9.9 Wallet (`/api/v1/wallet`)
| Endpoint | Method | Auth | Feature Doc |
|----------|--------|------|-------------|
| `/` | GET | Access token | `../features/WALLET.md` |
| `/ledger` | GET | Access token | `../features/WALLET.md` |
| `/purchase` | POST | Access token | `../features/PAYMENTS.md` |
| `/purchase/callback` | POST | Provider callback | `../features/PAYMENTS.md` |

### 9.10 Earnings (`/api/v1/earnings`)
| Endpoint | Method | Auth | Feature Doc |
|----------|--------|------|-------------|
| `/` | GET | Access token | `../features/EARNINGS.md` |
| `/ledger` | GET | Access token | `../features/EARNINGS.md` |

### 9.11 Withdrawals (`/api/v1/withdrawals`)
| Endpoint | Method | Auth | Feature Doc |
|----------|--------|------|-------------|
| `/` | GET | Access token | `../features/WITHDRAWALS.md` |
| `/` | POST | Access token | `../features/WITHDRAWALS.md` |
| `/:publicId` | GET | Access token | `../features/WITHDRAWALS.md` |
| `/payout-accounts` | GET/POST | Access token | `../features/WITHDRAWALS.md` |
| `/payout-accounts/:publicId` | PATCH/DELETE | Access token | `../features/WITHDRAWALS.md` |

### 9.12 Search (`/api/v1/search`)
| Endpoint | Method | Auth | Feature Doc |
|----------|--------|------|-------------|
| `/` | GET | Access token | `../features/SEARCH.md` |
| `/suggestions` | GET | Access token | `../features/SEARCH.md` |

### 9.13 Sidebar (`/api/v1/sidebar`)
| Endpoint | Method | Auth | Feature Doc |
|----------|--------|------|-------------|
| `/` | GET | Access token | `../features/SIDEBAR.md` |

### 9.14 Live (`/api/v1/live`) — See Section 10 for full spec
| Endpoint | Method | Auth | Feature Doc |
|----------|--------|------|-------------|
| `/sessions` | GET/POST | Access token | `../features/LIVE.md` |
| `/sessions/:publicId` | GET/PATCH | Access token | `../features/LIVE.md` |
| `/sessions/:publicId/start` | POST | Access token | `../features/LIVE.md` |
| `/sessions/:publicId/stop` | POST | Access token | `../features/LIVE.md` |
| `/sessions/:publicId/playback` | GET/POST | Policy-based | `../features/LIVE.md` |
| `/sessions/:publicId/join` | POST | Access token | `../features/LIVE.md` |
| `/sessions/:publicId/leave` | POST | Access token | `../features/LIVE.md` |
| `/sessions/:publicId/heartbeat` | POST | Access token | `../features/LIVE.md` |
| `/sessions/:publicId/viewers/count` | GET | Public/Limited | `../features/LIVE.md` |
| `/sessions/:publicId/gifts` | POST | Access token | `../features/LIVE_GIFTS.md` |
| `/sessions/:publicId/chat/messages` | GET/POST | Policy-based | `../features/LIVE_CHAT.md` |
| `/sessions/:publicId/moderation/actions` | GET/POST | Mod/Admin/Owner | `../features/LIVE_MODERATION.md` |
| `/sessions/:publicId/analytics` | GET | Owner/Admin | `../features/LIVE_ANALYTICS.md` |
| `/sessions/:publicId/report` | POST | Access token | `../features/REPORTING.md` |
| **Internal** `/internal/live/mediamtx/auth` | POST | Internal (hook secret/mTLS) | `../live-infrastructure/LIVE_SECURITY_ARCHITECTURE.md` |

### 9.15 Admin (`/api/v1/admin`) — Requires Backend RBAC (NOT IMPLEMENTED)
| Endpoint | Method | Auth | Feature Doc |
|----------|--------|------|-------------|
| `/users` | GET | Admin JWT | `../features/ADMIN_USERS.md` |
| `/gifts` | GET/POST | Admin JWT | `../features/ADMIN_GIFTS.md` |
| `/payments` | GET | Admin JWT | `../features/ADMIN_PAYMENTS.md` |
| `/finance` | GET | Admin JWT | `../features/ADMIN_FINANCE.md` |
| `/creator-earnings` | GET | Admin JWT | `../features/ADMIN_EARNINGS.md` |
| `/withdrawals` | GET/PATCH | Admin JWT | `../features/ADMIN_WITHDRAWALS.md` |
| `/reconciliation` | GET | Admin JWT | `../features/ADMIN_RECONCILIATION.md` |
| `/audit` | GET | Admin JWT | `../features/ADMIN_AUDIT.md` |
| `/roles-permissions` | GET/POST | Admin JWT | `../features/ADMIN_RBAC.md` |
| `/settings` | GET/PATCH | Admin JWT | `../features/ADMIN_SETTINGS.md` |

> **Critical**: Admin endpoints currently accept any valid JWT. Backend RBAC **NOT IMPLEMENTED**. See `SECURITY_ARCHITECTURE.md`.

---

## 10. LIVE API Specification

Per `08_API_SPECIFICATION.md` (live-mediamtx), the LIVE API follows the same conventions with these additions:

### 10.1 Idempotency
Required for: `POST /live/sessions/:id/start`, `POST /live/sessions/:id/gifts`
- Header: `Idempotency-Key: <uuid>`
- Server stores key with result; replay returns original response

### 10.2 Token Claims (Publish/Playback)
Publish token (short-lived, ~5 min):
```json
{
  "sub": "<user_id>",
  "sessionPublicId": "<uuid>",
  "role": "publisher",
  "protocol": "whip",
  "allowedOrigin": "<origin>",
  "exp": <timestamp>,
  "jti": "<unique>"
}
```

Playback token (short-lived, ~10 min):
```json
{
  "sub": "<user_id>",
  "sessionPublicId": "<uuid>",
  "role": "viewer",
  "protocol": "whep|hls",
  "exp": <timestamp>
}
```

### 10.3 MediaMTX Internal Auth Hook
- **Endpoint**: `POST /api/v1/internal/live/mediamtx/auth`
- **Auth**: Internal only (hook secret / mTLS / private network)
- **Request**: MediaMTX external auth payload (action, path, ip, token, user, pass)
- **Response**: `{ "allow": true, "reason": "" }` or `{ "allow": false, "reason": "invalid_token" }`

### 10.4 WebSocket Namespace
- **Path**: `/live` (socket.io)
- **Events**: `join_room`, `leave_room`, `chat:send`, `chat:message`, `viewer:count`, `session:state`, `gift:sent`, `moderation:action`
- **Auth**: JWT handshake + session authorization

---

## 11. Current Status vs Planned

| Area | Current | Planned / Unresolved |
|------|---------|---------------------|
| Core REST (Auth, Users, Follows, Posts, Feed) | Functional, tested at compile | Runtime integration tests |
| Extended REST (Explore, Hashtags, Comments, Notifications, Messaging, Wallet, Earnings, Gifts, Search, Withdrawals, Sidebar) | Controllers compile | Runtime tests, feature docs |
| LIVE REST | Controllers compile | **Runtime NOT TESTED**; MediaMTX hook contract unverified |
| Admin REST | Routes defined | **Backend RBAC required** |
| Response Envelope | Implemented globally | — |
| Cursor Pagination | Implemented on feed | Consistent across all list endpoints |
| Error Handling | Global filter implemented | Standardized error codes per domain |
| Rate Limiting | Auth endpoints only | Per-endpoint, tiered limits |
| Versioning | URL prefix documented | Formal deprecation process |
| API Docs | This index + feature doc pointers | OpenAPI/Swagger generation |
| WebSocket | Messaging gateway implemented | LIVE namespace, connection recovery |

---

## 12. Cross-References

- `SYSTEM_ARCHITECTURE.md` — Request flows, ports
- `FRONTEND_ARCHITECTURE.md` — API transport, Vite proxy
- `BACKEND_ARCHITECTURE.md` — Module-to-endpoint mapping
- `DATABASE_ARCHITECTURE.md` — Entity-to-API mapping
- `SECURITY_ARCHITECTURE.md` — AuthN/authZ, security gaps
- `../features/AUTHENTICATION.md` — Auth flow details
- `../features/WALLET.md` — Wallet API details
- `../features/PAYMENTS.md` — Payment API details
- `../features/LIVE.md` — LIVE API details
- `../live-mediamtx/08_API_SPECIFICATION.md` — LIVE API contract
- `../quality/SECURITY_AUDIT.md` — Security audit findings (when available)

---

*End of API_ARCHITECTURE.md*