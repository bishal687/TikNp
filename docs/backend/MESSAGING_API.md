# Messaging API

Base paths: `/api/v1/conversations`, `/api/v1/messages`. All endpoints require authentication.

Response envelope: `{ success: boolean, message: string, data: any }`.

## Conversations

### GET /api/v1/conversations
Query: `cursor`, `limit` (1..100, default 20).
Returns `{ items: ConversationDto[], pagination: { nextCursor, hasMore } }`.

ConversationDto: `{ id (public UUID), otherParticipant { id, username, name, avatarUrl, isVerified, isOnline }, lastMessage (MessageDto|null), lastMessageAt, unreadCount, status, createdAt }`.

### POST /api/v1/conversations
Body: `{ participantId: string (public UUID of the other user) }`.
Creates or returns the existing one-to-one conversation. Prevents duplicates via unique constraint on (participant_one_id, participant_two_id) with race handling.

### GET /api/v1/conversations/:conversationId
Returns the conversation details.

### GET /api/v1/conversations/:conversationId/messages
Query: `cursor`, `limit` (1..100, default 30).
Returns `{ items: MessageDto[] (oldest-first), pagination: { nextCursor, hasMore } }`.

### POST /api/v1/conversations/:conversationId/messages
Body: `SendMessageDto`:
- `type`: TEXT | IMAGE | VIDEO | SHARED_POST | SHARED_VIDEO
- `content?` (max 5000) — required for TEXT
- `sharedPostId?` (UUID) — required for SHARED_POST/SHARED_VIDEO
- `attachments?`: `{ storageKey, mediaType (image|video), mimeType?, size?, displayOrder? }[]`

Returns the created MessageDto.

### POST /api/v1/conversations/:conversationId/read
Marks all unread messages from the other participant as read. Returns `{ success, readCount }`.

### DELETE /api/v1/conversations/:conversationId
User-specific archive (sets archived flag for the caller). Does not delete for the other participant.

## Messages

### PATCH /api/v1/messages/:messageId
Body: `{ content: string }`. Owner only, text messages only, within 15 minutes of creation.

### DELETE /api/v1/messages/:messageId
Owner only. Soft-deletes the message and removes attachment objects.

### GET /api/v1/messages/unread-count
Returns `{ unreadCount: number }`.

## Message types
TEXT, IMAGE, VIDEO, SHARED_POST, SHARED_VIDEO. Shared posts are validated for availability and visibility at send time.
