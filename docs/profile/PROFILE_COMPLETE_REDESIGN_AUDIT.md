# TikNP Profile — Complete Redesign Audit

Date: 2026-11-13  
Scope: `apps/user` profile page (`/profile`, `/profile/:id`), related components, styles, frontend services, and backend user/follow/post modules.

## 1. Existing Profile Implementation

### Frontend files
- `apps/user/src/pages/Profile.tsx` — primary profile page implementation.
  - Loads profile, follow status, and paginated posts.
  - Renders cover/hero, avatar, identity, stats, actions, tabs, video gallery, empty/error states, report/block dialogs.
  - Contains inline `EditProfileModal` component for owner profile editing (avatar/cover previews, profile fields, live preview, save/cancel).
- `apps/user/src/pages/EditProfile.tsx` — separate `/profile/edit` route page (legacy/parallel implementation).
  - Loads `/users/me`, updates profile via `PATCH /users/me/profile`.
  - Handles avatar local preview only; no backend upload integration.
- `apps/user/src/App.tsx` — routes:
  - `/profile` and `/profile/:id` -> `Profile`
  - `/profile/edit` -> `EditProfile` (protected-ish UI behavior but route not wrapped in `ProtectedRoute`)
  - `/followers/:id?`, `/following/:id?`, `/watch/:id` used from profile actions/cards.
- `apps/user/src/index.css` — global design system and extensive profile-specific styles:
  - Hero/cover/avatar/identity/meta/stats/actions/tabs/video grid/cards/skeleton/empty states.
  - Edit profile modal styles and reduced-motion/mobile adjustments.
  - No dedicated `apps/user/src/styles/profile.css` or `apps/user/src/components/profile/*` modules currently.
- `apps/user/src/components/ui.tsx` — shared UI primitives reused by profile (`Avatar`, `Button`, `Badge`, `Dialog`, etc.).
- `apps/user/src/components/ReportDialog.tsx` — reused report dialog.
- `apps/user/src/services/api.ts` — fetch client (`get/post/patch/delete`, bearer token, 401 event dispatch, JSON response passthrough).
- Context/hooks: `AuthContext`, `AuthModalContext`, `useRequireAuth`.

### Backend files
- `backend/src/users/controllers/users.controller.ts`
  - `GET /users/me` (JWT) -> wrapped `{ success, message, data }`
  - `GET /users/:username` (optional JWT) -> wrapped
  - `PATCH /users/me/profile` (JWT) -> wrapped
  - `GET /users/:username/posts` (optional JWT) -> wrapped `{ data: { items, pagination: { nextCursor, hasMore } } }`
  - `GET /users/:username/followers|following` -> wrapped with `pagination.next_cursor/has_more`
  - Privacy settings endpoints exist.
- `backend/src/users/services/users.service.ts`
  - Profile includes: `id` (public), `username`, `display_name`, `bio`, `avatar_url`, `cover_url`, `website`, `location`, `is_verified`, `is_private`, `account_status`, counts, `created_at`.
  - Private/non-follower/non-owner profiles return limited info (null bio/avatar/cover/website/location, zeroed counts).
  - `updateProfile` supports `full_name`, `bio`, `website`, `location` only (no avatar/cover upload, no username change).
  - `getUserPosts` enforces privacy/follow visibility; returns published posts with media and counts.
- `backend/src/users/dto/user-profile.dto.ts` — update DTO limited to text/profile fields; privacy DTO separate.
- `backend/src/users/entities/user.entity.ts` — stores `avatar_storage_key`, `cover_storage_key`, profile fields; no direct upload fields in profile update flow.
- `backend/src/follows/controllers/follows.controller.ts`
  - `POST/DELETE /users/:userId/follow` (JWT) -> **raw** service result (not wrapped in `{data}`).
  - `GET /users/:userId/follow-status` (JWT) -> **raw** `{ status, isFollowing, isPrivate, isBlocked }`.
  - Follow request management endpoints wrapped.
- `backend/src/follows/services/follows.service.ts` — follow/unfollow/status behavior and notifications.
- `backend/src/posts/controllers/posts.controller.ts` — post detail/engagement endpoints; user gallery consumes `/users/:username/posts` from users controller/service.

### Existing docs
- `docs/frontend/PROFILE_PAGE_REDESIGN.md` — prior redesign notes (partially overlapping, predates this request).
- `docs/frontend/PROFILE_PAGE_VISUAL_UPGRADE.md` — earlier visual upgrade notes.
- `docs/backend/USER_PROFILE_API.md`, `docs/backend/PROFILE_PRIVACY.md`, design specs under `docs/design-discovery/page-specifications/social-app/profile*.md`.

## 2. Current Functionality Status

