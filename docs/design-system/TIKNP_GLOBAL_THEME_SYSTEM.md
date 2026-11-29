# TikNP — Global Theme System (Dark · Light · System)

> **Scope:** the complete application-wide appearance system for `apps/user`.
> **Status:** implemented. This document is the design + engineering reference.
> **Companion:** [`THEME_IMPLEMENTATION_AUDIT.md`](./THEME_IMPLEMENTATION_AUDIT.md)
> holds the page-by-page verification matrix.

---

## 1. Summary

TikNP ships five user-facing appearance modes:

| Preference | Meaning | Default? |
|---|---|---|
| **Dark** | Premium dark glassmorphism (brand default look). | |
| **Light** | A genuinely designed clean light theme. | |
| **Pink** | Pink-tinted light theme (blush surfaces, pink accent). | |
| **Black** | Pure-black OLED theme (`#000000` backgrounds). | |
| **System** | Follows the OS `prefers-color-scheme`, live. | ✅ yes |

The mode is a single global preference stored in `localStorage` under
`tiknp_theme`, applied to `<html data-theme="dark|light|pink|black">` before
first paint, and consumed everywhere through CSS custom properties. The brand
pink accent is identical across themes; `pink` is a light-based palette (pink
neutrals) and `black` is a dark-based palette (true-black surfaces).

---

## 2. Architecture

```
lib/theme.ts                     pure helpers: types, storage, OS query, resolution
  ├─ ThemePreference = 'dark' | 'light' | 'pink' | 'black' | 'system'
  ├─ ResolvedTheme   = 'dark' | 'light' | 'pink' | 'black'
  ├─ readStoredPreference / writeStoredPreference   (localStorage `tiknp_theme`)
  ├─ resolveTheme(pref)                              (system → OS media query)
  ├─ applyResolvedTheme(resolved)                    (writes <html data-theme>, meta)
  ├─ isDarkScheme(resolved)                          (dark/black → dark color-scheme)
  └─ themeInitScriptSource()                         (string for index.html)

contexts/ThemeContext.tsx        ThemeProvider + useTheme()
  ├─ theme, resolvedTheme, setTheme, toggleTheme
  └─ isDark, isLight, isSystem
  └─ listens to matchMedia('(prefers-color-scheme: dark)') while pref === 'system'

components/ThemeSelector.tsx      accessible Dark/Light/Pink/Black/System control
  ├─ role="radiogroup" + role="radio" radios
  ├─ arrow-key / Home / End keyboard navigation
  ├─ Moon (Dark), Sun (Light), Monitor (System) icons
  └─ TikNP pink active state; `iconOnly` variant for headers/menus

index.html                        inline anti-flash init script (runs before paint)
main.tsx                          <ThemeProvider> wraps the whole app (outermost)
```

### Provider nesting (`main.tsx`)

```tsx
<BrowserRouter>
  <ThemeProvider>            {/* outermost so every consumer can read it */}
    <AuthProvider>
      <AuthModalProvider>
        <SidebarDataProvider>
          <GuestProvider>
            <App />
```

`ThemeProvider` is intentionally **outside** `AuthProvider` so the theme never
resets on login/logout and never depends on auth state.

---

## 3. Design tokens (CSS)

All theming flows through `design-system/tokens.css`. The file defines the DARK
palette on `:root` and overrides every themeable token under
`html[data-theme="light"]`. A `@media (prefers-color-scheme: light)` block with
`html:not([data-theme])` is a graceful pre-JS fallback only.

### 3.1 Token families

Two naming layers coexist so legacy code and new code share one palette:

* `--ds-*` — full design-token namespace (source of truth).
* shadcn-style semantic aliases (`--background`, `--foreground`, `--primary`,
  `--card`, `--muted`, `--border`, `--input`, `--ring`, `--overlay`, …) mapped
  to `--ds-*` and exposed to Tailwind via `@theme inline` in `index.css`.

### 3.2 Required semantic tokens (all defined)

`--background`, `--foreground`, `--surface`, `--surface-secondary`,
`--surface-elevated`, `--card`, `--card-foreground`, `--muted`,
`--muted-foreground`, `--border`, `--input`, `--ring`, `--primary`,
`--primary-foreground`, `--secondary`, `--accent`, `--destructive`, `--success`,
`--warning`, `--shadow`, `--overlay` — plus the underlying `--ds-*` set
(`--ds-bg`, `--ds-bg-secondary`, `--ds-bg-tertiary`, `--ds-bg-sidebar`,
`--ds-surface*`, `--ds-glass*`, `--ds-border*`, `--ds-text-*`, `--ds-accent*`,
`--ds-shadow*`, `--ds-success/warning/error/info` + `-muted` companions,
`--ds-khalti`, `--ds-imepay`).

