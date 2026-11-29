# TikNP — Icon System Foundation Report

**Date:** 2026-11-21  
**Phase:** 2 — Centralized Icon Design System  
**Status:** ✅ Complete

---

## 1. Files Created

| File | Path | Description |
|------|------|-------------|
| **Icon Size Tokens** | `apps/user/src/components/icons/iconSizes.ts` | Centralized size tokens (xs..hero) + layout tokens |
| **Icon Registry** | `apps/user/src/components/icons/iconRegistry.ts` | Semantic icon mappings (5 categories, 100+ icons) |
| **AppIcon Component** | `apps/user/src/components/icons/AppIcon.tsx` | Strongly-typed wrapper with size, color, stroke, a11y |
| **Index Exports** | `apps/user/src/components/icons/index.ts` | Public API with 150+ pre-created icon components |
| **Icon CSS System** | `apps/user/src/styles/icon-system.css` | CSS variables for colors, strokes, transitions, utilities |

---

## 2. Files Modified

| File | Changes |
|------|---------|
| `apps/user/src/design-system/tokens.css` | Fixed accent to TikNP pink (`#F23868`), updated surfaces, text, borders, success/warning/error to match actual app palette |
| `apps/user/src/index.css` | Added `@import "./styles/icon-system.css"`; updated legacy token aliases |
| `apps/user/src/design-system/base.css` | No changes (already using design tokens) |

---

## 3. Final Icon Size Tokens

```typescript
// iconSizes.ts
export const iconSize = {
  xs: 12,      // Tiny inline indicators
  sm: 14,      // Compact metadata
  md: 16,      // Dense controls
  base: 18,    // Standard interface icons
  lg: 20,      // Main navigation & actions
  xl: 24,      // Prominent actions
  '2xl': 28,   // Large feature icons
  '3xl': 32,   // Empty states & illustrations
  hero: 40,    // Large decorative feature icons
} as const;

export const iconLayout = {
  navIconContainer: 24,        // Sidebar nav icon wrapper
  navIconGap: 12,              // Icon-to-label gap
  iconButtonMin: 40,           // Standard icon button
  touchTargetMin: 44,          // Accessibility minimum
  largeInteractionButton: 56,  // Post interaction buttons
} as const;
```

---

## 4. Final Color Tokens (CSS Variables)

```css
/* icon-system.css */
:root {
  --icon-color-primary: var(--ds-text-primary);     /* #F8F9FC */
  --icon-color-secondary: var(--ds-text-secondary); /* #B8C0D0 */
  --icon-color-muted: var(--ds-text-muted);         /* #747986 */
  --icon-color-accent: var(--ds-accent);            /* #F23868 */
  --icon-color-accent-hover: var(--ds-accent-hover);/* #DE2858 */
  --icon-color-active: var(--ds-accent);            /* #F23868 */
  --icon-color-success: var(--ds-success);          /* #20B99A */
  --icon-color-warning: var(--ds-warning);          /* #F5B942 */
  --icon-color-error: var(--ds-error);              /* #E5484D */
  --icon-color-disabled: var(--ds-text-muted);      /* #747986 */
  --icon-color-hover: var(--ds-text-primary);
  --icon-color-focus: var(--ds-accent);
}
```

---

## 5. Registry Icon Mappings

**Categories (5):**

| Category | Count | Examples |
|----------|-------|----------|
| `navigation` | 18 | home, explore, profile, live, messages, notifications, create, wallet, saved, search, more, help, coins, settings, friends, logout, menu, back, forward, close |
| `interactions` | 11 | like, comment, share, save, volume, mute, play, pause, fullscreen, music, follow |
| `content` | 13 | video, image, upload, camera, cameraOff, play, pause, duration, trending, hashtag, verified, externalLink, edit, download |
| `wallet` | 18 | wallet, coins, coin, balance, earnings, gift, payment, receipt, history, withdraw, deposit, shield, sparkles, mountain, banknote, building, phone, history |
| `live` | 50+ | live, viewer, connection, disconnected, recording, camera, cameraOff, mic, micOff, screen, settings, server, signal, stats, analytics, activity, refresh, alert, error, info, play, stop, maximize, volume, mute, chat, send, sparkles, flame, gaming, music, entertainment, education, lifestyle, travel, food, sports, clock, schedule, users, badge, link, externalLink, copy, check, checkCheck, close, chevronDown, chevronRight, chevronLeft, arrowLeft, arrowRight, arrowUp, arrowDown, loader, more, menu, sun, moon, star, starHalf, thumbsUp, thumbsDown, flag, message, zap |
| `forms` | 100+ | search, close, eye, eyeOff, calendar, mail, lock, user, key, globe, info, warning, error, success, chevronDown, chevronRight, chevronLeft, upload, image, video, music, play, pause, volume, mute, download, externalLink, copy, edit, delete, check, x, plus, minus, more, settings, shield, shieldCheck, star, starHalf, heart, bookmark, tag, filter, sort, grid, list, layoutList, calendarRange, clock, timer, alarm, stopwatch, hourglass, refresh, rotate, expand, minimize, fullscreen, sun, moon, palette, layers, scan, qrCode, barcode, badge, verified, shield, users, userPlus, userMinus, userCheck, userX, userCircle, usersRound, group, team, crowd, audience, viewers, followers, following, friends, contacts, network, connections, link, unlink, chain, chainBroken, lock, unlock, key, password, fingerprint, faceId, touchId, passkey, hardwareKey, security, privacy, twoFactor, backup, sync, cloud, cloudUpload, cloudDownload, cloudOff, server, database, hardDrive, cpu, memory, network, wifi, wifiOff, signal, bluetooth, usb, hdmi, printer, scanner, camera, video, microphone, headphones, speaker, volume, mute, ear, eye, eyeOff, scan, qr, barcode, tag, bookmark, heart, star, award, trophy, medal, crown, gem, diamond, coin, coins, wallet, creditCard, banknote, receipt, invoice, calculator, percent, pieChart, barChart, trendingUp, trendingDown, activity, pulse, heartPulse, monitor, smartphone, tablet, laptop, desktop, server, database, hardDrive, cpu, memory, network, wifi, wifiOff, signal, bluetooth, usb, hdmi, printer, scanner |
| `status` | 25 | loading, success, error, warning, info, online, offline, busy, away, dnd, recording, streaming, live, ended, paused, playing, buffering, connecting, disconnected, reconnecting, failed, verified, unverified, pending, approved, rejected, cancelled, completed, inProgress, queued, processing, uploading, downloading, syncing, backedUp, notBackedUp, encrypted, decrypted, secure, insecure, private, public, protected |

