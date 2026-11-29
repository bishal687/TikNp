# TikNP Design System (Consolidated)

> **Authority:** this is the consolidated, authoritative design-system reference for TikNP.
> It merges the theme, element-color, per-page, typography, icon and component sources into one
> document. Where a source document and the code disagree, **the code wins** and the source is
> stale (see the accent-colour conflict in §2.4 — explicitly **NOT fully reconciled**).
> **Design ≠ implemented:** a behaviour described here is only "implemented" where a source file
> was cited at consolidation (2026-11-27). No status has been upgraded during consolidation.
>
> **Siblings:** [`DESIGN_SYSTEM.md`](./DESIGN_SYSTEM.md) (this doc) ·
> [`DESIGN_AUDIT.md`](./DESIGN_AUDIT.md) ·
> [`PAGE_DESIGN_SPECS.md`](./PAGE_DESIGN_SPECS.md) ·
> [`DESIGN_HISTORY.md`](./DESIGN_HISTORY.md) ·
> feature docs: [`../features/AUTHENTICATION.md`](../features/AUTHENTICATION.md),
> [`../features/USER_PROFILES.md`](../features/USER_PROFILES.md).

## Table of contents

1. [Scope & ground truth](#1-scope--ground-truth)
2. [Token system (`--ds-*`)](#2-token-system---ds-)
3. [Themes (5) + persistence + flash prevention](#3-themes-5--persistence--flash-prevention)
4. [Typography (`--step-*`)](#4-typography---step-)
5. [Component spec (30) + primitives (`ui.tsx`)](#5-component-spec-30--primitives-uix)
6. [Icon system](#6-icon-system)
7. [Element colour customisation (`--tint-*`)](#7-element-colour-customisation---tint-)
8. [Per-page design (radius / density)](#8-per-page-design-radius--density)
9. [Responsive (320–1920)](#9-responsive-3201920)
10. [Glass vs minimalist tension](#10-glass-vs-minimalist-tension)
11. [Current status vs planned](#11-current-status-vs-planned)

---

## 1. Scope & ground truth

| Item | Value | Provenance |
|---|---|---|
| Applications | `apps/user` (consumer/creator) + `apps/admin` (staff console) | `docs/design/README.md` |
| User routes | **71** (ROUTES.md) / **73** (audit 2026-11-21) / **78** `<Route path=` occurrences at consolidation | NOT reconciled — see `DESIGN_AUDIT.md` App. C |
| Admin routes | **13** mounted destinations (16 `<Route>` entries) | `ROUTES.md`, `APPS_ADMIN.md` |
| Styling | Tailwind **v4** via `@tailwindcss/vite` (no `tailwind.config.*`, no `darkMode` key) | `TIKNP_GLOBAL_THEME_SYSTEM.md` §8 |
| Token layer | `apps/user/src/design-system/tokens.css` (**765 lines** at consolidation; audit said 143) | source inspection 2026-11-27 |
| Token import | `apps/user/src/index.css` imports `tokens.css`; **`apps/admin` does NOT** | `TOKENS.md`, `APPS_ADMIN.md` |
| Consolidation date | 2026-11-27 | this document |

> **Design languages:** two coexist — a **minimalist** language (`COMPONENT_DESIGN_SPEC.md`:
> solid surfaces, no gradients/glows/glass) and a **glass** language (wallet, sidebar, auth,
> profile). See §10.

---

## 2. Token system (`--ds-*`)

### 2.1 Two naming layers

- `--ds-*` — full design-token namespace, the **source of truth** (`tokens.css`).
- shadcn-style semantic aliases (`--background`, `--foreground`, `--primary`, `--card`,
  `--muted`, `--border`, `--input`, `--ring`, `--overlay`, …) mapped to `--ds-*` and exposed to
  Tailwind via `@theme inline` in `index.css`.

### 2.2 Token families (all defined in `tokens.css`)

`--ds-bg*`, `--ds-surface*`, `--ds-glass*`, `--ds-card*`, `--ds-border*`, `--ds-input`,
`--ds-text-*`, `--ds-accent*`, `--ds-shadow*`, `--ds-success/warning/error/info` (+ `-muted`),
`--ds-khalti`, `--ds-imepay`, `--ds-radius-*`, `--ds-space-*`, `--ds-density`,
`--ds-section-gap`, `--ds-card-pad`, plus theme-independent media tokens
(`--ds-media-bg`, `--ds-on-media*`, `--ds-scrim-*`, `--ds-text-shadow-media`).

### 2.3 Source-of-truth values (verified 2026-11-27)

| Token | Light `:root` (line 26+) | Dark `html[data-theme="dark"]` (line 294+) | Pink `html[data-theme="pink"]` (line 450+) |
|---|---|---|---|
| `--ds-bg` | `#FFF7F9` | `#0A0A0A` | `#FDF8F1` (cream) |
| `--ds-text-primary` | `#24161D` | near-white | warm brown |
| `--ds-accent` | **`#E86A92`** (line 50) | **`#E86A92`** (line 339) | **`#C08A5E`** (line 495) |
| `--ds-accent-hover` | `#D45079` | `#D45079` | golden hover |

> The file header states the model: `:root` = **LIGHT** palette, `data-theme="dark"` and
> `data-theme="pink"` override. This **contradicts** `TIKNP_GLOBAL_THEME_SYSTEM.md` §3, which
> says "`:root` defines the DARK palette". The source is authoritative: **`:root` = light.**

### 2.4 ⚠️ Accent-colour conflict — **NOT VERIFIED / NOT reconciled**

Three candidate accent values appear across the documentation; **none of them is the current
token value**. Source inspection (2026-11-27) resolves the *token* but not the *documentation*.

| Candidate | Where it appears | In `tokens.css`? |
|---|---|---|
| `#3B82F6` (blue) | `TOKENS.md:15`, `COMPONENT_DESIGN_SPEC.md:12`, `ICON_AUDIT_REPORT.md` §8.1 | **No** |
| `#F23868` (pink) | `TIKTOK_REDESIGN_PROGRESS`, `TIKNP_DESKTOP_LAYOUT_REDESIGN_REPORT`, `PROFILE_*`, `HOME_PAGE_SIDEBAR_STYLE_AUDIT`, `color-customizer.ts` preset, `everest-hero.svg`, a `.bak` | **No** (preset/asset only) |
| `#FE2C55` (TikTok red) | `TIKTOK_REDESIGN_PROGRESS.md` only | **No** |
| **`#E86A92`** (dusty rose) | `tokens.css:50` (light), `:339` (dark) | **Yes — current `--ds-accent`** |
| **`#C08A5E`** (golden rose) | `tokens.css:495` (pink theme) | **Yes — pink accent** |

**Conclusion:** the live token is `#E86A92` (light/dark) and `#C08A5E` (pink). The three
candidate hexes are stale doc/preset/asset values. Because the presets, an SVG asset and several
docs still carry `#F23868`, **treat any accent hex quoted outside `tokens.css` as NOT VERIFIED**
until presets/assets/docs are reconciled. Do not "fix" the token to a candidate value.

### 2.5 Media tokens (theme-independent)

Media is content and is never recoloured: `--ds-media-bg` (`#000`), `--ds-on-media`,
`--ds-on-media-secondary/muted`, `--ds-scrim-top/bottom`, `--ds-text-shadow-media`. Over-media
text and scrims use these so video/LIVE/uploaded media look identical in every theme.

---

## 3. Themes (5) + persistence + flash prevention

### 3.1 The five preference modes

| Preference | Meaning | Default? |
|---|---|---|
| **Dark** | Premium dark glassmorphism | |
| **Light** | Clean light (pure white / blush) | |
| **Pink** | Golden-rose light palette (`#C08A5E`) | |
| **Black** | Pure-black OLED (`#000000`) | |
| **System** | Follows OS `prefers-color-scheme`, live | ✅ |

`ThemePreference = 'dark'|'light'|'pink'|'black'|'system'`;
`ResolvedTheme = 'dark'|'light'|'pink'|'black'`. Applied as
`<html data-theme="dark|light|pink|black">`.

> **Doc drift:** `THEME_UPGRADE_GUIDE.md` and `PAGE_UPGRADE_CHECKLIST.md` describe only **three**
> themes (light/dark/pink "golden") and set "default theme = golden (pink)". The 5-mode model
> (incl. black/system, default = system) is from `TIKNP_GLOBAL_THEME_SYSTEM.md`. The source
> `tokens.css` defines `light`/`dark`/`pink` blocks; **black/system are NOT present as separate
> `data-theme` blocks in `tokens.css`** — treat black/system as **NOT VERIFIED in CSS**.

### 3.2 Architecture

```
lib/theme.ts                 types, storage, OS query, resolution, applyResolvedTheme, themeInitScriptSource
contexts/ThemeContext.tsx    ThemeProvider + useTheme (theme, resolvedTheme, setTheme, toggleTheme, isDark/isLight/isSystem)
components/ThemeSelector.tsx role="radiogroup" + role="radio", arrow/Home/End keys, iconOnly variant
index.html                   inline anti-flash init script (before paint)
main.tsx                     <ThemeProvider> outermost (outside <AuthProvider>)
```

Provider nesting: `BrowserRouter → ThemeProvider → AuthProvider → AuthModalProvider →
SidebarDataProvider → GuestProvider → App`. Theme is intentionally outside auth so it never
resets on login/logout.

### 3.3 Persistence

- Key `tiknp_theme` in `localStorage`; values `dark|light|system`; invalid/missing → `system`.
- Separate from auth storage (`tiknp_access_token`, `tiknp_user`) so it survives login/logout.
- Device-local only: the backend has **no** appearance field (`backend/src/users/*`). Cross-device
  sync is **not implemented** (would need an `appearance` JSON column + `PATCH
  /users/me/preferences`).

### 3.4 Flash prevention

`index.html` runs a tiny inline script in `<head>` that reads `tiknp_theme`, resolves `system`
against the OS, and writes `<html data-theme>` + `<meta name="color-scheme">` +
`<meta name="theme-color">` **before first paint**. The same logic lives in
`lib/theme.ts` (`themeInitScriptSource`) so it cannot drift. Vite SPA → no hydration mismatch.
A transient `data-theme-transitioning` attribute gates a ~320 ms cross-fade; initial paint never
animates; `prefers-reduced-motion` disables it.

---

## 4. Typography (`--step-*`)

Font **Inter** (400/500/600/700/800/900); stack
`'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`.

| Token | Size | Weight | Use |
|---|---|---|---|
| `--step-display` | `clamp(2rem, 5.5vw, 3.25rem)` | 800 | Display headings |
| `--step-h1` | `clamp(1.75rem, 3.5vw, 2.5rem)` | 800 | Page titles |
| `--step-h2` | `clamp(1.5rem, 2.8vw, 2rem)` | 700 | Section headings |
| `--step-h3` | `clamp(1.25rem, 2.2vw, 1.625rem)` | 700 | Card headings |
| `--step-h4` | `clamp(1.125rem, 1.8vw, 1.375rem)` | 600 | Subsection headings |
| `--step-body` | `1rem` | 400 | Body |
| `--step-body-sm` | `0.9375rem` | 400 | Secondary body |
| `--step-small` | `0.875rem` | 400 | Supporting text |
| `--step-xs` | `0.8125rem` | 500 | Metadata |
| `--step-xxs` | `0.75rem` | 600 | Captions |
| `--step-micro` | `0.6875rem` | 700 | Micro labels |

Utility classes: `.tn-display`/`.tn-display-gradient`, `.tn-h1`…`.tn-h4`, `.tn-body`/`-sm`,
`.tn-secondary`, `.tn-muted`, `.tn-meta`, `.tn-micro`, `.tn-label`, `.tn-emphasis`,
`.tn-nums`/`.tn-stat`, `.tn-btn-text`, `.tn-nav-label`, `.tn-section-divider`.

> **Count NOT reconciled:** this upgrade lists **11** steps (display…micro). `TOKENS.md`
> (minimalist) lists **7** steps and no `xs/xxs/micro`. The task brief's "12-step" is not matched
> by either source — treat the exact count as **NOT VERIFIED**. Text-colour tokens in the
> typography doc (`--color-text-*`, `--color-brand #F23868`) are a **separate** legacy set, not
> `--ds-*`.

---

## 5. Component spec (30) + primitives (`ui.tsx`)

### 5.1 Minimalist rules (`COMPONENT_DESIGN_SPEC.md`)

Single accent (`--ds-accent`); solid surfaces (`.surface`/`.surface-elevated`, no
`backdrop-filter`); 2 shadow levels; no gradients/glows/animated borders/shimmer/float/pulse;
3 radii (sm 6 / md 10 / lg 14); 7-step type; 3 transition speeds; `prefers-reduced-motion`
respected. "Do not use" list bans `bg-gradient-*`, `backdrop-blur`, glow shadows,
`rounded-xl/2xl/full` (except pills), `text-white/50`, `border-white/10`, hardcoded
`#9CA3B4`/`#F23868`/`#8B7CFF`, `glass-*`, `stat-card`/`video-card`.

### 5.2 The 30 specified components

Button, IconButton, Input/Textarea, Card/Surface, Badge, Avatar, Tabs, Dialog, Toast, Spinner,
Progress, Toggle, Tooltip, SearchInput, Select, Checkbox/Radio, Divider, Table, Dropdown/Popover,
EmptyState, SectionHeader, SectionCard, StatCard, FollowButton, FollowListItem, Logo,
Navigation (Shell), Modal, Form Field Group, Pagination. Implementation checklist in the source:
most ✅ in `ui.tsx`; Divider / Form Field Group pending; Navigation / Modal partial (legacy).

### 5.3 Primitives — `components/ui.tsx`

Single primitive layer, imported as `import { X } from './ui'`. **26 exports** per
`COMPONENTS.md` (verified 2026-11-21); **39 `export` lines at consolidation** (may include type
exports) — count **NOT reconciled**. `IconButton` requires `label`; `Dialog` claims a focus trap
in `COMPONENTS.md` but the root `DESIGN_AUDIT.md` finds **no** `role`/`aria-modal`/trap/restore —
treat Dialog a11y as **CONFLICTING / NOT VERIFIED**. Orphaned `components/ui/{Button,Card,Input}.tsx`
have **0 importers** and should be removed.

---

## 6. Icon system

Phase-2 foundation (`ICON_SYSTEM_FOUNDATION_REPORT.md`, 2026-11-21) created:

| File | Role |
|---|---|
| `components/icons/iconSizes.ts` | `iconSize` tokens `xs 12 … hero 40` + `iconLayout` (navIconContainer 24, touchTargetMin 44, …) |
| `components/icons/iconRegistry.ts` | Semantic mappings, 5 categories (navigation, interactions, content, wallet, live, forms, status) |
| `components/icons/AppIcon.tsx` | Typed wrapper: `category`, `name`, `size` (token|number), `color`, `strokeWidth`, a11y |
| `components/icons/index.ts` | 150+ pre-created icon components (e.g. `NavIcon`, `LikeIcon`, `StatusSuccessIcon`) |
| `styles/icon-system.css` | `--icon-color-*` variables + utilities |

`IconColor = 'primary'|'secondary'|'muted'|'accent'|'active'|'success'|'warning'|'error'|'disabled'|'inherit'`.
CSS: `--icon-color-primary/secondary/muted/accent/accent-hover/active/success/warning/error/
disabled/hover/focus`, mapped to `--ds-*`.

**Migration status (`ICON_VISUAL_UPGRADE_PROGRESS.md`):** Phases 3.1–3.9 complete — **zero
`lucide-react` imports remain in `apps/user/src/pages/**`**. Component-level imports remain in
`ui.tsx`, `features/auth/*`, `features/upload/*`, `features/wallet/**`, `features/live/**`
(Phase 3.10 optional, "awaiting approval"). `apps/admin` **not** migrated (still `lucide-react`).

---

## 7. Element colour customisation (`--tint-*`)

Lets a user recolour individual elements per palette target with live preview, presets,
JSON import/export, persistence and contrast checks. Builds on the global theme.

- **Palette targets:** `dark`, `light`, `system-dark`, `system-light`
  (`resolveActiveTarget(mode, resolved)`).
- **Catalog:** `src/lib/color-tokens.ts` — **10 categories, ~90 tokens**, each `--tint-*` css var
  + dark/light defaults referencing `--ds-*` (brand, buttons, social, navigation, surfaces,
  inputs, typography, badges, media, advanced).
- **Engine:** `src/lib/color-customizer.ts` — `validateColor` (strict allowlist; blocks
  `;{}<>`, `url()`, `expression()`, `@import`, `var(--`, `!important`), `parseColor`,
  `contrastRatio`, `computeContrastWarnings`, `applyOverridesToDom`, `presetOverrides`,
  `parseImportConfig`, `serializeConfig`.
- **State:** `ThemeContext` applies the active target's overrides as inline `--tint-*` on `<html>`
  (one write recolours every consumer, no re-render).
- **Presets:** `tiknp` (Signature Pink), `ocean`, `emerald`, `violet`, `sunset`, `mono`.
- **Persistence:** `tiknp_theme_customization` (config JSON) + `tiknp_theme_preset` (active id).
- **Import/export:** `{ version, app:"tiknp", kind:"theme-customization", exportedAt, preset, config }`;
  raw config also accepted; invalid entries skipped, never rejected wholesale.
- **Backend sync:** **NOT implemented** (device-local). Recommended non-binding: a single
  `appearance` JSONB column + DTO validation.
- **Tests:** `test/theme-customization.test.ts` (~30) + `test/page-design.test.ts` (~15); full
  suite reported **77 pass** at time of the element audit.

---

## 8. Per-page design (radius / density)

`src/lib/page-design.ts` — per-page, per-theme visual overrides applied live.

- **PageDesign:** `{ colors, radius, density }`; store `{ [themeKey]: { [pageId]: PageDesign } }`.
- **Radius modes:** `sharp` (sm 4 / md 0 / lg 0), `soft` (6/10/14, default), `round`
  (10/16/22, pill/full 999). Pill/circle controls always stay round.
- **Density modes:** `compact` (`--ds-density 0.9`, card pad 12, section gap 18), `comfy`
  (1, 18, 28 — default), `relaxed` (1.12, 24, 38).
- **Pages:** **15** fixed page ids; `pageIdForPath()` maps routes (unknown → `home`).
- **Live preview:** `Shell.tsx` renders `<main data-page>`; `ThemeContext` applies/clears inline
  vars on route change.
- **Editor:** `/settings/appearance/pages` (`PageDesignSettings.tsx`).
- **Persistence:** `localStorage` key `tiknp_page_design`; JSON import/export. Local-only.
- **Limits:** local only; 3 radius modes; fixed 15-page list; no inheritance/cascade.

---

## 9. Responsive (320–1920)

- **Breakpoints considered:** 320, 375, 430, 768, 1024, 1280, 1440, 1920 px.
- **Shell:** sidebar `md+` (768), mobile bottom nav `< md`; `sidebar.css` enforces
  `.tn-sidebar{display:none}` base and `@media(min-width:768px){ .tn-sidebar{display:flex}
  .tn-mobile-nav,…{display:none!important} }` (responsive bugfix).
- **Wallet:** `overflow-x-hidden`, safe-area padding, `pb-24` for fixed bottom nav; balance grid
  1/2/3-col at 640/720/1100; hero 2-col ≥900; dashboard 2-col ≥980.
- **Typography:** all headings `clamp()`; reduced sizes 320–480.
- **Known gaps (from audit):** shared `Tabs` no horizontal scroll (8–21 tabs clip at 375);
  tables in `overflow-hidden`; hover-only controls; `profile-video-grid` fixed 3-col; EditProfile
  actions scroll away; LiveRoom fixed 520px chat at 375. See `DESIGN_AUDIT.md` §4.6.

---

## 10. Glass vs minimalist tension

Two design languages coexist and are **not unified**:

| Language | Where | Traits |
|---|---|---|
| **Minimalist** | `COMPONENT_DESIGN_SPEC.md`, `TOKENS.md`, `ui.tsx` | solid surfaces, 2 shadows, no gradients/glows/glass |
| **Glass** | wallet (`styles/wallet.css`), sidebar (`styles/sidebar.css`), auth (`tnl-*`), profile | `backdrop-filter`, gradients, glows, ambient orbs, animated borders |

The root `DESIGN_AUDIT.md` records **69 glassmorphism usages** remaining in wallet/admin feature
components; `TIKTOK_REDESIGN_PROGRESS.md` and `TIKNP_DESKTOP_LAYOUT_REDESIGN_REPORT.md` both note
this residue. A design change in one language does **not** propagate to the other. Treat any
"unified look" claim as **NOT achieved**.

---

## 11. Current status vs planned

| Area | Current status (source-cited) | Planned / not done |
|---|---|---|
| Token layer | `tokens.css` 765 lines, 5-theme blocks (light/dark/pink verified) | black/system CSS blocks NOT verified; pages still use literals (audit: 0 `var(--ds-*)` in pages) |
| Accent | `#E86A92` / `#C08A5E` verified in source | 3 doc candidates + preset/asset `#F23868` NOT reconciled |
| Themes | dark/light/pink + selector + persistence + anti-flash implemented | black/system unverified; no backend sync |
| Typography | 11-step `--step-*` + `.tn-*` utilities | exact step count (11 vs 7 vs "12") NOT reconciled |
| Components | 30-component spec; `ui.tsx` single primitive | Divider/FormFieldGroup pending; Navigation/Modal partial; orphan `ui/*` to delete |
| Icons | pages fully migrated to `AppIcon` | component-level migration (3.10) awaiting approval; admin not migrated |
| Element colour | `--tint-*`, 6 presets, import/export, ~90 tokens | backend sync not implemented |
| Per-page design | 15 pages, radius/density, live preview | local-only; fixed page list |
| Responsive | 320–1920 code paths + sidebar enforcement | manual visual QA at 375/430 not captured |
| Glass/minimalist | both present | unification not attempted |

*See `DESIGN_HISTORY.md` for the dated index of how each layer was produced.*