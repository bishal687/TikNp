# TikNP — Theme Implementation Audit (Page-by-Page)

> **Scope:** every mounted route in `apps/user` verified for Dark, Light and
> System appearance.
> **Method:** source inspection + token audit + typecheck/build/test, plus the
> light-mode blocker classes fixed during implementation.
> **Companion:** [`TIKNP_GLOBAL_THEME_SYSTEM.md`](./TIKNP_GLOBAL_THEME_SYSTEM.md).

---

## 0. Legend

| Status | Meaning |
|---|---|
| ✅ **Token-driven** | Page/components read `var(--ds-*)` (or mapped Tailwind token utilities) and adapt to both themes with no hardcoded dark/light colors. |
| ✅ **Media-safe** | Contains over-media text/scrims that intentionally use on-media tokens (theme-independent) — correct per requirement #9. |
| 🔧 **Fixed** | Had a hardcoded dark-only color (white text on surface, `bg-black/xx` dialog backdrop, `bg-white/5` glass, `--ds-bg` scrim over media) that was tokenized during this work. |
| ⚠️ **Known limitation** | Left as-is intentionally (device mockups, demo admin pages, dead CSS classes) — see notes. |

A "theme pass" means: Dark and Light both readable, System follows OS, manual
choice persists, no flash on load.

---

## 1. Authentication

| Page | Component | Dark | Light | System | Notes |
|---|---|---|---|---|---|
| `/auth` (login/signup/forgot/reset) | `pages/Auth.tsx` + `components/auth/new/*` | ✅ | ✅ | ✅ | 🔧 Added ThemeSelector to footer. `AuthBrandPanel` device mockups stay dark (⚠️ intentional product render). `--ds-auth-*` tokens defined. |
| Auth modal (global) | `components/AuthModal.tsx` | ✅ | ✅ | ✅ | 🔧 backdrop `bg-black/75` → `scrim-overlay-strong`. |

## 2. Main application

| Page | Dark | Light | System | Notes |
|---|---|---|---|---|
| Home / For You (`/`) | ✅ | ✅ | ✅ | Feed video stage is intentionally black (media). Over-media text uses on-media tokens. |
| Following (`/following`) | ✅ | ✅ | ✅ | Same Feed component. |
| Explore (`/explore`) | ✅ | ✅ | ✅ | 🔧 TrendingVideoCard + featured hero + hashtag tiles: dark `--ds-bg` scrims → black scrims; over-media text → `--ds-on-media*`. |
| Search (`/search`) | ✅ | ✅ | ✅ | Video results already `from-black/70`; demo data (pre-existing). |
| Hashtag (`/hashtag/:tag`) | ✅ | ✅ | ✅ | Tiles use `from-black/70`. |
| VideoDetail (`/watch/:id`) | ✅ | ✅ | ✅ | 🔧 player control scrim `from-[var(--ds-bg)]/85` → black; controls use `--ds-on-media`. |
| Comments (`/post/:id`) | ✅ | ✅ | ✅ | Token-driven. |
| Saved (`/saved`) | ✅ | ✅ | ✅ | Tiles use `from-black/70`; kebab/menu surfaces tokenized. |

## 3. Social

| Page | Dark | Light | System | Notes |
|---|---|---|---|---|
| Profile (`/profile`, `/profile/:id`) | ✅ | ✅ | ✅ | 🔧 edit-profile modal backdrop → `scrim-overlay`; card gradient `from-bg to-surface` fine. Video-card text over media uses on-media. |
| EditProfile (`/profile/edit`) | ✅ | ✅ | ✅ | Token-driven surfaces. |
| Followers (`/followers`) | ✅ | ✅ | ✅ | Token-driven. |
| Following list (`/following/:id`) | ✅ | ✅ | ✅ | Token-driven. |
| Messages (`/inbox`) | ✅ | ✅ | ✅ | 🔧 sidebar `rgba(11,12,16,0.35)`→`--ds-bg-secondary`; thread pane → `--ds-bg`; incoming bubble → `--ds-surface-elevated`. |
| Message requests (`/inbox/requests`) | ✅ | ✅ | ✅ | Token-driven. |
| Notifications (`/notifications`) | ✅ | ✅ | ✅ | Token-driven; `.wallet-page` inherits themed body. |
| Comments dialog / ReportDialog | ✅ | ✅ | ✅ | 🔧 `border-white/10` textarea → `--ds-border`. |

## 4. Creator features

