# TikNP Responsive Layout Bugfix

## Root cause
- **Mobile chrome rendered on desktop due to missing CSS-side enforcement for nav visibility.** `apps/user/src/components/Shell.tsx` relied on Tailwind utility classes (`hidden md:flex` for sidebar, `md:hidden` for bottom nav/more sheet). With Tailwind v4 (`@import "tailwindcss"`) and app styles imported after Tailwind in `apps/user/src/index.css`, a build/CSS-ordering or specificity gap could leave the mobile bottom navigation and its overlays visible on `>=768px` while desktop sidebar visibility was not guaranteed by component CSS.
- **No `sidebar.css` media rule existed to hide `.tn-mobile-nav` / `.tn-mobile-more-sheet` at desktop breakpoints**, so the only guard was utility classes.

## Fix (root cause, minimal scoped)
- `apps/user/src/styles/sidebar.css`:
  - Added explicit responsive rules aligned with the app breakpoint (`md` = 768px):
    - `.tn-sidebar { display: none; }` (base/mobile)
    - `@media (min-width: 768px) { .tn-sidebar { display: flex; } .tn-mobile-nav, .tn-mobile-more-sheet, .tn-mobile-more-sheet-backdrop { display: none !important; } }`
  - Ensures desktop/tablet (`>=768px`) always shows the sidebar and never shows mobile bottom nav/sheets; mobile (`<768px`) keeps bottom nav.
- No backend, auth, routing, or unrelated feature changes. Existing Shell classes retained for redundancy.

## Breakpoint strategy
- **Mobile (0–767px):** mobile bottom navigation + more sheet enabled; desktop sidebar hidden.
- **Tablet/Desktop (768px+):** desktop sidebar visible (expanded/collapsed per state), mobile bottom navigation hidden. (Consistent with existing `md` breakpoint used across the app; no conflicting breakpoint systems introduced.)
- Viewport meta verified: `apps/user/index.html` uses `<meta name="viewport" content="width=device-width, initial-scale=1.0" />`.

## Files modified
- `apps/user/src/styles/sidebar.css` — enforce sidebar/mobile-nav visibility at `768px` breakpoint.
- `docs/design-system/TIKNP_RESPONSIVE_LAYOUT_BUGFIX.md` — this document.

## Automated checks
- `cd apps/user; npx tsc -b --pretty false` — **passed**.
- `cd apps/user; npm run build` (`tsc -b && vite build`) — **passed** (Vite build succeeded).

## Manual test results / screenshots
- **Not performed/captured in this environment** (no interactive browser/device viewport tooling or screenshot capture available). Requires manual verification at 320/375/430/768/900/1024/1280/1440/1920, resize transitions, zoom 80/100/125%, direct route refresh, and sidebar expand/collapse across Home/Following/LIVE/Explore/Messages/Notifications/Profile/Wallet/Upload.

## Remaining issues / notes
- Tablet (768–1023px) currently follows the existing desktop-sidebar layout per project conventions; adjust to a distinct compact/tablet nav only if product specifies different behavior.
- Recommend quick visual QA to confirm Wallet dashboard grids and shell alignment at breakpoints after this enforcement fix.
