# Design System Upgrade Plan

> Created 2026-11-21. Scope: whole-system, foundation-first. Source audit: `DESIGN_AUDIT.md`.

## Phase 0 — Foundation (in progress)
- [x] **Token/primitive unification**: `components/ui.tsx` now uses `--ds-*` (0 hex literals remaining). `ui/Button.tsx` and `ui/Input.tsx` aligned to DS contract/props/aria. `ui/Card.tsx` already tokenized (verify on use).
- [x] **CSS contracts**: added missing `.wallet-page-shell`, `.wallet-premium-card`, `.wallet-sub-hero*`, `recharge-hero*`, `.recharge-main-grid*`, `.recharge-summary*`, `.recharge-trust-grid`, `.recharge-cta-wrap*` in `styles/wallet.css`. `.up-pill--active` still pending audit.
- [x] **A11y baseline**: `Dialog` has role/aria-modal/label, Escape, focus trap, focus restore. `Tabs` has scroll wrapper + tab roles/aria-selected. `Input`/`Textarea` support error/helper + aria-invalid/describedby. `Tooltip` keyboard/focus. `Progress` progressbar aria.
- [~] **Route/nav integrity**: fixed dead `/short-dramas` (Shell), added `/terms`, `/privacy`, `/admin/governance` routes, Auth footer uses `<Link>`. Fixed `apps/admin` nav/logout/login paths to match router base. Remaining: admin role guards, doc updates.
- [ ] **Encoding/corruption**: Auth footer © fixed; full U+FFFD/BOM/double-encoding batch still pending (25 files per audit).
- [ ] **Doc sync**: update `docs/design/README.md`, `ROUTES.md`, page specs with verified status and audit links.

## Phase 1 — Shared layout & state patterns
- [ ] Standardize page shells (app, dashboard, wallet, auth, admin) on tokenized layout primitives.
- [ ] Standardize loading/error/empty states via shared components.
- [ ] Standardize chart/table wrappers with responsive overflow, empty state, and "demo data" labeling.

## Phase 2 — Page-group migration (by priority)
- [ ] Auth/settings/help (high trust, small surface)
- [ ] Wallet/earnings (financial integrity, broken CSS contracts)
- [ ] Feed/discovery/profile/social (highest traffic)
- [ ] Creator/LIVE (complex stateful flows)
- [ ] Admin centres (`apps/user/admin/*`, then `apps/admin`)

## Phase 3 — Cleanup
- [ ] Remove dead routers/pages/components after migration.
- [ ] Consolidate or delete parallel style systems (`--wallet-*`/`--auth-*` mapped to `--ds-*` where possible).
- [ ] Visual regression pass at 375/430/768/1024/1440 with reduced-motion and keyboard checks.

## Verification per batch
- `git diff --check`
- `pnpm -C apps/user lint` / `typecheck` / `build` (if available)
- Manual keyboard pass: Tab, Shift+Tab, Escape, Enter/Space on dialogs/tabs/menus
- Grep guards: no new hardcoded hex in migrated files; no U+FFFD/BOM in touched files.
