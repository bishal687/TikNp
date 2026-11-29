# Sidebar Backend Integration Audit

## Scope
Audit for upgrading sidebar items: **Following**, **Notifications**, **Messages** with real backend data, unread badges, and realtime updates where supported.

## Frontend findings

### Shell / sidebar
- `apps/user/src/components/Shell.tsx` is the active app shell and primary sidebar/navigation.
  - Hardcoded counters: `const unreadMessages = 3`, `const unreadNotifications = 5`.
  - Desktop nav includes `For You(/)`, `Explore`, `Following(/following)`, `Friends(/followers)`, `Short dramas`, `Wallet`, `LIVE`, `Messages(/inbox, badge)`, `Activity(/notifications, badge)`, `Upload`, `Profile`.
  - Mobile bottom nav hardcodes inbox badge `3`.
  - No centralized sidebar data fetch/store; badges not user-specific; not reset on logout/user change except component remount behavior.
  - Auth gate opens modal for protected items when unauthenticated.
- `apps/user/src/components/TikNPFeedLayout.tsx` is a placeholder (`export default function TikNPFeedLayout(){ return <div></div>; }`), not the active layout.
- Routing (`apps/user/src/app/App.tsx`) uses `<Shell>` for main app routes:
  - `/following` -> `Feed initialFeed="following"` (real following feed UI exists in `Feed.tsx`)
  - `/following/:id?` -> `FollowingList` (currently demo-data driven)
  - `/notifications` -> protected `Notifications` page
  - `/inbox` -> protected `Messages` page

### Pages
- **Following feed**: `apps/user/src/pages/Feed.tsx` already integrates with `GET /feed/following` for authenticated users, supports pagination, optimistic like/save/follow/share via posts/follows APIs, and handles auth/empty/error states. Sidebar "Following" currently routes to `/following` feed (correct).
- **Following list page**: `apps/user/src/pages/FollowingList.tsx` uses mock/demo data from `apps/user/src/data/following.ts` (`getFollowingFor`, `getTargetUser`), fake timeout loading, demo unfollow/block/toast behavior, and counts derived from mock arrays/targets. Does **not** call backend follow APIs. Route `/following/:id?` is exposed.
- **Notifications page**: `apps/user/src/pages/Notifications.tsx` fetches `GET /notifications` (with optional `type`), uses `GET` response `data.unreadCount`, patches read/read-all, deletes notifications, and navigates by type/content/live/profile. Uses polling-free load-on-tab/auth; no realtime subscription. Some interaction states local-only (follow back button). Marks read on open click (acceptable) not on render.
- **Messages page**: `apps/user/src/pages/Messages.tsx` fetches conversations/messages via REST (`/conversations`, `/conversations/:id/messages`, send, read, delete). Polls active conversation every 5s. Derives unread badge per conversation from API; computes total locally. Uses `/conversations` create on new message with demo `users` list for picker. No Socket.IO client integration despite `socket.io-client` dependency present in `apps/user/package.json`.
- Mock/demo data sources present: `apps/user/src/data/following.ts`, `apps/user/src/data/demo.ts` (also used by Feed suggestions/sidebar suggestions), hardcoded sidebar badges in `Shell.tsx`.

### API/auth/socket conventions
- `apps/user/src/services/api.ts`: fetch wrapper with bearer token from `localStorage`, `credentials: 'include'`, JSON parsing, dispatches `tiknp:unauthorized` on 401. No request dedupe/cancellation helpers.
- `apps/user/src/contexts/AuthContext.tsx`: stores token/user in localStorage, handles unauthorized event logout/reset, exposes `login/logout/refreshSession/isAuthenticated/user`.
- No existing notification socket namespace/client; chat realtime exists only on backend gateway (`/chat` namespace, socket.io). `socket.io-client` is installed but not used in app source (search showed live/studio pages only tangential; no chat/notification client).

## Backend findings

### Notifications
- Module/controller/service/entity exist (`backend/src/notifications/*`).
- Endpoints (JWT guarded):
  - `GET /api/v1/notifications` -> paginated items + `unreadCount`
  - `GET /api/v1/notifications/unread-count` -> `{ unreadCount }`
  - `PATCH /api/v1/notifications/:notificationId/read`
  - `PATCH /api/v1/notifications/read-all`
  - `DELETE /api/v1/notifications/:notificationId`
  - `DELETE /api/v1/notifications` (clear)
- Entity supports types: `follow`, `follow_request`, `follow_accepted`, `like`, `comment`, `comment_reply`, `mention`; stores actor/recipient/target refs, read flag, metadata, timestamps, UUID public id. Redis cache for unread count with invalidation on mutations/create.
- Service has idempotent `createNotification` and `deleteNotificationByTarget` helpers; used by follows (and likely others not fully traced). Ownership checks enforced on read/delete operations.
- **No notifications WebSocket gateway/events** found. No server push for new notification or read updates.

