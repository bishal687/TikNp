# TikNP Post Detail Page — API Reference

## Base URL

```
http://localhost:3001/api/v1
```

## Authentication

All endpoints except `GET /posts/:postId` require a valid JWT Bearer token:

```
Authorization: Bearer <access_token>
```

## Endpoints

### GET /posts/:postId

Retrieve a single post by its public UUID with complete details.

**Authentication:** Required

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| postId | string | Post public UUID |

**Response (200):**

```json
{
  "success": true,
  "message": "Post retrieved successfully",
  "data": {
    "post": {
      "id": "post-public-uuid",
      "caption": "Post caption text",
      "visibility": "public",
      "publishedAt": "2026-10-31T10:00:00Z",
      "likesCount": 12400,
      "commentsCount": 342,
      "viewsCount": 124000,
      "isLiked": true,
      "isFollowing": true,
      "creator": {
        "id": "user-public-uuid",
        "username": "creator",
        "displayName": "Creator Name",
        "avatarUrl": null,
        "isVerified": false
      },
      "media": [
        {
          "id": "media-public-uuid",
          "type": "video",
          "url": "/api/v1/media/storage-key",
          "thumbnailUrl": "/api/v1/media/thumbnail-key",
          "width": 1080,
          "height": 1920,
          "duration": "30.000",
          "position": 0
        }
      ],
      "hashtags": ["nepal", "travel"],
      "mentions": [
        {
          "userId": "user-public-uuid",
          "username": "mentioneduser",
          "displayName": "Mentioned User"
        }
      ]
    }
  }
}
```

**Error Responses:**

| Code | Message | Condition |
|------|---------|-----------|
| 401 | Authentication required | Missing or invalid JWT |
| 404 | Post not found | Invalid postId or deleted post |
| 403 | This is a private account | Viewer doesn't follow private account |
| 403 | This post is private | Post is private and viewer is not owner |
| 403 | Content is not available | Block relationship exists |

### POST /posts/:postId/like

Like a post.

**Authentication:** Required

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| postId | string | Post public UUID |

**Response (200):**

```json
{
  "success": true,
  "message": "Post liked",
  "data": {
    "liked": true,
    "likesCount": 12401
  }
}
```

### DELETE /posts/:postId/like

Unlike a post.

**Authentication:** Required

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| postId | string | Post public UUID |

**Response (200):**

```json
{
  "success": true,
  "message": "Post unliked",
  "data": {
    "liked": false,
    "likesCount": 12400
  }
}
```

### POST /posts/:postId/save

Save a post to user's saved collection.

**Authentication:** Required

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| postId | string | Post public UUID |

**Response (200):**

```json
{
  "success": true,
  "message": "Post saved",
  "data": {
    "saved": true,
    "saveCount": 450
  }
}
```

### DELETE /posts/:postId/save

Unsave a post.

**Authentication:** Required

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| postId | string | Post public UUID |

**Response (200):**

```json
{
  "success": true,
  "message": "Post unsaved",
  "data": {
    "saved": false,
    "saveCount": 449
  }
}
```

### POST /posts/:postId/share

Share a post (track share event).

**Authentication:** Required

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| postId | string | Post public UUID |

**Response (200):**

```json
{
  "success": true,
  "message": "Post shared",
  "data": {
    "shared": true,
    "shareCount": 451
  }
}
```

### POST /posts/:postId/view

Record a video view event.

**Authentication:** Required

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| postId | string | Post public UUID |

**Body:**

```json
{
  "watchDurationSeconds": 15.5,
  "completionPercentage": 50.0
}
```

**Response (200):**

```json
{
  "success": true,
  "message": "View recorded",
  "data": {
    "recorded": true,
    "viewCount": 124001
  }
}
```

### POST /posts/:postId/report

Report a post for moderation review.

**Authentication:** Required

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| postId | string | Post public UUID |

**Body:**

```json
{
  "reason": "inappropriate_content"
}
```

**Response (200):**

```json
{
  "success": true,
  "message": "Post reported",
  "data": {
    "reported": true
  }
}
```

**Error Response (200 - already reported):**

```json
{
  "success": false,
  "message": "Already reported",
  "data": {
    "reported": false
  }
}
```

### GET /posts/:postId/comments

Retrieve comments for a post with cursor pagination (top-level comments with replies).

**Authentication:** Required

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| postId | string | Post public UUID |

**Query Parameters:**

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| cursor | string | No | null | Pagination cursor |
| limit | number | No | 20 | Max items (1-50) |

