# Theme Element Design Guide

Themes: `light` (pure white), `dark` (clean dark), `pink` (golden rose). Active via `data-theme` on `<html>`.

## Core tokens
- Backgrounds: `--ds-bg`, `--ds-bg-secondary`, `--ds-bg-tertiary`, `--ds-bg-sidebar`
- Text: `--ds-text-primary`, `--ds-text-secondary`, `--ds-text-muted`, `--ds-text-inverse`
- Surfaces: `--ds-surface`, `--ds-surface-elevated`, `--ds-card`, `--ds-glass`
- Borders: `--ds-border`, `--ds-border-hover`, `--ds-border-strong`, `--ds-input`
- Accent: `--ds-accent`, `--ds-accent-hover`, `--ds-accent-muted`, `--ds-accent-subtle`
- Gradients: `--ds-gradient-primary`, `--ds-gradient-secondary`, `--ds-gradient-text`
- Shadows: `--ds-shadow-sm/md/lg`, `--ds-shadow-glow`
- Radii: `--ds-radius-sm/md/lg/xl/2xl/pill`

## Element mapping per theme

| Element | Light | Dark | Golden (pink) |
|---|---|---|---|
| Page bg | #FFF7F9 blush | #0A0A0A | #FDF8F1 cream |
| Sidebar bg | #FFF7F9 | #0A0A0A | #FDF8F1 |
| Card | translucent white | translucent white on black | warm cream glass |
| Text primary | deep rose-plum #24161D | near-white #F5F5F5 | warm brown #4A2E23 |
| Accent | dusty rose #E86A92 | dusty rose #E86A92 | golden rose #C08A5E |
| Button primary | rose gradient | rose gradient | golden gradient |
| Input bg | translucent white | #171717 | #F6EBDC |
| Border | #F5D5DE | #262626 | #E8D4C0 |
| Select/option | text-primary on bg | text-primary on bg | text-primary on bg |

## Premium upgrade checklist (per page)
1. Use `var(--ds-*)` tokens only; never hardcode colors.
2. Headings: `tn-display-*` + `bg-[var(--ds-gradient-text)] bg-clip-text text-transparent`.
3. Cards: `bg-[var(--ds-card)] border border-[var(--ds-border)] rounded-[var(--ds-radius-xl)] shadow-[var(--ds-shadow-md)]`.
4. Buttons: primary uses `bg-[var(--ds-gradient-primary)] text-white rounded-[var(--ds-radius-xl)] hover:shadow-[var(--ds-shadow-glow)]`.
5. Inputs: `bg-[var(--ds-input)] border border-[var(--ds-border)] rounded-[var(--ds-radius-pill)] focus:border-[var(--ds-accent)] focus:ring-1 focus:ring-[var(--ds-ring)]`.
6. Selects: ensure `color: var(--ds-text-primary)` and `background: var(--ds-bg)` (global rule applied).
7. Nav active: gradient pill with white text and glow.
8. Sidebar collapsed: icon-only with tooltips; expanded: label + badge.
9. Ambient: radial gradients `--ds-ambient-1/2/3` behind hero sections.
10. Motion: `--ds-transition-base`, `--ds-ease-spring`.

## Applying to a new page
- Wrap in `Shell` for sidebar.
- Use `tn-*` typography classes.
- Test in all three themes via ThemeSelector.
- Verify contrast of text on surfaces in golden theme.
