# Element Color Customization — Implementation Audit

Status: **implemented** (client-side, device-local). Builds and tests green.
Scope: `apps/user`. Backend: unchanged (documented recommendation only).

---

## 1. What was built

| Area | File | Notes |
| ---- | ---- | ----- |
| Catalog | `src/lib/color-tokens.ts` | 10 categories, ~90 tokens, each with `--tint-*` css var + dark/light defaults referencing `--ds-*`. |
| Engine | `src/lib/color-customizer.ts` | Validation, contrast math, presets, import/export, persistence, DOM application. |
| State  | `src/contexts/ThemeContext.tsx` | Extended `ThemeContextValue` with `config`, `activeTarget`, `preset`, `overrideCount`, `setColor`, `resetColor`, `resetCategory`, `resetTarget`, `resetAll`, `applyPreset`, `importConfig`, `exportConfig`. Applies active target's overrides to `<html>` in an effect. |
| Defaults | `src/design-system/tokens.css` | Appended `:root` `--tint-*` block + `html[data-theme="light"]` literal overrides + no-JS `prefers-color-scheme: light` fallback. |
| Settings UI | `src/pages/AppearanceSettings.tsx` | Mode selector, palette-target chips, presets, category/token editor, contrast warnings, reset, import/export. |
| Routing | `src/app/App.tsx` | Added `GET /settings/appearance` (public; local-only feature). |
| Discoverability | `src/pages/Settings.tsx` | "Customize element colors" button in the Language & Accessibility tab → `/settings/appearance`. |
| Per-page design | `src/lib/page-design.ts` + `src/pages/PageDesignSettings.tsx` | 15-page model with per-theme isolation, radius/density modes, live preview via `<main data-page>`. Editor at `/settings/appearance/pages`. See `TIKNP_PAGE_DESIGN_SYSTEM.md`. |
| Tests | `test/theme-customization.test.ts`, `test/page-design.test.ts` | ~30 + 15 tests (see §4). |
| Test script | `package.json` | `test` now globs `test/*.test.ts` so all suites run (was pinned to `feed-utils.test.ts`). |
| Docs | `docs/design-system/TIKNP_ELEMENT_COLOR_CUSTOMIZATION.md`, `docs/design-system/TIKNP_PAGE_DESIGN_SYSTEM.md` | Full user + developer guides. |

---

## 2. Component wiring (consumers of `--tint-*`)

| Component / file | Tokens wired |
| ---------------- | ------------ |
| `components/ui.tsx` — `Button` | primary bg/text/border/hover/active, secondary bg/text/border/hover, disabled bg/text, focus ring |
| `components/ui.tsx` — `FollowButton` | follow bg/text/hover, following bg/text |
| `components/ui.tsx` — `Input`, `Textarea`, `Select`, `SearchInput` | input bg/text/placeholder/border/hover/focus/error |
| `components/ui.tsx` — `VerifiedBadge` | badge verified |
| `design-system/base.css` — `.btn-primary`, `.input` | primary button bg/hover, input bg/text/border/hover/focus |
| `pages/Feed.tsx` | like/save active color, follow `+` badge, media progress fill, media active (auto-scroll), range accent |
| `pages/VideoDetail.tsx` | like/comment/save/share idle + active bg/text/icon (social default + active + active-bg) |
| `components/Shell.tsx` | sidebar nav active/idle, "More" item, mobile bottom nav active/idle, nav badges |
| `pages/Profile.tsx` | (via shared `Button`/`FollowButton`) — no direct edits needed |

### Deliberately NOT rewired

- **Media-overlay idle icons in `Feed.tsx`** stay `text-white` (contrast over
  video). Only active accents are customizable. See catalog `media.*` for
  control-specific tokens.
- **Brand-constant accents** across `Profile.tsx` (verified dots, tabs, focus
  rings, gradients, shadows) still use `--ds-*`. These are brand chrome, not
  part of the customizable categories, and rewiring all of them was out of
  scope. The `badge.verified` token is wired centrally via `VerifiedBadge`.
- **`.auth-*` base classes** in `base.css` — unused (0 references), left as-is.

---

## 3. Design decisions & trade-offs

- **Defaults reference `--ds-*`.** A single `:root` `--tint-*` block suffices
  for both themes because CSS custom-property references resolve lazily per
  element. Only 5 literal defaults differ between dark/light and are overridden
  in `html[data-theme="light"]` + the media fallback.
