# TikNP Per-Page Design System

## Overview

The per-page design system allows customizing visual properties of individual pages, theme by theme. Each page can have its own:
- **Color overrides** (brand, text, accent, etc.)
- **Corner radius** (sharp, soft, round)
- **Density** (compact, comfy, relaxed)

Changes apply live to the current page in the running app and persist per theme (dark/light/pink/black/system).

## Key Components

### Page Design Model

`apps/user/src/lib/page-design.ts`:
- **PageId**: Stable identifier for each page (e.g., `home`, `profile`, `post`)
- **PageDesign**: `{ colors: Record<string,string>, radius: RadiusMode, density: DensityMode }`
- **PageDesignStore**: `{ [themeKey]: { [pageId]: PageDesign } }`
- **Default design**: radius `soft`, density `comfy`, no colors

### Theme Isolation

Each theme (dark/light/pink/black/system) has its own design store. A page's design in dark mode is separate from light mode. The store is stored in `localStorage` under `tiknp_page_design`.

### Radius Modes

All radius modes map to the existing `--ds-radius-*` CSS variables:
- **sharp**: small radius everywhere (`--ds-radius-sm: 4px`, `--ds-radius-md: 0`, `--ds-radius-lg: 0`)
- **soft**: default (sm: 6px, md: 10px, lg: 14px)
- **round**: large radius (sm: 10px, md: 16px, lg: 22px, pill/full: 999px)

"Pill/circle" controls (avatars, icon buttons) always stay fully round via `pill`/`full` variables at ≥999px.

### Density Modes

Density controls spacing and section gaps:
- **compact**: `--ds-density: 0.9`, card pad 12px, section gap 18px
- **comfy**: `--ds-density: 1`, card pad 18px, section gap 28px (default)
- **relaxed**: `--ds-density: 1.12`, card pad 24px, section gap 38px

### Page Resolution

`pageIdForPath(pathname)` maps URL paths to PageId:
- `/` → `home`
- `/explore` → `explore`
- `/profile/username` → `profile`
- `/post/123` → `post`
- `/settings/appearance` → `settings`
- `/wallet/transactions` → `wallet`
- `/auth` → `auth`
- Unknown paths default to `home`

### Live Preview

The `Shell.tsx` component renders `<main data-page={pageIdForPath(location.pathname)}>`. The `ThemeContext` effect watches for changes to `activePage` or `activePageDesign` and applies/clears inline CSS variables on that `<main>` element.

## Usage

### Editor UI

`/settings/appearance/pages` — `PageDesignSettings.tsx`

Features:
1. **Page picker**: Chip list of all 15 pages
2. **Theme chips**: Dark, Light, Pink, Black, System
3. **Radius picker**: Sharp, Soft, Round with visual previews
4. **Density picker**: Compact, Comfy, Relaxed with visual previews
5. **Color overrides**: All tokens from `color-tokens.ts`, organized by category
6. **Actions**: Reset page, reset theme, reset all, import/export

### Context API

`useTheme()` exposes:
- `pageDesign`: Current store
- `activePage`: Current page ID
- `activeThemeKey`: Current theme key
- `activePageDesign`: Design for active page + theme
- `setPageDesign(themeKey, pageId, design)`: Update one page's design
- `resetPageDesign(themeKey, pageId)`: Reset to defaults
- `resetThemePageDesigns(themeKey)`: Clear all pages in one theme
- `resetAllPageDesigns()`: Clear everything
- `importPageDesign(json)`: Load from JSON
- `exportPageDesign()`: Get JSON export

## Data Flow

1. **Initialization**: `ThemeContext` reads from `localStorage` on mount
2. **Apply**: When `activePageDesign` changes, `applyDesignToElement` writes CSS vars to `<main data-page>`
3. **Clear**: When navigating away or resetting, `clearDesignFromElement` removes inline props
4. **Persistence**: Every mutation calls `writeStoredStore()` to save to `localStorage`

## Technical Details

### CSS Variables Applied

On the `<main>` element:
- `--tint-*`: Color overrides (e.g., `--tint-accent: #6366f1`)
- `--ds-radius-*`: Radius scale (sm, md, lg, xl, 2xl, pill, full)
- `--ds-density`: Spacing multiplier
- `--ds-space-*`: Explicit spacing tokens
- `--ds-section-gap`: Gap between sections
- `--ds-card-pad`: Default padding for cards

### Color Normalization

Color values are normalized via `normalizeColor()` from `color-customizer.ts`:
- Hex colors → lowercase
- RGB/HSL → preserved as-is
- Keywords → preserved as-is

Invalid colors are silently dropped.

### Theme Overrides vs Page Overrides

- **Global theme overrides**: `--tint-*` on `<html>` via `ThemeContext.applyColors()`
- **Per-page overrides**: `--tint-*` on `<main>` via `applyDesignToElement`

A page color override simply redefines the same `--tint-*` var for that page only.

## Limitations

1. **Local only**: No backend; `localStorage` only
2. **Constrained radius**: Only 3 predefined modes (sharp/soft/round), not arbitrary values
3. **Fixed page list**: 15 pages; adding new routes requires updating `page-design.ts`
4. **No inheritance**: Each page is independent; no cascade

## Testing

`apps/user/test/page-design.test.ts`:
- Catalog integrity
- Route → page resolution
- Store parsing/validation (sanitizes colors, drops unknowns)
- Design helpers (defaults, hasPageDesign, countPageDesigns)
- Serialization round-trip
- DOM application (writes/clears CSS vars correctly)

Run: `npm test --workspace apps/user`

## Files

- `src/lib/page-design.ts` — types, catalog, engine
- `src/contexts/ThemeContext.tsx` — store state + apply/clear effect
- `src/components/Shell.tsx` — `<main data-page>` anchor
- `src/design-system/tokens.css` — density defaults
- `src/design-system/base.css` — `.page-stack`, `.page-card` helpers
- `src/pages/PageDesignSettings.tsx` — editor UI
- `src/app/App.tsx` — route `/settings/appearance/pages`
- `src/pages/AppearanceSettings.tsx` — link to per-page editor

## Future Enhancements

- Backend persistence
- Custom radius values (not just 3 modes)
- Design inheritance/cascade
- More granular spacing controls
- Preview mode before applying