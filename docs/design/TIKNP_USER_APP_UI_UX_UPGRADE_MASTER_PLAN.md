# TikNP User App — UI/UX Redesign Master Plan

> Scope: `apps/user` only. Admin app excluded. No backend/API changes.
> Status: **Home Feed + full-width bottom navigation reference redesign verified. Broader app-wide route audit remains in progress.**
> This document supersedes/extends `TIKNP_COMPLETE_UI_UX_UPGRADE_MASTER_PLAN.md` — prior findings preserved where still valid.

---

## 1. Design Direction

**Identity:** Premium, cinematic, creator-focused short-video social app. TikTok-grade usability with TikNP's own neon identity.

### Color tokens (canonical)

| Token | Value | Role |
|---|---|---|
| Primary | `#F23868` | Brand pink — CTAs, active states, accents |
| Primary light | `#FF5C9E` | Hover/secondary pink |
| Soft pink | `#FF8FAB` | Icon accents, secondary text-on-dark |
| Supporting cyan | `#00E5FF` / `#25F4EE` | Live secondary, utility actions |
| Supporting purple | `#A855F7` / `#B388FF` | Gradient stops, violet states |
| Supporting magenta | `#FF4FD8` | Rare accent highlights |
| Gold | `#FFD97A` / `#FFC94D` | Gifts, coins, earnings, VIP |
| Deep background | `#08090D` | App canvas |
| Surface | `#10121A` | Panels, cards base |
| Card | `#171A24` | Elevated cards |
| Plum dark (current impl.) | `#0A0714` / `#0e0a1a` / `#0a0714` | Dark navy replacement — warm pink undertone |

### Signature gradient
`linear-gradient(135deg, #F23868 → #FF5C9E 55% → #B388FF)` — used for primary buttons, active tabs, badges, follow actions.

### Material language
- **Transparent frosted glass** (`rgba(10,8,18,0.22–0.4)` + `blur(18px) saturate(140%)`) over video/live surfaces.
- **Neon glass tiles** for icon actions: circular, colored border per action, soft glow.
- Hairline borders `rgba(242,56,104,0.15–0.45)`, inner top highlight, soft colored shadows.
- Restrained: no neon everywhere — reserve glow for interactive/active elements.

### Motion
- Spring easing `cubic-bezier(0.34,1.56,0.64,1)` for pops/entrances.
- `lv-msg-in` style staggered entrances; `lv-card-in` grid stagger.
- `prefers-reduced-motion` respected globally.
- Icon micro-motion: hover scale 1.12, press 0.92 (`tn-icon`).

### Themes
- **Dark (default):** full neon system — tokens remapped in `tokens.css` (`html[data-theme="dark"]`).
- **Light / Pink (golden rose):** preserved, untouched.
- Theme picker preview updated for dark.

---

## 2. Route Inventory (verified from `App.tsx`)

| Route | Page | Auth |
|---|---|---|
| `/auth` | Auth | public |
| `/` | Feed (For You) | public |
| `/following`, `/following/:id?` | Feed following / FollowingList | public |
| `/explore` | Explore | public |
| `/live` | LiveDiscoveryPage | public |
| `/live/studio` | LiveGoLiveEntry → LiveQuickStartPage (mobile) / LiveCreatorStudioPage (desktop) | protected |
| `/live/start` | LiveQuickStartPage | protected |
| `/live/:id` | LiveParticipantRoom | public |
| `/search` | Search | public |
| `/create` | Create (workflow) | protected |
| `/drafts` | Drafts | protected |
| `/upload` | → `/create` redirect | — |
| `/upload/edit` | EditPost | protected |
| `/notifications` | Notifications | protected |
| `/sound/:id` | SoundDetail | public |
| `/inbox`, `/inbox/requests` | Messages / MessageRequests | protected |
| `/profile`, `/profile/:id`, `/profile/edit` | Profile / EditProfile | mixed |
| `/saved` | Saved | protected |
| `/followers/:id?` | Followers | public |
| `/post/:id` | Comments | public |
| `/watch/:id` | VideoDetail | public |
| `/wallet` + `/wallet/transactions|recharge|payment|payment/result|payment-history|tx/:id` | Wallet suite | protected |
| `/gifts` | GiftCatalog | public |
| `/earnings`, `/earnings/payouts`, `/earnings/withdraw` | Earnings suite | protected |
| `/settings` + `/settings/appearance|appearance/pages|blocked|report|guidelines|privacy|security` | Settings suite | protected |
| `/studio`, `/studio/analytics` | Studio / ContentAnalytics | protected |
| `/hashtag/:tag` | Hashtag | public |
| `/help`, `/terms`, `/privacy` | Help / Guidelines / PrivacySecurity | public |
| `*` | → `/` | — |

