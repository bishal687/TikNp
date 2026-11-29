# TikNP Explore Page — Cache Strategy

## Overview

Caching is planned for the Explore Page to improve response times and reduce database load. Personalized content requires careful cache key design to prevent data leakage between users.

## Current Status

Redis is configured in the Docker Compose stack but **not yet used** for Explore Page caching. The following strategy documents the planned implementation.

## Cache Keys

All cache keys include the viewer's user ID to prevent personalized content leakage:

```
tiknp:explore:overview:{userId}
tiknp:explore:trending:{userId}:{category}:{period}:{cursor}
tiknp:explore:creators:{userId}:{cursor}
tiknp:explore:hashtags:{userId}:{period}:{cursor}
```

## Cache TTL

| Cache Entry | TTL | Rationale |
|-------------|-----|-----------|
| Explore overview | 60 seconds | Personalized, changes frequently |
| Trending videos | 120 seconds | Trending changes moderately |
| Popular creators | 300 seconds | Creator rankings change slowly |
| Trending hashtags | 180 seconds | Hashtag trends change moderately |

## Cache Invalidation

- **New post published:** Invalidate explore overview and trending videos for affected followers
- **Post deleted/hidden:** Invalidate all explore caches that might contain the post
- **User follows/unfollows:** Invalidate explore overview and trending videos for that user
- **User blocks/unblocks:** Invalidate explore caches for both users involved
- **Like/comment added:** Invalidate trending videos and hashtags (engagement changed)

## What to Cache

### Safe to Cache
- Trending video lists (same for all users with same filters)
- Trending hashtags (same for all users with same filters)
- Popular creators (same for all users)
- Discovery categories (static data)

### Personalized (User-Specific Cache Keys)
- Explore overview (combines personalized + non-personalized content)
- IsLiked status on posts (depends on viewer)
- IsFollowing status on creators (depends on viewer)

### NOT to Cache
- Individual post content (fetch from database on demand)
- Real-time engagement counts (use database values)

## Implementation Notes

1. Use Redis `SET` with `EX` (expiration) for cache entries
2. Use Redis `DEL` or `UNLINK` for invalidation
3. Consider Redis `SCAN` for pattern-based invalidation (e.g., all keys for a user)
4. Implement cache-aside pattern: check cache first, fall back to database, populate cache on miss

## Example Implementation

```typescript
async getTrendingVideos(viewerId: number, dto: ExploreCursorDto) {
  const cacheKey = `tiknp:explore:trending:${viewerId}:${dto.category}:${dto.period}:${dto.cursor}`;
  
  // Check cache
  const cached = await this.redis.get(cacheKey);
  if (cached) {
    return JSON.parse(cached);
  }
  
  // Compute from database
  const result = await this.computeTrendingVideos(viewerId, dto);
  
  // Populate cache with TTL
  await this.redis.setex(cacheKey, 120, JSON.stringify(result));
  
  return result;
}
```
