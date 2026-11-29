# Authentication API

Base path: `/api/v1/auth`. Most endpoints don't require auth (except me, verify-email, send-email-verification).

## Endpoints
- `POST /auth/register` — `{ fullName, username, email?, phoneNumber?, password, dateOfBirth? }`
- `POST /auth/login` — `{ identifier (or username/email), password }`
- `POST /auth/refresh` — `{ refreshToken }`
- `POST /auth/logout` — `{ refreshToken }`
- `GET /auth/me` (auth) — current user
- `POST /auth/forgot-password` — `{ email }`
- `POST /auth/reset-password` — `{ token, newPassword }`
- `POST /auth/send-email-verification` (auth)
- `POST /auth/verify-email` (auth) — `{ code }`
- `POST /auth/send-phone-otp` — `{ phoneNumber }`
- `POST /auth/verify-phone-otp` — `{ phoneNumber, code }`
- `POST /auth/oauth/google` — `{ id, email?, name?, avatarUrl? }`
- `POST /auth/oauth/facebook` — same

## Security
- Passwords hashed with bcrypt (cost 12).
- Refresh tokens stored as SHA-256 hashes; rotation on refresh.
- Login lockout: 5 failed attempts per minute per identifier (Redis).
- Reset tokens and OTPs stored in Redis with TTL.
- OAuth providers not configured by default; endpoints work with profile data.
- SMS/email providers not configured; codes returned in dev mode only.

## Token handling note

The backend currently returns refresh tokens in JSON. For production, the recommended change is to set the refresh token as an HttpOnly, Secure, SameSite cookie and remove it from the JSON response. The frontend stores the access token in memory/localStorage and the refresh token in localStorage (interim). CORS must allow credentials. CSRF protection should be added when cookie-based refresh is enabled.

## Cookie configuration

Refresh token is set as an HttpOnly cookie named 'refresh_token' on /api/v1/auth paths. Secure in production, SameSite=Lax (dev) / Strict (prod). Expiry 7 days. The /auth/refresh endpoint reads the cookie. /auth/logout clears it. CORS credentials enabled.
