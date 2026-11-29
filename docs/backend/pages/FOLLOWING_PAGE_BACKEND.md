# TikNP Following Page — Backend Implementation

## Overview

The Following Page backend retrieves published posts from accounts that the authenticated user follows, with cursor-based pagination, privacy enforcement, and blocking support.

## API Endpoints

### GET /api/v1/feed/following

Retrieve paginated posts from accounts followed by the authenticated user.

**Authentication:** Required (JWT Bearer token)

**Query Parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| cursor | string | null | Pagination cursor from previous response |
| limit | number | 20 | Max posts per page (max 50) |
| since | string | null | Optional refresh timestamp |

**Response:**

```json
{
  "success": true,
  "message": "Following feed retrieved successfully",
  "data": {
    "posts": [
      {
        "id": "post-public-uuid",
        "caption": "Example post caption",
        "visibility": "public",
        "publishedAt": "2026-10-31T10:00:00Z",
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
        "hashtags": [],
        "mentions": []
      }
    ],
    "pagination": {
      "nextCursor": "base64-encoded-cursor",
      "hasMore": true
    }
  }
}
```

### POST /api/v1/users/:userId/follow

Follow a user. For public accounts, creates an accepted follow immediately. For private accounts, creates a pending follow request.

**Authentication:** Required

**Body:**

```json
{
  "userId": "target-public-uuid"
}
```

### DELETE /api/v1/users/:userId/follow

Unfollow a user.

**Authentication:** Required

### GET /api/v1/users/:userId/follow-status

Check follow status between the authenticated user and a target user.

**Authentication:** Required

**Response:**

```json
{
  "status": "accepted",
  "isFollowing": true,
  "isPrivate": false,
  "isBlocked": false
}
```

## Business Rules

### Follow Operations
- Cannot follow yourself
- Cannot follow a blocked user (in either direction)
- Cannot create duplicate follow relationships
- Repeated follow/unfollow requests are handled safely (idempotent)
- Private accounts create pending follow requests instead of immediate follows
- Public accounts create accepted follows immediately

### Following Feed
- Only posts from followed users (status: accepted)
- Only published posts (status: published)
- Excludes deleted posts (deleted_at IS NULL)
- Excludes drafts
- Excludes posts from users who blocked the viewer
- Excludes posts from users whom the viewer blocked
- Public account posts visible to all followers
- Private account posts visible only with accepted follow
- Newest first (published_at DESC, id DESC for stable ordering)
- Cursor-based pagination (default 20, max 50)
- No duplicate posts

## Database Tables Used

| Table | Purpose |
|-------|---------|
| users | User accounts with public UUIDs |
| follows | Follow relationships between users |
| posts | Published and draft posts |
| post_media | Media attachments for posts |
| blocks | User blocking relationships |

## Migration

`1700000000000-initial-schema.ts` — Creates all tables with foreign keys, indexes, and the `pgcrypto` extension.

## Files Created

### Backend Source

| File | Description |
|------|-------------|
| `backend/src/main.ts` | Application entry point with CORS, validation, global prefix |
| `backend/src/app.module.ts` | Root module with TypeORM and feature module registration |
| `backend/src/config/index.ts` | Environment configuration (app, database, redis, auth, storage) |
| `backend/src/config/typeorm.config.ts` | TypeORM connection factory |
| `backend/src/auth/auth.module.ts` | Authentication module |
| `backend/src/auth/services/auth.service.ts` | Auth service (validate, tokens, password hash) |
| `backend/src/auth/strategies/jwt.strategy.ts` | JWT passport strategy |
| `backend/src/auth/guards/jwt-auth.guard.ts` | JWT authentication guard |
| `backend/src/auth/decorators/current-user.decorator.ts` | Current user decorator |
| `backend/src/users/entities/user.entity.ts` | User TypeORM entity |
| `backend/src/users/entities/block.entity.ts` | Block TypeORM entity |
| `backend/src/users/dto/user.entity.dto.ts` | User DTO (excludes sensitive fields) |
| `backend/src/follows/follows.module.ts` | Follows module |
| `backend/src/follows/entities/follow.entity.ts` | Follow TypeORM entity |
| `backend/src/follows/services/follows.service.ts` | Follow business logic |
| `backend/src/follows/controllers/follows.controller.ts` | Follow REST controller |
| `backend/src/posts/posts.module.ts` | Posts module |
| `backend/src/posts/entities/post.entity.ts` | Post TypeORM entity |
| `backend/src/posts/entities/post-media.entity.ts` | PostMedia TypeORM entity |
| `backend/src/posts/services/posts.service.ts` | Post service with following feed query |
| `backend/src/feed/feed.module.ts` | Feed module |
| `backend/src/feed/controllers/feed.controller.ts` | Following feed controller |
| `backend/src/common/dto/enums.dto.ts` | Shared enums (AccountStatus, Visibility, PostStatus, FollowStatus) |
| `backend/src/common/dto/pagination.dto.ts` | Pagination DTOs |
| `backend/src/database/migrations/1700000000000-initial-schema.ts` | Initial database migration |

### Test Files

| File | Description |
|------|-------------|
| `backend/test/unit/run-tests.js` | Unit test runner (12 tests, all passing) |
| `backend/src/follows/services/__tests__/follows.service.spec.ts` | Follows service TypeScript tests |
| `backend/src/posts/services/__tests__/posts.service.spec.ts` | Posts service TypeScript tests |
| `backend/src/auth/services/__tests__/auth.service.spec.ts` | Auth service TypeScript tests |

### Configuration

| File | Description |
|------|-------------|
| `backend/.env.example` | Environment variable template |
| `backend/.gitignore` | Git ignore rules |
| `backend/tsconfig.json` | TypeScript configuration |

## Commands

```bash
# Install dependencies
cd TikNP/backend
npm install

# Copy environment config
cp .env.example .env
# Edit .env with your database credentials

# Build
npm run build

# Run migrations
npx typeorm migration:run

# Start development server
npm run start:dev

# Run tests
npm test

# Health check
curl http://localhost:3001/api/v1/health
```

## Frontend Integration

The frontend should call:

```
GET http://localhost:3001/api/v1/feed/following
Authorization: Bearer <jwt-token>
```

CORS is enabled for `http://localhost:5173` (React/Vite dev server).

## Test Results

| Test Category | Tests | Passed | Failed |
|--------------|-------|--------|--------|
| FollowsService | 9 | 9 | 0 |
| AuthService | 3 | 3 | 0 |
| **Total** | **12** | **12** | **0** |

Test areas covered:
- Follow public/private users
- Self-follow prevention
- Non-existent user handling
- Block relationship enforcement
- Unfollow and repeated unfollow
- Follow status queries
- JWT token generation
- User validation

## Dependencies

- PostgreSQL with `pgcrypto` extension
- Node.js v22+
- Redis (optional, configured but not used for caching yet)

## Remaining Dependencies

- PostgreSQL database instance (required for production)
- Redis instance (optional, for future caching)
- S3-compatible storage (for media file serving)
- Rate limiting (future enhancement)