### 3.3 Media tokens (theme-independent)

Media is content and is **never** recolored. These are defined once and not
overridden per theme:

`--ds-media-bg` (`#000`), `--ds-on-media` (`#fff`), `--ds-on-media-secondary`,
`--ds-on-media-muted`, `--ds-scrim-top`, `--ds-scrim-bottom`,
`--ds-text-shadow-media`. Over-media text and scrims use these so video
thumbnails, LIVE video and uploaded media look identical in both themes.

### 3.4 Dark palette (spec)

| Token | Value |
|---|---|
| Background | `#0B0C10` |
| Secondary background | `#101116` |
| Surface | `rgba(20,22,28,0.6)` |
| Elevated surface | `rgba(28,31,39,0.8)` |
| Primary text | `#FFFFFF` |
| Secondary text | `#A1A1AA` |
| Muted text | `#71717A` |
| Border | `rgba(255,255,255,0.09)` |
| Primary accent | `#F23868` |
| Secondary accent | `#FF6B91` |

Dark visual direction: premium glassmorphism, subtle pink ambient lighting,
elegant surface layering, soft shadows, thin borders, controlled gradients.

### 3.5 Light palette (spec)

| Token | Value |
|---|---|
| Background | `#F7F8FC` |
| Secondary background | `#FFFFFF` |
| Surface | `rgba(255,255,255,0.86)` |
| Elevated surface | `rgba(255,255,255,0.98)` |
| Card | `#FFFFFF` |
| Primary text | `#181923` |
| Secondary text | `#606475` |
| Muted text | `#9298A8` |
| Border | `#E7E9F0` |
| Primary accent | `#E83265` (deeper pink for AA contrast on white) |
| Secondary accent | `#FF6B91` |

Light visual direction: clean premium whites + soft neutrals, soft low-alpha
shadows, light glass, soft pink highlights, clear contrast, refined cards and
hover/focus states. The accent deepens to `#E83265` so pink text/icons meet
contrast expectations on white.

---

## 4. System mode behavior

* `theme === 'system'` (the default) resolves via
  `matchMedia('(prefers-color-scheme: dark)')`.
* The provider subscribes to the media query's `change` event and re-resolves
  **only while the preference is `system`** — a manual Dark/Light choice is
  never overwritten by OS changes.
* Resolution happens at three points so there is never a wrong frame:
  1. **Inline script** in `index.html` (before React, before paint).
  2. **Provider mount** effect (re-syncs storage vs. OS).
  3. **OS change listener** (live updates).

---

## 5. Persistence

* Key: `tiknp_theme` in `localStorage`. Values: `dark` | `light` | `system`.
* Invalid / missing values normalize to `system` (safe default).
* The store is **separate** from auth storage (`tiknp_access_token`,
  `tiknp_user`) so the preference survives login, logout and navigation and is
  never reset by auth-state changes.
* No sensitive data is stored. The backend has no appearance field today
  (see §11), so the preference is device-local; cross-device sync would require
  a backend `appearance` field on the user profile — out of scope here.

---

## 6. Flash prevention

`index.html` runs a tiny inline script in `<head>` that reads `tiknp_theme`,
resolves `system` against the OS, and writes `<html data-theme>` +
`<meta name="color-scheme">` + `<meta name="theme-color">` **before first
paint**. This eliminates the white-flash-before-dark / dark-flash-before-light.
The same logic lives in `lib/theme.ts` (`themeInitScriptSource`) so it cannot
drift. SSR is not used (Vite SPA), so there is no hydration mismatch.

---

## 7. Theme selector

`components/ThemeSelector.tsx`:

* **Options:** Dark (Moon), Light (Sun), System (Monitor).
* **Semantics:** `role="radiogroup"` with `role="radio"` + `aria-checked`,
  roving `tabIndex`, arrow/Home/End keyboard navigation.
* **Active state:** TikNP pink border, pink tint, pink glow, pink dot indicator.
* **Hover:** smooth lift/scale via spring easing; `prefers-reduced-motion`
  respected globally.
* **Variants:** default (labelled pills) and `iconOnly` (compact, for the
  account menu in the Shell).
* **Placement:**
  1. **Settings → Language & Accessibility → Appearance** (full selector).
  2. **Auth page footer** (guest experience, `/auth`).
  3. **Shell account menu** (desktop, `iconOnly` compact) — quick access for
     authenticated users without leaving the page.

---

## 8. Design-system CSS standards

* No per-page stylesheets. All theming flows through
  `design-system/tokens.css` → `design-system/base.css` → `index.css`
  (Tailwind v4 `@theme inline` bridge). `styles/icon-system.css` is fully
  token-driven and adapts automatically.
