# TikNP Design Audit (Consolidated)

> **Scope:** every mounted page in `apps/user` and `apps/admin`, plus the audit-only
> `features/live` and the shared primitive layers they consume.
> **Method:** static source inspection on **2026-11-21** (no browser rendering). Consolidated
> 2026-11-27 from the repo-root `DESIGN_AUDIT.md` (1094 lines) without upgrading any status.
> **Evidence rule:** a gap is listed only where visible in source; hex counts are lexical
> occurrences of `#rgb`/`#rrggbb`, not unique colours.
>
> **Siblings:** [`DESIGN_SYSTEM.md`](./DESIGN_SYSTEM.md) ·
> [`PAGE_DESIGN_SPECS.md`](./PAGE_DESIGN_SPECS.md) ·
> [`DESIGN_HISTORY.md`](./DESIGN_HISTORY.md) ·
> [`../features/AUTHENTICATION.md`](../features/AUTHENTICATION.md),
> [`../features/USER_PROFILES.md`](../features/USER_PROFILES.md).
> **Design ≠ implemented:** this audit describes the 2026-11-21 snapshot; it is not a live
> re-verification. Re-run the commands in §8 before acting on any count.

## Table of contents

1. [One-sentence finding](#1-one-sentence-finding)
2. [The ten systemic gaps](#2-the-ten-systemic-gaps)
3. [Measurement snapshot](#3-measurement-snapshot)
4. [Cross-cutting gaps](#4-cross-cutting-gaps)
5. [Data-honesty gaps](#5-data-honesty-gaps)
6. [Page-by-page summary](#6-page-by-page-summary)
7. [Remediation plan (P0–P2)](#7-remediation-plan-p0p2)
8. [Verification & method](#8-verification--method)
9. [Appendix A — style-layer duplication](#9-appendix-a--style-layer-duplication)
10. [Appendix B — text corruption](#10-appendix-b--text-corruption)
11. [Appendix C — route drift (73 vs 71)](#11-appendix-c--route-drift-73-vs-71)
12. [Current status vs planned](#12-current-status-vs-planned)

---

## 1. One-sentence finding

The design system is **documented but not consumed**: `tokens.css` is imported everywhere, yet
**0** page or feature components referenced `var(--ds-*)` at audit time; the UI was built from
four-or-more parallel palettes, five page shells, at least seven tab treatments, and several
duplicate primitive layers.

> **Consolidation note (2026-11-27):** the token file has since grown to **765 lines** with
> `--tint-*` defaults (114 occurrences) and 5 theme blocks. The "0 `var(--ds-*)`" claim is the
> 2026-11-21 snapshot and was **NOT re-measured** here — treat as historical evidence, not a
> current fact.

---

## 2. The ten systemic gaps

| # | Gap | Evidence (2026-11-21) | Impact | Severity |
|---|---|---|---|---|
| 1 | **Design tokens not used by pages** | `var(--ds-*)` across audited page/feature files: **0**. Token primitives `components/ui/{Button,Card,Input}.tsx`: **0 importers**. | Brand/theme change needs editing hundreds of literals; light mode impossible. | P0 |
| 2 | **Four+ colour systems** | `--ds-*` (`tokens.css`), `--wallet-*` (`wallet.css`, different values), `--auth-*` (`auth.css`, duplicate values), pre-token admin palette (`#9CA3B4`, ~295×), token primitives. | Same-looking components don't match; `2xl` = 24px (CSS) vs 16px (Tailwind). | P0 |
| 3 | **Duplicate primitive libraries** | `ui.tsx` (28 exports) vs orphan `ui/{Button,Card,Input}.tsx`; 5 tab impls; 4 verified-badge impls; 3 status-colour maps; 3 provider-selection UIs. | Two `Button` contracts; fixes applied N times. | P1 |
| 4 | **Broken CSS contracts** | `.wallet-premium-card` (38 uses), `.wallet-page-shell` (8 pages), `.wallet-sub-hero*` (8), `recharge-*` (45), `.up-pill--active`, ~700 lines `.live-*` referenced-but-undefined/never-used. | Wallet sub-pages render uncarded/unpadded; recharge hero/summary/CTA stack as divs. | P0 |
| 5 | **Committed text corruption** | **25 files** with U+FFFD; **30 files** with UTF-8 BOM; double-encoded `â€”`/`Â·`/`â†’`/`Ã—` in several admin files. | Users see replacement glyphs in headings, KPIs, dates, separators. | P0 |
| 6 | **Dialogs/overlays inaccessible** | `ui.Dialog` no `role`/`aria-modal`/Escape/trap/restore; `SecurityCenter`, `LiveCreatorStudioPage`, `EditPost`, `ReportDialog` re-implement with same holes; Auth modal adds ARIA but no trap/restore. | Keyboard/SR users tab behind destructive dialogs. | P0 |
| 7 | **State design inconsistent / faked** | 3 loading styles; missing error paths (Help, Comments, Saved, Withdrawal); fake `setTimeout` submits; demo arrays as live KPIs. | Users can't tell empty vs failed vs demo. | P0 |
| 8 | **Navigation integrity** | `/short-dramas`, `/terms`, `/privacy`, `/admin/governance` have no route; `apps/admin` nav targets `/admin/*` but routes mount at root; two routers (`src/App.tsx` dead, `src/app/App.tsx` live). | Dead links, wrong active states, docs point at wrong file. | P1 |
| 9 | **Five page-shell archetypes** | `h-full flex`+inner scroll; `min-h-screen`; `.wallet-page`; sticky custom shell; centred auth. Max widths 480/1152/1200/1280/1400/1480/1500/1600/7xl. | Every page invents padding/scroll/header. | P1 |
| 10 | **Responsive failures at 375/430px** | `Tabs` no scroll wrapper (8–21 tabs); tables in `overflow-hidden`; hover-only menus/metadata; `profile-video-grid` fixed 3-col; EditProfile actions scroll away. | Mobile users lose columns, tabs, controls. | P1 |

---

## 3. Measurement snapshot

Full per-page table (lines / hex / inline `style` / `ui` import / data) is in the root
`DESIGN_AUDIT.md` §2. Headline rows (2026-11-21):

| Page / feature | Lines | Hex | Data |
|---|---:|---:|---|
| `Feed.tsx` | 775 | 74 | Live |
| `Explore.tsx` | 434 | 107 | Live + demo fallback |
| `Search.tsx` | 641 | 104 | **Demo** |
| `Profile.tsx` | 1156 | 23 | Live |
| `Saved.tsx` | 614 | 48 | **Demo** |
| `Messages.tsx` | 565 | 83 | Live + demo picker |
| `Wallet.tsx` | 386 | 1 | Live |
| `CoinRecharge.tsx` | 336 | 23 | Live |
| `Withdrawal.tsx` | 251 | 105 | **Demo** |
| `LiveCreatorStudioPage.tsx` | 1036 | 105 | Live |
| `Settings.tsx` | 441 | 97 | Partial |
| `ContentAnalytics.tsx` | 13 | 0 | **Demo stub** |
| `SearchIntelligence.tsx` | 439 | 137 (highest) | Static |
| `Help.tsx` | 407 | 106 | Static |

> `Saved.tsx`, `Comments.tsx`, `Studio.tsx` consume `videos: any[] = []` exported by
> `VideoDetail.tsx`, so their video branches are **dead at runtime**.

---

## 4. Cross-cutting gaps

- **4.1 Token architecture (P0):** zero adoption; muted grey split (`#A7AAB5`/`#747986` tokens
  vs `#9CA3B4` in admin); Tailwind↔token radius collision; light mode overrides only ~5 tokens;
  `apps/admin` re-declares palette (`#F8F8FA` vs user `#F8F9FC`).
- **4.2 Parallel implementations (P1):** Tabs, Verified mark, Status colour, Provider selection,
  Search field, Empty state, Toast, Dialog — each with multiple impls (see root §4.2).
- **4.3 Typography/spacing/radius drift (P1):** titles `text-xl` vs `text-2xl` vs `tn-h1` vs
  none; 9 max-width caps; icon sizes 13–28 inline with no scale.
- **4.4 State design (P0):** loading (Loader2 / Skeleton / `animate-pulse` / none); error (real
  retry on some, `console.error` only on Settings, none on Help/Comments/Saved/scaffolds); fake
  `setTimeout` progress; dead states (`draft-saved`, `autoScroll`, `cancelled`/`pending`).
- **4.5 Accessibility (P0):** dialog a11y holes; clickable non-controls; tabs lack
  `role="tab"`/`aria-selected`; chat lacks `aria-live`/`role="log"`; forms lack
  `aria-invalid`/`aria-describedby`; no `aria-live` for feedback.
- **4.6 Responsive (P1):** see gap #10.
- **4.7 Content integrity (P0):** 25 U+FFFD files, 30 BOM files, double-encoded UTF-8, literal
  `?` used as icon, KPIs rendering U+FFFD (20 in AdminPlatformPerformance, 6 in AdminHR, 11 in
  Admin).
- **4.8 Data honesty (P0):** see §5.
- **4.9 Dead code / orphans (P2):** `src/App.tsx`, `UploadIndex.tsx` (0 bytes), `FeedOld.tsx`,
  `AdminGovernance.tsx`, `GovernanceCenter.tsx`, 4 `apps/admin` orphans, `ui/{Button,Card,Input}.tsx`,
  ~21 KB unreferenced wallet components, `EditPost` unlinked, `ContentAnalytics` unlinked.
- **4.10 Navigation / route integrity (P1):** missing targets table (root §4.10); all `/admin/*`
  unguarded; `apps/admin` nav/logout paths wrong; `/profile/edit` declared after `/profile/:id`
  (works only via router ranking).

---

## 5. Data-honesty gaps

These pages present fabricated or demo data as if live. **Do not describe them as working.**

| Page | Honesty gap | Evidence |
|---|---|---|
| **Studio** (`/studio`) | Copy claims "Metrics pulled from your TikNP account" while rendering `demoOverviewMetrics`; only earnings is live. | root §5.6 |
| **AdminDiscovery** (`/admin/discovery`) | Fabricates impressions, engagement, hashtag counts, creators, experiments; sibling pages claim "nothing is fabricated". | root §5.8 |
| **AdminPlatformPerformance** (`/admin/performance`) | Charts drawn from `(i % 3)`/`(i % 4)`; 20 KPIs render U+FFFD; time range only changes a caption. | root §5.8 |
| **Search** (`/search`) | Entirely demo (`src/data/demo`), no network call, simulated 400 ms loading; looks like real search. | root §5.2, `PAGES/feed-social.md` |
| **ContentAnalytics** (`/studio/analytics`) | 13-line hardcoded stub (45.2K/12s/8.4%/1.2K), labelled "(demo)"; unguarded. | `PAGES/creator.md` |
| **NepalMarketCenter** | Presents config defaults as "approved" values. | root §5.8 |
| **Earnings / PayoutHistory** | Plausible money from mocks (`mockPayouts`, `WD-DEMO-*`). | `PAGES/wallet.md` |
| **Messages / Notifications / Wallet** | Demo user ids POSTed to live endpoint; faked follow-back; Add-Money amount discarded while UI implies purchase. | root §4.8 |
| **Saved / MessageRequests / Followers / Comments** | Demo-only (`src/data/demo` / imported `videos`). | `PAGES/feed-social.md` |

---

## 6. Page-by-page summary

Full detail in root `DESIGN_AUDIT.md` §5 and in [`PAGE_DESIGN_SPECS.md`](./PAGE_DESIGN_SPECS.md).
Condensed:

| Group | Pages | Headline gaps |
|---|---|---|
| Auth | `/auth`, `AuthPanel`, `AuthModal` | `.auth-page`/`--auth-*` dead; Terms/Privacy no route; modal no trap/restore; 50 hex, 0 tokens |
| Feed/discovery | `/`, `/explore`, `/search`, `/hashtag` | 74/107/104/36 hex; `/search` demo; Explore silent demo fallback; U+FFFD |
| Profile/social | `/profile*`, `/followers`, `/following`, `/watch`, `/post`, `/saved` | Profile reuses wallet shell; 3 loading treatments; Saved demo + hover-only kebab |
| Inbox | `/inbox`, `/inbox/requests`, `/notifications` | Messages 86 hex; requests demo; Notifications 3rd token family (`--wallet-*`) |
| Wallet/earnings | `/wallet*`, `/gifts`, `/earnings*` | undefined `wallet-page-shell`/`recharge-*`; Withdrawal demo; fee copy contradictory |
| Creator/LIVE | `/upload`, `/upload/edit`, `/studio`, `/studio/analytics`, `/live*` | EditPost orphan; analytics stub; LiveRoom dev diagnostics in UI; 700 lines `.live-*` unused |
| Settings/help | `/settings*`, `/help` | 97 hex; update-password PATCHes profile; sub-routes static/demo; Help 0 `aria-*` |
| Admin centres | `/admin/*` (29) | none guarded; none call backend; 10 scaffold clones; HR 21 tabs |
| `apps/admin` | 13 mounted | nav paths wrong; `/moderation`→AuditLogs; 8/13 heading-only; no route guard |

---

## 7. Remediation plan (P0–P2)

### P0 — before new UI work (1–2 sprints)

1. **Restore text integrity** — replace U+FFFD (25 files, App. B), strip BOMs (30 files), fix
   double-encoded separators; add pre-commit check for `\uFFFD`, BOM, `â€`.
2. **Fix broken CSS contracts** — define or remove `.wallet-premium-card`, `.wallet-page-shell`,
   `.wallet-sub-hero*`, `recharge-*`, `.up-pill--active`; delete/wire unused `.live-*`.
3. **Make dialogs accessible** — `role="dialog"`, `aria-modal`, `aria-labelledby`, Escape, focus
   trap + restore in `ui.Dialog`; replace SecurityCenter/LiveStudio/EditPost overlays.
4. **Stop presenting demo as live** — `data-status` badge per page/panel; remove "Metrics pulled
   from your account"; label/remove fabricated admin metrics.
5. **Fix destructive/incorrect wiring** — Settings update-password must not PATCH profile; fix
   privacy stale closure; wire/remove Add-Money discard; make revoke/suspend/assign/accept work
   or be visibly disabled.
6. **Fix broken navigation** — add/remove `/short-dramas`; point Auth footer at
   `/settings/privacy` + real terms; remove/mount `/admin/governance`; fix `apps/admin` nav/logout.

### P1 — systemic consistency (2–4 sprints)

7. **Consume tokens** — migrate `ui.tsx` + one page group at a time to `--ds-*`; add
   `--ds-text-subtle` or replace `#9CA3B4`; document Tailwind↔token radius mapping.
8. **Consolidate primitives** — ship `PageHeader`, `PageShell`, `Field`, `Select`, `DataTable`,
   `StatusBadge`, `Dialog`, `Menu`, `EmptyState`, `ErrorState`, `Skeleton`; delete orphan
   `ui/*`; remove unreferenced wallet components.
9. **Unify tabs & tables** — horizontal scroll, ARIA tabs, optional URL sync; standardise table
   overflow + `<th scope>`.
10. **Unify state design** — one loading/error/empty pattern; remove `console.error`-only and
    fake `setTimeout` submits (or label as simulation).
11. **Responsive pass 375/430** — tabs, tables, hover-only controls, fixed grids, sticky action
    bars, EditProfile actions, LiveRoom chat height.
12. **Financial display discipline** — one coin/currency formatter (`tabular-nums`); one fee/net
    presentation from backend; remove client-side 10% maths and contradictory fee copy.

### P2 — hygiene & polish

13. Delete/route orphans (`src/App.tsx`, `UploadIndex.tsx`, `FeedOld.tsx`, `AdminGovernance.tsx`,
    `GovernanceCenter.tsx`, 4 `apps/admin` orphans).
14. Collapse 10 scaffold centres into one data-driven `BackendRequiredPage`; reduce 21-tab HR page.
15. Replace placeholder glyphs (`?`, U+FFFD, `♥`, `💬`) with the icon set; define icon-size scale.
16. Page `<title>`/heading hierarchy + skip links; contrast audit for `--ds-text-muted` on
    `--ds-surface`.
17. Fix typos/dead state (`Conversation.time`, `myId` ternary, `_i`, `autoScroll`, `draft-saved`,
    `ResultStatus` dead branches).
18. Correct docs: point `ROUTES.md` at `src/app/App.tsx`, record route count, note admin nav
    mismatch, add this audit file.

---

## 8. Verification & method

```powershell
# hex / inline styles / primitive imports per page
Get-ChildItem apps/user/src/pages/*.tsx, apps/user/src/features/live/pages/*.tsx | ForEach-Object { ... }

# token usage in audited page/feature files (result: 0 at 2026-11-21)
Get-ChildItem apps/user/src/pages, apps/user/src/features/live/pages | ForEach-Object { [regex]::Matches($text,'var\(--ds-') }

# U+FFFD and BOM scan (results: 25 / 30 files)
[IO.File]::ReadAllText($file).Contains([char]0xFFFD)
[IO.File]::ReadAllBytes($file)[0..2] -eq 0xEF,0xBB,0xBF

# route counts
Select-String -Path apps/user/src/app/App.tsx -Pattern '<Route path='
Select-String -Path apps/admin/src/App.tsx -Pattern '<Route '
```

**Caveats:** no browser rendering; hex counts lexical (include comments/gradients/shadows);
line numbers drift after edits; "0 tokens" = `var(--ds-*)` only (some pages use `--wallet-*`/
`--auth-*`).

---

## 9. Appendix A — style-layer duplication

```
apps/user/src/index.css
├── @import tailwindcss
├── @import design-system/tokens.css   --ds-*      (unused by pages at audit)
├── @import design-system/base.css     .tn-* utilities
├── @import styles/wallet.css          --wallet-*  (different values)
├── @import styles/sidebar.css         .tn-nav-*
└── @import styles/auth.css            --auth-*    (duplicate values)
    + legacy --color-* aliases
    + .glass-* duplicated in index.css and base.css
    + .live-* (~700 lines, unreferenced)
apps/admin/src/index.css               own --color-* palette, no --ds-*
```

---

## 10. Appendix B — text corruption

**25 files with U+FFFD:** `components/Shell.tsx`,
`components/wallet/dashboard/WalletAnalytics.tsx`,
`features/live/pages/LiveDiscoveryPage.tsx`, `pages/Admin.tsx`, `pages/AdminGovernance.tsx`,
`pages/AdminHR.tsx`, `pages/AdminPlatformPerformance.tsx`, `pages/AuditLog.tsx`,
`pages/CoinTxMgmt.tsx`, `pages/Comments.tsx`, `pages/ContentModeration.tsx`, `pages/Earnings.tsx`,
`pages/Explore.tsx`, `pages/Feed.tsx`, `pages/Followers.tsx`, `pages/FollowingList.tsx`,
`pages/Help.tsx`, `pages/Messages.tsx`, `pages/PayoutMgmt.tsx`, `pages/PrivacySecurity.tsx`,
`pages/Security.tsx`, `pages/TransactionHistory.tsx`, `styles/auth.css`,
`apps/admin/src/pages/AuditLog.tsx`, `apps/admin/src/pages/PayoutMgmt.tsx`.

**30 BOM-encoded files:** all live WebRTC modules, `app/App.tsx`, wallet dashboard components,
`SidebarDataContext.tsx`, `Wallet.tsx`, `CoinRecharge.tsx`, `PaymentReview.tsx`,
`PaymentHistory.tsx`, `TxDetail.tsx`, `GiftCatalog.tsx`, `Withdrawal.tsx`,
`MessageRequests.tsx`, `LiveRoomPage.tsx` (+ others).

> **Status:** NOT re-verified at consolidation. Re-run the scan before remediation.

---

## 11. Appendix C — route drift (73 vs 71)

| Source | Claim | Actual |
|---|---|---|
| `docs/design/ROUTES.md` | 71 user routes, generated from `src/App.tsx` | **73** routes in `src/app/App.tsx`; `src/App.tsx` is dead/absent at consolidation |
| `docs/design/ROUTES.md` | 13 admin destinations | 16 `<Route>` entries, 13 mounted pages |
| `docs/design/APPS_ADMIN.md` | 12 mounted pages, 4 orphans | confirmed; plus every nav path wrong |
| `Shell.tsx` | `/short-dramas` | no route |
| `Auth.tsx` | `/terms`, `/privacy` | no route; catch-all redirect |
| `Admin.tsx` | `/admin/governance` | no route; catch-all redirect |
| `docs/design/COMPONENTS.md` | `VideoCard`, `FollowListItem` shared | zero importers |

> **Consolidation re-measure (2026-11-27):** `apps/user/src/app/App.tsx` now yields **78**
> `<Route path=` occurrences; `apps/admin/src/App.tsx` yields **16** `<Route ` entries. The
> 71 / 73 / 78 figures are **NOT reconciled** — the route count is a moving target. Do not assert
> a single number without re-running the command in §8.

---

## 12. Current status vs planned

| Item | Current status (2026-11-21 snapshot) | Planned |
|---|---|---|
| Token adoption | 0 `var(--ds-*)` in pages | P1 migrate to `--ds-*` |
| Colour systems | 4+ parallel | P1 consolidate |
| Primitives | duplicated | P1 consolidate + delete orphans |
| CSS contracts | broken (`wallet-*`, `recharge-*`) | P0 define/remove |
| Text integrity | 25 U+FFFD / 30 BOM | P0 restore + pre-commit check |
| Dialog a11y | holes | P0 fix |
| State design | faked/inconsistent | P0/P1 unify |
| Navigation | dead links, admin path mismatch | P0 fix |
| Page shells | 5 archetypes | P1 `PageShell` |
| Responsive 375/430 | failing | P1 pass |
| Data honesty | demo-as-live | P0 label/remove |
| Route count | 71/73/78 unreconciled | P2 correct docs |

*Consolidated 2026-11-27 from root `DESIGN_AUDIT.md`; no finding upgraded or downgraded.*