**Total: ~55 routes, 40 page components.**

---

## 3. Design System Inventory (source-reviewed)

### Token layers
- `design-system/tokens.css` — light/dark/pink themes, 3D elevation, motion tokens.
- `design-system/base.css` — resets, typography.
- `styles/live-v1.css` — `.live-v1` scope: neon palette vars (`--lv-pink #F23868`, `--lv-cyan #25F4EE`, `--lv-gold #FFC94D`, `--lv-violet #B388FF`), glass, glows, ~25 keyframes, `lv-action`/`lv-msg`/`lv-sheet`/`lv-mini-panel`/`lv-tile`/`tn-icon`.
- `styles/create-workflow.css` — create token layer, aliases `.create-v1` → `.live-v1`.
- `styles/mobile.css` — mobile nav, safe-area, page shells.
- `styles/spatial-experience.css`, `styles/icon-system.css`.

### Shared components
- `components/ui.tsx` — Button (6 variants), IconButton, Avatar, Badge, Card, Surface, Dialog, Input, Tabs, EmptyState, Toast, Table, Pagination, Dropdown, Toggle, SearchInput, StatCard, SectionHeader/Card, FollowListItem, Select, Checkbox, Radio.
- `components/social-ui.tsx` — SocialPage, SocialHeader, SocialTabs, SocialEmptyState.
- `components/Shell.tsx` — sidebar (desktop), mobile drawer (☰), bottom nav, CreateSheet.
- `components/FeedTabBar.tsx` — For You/Following/LIVE tabs.
- `components/icons/` — AppIcon + registry (365 icons), `tn-icon` motion.
- `components/discover/` — DiscoverVideoCard, DiscoveryCreatorCard.
- `features/live/components/` — stage tiles, sheets, panels.
- `features/create/` — recorder, editor, publish, drafts.

### Current neon coverage (implemented this session)
Dark tokens remapped app-wide; bespoke v1 passes on: Live room/discovery/quickstart/studio entry, Create flow (recorder/editor/publish/drafts), Profile (all tabs/cards/avatar), Messages (+requests pending), Explore (all sections), Wallet, Feed action rail, mobile drawer, Notifications, Saved, Search, Hashtag, VideoDetail, Comments (token-inherited), icon system.

---

## 4. Page-by-Page Audit

Legend: ✅ = bespoke neon done · 🟡 = token-inherited only · ⬜ = not yet audited in depth

| Page | State | Notes / gaps |
|---|---|---|
| Feed `/` | ✅ | Tab bar, action rail neon tiles, Go LIVE gradient. Verify: comments sheet, share sheet, gift sheet overlays. |
| Following/Followers | ✅ Stage 1.4 | Shared SocialList: conic avatar rings, pink card hover, pink verified + follows-you badges. Typecheck clean. Browser verify pending. |
| Explore | ✅ | Full section system: live, sounds, banner, creators, hashtags, videos. |
| Search | ✅ | Icon chips, pink hover borders. Sound detail cards ok. |
| Hashtag | ✅ | Gradient summary card, trending badge. |
| SoundDetail | ✅ Stage 1.1 | Neon artwork glow, gradient play button, pink favorites CTA, pink slider, gradient Use-sound CTA, hover-glow related grid. File: pages/SoundDetail.tsx. Typecheck clean. Browser verify pending. |
| VideoDetail `/watch` | ✅ | Neon action icons, hashtags. Up-next aside is placeholder text — consider related videos. |
| Comments page | ✅ Stage 1.3 | Neon like/reply colors, pink reply threads, pink focus rings. Typecheck clean. Browser verify pending. |
| Profile | ✅ | Avatar ring, tabs, drafts/videos/favorites/liked cards, supporters, action menu, viewport-locked mobile. |
| EditProfile | ✅ Stage 1.5 | Neon gradient section icon chips; avatar ring via SocialAvatar; token inputs/save. Typecheck clean. Browser verify pending. |
| Notifications | ✅ | Neon type icons, unread glow, follow-back gradient. |
| Messages/MessageRequests | ✅/🟡 | Thread + list + empty states neon. Requests page pending. |
| Create/Drafts | ✅ | Full workflow neon. Drafts library/detail/publish flow done. |
| EditPost | 🟡 | Inherits tokens. |
| Saved | ✅ | Pink glass controls, gradient selections. |
| Wallet suite | ✅ main / 🟡 sub | Wallet done; CoinRecharge, PaymentReview/Result/History, TxDetail, Withdrawal, PayoutHistory pending. |
| Gifts/GiftCatalog | ✅ Stage 1.2 | Neon rarity badges, gradient filter pills, glow gift cards, gold detail panel + coin prices. Typecheck clean. Browser verify pending. |
| Earnings | 🟡 | Needs pass (stats, charts, payout CTA). |
| Live suite | ✅ | Room top bar transparent glass, chat pills, action rail, sheets, stage; discovery cards; quickstart flow. |
| Settings suite | 🟡 | Appearance picker updated; rest inherits tokens. |
| Studio/ContentAnalytics | 🟡 | Dashboard tables/charts need pass. |
| Auth | 🟡 | Login/signup — inherits tokens; needs brand moment polish. |
| Help/Guidelines/Privacy/Blocked/ReportUser | 🟡 | Content pages — low priority, inherit tokens. |