### Messaging
- Module/controller/service/gateway/entities exist (`backend/src/messaging/*`).
- REST endpoints (JWT guarded): list/create/get conversations, list/send messages, mark conversation read, delete/archive conversation, edit/delete/unsend message, settings/block/mute/archive/restore/requests/attachments/reactions etc. (some controller wiring appears messy/duplicated in source but service methods exist).
- `GET /conversations` returns items with per-conversation `unreadCount`, last message, other participant, etc. `POST /conversations/:id/read` marks messages read and returns `{readCount}`.
- `MessagingService.getUnreadCount(userId)` exists (counts unread messages across conversations) but **no controller endpoint exposes total unread message count**.
- WebSocket gateway namespace `/chat` with JWT auth on connection, per-user room `user:<userId>`, conversation rooms `conv:<id>`, participant checks on join/send/typing/read. Emits `message:new`, `message:read`, `presence:update`, typing events. Uses Redis presence. No Redis adapter config shown in gateway; horizontal scaling not audited.
- No explicit unread-count socket event for sidebar aggregate; clients would need to compute/reconcile from conversation/message events.

### Follows / users / feed
- Follow endpoints: `POST/DELETE /users/:userId/follow`, `GET /users/:userId/follow-status`, pending requests accept/reject/cancel/list (`/users/me/follow-requests...`). Service creates notifications for follow/follow_request/follow_accepted.
- User endpoints: `GET /users/me`, `GET /users/:username`, posts/followers/following lists, privacy/profile update. Followers/following list endpoints return paginated `users` with `id(username/public id), username, display_name, avatar_url, is_verified` and `pagination { next_cursor, has_more }` (snake_case in DTO/service) - frontend integration must map carefully.
- Following feed: `GET /feed/following` (JWT) backed by `PostsService.getFollowingFeed` (not fully read but used by Feed.tsx). Feed page already real.

## Missing / gaps for sidebar integration
1. **Sidebar summary API (recommended)**: no single endpoint for authenticated sidebar counts/data (notifications unread, messages unread, optional following info). Can be added reusing existing services (`NotificationsService.getUnreadCount`, `MessagingService.getUnreadCount`) to avoid multiple sidebar requests.
2. **Messages total unread endpoint**: service method exists but controller route missing (e.g. `GET /conversations/unread-count` or similar). Needed for efficient badge fetch/reconcile.
3. **Realtime notification events**: no gateway/events to push notification created/read/unread-count updates to clients. Implementing full notification socket requires careful integration with existing Socket.IO setup; may need new namespace or reuse strategy consistent with app conventions.
4. **Realtime message unread aggregate**: `/chat` emits `message:new`/`message:read` to conversation rooms (and sender/user rooms for presence not for counts). Sidebar needs user-scoped aggregate updates; may require emitting to `user:<id>` rooms or client reconciliation on events/fetch.
5. **Frontend centralized sidebar state**: missing provider/hook to fetch counts, subscribe, dedupe, reconnect/reconcile, reset on auth change.
6. **Following list page real integration**: `/following/:id?` page is mock-only; must be connected to real follow/following APIs with correct auth/privacy/empty states and remove demo data usage in production paths.
7. **Hardcoded badges/mock UI states**: `Shell.tsx` badges and mobile inbox badge hardcoded; `FollowingList.tsx` uses demo data/timeouts and "(demo)" actions.

## Security considerations
- Derive user identity from JWT (`@CurrentUser` / guards) for all sidebar-related endpoints; never trust client-supplied user IDs for authorization.
- Notification read/delete must remain ownership-enforced (already present).
- Conversation membership enforced server-side in messaging service/gateway (already present).
- Socket auth required; emit user-specific events only to authorized user/conversation rooms.
- Avoid leaking private notification/message content in sidebar payloads/events (counts/ids/minimal metadata only).
- Frontend must clear user-specific sidebar/cache state on logout and user switch to prevent cross-account leakage.

## Planned implementation (this change set)
- **Backend**: add total unread messages endpoint in messaging controller; add sidebar summary endpoint (notifications unread + messages unread, extensible) following existing NestJS module/controller/service conventions and JWT auth.
- **Backend realtime**: emit user-scoped sidebar-relevant events from existing services/gateways where feasible without breaking architecture (best-effort, server-authoritative/reconcilable). If full parity is not possible, document limitations.
- **Frontend**: create centralized sidebar data hook/provider (fetch summary/counts, manage state, auth/reset handling, optional socket listeners with cleanup/reconnect reconciliation), integrate into `Shell.tsx` with premium badge styling and responsive behavior, remove hardcoded counts.
- **Following**: keep `/following` feed behavior (already real) and integrate `/following/:id?` list page with real backend user/following/follow/unfollow APIs; remove production demo/mock usage there.
- **Notifications/Messages pages**: align unread badge updates with centralized state/realtime where applicable, preserve existing functionality, ensure mark-read/read-all persist and counts reconcile.
- **Docs**: produce `docs/sidebar/SIDEBAR_REAL_BACKEND_IMPLEMENTATION.md` with actual implementation, contracts, changes, tests/evidence, and limitations.
