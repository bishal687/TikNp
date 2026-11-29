# User Profile API

Base path: `/api/v1/users`. All endpoints require authentication.

## Endpoints
- `GET /users/:username` — profile.
- `PATCH /users/me/profile` — update profile.
- `GET /users/me/privacy`, `PATCH /users/me/privacy`.
- `GET /users/:username/posts?cursor=&limit=` (default 12, max 24).
- `GET /users/:username/followers?cursor=&limit=` (default 20).
- `GET /users/:username/following?cursor=&limit=` (default 20).

## Follow
- `POST /users/:userId/follow`, `DELETE /users/:userId/follow`, `GET /users/:userId/follow-status`.

## Privacy
Private profiles hide posts/bio/avatar for non-followers. Blocked/suspended/deleted excluded.
