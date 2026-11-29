# TikNP Everest Wallet Design Audit

## Scope
Audit of existing Wallet experience (`/wallet`) and related payment/earnings/withdrawal integrations prior to the Mount Everest premium redesign. This audit is based on source inspection of frontend, backend, and existing docs in this repository; no runtime/browser verification was performed in this pass.

## Frontend Audit

### Routes and entry points
- `apps/user/src/App.tsx`
  - `/wallet` → protected `pages/Wallet`
  - `/wallet/transactions` → protected `pages/TransactionHistory`
  - `/wallet/recharge` → protected `pages/CoinRecharge`
  - `/wallet/payment` → protected `pages/PaymentReview`
  - `/wallet/payment/result` → `pages/PaymentResult` (public route, verifies with API)
  - `/wallet/payment-history` → protected `pages/PaymentHistory`
  - `/wallet/tx/:id` → `pages/TxDetail`
  - `/earnings` → protected `pages/Earnings`
  - `/withdrawal` → protected `pages/Withdrawal`
- `apps/user/src/routes/user-dashboard.routes.tsx` maps dashboard wallet route to `pages/Wallet`.
- `apps/user/src/components/Shell.tsx` exposes Wallet in sidebar/navigation, quick actions to `/wallet/recharge`, and mobile More/menu access to wallet-related actions (wallet remains reachable through existing navigation patterns).

### Existing Wallet page (`apps/user/src/pages/Wallet.tsx`)
- Auth-gated client page using `useAuth`/`useAuthModal`; redirects unauthenticated users to login modal with return path.
- Loads real data in parallel on mount/refresh:
  - `walletApi.getWallet()` → balance, status, walletId
  - `walletApi.getPackages()` → active coin packages
  - `walletApi.getTransactions(undefined, 8)` → recent transactions
  - `walletApi.getTransactions(undefined, 50)` → bounded history for analytics/summary
- Current UI composition:
  - `WalletDashboardHeader` (refresh, transactions shortcut, status/date)
  - `WalletSummaryCards` (balance/activity summaries derived from real wallet/transactions, hide/show)
  - `WalletAnalytics` (SVG charts derived from loaded transactions)
  - `RecentTransactionsPanel` using `TransactionList/TransactionRow`
  - Coin packages preview and recharge CTA (`/wallet/recharge`)
  - `WalletActionsPanel` (buy/recharge/transactions/payment history routes)
  - `PaymentProviderRow` (Khalti/eSewa entry, connected state currently static/not API-backed)
  - `AddMoneyForm` (quick amount/provider; continues to recharge flow)
  - Creator earnings insight only when loaded wallet history contains `earnings`/`gift_received` records; withdrawable amount shown as unavailable
  - `WithdrawalSection` fallback when no earnings signal (states withdrawals unavailable in current wallet context)
  - Financial insights/footnote (server-side verification, fee note, virtual credits)
- Error/loading states: full-page `WalletLoadingPage`, inline error/retry panel, mounted guards, refresh state.
- No fabricated balances/transactions; analytics and summaries are computed from API responses only.

### Related frontend modules
- **Wallet service** `apps/user/src/services/wallet.ts`: typed wrappers for wallet, packages, purchases, Khalti/eSewa initiation, server-side verification call, order status, transactions (cursor/limit/type), receipts, idempotency key generator.
- **Components** `apps/user/src/components/wallet/*`: `AddMoneyForm`, `AnimatedCounter`, `ConfirmDialog`, `PackageCard`, `PaymentProviderCard`/`PaymentProviderRow`, `StatusBadge`, `ToastProvider`, `TransactionList/Row`, `WalletBalanceCard`, `WalletHeader`, `WalletSkeleton/EmptyState`, `WithdrawalSection`, dashboard components under `dashboard/`.
- **Styles** `apps/user/src/styles/wallet.css`: large shared stylesheet covering wallet/dashboard, recharge, transaction, payment/provider UI and other wallet-adjacent visuals; includes responsive rules and some reduced-motion handling.
- **Other pages**: `CoinRecharge.tsx`, `PaymentReview.tsx`, `PaymentResult.tsx`, `TransactionHistory.tsx`, `PaymentHistory.tsx`, `TxDetail.tsx`, `Earnings.tsx`, `Withdrawal.tsx` (separate flows/pages; redesign scope limited to `/wallet` page unless safely required).

## Backend Audit

### Wallet module (`backend/src/wallet`)
- **Controller** `wallet.controller.ts` (JWT-guarded):
  - `GET /wallet`
  - `GET /wallet/packages`
  - `POST /wallet/purchases`
  - `POST /wallet/purchases/:orderId/khalti`
  - `POST /wallet/purchases/:orderId/esewa`
  - `POST /wallet/purchases/:orderId/verify`
  - `GET /wallet/purchases/:orderId`
  - `GET /wallet/transactions`
  - `GET /wallet/transactions/:transactionId/receipt`