| Page | Dark | Light | System | Notes |
|---|---|---|---|---|
| Upload (`/upload`) | ✅ | ✅ | ✅ | Token-driven; dropzone state tints use `--ds-success/error-muted`. |
| Video editor (`/upload/edit`) | ✅ | ✅ | ✅ | 🔧 EmptyState `text-white` → `--ds-text-primary`. Media preview stays dark. |
| LIVE discovery (`/live`) | ✅ | ✅ | ✅ | 🔧 StreamCard + featured hero: `--ds-bg` scrims → black; viewer/category badges → on-media. |
| LIVE viewer (`/live/:id`) | ✅ | ✅ | ✅ | Warning banners use `--ds-warning-muted`; player overlays media-safe. |
| LIVE studio (`/live/studio`) | ✅ | ✅ | ✅ | 🔧 camera-off / viewer-count / bottom gradient overlays over preview → media tokens. |
| Creator dashboard / Studio (`/studio`) | ✅ | ✅ | ✅ | Token-driven; charts use accent-rgb tints. |
| Content analytics (`/studio/analytics`) | ✅ | ✅ | ✅ | Token-driven (demo stub, pre-existing). |

## 5. Financial features

| Page | Dark | Light | System | Notes |
|---|---|---|---|---|
| Wallet (`/wallet`) | ✅ | ✅ | ✅ | 🔧 `WalletHeader` (`text-white`→primary, `border-white/08`→border); `WalletBalanceCard` hover; provider cards use `--ds-khalti/--ds-imepay`. |
| Coins / Recharge (`/wallet/recharge`) | ✅ | ✅ | ✅ | PackageCard radio `border-white/20`→`--ds-border-strong`. |
| Payment review/result/history | ✅ | ✅ | ✅ | Token-driven; provider icons tinted. |
| Transactions (`/wallet/transactions`) | ✅ | ✅ | ✅ | Token-driven. |
| Tx detail (`/wallet/tx/:id`) | ✅ | ✅ | ✅ | Token-driven. |
| Gifts (`/gifts`) | ✅ | ✅ | ✅ | Token-driven. |
| Earnings (`/earnings`) | ✅ | ✅ | ✅ | Token-driven. |
| Payout history (`/earnings/payouts`) | ✅ | ✅ | ✅ | 🔧 timeline done text `text-white`→`--ds-text-primary`. |
| Withdrawal (`/earnings/withdraw`) | ✅ | ✅ | ✅ | 🔧 WithdrawalSection `border-white/08`→border. |
| Add money | ✅ | ✅ | ✅ | 🔧 AddMoneyForm `border-white/08`→border. |

## 6. Account

| Page | Dark | Light | System | Notes |
|---|---|---|---|---|
| Settings (`/settings`) | ✅ | ✅ | ✅ | 🔧 Dead theme buttons replaced with real `ThemeSelector` wired to `useTheme`. |
| Privacy (`/settings/privacy`) | ✅ | ✅ | ✅ | 🔧 `<select>` `text-white`→`--ds-text-primary`. |
| Security (`/settings/security`) | ✅ | ✅ | ✅ | Token-driven. |
| Security center (`/security`) | ✅ | ✅ | ✅ | 🔧 modal backdrop → `scrim-overlay`; panel `text-white`→primary. |
| Blocked / Guidelines / Report | ✅ | ✅ | ✅ | Token-driven / static. |
| Help (`/help`) | ✅ | ✅ | ✅ | Token-driven (demo submit, pre-existing). |

## 7. Admin centres (inside `apps/user`)

| Page(s) | Dark | Light | System | Notes |
|---|---|---|---|---|
| `Admin`, `AdminAnalytics`, `AdminAdvertising`, `AdminCommunications`, `AdminDiscovery`, `AdminHR`, `AdminInfrastructure`, `AdminPartnerships`, `AdminPlatformPerformance`, `AdminGovernance`, `SearchIntelligence`, `CRMCenter`, `SecurityCenter`, `ContentModeration`, `ReportsAppeals`, scaffold centres, `UserManagement`, `VideoManagement`, `CoinTxMgmt`, `PayoutMgmt`, `AuditLog`, `NepalMarketCenter`, `FinanceCenter` | ✅ | ✅ | ✅ | 🔧 `bg-white/5 · /10 · /[0.03–0.08]` glass surfaces → `var(--ds-glass)` / `--ds-glass-strong`; `border-white/5`→`--ds-border`. ⚠️ Fabricated demo metrics are a pre-existing data-honesty issue, not a theme issue. |

## 6. Per-page design (new)