**Response (200):**

```json
{
  "items": [
    {
      "id": "comment-public-uuid",
      "content": "Great post!",
      "createdAt": "2026-10-31T10:00:00Z",
      "updatedAt": "2026-10-31T10:00:00Z",
      "isDeleted": false,
      "user": {
        "id": "user-public-uuid",
        "username": "commenter",
        "displayName": "Commenter Name",
        "avatarUrl": null,
        "isVerified": false
      },
      "replies": [
        {
          "id": "reply-public-uuid",
          "content": "Thanks!",
          "createdAt": "2026-10-31T10:05:00Z",
          "updatedAt": "2026-10-31T10:05:00Z",
          "isDeleted": false,
          "user": {
            "id": "user-public-uuid-2",
            "username": "replier",
            "displayName": "Replier Name",
            "avatarUrl": null,
            "isVerified": true
          },
          "replies": [],
          "likeCount": 2,
          "isLiked": false
        }
      ],
      "likeCount": 5,
      "isLiked": true
    }
  ],
  "pagination": {
    "nextCursor": "base64-encoded-cursor",
    "hasMore": true
  }
}
```

### POST /posts/:postId/comments

Create a new comment (top-level comment).

**Authentication:** Required

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| postId | string | Post public UUID |

**Body:**

```json
{
  "content": "Great post!"
}
```

**Response (201):**

```json
{
  "id": "comment-public-uuid",
  "content": "Great post!",
  "createdAt": "2026-10-31T10:00:00Z",
  "updatedAt": "2026-10-31T10:00:00Z",
  "isDeleted": false,
  "user": {
    "id": "user-public-uuid",
    "username": "commenter",
    "displayName": "Commenter Name",
    "avatarUrl": null,
    "isVerified": false
  },
  "replies": [],
  "likeCount": 0,
  "isLiked": false
}
```

### POST /posts/:postId/comments/:commentId/replies

Create a reply to a comment (one level only).

**Authentication:** Required

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| postId | string | Post public UUID |
| commentId | string | Parent comment public UUID |

**Body:**

```json
{
  "content": "Thanks for sharing!"
}
```

**Response (201):**

```json
{
  "id": "reply-public-uuid",
  "content": "Thanks for sharing!",
  "createdAt": "2026-10-31T10:05:00Z",
  "updatedAt": "2026-10-31T10:05:00Z",
  "isDeleted": false,
  "user": {
    "id": "user-public-uuid-2",
    "username": "replier",
    "displayName": "Replier Name",
    "avatarUrl": null,
    "isVerified": true
  },
  "replies": [],
  "likeCount": 0,
  "isLiked": false
}
```

### PATCH /posts/:postId/comments/:commentId

Edit a comment (owner only).

**Authentication:** Required

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| postId | string | Post public UUID |
| commentId | string | Comment public UUID |

**Body:**

```json
{
  "content": "Updated comment text"
}
```

**Response (200):**

```json
{
  "id": "comment-public-uuid",
  "content": "Updated comment text",
  "createdAt": "2026-10-31T10:00:00Z",
  "updatedAt": "2026-10-31T10:30:00Z",
  "isDeleted": false,
  "user": {
    "id": "user-public-uuid",
    "username": "commenter",
    "displayName": "Commenter Name",
    "avatarUrl": null,
    "isVerified": false
  },
  "replies": [],
  "likeCount": 5,
  "isLiked": true
}
```

### DELETE /posts/:postId/comments/:commentId

Delete a comment (owner only) - soft delete.

**Authentication:** Required

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| postId | string | Post public UUID |
| commentId | string | Comment public UUID |

**Response (200):**

```json
{
  "deleted": true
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

## Privacy and Authorization Rules

| Rule | Enforcement |
|------|-------------|
| Private account posts | Only visible to followers with accepted follow relationship |
| Blocked users | Excluded in both directions (viewer blocked OR blocked viewer) |
| Suspended/deleted accounts | Excluded |
| Only published posts | Drafts and deleted posts not accessible |
| Private visibility posts | Only visible to post owner |
| Comment edit/delete | Only comment owner can modify |
| Comment replies | One level only (replies to replies not allowed) |

## Cursor Pagination

Cursor-based pagination is used for comments. Default limit: 20, Maximum: 50.

## Rate Limiting

Rate limiting is applied to follow operations. Report submissions prevent duplicate active reports per user per post.
