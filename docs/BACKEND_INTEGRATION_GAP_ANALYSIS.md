# AVYRA Backend Integration & Gap Analysis

> Comprehensive audit comparing the **User Frontend** (`/apps/user/src`), the **Vite/Express Dev Bridge** (`/apps/user/server.ts` + `/apps/user/server/modules/*`), and the **Production NestJS API** (`/backend/src/*`).

---

## 1. Runtime & Proxy Topology

The repository currently runs **two separate server implementations** that the frontend switches between depending on environment configuration:

1. **Vite + Express Dev Bridge (`/apps/user/server.ts`)**
   - Serves the SPA on port `3000` (or `PORT`) and handles `/api/*` directly via JSON-file-backed mock routes (`coreRoutes.ts`, `platformRoutes.ts`, `adminRoutes.ts`) and optional `pgStore.ts`.
   - Includes a pass-through proxy (`/api/nest/*`) and Socket.IO instance on the root `/` namespace (`events.ts`: `emitPlatform('notification' | 'dm' | 'live' | 'livechat')`).
2. **Production NestJS Monolith (`/backend/src/*`, default port `3001`)**
   - Uses PostgreSQL/Prisma, Redis/BullMQ, S3/R2 storage, and MediaMTX.
   - Exposes REST controllers under `/api/v1/*` and **namespaced WebSockets** on `/live` (`live.gateway.ts`) and `/chat` (`messaging.gateway.ts`).

### Key Frontend Services & Targets
| Frontend Client | Primary Target(s) | Notes |
| --- | --- | --- |
| `src/services/coreApi.ts` | `/api/v1/auth/*`, `/users/*`, `/posts/*`, `/comments/*`, `/feed`, `/follows/*`, `/messaging/*`, `/notifications/*`, `/wallet/*`, `/gifts/*`, `/withdrawals/*`, `/earnings/*`, `/search`, `/hashtags/*`, `/storage/media/*` | Automatically proxies via `/api/nest` or `VITE_CORE_API_BASE` when configured, otherwise falls back to Express dev mock routes. |
| `src/services/platformClient.ts` | `/api/v1/platform/config`, `/api/v1/gifts/manifest`, `/api/v1/wallet/purchase-quote`, `/api/v1/wallet/gift-tx`, `/api/v1/live/rooms`, `/api/v1/live/rooms/:id/chat`, `/api/v1/live/rooms/:id/transition`, `/api/v1/battles` | **Express-only routes** (`platformRoutes.ts`). These paths do **not** exist in NestJS! |
| `src/services/aiStudioClient.ts` | `/api/ai/*` (`analyze-video`, `design-suggestions`, `live-to-short`, `live-assistant`, `nepal-search`, `nepal-trending-topics`, `transcribe-search`) | Express routes requiring `GEMINI_API_KEY` on server; gracefully falls back to local deterministic preview data (or Web Speech API for voice) when no API key is configured. |
| `src/services/socialAuth.ts` | Google GSI & Facebook JS SDK | Requires `VITE_GOOGLE_CLIENT_ID` and `VITE_FACEBOOK_APP_ID`; safely explains unavailability in key-free preview mode. |

---

## 2. Full Endpoint Integration Matrix

### A. Auth, Sessions & Security
| Capability | Frontend (`coreApi.ts`) | Express Dev Bridge | NestJS Production (`/backend/src`) | Status / Gap |
| --- | --- | --- | --- | --- |
| Email Sign Up / Sign In | `POST /api/v1/auth/register`, `login` | `coreRoutes.ts` | `auth.controller.ts` (`/auth/*`) | **Aligned** |
| Token Refresh / Logout | `POST /api/v1/auth/refresh`, `logout` | `coreRoutes.ts` | `auth.controller.ts` | **Aligned** |
| Password Reset & Email Verify | `POST /api/v1/auth/forgot-password`, `reset-password`, `verify-email` | `coreRoutes.ts` | `auth.controller.ts` | **Aligned** |
| Social OAuth Exchange | `POST /api/v1/auth/google`, `facebook` | `coreRoutes.ts` (mocked) | `auth.controller.ts` | Requires `VITE_GOOGLE_CLIENT_ID` / `VITE_FACEBOOK_APP_ID` on web & token verification keys on backend. |
| Active Device Sessions | `GET /auth/sessions`, `DELETE /auth/sessions/:id` | `coreRoutes.ts` | `auth.controller.ts` | **Aligned** (Settings UI now isolates device sessions cleanly). |

