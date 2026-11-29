# TikNP Element-Level Color Customization

Lets each user recolor individual UI elements (brand accent, buttons, social
icons, navigation, surfaces, inputs, typography, badges, media controls and
semantic states) independently for each appearance palette, with live preview,
coordinated presets, JSON import/export, persistence and accessibility checks.

This builds on the global Dark/Light/System theme documented in
[`TIKNP_GLOBAL_THEME_SYSTEM.md`](./TIKNP_GLOBAL_THEME_SYSTEM.md). The global
theme chooses the palette; this layer customizes the colors *within* a palette.

---

## 1. Concepts

### Palette target

A **palette target** is the concrete palette a set of overrides belongs to:

| Target          | Overrides apply while…                                   |
| --------------- | -------------------------------------------------------- |
| `dark`          | the fixed **Dark** mode is active                        |
| `light`         | the fixed **Light** mode is active                       |
| `system-dark`   | **System** mode is active **and** the OS resolves dark   |
| `system-light`  | **System** mode is active **and** the OS resolves light  |

Keeping `system-dark` and `system-light` separate means a user can leave the
mode on *System* and still have distinct customizations for each OS
appearance. The currently-applied target is derived by
`resolveActiveTarget(mode, resolvedTheme)` in
`src/lib/color-customizer.ts`.

### Token

A **token** is one user-customizable color (e.g. *Like — liked*). Each token
has a stable `id` (`social.like.active`), a UI label, an optional description,
a **CSS custom property** (`--tint-like-active`) that components consume, and a
default value for each fixed palette (dark/light).

Components never hardcode a customizable color; they reference the `--tint-*`
variable, e.g. `text-[var(--tint-like-active)]`. The variable resolves to:

1. the user's inline override on `<html>`, if one is set for the active target;
2. otherwise the stylesheet default in `design-system/tokens.css` (which itself
   references the `--ds-*` design tokens, so it follows the active theme).

### Override

An **override** is a single `tokenId → color` entry stored per palette target.
Only overridden tokens are written to the DOM; everything else falls back to the
stylesheet default. This keeps the persisted payload tiny and makes "reset"
trivial (delete the override → the default returns).

---

## 2. Architecture

```
src/lib/color-tokens.ts        Catalog: the single source of truth for every
                               customizable token (id, label, cssVar, defaults).
src/lib/color-customizer.ts    Engine: validation, contrast math, presets,
                               import/export, persistence, DOM application.
src/contexts/ThemeContext.tsx  React state: mode + config + presets; applies the
                               active target's overrides to <html>.
src/design-system/tokens.css   --tint-* defaults (dark in :root, light overrides,
                               no-JS media fallback).
src/pages/AppearanceSettings.tsx  The /settings/appearance UI.
```

### How a change reaches the screen

```
user picks a color in /settings/appearance
        │
        ▼
useTheme().setColor(target, tokenId, value)   (ThemeContext)
        │  validates, normalizes, updates config, persists to localStorage
        ▼
useEffect applies config[activeTarget] to <html> as inline --tint-* vars
        │
        ▼
every component using var(--tint-*) recolors — no React re-render needed
```

Because overrides are written as inline CSS variables on `<html>`, a single
style write recolors **every** consumer of that token instantly, with no React
re-render and no prop threading.

---

## 3. The token catalog

`src/lib/color-tokens.ts` defines ten categories. Every token's `cssVar` is
prefixed with `--tint-` and defaults reference existing `--ds-*` tokens so the
palette switches automatically.

