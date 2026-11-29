# TikNP → TikTok Visual Redesign Progress

## Decisions
- **Palette**: TikTok exact — red `#FE2C55` primary, cyan `#25F4EE` secondary, near-black surfaces on `#0A0A0A`, pure black `#000000` media.
- **Fidelity**: TikTok-inspired (layout patterns, not pixel clone).
- **Rollout**: Foundation first, then page-by-page sweeps with approval checkpoints.

## Phase A — Foundation (Complete)
### tokens.css
- `--ds-accent`: `#F23868` → `#FE2C55`; hover `#DE2858` → `#E52D50`
- `--ds-accent-secondary`: `#FF6B91` → `#25F4EE` (cyan)
- `--ds-bg`: `#0B0C10` → `#0A0A0A`; `--ds-surface`: `#14161C` → `#161616`; elevated: `#1C1F27` → `#242424`
- Text: primary `#FFFFFF`, secondary `#B3B3B3`, muted `#7A7A7A` (neutral grays)
- Radii: 6/10/14 → 8/12/16 (TikTok rounded)

### Global color sweeps (3 passes, ~115 files touched)
| Old | New | Count |
|---|---|---|
| `#F23868` | `#FE2C55` | 310 |
| `#14161C` | `#161616` | 174 |
| `#1C1F27` | `#242424` | 150 |
| `#8B7CFF` | `#25F4EE` | 48 |
| `#FF6B91` | `#25F4EE` | 31 |
| `#DE2858` | `#E52D50` | 16 |
| `#9CA3B4` | `#A8A8A8` | 437 |
| `#292C35` | `#2E2E2E` | 311 |
| `#A7AAB5` | `#A8A8A8` | 61 |
| `#0B0C10` | `#0A0A0A` | 12 |
| pink rgba(255,49,93 / 255,38,120 / 255,37,120 / 255,45,117) | rgba(254,44,85) | 6 |
| `#ff315d` | `#FE2C55` | 2 |
| rgb triplets (242,56,104 / 139,124,255 / 255,107,145) | (254,44,85 / 37,244,238) | — |
| misc bluish grays (#191B20, #22242A, #A1A1AA, #AAB0BF, #71717A, #F8F8FA) | neutral grays | 45 |

Kept intentionally: `#E5484D` (error red), `#20B99A` (success), `#F5B942` (warning),
`#6C5CE7`/`#5F4CD6` (payment provider brands), `#ff6b4a`/`#b16cff`/`#5e7bff`
(Explore category tones), `#EA4335` (Google brand).

### Shared UI (components/ui.tsx)
- Button: primary/secondary/outline/danger now pill-shaped (`rounded-full`, px-5)
- FollowButton: pill shape
- VerifiedBadge: TikTok-style cyan seal SVG (was plain ✓ text)

### Verified: tsc ✓, vite build ✓ (4.90s)

## Phase B — Feed TikTok layout upgrade (Complete)
- Mobile action rail: removed circular border/background wrappers → borderless
  white icons with drop shadows (TikTok style), count labels 9px → 10px bold.
- Caption: hashtags cyan → bold white; font 10px → 11px with drop shadow.
- Sound line: pill → plain text row with music note icon (mobile + desktop).
- Progress bar: gradient cyan/red → thin 2.5px solid TikTok red on white/20 track.
- Video container: bluish `#10141b` → pure black; removed pink glow shadow.
- Fixed leftover bluish `#b7becd` → `#A8A8A8`.
- Verified: tsc ✓, vite build ✓ (4.58s).

## Phase C — Explore, Profile, Messages, Notifications (Complete)
### Messages
- Header: removed gradient icon box + gradient CTA → plain bold title + square red
  new-message icon button; refresh button borderless.
- Search: rounded-xl bordered → TikTok gray `rounded-full` pill (bg-white/[0.08]).
- Tabs: gradient → solid red active pill.
- Unread badge: pink→cyan gradient → solid TikTok red.
- Conversation menu: glass gradient → solid `#161616`.
### Notifications
- Type icons moved from row-right to TikTok-style avatar overlay badges
  (`#242424` circle, border `#2E2E2E`).
- Follow-back button: rounded-sm → pill.
### Profile
- **Re-migrated icons first** (file had been reverted to raw lucide — 20 icons).
- Removed cover photo (TikTok profiles have none; cover editing remains in EditProfile).
- Identity card → borderless TikTok layout (avatar + name + bio on plain background).
- Verified avatar badge: accent → cyan `#25F4EE` seal.
- Stats: 3 bordered cards → TikTok inline row (bold count + label, tappable).
### Explore
- Header: glass panel + glow blobs + icon box → utilitarian TikTok header
  (bold title + Trending pill, gray rounded-full search, borderless refresh).
- Category cards (74px glass cards) → TikTok pill chips (active = white bg/black text).
- Creator follow: cyan-red gradient → solid TikTok red pill.
- Removed unused ExploreIcon import.
- Verified: tsc ✓, vite build ✓ (5.48s).

## Phase D — Auth, Settings, Wallet, remaining sweep (Complete)
### AuthPanel (components/auth/AuthPanel.tsx)
- Migrated 11 lucide icons → AppIcon semantic components.
- TikTok wording: "Welcome back" → "Log in", "Create your account" → "Sign up";
  submit labels "Log in"/"Sign up".
- Inputs: bordered → TikTok gray filled (`surface-elevated`, transparent border,
  accent border on focus).
- Social buttons: rounded-md filled → rounded-full outlined pills.
### Global gradient flatten (9 files)
- All cyan→red brand gradients (Follow buttons, CTAs, badges in Feed, Messages,
  Studio, GiftCatalog, MessageRequests, WalletHeader, ConfirmDialog,
  GuestSignupInvitation, CRMCenter) → solid TikTok red `bg-[#FE2C55]`
  (+ `hover:bg-[#E52D50]`).
### Settings / Wallet
- Already fully token-driven from Phase A sweep; no layout changes required.
### Verified: tsc ✓, vite build ✓ (6.90s)

## STATUS: TikTok redesign complete (Phases A–D)
- Palette: TikTok exact (#FE2C55 / #25F4EE / near-black neutrals) app-wide.
- Layouts: Feed, Explore, Profile, Messages, Notifications upgraded to TikTok
  patterns; Auth upgraded; remaining pages inherit foundation.
- Remaining glassmorphism (69 usages) is confined to wallet/admin feature
  components and can be flattened in a future pass if desired.