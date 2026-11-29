# Messages Page Design Audit (`/inbox`)

## Scope
- Audited: `apps/user/src/pages/Messages.tsx`, `apps/user/src/pages/MessageRequests.tsx`, `apps/user/src/index.css` (messages styles/tokens), `apps/user/src/styles/sidebar.css`, `apps/user/src/contexts/SidebarDataContext.tsx`, `apps/user/src/services/api.ts`, `apps/user/src/App.tsx`, `apps/user/src/app/App.tsx`, `backend/src/messaging/**`, `backend/src/search/**`, `backend/src/users/controllers/users.controller.ts`.
- Goal: redesign Messages UI to premium dark glass (pink/purple accents) while preserving real backend behavior. Messages page only.

## Existing Design System (inspected)
- Sidebar/shell tokens (`sidebar.css`): dark surfaces `#0b0c10/#14161c/#1c1f27`, pink `#f23868/#de2858/#ff6b91`, violet accent `#8b7cff`, glass borders/shadows, Inter typography scale.
- Global tokens (`index.css`): brand `--color-brand: #F23868`, dark backgrounds, reusable animations and `prefers-reduced-motion` rules.
- Home page file not present at `apps/user/src/pages/Home.tsx`; feed/landing styling aligned via shared tokens and premium dark-glass patterns.

## Current UI State (before redesign, now upgraded)
- `Messages.tsx` was monolithic (conversation list, thread, composer, dialogs, local menu state).
- Layout: split pane with mobile thread toggle, new-message dialog, delete dialog.
- Handled states: loading/error/empty, thread loading, send-in-flight, optimistic behaviors.
- Visual treatment: partial glass styling using Tailwind and legacy `.msg-*` classes in `index.css`.

## Real Frontend Integrations (preserved)
- API client (`apps/user/src/services/api.ts`): base `VITE_API_BASE_URL ?? 'http://localhost:3001/api/v1'`, bearer token `tiknp_access_token`, 15s timeout.
- Conversations: `GET /conversations?limit=50` — maps items to UI model, updates sidebar unread total.
- Thread: `GET /conversations/:id/messages?limit=50` — maps sender/content/type/delivery status/timestamps.
- Read: `PATCH /conversations/:id/read` with `{ lastMessageId }` when available — on open/load and mark-read action.
- Send: `POST /conversations/:id/messages` with `{ type: 'text', content, clientMessageId }` (UUID) — optimistic append and rollback on failure.
- Delete/archive from inbox: `DELETE /conversations/:id`.
- Sidebar/unread: `useSidebarData()` `setMessagesUnread`/`refresh`; context fetches `/sidebar/summary` and connects Socket.IO to `/chat` with JWT auth for summary updates.

## Backend Messaging Capabilities (inspected)
- Controller `backend/src/messaging/messaging.controller.ts`:
  - Conversations/messages: create/list/read/unread-count/send/edit/delete/unsend/pin/delete conversation.
  - Additional areas present: settings, block/unblock, mute/archive/restore, requests, attachments presign, reactions (some decorator/order/wiring irregularities observed in inspected slices).
- Service `backend/src/messaging/messaging.service.ts`: conversation/message mapping, send/edit/delete/unsend, unread/read handling, presence helpers (Redis), settings/block/mute/archive/restore/request helpers (partly repository/raw SQL).
- DTOs/entities: `SendMessageDto` requires `clientMessageId` (UUID) and type enum (`text|image|video|shared_post`); `GetConversationsDto` filters `inbox|pinned|archived`; entities include conversation/message/attachment/read/settings/request/reaction.
- Gateway `backend/src/messaging/messaging.gateway.ts`: namespace `/chat`, JWT on connect.

## Gaps / Constraints (not fabricated)
- **Recipient picker/search**: no dedicated `/users/search` endpoint found; `backend/src/search` provides authenticated `/search|/trending|/suggestions` (not wired as DM picker). New-message dialog still uses available demo user list and is explicitly labeled.
- **Requests**: `/inbox/requests` (`MessageRequests.tsx`) is frontend local/demo-only; backend request endpoints/helpers exist partially but not integrated in UI.
- **Advanced UI not fully wired/verified**: reactions, replies, edit/unsend UI, typing indicators, presence truth, read-receipt guarantees, attachment/media upload composer, pin/archive/mute backend parity, message pagination UI.
- **Realtime thread events**: summary socket refresh exists in context; thread uses API load + polling (8s), no new event contracts added.
- **Metadata fidelity**: some conversation fields (e.g. online/muted) may be inferred/local where backend does not provide them.

## Risks / Notes
- Monolithic page increases regression risk; redesign kept behavior-preserving and avoided extracting components in this pass.
- Legacy `.msg-*` CSS remains in global stylesheet but is no longer the primary styling path for the redesigned page.
- Controller decorator/order irregularities in backend messaging areas mean unsupported features must not be assumed integrated.
