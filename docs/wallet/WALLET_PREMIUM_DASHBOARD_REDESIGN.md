# TikNP Wallet — Premium Financial Dashboard Redesign

## 1. Existing Architecture Audit

### Frontend (user app: `apps/user`)
- **Routes** (`apps/user/src/app/App.tsx`): `/wallet` (protected), `/wallet/transactions` (protected), `/wallet/recharge` (protected), `/wallet/payment`, `/wallet/tx/:id`. `/dashboard/wallet` via `apps/user/src/routes/user-dashboard.routes.tsx` re-exports the same wallet page.
- **Navigation**: Wallet entry in sidebar shell (`apps/user/src/components/Shell.tsx`) and mobile nav context; quick links to `/wallet` present in profile/dashboard surfaces.
- **Current Wallet UI before redesign**: `apps/user/src/pages/Wallet.tsx` composing `WalletHeader`, `WalletBalanceCard`, `PaymentProviderRow`, `AddMoneyForm`, `WithdrawalSection`, `TransactionList`, and a coin package grid. Styling primarily in `apps/user/src/styles/wallet.css` (shared wallet/live/recharge styles, brand-aligned dark surfaces).
- **Wallet services** (`apps/user/src/services/wallet.ts`): typed client over `api` (`apps/user/src/services/api.ts`, Bearer token + credentials, 401 dispatch). Uses real endpoints only:
  - `GET /wallet` → `{ balance, currency, status, walletId }`
  - `GET /wallet/packages` → active coin packages
  - `POST /wallet/purchases` (idempotency key) → order
  - `POST /wallet/purchases/:id/khalti|esewa` → initiation
  - `POST /wallet/purchases/:id/verify` → server-side verification/credit result
  - `GET /wallet/purchases/:id`
  - `GET /wallet/transactions?cursor&limit&type` → cursor-paginated ledger items
  - `GET /wallet/transactions/:id/receipt`
- **Related flows preserved**: `CoinRecharge.tsx`, `PaymentReview.tsx`, `PaymentResult.tsx`, `TransactionHistory.tsx`, `PaymentHistory.tsx` (page exists), `TxDetail.tsx`.
- **Existing wallet components**: `WalletBalanceCard`, `WalletHeader`, `TransactionList/Row`, `AddMoneyForm`, `PaymentProviderRow/Card`, `WithdrawalSection`, `WalletSkeleton/EmptyState`, `AnimatedCounter`, `StatusBadge`, `ToastProvider`, `PackageCard`.
- **Charts/UI libraries**: no chart library in `apps/user/package.json` (React 19, Vite 6, Tailwind v4, `lucide-react`, router). Existing patterns favor custom CSS + SVG/Tailwind components.
- **Design tokens (observed)**: background `#0B0C10/#07080d`, surfaces `#14161C/#0f1117/#1C1F27/#202020`, primary pink `#F23868`, hover `#DE2858/#ff315d`, secondary `#FF6B91`, accents teal/gold/violet, Inter typography, `lucide-react` icons.

### Backend wallet API (NestJS: `backend/src/wallet`)
- **Controller** (`wallet.controller.ts`, JWT guarded): wallet balance, packages, create purchase, initiate Khalti/eSewa, verify payment, get order, list transactions (cursor/limit/type), get receipt.
- **Service** (`wallet.service.ts`): wallet get/create, active packages, idempotent purchase orders with platform fee calculation (`wallet.feePercent`, default 10%), state transitions, transactional wallet crediting + ledger idempotency on `payment_order_id/type`, cursor-based transaction listing, receipt lookup. Ledger fields include direction/type/coin_amount/gross-fee-net NPR/provider refs/status/description/createdAt.
- **Entities**: `wallet`, `wallet_ledger`, `payment_order`, `coin_package`; payment integrations via `khalti.service.ts`, `esewa.service.ts`, `payment.service.ts`, `reconciliation.service.ts`.
- **Available real data**: balance/status/walletId, coin packages (coins/bonus/total/price/description), transactions/receipts (credit/debit types such as purchase, gift_sent, gift_received, earnings, refund as recorded; amounts/status/provider refs/timestamps/descriptions), purchase orders.
- **Not exposed by wallet API**: dedicated creator-earnings summary endpoint, pending/withdrawable/withdrawal-history balances, withdrawal goals/targets. UI must not invent these.

