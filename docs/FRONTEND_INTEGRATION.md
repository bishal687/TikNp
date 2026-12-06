# Frontend â†” Backend Integration

This document analyzes the complete integration between the AVYRA frontend (React/Vite) and the NestJS backend. It describes the current state, what works, and what needs attention.

---

## 1. Transport layer

### Vite dev proxy (`apps/user/vite.config.ts`)

| Proxy path | Target | WebSocket |
|---|---|---|
| `/api` | `http://localhost:3001` (or `AVYRA_API_PROXY_TARGET` env) | No |
| `/socket.io` | `http://localhost:3001` (or `AVYRA_API_PROXY_TARGET` env) | Yes |

The proxy target is **correctly set to port 3001**, matching the NestJS backend. No change needed.

### CORS (`backend/src/main.ts`)

Allowed origins from `CORS_ORIGINS` env var: `http://localhost:5173,http://localhost:3000,http://localhost:5174`. Credentials enabled. Covers both frontend dev ports.

---

## 2. API client (`apps/user/src/services/coreApi.ts`)

### `coreFetch` â€” the single fetch wrapper

All product data flows through `coreFetch`. Key behaviors:

1. **Auth header:** Adds `Authorization: Bearer <token>` from `localStorage` (`AVYRA_core_token`).
2. **Credentials:** `credentials: 'include'` (sends httpOnly cookies).
3. **Token refresh:** On `401` (except for `/auth/refresh` and `/auth/login`), calls `refreshAccessToken()` once and retries. On second `401`, clears auth and throws `ApiError`.
4. **Envelope unwrapping:** If response body has `{ success, message, data }` shape, returns `body.data`. Otherwise returns the raw body.

```typescript
// NestJS backend wraps payloads in { success, message, data }.
if (body && typeof body === 'object' && 'success' in body && 'data' in body) {
  return body.data as T;
}
return body as T;
```

### `authResult` â€” normalizes auth responses

Extracts from the backend's `data` field:

```typescript
function authResult(data: any): { token: string; refreshToken: string; user: CoreUser } {
  return {
    token: data?.access_token ?? data?.token ?? '',
    refreshToken: data?.refresh_token ?? '',
    user: normalizeCoreUser(data?.user),
  };
}
```

This correctly maps:
- `data.access_token` â†’ `token`
- `data.refresh_token` â†’ `refreshToken`
- `data.user` â†’ `user` (normalized via `normalizeCoreUser`)

---

## 3. Authentication flow

### `AVYRAContext.authenticateUser()` (`apps/user/src/context/AVYRAContext.tsx:1430`)

1. Validates email, displayName (signup), username (signup), password (min 6 chars).
2. Calls `coreApi.register()` or `coreApi.login()`.
3. On success: `setCoreToken(res.token)`, `setCoreRefreshToken(res.refreshToken)`, stores `res.user` as `authUser`.
4. On failure: `clearCoreAuth()`, shows error message.

### `AuthScreen` (`apps/user/src/screens/AuthScreen.tsx`)

Calls `authenticateUser()` on form submit, handles success/failure UI state.

### Token storage

| Key | localStorage key | Value | TTL |
|---|---|---|---|
| Access token | `AVYRA_core_token` | JWT | 15 minutes |
| Refresh token | `AVYRA_core_refresh_token` | JWT | 7 days |

### Backend auth response (`backend/src/auth/auth.controller.ts`)

Register and login both return:

```json
{
  "success": true,
  "message": "Registered" | "Logged in",
  "data": {
    "user": { ... },
    "access_token": "jwt...",
    "refresh_token": "jwt...",
    "expires_in": "15m",
    "token_type": "Bearer"
  }
}
```

The refresh token is also set as an httpOnly cookie (`refresh_token`, path `/api/v1/auth`).

---

## 4. Response shape mapping

| Frontend expects | Backend returns | Mapping | Status |
|---|---|---|---|
| `res.token` | `data.access_token` | `authResult()` maps `access_token` â†’ `token` | âœ… Working |
| `res.refreshToken` | `data.refresh_token` | `authResult()` maps `refresh_token` â†’ `refreshToken` | âœ… Working |
| `res.user` | `data.user` | `authResult()` passes `data.user` to `normalizeCoreUser()` | âœ… Working |
| `coreFetch` returns `data` | `{ success, message, data }` | `coreFetch` unwraps envelope â†’ returns `body.data` | âœ… Working |

