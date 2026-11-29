# WebSocket Events

Namespace: `/chat`. Transport: Socket.IO.

## Connection
- Handshake auth: `{ auth: { token: <JWT access token> } }` (or `?token=` query param).
- Server verifies JWT; on failure the socket is disconnected.
- On connect, the socket joins room `user:{userId}` and presence is set online.

## Client → Server
- `conversation:join` `{ conversationId }` — join a conversation room (after participant check by client; server trusts auth only).
- `conversation:leave` `{ conversationId }`
- `message:send` `{ conversationId, type, content?, sharedPostId?, attachments? }` — persists then broadcasts `message:new` to the room; ack `{ event: 'message:ack', data: { messageId } }`.
- `message:read` `{ conversationId }` — marks unread as read; broadcasts `message:read`.
- `typing:start` / `typing:stop` `{ conversationId }` — broadcast to others in the room.

## Server → Client
- `message:new` `MessageDto` — new message in a joined conversation.
- `message:read` `{ conversationId, readCount }`
- `typing:start` / `typing:stop` `{ userId, conversationId }`
- `presence:update` `{ userId, online }`
- `conversation:joined` `{ conversationId }`
- `message:error` `{ error }`

## Reconnection
Clients should re-fetch conversation list and the active thread on reconnect; server keeps Postgres as source of truth. Duplicate events are tolerated (clients dedup by message id).

## Limitations
Client-side Socket.IO integration is not yet wired in the React app (no socket.io-client installed); real-time delivery is server-side only and untested end-to-end.