- **Service** `wallet.service.ts`:
  - Wallet auto-create/get; balance/status/walletId (`currency` effectively coins).
  - Active coin packages (coins, bonus, total, NPR price, description, sort/order).
  - Purchase order creation with provider validation, idempotency key uniqueness/reuse, platform fee calculation (`wallet.feePercent`, default 10%), coins-to-grant from package+bonus.
  - Order state transitions, server-side crediting in DB transaction with ledger idempotency (`payment_order_id` + `transaction_type=purchase`), pessimistic locking.
  - Cursor-paginated transactions (type filter supported), receipt lookup.
- **Payment services** `payment.service.ts`, `khalti.service.ts`, `esewa.service.ts`, `reconciliation.service.ts`:
  - Provider initiation stores provider reference/redirect data and transitions order.
  - Verification is server-side against provider lookup/status APIs and only credits after successful verification/amount-order checks; callback endpoint/data treated as informational/non-authoritative where applicable.
  - Existing idempotency and credit-once protections must be preserved.
- **Entities**: `wallet` (balance/status per user), `wallet_ledger` (type/direction/coin_amount/gross/fee/net NPR/provider refs/status/description/timestamps), `coin_package`, `payment_order`.

### Creator earnings module (`backend/src/earnings`)
- **Controller** `earnings.controller.ts` (JWT): `/creator/earnings/summary`, `/transactions`, `/transactions/:id`, `/live/:sessionId`, `/pending`, `/export`.
- **Service** `earnings.service.ts`: tracks gift-coin sources and earning allocations; summary reports recorded gift coins/gifts/sessions, allocated coins, pending allocation count, and explicitly notes revenue policy pending approval / withdrawals not available as payable cash balance in current policy state.
- **Frontend integration status**: wallet dashboard does not currently call creator earnings APIs; it infers limited earnings signal from wallet ledger history only.

### Withdrawals module (`backend/src/withdrawals`)
- **Controller** `withdrawals.controller.ts` (JWT creator endpoints): eligibility, list/get/create/cancel withdrawal requests, payout methods CRUD; admin endpoints for review/audit/transitions.
- **Frontend integration status**: wallet dashboard does not integrate withdrawal APIs; `WithdrawalSection` is a policy/availability notice rather than a functional withdrawal flow.

## Existing Functionality (Supported)
- View authenticated wallet coin balance and wallet status.
- View active coin packages and package pricing (NPR).
- Start recharge/buy-coins flow and navigate to existing purchase/payment pages.
- Khalti and eSewa initiation/verification paths exist in backend and are used by existing payment flow pages/components (server-side verification required for credit).
- View wallet transaction history with cursor pagination; transaction type filtering supported by API and used by history flow.
- View transaction details/receipts via existing routes/APIs.
- Recent activity, loading/error/empty handling, and refresh on wallet page.
- Idempotent purchase order creation and credit-once ledger behavior on backend.

## Backend/API Limitations and Unsupported Features
- **No separate NPR fiat wallet balance endpoint/field**: wallet balance is coin-based (`currency: coins`). NPR values exist only in package pricing and ledger/order payment amounts.
- **No send-coins/peer-transfer API** in wallet module; action must not be shown as available.
- **Creator earnings on wallet API not unified**: wallet API does not expose creator earnings summary/breakdown; `/creator/earnings` exists separately but indicates policy/allocation constraints (`pending_approval`, no payable/withdrawable conversion guaranteed). UI must not claim withdrawable creator earnings unless real API-backed data supports it.
- **Withdrawals not integrated into wallet dashboard**: withdrawal APIs exist under `/creator/withdrawals`, but wallet page currently has no verified withdrawal flow integration/balance contract; functional withdrawal actions on wallet page must be hidden or clearly unavailable unless fully supported and wired.
- **Payment method connection state**: no wallet API for linked/connected provider accounts; provider cards cannot truthfully show connected state from backend.
- **No aggregate likes / liked-saved-reposts / presence data**: unrelated to wallet but confirms general backend constraint pattern (not applicable).
- **Analytics granularity**: no server-side time-series/aggregation endpoint; dashboard analytics must be derived from loaded transactions only or shown as unavailable/empty when insufficient.
- **Sandbox/payment environment**: actual Khalti/eSewa credentials/callback reachability not verified in this audit; success must remain server-verified only.

## Risks / Design Constraints
- Preserve all existing routes, payment verification, idempotency, and transaction integrity; do not modify financial business rules for visual redesign.
- Keep NPR amounts, TikNP coins, and creator earnings clearly separated; never present coin balance as NPR cash.
- Do not display unsupported actions (send coins, withdrawals, connected providers) as functional/available.
- Do not use mock transactions/balances or external unreliable image URLs; use local/self-contained visual assets.
- Wallet page must remain responsive (320–1920px), accessible through existing mobile navigation, and respect `prefers-reduced-motion`.
- Large existing `wallet.css` and shared wallet components are used by other wallet/payment pages; style changes must be scoped to avoid regressions outside `/wallet` where possible.

## Phase One Conclusion
The wallet foundation is API-backed and payment-aware (packages, orders, Khalti/eSewa initiation/verification, ledger transactions, receipts) and can be redesigned visually on `/wallet` without inventing data. The redesign must be careful to: use a self-contained Everest visual, separate coin/NPR/earnings concepts, treat creator earnings/withdrawals as conditional or unavailable unless verifiably supported in-page, and preserve all existing payment and transaction behaviors.