### B. Users, Dashboard & Privacy
| Capability | Frontend (`coreApi.ts`) | Express Dev Bridge | NestJS Production | Status / Gap |
| --- | --- | --- | --- | --- |
| Current Profile & Privacy | `GET/PATCH /users/me`, `GET/PATCH /users/me/privacy` | `coreRoutes.ts` | `users.controller.ts` | **Aligned** |
| Account Deactivate / Delete | `POST /users/me/deactivate`, `reactivate`, `DELETE /users/me` | `coreRoutes.ts` | `users.controller.ts` | **Aligned** |
| Creator Dashboard & Prefs | `GET /users/me/dashboard`, `PATCH /users/me/dashboard/preferences` | `coreRoutes.ts` | `users.controller.ts` | **Aligned** (UI now falls back cleanly to local state when unauthenticated). |
| Public Profile & Creators List | `GET /users/:username`, `GET /users/creators` | `coreRoutes.ts` | `users.controller.ts` | **Aligned** |
| Block / Unblock / Mute | `POST/DELETE /users/:id/block` | `coreRoutes.ts` | `users.controller.ts` | Mute endpoints (`POST/DELETE /users/:id/mute`) exist on NestJS but are not yet exposed in UI. |
| Follow / Unfollow / Requests | `POST/DELETE /follows/:targetUserId` | `coreRoutes.ts` | `follows.controller.ts` | NestJS follow-request accept/decline (`GET /follows/requests`, `POST /follows/requests/:id/accept`) not yet wired in frontend. |

### C. Posts, Feed, Drafts, Stories & Comments
| Capability | Frontend (`coreApi.ts`) | Express Dev Bridge | NestJS Production | Status / Gap |
| --- | --- | --- | --- | --- |
| Personalized Feed | `GET /api/v1/feed` | `coreRoutes.ts` | `feed.controller.ts` | **Gap**: NestJS `POST /api/v1/feed/events` (watch-time/skip telemetry for ranking) is unused by `FeedScreen`. |
| Explore / Discovery Categories | Local filtering in `DiscoverScreen` | N/A | `explore.controller.ts` (`GET /explore`, `/explore/trending`, `/explore/category/:cat`) | **Gap**: Frontend runs discovery locally instead of calling NestJS `/explore*` endpoints. |
| Publish / Drafts / Edit / Delete | `POST/PATCH/DELETE /posts/*`, `/drafts` | `coreRoutes.ts` | `posts.controller.ts`, `drafts.controller.ts` | **Partial**: NestJS `POST /posts/:id/view`, `POST /posts/:id/report`, `POST /posts/:id/cover` exist on backend but aren't wired in `FeedScreen`. |
| Comments (List / Reply / Delete / Like) | `GET/POST /posts/:id/comments`, `POST/DELETE /comments/:id/like` | `coreRoutes.ts` | `comments.controller.ts` | **Aligned** (NestJS also supports comment reporting/pinning unused in UI). |
| Stories (Create / View / Highlight / Archive) | Stored in `FrontendGapsContext` (`localStorage`) | N/A | `stories.controller.ts` (`/stories/*`) | **Major Gap**: NestJS already implements `POST/GET/DELETE /api/v1/stories`, views & replies, yet frontend keeps stories purely local in `FrontendGapsContext`. |
| Challenges | Local fixtures | N/A | `challenges.controller.ts` (`/challenges/*`) | **Major Gap**: NestJS implements challenge CRUD & entries, unused by `TrendingAndChallengesSuite`. |

### D. Messaging & Notifications
| Capability | Frontend (`coreApi.ts`) | Express Dev Bridge | NestJS Production | Status / Gap |
| --- | --- | --- | --- | --- |
| Conversations & Message Requests | `GET/POST /messaging/conversations`, `accept`, `decline` | `coreRoutes.ts` | `messaging.controller.ts` | **Aligned** (fixed brittle `.slice(9)` ID parsing in `InboxScreens.tsx`). |
| Direct Messages (Send / Read) | `GET/POST /messaging/conversations/:id/messages`, `read` | `coreRoutes.ts` | `messaging.controller.ts` | **Gap**: NestJS supports reactions, edit, unsend, media attachments, archive, mute & chat privacy settings—currently mocked in `InboxScreens`. |
| Notifications | `GET /notifications`, `read-all`, `:id/read` | `coreRoutes.ts` | `notifications.controller.ts` | **Aligned** (NestJS `DELETE /notifications/:id` unused in UI). |

