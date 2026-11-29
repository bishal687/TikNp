# TikNP Follow System

## Overview

The follow system manages relationships between users on TikNP. Users can follow public accounts immediately, while private accounts require follow requests that must be approved.

## Database Schema

### follows table

| Column | Type | Description |
|--------|------|-------------|
| id | BIGINT | Primary key (identity) |
| follower_id | BIGINT | FK → users.id (the user who follows) |
| following_id | BIGINT | FK → users.id (the user being followed) |
| status | VARCHAR(30) | pending/accepted/blocked (default: accepted) |
| created_at | TIMESTAMPTZ | Creation timestamp |

**Indexes:**
- `IDX_follows_follower_following` (unique) - Prevents duplicate follow relationships
- `IDX_follows_following_id` - Query by followed user
- `IDX_follows_follower_id` - Query by following user

## API Endpoints

### POST /api/v1/users/:userId/follow

Follow a user. For public accounts, creates an accepted follow immediately. For private accounts, creates a pending follow request.

**Authentication:** Required

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| userId | string | Target user's public UUID |

**Body:**

```json
{
  "userId": "target-public-uuid"
}
```

**Response (200):**

```json
{
  "success": true,
  "message": "User followed",
  "data": {
    "status": "accepted"
  }
}
```

**Error Responses:**

| Code | Message | Condition |
|------|---------|-----------|
| 400 | Cannot follow yourself | Self-follow attempt |
| 403 | Cannot follow a blocked user | Block relationship exists |
| 404 | Target user not found | Invalid userId |

### DELETE /api/v1/users/:userId/follow

Unfollow a user.

**Authentication:** Required

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| userId | string | Target user's public UUID |

**Response (200):**

```json
{
  "success": true,
  "message": "User unfollowed",
  "data": {
    "status": "unfollowed"
  }
}
```

### GET /api/v1/users/:userId/follow-status

Check follow status between the authenticated user and a target user.

**Authentication:** Required

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| userId | string | Target user's public UUID |

**Response (200):**

```json
{
  "success": true,
  "message": "Follow status retrieved successfully",
  "data": {
    "status": "accepted",
    "is_following": true,
    "is_private": false,
    "is_blocked": false
  }
}
```

### GET /api/v1/users/me/follow-requests

Retrieve pending follow requests received by the authenticated user.

**Authentication:** Required

**Response (200):**

```json
{
  "success": true,
  "message": "Follow requests retrieved successfully",
  "data": [
    {
      "id": "1",
      "follower_id": "user-public-uuid",
      "follower_username": "requester",
      "follower_display_name": "Requester Name",
      "follower_avatar_url": "/api/v1/media/storage-key",
      "created_at": "2026-10-31T10:00:00Z"
    }
  ]
}
```

### POST /api/v1/users/me/follow-requests/:requestId/accept

Accept a follow request.

**Authentication:** Required

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| requestId | string | Requester's public UUID |

**Response (200):**

```json
{
  "success": true,
  "message": "Follow request accepted",
  "data": {
    "status": "accepted"
  }
}
```

### POST /api/v1/users/me/follow-requests/:requestId/reject

Reject a follow request.

**Authentication:** Required

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| requestId | string | Requester's public UUID |

**Response (200):**

```json
{
  "success": true,
  "message": "Follow request rejected",
  "data": {
    "status": "rejected"
  }
}
```

### DELETE /api/v1/users/:userId/follow-request

Cancel a pending follow request sent by the authenticated user.

**Authentication:** Required

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| userId | string | Target user's public UUID |

**Response (200):**

```json
{
  "success": true,
  "message": "Follow request cancelled",
  "data": {
    "status": "cancelled"
  }
}
```

## Follow States

| Status | Description |
|--------|-------------|
| pending | Follow request sent, awaiting approval (private accounts only) |
| accepted | Follow relationship is active |
| blocked | Block relationship exists |

## Business Rules

1. **Self-follow prevention:** Users cannot follow themselves (400 error)
2. **Block enforcement:** Users cannot follow or be followed by blocked users (403 error)
3. **Duplicate prevention:** Duplicate follow relationships are prevented via database unique constraint on `(follower_id, following_id)`
4. **Private accounts:** Follow requests for private accounts create pending requests that must be approved
5. **Public accounts:** Follow requests for public accounts are accepted immediately
6. **Idempotency:** Repeated follow/unfollow requests are safe and return current state
7. **Request ownership:** Only the account owner can accept/reject incoming follow requests
8. **Request cancellation:** Only the requester can cancel a pending follow request

## Frontend Integration

The React/Vite frontend connects to these endpoints via the API client (`src/services/api.ts`) with JWT authentication. The profile page implements:
- Follow/unfollow button with optimistic UI updates
- Follower/following count display
- Follow request management (accept/reject/cancel)
- Block functionality