- **`save.active` = `--ds-accent-2`** (lighter pink) to preserve the original
  VideoDetail saved-state color; the feed's saved state adopts the same token
  for consistency (minor, intentional unification).
- **Inline styles on `<html>`.** One write recolors all consumers with zero
  React re-renders; the provider clears all `--tint-*` first so switching
  targets never leaks stale colors.
- **Active-target editing.** The editor defaults to the active palette so live
  preview is exact. All four targets remain editable via the target chips;
  editing a non-active palette stores values that apply when that palette next
  becomes active (the UI says which mode to switch to).
- **`.ts` import specifier.** `color-customizer.ts` imports `./color-tokens.ts`
  with an explicit extension so the Node `--test` type-stripping loader can
  resolve it. `allowImportingTsExtensions` is enabled in `tsconfig.app.json`,
  and Vite/tsc accept it; the production build is unaffected.

---

## 4. Test coverage

### `test/theme-customization.test.ts`

- Catalog integrity: 10 categories, `--tint-` prefix, **unique** css vars and
  ids, `cssVarForToken` / `defaultForToken` lookups.
- `validateColor`: accepts hex/rgb(a)/hsl(a)/keywords; rejects injection
  (`;`, `url()`, `expression()`, `@import`, `var(--`, `!important`, `<>`),
  empty, oversized, non-string, unknown.
- `normalizeColor`, `parseColor` (hex 3/6/8, alpha, keywords, transparent,
  rgb/rgba, null).
- Contrast: `contrastRatio` (21 / 1 / null), `relativeLuminance` (0/1),
  `classifyContrast` thresholds, `suggestAccessibleForeground`.
- `computeContrastWarnings`: white-on-white flagged with suggestion; high
  contrast passes.
- `resolveActiveTarget` for all four modes.
- `presetOverrides`: known preset expands, unknown → null; preset swatch shape.
- Import/export: raw config, export payload, unknown-token/invalid-color
  skipping, non-object/wrong-kind rejection, serialize→parse round-trip.
- Config helpers: `emptyConfig`, `countOverrides`.
- DOM application: writes normalized `--tint-*` vars and clears them.

### `test/page-design.test.ts`

- Page catalog: unique ids, 5 themes, 3 radius modes, 3 density modes.
- Radius/density scale definitions.
- `pageIdForPath`: maps common routes correctly.
- `parseStore`: rejects non-objects, sanitizes colors, drops unknowns, validates structure.
- Design helpers: `defaultDesign`, `designFor`, `hasPageDesign`, `countPageDesigns`.
- `serializeStore`: export payload + round-trip.
- `applyDesignToElement`: writes/clears CSS vars (color + radius + density).

Run: `npm test --workspace apps/user` → **77 tests pass** (30 + 15 + 32 existing).

---

## 5. Known limitations / follow-ups

1. **No backend sync.** Appearance is `localStorage`-only. Cross-device sync
   requires the `appearance` JSON column + DTO validation + endpoints described
   in the main doc §8. Not implemented (no schema invented).
2. **System-mode editing.** In System mode only the OS-matching variant
   (`system-dark` *or* `system-light`) is "live"; the other is editable but not
   previewed until the OS flips. This is inherent to OS-driven resolution.
3. **No per-token undo history.** Reset is per token / category / palette /
   all; there is no undo stack.
4. **Brand chrome not customizable.** Gradients, shadows, ambient glows and
   many brand accents remain fixed `--ds-*` tokens by design.
5. **Import is client-side only.** There is no "share link" or server-stored
   config; sharing is manual JSON export/import.
6. **Per-page design is local-only.** Page designs (colors, radius, density) are
   stored in `localStorage` under `tiknp_page_design`. No backend persistence.
7. **Constrained radius.** Only 3 predefined modes (sharp/soft/round), not
   arbitrary values.
8. **Fixed page list.** 15 pages; adding new routes requires updating
   `page-design.ts`. `pageIdForPath` uses prefix matching with manual ordering.

---

## 6. Verification commands

```bash
npm run build --workspace apps/user    # tsc -b && vite build  → EXIT 0
npm test --workspace apps/user         # node --test test/*.test.ts → 77 pass
```