## 2. Design Changes

- Replaced the Wallet page composition with a **premium financial dashboard** layout while preserving route, auth gating, and all existing wallet flows.
- **Dashboard header**: greeting/heading, financial overview subtitle, current date, refresh action, transaction history shortcut, and live wallet status pill (from API).
- **Financial summary cards** (4, responsive): Total Wallet Balance, Available Balance, TikNP Coins Balance, and Coin Activity (purchased/spent/net flow) derived from real balance + loaded transaction history. Includes hide/show, animated counter, subtle pink/gold/teal/violet gradient accents, and a decorative spark indicator rendered only from actual monthly net values computed from loaded transactions.
- **Wallet analytics** (SVG, no new deps): 
  - *Activity Overview*: income vs outgoing bars with **monthly/yearly** range selector, legend, and SVG titles/tooltips; computed from real transaction timestamps/amounts.
  - *Transaction Distribution*: donut chart by supported transaction types with labels and actual totals.
  - *Wallet Activity Trend*: net movement line/area over the selected range.
  - Polished **empty/loading states** shown when historical data is unavailable (no fabricated charts).
- **Recent Transactions panel**: reuses existing `TransactionList/Row` (icons, title, date/time, type, amount, status, +/- styling), shows recent items, view-all shortcut, loading/empty/error + retry states.
- **Wallet actions**: prominent action cards for Buy Coins, Recharge Wallet, View Transactions, Payment History (routes to transactions history); each wired to existing navigation/handlers. Khalti/eSewa initiation/verification logic untouched.
- **Creator earnings & insights**: conditional panel shown only when loaded history contains earnings/gift-received records (real data); states withdrawable balance as not available from current wallet API. Withdrawal section retained with existing honest "not available yet" messaging. Financial insights panel displays only factual, derivable information (verification, fee policy, data-driven analytics note).
- **Visual system**: glass panels, soft borders, controlled pink/violet background glow, elegant depth/shadows, fine separators, refined hover/active states, consistent icon sizing, clear financial number hierarchy, smooth lightweight transitions. Avoided excessive blur/clutter/distracting motion.
- **Responsiveness**: desktop multi-column grid, tablet adaptive two-column, mobile single-column stacked panels/full-width actions/touch-friendly controls; `overflow-x` guarded; summary grid/cards/panels reflow across 320–1440px.
- **Interaction/performance**: skeleton/loading states, empty/error states, refresh with in-flight state, mounted guards to avoid state updates after unmount, parallel data fetch, no duplicate initial requests, reduced-motion support for new dashboard animations.

## 3. Components Created or Modified

- **Created** `apps/user/src/components/wallet/dashboard/`
  - `WalletDashboardHeader.tsx` — premium header (title, subtitle, date, status, refresh, history shortcut).
  - `WalletSummaryCards.tsx` — 4 real-data summary cards with animated values, hide/show, optional history-derived spark indicator.
  - `WalletAnalytics.tsx` — SVG activity overview (monthly/yearly), distribution donut, net trend; empty/loading states.
  - `WalletActionsPanel.tsx` — action cards linked to existing flows.
  - `RecentTransactionsPanel.tsx` — recent activity panel with retry/empty/loading and view-all.
  - `index.ts` — exports.
- **Modified**
  - `apps/user/src/pages/Wallet.tsx` — redesigned dashboard composition using real wallet/package/transaction APIs (recent + history fetch for analytics), preserved auth modal gate, recharge/add-money navigation, Khalti/eSewa entry points, package CTA routing, and error handling.
  - `apps/user/src/styles/wallet.css` — appended scoped premium dashboard styles (layout, glass cards, summary/analytics/action panels, responsive grids, reduced-motion). Existing wallet/recharge/live styles retained.