* Tailwind v4 via CSS `@theme` (no `tailwind.config.*`, no `darkMode` key). The
  theme is a `data-theme` attribute strategy, not a `dark` class.
* New utilities added in `index.css`:
  * `.scrim-overlay` / `.scrim-overlay-strong` — theme-aware dialog backdrops
    (`var(--ds-overlay)`), replacing hardcoded `bg-black/60`.
  * `html[data-theme-transitioning] body *` — cross-fade transitions gated on a
    transient attribute so the first paint never animates and deliberate
    switches animate smoothly.

---

## 9. Transitions & accessibility

* **Transitions:** on a manual switch the provider sets
  `data-theme-transitioning` on `<html>` for ~320 ms; `index.css` transitions
  `background-color, border-color, color, fill, stroke, box-shadow,
  outline-color` on all elements. Initial paint is never transitioned.
* **Reduced motion:** a `@media (prefers-reduced-motion: reduce)` block disables
  the transition and all ambient/float animations.
* **Accessibility:**
  * Light + dark text meets contrast: primary `#181923`/`#FFFFFF` on their
    backgrounds, secondary `#606475`/`#A1A1AA`, muted `#9298A8`/`#71717A`.
  * Accent deepens to `#E83265` in light mode for AA on white.
  * Focus rings use `--ds-accent` + `--ds-ring`.
  * The selector is fully keyboard operable with screen-reader labels.

---

## 10. Files changed (high level)

| Area | Files |
|---|---|
| Tokens | `design-system/tokens.css` (rewritten), `design-system/base.css` (error shadows), `index.css` (`@theme`, aliases, scrim + transition utilities) |
| Theme core | `lib/theme.ts` (new), `contexts/ThemeContext.tsx` (new) |
| Wiring | `main.tsx`, `index.html` |
| Selector | `components/ThemeSelector.tsx` (new), `pages/Settings.tsx`, `pages/Auth.tsx`, `components/Shell.tsx` |
| Media overlays (theme-independent) | `pages/Explore.tsx`, `features/live/pages/LiveDiscoveryPage.tsx`, `features/live/pages/LiveCreatorStudioPage.tsx`, `pages/VideoDetail.tsx` |
| Light-mode blockers fixed | `components/ui.tsx` (Dialog), `components/AuthModal.tsx`, `components/GuestSignupInvitation.tsx`, `components/Shell.tsx` (mobile menu), `pages/Profile.tsx` (modal), `pages/SecurityCenter.tsx`, `pages/Messages.tsx`, `pages/PrivacySecurity.tsx`, `pages/EditPost.tsx`, `pages/PayoutHistory.tsx`, wallet components (`WalletHeader`, `WalletBalanceCard`, `WithdrawalSection`, `AddMoneyForm`, `PackageCard`, `ConfirmDialog`, `StatusBadge`, `PaymentProviderCard`), `components/ReportDialog.tsx`, admin pages + `UserManagement` (glass surfaces) |

---

## 11. Known limitations & future work

* **No cross-device sync.** The backend has no appearance field on the user
  entity / privacy settings (`backend/src/users/*`). To follow a user across
  devices, add an `appearance` column + `PATCH /users/me/preferences` endpoint
  and call it from `ThemeProvider` when authenticated (guests stay local).
* **Admin centres** are static demo pages; their glass surfaces were
  tokenized (`bg-white/5` → `var(--ds-glass)`), but their fabricated metrics /
  demo data are a separate pre-existing data-honesty gap, not a theme issue.
* **Device mockups** in `AuthBrandPanel` (phone frame, fake video feed) are
  intentionally dark product renders and do not change with theme.
* **Wallet `.wallet-page` / `.wallet-page-shell` / `recharge-*` classes** are
  referenced but undefined in CSS (pre-existing); those pages inherit the
  themed `body` background, which is correct, but the classes themselves remain
  dead. Cleaning them up is out of scope for the theme work.
* **Light-mode contrast on a few admin demo chips** is acceptable but not
  hand-tuned per component; the global tokens keep it consistent.

---

## 12. Verification

* `tsc -b apps/user` — passes (no type errors).
* `npm run build --workspace apps/user` — passes.
* `npm test --workspace apps/user` — 5/5 feed-utils tests pass.
* Built CSS confirmed to contain `html[data-theme=light]{…#f7f8fc…}`, the dark
  `:root` palette, `.scrim-overlay`, and the transition rules.
* Manual QA matrix (Dark / Light / System, reload, login/logout, OS flip) is in
  [`THEME_IMPLEMENTATION_AUDIT.md`](./THEME_IMPLEMENTATION_AUDIT.md).