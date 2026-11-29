# Real-Time Notifications

## Status

**Not implemented.** No WebSocket/Gateway library (`@nestjs/websockets`, `socket.io`) is installed in this project, and no existing real-time infrastructure was found during inspection. The notification REST API is the source of truth; the frontend polls on tab change and after mutations.

## Proposed design (pending approval)

- Add a NestJS Gateway using `@nestjs/websockets` + `socket.io` (or the existing transport if one is added later).
- Authenticate connections via the same JWT used for REST (`Authorization` header or query param on handshake).
- On connect, join a room keyed by the authenticated user's id (`user:{id}`).
- When `NotificationsService.createNotification` succeeds, emit `notification:new` to `user:{recipientId}` with the serialized `NotificationDto`.
- On mark-read / delete, emit `notification:read` / `notification:deleted` so other tabs stay in sync.

## Scaling requirements

- With multiple backend instances, use the Redis adapter for Socket.IO so rooms span instances (Redis is already configured).
- Reconnect behavior: client re-fetches the first page on reconnect to recover missed events; server keeps persistent storage as source of truth.
- Do not send events to unauthorized clients: room membership is derived from the verified JWT, never from client-supplied ids.

## Push notifications

No push provider (Web Push / FCM / APNs) is configured. A provider-independent delivery interface should be added later:

```
interface PushProvider {
  send(recipientId: number, payload: NotificationDto): Promise<void>
}
```

Implementations (Web Push with VAPID keys, FCM, APNs) should be added only when credentials are provisioned. No credentials are hardcoded; delivery failures must not affect the persisted notification.

## Unresolved decisions

- Choice of transport (Socket.IO vs native WS vs SSE).
- Whether to introduce a queue (BullMQ) for delivery retries and push fan-out.
- Rate limiting on notification endpoints and WebSocket connections.
- Whether real-time is required before the Notifications page is considered complete.