| Category    | Examples (token id → css var)                                                                 |
| ----------- | --------------------------------------------------------------------------------------------- |
| brand       | `brand.primary` → `--tint-accent`, `brand.hover` → `--tint-accent-hover`, `brand.secondary`   |
| buttons     | `button.primary.bg` → `--tint-btn-primary-bg`, `button.secondary.*`, `button.disabled.*`, `button.focus` |
| social      | `social.like.*`, `social.comment.*`, `social.share.*`, `social.save.*`, `social.follow.*`      |
| navigation  | `nav.default.*`, `nav.hover.*`, `nav.active.*`, `nav.indicator`, `nav.badge`                  |
| surfaces    | `surface.app`, `surface.sidebar`, `surface.card`, `surface.modal`, `surface.dropdown`, `surface.glass`, `surface.border`, `surface.divider` |
| inputs      | `input.bg`, `input.text`, `input.placeholder`, `input.border`, `input.hoverBorder`, `input.focusBorder`, `input.focusRing`, `input.errorBorder`, `input.successBorder`, `input.disabledBg` |
| typography  | `text.primary`, `text.secondary`, `text.muted`, `text.link`, `text.linkHover`, `text.heading`, `text.caption`, `text.disabled` |
| badges      | `badge.verified`, `badge.live`, `badge.online`, `badge.notification`, `badge.success`, `badge.warning`, `badge.error`, `badge.info` |
| media       | `media.play`, `media.pause`, `media.volume`, `media.fullscreen`, `media.track`, `media.fill`, `media.controlBg`, `media.active`, `media.sound` |
| advanced    | `state.success`, `state.warning`, `state.error`, `state.info`, `overlay.default`, `payment.khalti`, `payment.imepay` |

> The catalog is the source of truth. The `--tint-*` defaults in
> `tokens.css` mirror it. If you add a token, add it in **both** places.

### Defaults follow the theme

Most defaults reference `--ds-*` (e.g. `--tint-like-active: var(--ds-accent)`),
so they re-resolve per theme automatically. Only a handful of literal values
differ between dark and light (the brand accent shifts deeper on white, and two
active-background tints soften); those are overridden in the
`html[data-theme="light"]` block and the no-JS `prefers-color-scheme` fallback.

---

## 4. Engine API (`src/lib/color-customizer.ts`)

