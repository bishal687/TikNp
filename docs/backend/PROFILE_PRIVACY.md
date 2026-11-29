# TikNP Profile Privacy

## Overview

The privacy system allows users to control who can interact with their account and view their content. Privacy settings are stored in the `user_privacy_settings` table and can be updated by the account owner at any time.

## Database Schema

### user_privacy_settings table

| Column | Type | Default | Description |
|--------|------|---------|-------------|
| user_id | BIGINT | PK | FK → users.id |
| is_private | BOOLEAN | false | Account privacy flag |
| who_can_message | VARCHAR(30) | 'everyone' | everyone/followers/no_one |
| who_can_comment | VARCHAR(30) | 'everyone' | everyone/followers/no_one |
| who_can_mention | VARCHAR(30) | 'everyone' | everyone/followers/no_one |
| show_activity_status | BOOLEAN | true | Show online status |
| show_following_list | BOOLEAN | true | Show following list |
| created_at | TIMESTAMPTZ | now() | Creation timestamp |
| updated_at | TIMESTAMPTZ | now() | Last update timestamp |

**Indexes:**
- `IDX_user_privacy_settings_user_id` (unique) - One privacy setting per user

### users table (privacy-relevant columns)

| Column | Type | Default | Description |
|--------|------|---------|-------------|
| is_private | BOOLEAN | false | Account privacy flag |
| is_verified | BOOLEAN | false | Verification status |
| account_status | VARCHAR(30) | 'active' | active/inactive/suspended/deleted |

## API Endpoints

### GET /api/v1/users/me/privacy

Retrieve the authenticated user's privacy settings.

**Authentication:** Required

**Response (200):**

```json
{
  "success": true,
  "message": "Privacy settings retrieved successfully",
  "data": {
    "is_private": false,
    "who_can_message": "everyone",
    "who_can_comment": "everyone",
    "who_can_mention": "everyone",
    "show_activity_status": true,
    "show_following_list": true
  }
}
```

### PATCH /api/v1/users/me/privacy

Update the authenticated user's privacy settings.

**Authentication:** Required

**Body:**

```json
{
  "is_private": true,
  "who_can_message": "followers",
  "who_can_comment": "followers",
  "who_can_mention": "everyone",
  "show_activity_status": true,
  "show_following_list": false
}
```

**Response (200):** Same as GET privacy settings response.

**Error Responses:**

| Code | Message | Condition |
|------|---------|-----------|
| 401 | Authentication required | Missing or invalid JWT |
| 404 | User not found | User account deleted |

## Privacy Rules

### Private Accounts

When an account is set to private:

1. **Post visibility:** Posts are only visible to followers with an accepted follow relationship
2. **Follow requests:** New followers must send a follow request that must be approved
3. **Profile information:** Bio, website, location, avatar, and cover are hidden from non-followers
4. **Follower/following lists:** May be restricted based on `show_following_list` setting

### Public Accounts

- All posts are visible to anyone
- Anyone can follow without approval
- All profile information is visible to anyone

### Block Relationships

Users who block each other (or are blocked by each other) cannot:
- View each other's profiles
- Follow each other
- Send follow requests to each other
- View each other's posts

## Privacy Setting Values

### who_can_message

| Value | Description |
|-------|-------------|
| everyone | Any user can message |
| followers | Only followers can message |
| no_one | No one can message |

### who_can_comment

| Value | Description |
|-------|-------------|
| everyone | Any user can comment |
| followers | Only followers can comment |
| no_one | No one can comment |

### who_can_mention

| Value | Description |
|-------|-------------|
| everyone | Any user can mention |
| followers | Only followers can mention |
| no_one | No one can mention |

## Frontend Integration

The React/Vite Profile page connects to these endpoints via the API client (`src/services/api.ts`) with JWT authentication. The profile page implements:

- Profile information display with privacy-aware field visibility
- Follow/unfollow functionality with block enforcement
- Follow request management (accept/reject/cancel)
- Privacy settings management (for own profile)
- Block account functionality

## Authorization Rules

1. **Profile viewing:** Any authenticated user can view public profiles. Private account profiles require an accepted follow relationship.
2. **Profile editing:** Only the account owner can edit their profile.
3. **Privacy settings:** Only the account owner can view and update their privacy settings.
4. **Follow/unfollow:** Any authenticated user can follow/unfollow (subject to block and privacy rules).
5. **Follow requests:** Only the account owner can accept/reject incoming requests. Only the requester can cancel a sent request.
