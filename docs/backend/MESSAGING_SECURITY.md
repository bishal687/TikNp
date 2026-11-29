# Messaging Security

## Authentication & authorization
- All REST endpoints and the WebSocket gateway require a valid JWT.
- Conversation access is restricted to the two participants; non-participants receive 403.
- Message edit/delete is restricted to the sender.
- Read marking is scoped to the recipient's conversation; a user cannot mark another user's messages as read.

## Block relationships
Creating a conversation or sending a message is blocked when either user has blocked the other (checked in `MessagingService.checkBlock`).

## Privacy
- Conversations are never exposed to non-participants.
- Deleted messages are soft-deleted (`deleted_at`) and their content cleared; history queries filter `deleted_at IS NULL`.
- Shared posts are validated for availability and visibility before sending; a user cannot share a post they cannot view.
- Profile information exposed is limited to public fields (username, name, avatar, verified status).

## Rate limiting
Per-endpoint rate limiting is not yet wired (unresolved). The global auth guard applies.

## Enumeration protection
All public identifiers are UUIDs (`public_id`), not sequential integers, for conversations and messages.

## Input validation
All DTOs use class-validator (type, content length, UUID format, array sizes). Message content max 5000 chars.

## Unresolved decisions
- Whether message deletion should be hard-delete vs soft-delete (currently soft-delete with content cleared).
- Whether archived conversations should be hidden from the default list (currently flagged but still returned).
- Whether editing window (15 minutes) and allowed edits are approved.
- Push notification delivery for new messages (no push provider configured).
