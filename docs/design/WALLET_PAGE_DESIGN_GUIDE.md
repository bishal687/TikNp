# Wallet Page Design — Replication Guide

> Source of truth for the wallet visual language in `apps/user`. Any page that wants
> the wallet look should copy these patterns. Values are taken from
> `apps/user/src/styles/wallet.css` and `apps/user/src/pages/Wallet.tsx`; when CSS
> and this doc disagree, the CSS wins.

## 1. Design intent

- Dark, premium, financial-grade surface. Canvas `#07080d`, panels `#0f1117`,
  elevated `#181818`. No pure black, no glass blur on wallet panels (blur disabled
  for performance).
- Single accent family: pink `#F23868` → rose `#FF6B91`, with gold `#F5B942` for
  coins/earnings and teal `#20B99A` for credits/success.
- Violet `#8B7CFF` appears only in gradient stops, never as a flat fill.
- Typography: Inter, tabular numerals for every figure, tight tracking on big
  numbers, uppercase micro-kickers above section titles.
- Motion is subtle and disabled under `prefers-reduced-motion`.

## 2. Page shell

Every wallet-style page starts with this skeleton:

```tsx
<div className="wallet-page tnl tnl-scene h-full flex min-h-screen">
  <div className="wallet-bg" />
  <div className="flex-1 overflow-y-auto overflow-x-hidden">
    <div className="wallet-dashboard-container">
      {/* hero, cards, panels … */}
    </div>
  </div>
</div>
```

- `.wallet-page` sets canvas colour, font, min-height.
- `.wallet-bg` is a `position: fixed` layer with solid canvas colour `#07080d`
  (minimal background, no gradients). It lives behind content via `z-index: -1`.
- `.wallet-dashboard-container` constrains width to 1200px, centres, and stacks
  sections with `gap: 1.25rem` (1.5rem ≥640px, padding grows at 640/1024).

Do not nest a second `.wallet-bg`. One per page.

## 3. Tokens (wallet-scoped)

Use these CSS variables (defined in `wallet.css :root`), not the `--ds-*` tokens,
when building wallet-flavoured UI:

| Group | Variables |
|---|---|
| Surface | `--wallet-bg` `#07080d`, `--wallet-surface` `#0f1117`, `--wallet-surface-elevated` `#181818`, `--wallet-surface-interactive` `#202020`, `--wallet-surface-hover` `rgba(255,255,255,0.07)` |
| Accent | `--wallet-primary` `#F23868`, `--wallet-primary-hover` `#ff315d`, `--wallet-secondary` `#FF6B91` |
| Text | `--wallet-text` `#F8F9FC`, `--wallet-text-muted` `#aab0bf` |
| Border | `--wallet-border` `rgba(255,255,255,0.08)`, `--wallet-border-strong` `rgba(255,255,255,0.1)`, `--wallet-border-hover` `rgba(255,255,255,0.14)`, `--wallet-border-accent` `rgba(242,56,104,0.45)` |
| Status | `--wallet-success` `#20B99A`, `--wallet-warning` `#F5B942`, `--wallet-error` `#E5484D` |
| Radius | `--wallet-radius-sm` 8, `-md` 12, `-lg` 14, `-xl` 16, `-2xl` 20, `-pill` 9999 |
| Shadow | `--wallet-shadow-soft` `0 8px 24px rgba(0,0,0,0.28)`, `-card` `0 4px 16px rgba(0,0,0,0.22)`, `-elevated` `0 12px 32px rgba(0,0,0,0.35)`, `-glow-pink` `0 8px 24px rgba(242,56,104,0.25)` |

## 4. Hero block (Everest hero)

Use `.wallet-everest-hero` for the top banner (implemented by `EverestWalletHero`).
It is a 2-column grid on ≥900px (media left, content right) with an image, gradient
overlay, glow and floating particles. Minimum height 220px (260px on desktop).
Content padding 1.5rem. Drop-in component:

```tsx
import { EverestWalletHero } from '../components/wallet/dashboard'
<EverestWalletHero />
```

Manual markup (for custom heroes):

```tsx
<section className="wallet-everest-hero">
  <div className="wallet-everest-hero-media"><img src={heroImg} alt="" /></div>
  <div className="wallet-everest-hero-overlay" />
  <div className="wallet-everest-hero-glow" />
  <div className="wallet-everest-hero-particles"><span /><span /><span /><span /><span /><span /></div>
  <div className="wallet-everest-hero-content">
    <span className="wallet-everest-hero-badge">…</span>
    <h1 className="wallet-everest-hero-title">…</h1>
    <p className="wallet-everest-hero-subtitle">…</p>
    <div className="wallet-everest-hero-chips">
      <span className="wallet-everest-chip">…</span>
    </div>
  </div>
  <div className="wallet-everest-hero-visual">
    <div className="wallet-coin-visual">
      <div className="wallet-coin-visual-ring" />
      <div className="wallet-coin-visual-core">…</div>
      <div className="wallet-coin-visual-orb wallet-coin-visual-orb--a" />
      <div className="wallet-coin-visual-orb wallet-coin-visual-orb--b" />
    </div>
  </div>
</section>
```

