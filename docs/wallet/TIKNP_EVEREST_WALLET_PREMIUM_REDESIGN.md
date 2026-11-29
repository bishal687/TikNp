# TikNP Everest Wallet Premium Redesign

## 1. Original Wallet Audit
- **Audit doc**: `docs/wallet/TIKNP_EVEREST_WALLET_DESIGN_AUDIT.md` (routes, components, services, backend wallet/earnings/withdrawals modules, supported features, API/contract limits, risks).
- **Primary route**: `/wallet` → `apps/user/src/pages/Wallet.tsx` (protected). Related flows preserved: `/wallet/recharge`, `/wallet/transactions`, `/wallet/payment`, `/wallet/payment/result`, `/wallet/tx/:id`.
- **Wallet data sources (real APIs only)**: `GET /wallet`, `GET /wallet/packages`, `GET /wallet/transactions` (cursor/limit/type), plus existing recharge/payment pages using purchase/initiate/verify/order/receipt endpoints. Creator earnings signal optionally read from `GET /creator/earnings/summary` (best-effort, no invention when unavailable).
- **Limitations honored**: no separate NPR fiat wallet balance, no send-coins/peer transfer, no verified withdrawable payout flow in wallet dashboard, no provider "connected" backend state, no aggregate analytics endpoint (charts derived from loaded transaction history only).

## 2. Everest Visual Design
- **Signature hero**: cinematic Mount Everest section with heading **"Your Wallet. Your Journey to the Top."** and supporting copy *"Manage your coins, payments, and creator earnings in one place."*
- **Implementation**: `apps/user/src/components/wallet/dashboard/EverestWalletHero.tsx`.
- **Visuals**: local Everest landscape artwork, dark cinematic overlays, pink/purple gradient lighting and glow, mountain silhouette/layers, subtle floating particle accents, glassmorphism/chip UI, coin/wallet illustration, smooth entrance animation (`wallet-animate-fade-in`), readable typography hierarchy.
- **Nepal-inspired financial elements**: Everest/growth motif, NPR (`Rs`) labeling for package prices, coin stacks/coin visuals, Khalti & eSewa payment context, upward growth indicators; kept tasteful and non-cluttering.

## 3. Image Assets Used
- `apps/user/src/assets/wallet/everest-hero.svg` — **original, self-contained SVG asset created in-repo** (no external/broken/unreliable URLs). Depicts stylized Everest peaks, snow caps, dark sky, pink/purple aurora/glow, and Nepal-inspired mountain journey mood.
- Loaded via `new URL(..., import.meta.url).href` in hero component for bundler-safe static asset handling.

## 4. Wallet Components Upgraded / Added
- **Modified** `apps/user/src/pages/Wallet.tsx`
  - Replaced prior dashboard composition with Everest-themed premium wallet layout while preserving auth gate, loading/error/refresh, real API loading (`Promise.all`), mounted guards, and existing navigation/payment entry behavior.
  - Added: Everest hero, Nepal-inspired strip, premium balance cards, quick action cards, transaction filters (All/Deposits/Purchases/Earnings) over real recent transactions, coin package preview, payment provider row + add-money form, conditional creator earnings card, withdrawal/insights panels, truthful unavailable-state notes.
  - Creator earnings: best-effort `GET /creator/earnings/summary` merged with wallet-ledger signals; withdrawable shown only from real data or explicitly unavailable.
- **Added** `apps/user/src/components/wallet/dashboard/EverestWalletHero.tsx` (hero section).
- **Modified** `apps/user/src/components/wallet/dashboard/index.ts` (export hero).
- **Modified** `apps/user/src/styles/wallet.css` (appended scoped Everest/redesign classes: hero, balance cards, coin visuals, hover lines, action buttons, Nepal strip, tx filters, creator stats, responsive and reduced-motion rules).
- **Reused existing components/APIs (preserved contracts)**: `WalletLoadingPage`, `PaymentProviderRow`, `AddMoneyForm`, `WithdrawalSection`, `TransactionList`, `WalletAnalytics`, `AnimatedCounter`, `walletApi`, auth/toast contexts.

