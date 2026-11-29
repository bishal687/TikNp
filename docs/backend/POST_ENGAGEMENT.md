# TikNP Post Engagement

## Overview

The post engagement system handles user interactions with posts: likes, saves, shares, views, and reports. All engagement actions are atomic and idempotent.

## Likes

### Like a Post

`POST /api/v1/posts/:postId/like`

- Creates a like record if none exists for the user-post pair
- Increments `posts.likes_count`
- Returns `liked: true` and updated count

### Unlike a Post

`DELETE /api/v1/posts/:postId/like`

- Removes the like record if it exists
- Decrements `posts.likes_count`
- Returns `liked: false` and updated count

### Duplicate Protection

Repeated like/unlike requests are idempotent:
- Liking an already-liked request is a no-op (returns current state)
- Unliking a non-liked post is a no-op (returns current state)
- Database unique constraint on `(user_id, post_id)` prevents duplicate records

## Saves

### Save a Post

`POST /api/v1/posts/:postId/save`

- Creates a save record if none exists for the user-post pair
- Increments the save count
- Returns `saved: true` and updated count

### Unsave a Post

`DELETE /api/v1/posts/:postId/save`

- Removes the save record if it exists
- Decrements the save count
- Returns `saved: false` and updated count

### Duplicate Protection

Repeated save/unsave requests are idempotent:
- Saving an already-saved post is a no-op
- Unsaving a non-saved post is a no-op
- Database unique constraint on `(user_id, post_id)` prevents duplicate records

## Shares

### Share a Post

`POST /api/v1/posts/:postId/share`

- Creates a share record with optional user_id
- Increments the share count
- Returns `shared: true` and updated count

Shares are not idempotent - each share call creates a new record. This tracks the total number of times a post has been shared.

## Views

### Record a Video View

`POST /api/v1/posts/:postId/view`

**Body:**

```json
{
  "watchDurationSeconds": 15.5,
  "completionPercentage": 50.0
}
```

- Creates a view record with user_id (optional for anonymous), post_id, watch duration, and completion percentage
- Increments `posts.views_count`
- Returns `recorded: true` and updated count

### View Tracking Rules

- Views are authenticated (requires JWT)
- Only positive view counts are incremented (1 per request)
- Watch duration and completion percentage are optional metadata
- Post owner can view their own posts (counts toward view count)
- Duplicate view events from the same user are tracked separately (no deduplication at the API level)

## Reports

### Report a Post

`POST /api/v1/posts/:postId/report`

**Body:**

```json
{
  "reason": "inappropriate_content"
}
```

**Supported Reasons:**

- `inappropriate_content`
- `spam_or_misleading`
- `hate_speech_or_harassment`
- `violence_or_dangerous_content`
- `nudity_or_sexual_content`
- `copyright_infringement`
- `other`

### Duplicate Prevention

- Users can only report a post once (unique constraint on `reporter_id + post_id`)
- Subsequent report attempts return `reported: false`
- Report status starts as `pending` for moderator review

## Database Transactions

All engagement operations use database transactions to ensure atomicity:

1. **Like/Unlike:** Like record + post likes_count update
2. **Save/Unsave:** Save record + post saves_count update  
3. **View:** PostView record + post views_count increment
4. **Report:** Report record creation

If any step fails, the entire transaction is rolled back.

## Performance

- All engagement tables have appropriate indexes on `post_id` and `user_id`
- Like/save tables have composite unique indexes on `(user_id, post_id)` for fast lookups
- PostView table indexed on `post_id` for view count aggregation
- Reports table indexed on `post_id` and `status` for moderation queries

## Cache Strategy

Redis caching is configured but not yet implemented for engagement counters. When implemented:

- Like/save counts should be cached with short TTL (30-60 seconds)
- Cache keys should include post_id for isolation
- Cache invalidation should occur on like/save/view events
- Personalized data (isLiked, isSaved) should not be cached globally