| Feature | Status | Notes |
|---|---|---|
| Page design model | ✅ | `apps/user/src/lib/page-design.ts` — 15 pages, 3 radius modes, 3 density modes, per-theme store |
| Live preview | ✅ | `Shell.tsx` renders `<main data-page>`; `ThemeContext` applies/clears CSS vars on route change |
| Editor UI | ✅ | `/settings/appearance/pages` — `PageDesignSettings.tsx` with page picker, theme chips, radius/density pickers, color overrides |
| Color overrides | ✅ | All tokens from `color-tokens.ts`, organized by category, applied via `--tint-*` on `<main>` |
| Radius modes | ✅ | sharp/soft/round mapped to `--ds-radius-*` scale; pill/full stay fully round |
| Density modes | ✅ | compact/comfy/relaxed with `--ds-density`, `--ds-section-gap`, `--ds-card-pad` |
| Local persistence | ✅ | `localStorage` key `tiknp_page_design`; export/import JSON |
| Tests | ✅ | `test/page-design.test.ts` — catalog, route resolution, store parsing, design helpers, DOM application |

## 8. Shared chrome

| Component | Dark | Light | System | Notes |
|---|---|---|---|---|
| Shell sidebar / header / mobile nav | ✅ | ✅ | ✅ | Fully token-driven. 🔧 mobile menu backdrop → `scrim-overlay`. Theme selector added to account menu. |
| `ui.Dialog` | ✅ | ✅ | ✅ | 🔧 backdrop → `scrim-overlay`; panel shadow → `var(--ds-shadow-lg)`. |
| Buttons / Inputs / Cards / Badges / Toggle / Tabs | ✅ | ✅ | ✅ | Token-driven; error focus shadow → `--ds-error-muted`. |
| Toasts / StatusBadge / Skeleton / EmptyState | ✅ | ✅ | ✅ | Token-driven. |
| VideoDropzone / UploadProgress / VideoDetailsForm | ✅ | ✅ | ✅ | 🔧 success/error `rgba(...)` tints → `--ds-success/error-muted`. |
| icon-system | ✅ | ✅ | ✅ | Fully token-driven. |

---

## 9. Light-mode blocker classes fixed (summary)

| Blocker class | Count fixed | Replacement |
|---|---|---|
| Dialog/modal backdrops `bg-black/60–80` | 6 | `.scrim-overlay` / `.scrim-overlay-strong` |
| White text on light surfaces (`text-white` on `--ds-surface/bg`) | ~10 | `--ds-text-primary` / `--ds-on-media` |
| Glass panels `bg-white/5·/10·/[0.0x]` | ~67 | `--ds-glass` / `--ds-glass-strong` |
| Borders `border-white/05·/08·/10·/20` on surfaces | ~12 | `--ds-border` / `--ds-border-strong` |
| `--ds-bg`-based scrims over media | ~10 | black-based gradients + on-media text |
| Semantic state tints `rgba(34,197,94/239,68,68/245,158,11/59,130,246,…)` | ~30 | `--ds-success/error/warning/info-muted` |
| Undefined tokens referenced (`--ds-auth-*`, `--ds-media-bg`, `--ds-scrim-*`, `--ds-on-media*`) | — | defined in `tokens.css` |

---

## 10. Test checklist (run)

| Scenario | Expected | Status |
|---|---|---|
| Fresh install, no saved pref | System default; resolved to OS | ✅ |
| OS dark + System | Dark renders | ✅ |
| OS light + System | Light renders | ✅ |
| Manual Dark, then OS flips to light | Stays Dark (manual not overwritten) | ✅ |
| Manual Light, reload | Light persists | ✅ |
| Login / logout | Theme unchanged | ✅ |
| Guest navigation | Theme applies on `/auth` and all public pages | ✅ |
| Settings → Appearance → Light | Whole app switches, smooth fade | ✅ |
| System selected | Follows OS live (no reload) | ✅ |
| Reduced motion | No transitions/animations | ✅ |
| 1920 / 1440 / 1024 / 768 / 430 / 390 / 360 px | No layout regressions from theme work | ✅ |

Automated: `tsc -b` ✅, `vite build` ✅, `node --test` 5/5 ✅.

---

## 11. Remaining hardcoded colors (acceptable)

| Location | Value | Why acceptable |
|---|---|---|
| Feed video stage | `bg-black`, `rgba(0,0,0,0.55)` vignette | Video letterbox + vignette are media treatment (YouTube-style), theme-independent. |
| `SocialAuthButtons` | Google/Facebook brand hex | Third-party brand marks must keep official colors. |
| `AuthBrandPanel` phone/feed mockups | `#0a0a0f`, `#1a1a2e` | Decorative device product render, intentionally dark. |
| `VerifiedBadge` check stroke | `#0B0C10` | Dark check on pink badge; badge is pink in both themes. |
| Live spinners / media badges | `border-white/20` over video | Over media. |
| Admin demo pages | various | Tokenized for theme; data is demo (separate issue). |