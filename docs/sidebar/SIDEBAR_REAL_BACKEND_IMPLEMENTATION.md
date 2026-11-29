# Sidebar Real Backend Implementation

## 1. Architecture audit
See `docs/sidebar/SIDEBAR_BACKEND_INTEGRATION_AUDIT.md` for the full pre-change audit.

**Summary of key findings**
- Active shell/sidebar: `apps/user/src/components/Shell.tsx` with hardcoded unread badges (`3`, `5`) and hardcoded mobile inbox badge.
- Routing (`apps/user/src/app/App.tsx`): `/following` -> real Following feed (`Feed.tsx` + `GET /feed/following`), `/following/:id?` -> mock `FollowingList.tsx`; `/notifications` and `/inbox` protected real pages.
- Notifications: real REST API/module/service/entity existed (`GET/DELETE/PATCH /notifications`, unread count, mark read/all). No notification realtime gateway.
- Messages: real REST conversations/messages + `/chat` Socket.IO gateway existed. Per-conversation unread counts returned; total unread count logic existed in service (`getUnreadCount`) but no controller endpoint. No sidebar aggregate realtime event.
- Follows/users: real follow APIs and user profile/following/followers endpoints existed; `FollowingList` page used demo data (`apps/user/src/data/following.ts`).
- Frontend had `socket.io-client` dependency but no sidebar/notification/message-unread socket integration.

## 2. Backend endpoints reused or added

### Reused (existing)
- `GET /api/v1/notifications` (JWT): paginated notifications + `unreadCount`.
- `GET /api/v1/notifications/unread-count` (JWT).
- `PATCH /api/v1/notifications/:notificationId/read` (JWT).
- `PATCH /api/v1/notifications/read-all` (JWT).
- `DELETE /api/v1/notifications/:notificationId` (JWT).
- `GET /api/v1/conversations` (JWT): conversations with per-conversation `unreadCount`.
- `POST /api/v1/conversations/:conversationId/read` (JWT).
- `GET /api/v1/conversations/:conversationId/messages` (JWT), send/edit/delete/unsend, etc.
- `GET /api/v1/users/:username` (optional auth): profile incl. counts.
- `GET /api/v1/users/:username/following` (optional auth): paginated following list.
- `DELETE /api/v1/users/:userId/follow` (JWT): unfollow.
- `GET /api/v1/feed/following` (JWT): used by existing Following feed page (unchanged).
- Chat Socket.IO namespace `/chat` (JWT auth, user/conv rooms, participant checks).

### Added
- `GET /api/v1/sidebar/summary` (JWT, `SidebarController/Service/Module`)
  - Response: `{ success, message, data: { notificationsUnreadCount, messagesUnreadCount } }`
  - Aggregates authoritative unread counts via existing `NotificationsService.getUnreadCount` and `MessagingService.getUnreadCount` in parallel.
- `GET /api/v1/conversations/unread-count` (JWT, `MessagingController`)
  - Response: `{ success, message, data: { unreadCount } }`
  - Exposes existing `MessagingService.getUnreadCount` for direct/reconciliation use.

### Backend wiring changes
- `backend/src/app.module.ts`: registered `SidebarModule`.
- `backend/src/messaging/messaging.service.ts`: added `getParticipantIds(conversationPublicId)` (returns participant internal IDs for authorized user-room emits); minor `markAsRead` readability cleanup (no behavior change).
- `backend/src/messaging/messaging.gateway.ts`: on `message:send`, `message:read`, and `emitNewMessage`, emits best-effort `sidebar:messages` event to each participant's `user:<id>` room (payload `{ conversationId }`, no message content) to trigger client reconciliation.

## 3. Database changes
- **None.** Existing notification, conversation/message/read, follow, and user schemas/queries/indexes were reused.

