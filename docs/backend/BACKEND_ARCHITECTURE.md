# TikNP Backend Architecture

## Overview

TikNP backend follows a modular NestJS architecture with TypeORM for PostgreSQL data access. The backend is separated from the React/Vite frontend and communicates via REST APIs.

## Architecture Diagram

```
┌─────────────┐      HTTPS/REST      ┌──────────────────┐
│  Frontend   │ ◄──────────────────► │   NestJS API     │
│  (React)    │                      │   (Port 3001)    │
└─────────────┘                      └────────┬─────────┘
                                             │
                      ┌──────────────────────┼──────────────────────┐
                      │                      │                      │
              ┌───────▼───────┐      ┌───────▼───────┐      ┌───────▼───────┐
              │   Auth        │      │   Follows     │      │   Posts/Feed  │
              │   Module      │      │   Module      │      │   Module      │
              └───────┬───────┘      └───────┬───────┘      └───────┬───────┘
                      │                      │                      │
              ┌───────▼───────┐      ┌───────▼───────┐      ┌───────▼───────┐
              │   User        │      │   Follow      │      │   Post        │
              │   Entity      │      │   Entity      │      │   Entity      │
              └───────┬───────┘      └───────┬───────┘      └───────┬───────┘
                      │                      │                      │
              ┌───────▼──────────────────────▼──────────────────────▼───────┐
              │                      PostgreSQL                            │
              │              (pgcrypto extension)                          │
              └────────────────────────────────────────────────────────────┘
```

## Technology Stack

| Component | Technology | Version | Purpose |
|-----------|-----------|---------|---------|
| Runtime | Node.js | v24 | JavaScript runtime |
| Framework | NestJS | 12.x | Backend framework |
| Language | TypeScript | 6.x | Type-safe JavaScript |
| ORM | TypeORM | 1.x | PostgreSQL data access |
| Database | PostgreSQL | 15+ | Primary data store |
| Auth | JWT + Passport | - | Authentication |
| Validation | class-validator | - | DTO validation |
| Testing | Vitest/Mocha | - | Unit tests |

## Module Structure

### Auth Module (`src/auth/`)
- JWT authentication strategy
- Password hashing (bcrypt)
- Token generation and verification
- `JwtAuthGuard` for route protection
- `CurrentUser` decorator for extracting authenticated user

### Users Module (`src/users/`)
- `User` entity with BIGINT PK, UUID public_id
- `Block` entity for user blocking
- Soft deletion support

### Follows Module (`src/follows/`)
- `Follow` entity for follow relationships
- Follow/unfollow/follow-status operations
- Private account support (pending follows)
- Block relationship enforcement

### Posts Module (`src/posts/`)
- `Post` entity with visibility, status, publication timestamp
- `PostMedia` entity for media attachments
- Following feed query with cursor pagination

### Feed Module (`src/feed/`)
- `GET /feed/following` endpoint
- Cursor-based pagination
- Privacy-aware filtering

## Database Design

### Primary Keys
- All tables use `BIGINT` identity columns as primary keys
- Public-facing identifiers use `UUID` (via `pgcrypto.gen_random_uuid()`)

### Key Tables

**users**
- `id` BIGINT PK, `public_id` UUID UK
- `username` VARCHAR(30) UK, `email` VARCHAR(255) UK (nullable)
- `phone_number` VARCHAR(20) UK (nullable)
- `is_private` BOOLEAN, `is_verified` BOOLEAN
- Soft delete with `deleted_at` TIMESTAMPTZ

**follows**
- `id` BIGINT PK
- `follower_id` BIGINT FK → users.id
- `following_id` BIGINT FK → users.id
- `status` VARCHAR(30): pending/accepted/blocked
- UK (follower_id, following_id)

**posts**
- `id` BIGINT PK, `public_id` UUID UK
- `user_id` BIGINT FK → users.id
- `caption` VARCHAR(4000)
- `visibility`: public/followers_only/private
- `status`: draft/published/deleted
- `published_at` TIMESTAMPTZ

**post_media**
- `id` BIGINT PK, `public_id` UUID UK
- `post_id` BIGINT FK → posts.id
- `storage_key`, `thumbnail_key` TEXT
- `display_order` SMALLINT

**blocks**
- `id` BIGINT PK
- `blocker_id` BIGINT FK → users.id
- `blocked_id` BIGINT FK → users.id
- UK (blocker_id, blocked_id)

## Indexes

Composite and single-column indexes on foreign keys, status, visibility, published_at, and unique constraints on (follower_id, following_id), (blocker_id, blocked_id).

## Authentication

- JWT Bearer token in `Authorization` header
- `JwtAuthGuard` protects all personalized endpoints
- Passwords hashed with bcrypt (12 rounds)
- Tokens expire after 15 minutes (configurable)

## Security

- CORS configured for frontend origin only
- No internal database IDs exposed in API responses
- Public UUIDs used for all external references
- Block relationships enforced in follow and feed queries
- Private account posts require accepted follow relationship

## API Response Format

```json
{
  "success": boolean,
  "message": string,
  "data": object | null
}
```

## Environment Configuration

Configuration is managed via `@nestjs/config` with validation. All secrets are loaded from environment variables.

## Limitations

- Redis is configured but not yet used for caching (cache invalidation strategy pending)
- No file upload/storage service implemented yet (media URLs are placeholders)
- No rate limiting implemented yet