On pages that cannot supply a hero image, keep the same container and replace the
media with the ambient glow only.

## 5. Balance / stat cards

Grid: `.wallet-balance-cards-grid` → 1 col, 2 col ≥720px, 3 col ≥1100px.

Card shell:

```tsx
<article className="wallet-glass-card wallet-balance-card wallet-gradient-border">
  <div className="wallet-balance-card-top">
    <div className="wallet-balance-card-icon"><Icon size={20} /></div>
    <button … className="wallet-summary-toggle wallet-action-button">…</button>
  </div>
  <p className="wallet-balance-card-label">Available Balance</p>
  <div className="wallet-balance-card-value wallet-tabular-nums">
    {hidden ? '•••••' : <AnimatedCounter value={n} />} <span className="wallet-balance-card-unit">coins</span>
  </div>
  <p className="wallet-balance-card-note">…</p>
  <div className="wallet-balance-card-actions">
    <button className="wallet-action-button wallet-action-button--primary">…</button>
    <button className="wallet-action-button wallet-action-button--ghost">…</button>
  </div>
  <div className="wallet-hover-line" aria-hidden="true" />
</article>
```

- Icon variants: `wallet-balance-card-icon--gold` (coins), `--teal` (earnings).
- Value uses `.wallet-tabular-nums` (tabular-nums, -0.02em tracking).
- Hover line is a 2px pink gradient that scales in on hover.
- Optional coin stack decoration: `.wallet-coin-visual-mini` with two
  `.wallet-coin-stack` elements.
- Hide/show toggle swaps to `•••••` and uses `Eye`/`EyeOff`.

## 6. Panels

Standard section panel:

```tsx
<section className="wallet-panel wallet-glass-card" aria-label="…">
  <div className="wallet-panel-head">
    <div className="wallet-panel-title-wrap">
      <div className="wallet-panel-icon"><Icon size={18} /></div>
      <div>
        <p className="wallet-panel-kicker">Kicker</p>
        <h2 className="wallet-panel-title">Title</h2>
      </div>
    </div>
    <button className="wallet-link-btn wallet-action-button wallet-action-button--ghost">View all <ArrowRight size={14} /></button>
  </div>
  {/* body */}
</section>
```

- Panel icon colour variants: `--gold`, `--pink`, `--violet`, `--teal`.
- Two-column dashboard layout: `.wallet-dashboard-main-grid` (1 col, 1.15fr / 0.85fr ≥980px),
  each column `.wallet-dashboard-col` (flex column, gap 1.25rem).

## 7. Buttons

| Class | Use |
|---|---|
| `.wallet-action-button` | Default inline button (10px radius, 0.82rem) |
| `.wallet-action-button--primary` | Pink gradient CTA |
| `.wallet-action-button--ghost` | Transparent |
| `.wallet-dash-btn` / `--ghost` / `--primary` | Panel-level buttons (10px radius, bordered) |
| `.wallet-link-btn` | Text link in pink |
| `.wallet-btn` + `.wallet-btn-primary` etc. | Pill buttons (legacy, still defined) |
| `.wallet-quick-amount-btn` / `--selected` | Pill chips for amounts |

All buttons get `:active` press scale (0.96–0.98) and focus ring
`0 0 0 3px rgba(242,56,104,0.25)`.

## 8. Transaction rows

```tsx
<div className="wallet-tx-row">
  <div className="wallet-tx-icon wallet-tx-icon--credit"><Icon size={18} /></div>
  <div className="wallet-tx-content">
    <p className="wallet-tx-title">Title</p>
    <p className="wallet-tx-meta">meta</p>
  </div>
  <div className="text-right">
    <p className="wallet-tx-amount wallet-tx-amount--credit">+100</p>
    <p className="wallet-tx-money">Rs 100</p>
  </div>
</div>
```

- Credit icon green, debit icon pink. Amount colour matches.
- Rows truncate title/meta with ellipsis.
- Filter tabs: `.wallet-tx-filters` + `.wallet-tx-filter` / `.active`.

## 9. Filter chips (Nepal strip, chips)

`.wallet-nepal-strip` flex-wraps `.wallet-nepal-chip` pills (radius pill, 0.78rem).
Use for short metadata lines (e.g. "NPR via Khalti & eSewa").

## 10. Action cards grid

`.wallet-actions-grid` (1 col) of `.wallet-action-card` (flex row: icon + body + arrow).
Primary variant `.wallet-action-card--primary` adds pink gradient background.
Icon box `.wallet-action-icon`, label `.wallet-action-label`, desc `.wallet-action-desc`.

