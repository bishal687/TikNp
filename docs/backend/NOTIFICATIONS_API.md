# Notifications API

Base path: `/api/v1/notifications`. All endpoints require authentication.

Response envelope: `{ success: boolean, message: string, data: any }`.

## Endpoints

### A. Get notifications — `GET /api/v1/notifications`

Query params:
- `limit` (1..100, default 20)
- `cursor` (base64 cursor from previous page)
- `type` (one of: follow, follow_request, follow_accepted, like, comment, comment_reply, mention)
- `unreadOnly` (boolean)

Response: `{ items[], pagination: { nextCursor, hasMore }, unreadCount }`

Each item: `{ id (public UUID), type, actor { id, username, name, avatarUrl, isVerified } | null, target_type, target_id, post_id, comment_id, follow_id, read, created_at, metadata }`.

### B. Get unread count — `GET /api/v1/notifications/unread-count`

Response: `{ unreadCount: number }`.

### C. Mark one as read — `PATCH /api/v1/notifications/:notificationId/read`

Owner only. Returns `{ success: true }`.

### D. Mark all as read — `PATCH /api/v1/notifications/read-all`

Returns `{ success: true, markedCount: number }`.

### E. Delete notification — `DELETE /api/v1/notifications/:notificationId`

Owner only. Returns `{ success: true }`.

### F. Clear notification history — `DELETE /api/v1/notifications`

Deletes all notifications for the caller. Returns `{ success: true, deletedCount: number }`.

## Pagination

Cursor-based: cursor encodes `{ c: createdAt ISO, i: id }`. Items ordered by `created_at DESC, id DESC`.

## Privacy

- Users can only access their own notifications (recipient_id filter + ownership checks on write).
- Actor/profile info is exposed only when the actor still exists (SET NULL on actor deletion).
- Related post/comment/follow references use CASCADE so deleted content removes its notifications.
- Block/moderation rules are enforced at event-generation time in the domain services (e.g., no notifications for blocked interactions are generated because the underlying action is blocked first).
- Notification IDs are UUIDs to prevent enumeration.

## Rate limiting

Notification-related operations are subject to the global auth guard; per-endpoint rate limiting is not yet wired (unresolved).