**The frontend integration is already correct.** The `coreFetch` envelope unwrapping and `authResult` normalization handle the backend's `{ success, message, data }` response shape properly. No frontend changes are needed for auth.

---

## 5. Request body mapping (register/login)

### Frontend â†’ Backend

**Register** (`coreApi.register`):
```json
{ "email": "...", "password": "...", "fullName": "...", "username": "..." }
```

**Login** (`coreApi.login`):
```json
{ "identifier": "...", "password": "..." }
```

### Backend handler (`auth.controller.ts`)

**Register:** reads `body.fullName`, `body.username`, `body.email`, `body.phoneNumber`, `body.password`, `body.dateOfBirth`.

**Login:** reads `body.identifier ?? body.username ?? body.email`, `body.password`.

**Mapping is correct.** Frontend sends the fields the backend expects.

---

## 6. Current integration status

### âœ… Working (verified)

- **Register:** `POST /api/v1/auth/register` â†’ HTTP 201 `{ success, message, data: { user, access_token, refresh_token, ... } }`
- **Login:** `POST /api/v1/auth/login` â†’ HTTP 201 `{ success, message, data: { user, access_token, refresh_token, ... } }`
- **Envelope unwrapping:** `coreFetch` correctly extracts `body.data` from `{ success, message, data }`
- **Token normalization:** `authResult` correctly maps `access_token` â†’ `token`, `refresh_token` â†’ `refreshToken`
- **Vite proxy:** `/api` â†’ `http://localhost:3001` (correct port)
- **CORS:** Backend allows `localhost:5173` and `localhost:5174` with credentials
- **Refresh token flow:** `refreshAccessToken()` calls `POST /api/v1/auth/refresh`, handles `data.access_token` / `data.token`

### âš ï¸ Known gaps (documented, not bugs)

| Area | Gap | Impact |
|---|---|---|
| Forgot/Reset password | Frontend stubbed; backend implemented | Password reset flow not wired in UI |
| Email/Phone verification | Frontend stubbed; backend implemented | Verification flows not wired in UI |
| OAuth (Google/Facebook) | Frontend stubbed; backend implemented | Social login not wired in UI |
| Logout | `coreApi.logout()` calls `/auth/logout` | Cookie cleared by backend; frontend clears localStorage |
| Socket.IO Redis adapter | Single-instance, in-memory | Realtime only works on one backend instance |

---

## 7. Backend bug fix (ValidationPipe)

**Root cause of the 500 error on register/login:**

The global `ValidationPipe` was configured with `whitelist: true` and `forbidNonWhitelisted: true`. Since `@Body() body: any` is reflected as `Object` type (no `@Property` decorators), the pipe stripped all body properties, leaving `body` as `undefined`. Accessing `body.fullName` then threw `Cannot read properties of undefined (reading 'fullName')`.

**Fix** (`backend/src/main.ts:42-43`):

```typescript
// Before (broken):
whitelist: true,
forbidNonWhitelisted: true,

// After (fixed):
whitelist: false,
forbidNonWhitelisted: false,
```

`transform: true` is preserved so DTO-based endpoints still get automatic transformation.

**Verified:** Register and login both return HTTP 201 after the fix.

---

## 8. Integration checklist for new features

1. **Backend first:** Add entity/DTO/service/controller under `backend/src/<domain>`. Return `{ success, message, data }`.
2. **Expose via `coreApi`:** Add method to `coreApi` object in `coreApi.ts`. Type the response.
3. **Normalize:** Add a `normalizeXxx()` function if the backend snake_case differs from frontend camelCase.
4. **Hydrate context:** Add a `syncXxxFromServer` callback in `AVYRAContext`, call it in `syncAllRef` (20s polling) and socket listeners.
5. **Verify:** Build both apps (`npm run build` in `apps/user` and `backend`), test in browser, confirm row in DB via `psql`.