### E. Live Streaming, PK Battles, Recordings & MediaMTX
| Capability | Frontend | Express Dev Bridge | NestJS Production | Status / Gap |
| --- | --- | --- | --- | --- |
| Live Rooms & State Transitions | `platformClient.ts` (`/live/rooms*`) | `platformRoutes.ts` | `live.controller.ts` (`/live/sessions*`) | **Breaking Contract Mismatch** — `platformClient.ts` calls Express `/live/rooms*`, while NestJS expects `/live/sessions*`. |
| PK Battles | `platformClient.ts` (`/battles`) | `platformRoutes.ts` | `live.controller.ts` (`/live/battles*`) | **Contract Mismatch** — NestJS scopes battles under `/api/v1/live/battles`. |
| Live HLS Stream Playback | `LiveHlsPlayer.tsx` | `mediaMtxAdapter.ts` | `mediamtx.controller.ts` | **Aligned proxy structure**; requires MediaMTX server for real live video streams. |
| Stream Recordings | `GET/POST/DELETE /recordings/*` | `recordingsRepo.ts` | `recordings.controller.ts` | **Aligned** |

### F. Wallet, Gifts, Payments & Withdrawals
| Capability | Frontend | Express Dev Bridge | NestJS Production | Status / Gap |
| --- | --- | --- | --- | --- |
| Balance & Ledger | `GET /wallet`, `/wallet/transactions` | `coreRoutes.ts` | `wallet.controller.ts` | **Aligned** |
| Gift Catalog & Manifest | `platformClient.ts` (`/gifts/manifest`) + `seedData.ts` | `platformRoutes.ts` | `gifts.controller.ts` (`/gifts/catalog`) | **Contract Mismatch** (`/gifts/manifest` vs `/gifts/catalog`). |
| Sending Gifts (Live & Posts) | `platformClient.ts` (`/wallet/gift-tx`) | `platformRoutes.ts` | `gifts.controller.ts` (`POST /gifts/send`), `posts.controller.ts` (`POST /posts/:id/gifts`) | **Contract Mismatch** — unified `/wallet/gift-tx` does not exist on NestJS. |
| Khalti / eSewa Coin Purchase | `POST /wallet/purchases/initiate`, `verify` | `coreRoutes.ts` | `wallet.controller.ts` (`/wallet/purchases/*`) | Express uses dev-complete verification fallback; NestJS requires real Khalti/eSewa merchant secrets. |
| Creator Earnings & Withdrawals | `GET /earnings`, `GET/POST /withdrawals/*` | `coreRoutes.ts` | `earnings.controller.ts`, `withdrawals.controller.ts` | **Aligned** |

### G. Search, Music & Media Storage
| Capability | Frontend | Express Dev Bridge | NestJS Production | Status / Gap |
| --- | --- | --- | --- | --- |
| Search & Hashtags | `GET /search`, `GET /hashtags/trending` | `coreRoutes.ts` | `search.controller.ts`, `hashtags.controller.ts` | **Aligned** |
| Music Tracks Catalog | Hardcoded `MUSIC_TRACKS` in `seedData.ts` | N/A | `music.controller.ts` (`GET /music/tracks`) | **Gap**: Frontend uses static array instead of `/api/v1/music/tracks`. |
| Media Upload (Presign / Multipart) | `POST /storage/media/*` | `mediaUpload.ts` | `storage/media` controller | **Aligned** (requires S3/R2 env vars in production). |
| Sidebar Summary Counts | Derived in client context | N/A | `sidebar.controller.ts` (`GET /sidebar/summary`) | **Gap**: Unused NestJS endpoint. |

---

## 3. Critical Contract, Payload & WebSocket Mismatches

1. **WebSocket Namespace & Auth Divergence**
   - **Express Dev Bridge**: Emits `notification`, `dm`, `live`, and `livechat` events on the root `/` Socket.IO namespace without token enforcement.
   - **Production NestJS**: Enforces JWT (`purpose === 'access'`) in handshake auth across two separate namespaces:
     - `/live` (`live.gateway.ts`) — requires explicit room join events (`live:join`).
     - `/chat` (`messaging.gateway.ts`) — note namespace is `/chat` (not `/messaging`) and requires `conversation:join`.
   - **Impact**: Pointing `apps/user` directly at NestJS without updating socket connection paths and room subscriptions will silently drop real-time notifications, DM updates, and live chat/gift broadcasts.

2. **`platformClient.ts` Route Fork**
   - Calls 8 custom Express routes (`/platform/config`, `/gifts/manifest`, `/wallet/purchase-quote`, `/wallet/gift-tx`, `/live/rooms*`, `/battles`) that do **not** exist in NestJS `/backend/src`.
   - **Fix**: Introduce a route/adapter layer in `platformClient.ts` mapping `/live/rooms*` → `/live/sessions*`, `/gifts/manifest` → `/gifts/catalog`, `/wallet/gift-tx` → `/gifts/send` & `/posts/:id/gifts`, and `/battles` → `/live/battles`.

