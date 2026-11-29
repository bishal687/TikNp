# Messaging Architecture

## Data model

- `conversations`: one row per participant pair. `participant_one_id`/`participant_two_id` are ordered (smaller id first) and have a unique constraint, preventing duplicate conversations even under concurrent requests (race handled by re-fetch on constraint violation).
- `messages`: belong to a conversation; soft-deleted (`deleted_at`). Track `delivery_status` (SENT/DELIVERED/READ) and `delivered_at`/`read_at`.
- `message_attachments`: one-to-many from message; reuse S3-compatible storage keys; track processing status.
- `conversation_reads`: per-user last read message pointer.

## Services

- `MessagingService` (REST) — conversation CRUD, message CRUD, read state, unread counts, presence helpers.
- `MessagingGateway` (WebSocket, namespace `/chat`) — authenticated connections, rooms per user and per conversation, new-message/read/typing events.

## Real-time

Socket.IO gateway with JWT handshake auth. Rooms: `user:{id}` and `conv:{id}`. Events: `message:new`, `message:read`, `typing:start/stop`, `presence:update`, `conversation:joined`. Persistent PostgreSQL remains the source of truth; events are best-effort and clients re-fetch on reconnect.

## Redis

Used for presence (`presence:user:{id}`, TTL 120s) and (optionally) Socket.IO adapter for multi-instance. Unread counts are computed from the DB to stay accurate; Redis is not used as a cache for unread counts in this module (correctness over latency).

## Media

Reuse `StorageService` (S3-compatible, presigned URLs). Attachments store `storage_key` only; binaries never in Postgres. Abandoned uploads cleaned via storage delete on message delete.

## Notifications integration

No new notification type was added (Notifications module supports only approved types). New-message unread counts are exposed via `/api/v1/messages/unread-count` and the conversation list. Push delivery is left as a future integration point.
