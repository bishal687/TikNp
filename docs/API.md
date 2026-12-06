# API Reference

**Base URL:** `http://localhost:3001/api/v1` (NestJS backend, port 3001)

**Auth:** `Authorization: Bearer <access_token>` for authenticated endpoints.

**Response envelope:** All endpoints return `{ success: boolean, message: string, data: any }`.

**Health:** `GET /api/v1/health` → `{ success: true, message: ..., data: { status: "ok", database: "connected", redis: "connected" } }`

---

## Auth & Users

| Method | Path | Body | Description |
|---|---|---|---|
| POST | `/auth/register` | `{ fullName, username, email, phoneNumber?, password, dateOfBirth? }` | Register new account. Returns `{ user, access_token, refresh_token, expires_in, token_type }` |
| POST | `/auth/login` | `{ identifier, password }` or `{ username, password }` or `{ email, password }` | Login. Returns `{ user, access_token, refresh_token, expires_in, token_type }` |
| POST | `/auth/refresh` | `{ refreshToken? }` | Refresh access token. Also accepts refresh token from httpOnly cookie. |
| POST | `/auth/logout` | — | Clear refresh cookie, invalidate session |
| POST | `/auth/logout-all` | — | (JwtAuthGuard) Revoke all sessions |
| GET | `/auth/me` | — | (JwtAuthGuard) Current user + staff permissions |
| GET | `/auth/sessions` | — | (JwtAuthGuard) List active sessions |
| DELETE | `/auth/sessions/:sessionId` | — | (JwtAuthGuard) Revoke a session |
| POST | `/auth/forgot-password` | `{ email }` | Request password reset |
| POST | `/auth/reset-password` | `{ token, newPassword }` | Reset password with token |
| POST | `/auth/send-email-verification` | — | (JwtAuthGuard) Send verification email |
| POST | `/auth/verify-email` | `{ code }` | (JwtAuthGuard) Verify email with code |
| POST | `/auth/send-phone-otp` | `{ phoneNumber }` | Send phone OTP |
| POST | `/auth/verify-phone-otp` | `{ phoneNumber, code }` | Verify phone OTP |
| POST | `/auth/oauth/google` | `{ token }` | Google OAuth login |
| POST | `/auth/oauth/facebook` | `{ token }` | Facebook OAuth login |
| PATCH | `/users/me` | `{ displayName?, bio?, ... }` | (JwtAuthGuard) Update current user profile |
| GET | `/users/directory` | — | List all users (public fields) |
| GET | `/users/:username` | — | Get user profile by username |
| POST | `/users/:userId/follow` | — | (JwtAuthGuard) Toggle follow |
| GET | `/users/me/following` | — | (JwtAuthGuard) My following list |
| GET | `/users/me/followers` | — | (JwtAuthGuard) My followers list |
| POST | `/users/:userId/block` | — | (JwtAuthGuard) Block/unblock user |
| GET | `/users/me/drafts` | — | (JwtAuthGuard) My draft posts |
| GET | `/users/me/dashboard` | — | (JwtAuthGuard) Dashboard summary + recent posts + notifications |

---

## Posts & Feed

| Method | Path | Body | Description |
|---|---|---|---|
| GET | `/posts` | — | Public feed (query: `genre`, `q`, `limit`) |
| GET | `/feed/for-you` | — | Ranked For-You feed |
| GET | `/feed/following` | — | Posts from followed users |
| POST | `/posts` | `{ caption, hashtags, genreKey, videoUrl, coverUrl?, durationSec, visibility?, isDraft? }` | Create post or draft |
| GET | `/posts/:postId` | — | Single post (+ view count) |
| DELETE | `/posts/:postId` | — | Author/admin only |
| PATCH | `/posts/:postId` | `{ ... }` | Update post |
| POST | `/posts/:postId/like` | — | Toggle like |
| DELETE | `/posts/:postId/like` | — | Unlike |
| POST | `/posts/:postId/save` | — | Toggle save |
| DELETE | `/posts/:postId/save` | — | Unsave |
| POST | `/posts/:postId/share` | — | Increment share count |
| GET | `/posts/:postId/comments` | — | List comments |
| POST | `/posts/:postId/comments` | `{ content, parentId? }` | Add comment |
| POST | `/posts/:postId/publish` | `{ ... }` | Publish a draft post |
| DELETE | `/posts/:postId/draft` | — | Delete draft |