---

## 6. AppIcon Component API

```tsx
import { AppIcon } from '@/components/icons';

// Basic usage with semantic name
<AppIcon category="navigation" name="home" size="lg" />

// With color variant
<AppIcon category="interactions" name="heart" size="xl" color="accent" />
<AppIcon category="status" name="success" color="success" />

// Custom size (number)
<AppIcon category="navigation" name="search" size={20} />

// Custom stroke width
<AppIcon category="navigation" name="home" size="lg" strokeWidth={2.4} />

// Accessibility
<AppIcon category="navigation" name="menu" size="lg" aria-label="Open menu" />
<AppIcon category="navigation" name="home" size="lg" aria-hidden={true} />

// Pre-created semantic components (recommended)
import { NavIcon, LikeIcon, LiveMainIcon, FormSearchIcon, StatusSuccessIcon } from '@/components/icons';

<NavIcon size="lg" />
<LikeIcon size="xl" color="accent" />
<LiveMainIcon size="base" color="active" />
<FormSearchIcon size="base" color="muted" />
<StatusSuccessIcon size="lg" />
```

**Props:**
| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `category` | `IconCategory` | required | Registry category |
| `name` | `IconName<C>` | required | Icon name within category |
| `size` | `IconSizeToken \| number` | `'base'` | Size token or custom px |
| `color` | `IconColor` | `'primary'` | Semantic color variant |
| `strokeWidth` | `number \| string` | `2` | SVG stroke width |
| `className` | `string` | `''` | Additional CSS classes |
| `aria-label` | `string` | undefined | Accessible label |
| `aria-hidden` | `boolean` | `false` | Hide from screen readers |
| `...props` | `SVGProps<SVGSVGElement>` | — | Forwarded to SVG element |

**IconColor values:** `'primary' \| 'secondary' \| 'muted' \| 'accent' \| 'active' \| 'success' \| 'warning' \| 'error' \| 'disabled' \| 'inherit'`

---

## 7. CSS Import Location

- **Global import:** `apps/user/src/index.css` line 5
- **Loaded once:** Via `main.tsx` → `import './index.css'`
- **No duplicate imports** in component files

---

## 8. Verification Results

| Check | Result | Details |
|-------|--------|---------|
| **TypeScript** | ✅ Pass | `npx tsc --noEmit` — no errors |
| **Production Build** | ✅ Pass | `npx vite build` — 5.01s, 2311 modules |
| **Tests** | ✅ Pass | `node --test test/feed-utils.test.ts` — 5/5 pass |
| **Circular Imports** | ✅ None | Verified import graph |
| **Duplicate Tokens** | ✅ None | Single source in tokens.css |
| **Tree-shaking** | ✅ Preserved | Lucide icons imported individually |
| **Existing Pages** | ✅ Render | No migrations performed |

---

## 9. Existing Icon Instances

**NOT MIGRATED** (per Phase 2 scope restrictions):

- 98 files still use direct `lucide-react` imports
- 300+ icon instances unchanged
- All existing components continue working
- Migration planned for Phase 3+

---

## 10. Unresolved Issues / Notes

| Item | Status | Notes |
|------|--------|-------|
| Admin app (`apps/admin`) | Not updated | Uses same `lucide-react`; will align in future phase |
| Sidebar CSS (`sidebar.css`) | Uses hardcoded colors | References `--tn-pink` etc.; will migrate to design tokens in Phase 3 |
| Wallet CSS (`wallet.css`) | Uses hardcoded colors | Same as above |
| Auth CSS (`auth.css`) | Uses hardcoded colors | Same as above |
| Light mode tokens | Minimal | Only basic overrides in tokens.css; may need expansion |

---

## 11. Next Phase Readiness

The foundation is ready for systematic migration:

1. **Phase 3.1** — Sidebar & Navigation (`Shell.tsx`)
2. **Phase 3.2** — Header & Search (`Search.tsx`, `Shell.tsx`)
3. **Phase 3.3** — Video Interactions (`PostInteractions.tsx`, `CinematicVideoCard.tsx`)
4. **Phase 3.4** — Forms & Inputs (`AuthPanel.tsx`, `VideoPreview.tsx`, etc.)
5. **Phase 3.5** — Wallet (`Wallet.tsx`, wallet components)
6. **Phase 3.6** — LIVE (`LiveRoomPage.tsx`, `LiveDiscoveryPage.tsx`, `LiveCreatorStudioPage.tsx`)
7. **Phase 3.7** — Settings, Upload, Auth, remaining

Each phase will use `AppIcon` with semantic names and size/color tokens.

---

**Approval Required:** Ready for Phase 3 migration to begin.