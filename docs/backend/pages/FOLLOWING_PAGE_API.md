# TikNP Following Page — API Reference

## Base URL

```
http://localhost:3001/api/v1
```

## Authentication

All endpoints require a valid JWT Bearer token:

```
Authorization: Bearer <access_token>
```

## Endpoints

### GET /feed/following

Get paginated posts from followed accounts.

**Query Parameters:**

| Name | Type | Required | Default | Description |
|------|------|----------|---------|-------------|
| cursor | string | No | null | Pagination cursor |
| limit | number | No | 20 | Max items (1-50) |
| since | string | No | null | Refresh timestamp |

**Success Response (200):**

```json
{
  "success": true,
  "message": "Following feed retrieved successfully",
  "data": {
    "posts": [...],
    "pagination": {
      "nextCursor": "...",
      "hasMore": true
    }
  }
}
```

**Error Responses:**

| Code | Message | Condition |
|------|---------|-----------|
| 401 | Authentication required | Missing or invalid JWT |
| 500 | Internal server error | Database error |

### POST /users/:userId/follow

Follow a user.

**Path Parameters:**

| Name | Type | Description |
|------|------|-------------|
| userId | string | Target user's public UUID |

**Body:**

```json
{
  "userId": "target-public-uuid"
}
```

**Success Response (200):**

```json
{
  "status": "accepted"
}
```

**Error Responses:**

| Code | Message | Condition |
|------|---------|-----------|
| 400 | Cannot follow yourself | Self-follow attempt |
| 403 | Cannot follow a blocked user | Block relationship exists |
| 404 | Target user not found | Invalid userId |

### DELETE /users/:userId/follow

Unfollow a user.

**Path Parameters:**

| Name | Type | Description |
|------|------|-------------|
| userId | string | Target user's public UUID |

**Success Response (200):**

```json
{
  "status": "unfollowed"
}
```

or

```json
{
  "status": "not_following"
}
```

### GET /users/:userId/follow-status

Check follow relationship status.

**Path Parameters:**

| Name | Type | Description |
|------|------|-------------|
| userId | string | Target user's public UUID |

**Success Response (200):**

```json
{
  "status": "accepted",
  "isFollowing": true,
  "isPrivate": false,
  "isBlocked": false
}
```

## Error Format

```json
{
  "success": false,
  "message": "Error description",
  "data": null
}
```

## Privacy Rules

| Viewer | Target Account | Post Visibility | Result |
|--------|---------------|-----------------|--------|
| Follower | Public | public | Visible |
| Follower | Private | public | Visible |
| Follower | Private | followers_only | Visible (if follow accepted) |
| Non-follower | Public | public | Not in feed (not followed) |
| Any | Blocked | any | Excluded |
| Any | Private | private | Not visible |

## Pagination

Cursor-based pagination using base64-encoded cursor containing `publishedAt` and `id` for stable ordering.

**Default limit:** 20  
**Maximum limit:** 50