- **Reused without breaking contracts**: `WalletLoadingPage`, `TransactionList/Row`, `PaymentProviderRow`, `AddMoneyForm`, `WithdrawalSection`, `AnimatedCounter`, `StatusBadge`, `walletApi`, toast/auth contexts, routing and shell navigation.

## 4. API Integrations Reused

- `walletApi.getWallet()` → balance, status (display only).
- `walletApi.getPackages()` → available packages, recharge availability/CTAs, mini package previews.
- `walletApi.getTransactions(undefined, 8)` → recent transactions panel.
- `walletApi.getTransactions(undefined, 50)` → analytics/summaries derived from loaded history only (no invented records; bounded fetch).
- Existing purchase/recharge/payment pages continue to use `createPurchase`, `initiateKhalti`, `initiateEsewa`, `verifyPayment`, `getOrder`, `getReceipt` (unchanged).

No new backend endpoints added. No financial accounting or payment verification logic modified.

## 5. Responsive Behavior

- **Desktop (>=1024/1440px)**: max-width dashboard container, 4-column summary grid, analytics wide+paired panels, two-column main grid (activity/packages vs actions/providers/add-money/insights), side-by-side panel headers/actions.
- **Tablet (~768px)**: summary cards collapse to 2 columns, analytics/main grids stack appropriately, controls remain touch-friendly.
- **Mobile (320/375/430px)**: single-column flow, stacked header/actions/meta pills, full-width buttons/cards, 2→1 column package/action fallbacks, donut legend stacks on narrow widths, no horizontal page overflow, safe readable spacing.
- Breakpoints covered by CSS for **320px, 375px, 430px, 768px, 1024px, 1440px** widths.

## 6. Tests Executed and Actual Results

| Check | Command | Result |
|---|---|---|
| Frontend TypeScript | `cd apps/user && npx tsc -b` | **Passed** (exit 0, no errors) |
| Frontend production build | `cd apps/user && npm run build` | **Passed** — Vite built successfully (`✓ 2275 modules transformed`, `✓ built in 13.60s`). Existing chunk-size warning only (pre-existing bundle size notice). |
| Backend build (sanity, no backend changes) | `cd backend && npm run build` | **Passed** (`nest build`, exit 0) |
| Backend wallet tests | not run | No backend code changed; existing `backend/test/wallet.verify.ts` present but not executed in this pass. |
| Manual browser/UI interaction testing | not executed in this environment | **Not performed** (requires running app + auth + live APIs/payment sandbox). |

## 7. Known Limitations

- **Creator earnings detail**: wallet API exposes transactions but no dedicated creator earnings/withdrawable/pending/withdrawal-history summary; dashboard only surfaces earnings signals present in loaded transaction history and explicitly states withdrawals/withdrawable data are not available.
- **Analytics scope**: charts are computed from loaded recent history (bounded fetch) rather than a full server-side aggregation/time-series endpoint; with large histories, server aggregation would be more complete.
- **Connected payment methods**: provider "connected" state is not available from current wallet API; UI shows truthful "not connected yet"/continue-to-recharge behavior.
- **Spark indicator**: derived from real monthly nets in loaded data (decorative summary aid), not a backend-provided balance time series.
- **Payment History shortcut**: routed to `/wallet/transactions` (supported). `PaymentHistory.tsx` exists but is not mounted in `App.tsx`; no route changes made to avoid unrelated impact.
- **Manual verification pending**: responsive rendering at exact breakpoints, real authenticated data rendering, Khalti/eSewa end-to-end callbacks, console/network cleanliness, and cross-page regression require interactive runtime verification.

## 8. Remaining Improvements

- Add backend aggregation endpoints (balance/activity time series, creator earnings summary, withdrawal eligibility/history) to enable richer verified analytics and earnings cards.
- Expose provider-link/connection state if supported.
- Consider code-splitting the large frontend bundle (pre-existing warning).
- Run authenticated manual QA across 320/375/430/768/1024/1440px, payment flows, and regression checks; add/execute automated frontend tests for wallet dashboard states if test harness is introduced.
