# Notification Events

## Event types (approved)

| Type | Trigger | Recipient | Actor |
|---|---|---|---|
| `follow` | A user follows a public account (accepted immediately) | followed user | follower |
| `follow_request` | A user requests to follow a private account | followed user | requester |
| `follow_accepted` | The followed user accepts a pending follow request | original requester | accepter |
| `like` | A user likes a post | post owner | liker |
| `comment` | A user comments on a post | post owner | commenter |
| `comment_reply` | A user replies to a comment | parent comment author | replier |
| `mention` | A user is @mentioned in a post caption or comment | mentioned user | author |

## Generation rules

- Notifications are generated only after the underlying domain action succeeds (inside/after the service method, never before).
- Self-notifications are prevented: `createNotification` returns null when `actorId === recipientId`.
- Unknown recipients/actors are skipped (no notification).
- Blocked/private-content checks happen in the domain services before notification generation.
- Mentions are parsed from caption/comment content with `/@(\w+)/g` and deduplicated via Set.

## Duplicate prevention

`createNotification` performs an idempotency lookup before insert:

```
recipient_id + actor_id + type + target_type + target_id
```

If a matching notification already exists:
- It is NOT duplicated.
- If it was read, it is resurfaced (marked unread, `created_at` refreshed) and the unread-count cache is invalidated.
- If it was unread, it is left as-is (no duplicate, no churn).

This prevents duplicate notifications on retries of the underlying action.

## Reversed interactions

- Unliking a post calls `deleteNotificationByTarget(recipient=post.user_id, actor=viewer, type=like, target=post)` so the like notification is removed when the like is reversed.
- Deleting a post/comment cascades to its notifications (FK `ON DELETE CASCADE`).

## Out of scope (not implemented)

- Notifications for unapproved event types (gifts, live, etc.) — not generated.
- Grouping/aggregation of repeated events (e.g., "X and 5 others liked your post") — documented as future work; each event creates its own notification row.
- Outbox pattern — direct DB writes are used; transactions are used where the underlying action already runs in one.

## Storage

Persisted in `notifications` table (see migration `1700000000004`). Redis caches unread counts only (`notif:unread:{recipientId}`, TTL 60s), invalidated on every create/mark-read/mark-all/delete/clear.
