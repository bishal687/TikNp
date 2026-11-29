# Feed API

Base path: `/api/v1/feed`. Optional authentication.

## Endpoints
- `GET /feed/for-you?cursor=&limit=` — For You feed. Default limit 10, max 20. Returns `{ items[], nextCursor, hasMore }`.

## Item shape
`{ id, caption, createdAt, publishedAt, likesCount, commentsCount, viewsCount, sharesCount, creator { id, username, name, avatarUrl, isVerified }, isLiked, isSaved, isFollowing, media[] }`.

## Privacy
Excludes deleted/draft/unpublished posts, suspended creators, blocked users, private content without permission.
