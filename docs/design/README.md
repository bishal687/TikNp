# TikNP Design — Source of Truth

This directory is the **single authoritative design reference** for TikNP. Everything here describes the code as it exists in `apps/user` and `apps/admin` today. Tokens and routes are mechanically derived from source; when they disagree with the code, the code wins and the document is stale.

## Documents

| Document | Source of truth for | Derived from |
|---|---|---|
| [TOKENS.md](TOKENS.md) | Colour, type, spacing, radius, shadow, motion, layout variables | `apps/user/src/design-system/tokens.css` |
| [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) §5 | Shared UI primitives, their variants and props (consolidated from the former `COMPONENTS.md`) | `apps/user/src/components/**` |
| [ROUTES.md](ROUTES.md) | Every mounted route in both applications | `apps/user/src/App.tsx`, `apps/admin/src/App.tsx` |
| [PAGES/](PAGES/) | Per-route-group layout, states and behaviour | The page components themselves |
| [APPS_ADMIN.md](APPS_ADMIN.md) | The separate `apps/admin` application | `apps/admin/src` |

## Architecture in one paragraph

Two independent React 19 + TypeScript + Vite applications share a NestJS backend. `apps/user` is the consumer/creator product (71 mounted routes) and carries its own admin centres under `/admin/*`. `apps/admin` is a separate staff console (12 routes) that covers finance, payouts and reconciliation. There is **no shared component package** between them — each ships its own `index.css` and components.

## Rules for editing this documentation

1. **Never invent token values.** Copy them from `tokens.css`. If a value is wrong, fix the CSS and then the table.
2. **Never claim a capability the backend does not have.** Where an endpoint is missing, write "not implemented" rather than describing an intention.
3. **Mark provenance.** Each page file states whether its data is live, partially wired, or static.
4. **Regenerate rather than repair.** If `tokens.css` or `App.tsx` changes materially, update the corresponding table in the same commit.

## Styling entry point

```
apps/user/src/index.css
  ├── @import "tailwindcss"          (Tailwind v4)
  ├── @import "./design-system/tokens.css"   ← all --ds-* variables
  ├── @import "./design-system/base.css"     ← element base + .tn-* / .glass-* utilities
  └── @import "./styles/auth.css" | "sidebar.css" | "wallet.css"
```

`apps/admin/src/index.css` is completely separate and does **not** import the `--ds-*` token layer.

## History

The Oct 2026 planning stubs — which described a pre-`apps/` prototype with `src/pages` and no backend — were **superseded and removed** during the 2026-11-27 documentation cleanup (formerly under `docs/_archive/design-2026-10/`). They are no longer available and must not be cited for current tokens, routes or data status.

Still-current implementation history is kept in place:

- `docs/design-system/TIKNP_RESPONSIVE_DESIGN_UPGRADE.md`
- `docs/design-system/TIKNP_RESPONSIVE_LAYOUT_BUGFIX.md`
- `docs/design-system/TIKNP_GLOBAL_TYPOGRAPHY_UPGRADE.md`
- `docs/design-system/HOME_PAGE_SIDEBAR_STYLE_AUDIT.md`
- `docs/design-progress/COIN_RECHARGE_PAGE_V3.md`
