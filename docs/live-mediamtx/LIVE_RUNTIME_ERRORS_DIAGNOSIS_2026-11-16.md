# LIVE Runtime Errors Diagnosis (2026-11-16)

Scope: browser console/network errors reported for LIVE room/studio while backend is expected on `http://localhost:3001`.

## Reported errors
- `WebSocket connection to 'ws://localhost:3001/socket.io/?EIO=4&transport=websocket' failed: WebSocket is closed before the connection is established.` (`useLiveSocket.ts`)
- `POST /api/v1/live/sessions/:id/join 401 (Unauthorized)`
- `GET /api/v1/live/sessions/:id/chat/messages?limit=30 500 (Internal Server Error)`
- `GET /api/v1/live/sessions/:id/connection-status 401 (Unauthorized)` (studio/status polling)

## Code-checked causes

### 1) WebSocket closes before established (`/socket.io`, namespace `/live`)
**Evidence**
- `apps/user/src/features/live/hooks/useLiveSocket.ts`: connects to `${base}/live` with `auth: { token }` from `localStorage.getItem('tiknp_access_token')`; if no token it does not connect. Base URL comes from `VITE_API_URL`/`VITE_API_BASE_URL` (stripped of `/api/v1`) or falls back to `window.location.origin` / `http://localhost:3001`.
- `backend/src/live/live.gateway.ts`: on connection it requires a JWT token, verifies with `auth.jwtAccessSecret`, and **disconnects immediately** when token is missing/invalid, or when secret is missing/default (`change-in-production`). CORS origin is controlled by `CORS_ORIGINS`.

**Likely causes**
- User not authenticated in browser (no/expired `tiknp_access_token`) or token rejected by backend.
- Backend JWT access secret is unset/default (`change-in-production`) causing gateway to reject all socket auth (`live.gateway.ts`).
- Backend not running/reachable on `localhost:3001`, or Socket.IO namespace/CORS mismatch (`CORS_ORIGINS` not including frontend origin).
- Auth/session mismatch (token issued by different env/secret than backend currently using).

**What to verify**
- `localStorage.tiknp_access_token` exists and is valid for current backend.
- Backend env: valid `JWT_ACCESS_SECRET` (not `change-in-production`) and `CORS_ORIGINS` includes frontend origin (e.g. `http://localhost:5173`).
- Backend `/live` Socket.IO namespace is up and reachable.

### 2) `POST /live/sessions/:id/join` 401 and `GET /live/sessions/:id/connection-status` 401
**Evidence**
- `backend/src/live/controllers/live.controller.ts`: `POST /sessions/:id/join`, `POST /sessions/:id/heartbeat`, `POST /sessions/:id/leave`, `GET /sessions/:id/connection-status`, `POST /sessions/:id/report-connection` are protected with `@UseGuards(JwtAuthGuard)`.
- `apps/user/src/features/live/pages/LiveRoomPage.tsx`: attempts join/heartbeat only when a local token exists; handles 401 as “Sign in to join…” but request still logs 401 in network/console.
- `apps/user/src/features/live/api/liveApi.ts` and shared API client send authenticated requests using stored access token.

**Likely causes**
- Not signed in, expired access token, refresh failed/not applied, or token not accepted by backend (wrong secret/env/user).
- Studio/room polling endpoints require authenticated owner/viewer context as designed.

**What to verify**
- Re-authenticate and confirm `Authorization: Bearer <token>` is sent.
- Backend auth/JWT config matches token issuer; user/session is valid.

### 3) `GET /live/sessions/:id/chat/messages?limit=30` 500
**Evidence**
- `backend/src/live/controllers/live.controller.ts`: chat list endpoint is public and currently catches errors returning `{ success: true, data: [] }` instead of failing hard.
- `backend/src/live/services/live-sessions.service.ts`: `listChat` reads from `live_chat_messages` (`chatMessages` repository) and also catches/logs errors returning `[]`; only `NotFoundException` for missing session is rethrown.
- A syntax error in `live-sessions.service.ts` (`listChat` extra closing brace) was fixed in source during Stage 1 reconciliation on 2026-11-16; unit test now passes (`npx tsx test/unit/live-sessions-tests.ts` -> `live-sessions-tests: PASS`).

**Likely causes**
- Running backend process is stale (old dist/watch process) and not using the fixed/rebuilt code.
- Database issue at runtime: PostgreSQL unavailable, migrations not applied, or `live_chat_messages`/related LIVE tables missing/incompatible schema.
- Entity/repository/runtime exception occurring outside expected graceful path in the active deployment build.

**What to verify**
- Restart/rebuild backend so it runs current source/dist (especially after `live-sessions.service.ts` fix).
- Confirm DB is reachable and LIVE migrations applied (including `20261115014033264-live-streaming-infra.ts` which creates `live_chat_messages`).
- Check backend logs for the actual stack trace of the 500 response.

## Environment/runtime checks
- Confirm services: backend `:3001`, PostgreSQL, Redis (as configured), and frontend origin/CORS alignment.
- Confirm `.env`/runtime values: `JWT_ACCESS_SECRET`, `CORS_ORIGINS`, `DATABASE_URL`, Redis settings, `VITE_API_URL`/frontend API base.
- If using Docker/compose, ensure requests hit the intended backend instance and code/migrations are current inside that runtime.

## Fixes applied in this investigation
- **Code fix (source):** `backend/src/live/services/live-sessions.service.ts` — removed duplicate closing brace in `listChat` (parse/runtime blocker for updated code path).
- **Validation:** `cd backend; npx tsx test/unit/live-sessions-tests.ts` PASS, `npx tsx test/unit/mediamtx-tests.ts` PASS. No backend runtime restart/E2E was executed here.

## Status
- **401 join/connection-status/socket auth failures:** most consistent with auth/token/JWT-secret/CORS configuration or unauthenticated client state (code-enforced guards/gateway behavior). **Not a confirmed code defect from static inspection.**
- **500 chat messages:** could be stale running backend or DB/migration/runtime issue; controller/service are intended to degrade to empty list, but active runtime returned 500. **Needs backend log + runtime verification after restart/migration check.**
- **Overall:** diagnosis documented; runtime reproduction/fix verification **NOT EXECUTED** in this environment.
