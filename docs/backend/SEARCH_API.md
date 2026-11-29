# Search API

Base path: `/api/v1/search`. All endpoints require authentication.

## Endpoints
- `GET /api/v1/search?q=&type=&limit=` — search users, posts, hashtags. `type` optional: users|posts|hashtags.
- `GET /api/v1/search/trending?limit=` — trending hashtags by usage_count.
- `GET /api/v1/search/suggestions?q=&limit=` — username suggestions.

## Response
`{ success, message, data: { users[], hashtags[], posts[] } }`.
- users: `{ id, username, name, avatarUrl, isVerified }`
- hashtags: `{ tag, name, usageCount }`
- posts: `{ id, caption, publishedAt }`
