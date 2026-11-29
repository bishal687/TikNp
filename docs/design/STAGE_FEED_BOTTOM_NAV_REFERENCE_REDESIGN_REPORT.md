# Home Feed & Full-Width Bottom Navigation Reference Redesign Report

**Date:** 2026-11-30  
**Scope:** `apps/user` only  
**Primary surfaces:** `/` (For You), `/following`, shared mobile bottom navigation  
**Secondary surface:** Existing feed comments bottom sheet  
**Reference:** Supplied three-phone Home Feed and floating dock design

## 1. Scope and implementation summary

The existing production user application was updated in place. The shared `Feed` component remains the single feed implementation for both `/` and `/following`; the existing `Shell` remains the single navigation implementation. No duplicate feed, duplicate video element, replacement navigation system, mock production data, backend endpoint change, API contract change, admin change, or LIVE/MediaMTX change was introduced.

The stage covers the Home Feed and shared bottom navigation reference redesign, plus the integrated feed comments sheet where it directly shares that feed surface. The dock was subsequently finalized as a full-width, edge-to-edge bottom bar per the latest placement request.

## 2. Files inspected

- `apps/user/src/app/App.tsx` — confirmed `/` and `/following` both use the shared `Feed`.
- `apps/user/src/components/Shell.tsx` — desktop sidebar, mobile drawer, edge-to-edge mobile dock, badges, auth gating, and Create sheet.
- `apps/user/src/pages/Feed.tsx` — feed header, media rendering, playback, action rail, creator metadata, comments/gift/share integration, pagination, and image carousel.
- `apps/user/src/components/FeedPicker.tsx` — existing For You/Following dropdown and keyboard behavior.
- `apps/user/src/features/feed/CommentsSheet.tsx` — integrated comments overlay and its API, reply, composer, focus, and scroll behavior.
- `apps/user/src/features/feed/SendCoinsSheet.tsx` — existing gift dialog.
- `apps/user/src/pages/Comments.tsx` — checked whether a real reusable comment-like API existed.
- `apps/user/src/styles/mobile.css` — mobile dock, feed overlays, responsive rules, landscape layout, and comments styling.
- `apps/user/src/design-system/tokens.css` — safe-area and mobile navigation tokens.
- `apps/user/src/lib/authStorage.ts` — sessionStorage-first authentication keys used for browser verification.
- `apps/user/src/contexts/SidebarDataContext.tsx` — unread badge summary response contract.
- `apps/user/package.json` — available build, test, and typecheck scripts.

## 3. Files changed

- `apps/user/src/components/Shell.tsx`
- `apps/user/src/components/FeedPicker.tsx`
- `apps/user/src/pages/Feed.tsx`
- `apps/user/src/features/feed/CommentsSheet.tsx`
- `apps/user/src/styles/mobile.css`
- `docs/design/TIKNP_USER_APP_UI_UX_UPGRADE_MASTER_PLAN.md`
- `docs/design/STAGE_FEED_BOTTOM_NAV_REFERENCE_REDESIGN_REPORT.md`

No `apps/admin`, backend, shared API contract, or MediaMTX/LIVE architecture files were changed.

## 4. Redesigned components

### Shared bottom navigation

- Retained the existing five destinations and routes: Home, Discover, Create, Inbox, and Profile.
- Finalized the dock at full viewport width with `left: 0`, `right: 0`, and `bottom: 0`; only the top corners remain rounded.
- Kept safe-bottom padding inside the dock so the bar remains flush without covering the device home indicator.
- Added visible labels beneath circular icon containers.
- Preserved real unread badge data; made the badge `aria-hidden` so the accessible Inbox name remains stable.
- Added a larger illuminated cyan active Home orb with a subtle pink ambient glow and a stable active transform; the same cyan selection treatment is used for the active Discover item.
- Made the dock substantially transparent while retaining hairline glass borders, subtle ambient shading, and safe-area padding.
- Matched the reference's transparent Create icon tile while preserving the existing Create sheet and `aria-expanded` state.
- Updated Discover to the reference search icon and Inbox to the reference bell icon without changing destinations or behavior.
- Kept guest authentication gating for Inbox and Profile.
- Kept the desktop sidebar and hid the mobile dock at the existing `md` breakpoint.
- Added compact widths and touch-landscape sizing without moving route destinations or changing navigation semantics.

