# Messaging and Notifications

Consolidated reference for TikNP messaging + notification feature. Combines REST/WebSocket APIs, architecture, security, media, sidebar integration, and chat audit status.

## Table of Contents

- [Current status vs planned](#current-status-vs-planned)
- [Conversations REST API](#conversations-rest-api)
- [Messages REST API](#messages-rest-api)
- [Message types](#message-types)
- [Socket.IO `/chat`](#socketio-chat)
- [Rooms & presence](#rooms--presence)
- [Conversation uniqueness + race handling](#conversation-uniqueness--race-handling)
- [clientMessageId dedup](#clientmessageid-dedup)
- [Media attachments](#media-attachments)
- [Blocks / privacy](#blocks--privacy)
- [Notifications](#notifications)
- [Realtime notifications](#realtime-notifications)
- [Sidebar summary API](#sidebar-summary-api)
- [Chat backend audit — critical security issues](#chat-backend-audit--critical-security-issues)
- [Phase 3 stub status](#phase-3-stub-status)
- [Known issues / limitations](#known-issues--limitations)
- [Cross-links](#cross-links)

## Current status vs planned

Implemented (backend): conversations/messages REST, `/chat` Socket.IO gateway, presence (Redis TTL 120s), blocks check at create/send, media attachments (presigned S3), notifications REST (7 event types, idempotency, Redis unread TTL 60s), sidebar summary endpoints. Not implemented: realtime notification push, Phase 3 privacy/block/mute/archive persistence, many advanced chat features (requests, unsend, reactions, moderation). Sandbox/live E2E not executed.

## Conversations REST API

Base `/api/v1/conversations`, auth required. Envelope `{ success, message, data }`.

| Method | Path | Notes |
|---|---|---|
| GET | `/conversations` | `cursor`, `limit` 1..100 (default 20); returns items + pagination |
| POST | `/conversations` | `{ participantId }` (public UUID); creates or returns existing |
| GET | `/conversations/:conversationId` | details |
| GET | `/conversations/:conversationId/messages` | `cursor`, `limit` 1..100 (default 30); oldest-first |
| POST | `/conversations/:conversationId/messages` | `SendMessageDto` |
| POST | `/conversations/:conversationId/read` | marks unread from other participant; `{ success, readCount }` |
| DELETE | `/conversations/:conversationId` | user-specific archive (caller only) |

ConversationDto: `{ id (public UUID), otherParticipant { id, username, name, avatarUrl, isVerified, isOnline }, lastMessage, lastMessageAt, unreadCount, status, createdAt }`.

## Messages REST API

Base `/api/v1/messages`.

| Method | Path | Notes |
|---|---|---|
| PATCH | `/messages/:messageId` | `{ content }`; owner only, text only, within 15 min |
| DELETE | `/messages/:messageId` | owner only; soft-delete + remove attachments |
| GET | `/messages/unread-count` | `{ unreadCount }` |
| GET | `/conversations/unread-count` | added by sidebar integration; `{ unreadCount }` |

## Message types

`TEXT | IMAGE | VIDEO | SHARED_POST | SHARED_VIDEO`. Shared posts validated for availability + visibility at send time.

## Socket.IO `/chat`

Namespace `/chat`, JWT handshake auth (`auth.token` or `?token=`). Client→server: `conversation:join { conversationId }`, `conversation:leave`, `message:send { conversationId, type, content?, sharedPostId?, attachments? }` (ack `message:ack { messageId }`), `message:read { conversationId }`, `typing:start/stop { conversationId }`. Server→client: `message:new MessageDto`, `message:read { conversationId, readCount }`, `typing:start/stop { userId, conversationId }`, `presence:update { userId, online }`, `conversation:joined { conversationId }`, `message:error { error }`. Limitations: client-side socket.io-client not wired in React app; real-time delivery server-side only, untested end-to-end. No membership verification on `conversation:join` (IDOR risk per audit).

## Rooms & presence

Rooms: `user:{id}`, `conv:{id}`. Presence in Redis `presence:user:{id}` TTL 120s. Sidebar integration adds best-effort `sidebar:messages { conversationId }` emitted to `user:<participantId>` rooms on send/read/new-message. Postgres is source of truth; events best-effort; clients re-fetch on reconnect. Multi-instance requires Redis adapter (not configured).

## Conversation uniqueness & race handling

`conversations` one row per participant pair; `participant_one_id`/`participant_two_id` ordered (smaller id first) with unique constraint. Race handled by re-fetch on constraint violation.

## clientMessageId dedup

Frontend sends `clientMessageId` (UUID) in `SendMessageDto`. Backend dedup status depends on Phase 3; audit notes client_message_id missing in original schema. Treat as partially implemented — verify against actual DB migration before relying.

## Media attachments

Reuse S3-compatible `StorageService` (presigned PUT). Client uploads directly; backend never proxies binaries. Attachment fields: `storageKey` (required), `mediaType` (image|video), `mimeType`, `size`, `displayOrder`. Limits enforced at upload-init (100 MB default). Cleanup on message delete; abandoned uploads not auto-cleaned. Thumbnails not generated (no sharp/ffmpeg).

## Blocks / privacy

`MessagingService.checkBlock` blocks create/send when either user blocked the other. Conversation access restricted to participants (403 otherwise). Edit/delete sender-only. Read marking scoped to recipient. Soft-delete clears content. Shared posts validated. Public UUIDs for enumeration protection. Privacy settings (who_can_message) NOT persisted (Phase 3 stub). Rate limiting not wired.

## Notifications

7 event types: `follow`, `follow_request`, `follow_accepted`, `like`, `comment`, `comment_reply`, `mention`. Generated only after domain action succeeds; self-notifications prevented; blocked/private checks in domain services. Idempotency key `recipient_id + actor_id + type + target_type + target_id`; resurface if read. Reversed interactions remove like notification; cascade on delete.

Endpoints (`/api/v1/notifications`, auth):

| Method | Path | Notes |
|---|---|---|
| GET | `/notifications` | `limit` 1..100, `cursor`, `type`, `unreadOnly`; returns items + pagination + unreadCount |
| GET | `/notifications/unread-count` | `{ unreadCount }` |
| PATCH | `/notifications/:notificationId/read` | owner only |
| PATCH | `/notifications/read-all` | `{ success, markedCount }` |
| DELETE | `/notifications/:notificationId` | owner only |
| DELETE | `/notifications` | clear all; `{ deletedCount }` |

Redis unread cache `notif:unread:{recipientId}` TTL 60s, invalidated on mutations. Rate limiting not wired.

## Realtime notifications

**Not implemented.** No `@nestjs/websockets`/socket.io for notifications. Proposed design: gateway, JWT handshake, room `user:{id}`, emit `notification:new`/`notification:read`/`notification:deleted` on create/mark-read/delete, Redis adapter for multi-instance, push provider interface (unprovisioned). Polling on tab change is current behavior.

## Sidebar summary API

`GET /api/v1/sidebar/summary` (JWT): `{ notificationsUnreadCount, messagesUnreadCount }`, aggregates `NotificationsService.getUnreadCount` + `MessagingService.getUnreadCount` in parallel.

## Chat backend audit — critical security issues

From `docs/chat/CHAT_BACKEND_AUDIT.md` (9 issues):
1. Gateway `conversation:join` does not verify participant membership (IDOR).
2. No message request/privacy enforcement beyond blocks.
3. Edit window 15 min not policy-defined; unsend not implemented.
4. Attachment processing default pending; no server-side MIME/size validation in service (client-supplied).
5. No rate limiting / anti-spam.
6. Presence broadcast to all clients on disconnect (`server.emit`).
7. CORS origin `*` on gateway.
8. Soft-delete nulls content but attachments cascade deleted (data loss).
9. No idempotency key (client_message_id missing originally).

Additional gaps: no tests for unsend/requests/privacy/blocking preserve history/attachments validation/rate limits/WS authz/idempotency/retention. Phase 3 stubs.

## Phase 3 stub status

`PHASE_3_VERIFICATION_REPORT`: many Phase 3 service methods are stubs returning hardcoded success without DB ops; privacy settings not persisted; block checks not enforced; message requests not implemented; mute/archive not persisted. `PHASE_3_REMAINING_FIXES`: implement DB-backed privacy settings, block/unblock enforcement, request lifecycle, persist mute/archive per user, add authorization tests. `PHASE_3_FINAL_TEST_REPORT`: build passes; no Phase 3 tests executed.

## Known issues / limitations

- Archived conversations flagged but still returned; archived_by_one/two duplicates conversation_user_settings concept.
- delivery_status+read_at duplicates message_receipts.
- Per-endpoint rate limiting not wired.
- Push notifications not configured.
- Realtime notifications not implemented.
- Client socket integration not wired; E2E untested.
- Manual QA / live runtime not executed.

## Cross-links

- `WALLET_AND_PAYMENTS.md`
- `GIFTS_AND_CREATOR_EARNINGS.md`
- `../business/COIN_AND_WALLET_POLICY.md`
- `../architecture/SECURITY_ARCHITECTURE.md`
- `../quality/KNOWN_ISSUES.md`
- Sources: `docs/backend/MESSAGING_API.md`, `docs/backend/MESSAGING_ARCHITECTURE.md`, `docs/backend/MESSAGING_SECURITY.md`, `docs/backend/MESSAGE_MEDIA_UPLOAD.md`, `docs/backend/WEBSOCKET_EVENTS.md`, `docs/backend/NOTIFICATION_EVENTS.md`, `docs/backend/NOTIFICATIONS_API.md`, `docs/backend/REALTIME_NOTIFICATIONS.md`, `docs/chat/*`, `docs/sidebar/*`, `docs/messages/*`.
