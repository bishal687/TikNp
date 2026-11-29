# TikNP Hashtag Data Model

## Overview

The hashtag data model reuses existing database tables and relationships. No new migrations are required for the Hashtag Detail Page implementation.

## Database Tables

### users

Reused table for creator information.

| Column | Type | Description |
|--------|------|-------------|
| id | BIGINT | Primary key (identity) |
| public_id | UUID | Public identifier (gen_random_uuid) |
| username | VARCHAR(30) | Unique username |
| full_name | VARCHAR(120) | Display name |
| avatar_storage_key | TEXT | Object storage key for avatar |
| is_verified | BOOLEAN | Verification status |
| account_status | VARCHAR(30) | active/inactive/suspended/deleted |
| is_private | BOOLEAN | Private account flag |
| deleted_at | TIMESTAMPTZ | Soft deletion timestamp |

### posts

Reused table for post information.

| Column | Type | Description |
|--------|------|-------------|
| id | BIGINT | Primary key (identity) |
| public_id | UUID | Public identifier |
| user_id | BIGINT | FK → users.id |
| caption | VARCHAR(4000) | Post caption |
| visibility | VARCHAR(20) | public/followers_only/private |
| status | VARCHAR(20) | draft/published/deleted |
| likes_count | BIGINT | Like count |
| comments_count | BIGINT | Comment count |
| views_count | BIGINT | View count |
| published_at | TIMESTAMPTZ | Publication timestamp |
| deleted_at | TIMESTAMPTZ | Soft deletion timestamp |

### hashtags

Reused table for hashtag information.

| Column | Type | Description |
|--------|------|-------------|
| id | BIGINT | Primary key (identity) |
| name | VARCHAR(100) | Unique hashtag name (lowercase, no #) |
| usage_count | BIGINT | Number of posts using this hashtag |
| created_at | TIMESTAMPTZ | Creation timestamp |

**Indexes:**
- `IDX_hashtags_name` (unique)

### post_hashtags

Reused junction table linking posts to hashtags.

| Column | Type | Description |
|--------|------|-------------|
| id | BIGINT | Primary key (identity) |
| post_id | BIGINT | FK → posts.id |
| hashtag_id | BIGINT | FK → hashtags.id |
| created_at | TIMESTAMPTZ | Creation timestamp |

**Indexes:**
- `IDX_post_hashtags_post_id_hashtag_id` (unique)
- `IDX_post_hashtags_hashtag_id`

### follows

Reused table for follow relationships.

| Column | Type | Description |
|--------|------|-------------|
| id | BIGINT | Primary key (identity) |
| follower_id | BIGINT | FK → users.id |
| following_id | BIGINT | FK → users.id |
| status | VARCHAR(30) | pending/accepted/blocked |
| created_at | TIMESTAMPTZ | Creation timestamp |

**Indexes:**
- `IDX_follows_follower_following` (unique)

### blocks

Reused table for block relationships.

| Column | Type | Description |
|--------|------|-------------|
| id | BIGINT | Primary key (identity) |
| blocker_id | BIGINT | FK → users.id |
| blocked_id | BIGINT | FK → users.id |
| created_at | TIMESTAMPTZ | Creation timestamp |

**Indexes:**
- `IDX_blocks_blocker_blocked` (unique)

### likes

Reused table for like relationships.

| Column | Type | Description |
|--------|------|-------------|
| id | BIGINT | Primary key (identity) |
| user_id | BIGINT | FK → users.id |
| post_id | BIGINT | FK → posts.id |
| created_at | TIMESTAMPTZ | Creation timestamp |

**Indexes:**
- `IDX_likes_user_id_post_id` (unique)
- `IDX_likes_post_id`
- `IDX_likes_user_id`

### post_media

Reused table for post media attachments.

| Column | Type | Description |
|--------|------|-------------|
| id | BIGINT | Primary key (identity) |
| public_id | UUID | Public identifier |
| post_id | BIGINT | FK → posts.id |
| media_type | VARCHAR(20) | video/image |
| storage_disk | VARCHAR(50) | Storage disk name |
| storage_key | TEXT | Object storage key |
| thumbnail_key | TEXT | Thumbnail storage key |
| mime_type | VARCHAR(120) | MIME type |
| file_size_bytes | BIGINT | File size |
| width | INTEGER | Image width |
| height | INTEGER | Image height |
| duration_seconds | NUMERIC(10,3) | Video duration |
| display_order | SMALLINT | Display order |
| processing_status | VARCHAR(20) | Processing status |
| created_at | TIMESTAMPTZ | Creation timestamp |

**Indexes:**
- `IDX_post_media_post_id`
- `IDX_post_media_post_id_display_order` (unique)

## Entity Relationships

```
hashtags 1:N post_hashtags N:1 posts
posts 1:N post_media
posts 1:N likes
posts N:1 users (creator)
users 1:N follows (as follower)
users 1:N follows (as following)
users 1:N blocks (as blocker)
users 1:N blocks (as blocked)
```

## No New Migrations

The Hashtag Detail Page implementation reuses all existing database tables. No new tables, columns, or migrations are required.

## Indexes Used

The following indexes support hashtag queries:

- `IDX_hashtags_name` — Fast hashtag lookup by name
- `IDX_post_hashtags_post_id_hashtag_id` — Fast post-to-hashtag lookup
- `IDX_post_hashtags_hashtag_id` — Fast hashtag-to-posts lookup
- `IDX_follows_follower_following` — Fast follow relationship lookup
- `IDX_blocks_blocker_blocked` — Fast block relationship lookup
- `IDX_likes_user_id_post_id` — Fast like status lookup

## Query Patterns

1. **Hashtag lookup:** `SELECT * FROM hashtags WHERE name = $1`
2. **Posts by hashtag:** Join `posts` → `post_hashtags` → `hashtags` with privacy/block filters
3. **Related hashtags:** Find posts using target hashtag, then find other hashtags in those posts
4. **Like status:** `SELECT * FROM likes WHERE user_id = $1 AND post_id = $2`
5. **Follow status:** `SELECT * FROM follows WHERE follower_id = $1 AND following_id = $2 AND status = 'accepted'`
