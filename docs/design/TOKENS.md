# Design Tokens (Minimalist)

> **Generated from** `apps/user/src/design-system/tokens.css`. Do not hand-edit values here — change the CSS and re-sync this table.

Every token is a CSS custom property prefixed `--ds-`. Components reference these variables and **must not** hardcode hex values outside `tokens.css`.

The token layer is imported at `apps/user/src/index.css:3`, so it is available app-wide in the user application. `apps/admin` does not load it.

---

## Accent (Single Brand Color)

| Token | Value | Use |
|---|---|---|
| `--ds-accent` | `#3B82F6` | Primary CTA, active nav, focus ring, links |
| `--ds-accent-hover` | `#2563EB` | Hover state of primary |
| `--ds-accent-muted` | `rgba(59, 130, 246, 0.12)` | Subtle backgrounds, badges |
| `--ds-accent-rgb` | `59, 130, 246` | Channel triple for `rgb()` composition |

## Backgrounds / Surfaces (3 Levels)

| Token | Value | Use |
|---|---|---|
| `--ds-bg` | `#0A0A0B` | App canvas |
| `--ds-surface` | `#141416` | Cards, panels |
| `--ds-surface-elevated` | `#1C1C1F` | Modals, popovers, raised cards |

## Text (3 Levels)

| Token | Value | Use |
|---|---|---|
| `--ds-text-primary` | `#FAFAFA` | Body and headings |
| `--ds-text-secondary` | `#A3A3A3` | Supporting copy |
| `--ds-text-muted` | `#737373` | Placeholders, captions, metadata |

## Borders (2 Levels)

| Token | Value | Use |
|---|---|---|
| `--ds-border` | `rgba(255, 255, 255, 0.06)` | Standard hairlines |
| `--ds-border-hover` | `rgba(255, 255, 255, 0.12)` | Hover/focus emphasis |

## Semantic States

| Token | Value |
|---|---|
| `--ds-success` | `#22C55E` |
| `--ds-warning` | `#F59E0B` |
| `--ds-error` | `#EF4444` |

## Radius (3 Sizes)

| Token | Value |
|---|---|
| `--ds-radius-sm` | `6px` |
| `--ds-radius-md` | `10px` |
| `--ds-radius-lg` | `14px` |

## Shadows (2 Elevations, No Glows)

| Token | Value |
|---|---|
| `--ds-shadow-sm` | `0 1px 3px rgba(0, 0, 0, 0.3)` |
| `--ds-shadow-md` | `0 4px 12px rgba(0, 0, 0, 0.35)` |

## Typography

| Token | Value |
|---|---|
| `--ds-font-sans` | `'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif` |
| `--ds-font-mono` | `'JetBrains Mono', 'Fira Code', ui-monospace, Menlo, Consolas, monospace` |

Fluid scale (clamped between viewport widths):

| Token | Value |
|---|---|
| `--ds-step-display` | `clamp(2rem, 5vw, 3rem)` |
| `--ds-step-h1` | `clamp(1.5rem, 3vw, 2.25rem)` |
| `--ds-step-h2` | `clamp(1.25rem, 2.5vw, 1.75rem)` |
| `--ds-step-h3` | `clamp(1.125rem, 2vw, 1.375rem)` |
| `--ds-step-body` | `1rem` |
| `--ds-step-body-sm` | `0.875rem` |
| `--ds-step-small` | `0.8125rem` |

Line height, tracking and weight:

| Group | Tokens |
|---|---|
| Leading | `--ds-leading-tight` `1.15`, `-normal` `1.5`, `-relaxed` `1.6` |
| Tracking | `--ds-tracking-tight` `-0.02em`, `-normal` `0`, `-wide` `0.02em` |
| Weight | `--ds-weight-regular` `400`, `-medium` `500`, `-semibold` `600`, `-bold` `700` |

## Motion

| Token | Value |
|---|---|
| `--ds-transition-fast` | `120ms ease` |
| `--ds-transition-base` | `200ms ease` |
| `--ds-transition-slow` | `280ms ease` |

`base.css` disables animation and transition duration under `prefers-reduced-motion: reduce`.

## Layout

| Token | Value |
|---|---|
| `--ds-layout-max-width` | `1200px` |
| `--ds-layout-sidebar-width` | `240px` |
| `--ds-layout-header-height` | `56px` |

---

## Utility Classes (`base.css`)

| Class | Effect |
|---|---|
| `.tn-display` … `.tn-small` | Apply scale step + weight + leading together |
| `.tn-text-primary` / `-secondary` / `-muted` / `-accent` / `-success` / `-warning` / `-error` | Text colour |
| `.surface` | Solid surface, border, radius |
| `.surface-elevated` | Elevated surface with shadow |
| `.surface-hover` | Hover transition for surfaces |

## Light Mode

Minimal overrides under `prefers-color-scheme: light`:
- `--ds-bg`: `#FFFFFF`
- `--ds-surface`: `#F5F5F5`
- `--ds-surface-elevated`: `#EEEEEE`
- `--ds-text-primary`: `#0A0A0A`
- `--ds-text-secondary`: `#525252`
- `--ds-text-muted`: `#A3A3A3`
- `--ds-border`: `rgba(0, 0, 0, 0.06)`
- `--ds-border-hover`: `rgba(0, 0, 0, 0.12)`

---

## Migration Notes

**Removed from previous version:**
- Brand gradient tokens (`--ds-brand-secondary`, `--ds-brand-tertiary`, `--ds-brand-accent-glow`, `--ds-brand-rgb`)
- Surface interactive/hover layers
- Text disabled/inverse levels
- Border accent/strong variants
- Info semantic state
- Radius xl/2xl/pill
- Glow shadows (`--ds-shadow-glow-pink`, `--ds-shadow-glow-blue`)
- Extended typography scale (xs, xxs, micro)
- Extended line heights, tracking, weights
- Layout sidebar-collapsed, mobile-nav-height

**Glassmorphism, gradient borders, gradient text, ambient glows, and decorative animations removed from `base.css`.** Use `.surface` / `.surface-elevated` for panels instead.