| Function | Purpose |
| -------- | ------- |
| `validateColor(value)` | Strict allowlist: hex / rgb(a) / hsl(a) / keywords. Blocks `;`, `{}`, `<>`, `\`, `url()`, `expression()`, `@import`, `var(--`, `!important`. |
| `normalizeColor(value)` | Lowercases hex, trims. |
| `parseColor(value)` | → `{r,g,b,a}` for math. |
| `relativeLuminance` / `contrastRatio` / `classifyContrast` | WCAG 2.1 contrast. |
| `suggestAccessibleForeground(bg)` | Best of `#000` / `#fff` clearing 4.5:1. |
| `computeContrastWarnings(overrides, palette, resolveVar)` | Flags low-contrast foreground/background pairs. |
| `resolveActiveTarget(mode, resolved)` | Mode + OS → palette target. |
| `applyOverridesToDom(overrides)` / `clearOverridesFromDom()` | Write/remove `--tint-*` inline vars on `<html>`. |
| `presetOverrides(presetId, palette)` | Expand a preset into concrete overrides. |
| `parseImportConfig(input)` | Validate/sanitize imported JSON (raw config **or** export payload). |
| `serializeConfig(config, preset)` | Pretty JSON export payload. |
| `readStoredConfig` / `writeStoredConfig` | Persist config. |
| `readStoredPreset` / `writeStoredPreset` | Persist active preset id. |
| `countOverrides(config)` | Total override count. |

### Persistence keys

| Key | Value |
| --- | ----- |
| `tiknp_theme_customization` | `CustomizationConfig` JSON (`{ dark, light, "system-dark", "system-light" }` of `tokenId → color`). |
| `tiknp_theme_preset`        | Active preset id (e.g. `ocean`) or absent. |

Both live in `localStorage`; nothing is sent to the server (see §8).

---

## 5. Using the settings page

Navigate to **Settings → Language & Accessibility → “Customize element
colors”**, or directly to `/#/settings/appearance`.

The page provides:

- **Mode** — Dark / Light / System (reuses `ThemeSelector`).
- **Palette to customize** — four target chips with a **live** badge on the
  active target and a count of overrides. Editing the active palette previews
  instantly; editing a non-active palette stores changes that apply when that
  palette next becomes active (the page tells you which mode to switch to).
- **Quick presets** — coordinated accent sets (Signature Pink, Ocean,
  Emerald, Violet, Sunset, Monochrome). Applying a preset replaces that
  palette's overrides with the preset's colors.
- **Category + token editor** — per-token color swatch, native color picker,
  free-text field (hex/rgb/hsl/keyword), and a reset button. A **Custom** badge
  marks overridden tokens; **Reset group** clears a whole category.
- **Accessibility warnings** — appears when a foreground/background pair drops
  below 4.5:1, with a suggested accessible foreground.
- **Reset** — reset one palette or all palettes.
- **Import / Export** — copy, download, or paste a JSON config; imports are
  validated and invalid entries are skipped with a summary.

---

## 6. Presets

Defined in `THEME_PRESETS` (`color-customizer.ts`). Each preset sets a
concrete accent `primary` / `hover` / `secondary` and expands it across the
brand, button, social, nav, input, link, badge and media tokens that share the
accent. Presets are concrete colors (same in dark and light) so a preset always
looks the same regardless of mode.

| Preset id  | Label                    |
| ---------- | ------------------------ |
| `tiknp`    | TikNP Signature Pink     |
| `ocean`    | Ocean Blue               |
| `emerald`  | Emerald                  |
| `violet`   | Violet                   |
| `sunset`   | Sunset                   |
| `mono`     | Monochrome               |

---

## 7. Import / export format

```json
{
  "version": 1,
  "app": "tiknp",
  "kind": "theme-customization",
  "exportedAt": "2026-11-22T00:00:00.000Z",
  "preset": "ocean",
  "config": {
    "dark": { "brand.primary": "#2563eb" },
    "light": {},
    "system-dark": {},
    "system-light": { "social.like.active": "rgb(37, 99, 235)" }
  }
}
```

A **raw** config object (`{ "dark": { ... } }`) is also accepted on import.
Unknown token ids and values that fail `validateColor` are counted and skipped;
the import never rejects the whole payload for a single bad entry, and can never
inject CSS or executable content.

---

## 8. Backend / multi-device sync (NOT yet implemented)

The backend has **no** appearance or theme field today
(`backend/src/users/entities/user.entity.ts` has none; zero `appearance`/`theme`
references in `backend/src`). Customization is currently **device-local**
(`localStorage`), which is correct for an MVP and avoids an auth requirement.

To sync a user's appearance across devices, the recommended (non-binding)
addition is a single JSON column on the user entity rather than per-color
columns:

```ts
// backend/src/users/entities/user.entity.ts (suggested)
@Column({ type: 'jsonb', nullable: true })
appearance: Record<string, unknown> | null
```

…plus an appearance field on `UpdateProfileDto`
(`backend/src/users/dto/user-profile.dto.ts`) validated with the **same**
`validateColor` rules (port the allowlist) so the server rejects malformed or
injected values. Until such a field + endpoints exist, the client must keep
using `localStorage`; this document intentionally invents no API.

---

## 9. Accessibility & safety

- **Strict validation.** Only hex / rgb(a) / hsl(a) / a keyword allowlist pass.
  `;`, `{}`, `<>`, `\`, `url()`, `expression()`, `@import`, `var(--…)` and
  `!important` are rejected, so neither typed input nor imported JSON can break
  out of a CSS value or inject content.
- **Contrast warnings.** `computeContrastWarnings` checks key foreground/
  background pairs (primary/secondary/follow buttons, input text, body-on-card)
  and surfaces a suggested accessible foreground when a pair falls below
  4.5:1.
- **Legibility over media.** Media-overlay icons in the feed intentionally keep
  white idle colors (`--ds-on-media`) for contrast on video; only their
  *active* accent is customizable.
- **Reduced motion / no flash.** The palette swap reuses the global theme's
  transition gating; the no-JS `@media (prefers-color-scheme: light)` fallback
  in `tokens.css` keeps the first paint correct.

---

## 10. Verification

```bash
npm run build --workspace apps/user     # tsc -b && vite build
npm test --workspace apps/user          # node --test test/*.test.ts
```

Tests in `test/theme-customization.test.ts` cover catalog integrity, color
validation (including injection rejection), parsing, contrast math, contrast
warnings, palette resolution, presets, import/export round-trips, config
helpers and DOM application.