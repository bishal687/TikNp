# TikNP Desktop Layout Redesign — Report

Scope: shared sidebar/shell, For You (Feed), and Profile desktop layouts, restyled to match the TikTok desktop reference per the provided spec. No backend, routing, API, or business-logic changes. No other pages redesigned.

Palette (spec Section 8): accent `#F23868`, accent-hover `#DE2858`, accent-secondary `#FF6B91`, bg `#0B0C10`, surface `#14161C`, elevated `#1C1F27`; text `#F8F9FC` / `#B8C0D0` / `#747986`. Radii kept at the externally-set 4 / 8 / 12.

## Step 1 — Inspection (completed)
- Entry: `src/main.tsx` → `src/app/App.tsx` (routes). Confirmed routes used by the shell: `/` (For You), `/following`, `/explore`, `/followers/:id?` (Friends), `/live`, `/inbox` (Messages), `/notifications` (Activity), `/upload`, `/profile`, `/help`, `/wallet/recharge`.
- No `/short-dramas` route exists → omitted from nav rather than inventing a broken route (per spec).
- Shell read in full; leftover raw `import { Plus } from 'lucide-react'` found at line 9 and removed.
- Profile had only a `Videos` tab; avatar was 104px.

## Step 2 — Shared sidebar / shell (`src/components/Shell.tsx`)
- Removed the last raw lucide import; mobile create button now uses `CreateIcon`.
- Width: expanded 240px → **260px**; compact stays **80px**.
- Brand section: logo/wordmark (`Logo`) is now a link to home; a separate collapse-toggle button (`BackIcon`, rotates 180° when collapsed) sits beside it.
- Search: 44px pill (`h-11`).
- Nav reordered/relabelled to spec: **For You, Explore, Following, Friends, LIVE, Messages, Activity, Upload, Profile, More**. Wallet removed from the primary list (still present in the account menu). `secondaryNav` removed; **More** folded into the primary nav after a divider, and now works in both collapsed and expanded modes.
- Active state: pink icon + pink label + `accent-muted` background; row height raised to ~44px (`py-3`).
- Collapsed mode: icons centered with native `title` tooltips; following-account avatars shown.
- Following accounts: internal scroll (`max-h-[280px] overflow-y-auto`), all accounts rendered (removed the 8-item cap).
- Quick actions: **Get Coins** + **Get App** (PWA `beforeinstallprompt` with `/help` fallback). Account menu unchanged.

## Step 3 — For You desktop canvas (`src/pages/Feed.tsx`)
- Desktop (xl+) restructured into a single rounded canvas: `calc(100vh-36px)`, radius **18px**, `bg-black/60`, border, shadow; centered 9:16 video with `object-contain` and dark side space.
- Right action rail (avatar + follow, like, comment, bookmark, share) now overlaid **inside** the canvas, vertically centered.
- Up/down navigation moved to a dedicated control at the canvas bottom-right.
- Creator info (avatar, name, verified, follow, caption, hashtags, sound) overlaid **lower-left** of the canvas.
- Bottom playback bar (progress, time, play/pause, auto-scroll, speed, volume, more) moved **inside** the canvas; removed the old standalone bar.
- Following/For You tabs, view pill, more button, mobile action rail, and mobile creator caption preserved (mobile/tablet unchanged; `xl:hidden` / `xl:` overrides).
- Suggestions sidebar retained (unchanged); canvas capped at `max-w-[1080px]` so it fits beside the 300px sidebar within the 1500px wrapper.

## Step 4 — Profile desktop (`src/pages/Profile.tsx`)
- Avatar enlarged: 104px (mobile) / **176px** (desktop) via responsive wrappers.
- Header remains a horizontal TikTok-style row on `sm+` (avatar left; name, username, bio, meta, stats, actions).
- Tabs: **Videos / Liked** with pink active indicator.
- Liked tab renders a private **lock state** (owner: "Only you can see…", others: "This user's liked videos are private."). No liked-feed API is called (backend untouched).

## Step 5 — Verification
- `npm run build` (`tsc -b && vite build`) → succeeds (7.2s; only the pre-existing >500 kB chunk-size advisory).
- `tsc -b --force` → 0 errors.
- `npm test` (`node --test test/feed-utils.test.ts`) → 5/5 passing.
- Responsive breakpoints reviewed: sidebar `md`+, mobile bottom nav `md:hidden`; Feed canvas mobile full → `md` 9:16 → `xl` canvas; Profile header `sm`+ row, avatar 104/176.

## Type-error cleanup (build unblocking)
The earlier `npx tsc --noEmit` was a no-op (solution-style tsconfig with project references), so real type errors had accumulated. `tsc -b` surfaced 86 errors; all were fixed:
- `AppIcon.tsx`: `aria-hidden` prop widened to `boolean | 'true' | 'false'` (fixed 9 `aria-hidden="true"` call sites in AuthPanel/Notifications/Wallet).
- `iconRegistry.ts`: added missing `interactions.stats/activity` and `forms.hdmi/camera/microphone/headphones/speaker/volume2/mute2` keys (fixed 9 AppIcon `createIcon` errors); removed 10 unused lucide imports.
- Admin center pages (AiOps/Business/Database/Legal/NepalMarket/Procurement/ReleaseOps/Sre/Support): replaced leftover bare lucide names (Bot, Server, Activity, AlertTriangle, Users, etc.) with the already-imported registry icons — this also cleared the "unused import" errors and fixed runtime `ReferenceError`s.
- `PaymentResult.tsx`: `IconMap` now uses registry icons; type changed to `Record<ResultStatus, typeof FormClockIcon>`.
- `Profile.tsx`: `icon: Play` → `PlayIcon`; imported `FormCheckIcon` (both were real runtime bugs — undefined components).
- `Help.tsx`: `useState<TicketIcon[]>` → `useState<Ticket[]>`.
- `Shell.tsx`: restored the sidebar search (below brand, 44px pill, collapsed button) that had gone missing.

## Files touched
- `apps/user/src/components/Shell.tsx`
- `apps/user/src/pages/Feed.tsx`
- `apps/user/src/pages/Profile.tsx`
- `apps/user/src/components/icons/AppIcon.tsx`, `iconRegistry.ts`
- `apps/user/src/pages/{AiOpsCenter,BusinessOpsCenter,DatabaseCenter,LegalOpsCenter,NepalMarketCenter,ProcurementCenter,ReleaseOpsCenter,SreCenter,SupportCenter,PaymentResult,Help}.tsx`
- `apps/user/package.json` (added `test` script)

## Known limitations / deviations
- Get App uses the PWA install prompt when available, otherwise falls back to `/help` (no dedicated route invented).
- Following-mode Feed shows the sticky "Following" header above the canvas, so `calc(100vh-36px)` can slightly exceed the viewport and rely on the main scroll area there (For You is the primary target).
- Liked videos show a privacy lock state only; no liked-videos listing (would require a new backend endpoint).
- 69 legacy glassmorphism usages remain in wallet/admin feature components (out of scope).