### Working / implemented in current UI
- **Route/profile resolution:** `/profile`, `/profile/:id`, owner detection via auth user (`/profile` or matching id/username treated as own in current logic).
- **Profile data loading:** `GET /users/:username` on mount/target change.
- **Auth prompt on protected views:** 401 from profile/posts fetch triggers auth modal in page logic.
- **Follow status loading:** `GET /users/:userId/follow-status` for authenticated viewers when profile id known.
- **Follow/unfollow:** `POST/DELETE /users/:userId/follow` with loading state and optimistic follower count update in UI.
- **Profile posts/gallery:** `GET /users/:username/posts?limit=12&cursor=...`, mapped to card data (thumbnail, duration, views/likes/comments, caption).
- **Cursor pagination / infinite scroll:** `IntersectionObserver` loads more using `next_cursor/has_more` from API response.
- **Loading/error/empty states:** spinner, profile/posts error+retry, empty gallery state, private liked-tab placeholder.
- **Visitor/owner actions:** owner gets Edit Profile/Share/Settings; visitor gets Follow/Message/Share/More menu.
- **Share/copy link:** Web Share API fallback to clipboard with copied feedback.
- **Report/block UI:** report dialog and block confirmation dialog wired in UI.
- **Edit Profile modal:** in-page modal with Profile/Cover tabs, field validation, live preview, save via `PATCH /users/me/profile`, local avatar/cover preview selection/removal.
- **Responsive styling foundation:** existing `.profile-*` CSS includes breakpoints, mobile modal bottom-sheet behavior, reduced-motion rules.

### Missing / unsupported backend capabilities
- **Avatar/cover upload APIs:** not exposed; `PATCH /users/me/profile` accepts only `full_name`, `bio`, `website`, `location`.
  - Current modal allows local preview selection/removal but cannot persist uploaded images.
- **Username edit persistence from profile UI:** backend update DTO does not accept username changes.
- **Aggregate likes/statistic:** profile payload has post/follower/following counts only; no total likes metric.
- **Liked/Saved/Reposts tabs data:** no supported profile endpoints/toggles surfaced for these sections.
- **Online/presence indicator:** no real presence data in profile API.
- **Video duration/views metadata completeness depends on post media data** (UI formats when available; may be null).
- **Separate `/profile/edit` page parity:** exists but diverges from modal implementation and uses local-only avatar preview; route experience may differ from redesigned modal flow.

### Existing bugs / risks / inconsistencies identified
- **API response-shape mismatch risk:** profile page expects `res.data` for follow status and follow/unfollow mutations, but follows controller currently returns raw objects for those endpoints. Depending on runtime behavior this can break status display/toggles.
- **Pagination field naming inconsistency across backend:** users posts endpoint returns `pagination.nextCursor/hasMore`; followers/following return `next_cursor/has_more`; profile page currently reads `next_cursor/has_more` for posts.
- **Optimistic follow count vs privacy/private-account behavior:** UI increments/decrements locally; pending/private follow outcomes may not map 1:1 to follower count changes.
- **Local image previews can be mistaken for saved media:** modal stores object URLs and allows removal UI, but save only patches text fields; no explicit "not uploaded/persisted" UX contract in current implementation.
- **Username field editable in modal UI but not sent/supported by backend update:** potential user confusion/data mismatch.
- **Route duplication:** both inline modal and standalone `EditProfile.tsx` page exist; redesign must avoid regressions and inconsistent behavior.
- **Possible stale/overlapping CSS:** large global `index.css` with prior profile/live/upload styles; new premium effects must avoid collisions.
- **Design-system drift:** some profile UI uses custom classes while other parts rely on generic cards/buttons/utilities; needs alignment with current sidebar/home visual language.
- **No evidence of liked/saved/reposts data hooks in profile:** showing such tabs as functional would be fabricated.

## 3. Redesign Constraints & Required Preservation
- Preserve existing profile loading, follow/unfollow, share, edit (supported fields), video navigation, cursor pagination, loading/error handling, and owner/visitor behavior.
- Do not introduce fake presence/likes/tab functionality or fake upload success.
- Reuse existing shared UI components and current design tokens/language from Shell/Home where appropriate.
- Keep changes scoped to profile and closely related shared/profile styles/components/docs; do not redesign sidebar or unrelated pages.
- Verify backend contracts before relying on endpoint shapes/fields.

## 4. Implementation Guidance for This Upgrade
- **Phase 2–5:** Upgrade hero, stats, tabs, and gallery with premium dark glassmorphism/pink-purple accents and reusable `.profile-*` utility classes while preserving data flow.
- **Phase 6:** Keep modal functional for supported fields; clearly document and surface unsupported avatar/cover upload persistence if backend remains unchanged.
- **Phase 7:** Add requested reusable effect/animation classes and honor `prefers-reduced-motion`.
- **Phase 8:** Ensure responsive behavior 320–1920px without desktop/mobile style leakage or overflow.
- **Phase 9–11:** Validate API usage, run checks/build/tests as available, and document results and limitations honestly.