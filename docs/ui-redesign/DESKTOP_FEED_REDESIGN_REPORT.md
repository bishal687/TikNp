# Desktop Feed UI Redesign Report

## 1. Initial design audit

- Feed page: `apps/user/src/pages/Feed.tsx` — single component serving For You (`/`) and Following (`/following`).
- Prior state: mobile-style overlay UI centered on desktop; video constrained small; right side empty; creator info overlaid inside the video frame.
- Existing design tokens used throughout: `--ds-*` CSS variables (accent `#F23868` family, surfaces, borders, radii, motion).
- Sidebar: existing `components/Shell.tsx` desktop sidebar retained unchanged (already ~250px, nav, badges, account section).
- Backend data reused (no new endpoints): `/feed/for-you`, `/feed/following`, `/posts/:id/view`, `/posts/:id/gifts`, `/gifts`, `/wallet`, `/explore/creators`, `/explore/hashtags/trending`, `/users/:id/follow`.

## 2. Files changed

- `apps/user/src/pages/Feed.tsx` — desktop layout restructure, segmented tabs, desktop creator info card, sizing.
- `apps/user/src/features/feed/DesktopDiscoveryPanel.tsx` — **new** right discovery panel.
- `apps/user/src/features/feed/SendCoinsSheet.tsx` — **new** (earlier phase) coin/gift sheet for posts.
- Backend (earlier phases): `POST /api/v1/posts/:postId/gifts`, feed avatar URL fix, feed events fix.

## 3. New desktop layout architecture

Three zones inside the feed canvas (Shell sidebar unchanged on the far left):

```
[Shell sidebar ~250px] [ 9:16 video card  ][ creator info card 290px ][ discovery panel 290px ]
```

- Video: `aspect-[9/16]`, `object-contain` with blurred poster backdrop — full frame visible, no cropping; width driven by viewport height (`calc((100vh-9rem)*9/16)`), targeting ~430–500px on large displays.
- Creator info card: avatar, verified badge, name/@username, Following badge, Follow/Following button, caption + hashtags (clamped), spinning audio disc + "Original sound", time readout, seek bar.
- Discovery panel (`xl+` only): Suggested creators (real `/explore/creators`, working Follow/Unfollow) + Trending hashtags (real `/explore/hashtags/trending`, links to `/hashtag/:name`). Empty states shown when APIs return nothing; no fabricated data.

## 4. Component changes

- Segmented Following/For You tabs: glass pill container, active tab = accent pill with glow.
- Top-right post counter chip (`n / total`).
- Desktop playback bar: floating dark glass pill (play/pause, time, auto-scroll, speed, mute) + slim seek bar.
- Loading state: video-shaped skeleton (avatar/caption/music placeholders).
- Gesture layer preserved: swipe (mobile), double-tap like + heart burst, long-press "Not Interested" menu, wheel + keyboard (`↑↓`, `j`/`k`) navigation on desktop.

## 5. Responsive breakpoint behavior

| Viewport | Behavior |
|---|---|
| ≥1280px (xl) | Sidebar + video + creator card + discovery panel |
| 768–1279px (md) | Sidebar + video + creator info card; discovery panel hidden |
| <768px | Mobile overlay feed (unchanged this phase) |

Video width uses `min(100%, calc((100vh-9rem)*9/16))` so it adapts to monitor height; no horizontal overflow (`overflow-x-hidden` on page, panel scrolls internally).

## 6. Functionality preserved

For You / Following feeds, like/save/share/comment/follow/gift-coin, view tracking (`/posts/:id/view`, `/feed/events`), keyboard/wheel/swipe/long-press gestures, playback speed/mute/auto-scroll, auth gating via `requireAuth`. No backend API, schema, tracking, or auth changes in this phase.

## 7. Tests and results

- `npx tsc -b` (apps/user): **PASS**, zero errors.
- Backend `npm run build`: PASS (earlier phases).
- Manual API verification earlier: `/feed/events` 200, `/posts/:id/gifts` route mapped + 401 guard verified, `/feed/for-you` returns creator data.
- **Browser verification: NOT performed** — no screenshots captured; layout verified by source inspection + typecheck only.

## 8. Remaining issues

- `/users/:username/favorites` and `/liked-posts` return 404 (endpoints not implemented — profile tabs).
- `/explore/creators` returns `avatarUrl` as raw storage key; panel compensates client-side (`/api/v1/media/` prefix) — backend should ideally return signed URLs like other modules.
- `followersCount` is hardcoded `0` in explore creators payload.
- Live publish WHIP auth depends on backend staying up (restarts cause transient 401s via proxy 502).
- Discovery panel follow uses `POST/DELETE /users/:id/follow` with `public_id`; unverified against private-account flow.

## Verdict

**APPROVED WITH LIMITATIONS** — desktop three-column layout implemented and type-safe; pending visual/browser verification and the noted API gaps.