3. **Synthetic `srv_*` ID Prefixes**
   - `AVYRAContext.tsx` prefixes backend UUIDs (`srv_post_`, `srv_conv_`, `srv_msg_`, `srv_cmt_`, `srv_ntf_`, `srv_tx_`) and strips them before sending writes back. This fragile coupling should be replaced by storing canonical IDs and a separate `source: 'server' | 'local'` flag.

---

## 4. Frontend-Only / Mock / LocalStorage Inventory

These features work cleanly in the UI today (and persist in `localStorage` via `FrontendGapsContext` or `AVYRAContext`) but have **no NestJS backend persistence yet**:
- **Playlists & Reposts**: `playlists`, `repostedPostIds` (`FrontendGapsContext`)
- **Feed Personalization**: `notInterestedPostIds`, interest weights (`FrontendGapsContext`)
- **Digital Wellbeing & Creator Care**: Break reminders, screen-time limits, safety checklists (`FrontendGapsContext`)
- **Appeals, Memberships & Creator Marketplace**: Content appeals workflow, fan memberships, brand marketplace briefs (`FrontendGapsContext`)
- **Autonomous Gift Scheduler**: `/api/autonomous-gifts/*` (Express only)
- **Scheduled Live Events**: Local schedule state in `LiveDiscoveryScreen`
- **Sample Media & Curated Audio**: Replaced broken `/assets/media/demo_video.mp4` requests with atmospheric cover art (`getGenreCoverUrl`); `MUSIC_TRACKS` audio previews synthesize locally.

---

## 5. Prioritized Remediation Roadmap & Cleanup Summary

### Prioritized Backend-Frontend Integration Plan
1. **Unify `platformClient.ts` with NestJS `/api/v1/*`** — Map `/live/sessions`, `/live/battles`, `/gifts/catalog`, `/gifts/send`, and `/posts/:id/gifts` behind a clean adapter so production deployments don't depend on Express mock routes.
2. **Adopt NestJS `/live` & `/chat` Socket.IO Gateways** — Authenticate sockets with the access JWT and emit explicit `live:join` / `conversation:join` events.
3. **Connect Existing Unused NestJS Modules** — Swap `FrontendGapsContext` stories & challenges (`localStorage`), `MUSIC_TRACKS`, and `DiscoverScreen` filters over to `/api/v1/stories`, `/api/v1/challenges`, `/api/v1/music/tracks`, and `/api/v1/explore*`.
4. **Remove `srv_*` ID String Prefixing** — Store raw server UUIDs cleanly across `AVYRAContext` and screens.
5. **Provision Backend Schema for New Creator Suites** — Add Prisma models + NestJS modules if you want server persistence for Playlists, Reposts, Digital Wellbeing, Appeals, Memberships, and Marketplace.

### Frontend Cleanup & Design Upgrade Applied
- **Removed ~37 MB+ of bulky & orphaned assets/files**: deleted unused `/vibe_images/`, duplicated `/apps/user/public/public/`, stale `/apps/user/dev-dist/`, `/cookies.txt`, `/MOBILE_STATUS_SUMMARY.txt`, unused raster assets (`/apps/user/public/logo.png`, `assets/discover/`, `assets/aistudio/`, `assets/redesign/`, `assets/visuals/`, `img_wallet_orb.jpg`, `img_launcher_emblem.jpg`), and unimported components (`FestivalsCalendar.tsx`, `NepaliFestiveEventsModule.tsx`).
- **Fixed Encoding & Dead Media 404s**: Recovered double-encoded UTF-8 mojibake across 51 files + stripped 61 exposed BOMs; eliminated `/assets/media/demo_video.mp4` 404 errors in `AVYRAVideoPlayer`, `DashboardScreen`, and `captureVideoFrames`, and added image error fallbacks in `CreatorAvatar`.
- **Key-Free Preview Support**: Added deterministic local fallbacks in `aiStudioClient.ts` so AI Studio, Auto-Edit, Live Assistant, Live-to-Short, and Nepal Search operate seamlessly without requiring any Gemini or OAuth API keys.
- **Multi-Theme & UI Polish**: Overhauled `DashboardScreen` for full Light/Dark/Warm-Parchment/Nepali-Festive theme parity, balanced `WalletScreen` quick actions and headings, fixed `SettingsScreen` Active Sessions layout, differentiated `AVYRACard` elevation tiers, replaced Indian Rupee `₹` with Nepal `रु` on `Coin3DBadge`, and refined touch targets (`44px+`) and subtle motion across Auth, Feed, Discover, Inbox, and Navigation.