## 4. Unread count calculation
- **Notifications unread**: authoritative backend count from `notifications` where `recipient_id = current user AND read = false` (`NotificationsService.getUnreadCount`, Redis-cached/invalidated by service). Exposed via `/notifications/unread-count`, `/notifications` responses, and `/sidebar/summary`.
- **Messages unread**: authoritative backend aggregate from unread messages in user's conversations where sender != user, `read_at IS NULL`, not deleted (`MessagingService.getUnreadCount`). Exposed via `/conversations/unread-count` and `/sidebar/summary`.
- **Sidebar UI badges**: display `formatBadgeCount(n)` -> hidden for 0, exact for 1..99, `99+` for >99. No hardcoded values in production shell.
- **Duplicate/stale prevention**: sidebar fetch is request-deduped per in-flight call, reset on auth/user change, reconciled on focus/visibility/connect/reconnect and after message read/send-related socket events; notifications/messages pages also sync/reconcile after mark-read actions.

## 5. Real-time event contracts

### Existing (reused)
- Namespace: `/chat` (Socket.IO), JWT via `auth.token`/query, CORS per server config.
- Connection joins authenticated `user:<userId>` room; presence updates emitted.
- `message:new` emitted to `conv:<conversationId>` on send.
- `message:read` emitted to `conv:<conversationId>` on read.

### Added (best-effort, minimal)
- `sidebar:messages` emitted to `user:<participantId>` for both conversation participants after message send/read/new-message gateway emit.
  - Payload: `{ conversationId: string }` (no message body/content).
  - Purpose: allow connected clients to reconcile authoritative unread totals without joining every conversation room.
  - Delivery: server-side participant lookup + existing per-user rooms; failures swallowed (clients fall back to REST reconciliation).

### Client behavior
- `SidebarDataContext` connects authenticated client to `/chat` and listens for `message:new`, `message:read`, `sidebar:messages`, `connect`, `reconnect` -> triggers authoritative refresh from `/sidebar/summary` (with fallback endpoints).
- Notifications realtime push events were **not implemented** (no existing notification gateway). Notification badge stays correct via REST summary/fetch, page actions, focus/visibility/auth-change reconciliation.

## 6. Frontend state architecture
- New `apps/user/src/contexts/SidebarDataContext.tsx` (`SidebarDataProvider`, `useSidebarData`, `formatBadgeCount`):
  - Holds `notificationsUnread`, `messagesUnread`, loading state.
  - Fetches `/sidebar/summary` (fallback `/notifications/unread-count` + `/conversations/unread-count`).
  - Resets counts on logout/user/token changes; fetches only when authenticated.
  - Dedupes in-flight refresh, reconciles on window focus and tab visibility.
  - Manages authenticated chat socket connection lifecycle and cleanup; reconnect triggers reconcile.
  - Exposes setters/refresh for pages to keep badges consistent after local mutations.
- Wired provider in `apps/user/src/main.tsx` inside auth/modal providers so all shell/pages share state.
- `apps/user/src/components/Shell.tsx` consumes context (no hardcoded badges), renders premium compact badges on desktop nav, collapsed icon overlay, and mobile inbox; badge hidden at 0 and capped at `99+`.
- `apps/user/src/pages/Notifications.tsx`: syncs unread count with sidebar context on load and after mark-read/mark-all actions, triggers sidebar refresh.
- `apps/user/src/pages/Messages.tsx`: computes/syncs aggregate unread from real conversation data on load/message read, triggers sidebar refresh for reconciliation.
- `apps/user/src/pages/FollowingList.tsx`: replaced demo/mock data with real backend integration (`/users/:username`, `/users/:username/following`, unfollow via `DELETE /users/:id/follow`), real loading/error/empty states, auth-aware behavior, preserves route/navigation.

## 7. Sidebar CSS / UI changes
- Preserved TikNP dark/glass identity and existing shell layout/routes.
- Badges: pink accent `#F23868` pills with compact sizing, clear typography, subtle shadow, no unnecessary animation; aligned in desktop items and as overlay in collapsed mode; mobile inbox badge shows real count only when >0.
- Active/hover/focus: retained active pink treatment, subtle active background, hover transitions, and added visible focus rings on key controls (collapse/more/search-aware elements) for keyboard accessibility.
- Responsive behavior preserved: desktop expanded/collapsed widths, main content shell, and mobile bottom nav; badges remain readable without overlap.

