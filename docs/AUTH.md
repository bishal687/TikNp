# Authentication

AVYRA uses JWT-based authentication with access tokens (short-lived) and refresh tokens (long-lived).

---

## Token lifecycle

| Token | Storage | TTL | Purpose |
|---|---|---|---|
| Access token | `localStorage` (`AVYRA_core_token`) | 15 minutes | API authorization (`Authorization: Bearer <token>`) |
| Refresh token | `localStorage` (`AVYRA_core_refresh_token`) + httpOnly cookie | 7 days | Renew access token |

The refresh token is also set as an httpOnly cookie (`refresh_token`, path `/api/v1/auth`) by the backend, so `credentials: 'include'` requests automatically send it.

---

## Register

**Request:** `POST /api/v1/auth/register`

```json
{
  "fullName": "Test User",
  "username": "testuser",
  "email": "test@example.com",
  "password": "password123",
  "dateOfBirth": "1990-01-01"
}
```

**Response:** HTTP 201

```json
{
  "success": true,
  "message": "Registered",
  "data": {
    "user": { "id": 280, "public_id": "...", "full_name": "...", ... },
    "access_token": "jwt...",
    "refresh_token": "jwt...",
    "expires_in": "15m",
    "token_type": "Bearer"
  }
}
```

The refresh token is also set as an httpOnly cookie.

---

## Login

**Request:** `POST /api/v1/auth/login`

```json
{
  "identifier": "test@example.com",
  "password": "password123"
}
```

`identifier` can also be `username` or `email` â€” the backend accepts `body.identifier ?? body.username ?? body.email`.

**Response:** HTTP 201 (same shape as register)

---

## Frontend auth flow

### `coreApi.register()` / `coreApi.login()`

Both call `coreFetch`, which unwraps the `{ success, message, data }` envelope and returns `body.data`. Then `authResult()` normalizes:

```typescript
{
  token: data.access_token,      // â†’ stored as AVYRA_core_token
  refreshToken: data.refresh_token, // â†’ stored as AVYRA_core_refresh_token
  user: normalizeCoreUser(data.user) // â†’ camelCase CoreUser
}
```

### `AVYRAContext.authenticateUser()`

1. Validates input (email, displayName, username, password).
2. Calls `coreApi.register()` or `coreApi.login()`.
3. On success: `setCoreToken(res.token)`, `setCoreRefreshToken(res.refreshToken)`, stores `res.user`.
4. On failure: `clearCoreAuth()`, shows error message.

### Token refresh

On `401` from any authenticated endpoint (except `/auth/refresh` and `/auth/login`), `coreFetch` calls `POST /api/v1/auth/refresh` once, retries the original request, and on second `401` clears auth and redirects to sign-in.

---

## Logout

**Request:** `POST /api/v1/auth/logout`

Clears the httpOnly refresh cookie on the backend. Frontend calls `clearCoreAuth()` to remove `localStorage` tokens.

---

## Session management

| Endpoint | Method | Description |
|---|---|---|
| `GET /auth/sessions` | List active sessions (JwtAuthGuard) |
| `DELETE /auth/sessions/:sessionId` | Revoke a session (JwtAuthGuard) |
| `POST /auth/logout-all` | Revoke all sessions (JwtAuthGuard) |

---

## Password reset

| Endpoint | Method | Description |
|---|---|---|
| `POST /auth/forgot-password` | Request reset (body: `{ email }`) |
| `POST /auth/reset-password` | Reset with token (body: `{ token, newPassword }`) |

Frontend flows for forgot/reset/verify are currently stubbed â€” backend endpoints exist but are not wired in the UI.

---

## Email / phone verification

| Endpoint | Method | Description |
|---|---|---|
| `POST /auth/send-email-verification` | Send verification email (JwtAuthGuard) |
| `POST /auth/verify-email` | Verify with code (JwtAuthGuard, body: `{ code }`) |
| `POST /auth/send-phone-otp` | Send phone OTP (body: `{ phoneNumber }`) |
| `POST /auth/verify-phone-otp` | Verify phone OTP (body: `{ phoneNumber, code }`) |

Frontend flows are currently stubbed.

---

## OAuth (Google / Facebook)

| Endpoint | Method | Description |
|---|---|---|
| `POST /auth/oauth/google` | Google OAuth login (body: `{ token }`) |
| `POST /auth/oauth/facebook` | Facebook OAuth login (body: `{ token }`) |

Frontend flows are currently stubbed.

---

## Security notes

- Bearer tokens with 15-minute TTL enforced per request
- scrypt password hashing + timing-safe comparison
- Security headers + per-IP auth rate limiting
- Parameterized queries only; input length caps on text fields
- `.env` files are gitignored â€” never commit secrets