---

## 5. Component & Element-Level Findings

- **Duplication:** multiple card/button implementations across features vs shared `ui.tsx` — consolidate where safe.
- **Inconsistency (resolved):** old `#FE2C55` red fully replaced; navy `#07111f/#0b0e17` → plum `#0e0a1a/#0a0714`.
- **Icon system:** single `AppIcon` path; `color="inherit"` required inside colored buttons (fixed pattern — apply everywhere).
- **Empty states:** three variants exist (ui.EmptyState, SocialEmptyState, bespoke) — standardize on neon glass icon tile.
- **Loading:** skeletons token-based; several pages could use shimmer gradient.
- **A11y:** aria labels/roles largely preserved; verify focus rings use `--ds-ring` (now pink).

---

## 6. Navigation & Layout Specs

- Bottom nav (mobile): full-width edge-to-edge transparent glass dock, visible labels, illuminated cyan active Home/Discover state with subtle pink ambient glow, transparent Create control, Search/Bell icons, internal safe-bottom padding — implemented and browser-verified.
- Desktop sidebar: token-based; active item = primary gradient — preserved and verified at tablet/desktop widths.
- Mobile drawer (☰): neon icon tiles per item — preserved.
- Headers: `SocialHeader` now pink-glass sticky — all social pages inherit.
- Feed: immersive full-viewport; reference-matched rounded-glass top picker and right-side action cluster; higher reference-positioned action rail; creator metadata overlay; left-aligned real feed-position dots and lower-right music disc — implemented and browser-verified.
- Integrated comments bottom sheet: dark glass panel, handle, larger header/close control, safe-area composer — implemented and browser-verified.
- Profile: viewport-locked mobile (`h-dvh` + inner scroll pane) — done.

---

## 7. Responsive Requirements

Verify at 320×800, 480×900, 768×1024, 1024×768, 1440×900, 1920×1080:
- Horizontal snap rows (creators, sounds, live, videos) must not overflow-x page.
- Live room: mobile immersive overlay < lg; desktop studio layout ≥ lg.
- Profile viewport-lock must not trap scroll on desktop.
- Wallet grid collapses xl → single column.
- Messages: thread/list split at md.

**Browser verification: Home Feed + full-width bottom navigation stage completed** at 280×653, 320×800, 375×812, 390×844, 430×932, 480×900, 844×390, 667×375, 768×1024, 1024×768, and 1280×900. The broader route-by-route app matrix remains pending.

---

## 8. Accessibility Improvements (proposed)

- Ensure all neon glow elements keep ≥4.5:1 text contrast.
- `prefers-reduced-motion`: disable spring pops, shimmer, pulse rings (mostly done via global rule + tn-icon guard).
- Focus-visible rings: standardize on `--ds-ring` pink.
- Live region announcements for gift feed/chat already present — preserve.
- Touch targets ≥44px on all new tiles/buttons.

---

## 9. Functionality Preservation

- Do NOT alter: live WebRTC/session APIs, publish pipeline, draft CRUD, wallet/payment flows, follow/message APIs, auth gating.
- All redesigns are presentation-layer (classes, tokens, CSS, JSX markup).
- Keep `useRequireAuth`, aria attributes, keyboard handlers.

---

## 10. Prioritized Implementation Stages

**Stage 1 — Remaining bespoke page passes** (🟡 pages):
SoundDetail, GiftCatalog, Earnings, payment suite (CoinRecharge/Review/Result/History/TxDetail/Withdrawal/PayoutHistory), Followers/FollowingList, EditProfile/EditPost, MessageRequests, Studio/Analytics, Auth, Settings subpages.
*Acceptance:* each page has neon section headers, glass cards, gradient CTAs, colored icon states; typecheck clean.

**Stage 2 — Shared component polish:**
Standardize EmptyState/Badge/Toast/Dialog/Pagination neon treatments; skeleton shimmer.

**Stage 3 — Browser verification:**
Run app, screenshot all routes at 6 viewports, fix layout regressions, record evidence in `docs/design/screenshots/`.

**Stage 4 — Motion pass:**
Audit animation consistency (entrances, hover, press) across all pages; add `lv-card-in`-style staggers where missing.

**Stage 5 — Accessibility audit:**
Contrast check, reduced-motion sweep, keyboard nav verification.

