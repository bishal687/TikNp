# TikNP Comment System

## Overview

The comment system supports threaded discussions on posts with one level of replies. Users can create, edit, delete, and view comments on posts.

## Comment Model

| Field | Type | Description |
|-------|------|-------------|
| id | BIGINT | Primary key (identity) |
| public_id | UUID | Public identifier |
| post_id | BIGINT | FK → posts.id |
| user_id | BIGINT | FK → users.id |
| parent_id | BIGINT | FK → comments.id (nullable, for replies) |
| content | VARCHAR(500) | Comment text |
| created_at | TIMESTAMPTZ | Creation timestamp |
| updated_at | TIMESTAMPTZ | Last update timestamp |
| deleted_at | TIMESTAMPTZ | Soft deletion timestamp |

## Endpoints

### GET /api/v1/posts/:postId/comments

Retrieve comments for a post with cursor pagination.

**Authentication:** Required

**Query Parameters:**

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| cursor | string | No | null | Pagination cursor |
| limit | number | No | 20 | Max items (1-50) |

**Response:**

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

### POST /api/v1/posts/:postId/comments

Create a top-level comment on a post.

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

CommentDto object (see response format above)

### POST /api/v1/posts/:postId/comments/:commentId/replies

Create a reply to a comment.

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

**Response (201):** CommentDto object

### PATCH /api/v1/posts/:postId/comments/:commentId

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

**Response (200):** CommentDto object

### DELETE /api/v1/posts/:postId/comments/:commentId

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

## Reply Rules

- **One level only:** Replies cannot have nested replies (parent_id cannot reference another reply)
- **Same post:** Replies must belong to the same post as the parent comment
- **Parent must exist:** The parent comment must exist and not be deleted
- **Replies are flat:** All replies appear at the same level under the parent comment

## Authorization

- **Create:** Any authenticated user can comment on a post they can view
- **Edit:** Only the comment owner can edit
- **Delete:** Only the comment owner can delete (soft delete)
- **View:** Any user who can view the post can view its comments

## Privacy Enforcement

- Comments on private account posts are only visible to followers
- Comments on posts from blocked users are not visible
- Comments from suspended/deleted accounts are excluded
- Deleted comments show as `isDeleted: true` with null content

## Performance

- Comments table indexed on `post_id` for fast lookup
- Comments table indexed on `parent_id` for reply retrieval
- Comments table indexed on `user_id` for user comment history
- Composite index on `(post_id, created_at)` for ordered retrieval
- Replies are loaded in a single batch query (no N+1)

## Like Support

Comment like functionality is defined in the data model but like counting for comments is not yet implemented at the API level. The `likeCount` and `isLiked` fields are reserved for future implementation.
