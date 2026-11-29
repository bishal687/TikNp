# TikNP Hashtag Detail Page — API Reference

## Base URL

```
http://localhost:3001/api/v1
```

## Authentication

All endpoints except `GET /hashtags/normalize` require a valid JWT Bearer token:

```
Authorization: Bearer <access_token>
```

## Endpoints

### GET /hashtags/normalize

Validate and normalize a hashtag input. Public endpoint (no auth required).

**Query Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| input | string | Yes | Raw hashtag input (e.g., `#Nepal`) |

**Response (200):**

```json
{
  "success": true,
  "message": "Hashtag is valid",
  "data": {
    "normalized": "nepal",
    "valid": true,
    "error": null
  }
}
```

**Error Response (400):**

```json
{
  "success": false,
  "message": "Hashtag can only contain letters, numbers, and underscores",
  "data": {
    "normalized": "",
    "valid": false,
    "error": "Hashtag can only contain letters, numbers, and underscores"
  }
}
```

### GET /hashtags/:tag

Retrieve hashtag detail with recent posts, popular posts, and related hashtags.

**Authentication:** Required

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| tag | string | Hashtag name (with or without `#`, case-insensitive) |

**Response (200):**

```json
{
  "success": true,
  "message": "Hashtag detail retrieved successfully",
  "data": {
    "hashtag": {
      "id": "1",
      "name": "nepal",
      "displayName": "#nepal",
      "usageCount": 1240,
      "postCount": 1240,
      "trendingScore": 85.5,
      "isTrending": true,
      "createdAt": "2026-10-01T00:00:00Z"
    },
    "recentPosts": {
      "items": [HashtagPostDto],
      "pagination": {
        "nextCursor": "base64-encoded-cursor",
        "hasMore": true
      }
    },
    "popularPosts": {
      "items": [HashtagPostDto],
      "pagination": {
        "nextCursor": null,
        "hasMore": false
      }
    },
    "relatedHashtags": [RelatedHashtagDto]
  }
}
```

**Error Responses:**

| Code | Message | Condition |
|------|---------|-----------|
| 401 | Authentication required | Missing or invalid JWT |
| 404 | Hashtag not found | Tag does not exist |

### GET /hashtags/:tag/posts/recent

Retrieve recent posts using a hashtag, newest first.

**Authentication:** Required

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| tag | string | Hashtag name |

**Query Parameters:**

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| cursor | string | No | null | Pagination cursor |
| limit | number | No | 20 | Max items (1-50) |

**Response (200):**

```json
{
  "success": true,
  "message": "Recent posts retrieved successfully",
  "data": {
    "items": [HashtagPostDto],
    "pagination": {
      "nextCursor": "base64-encoded-cursor",
      "hasMore": true
    }
  }
}
```

### GET /hashtags/:tag/posts/popular

Retrieve popular posts using a hashtag, ranked by time-decayed engagement.

**Authentication:** Required

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| tag | string | Hashtag name |

**Query Parameters:**

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| cursor | string | No | null | Pagination cursor |
| limit | number | No | 20 | Max items (1-50) |
| period | string | No | null | Time period: `1h`, `24h`, `7d`, `30d`, `all` |

**Response (200):**

```json
{
  "success": true,
  "message": "Popular posts retrieved successfully",
  "data": {
    "items": [HashtagPostDto],
    "pagination": {
      "nextCursor": "base64-encoded-cursor",
      "hasMore": true
    }
  }
}
```

### GET /hashtags/:tag/related

Retrieve related hashtags based on co-occurrence in posts.

**Authentication:** Required

**Path Parameters:**

| Parameter | Type | Description |
|-----------|------|-------------|
| tag | string | Hashtag name |

**Query Parameters:**

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| limit | number | No | 10 | Max related hashtags |

**Response (200):**

```json
{
  "success": true,
  "message": "Related hashtags retrieved successfully",
  "data": [
    {
      "id": "2",
      "name": "kathmandu",
      "displayName": "#kathmandu",
      "usageCount": 850,
      "postCount": 850,
      "coOccurrenceCount": 120,
      "relevanceScore": 90
    }
  ]
}
```

### GET /hashtags/suggestions

Retrieve hashtag suggestions for a query prefix.

**Authentication:** Required

**Query Parameters:**

| Parameter | Type | Required | Description |
|-----------|------|----------|-------------|
| q | string | No | Search prefix |

**Response (200):**

```json
{
  "success": true,
  "message": "Hashtag suggestions retrieved successfully",
  "data": {
    "items": [
      {
        "name": "nepal",
        "displayName": "#nepal",
        "usageCount": 1240
      }
    ]
  }
}
```

## Data Transfer Objects

### HashtagDetailDto

| Field | Type | Description |
|-------|------|-------------|
| id | string | Hashtag public identifier |
| name | string | Normalized hashtag name (no `#`) |
| displayName | string | Display name with `#` prefix |
| usageCount | number | Total posts using this hashtag |
| postCount | number | Same as usageCount |
| trendingScore | number | Computed trending score |
| isTrending | boolean | Whether hashtag is trending |
| createdAt | Date \| null | Creation timestamp |

### HashtagPostDto

| Field | Type | Description |
|-------|------|-------------|
| id | string | Post public UUID |
| caption | string \| null | Post caption |
| visibility | string | Post visibility (public/followers_only/private) |
| publishedAt | Date \| null | Publication timestamp |
| likesCount | number | Like count |
| commentsCount | number | Comment count |
| viewsCount | number | View count |
| isLiked | boolean | Whether current user liked |
| isFollowing | boolean | Whether current user follows creator |
| creator | CreatorDto | Creator profile |
| media | MediaDto[] | Post media items |
| hashtags | string[] | Hashtag names |

### RelatedHashtagDto

| Field | Type | Description |
|-------|------|-------------|
| id | string | Hashtag public identifier |
| name | string | Hashtag name |
| displayName | string | Display name with `#` |
| usageCount | number | Usage count |
| postCount | number | Same as usageCount |
| coOccurrenceCount | number | Posts containing both hashtags |
| relevanceScore | number | Relevance score (0-100) |

### HashtagSuggestionDto

| Field | Type | Description |
|-------|------|-------------|
| name | string | Hashtag name |
| displayName | string | Display name with `#` |
| usageCount | number | Usage count |

## Error Format

```json
{
  "success": false,
  "message": "Error description",
  "data": null
}
```

## Privacy and Authorization Rules

- Private account posts are only visible to followers (via accepted follow relationship)
- Blocked users (in both directions) are excluded from all results
- Suspended/deleted accounts are excluded
- Only published, non-deleted posts appear
- Private visibility posts only visible to the owner
- Followers-only posts visible only to followers

## Cursor Pagination

Cursor-based pagination is used for all list endpoints. The cursor is a base64-encoded JSON object containing the sort key and item ID for stable ordering.

**Default limit:** 20 items per page  
**Maximum limit:** 50 items per page

## Hashtag Normalization Rules

1. Strip leading `#` symbols
2. Convert to lowercase
3. Allow only letters, numbers, and underscores (`[a-zA-Z0-9_]`)
4. Minimum length: 2 characters
5. Maximum length: 100 characters
6. No spaces or accented characters allowed