---

## 11. Acceptance Criteria (per stage)

- `npx tsc --noEmit` clean.
- No old `#FE2C55`/navy hexes reintroduced.
- Light/pink themes still render correctly.
- No feature regressions (publish, live, wallet, messages verified manually).
- Screenshot evidence for Stage 3+.

---

## 12. Known Gaps & Unverified Areas

- **Browser verification:** Home Feed, shared full-width bottom navigation, and integrated feed comments sheet are verified; the broader route-by-route runtime matrix remains incomplete.
- Gaming/multiplayer: no dedicated routes found — none exist beyond live battles.
- `MessageRequests`, payment subpages, Studio analytics, SoundDetail — token-inherited only.
- VideoDetail "Up next" is placeholder — related-videos feature absent (backend gap, not design).
- Desktop (`lg:`) layouts intentionally lighter polish than mobile.

---

## 13. Verification Evidence Requirements

For each stage: typecheck output, screenshots per route × viewport, manual flow checks (Go LIVE, publish draft, send message, wallet top-up UI).

---

*Audit performed by source inspection of `apps/user` only. Awaiting approval before Stage 1.*

---

## Stage 0.2 — Partial Runtime Verification

### Startup findings
- User App URL: `http://localhost:5173` — HTTP 200, `<title>TikNP</title>`.
- Dev server: already running before Stage 0.2; `npm run dev:user` attempt failed with port conflict (5173 in use) — existing server reused.
- Backend API expected: `http://localhost:3001/api/v1` (from `.env.development`). Port responds to HTTP (404 on `/api/v1` root = server reachable, path not a valid endpoint). Authenticated endpoints NOT verified.

### Browser tooling limitation
- Browser preview opened (`http://127.0.0.1:58974` → `localhost:5173`).
- Automated screenshot capture, DOM inspection, and route traversal are **unavailable** in this environment.
- No manual screenshots supplied. No fabricated evidence recorded.

### Route verification matrix
All ~55 routes / 40 page components: **Source review VERIFIED · Browser rendering NOT VERIFIED · Responsive NOT VERIFIED · Screenshots NOT AVAILABLE · Interactive states NOT VERIFIED.**
HTTP 200 on `/` does not constitute per-route browser verification.

### Outstanding visual inspection requirements
- Per-route browser render at 6 viewports (320×800, 480×900, 768×1024, 1024×768, 1440×900, 1920×1080).
- Interactive states: sheets, dialogs, menus, toasts, hover/focus.
- Auth-gated routes require credentials — no bypass attempted.
- Screenshot evidence under `docs/design/screenshots/user-app/`.

### Stage 0.2 verdict
**PARTIALLY COMPLETE / BROWSER VERIFICATION PENDING** — startup and route inventory verified; visual/responsive/interaction verification blocked on browser automation tooling at that time.

---

## Home Feed & Bottom Navigation Reference Redesign — Verified

**Status:** Complete; awaiting explicit approval before further redesign phases.  
**Detailed report:** `docs/design/STAGE_FEED_BOTTOM_NAV_REFERENCE_REDESIGN_REPORT.md`

### Implemented
- Existing shared mobile dock rebuilt with visible labels, transparent circular icon containers, cyan active Home/Discover selection, transparent Create control, reference Search/Bell icons, real Inbox badge, responsive safe-area sizing, and final full-width edge-to-edge placement.
- Existing shared Feed updated with the latest rounded-glass top picker and right-side control cluster, reference-style action rail, immersive creator overlay, and real feed-position indicators.
- Existing image-only carousel indicators preserved.
- Existing integrated comments sheet polished as a dark glass bottom sheet without changing loading, pagination, replies, auth, focus, scroll, or composer behavior.
- Desktop sidebar, guest auth gating, themes, playback, and all existing API handlers preserved.

### Verified
- Production build passed.
- TypeScript project build passed.
- Unit tests: **383/383 passed**.
- Browser matrix passed at 280×653, 320×800, 375×812, 390×844, 430×932, 480×900, 844×390, 667×375, 768×1024, 1024×768, and 1280×900.
- No horizontal overflow or uncaught page errors in the tested matrix.
- Follow, Like, Save, Share, Gift, comments pagination/reply/submission, feed switching, Create sheet, image pagination, guest auth, safe-area simulation, and Light/Pink theme rendering verified.
- Evidence screenshots captured under `C:\Users\Bishal\AppData\Local\Temp\tiknp-feed-nav-reference`.

### Documented limitations
- No repost action was added because the user app has no supported repost endpoint or existing handler.
- Integrated comment likes remain display-only because no real reusable comment-like endpoint was found.
- Browser checks used deterministic mocked API fixtures; live authenticated backend and physical-device safe-area testing were not performed.
