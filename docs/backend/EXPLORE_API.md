# TikNP Explore Page — API Reference

## Base URL

```
http://localhost:3001/api/v1
```

## Authentication

All Explore endpoints require a valid JWT Bearer token:

```
Authorization: Bearer <access_token>
```

## Endpoints

### GET /explore

Retrieve explore overview with featured content, trending videos, popular creators, trending hashtags, and discovery categories.

**Authentication:** Required

**Response (200):**

```json
{
  "success": true,
  "message": "Explore overview retrieved successfully",
  "data": {
    "featured": [TrendingVideoDto],
    "trendingVideos": [TrendingVideoDto],
    "popularCreators": [PopularCreatorDto],
    "trendingHashtags": [TrendingHashtagDto],
    "categories": [ExploreCategoryDto]
  }
}
```

### GET /explore/trending

Retrieve trending videos with cursor-based pagination.

**Authentication:** Required

**Query Parameters:**

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| cursor | string | No | null | Pagination cursor from previous response |
| limit | number | No | 20 | Max items per page (1-50) |
| category | string | No | null | Filter by category ID |
| period | string | No | null | Time period: `1h`, `24h`, `7d`, `30d`, `all` |

**Response (200):**

```json
{
  "success": true,
  "message": "Trending videos retrieved successfully",
  "data": {
    "items": [TrendingVideoDto],
    "pagination": {
      "nextCursor": "base64-encoded-cursor",
      "hasMore": true
    }
  }
}
```

### GET /explore/creators

Retrieve popular creators with cursor-based pagination.

**Authentication:** Required

**Query Parameters:**

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| cursor | string | No | null | Pagination cursor |
| limit | number | No | 20 | Max items per page (1-50) |

**Response (200):**

```json
{
  "success": true,
  "message": "Popular creators retrieved successfully",
  "data": {
    "items": [PopularCreatorDto],
    "pagination": {
      "nextCursor": "base64-encoded-cursor",
      "hasMore": true
    }
  }
}
```

### GET /explore/hashtags

Retrieve trending hashtags with cursor-based pagination.

**Authentication:** Required

**Query Parameters:**

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| cursor | string | No | null | Pagination cursor |
| limit | number | No | 20 | Max items per page (1-50) |
| period | string | No | null | Time period: `1h`, `24h`, `7d`, `30d`, `all` |

**Response (200):**

```json
{
  "success": true,
  "message": "Trending hashtags retrieved successfully",
  "data": {
    "items": [TrendingHashtagDto],
    "pagination": {
      "nextCursor": "base64-encoded-cursor",
      "hasMore": true
    }
  }
}
```

### GET /explore/categories

Retrieve available discovery categories.

**Authentication:** Required

**Response (200):**

```json
{
  "success": true,
  "message": "Categories retrieved successfully",
  "data": {
    "categories": [
      {
        "id": "music",
        "name": "Music",
        "description": "Music performances and audio content",
        "postCount": 0
      },
      {
        "id": "dance",
        "name": "Dance",
        "description": "Dance and movement videos",
        "postCount": 0
      },
      {
        "id": "comedy",
        "name": "Comedy",
        "description": "Funny and entertaining content",
        "postCount": 0
      },
      {
        "id": "food",
        "name": "Food",
        "description": "Cooking, recipes, and food exploration",
        "postCount": 0
      },
      {
        "id": "travel",
        "name": "Travel",
        "description": "Travel destinations and adventures",
        "postCount": 0
      },
      {
        "id": "tech",
        "name": "Technology",
        "description": "Tech reviews, tutorials, and innovations",
        "postCount": 0
      }
    ]
  }
}
```

## Data Transfer Objects

### TrendingVideoDto

| Field | Type | Description |
|-------|------|-------------|
| id | string | Post public UUID |
| caption | string \| null | Post caption |
| publishedAt | Date \| null | Publication timestamp |
| viewsCount | number | View count |
| likesCount | number | Like count |
| commentsCount | number | Comment count |
| trendingScore | number | Computed trending score |
| creator | CreatorDto | Creator profile |
| media | MediaDto[] | Post media items |
| hashtags | string[] | Hashtag names |

### TrendingHashtagDto

| Field | Type | Description |
|-------|------|-------------|
| id | string | Hashtag ID |
| name | string | Hashtag name |
| usageCount | number | Number of posts using this hashtag |
| trendingScore | number | Trending score |
| postCount | number | Same as usageCount |

### PopularCreatorDto

| Field | Type | Description |
|-------|------|-------------|
| id | string | User public UUID |
| username | string | Username |
| displayName | string \| null | Display name |
| avatarUrl | string \| null | Avatar media URL |
| isVerified | boolean | Verification status |
| followerCount | number | Number of followers |
| postCount | number | Number of published posts |
| trendingScore | number | Creator trending score |

### ExploreCategoryDto

| Field | Type | Description |
|-------|------|-------------|
| id | string | Category ID |
| name | string | Category name |
| description | string \| null | Category description |
| postCount | number | Number of posts in category |

## Error Responses

| Code | Message | Condition |
|------|---------|-----------|
| 401 | Authentication required | Missing or invalid JWT token |
| 500 | Internal server error | Database or processing error |

## Privacy and Authorization Rules

- Private account posts are only visible to followers (via follow relationship)
- Blocked users (in both directions) are excluded from all results
- Suspended/deleted accounts are excluded
- Only published, non-deleted posts appear in trending
- Unauthenticated users see only public posts (when auth is bypassed)

## Cursor Pagination

Cursor-based pagination is used for all list endpoints. The cursor is a base64-encoded JSON object containing the sort key and item ID for stable ordering.

**Default limit:** 20 items per page  
**Maximum limit:** 50 items per page