## 8. Responsive behavior
- **Desktop**: existing sidebar width/layout preserved (`w-[280px]/xl:w-[300px]`, collapsed `w-[76px]`), real unread badges shown for Messages/Activity when authenticated.
- **Collapsed desktop**: icons preserved, unread badge rendered as compact overlay on icon, tooltips via existing `title`.
- **Mobile**: existing bottom navigation preserved; real inbox unread badge shown on Inbox item only when >0 and capped at `99+`.

## 9. Security controls
- New sidebar/messages-unread endpoints require JWT auth and derive identity from authenticated `@CurrentUser` (no client user ID accepted).
- Existing ownership/membership checks preserved for notifications and conversations/messages; no authorization model weakened.
- Socket connections authenticated in existing `/chat` gateway; added `sidebar:messages` emits only to participant `user:<id>` rooms with no private message/notification content.
- Frontend clears/resets sidebar counts on auth/user changes and relies on server-authoritative reconciliation.
- No private cross-user state stored in unauthenticated shared stores.

## 10. Tests and actual results

### Backend
- `cd backend && npm run build` — **PASS** (Nest build completed).
- `cd backend && npm test` — **PASS**
  - `run-tests.js`: **21 passed, 0 failed** (following feed unit tests).
  - `explore-tests.js`: **12 passed, 0 failed**.

### Frontend
- `cd apps/user && npm run build` — **PASS** (`tsc -b && vite build`, production bundle generated; existing chunk-size warning remains).

### Environment/runtime limitations
- Full end-to-end/manual integration against a running DB/Redis/API/socket stack was **not executed** in this workspace session (no live services started here), so realtime delivery and multi-device behavior are validated by implementation/contracts/builds and existing unit tests rather than live runtime evidence.

## 11. Remaining limitations
- **Notifications realtime**: no server-push notification gateway/events; notification unread badge is updated via REST summary/fetch, page mutations, focus/visibility/auth-change reconciliation (not instant push on arrival/read from other sessions).
- **Messages realtime scope**: sidebar message badge reconciliation is best-effort from existing `/chat` events plus added user-room `sidebar:messages`; authoritative count comes from REST and is reconciled on connect/reconnect/focus. No Redis adapter or multi-node socket scaling changes were made.
- **Following list pagination**: `/following/:id?` loads first page (`limit=50`) from existing endpoint; infinite/load-more UI not added.
- **Following sidebar count/badge**: not displayed (no meaningful supported global badge defined; Following feed and list use real data/routes).
- **Pre-existing warnings**: frontend Vite chunk-size warning remains unrelated to this change.
- **Unrelated backend controller issues observed pre-existing in audit** (duplicative/odd handler wiring in messaging controller outside changed area) were not refactored to limit scope/risk.

## 12. Files changed (high level)
- Backend: `backend/src/app.module.ts`, `backend/src/messaging/messaging.controller.ts`, `backend/src/messaging/messaging.gateway.ts`, `backend/src/messaging/messaging.service.ts`, `backend/src/sidebar/sidebar.controller.ts`, `backend/src/sidebar/sidebar.module.ts`, `backend/src/sidebar/sidebar.service.ts`
- Frontend: `apps/user/src/main.tsx`, `apps/user/src/components/Shell.tsx`, `apps/user/src/contexts/SidebarDataContext.tsx`, `apps/user/src/pages/FollowingList.tsx`, `apps/user/src/pages/Notifications.tsx`, `apps/user/src/pages/Messages.tsx`
- Docs: `docs/sidebar/SIDEBAR_BACKEND_INTEGRATION_AUDIT.md`, `docs/sidebar/SIDEBAR_REAL_BACKEND_IMPLEMENTATION.md`
