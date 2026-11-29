# Messages Page Premium Redesign (`/inbox`)

## Objective
Upgraded `/inbox` to a premium dark-glass messaging experience aligned with TikNP tokens (pink `#F23868` / purple accents, layered glass surfaces, soft depth, refined motion) while preserving real backend functionality. Scope limited to Messages page (`/inbox`) only.

## Existing Audit (summary)
- See `docs/messages/MESSAGES_PAGE_DESIGN_AUDIT.md` for inspected files/contracts.
- `Messages.tsx` was monolithic and already wired to real conversation/message APIs but had contract gaps (`clientMessageId` missing on send) and partial/inferred UI states.
- `/inbox/requests` (`MessageRequests.tsx`) remains local/demo-only in frontend; backend request capabilities exist but are not fully integrated in UI.
- New-message recipient selection has no dedicated `/users/search` endpoint; prior flow depended on demo users.

## Final Visual Direction
- **Shell**: cinematic dark backdrop (`#07080d`) with pink/purple radial ambient glows and glass panels.
- **Conversation rail**: frosted header/search, pill filters (All/Unread) with gradient active state, premium cards with avatar rings, verified badge, preview, time, unread gradient badge, muted indicator, hover/active elevation.
- **Thread**: glass header with identity/verified state and refresh action, readable message stream with date separators, outgoing pink→purple gradient bubbles and incoming elevated glass bubbles, timestamps + delivery/read icons when available, empty thread and empty-inbox states.
- **Composer**: glass container, autosizing textarea, Enter-to-send/Shift+newline, disabled/sending states, gradient send button.
- **Motion**: subtle fade/hover transitions; reduced-motion respected via existing global `prefers-reduced-motion` rules and `motion-reduce` utility on animated message entry.

## Components / Files Updated
- `apps/user/src/pages/Messages.tsx` — redesigned and refactored in-place (layout, state handling, premium UI, preserved integrations). No new `components/messages/*` extracted in this pass to minimize behavioral risk; structure remains maintainable within page.
- `docs/messages/MESSAGES_PAGE_DESIGN_AUDIT.md` — audit and constraints.
- `docs/messages/MESSAGES_PAGE_PREMIUM_REDESIGN.md` — this document.
- No unrelated pages modified.

## Backend Integrations Preserved
- `GET /conversations?limit=50` — load conversation list, map user/last message/unread/timestamps, update sidebar unread total.
- `GET /conversations/:id/messages?limit=50` — load thread messages.
- `POST /conversations/:id/messages` — send text message with preserved working semantics; now includes required `clientMessageId` (UUID) and `type: 'text'`, optimistic append + rollback on failure.
- `PATCH /conversations/:id/read` — mark thread read on open/load and via menu action; refresh sidebar counts.
- `DELETE /conversations/:id` — remove/archive from inbox view (existing behavior).
- `SidebarDataContext` — `setMessagesUnread`, `refresh()` used for badge/summary sync (socket-driven summary refresh remains in context).
- Auth: unauthenticated users prompted via auth modal/guarded state consistent with existing app behavior.

## Behavior & UX Improvements
- Improved loading/error/empty states with premium visuals and retry.
- Conversation search/filter, unread counts, mobile list↔thread navigation with back behavior.
- Date separators in message history, message grouping-friendly rendering, delivery/read icons based on available `deliveryStatus`.
- Optimistic send with failure rollback and restored draft text; textarea autosize.
- Conversation menu actions limited to behaviors present locally/API-backed in this flow (mark read, mute toggle local UI state, remove from inbox).

## Features Not Faked / Missing Backend or Wiring
- **No fake realtime indicators**: typing, presence/online truth, read-receipt guarantees beyond available delivery fields not fabricated (online dot shown only from available conversation data).
- **No fake advanced actions**: reply, edit, react, forward, pin/archive/mute backend sync, block/report, calls, attachments/emoji/media upload not added as nonfunctional controls.
- **Requests**: `/inbox/requests` remains separate existing page (local/demo state); Messages links to it without claiming backend-integrated request management.
- **New message**: recipient picker still uses available demo user list (labeled in dialog) because no dedicated `/users/search` contract is wired for this flow; `POST /conversations` still attempted with participant identifiers.
- **Thread realtime events**: relies on existing summary/socket context and polling refresh (8s) in thread; no new socket event contracts introduced.

## Responsive
- Mobile: list-first, thread replaces list on selection with back control, touch-friendly targets, composer accessible.
- Desktop/tablet: split rail + thread panel with constrained widths and overflow handling.
- Designed for common breakpoints (320–1920); manual browser/device verification not performed in this environment.

## Verification
- `cd apps/user && npx --no-install tsc --noEmit` — **pass** (no output).
- `cd apps/user && npx --no-install vite build` — **pass** (built successfully; pre-existing chunk-size warning only).
- Backend/messaging automated tests and browser/manual UI verification — **not run** in this session (not requested/executed here).

## Remaining Issues / Follow-ups
- Integrate real user search for “New message” when backend contract is available.
- Wire backend-backed requests, pin/archive/mute, reactions, replies, edit/unsend, attachments, typing/presence/read receipts only when APIs/events are confirmed.
- Consider extracting `components/messages/*` if future feature work increases complexity.
- Consider virtualized message list/pagination UI for very large histories (pagination APIs not surfaced in UI yet).