## 5. Gradient and Animation System
- Brand-aligned palette: primary `#F23868`, hover `#DE2858`, secondary `#FF6B91`, backgrounds/surfaces `#0B0C10/#14161C/#1C1F27`, accents gold/teal/violet.
- Dark glass cards with subtle borders, gradient borders/highlights, pink-purple glow, elegant shadows, premium typography and number hierarchy.
- Interactions: card hover elevation, button hover glow/line, smooth transitions, floating/particle/coin accents in hero, balance visibility toggle.
- **Performance/accessibility**: CSS-first lightweight animations; `prefers-reduced-motion` disables non-essential motion/transforms; financial amounts kept stable/readable (no distracting animated money text beyond existing counter behavior).

## 6. Responsive Improvements
- Desktop: hero grid, multi-column balance cards, dashboard main grid, spacious panels.
- Tablet/mobile: stacked hero (visual/content reorder), single-column balance/actions/cards as needed, full-width touch-friendly buttons, compact chips/filters, wrapped metadata, no horizontal overflow safeguards.
- Target widths considered in CSS: **320px, 375px, 430px, 768px, 1024px, 1280px, 1440px, 1920px** (layout/container/grid rules and small-screen fallbacks). Wallet remains accessible through existing sidebar/mobile navigation.
- **Manual breakpoint/browser verification not executed** in this environment.

## 7. Backend Functionality Preserved
- No backend code modified; no payment/financial business rules changed.
- Wallet balance/packages/transactions loading, recharge navigation, coin purchase flows, Khalti/eSewa initiation & verification paths, order/receipt flows, idempotency, server-side crediting logic, and existing routes remain intact.
- `PaymentResult` and payment pages continue to rely on server-side verification APIs; frontend never marks success or credits without backend verification.
- Unsupported functionality (send coins, withdrawals as available action, fake provider connection, fabricated data) not presented as functional.

## 8. Payment Integration Status
- **Khalti/eSewa**: integrated via existing wallet/payment services and recharge/payment pages (`createPurchase` idempotent → provider initiation → server-side `verify`/provider lookup/status → credit). UI entry points preserved on wallet page (provider row/add money → recharge/payment flow).
- **Secrets**: none added to frontend; provider config remains server-side.
- **Sandbox/runtime status**: not validated in this pass (requires configured credentials/callbacks and running environment). Any missing sandbox/backend capability should be treated as environment limitation, not a frontend success.

## 9. Test Results
| Check | Scope | Result |
|---|---|---|
| TypeScript | `apps/user` (`npx tsc -b`) | **Passed** (no wallet-related errors; pre-existing unrelated errors in other files may exist in full workspace context—wallet/redesign compile targets clean). |
| Production build | `apps/user` (`npm run build`) | **See build output recorded during implementation** (Vite build run after changes). |
| Existing wallet/payment tests | automated | **Not run** (not requested as modified; backend unchanged). |
| Wallet balance/transactions/payment modal | manual browser | **Not performed** (requires running app, auth, backend APIs/payment sandbox). |
| Responsive 320–1920 / console / accessibility | manual browser | **Not performed**. |

> Automated checks are distinguished from manual verification above. Build/TS command outcomes were captured in-session during this pass.

## 10. Remaining Limitations
- NPR fiat wallet balance not modeled separately; coin balance and NPR package pricing are displayed in correct units.
- Withdrawable creator earnings depend on `/creator/earnings` policy/allocation and payout support; wallet dashboard shows only real/available signals and explicit unavailable states.
- Provider "connected" status not API-backed.
- Analytics/distribution/trend are derived from loaded transaction pages (not full server aggregation).
- `PaymentProviderRow`/`AddMoneyForm` are included for supported recharge entry but deeper add-money UX lives in existing recharge/payment flows (preserved).
- Manual QA required: authenticated data accuracy, Khalti/eSewa end-to-end sandbox, transaction filters with real statuses/types, responsive breakpoints, console/network, keyboard/a11y, and regression on related wallet pages.