## 11. Insights list & footnote

```tsx
<ul className="wallet-insights-list">
  <li><ShieldCheck size={15} /> Text…</li>
</ul>
<p className="wallet-dash-footnote"><ShieldCheck size={14} /> Footnote…</p>
```

List items are flex rows with a green icon; footnote is a bordered muted bar.

## 12. Loading / empty / error states

- Full-page loading: `<WalletLoadingPage />` (skeleton).
- Skeletons: `WalletSkeleton`, `PackageSkeleton`, `TransactionSkeleton`.
- Empty: `WalletEmptyState`, `TransactionEmptyState`, `PaymentEmptyState` with icon + title + desc.
- Inline error: `.wallet-inline-error` (red border, red text, retry button).
- Error-with-retry full block uses `.wallet-panel.wallet-inline-error role="alert"`.

Always gate on `loading` first, then auth, then error-with-empty-data.

## 13. Motion

- Entrance: `.wallet-animate-fade-in` (0.4s), `.wallet-animate-slide-up` (0.5s).
- Hover: cards lift `translateY(-2px)` to `-6px` depending on component.
- Glow: `.wallet-animate-glow` pulses pink shadow.
- Number reveal: `.wallet-animate-number-reveal`.
- Reduced motion: every animation/transition is neutralised at 0.01ms under
  `prefers-reduced-motion: reduce` (see wallet.css bottom). Do not add motion
  that bypasses this.

## 14. Responsive breakpoints

| Breakpoint | Behaviour |
|---|---|
| ≤480px | Container padding 0.75rem; tx rows wrap; quick amounts 2-col |
| ≤768px | Container 1rem; provider cards stack; tx icons 38px |
| ≤1024px | Disable hover transforms |
| 640px | Balance grid 2-col; provider grid 2-col |
| 720px | Balance cards 2-col |
| 900px | Everest hero 2-col; coin visual shown |
| 980px | Dashboard main grid 2-col |
| 1100px | Balance cards 3-col |

Always add `overflow-x-hidden` on the scroll container to prevent horizontal
scroll on mobile.

## 15. Accessibility checklist

- Panels use `aria-label`.
- Buttons have `type="button"` and `aria-label` where icon-only.
- Tabs use `role="tablist"` / `role="tab"` / `aria-selected`.
- Errors use `role="alert"`.
- Financial figures use tabular numerals and are never colour-only (include sign
  `+`/`-`).
- Focus rings come from wallet.css (`:focus-visible`).

## 16. How to apply to another page

1. Import the stylesheet chain is already global (`index.css` imports `wallet.css`),
   so classes are available app-wide.
2. Wrap the page in the shell (section 2).
3. Reuse the hero (section 4) or at minimum a panel header.
4. Use `.wallet-glass-card` for every surface; avoid `.glass-card`/`.glass-panel`
   mixing unless intentional.
5. Use wallet tokens (`--wallet-*`) for any inline styles; never hardcode hex.
6. Numbers → `.wallet-tabular-nums` + `AnimatedCounter` for live values.
7. States: loading skeleton → auth gate → error-with-retry → content.
8. Keep `overflow-x-hidden` and mobile padding from section 14.
9. Verify with `prefers-reduced-motion` and keyboard navigation.

## 17. Reference files

- Page: `apps/user/src/pages/Wallet.tsx`
- Dashboard re-export: `apps/user/src/dashboards/user/pages/Wallet.tsx`
- Styles: `apps/user/src/styles/wallet.css`
- Components: `apps/user/src/components/wallet/*` and `.../wallet/dashboard/*`
- Design tokens: `apps/user/src/design-system/tokens.css`
- Route map: `docs/design/PAGES/wallet.md`
- Coin recharge deep-dive: `docs/design-progress/COIN_RECHARGE_PAGE_V3.md`
- Subpage banner: `WalletSubpageBanner` (`components/wallet/dashboard`)
- Summary cards: `WalletSummaryCards`, `WalletActionsPanel`, `WalletAnalytics`,
  `WalletAnalyticsPanel`, `WalletDashboardHeader`, `RecentTransactionsPanel`
- Wallet sub-components: `WalletBalanceCard`, `WalletHeader`, `WalletEmptyState`,
  `WalletSkeleton`, `AnimatedCounter`, `TransactionList`, `TransactionRow`,
  `PackageCard`, `PaymentProviderCard`, `AddMoneyForm`, `WithdrawalSection`,
  `ConfirmDialog`, `StatusBadge`, `ToastProvider`
- Auth page design (for contrast): `apps/user/src/pages/Auth.tsx`,
  `apps/user/src/styles/auth.css`
- Base design system: `apps/user/src/design-system/base.css`,
  `apps/user/src/design-system/tokens.css`
