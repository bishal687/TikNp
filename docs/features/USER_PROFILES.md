# User Profiles

Consolidated documentation for TikNP user profiles: backend profile/follow endpoints, the privacy model, the profile page redesign (layout, API integrations, optimistic follow, infinite scroll, file sizes), and the unresolved known bugs from the redesign audit.

> Ground truth: backend NestJS 12 + TypeORM + PostgreSQL + Redis + JWT. Frontend React 19 + Vite + Tailwind 4.

## Table of Contents

- [Overview](#overview)
- [Backend Endpoints](#backend-endpoints)
- [Profile Update Fields](#profile-update-fields)
- [Privacy Model](#privacy-model)
- [Profile Redesign](#profile-redesign)
- [API Integrations](#api-integrations)
- [Optimistic Follow, Infinite Scroll, File Sizes](#optimistic-follow-infinite-scroll-file-sizes)
- [Current status vs planned](#current-status-vs-planned)
- [Known issues / limitations (unresolved)](#known-issues--limitations-unresolved)
- [Related Docs](#related-docs)

## Overview

TikNP user profiles are served by a NestJS backend under base path `/api/v1/users` (all endpoints require authentication) plus follow endpoints under `/api/v1/users/:userId`. The frontend profile page lives at `/profile` and `/profile/:id` in `apps/user`. Privacy is stored in a `user_privacy_settings` table and enforced server-side.

Sources consolidated:
- `docs/backend/USER_PROFILE_API.md`
- `docs/backend/PROFILE_PRIVACY.md`
- `docs/profile/PROFILE_COMPLETE_REDESIGN_AUDIT.md` (dated 2026-11-13)
- `docs/frontend/PROFILE_PAGE_REDESIGN.md` (generated 2026-11-10)
- `docs/frontend/PROFILE_PAGE_VISUAL_UPGRADE.md` (generated 2026-11-10)

## Backend Endpoints

Base path: `/api/v1/users`. All endpoints require authentication.

| Method | Path | Purpose | Pagination / Notes |
|---|---|---|---|
| GET | `/users/:username` | Profile (optional JWT) | Wrapped `{ success, message, data }` |
| GET | `/users/me` | Current user | Wrapped |
| PATCH | `/users/me/profile` | Update profile | Wrapped; text fields only |
| GET | `/users/me/privacy` | Get privacy settings | Wrapped |
| PATCH | `/users/me/privacy` | Update privacy settings | Wrapped |
| GET | `/users/:username/posts` | User posts | `?cursor=&limit=`; default 12, max 24 |
| GET | `/users/:username/followers` | Followers | `?cursor=&limit=`; default 20 |
| GET | `/users/:username/following` | Following | `?cursor=&limit=`; default 20 |
| POST | `/users/:userId/follow` | Follow | **Raw** service result (not wrapped) |
| DELETE | `/users/:userId/follow` | Unfollow | **Raw** service result (not wrapped) |
| GET | `/users/:userId/follow-status` | Follow status | **Raw** `{ status, isFollowing, isPrivate, isBlocked }` |

Profile payload fields (per `users.service.ts`): `id` (public), `username`, `display_name`, `bio`, `avatar_url`, `cover_url`, `website`, `location`, `is_verified`, `is_private`, `account_status`, counts (`follower_count`, `following_count`, `post_count`), `created_at`. Private/non-follower/non-owner profiles return limited info (null bio/avatar/cover/website/location, zeroed counts).

## Profile Update Fields

`PATCH /users/me/profile` accepts **only** these fields:

| Field | Accepted |
|---|---|
| `full_name` | Yes |
| `bio` | Yes |
| `website` | Yes |
| `location` | Yes |
| `avatar_url` / avatar upload | **No** |
| `cover_url` / cover upload | **No** |
| `username` change | **No** |

The update DTO (`user-profile.dto.ts`) is limited to text/profile fields; privacy has a separate DTO. The `user.entity.ts` stores `avatar_storage_key` / `cover_storage_key`, but there is no upload field in the profile update flow.

## Privacy Model

Privacy settings are stored in the `user_privacy_settings` table and can be updated by the account owner at any time.

### `user_privacy_settings` schema

| Column | Type | Default | Description |
|---|---|---|---|
| `user_id` | BIGINT | PK | FK → users.id |
| `is_private` | BOOLEAN | false | Account privacy flag |
| `who_can_message` | VARCHAR(30) | 'everyone' | everyone/followers/no_one |
| `who_can_comment` | VARCHAR(30) | 'everyone' | everyone/followers/no_one |
| `who_can_mention` | VARCHAR(30) | 'everyone' | everyone/followers/no_one |
| `show_activity_status` | BOOLEAN | true | Show online status |
| `show_following_list` | BOOLEAN | true | Show following list |
| `created_at` | TIMESTAMPTZ | now() | Creation timestamp |
| `updated_at` | TIMESTAMPTZ | now() | Last update timestamp |

Index: `IDX_user_privacy_settings_user_id` (unique) — one privacy setting per user.

### `users` table (privacy-relevant columns)

| Column | Type | Default | Description |
|---|---|---|---|
| `is_private` | BOOLEAN | false | Account privacy flag |
| `is_verified` | BOOLEAN | false | Verification status |
| `account_status` | VARCHAR(30) | 'active' | active/inactive/suspended/deleted |

### Enum values

| Setting | Values |
|---|---|
| `who_can_message` | everyone / followers / no_one |
| `who_can_comment` | everyone / followers / no_one |
| `who_can_mention` | everyone / followers / no_one |

### Private-account rules

When an account is private:
1. Posts visible only to followers with an accepted follow relationship.
2. New followers must send a follow request that must be approved.
3. Bio, website, location, avatar, and cover hidden from non-followers.
4. Follower/following lists may be restricted based on `show_following_list`.

Public accounts: all posts visible to anyone; anyone can follow without approval; all profile info visible.

### Block relationships

Users who block each other (or are blocked by each other) cannot: view each other's profiles, follow each other, send follow requests to each other, or view each other's posts.

### Authorization rules

1. Any authenticated user can view public profiles; private profiles require an accepted follow.
2. Only the account owner can edit their profile.
3. Only the account owner can view/update their privacy settings.
4. Any authenticated user can follow/unfollow (subject to block and privacy rules).
5. Only the owner can accept/reject incoming follow requests; only the requester can cancel a sent request.

### Privacy API

`GET /api/v1/users/me/privacy` returns `{ success, message, data: { is_private, who_can_message, who_can_comment, who_can_mention, show_activity_status, show_following_list } }`. `PATCH` accepts the same shape. Errors: 401 (missing/invalid JWT), 404 (user deleted).

## Profile Redesign

The profile page was redesigned (and then visually upgraded) into a premium, dark-glassmorphism, creator-focused profile using the brand pink `#F23868`.

### Layout structure (top to bottom)

1. Profile cover / hero (full-width cover image with gradient overlay)
2. Profile identity (avatar, name, username, verification, bio, metadata)
3. Profile statistics (Following, Followers, Posts — clickable)
4. Profile actions (owner vs visitor)
5. Content navigation tabs (Videos, Liked — animated underline)
6. Video gallery (responsive grid)

### Components / files

| File | Role |
|---|---|
| `apps/user/src/pages/Profile.tsx` | Primary profile page (~1050 lines after rewrite); inline `EditProfileModal` |
| `apps/user/src/pages/EditProfile.tsx` | Legacy/parallel `/profile/edit` route (local-only avatar preview) |
| `apps/user/src/index.css` | Profile styles (`.profile-*`); ~180 lines (redesign) then ~350 lines (visual upgrade) |
| `apps/user/src/components/ui.tsx` | Reused primitives: `Avatar`, `Button`, `Badge`, `Dialog`, `EmptyState` |
| `apps/user/src/components/ReportDialog.tsx` | Reused report dialog |

Routes (`App.tsx`): `/profile` and `/profile/:id` → `Profile`; `/profile/edit` → `EditProfile` (route **not** wrapped in `ProtectedRoute`); `/followers/:id?`, `/following/:id?`, `/watch/:id` used from profile actions/cards.

### Visual / CSS system

- Dark cinematic surface `#0B0C10` with layered radial gradients.
- Glassmorphism via `.glass-card` / `.glass-elevated` and `.profile-*` classes.
- Accent `#F23868` (hover `#DE2858`, secondary `#FF6B91`).
- New tokens: `--shadow-glow-pink`, `--shadow-glow-blue`.
- Reusable classes include `.profile-hero`, `.profile-cover`, `.profile-avatar-ring`, `.profile-stats`, `.profile-btn*`, `.profile-tabs`, `.profile-video-grid`, `.profile-video-card`, `.edit-profile-modal*`.
- Animations: `fadeInUp` (500ms), staggered 50ms grid entrance, hover transforms 300–600ms, verified-badge pulse (3s), skeleton shimmer (1.8s). Full `prefers-reduced-motion` overrides.

### Responsive breakpoints

| Size | Range | Cover height | Grid columns | Modal |
|---|---|---|---|---|
| Mobile | 320–767px | 192px | 3 | Bottom sheet (95vh) |
| Tablet | 768–1023px | 256px | 3 | Centered (90vh) |
| Desktop | 1024–1439px | 288px | 4 | Centered (90vh) |
| Large | 1440px+ | 288px | 4 (1rem gap) | Centered (90vh) |

### Verification evidence (reported)

- `tsc -b` passed; Vite production build (user + admin) passed.
- Manual checklists in both source docs marked complete (own/other profile, cover/avatar, stats formatting, follow/unfollow, infinite scroll, edit modal, responsive at 375/414/768/1024/1440/1920, reduced motion, keyboard nav). These are **REPORTED** results, not re-run here.

## API Integrations

| Data | Endpoint | Notes |
|---|---|---|
| Profile | `GET /users/:username` | `ProfileData` (identity, media, links, status, counts, `created_at`) |
| Follow status | `GET /users/:userId/follow-status` | `{ isFollowing, isPrivate, isBlocked }` (raw, not wrapped) |
| Follow / unfollow | `POST` / `DELETE /users/:userId/follow` | Returns `{ status: 'accepted' \| 'pending' \| 'unfollowed' }` (raw) |
| User posts | `GET /users/:username/posts` | Cursor pagination (limit 12); media + `viewsCount`/`likesCount`/`commentsCount`; privacy respected |
| Profile update | `PATCH /users/me/profile` | `full_name`, `bio`, `website`, `location` only |

Parallel loading: Profile + Posts + Follow Status fetched together.

## Optimistic Follow, Infinite Scroll, File Sizes

### Optimistic follow

Follow/unfollow flow: click Follow → `requireAuth` check → API call → optimistic UI update (button text + follower count) → follow status refetched on success → non-blocking error handling (console logging). The follower count is incremented/decremented locally.

### Infinite scroll

`IntersectionObserver`-based infinite scroll (no scroll listeners), triggering ~100px before the end, with a loading spinner during fetch and a `hasMore` flag from API pagination. 8 skeleton cards with shimmer during initial load.

### File sizes (reported)

| Metric | Value | Source |
|---|---|---|
| Profile.tsx rewrite | ~1050 lines | `PROFILE_PAGE_REDESIGN.md` |
| index.css profile styles (redesign) | ~180 lines added | `PROFILE_PAGE_REDESIGN.md` |
| index.css profile styles (visual upgrade) | ~350 lines added | `PROFILE_PAGE_VISUAL_UPGRADE.md` |
| CSS bundle impact (redesign) | ~2KB gzipped | `PROFILE_PAGE_REDESIGN.md` |
| CSS bundle impact (visual upgrade) | ~15KB gzipped | `PROFILE_PAGE_VISUAL_UPGRADE.md` |
| New dependencies | None | Both docs |

Note: the two CSS-size figures (~2KB vs ~15KB gzipped) come from two different source documents describing two successive upgrades; they are **not reconciled** into a single total here.

## Current status vs planned

| Capability | Status |
|---|---|
| View profile (`GET /users/:username`) | Implemented |
| Update text profile fields | Implemented (`full_name`, `bio`, `website`, `location`) |
| Privacy get/update | Implemented |
| Follow / unfollow / follow-status | Implemented |
| Posts / followers / following pagination | Implemented |
| Optimistic follow + infinite scroll | Implemented |
| Avatar/cover upload | **PLANNED — no backend endpoint** |
| Username edit persistence | **PLANNED — not accepted by backend** |
| Liked tab data | **PLANNED — no backend endpoint** (shows "private") |
| Saved / Reposts tabs | **PLANNED — not implemented** |
| Total likes statistic | **PLANNED — not exposed** |
| Pinned videos | **PLANNED — not supported** |
| Online/presence indicator | **PLANNED — no presence data** |

## Known issues / limitations (unresolved)

The following are **UNRESOLVED** bugs/risks from the 2026-11-13 audit (`PROFILE_COMPLETE_REDESIGN_AUDIT.md`). They are documented, not fixed.

1. **Raw vs wrapped response shape mismatch** — the profile page expects `res.data` for follow status and follow/unfollow mutations, but the follows controller returns **raw** objects for those endpoints. Depending on runtime behavior this can break status display/toggles. (UNRESOLVED)
2. **Pagination field naming inconsistency** — `users posts` returns `pagination.nextCursor` / `hasMore`; `followers`/`following` return `next_cursor` / `has_more`; the profile page currently reads `next_cursor`/`has_more` for posts. (UNRESOLVED)
3. **Avatar/cover upload missing backend** — `PATCH /users/me/profile` accepts only text fields; the modal allows local preview selection/removal but cannot persist uploaded images. Needs new `POST /users/me/avatar` and `POST /users/me/cover` (multipart). (UNRESOLVED)
4. **Username edit not persisted** — username field is editable in the modal UI but not sent/supported by the backend update DTO; potential user confusion/data mismatch. (UNRESOLVED)
5. **Liked / Saved / Reposts tabs not implemented** — no supported profile endpoints/toggles for these sections; only "Videos" is functional. Showing them as functional would be fabricated. (UNRESOLVED)
6. **Optimistic follow count vs private/pending outcomes** — UI increments/decrements locally; pending/private follow outcomes may not map 1:1 to follower count changes. (UNRESOLVED)
7. **Local image previews mistaken for saved media** — modal stores object URLs and allows removal, but save only patches text fields; no explicit "not uploaded/persisted" UX contract. (UNRESOLVED)
8. **Route duplication** — inline modal and standalone `EditProfile.tsx` page both exist and diverge; `/profile/edit` is not wrapped in `ProtectedRoute`. (UNRESOLVED)
9. **Stale/overlapping CSS & design-system drift** — large global `index.css` with prior profile/live/upload styles; some UI uses custom classes while other parts use generic utilities. (UNRESOLVED)
10. **No total-likes / presence data** — profile payload has post/follower/following counts only; no aggregate likes or online presence. (UNRESOLVED)

Additional limitations (reported, not bugs):
- Deleted/suspended accounts → 404 error state; blocked users → 403 "Content not available".
- Very long bios clamped at 150 chars in edit, displayed full on profile.
- Username regex in UI: `^[a-zA-Z0-9_.]{3,30}$` (note: differs from the auth signup regex `^[a-z0-9_]{3,30}$` — see [`AUTHENTICATION.md`](AUTHENTICATION.md)).

## Related Docs

- Sibling: [`AUTHENTICATION.md`](AUTHENTICATION.md)
- Architecture: [`../architecture/API_ARCHITECTURE.md`](../architecture/API_ARCHITECTURE.md), [`../architecture/SECURITY_ARCHITECTURE.md`](../architecture/SECURITY_ARCHITECTURE.md)
- Quality: [`../quality/KNOWN_ISSUES.md`](../quality/KNOWN_ISSUES.md)
- Sources: `docs/backend/USER_PROFILE_API.md`, `docs/backend/PROFILE_PRIVACY.md`, `docs/profile/PROFILE_COMPLETE_REDESIGN_AUDIT.md`, `docs/frontend/PROFILE_PAGE_REDESIGN.md`, `docs/frontend/PROFILE_PAGE_VISUAL_UPGRADE.md`