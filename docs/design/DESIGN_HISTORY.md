# TikNP Design History (Index)

> **Purpose:** a dated **index** of the redesign and audit progress reports that produced the
> current design system — **not** a full merge. Each row is one line: what the report was, its
> date (or "not stated"), a one-line outcome, and status. Follow the source link for detail.
> **Design ≠ implemented:** "Complete" reflects the report's own claim at its date; it is not a
> re-verification. No status upgraded during consolidation (2026-11-27).
>
> **Siblings:** [`DESIGN_SYSTEM.md`](./DESIGN_SYSTEM.md) ·
> [`DESIGN_AUDIT.md`](./DESIGN_AUDIT.md) ·
> [`PAGE_DESIGN_SPECS.md`](./PAGE_DESIGN_SPECS.md) ·
> [`DESIGN_HISTORY.md`](./DESIGN_HISTORY.md) (this doc) ·
> [`../features/AUTHENTICATION.md`](../features/AUTHENTICATION.md),
> [`../features/USER_PROFILES.md`](../features/USER_PROFILES.md).

## Table of contents

1. [How to read this index](#1-how-to-read-this-index)
2. [Icon system lineage](#2-icon-system-lineage)
3. [Theme & element-colour lineage](#3-theme--element-colour-lineage)
4. [Desktop / TikTok redesign (accent conflict)](#4-desktop--tiktok-redesign-accent-conflict)
5. [Sidebar, responsive & layout](#5-sidebar-responsive--layout)
6. [Frontend profile & auth redesign](#6-frontend-profile--auth-redesign)
7. [Guides & checklists](#7-guides--checklists)
8. [Superseded history (archive)](#8-superseded-history-archive)
9. [Documents to extract from archive](#9-documents-to-extract-from-archive)
10. [Current status vs planned](#10-current-status-vs-planned)

---

## 1. How to read this index

- **Date** is the date printed in the source; "not stated" means the report carries no date.
- **Status** is the report's own claim (Complete / Implemented / In progress / Audit / Guide).
- Where two reports disagree (notably the **accent colour**), both are listed and the conflict is
  flagged, not resolved. See [`DESIGN_SYSTEM.md`](./DESIGN_SYSTEM.md) §2.4.

---

## 2. Icon system lineage

| Report | Date | Outcome (one line) | Status |
|---|---|---|---|
| [`ICON_AUDIT_REPORT.md`](../design-system/ICON_AUDIT_REPORT.md) | 2026-11-21 | Audited 98 files / ~85 Lucide icons; found tokens blue `#3B82F6` vs app pink; recommended `AppIcon`+tokens. | Audit complete |
| [`ICON_SYSTEM_FOUNDATION_REPORT.md`](../design-system/ICON_SYSTEM_FOUNDATION_REPORT.md) | 2026-11-21 (Phase 2) | Created `AppIcon`, `iconSizes` (xs..hero), `iconRegistry` (5 cats), `icon-system.css` (`--icon-color-*`). | Complete |
| [`ICON_VISUAL_UPGRADE_PROGRESS.md`](../design-system/ICON_VISUAL_UPGRADE_PROGRESS.md) | not stated (Phases 3.1–3.9) | All `apps/user/src/pages/**` migrated off `lucide-react`; component-level (3.10) pending. | In progress |

**Flow:** AUDIT → FOUNDATION → PROGRESS. Net: pages fully migrated; `ui.tsx` + `features/**`
still import `lucide-react`; `apps/admin` not migrated.

---

## 3. Theme & element-colour lineage

| Report | Date | Outcome (one line) | Status |
|---|---|---|---|
| [`TIKNP_GLOBAL_THEME_SYSTEM.md`](../design-system/TIKNP_GLOBAL_THEME_SYSTEM.md) | not stated | 5 modes (dark/light/pink/black/system), `tiknp_theme`, inline anti-flash script, `ThemeProvider` outermost. | Implemented |
| [`THEME_IMPLEMENTATION_AUDIT.md`](../design-system/THEME_IMPLEMENTATION_AUDIT.md) | not stated | Page-by-page Dark/Light/System matrix + light-mode blocker classes fixed (~67 glass, ~30 tints). | Complete |
| [`TIKNP_ELEMENT_COLOR_CUSTOMIZATION.md`](../design-system/TIKNP_ELEMENT_COLOR_CUSTOMIZATION.md) | not stated (export example 2026-11-22) | `--tint-*` layer: 10 categories, presets, import/export, contrast checks, `tiknp_theme_customization`. | Implemented |
| [`ELEMENT_COLOR_IMPLEMENTATION_AUDIT.md`](../design-system/ELEMENT_COLOR_IMPLEMENTATION_AUDIT.md) | not stated | ~90 tokens, engine, `AppearanceSettings`; reported 77 tests pass. | Implemented |
| [`TIKNP_PAGE_DESIGN_SYSTEM.md`](../design-system/TIKNP_PAGE_DESIGN_SYSTEM.md) | not stated | 15-page radius (sharp/soft/round) + density (compact/comfy/relaxed), `tiknp_page_design`. | Implemented |
| [`TIKNP_GLOBAL_TYPOGRAPHY_UPGRADE.md`](../design-system/TIKNP_GLOBAL_TYPOGRAPHY_UPGRADE.md) | not stated (build 2275 modules, 5.82 s) | 11-step fluid `--step-*` scale + `.tn-*` utilities, Inter. | Complete |

> **Drift to note:** `TIKNP_GLOBAL_THEME_SYSTEM.md` §3 says `:root` = dark and quotes accent
> `#F23868`/`#E83265`; the source `tokens.css` has `:root` = **light** and accent `#E86A92`
> (pink `#C08A5E`). Source wins; see `DESIGN_SYSTEM.md` §2.3–2.4.

---

## 4. Desktop / TikTok redesign (accent conflict)

| Report | Date | Outcome (one line) | Status |
|---|---|---|---|
| [`TIKNP_DESKTOP_LAYOUT_REDESIGN_REPORT.md`](../design-system/TIKNP_DESKTOP_LAYOUT_REDESIGN_REPORT.md) | not stated | Sidebar 260px, Feed rounded canvas, Profile 176px avatar; spec accent **`#F23868`**. | Complete |
| [`TIKTOK_REDESIGN_PROGRESS.md`](../design-system/TIKTOK_REDESIGN_PROGRESS.md) | not stated | Palette → **`#FE2C55`** / cyan `#25F4EE`; Phases A–D; ~115 files swept. | Complete |

> ⚠️ **Accent conflict:** DESKTOP report uses `#F23868`; TIKTOK progress uses `#FE2C55`; current
> token is `#E86A92`. The three values are **NOT reconciled** — see `DESIGN_SYSTEM.md` §2.4.
> Both reports also note **69 glassmorphism usages** remain in wallet/admin components.

---

## 5. Sidebar, responsive & layout

| Report | Date | Outcome (one line) | Status |
|---|---|---|---|
| [`HOME_PAGE_SIDEBAR_STYLE_AUDIT.md`](../design-system/HOME_PAGE_SIDEBAR_STYLE_AUDIT.md) | 2026-11-12 | Inventoried sidebar tokens/gradients/glass/shadows; base for later sidebar work. | Audit complete |
| [`TIKNP_RESPONSIVE_DESIGN_UPGRADE.md`](../design-system/TIKNP_RESPONSIVE_DESIGN_UPGRADE.md) | not stated | Wallet + shared shell responsive; added Wallet to mobile bottom nav; 320–1920. | Complete (manual QA not captured) |
| [`TIKNP_RESPONSIVE_LAYOUT_BUGFIX.md`](../design-system/TIKNP_RESPONSIVE_LAYOUT_BUGFIX.md) | not stated | `sidebar.css` 768px enforcement so mobile nav never renders on desktop. | Complete |
| [`COIN_RECHARGE_PAGE_V3.md`](../design-progress/COIN_RECHARGE_PAGE_V3.md) | not stated | Premium coin store on live `walletApi`; CSS coin hero; sticky summary; idempotency. | Complete |

---

## 6. Frontend profile & auth redesign

| Report | Date | Outcome (one line) | Status |
|---|---|---|---|
| [`PROFILE_PAGE_REDESIGN.md`](../frontend/PROFILE_PAGE_REDESIGN.md) | 2026-11-10 | Profile rewrite (glass, cover, stats, infinite gallery); live endpoints. | Complete (v1.0) |
| [`PROFILE_PAGE_VISUAL_UPGRADE.md`](../frontend/PROFILE_PAGE_VISUAL_UPGRADE.md) | 2026-11-10 | Premium visual pass (hero, gradient ring, tabs, modal, ~350 lines CSS). | Complete (v1.0) |
| [`AUTHENTICATION_DESIGN_UPGRADE_REPORT.md`](../frontend/AUTHENTICATION_DESIGN_UPGRADE_REPORT.md) | not stated | Split-screen auth + `components/auth/new/*` (15 files); flows preserved. | Complete |

> Profile docs quote `#F23868`; current token `#E86A92` (unreconciled). Auth report adds 25+
> `--ds-auth-*` tokens; `PAGES/auth.md` later records the `.auth-page`/`--auth-*` block as dead
> CSS — the two auth reports describe **different** auth designs (split-screen vs `tnl-*` card).

---

## 7. Guides & checklists

| Report | Date | Outcome (one line) | Status |
|---|---|---|---|
| [`THEME_UPGRADE_GUIDE.md`](../THEME_UPGRADE_GUIDE.md) | not stated | Element mapping for **3** themes (light/dark/pink "golden"); premium card/button/input patterns. | Guide |
| [`PAGE_UPGRADE_CHECKLIST.md`](../PAGE_UPGRADE_CHECKLIST.md) | not stated | Per-page golden-theme checklist; notes "default theme = golden (pink)". | Checklist |

> These two describe a **3-theme** model and a pink default; the 5-mode model (default `system`)
> is in `TIKNP_GLOBAL_THEME_SYSTEM.md`. The difference is **NOT reconciled**.

---

## 8. Superseded history (removed)

The **October 2026** planning stubs — which described a pre-`apps/` prototype with `src/pages`
and no backend — were **superseded and removed** during the 2026-11-27 documentation cleanup
(formerly under `docs/_archive/design-2026-10/`). They are no longer available. Do **not** cite
them for current tokens, routes or data status.

Current implementation history is kept in place (this index); the root `DESIGN_AUDIT.md`
(2026-11-21) was consolidated into [`DESIGN_AUDIT.md`](./DESIGN_AUDIT.md).

---

## 9. Documents formerly flagged for extraction (now unavailable)

Two documents in the removed archive were flagged as worth extracting (content still useful, but
they described the older prototype). **They were not extracted, and the archive has since been
deleted**, so they are no longer available:

| Document | Former path | Why it mattered |
|---|---|---|
| **USER_JOURNEYS.md** | `docs/_archive/design-2026-10/ui-ux/USER_JOURNEYS.md` (also `premium-ui-ux/08_USER_JOURNEYS.md`) | End-to-end flows by role; relevant to page specs. |
| **SCREEN_SPECIFICATIONS.md** | `docs/_archive/design-2026-10/ui-ux/SCREEN_SPECIFICATIONS.md` | Per-screen layout detail; complements `PAGE_DESIGN_SPECS.md`. |

**Status:** NOT extracted; source files removed with the archive. Recover only from an external
backup or version control if one exists; otherwise treat as lost.

---

## 10. Current status vs planned

| Layer | Produced by | Current status | Planned |
|---|---|---|---|
| Icons | audit → foundation → progress | pages migrated | component-level 3.10 (awaiting approval); admin |
| Theme | theme system + audit | dark/light/pink implemented | black/system CSS unverified; backend sync |
| Element colour | customization + audit | `--tint-*` + presets | backend sync |
| Per-page | page-design system | 15 pages, radius/density | more pages; backend |
| Typography | typography upgrade | 11-step scale | reconcile step count (7/11/12) |
| Desktop/TikTok | desktop + tiktok reports | complete per reports | accent NOT reconciled; glass residue |
| Responsive | upgrade + bugfix | code complete | manual 375/430 QA |
| Profile/Auth | frontend reports | complete per reports | accent + auth-design drift |
| Archive | design-2026-10 | **removed** (2026-11-27) | not extracted; recover from backup if needed |

*Index compiled 2026-11-27; dates and outcomes preserved from sources; unknowns marked "not
stated".*