---

## Wallet & Gifts

| Method | Path | Body | Description |
|---|---|---|---|
| GET | `/wallet/packages` | — | List coin packages |
| GET | `/wallet/me` | — | Balance + ledger |
| GET | `/wallet/transactions` | — | Transaction history |
| POST | `/wallet/purchases` | `{ packageId, provider, idempotencyKey }` | Create purchase |
| POST | `/wallet/purchases/:id/verify` | `{ provider }` | Verify purchase (Khalti/eSewa) |
| POST | `/wallet/purchases/:id/dev-complete` | — | Dev-only: complete purchase without provider |
| POST | `/wallet/purchase-quote` | `{ packageId }` | Fee breakdown |
| POST | `/wallet/gift-tx` | `{ ... }` | Gift ledger entry (idempotent) |
| GET | `/gifts/history/:direction` | — | Gift history (`sent` or `received`) |
| GET | `/recordings` | — | Recording list (query: `creator`) |
| POST | `/recordings` | `{ ... }` | Register recording |

---

## Media

| Method | Path | Body | Description |
|---|---|---|---|
| POST | `/media/upload` | `{ filename, contentType, dataBase64 }` | Upload media to RustFS (S3). Returns `{ url, key }`. Max 120 MB base64. |

---

## LIVE

| Method | Path | Body | Description |
|---|---|---|---|
| GET | `/live/rooms` | — | Room list (query: `category`, `state`) |
| POST | `/live/rooms` | `{ ... }` | Create room → `{ room, ingestCredentials }` |
| POST | `/live/rooms/:id/transition` | `{ state }` | State change |
| POST | `/live/rooms/:id/rotate-key` | — | New stream key |
| GET | `/live/rooms/:id/chat` | — | Chat history |
| POST | `/live/rooms/:id/chat` | `{ senderName, senderUsername, text }` | Send chat message |
| GET | `/battles` | — | PK battle list + modes |
| POST | `/battles` | `{ ... }` | Create cross-room challenge |
| POST | `/battles/:id/respond` | `{ accept: boolean }` | Accept/decline battle |
| POST | `/battles/:id/score` | `{ ... }` | Gift score event (idempotent) |
| POST | `/battles/:id/complete` | — | Finish battle |
| POST | `/live/mediamtx/probe` | — | Media server health |
| POST | `/internal/mediamtx/auth` | — | MediaMTX auth hook (internal) |

**Media endpoints:** WHIP publish `…/whip?token=<streamKey>`, WHEP `…/whep`, HLS `…/index.m3u8` (proxied via backend).

---

## Platform, Search & Admin

| Method | Path | Body | Description |
|---|---|---|---|
| GET | `/platform/config` | — | Flags, media probe, gift manifest |
| GET | `/hashtags/trending` | — | Trending hashtags |
| GET | `/search` | — | Global search (query: `q`) → `{ users, posts, hashtags }` |
| GET | `/challenges` | — | List active challenges |
| POST | `/challenges/:id/join` | `{ postId? }` | Join a challenge |

**Admin endpoints** (admin token required):
| Method | Path | Description |
|---|---|---|
| GET/POST/PATCH | `/admin/*` | Flags, gifts, force-end live rooms |

---

## Socket.IO events

| Event | Payload | Client action |
|---|---|---|
| `notification` | `{ userId }` | Re-sync notifications |
| `dm` | `{ conversationId }` | Re-sync inbox |
| `live` | `{ kind: "room" \| "battle" \| "gift" }` | Re-sync rooms + battles |
| `livechat` | `{ roomId }` | Re-sync room chat |

**Connection:** Connect to same origin at `/socket.io` with `credentials: 'include'`. Events trigger re-sync; never rely on socket alone — 20s polling fallback exists.

---

## Error format

```json
{ "success": false, "message": "Human readable error", "statusCode": 400 }
```