### Feed header and creator presentation

- Retained the existing For You/Following picker and added reference-style floating glass styling.
- Matched the latest top-bar reference with a softly rounded 48px For You selector, pink/violet translucent glass, a lighter header gradient, and exact left/right placement.
- Grouped Find friends and More into one rounded translucent top-right control cluster with centered icons and a hairline divider.
- Moved the mobile action rail higher to match the reference vertical rhythm while preserving all five existing actions and landscape behavior.
- Retained the existing mobile drawer/menu behavior.
- Restyled the action rail into glass icon tiles while preserving Like, Comments, Save, Gift, and Share.
- Preserved all real counts and optimistic API behavior.
- Restyled the creator block into an immersive lower-left overlay with avatar, username, verified state, Follow control, caption, hashtags, and sound metadata.
- Added real feed-position indicators driven by `postIndex` and loaded `posts`; image posts continue to use only their real image-carousel indicators.
- Left-aligned the pagination dots beneath the caption and moved the music disc toward the lower-right on taller phones, while compact screens retain safe spacing from the action rail.

### Integrated comments sheet

- Refined the existing comments overlay into a taller dark glass bottom sheet with a centered handle, larger header/close control, comfortable comment spacing, and a safe-area-aware composer.
- Preserved comment loading, cursor pagination, load-more behavior, replies, authentication gating, posting, Escape handling, focus trap, body scroll lock, and focus restoration.
- Updated the composer and send control styling without changing submission behavior.

## 5. Reference-match assessment

| Reference requirement | Result |
|---|---|
| Immersive full-height vertical video | Implemented and browser-verified; video fills the mobile feed with `object-fit: cover`. |
| Floating translucent For You selector | Implemented and verified. |
| Floating glass social/community and More controls | Implemented using the existing Find friends and menu actions. |
| Right-side Like, Comments, Repost/equivalent, Share rail with real counts | Like, Comments, Save, Gift, and Share preserved with real API counts. No repost API/handler exists, so no fabricated repost action was added. |
| Creator avatar, username, verified badge, Follow, caption, hashtags | Implemented using existing real feed fields and handlers. |
| Small pagination indicators | Real feed-position dots are left-aligned beneath the caption for video posts; existing real image-carousel dots are retained and left-aligned for image posts. |
| Glass dock with five labeled destinations | Reference styling implemented; final placement is full-width and edge-to-edge per the latest request. |
| Illuminated active Home circle | Implemented with a restrained cyan ring/glow and subtle pink ambient shading. |
| Transparent dock and Create control | Implemented and verified through computed styles. |
| Dark native-style comments sheet | Implemented and verified, including scrollable comments and composer. |
| Existing Save and Gift interactions | Preserved. |
| Desktop sidebar | Preserved and verified at desktop/tablet widths. |

## 6. Functionality preserved

- Existing routes and shared Feed/Shell architecture.
- Real API calls and request/response contracts.
- Video playback, mute/autoplay controls, view tracking, wheel/keyboard/touch navigation, and media lifecycle behavior.
- For You and Following feed switching.
- Like, Save, Share, Follow, Comments, and Gift handlers.
- Optimistic updates and rollback behavior.
- Image carousel behavior and image-only indicators.
- Comments pagination, replies, authentication, and composer submission.
- Unread badge counts and Create sheet state.
- Guest authentication redirects for protected destinations.
- Dark, Light/Pink, and System theme handling.
- Safe-area variables and `viewport-fit=cover` behavior.
- Existing reduced-motion rules and desktop sidebar behavior.

## 7. Responsive and accessibility verification

Playwright verification passed at:

- 280×653 (extra narrow stress check)
- 320×800
- 375×812
- 390×844
- 430×932
- 480×900
- 844×390 touch landscape
- 667×375 touch landscape
- 768×1024 tablet
- 1024×768 tablet landscape
- 1280×900 desktop

Verified outcomes:

- No horizontal document overflow at any tested viewport.
- No uncaught page errors at any tested viewport.
- All five mobile dock labels render in the correct order.
- Dock touch targets are at least 44×44 CSS pixels in the tested compact/portrait/landscape layouts.
- The cyan Home/Discover selection glow and transparent Create icon tile match the intended computed styles.
- The Inbox badge remains visible without changing the accessible link name.
- The mobile action rail begins higher in the viewport, matching the reference placement, and remains above the edge-to-edge dock without clipping.
- The dock measures exactly viewport width and ends exactly at the viewport bottom in portrait and landscape checks.
- The enlarged top glass controls remain inside the viewport at the 280px stress width.
- Pagination aligns with the creator block's left edge, and the music disc stays clear of the action rail across compact, portrait, and landscape checks.
- Landscape action rails switch to a horizontal row and remain inside the viewport.
- Tablet/desktop widths retain the sidebar and hide the mobile dock.
- Simulated asymmetric safe-area padding was applied and captured.
- Light/Pink theme rendering was captured and checked.
- Comments sheet geometry, rounded top corners, scroll area, and composer were checked after the entrance animation completed.

## 8. Interaction verification

The browser test exercised the real UI with mocked API responses used only as test fixtures. Production code still calls the real endpoints.

Verified API calls:

- `POST /api/v1/users/creator-1/follow`
- `POST /api/v1/posts/post-1/like`
- `POST /api/v1/posts/post-1/save`
- `POST /api/v1/posts/post-1/share`
- `GET /api/v1/posts/post-1/comments`
- `POST /api/v1/posts/post-1/comments/comment-1/replies`
- `POST /api/v1/posts/post-1/comments`
- `GET /api/v1/feed/following`

Also verified:

- Gift sheet opens.
- Feed pagination selects real loaded video positions.
- For You/Following route switching works.
- Discover active state renders without horizontal navigation movement.
- Create sheet expands with correct button state.
- Image carousel pagination works for image posts.
- Guest Inbox and Profile actions invoke authentication.
- Video reached `readyState = 4` and played during the checks.

## 9. Build, typecheck, and unit-test results

- `npm run build --workspace apps/user` — **passed**; TypeScript project build completed and Vite produced the production bundle.
- `npm run test --workspace apps/user` — **383/383 passed**, 0 failed, 0 skipped.
- Lint — no lint script is configured in `apps/user`; not run.

The production build reports only existing non-fatal warnings:

- Arbitrary CSS `env()` token warning in an existing utility class.
- Existing mixed static/dynamic import warning for `services/api.ts`.
- Existing bundle-size warning for the main application chunk.

## 10. Browser evidence

Automated evidence was captured under:

`C:\Users\Bishal\AppData\Local\Temp\tiknp-feed-nav-reference`

Captured screenshots include:

- `feed-280x653.png`
- `feed-320x800.png`
- `feed-375x812.png`
- `feed-390x844.png`
- `feed-430x932.png`
- `feed-480x900.png`
- `feed-landscape-844x390.png`
- `feed-landscape-667x375.png`
- `feed-tablet-768x1024.png`
- `feed-tablet-landscape-1024x768.png`
- `feed-desktop-1280x900.png`
- `comments-390x844.png`
- `feed-light-390x844.png`
- `nav-safe-area-390x844.png`
- `nav-selected-390x844.png`

The browser automation scripts are temporary verification artifacts and were not added to the application repository.

## 11. Limitations

- The reference shows a repost-style action, but the user app has no supported repost endpoint or existing handler. Save and Gift were retained rather than inventing unsupported behavior.
- Comment like controls in the integrated comments sheet remain display-only because no real reusable comment-like endpoint was found in the user app.
- Browser verification used mocked API fixtures for deterministic interaction testing; it did not perform a live authenticated backend session or real upload/publish flow.
- Safe-area behavior was simulated in the browser; it was not tested on a physical notched device.
- This stage did not redesign unrelated pages or perform the broader app-wide route matrix described in the master plan.

## 12. Final verdict

**PASS WITH DOCUMENTED API LIMITATIONS**

The Home Feed, shared bottom navigation, and integrated comments sheet match the supplied reference direction while preserving the existing application architecture, real data integrations, interactions, themes, responsive behavior, and desktop sidebar. The latest top bar matches the supplied rounded-glass placement, and the mobile dock is finalized full-width, edge-to-edge, transparent, and cyan-selected as requested. Build, typecheck, all 383 unit tests, and the complete browser verification matrix passed. The stage is complete and awaits explicit approval before any further redesign phase.
