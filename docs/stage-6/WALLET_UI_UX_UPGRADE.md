# WALLET UI/UX Upgrade — Stage 6

## Overview

Complete redesign of the TikNP Wallet section into a premium, modern, polished financial interface matching TikNP's brand identity. All existing wallet APIs, payment integrations (Khalti, eSewa), financial records, authentication, and Stage 6 functionality are preserved. No backend changes were made.

## Previous Design Audit

### Wallet Main Page (`/wallet`)
- **Source:** `apps/user/src/pages/Wallet.tsx` (rewritten)
- **Issues:** Basic gradient card, inline Khalti/eSewa buttons on package cards, no show/hide balance, no animated counters, no quick-action cards, hardcoded NPR "1,250 coins" balance, mock data disclaimers absent.
- **Data:** Real API calls for balance/packages/transactions, but UI was plain and unpolished.

### Transaction History (`/wallet/transactions`)
- **Source:** `apps/user/src/pages/TransactionHistory.tsx` (rewritten)
- **Issues:** Entirely mock data (`mockTxs` array), "All records are demonstration data" disclaimer, no real API, client-side filtering only, no pagination, no cursor-based loading.

### Coin Recharge (`/wallet/recharge`)
- **Source:** `apps/user/src/pages/CoinRecharge.tsx` (rewritten)
- **Issues:** Hardcoded `coinPackages` demo data, "Demo only — no real payments" disclaimers, hardcoded balance "1,250 coins", no real package API, no provider branding.

### Payment Review (`/wallet/payment`)
- **Source:** `apps/user/src/pages/PaymentReview.tsx` (rewritten)
- **Issues:** Mock/demo payment methods including "Bank Transfer" (not a real provider), "Demo / Integration Pending" badges, no real order creation, no real payment initiation.

### Payment Result (`/wallet/payment/result`)
- **Source:** `apps/user/src/pages/PaymentResult.tsx` (rewritten)
- **Issues:** Random simulated success/failure (`Math.random() > 0.3`), "Simulate Success/Failed/Cancelled" demo buttons, "Demo transaction only — no real coins were credited" disclaimer, auto-simulated processing.

### TxDetail (`/wallet/tx/:id`)
- **Source:** `apps/user/src/pages/TxDetail.tsx` (rewritten)
- **Issues:** Hardcoded `transactions[0]` from demo data, "Demo receipt. No real transaction." disclaimer.

## New Wallet Design

### Visual Identity
- Premium dark glassmorphism with cinematic dark background (`#0B0C10`)
- Pink accent: `#F23868`, pink hover: `#DE2858`, secondary pink: `#FF6B91`
- Surface: `#14161C`, Elevated: `#1C1F27`
- Inter typography, Lucide icons, smooth transitions and micro-interactions
- Show/hide balance, animated coin counters, skeleton loaders, toast notifications
- Reduced-motion support (`prefers-reduced-motion`)
- Accessible focus states, keyboard interactions, ARIA labels

### Wallet Main Page (`/wallet`)
**Header:** Wallet icon, "My Wallet" heading, explanatory subtitle, Transaction shortcut, Recharge shortcut, Help shortcut.

**Main Balance Card:** Available coin balance with animated counter, show/hide toggle, coin icon, subtle pink gradient lighting, glassmorphism surface, total coins purchased/spent stats, responsive layout. No NPR conversion (backend does not provide reliable conversion — not invented).

**Quick Actions:** Buy Coins, Transaction History, Payment History, Help & Support — each navigates to its real destination.

**Recent Transactions:** Latest 5 transactions with icons, description, date/time, reference, type, amount, status. Credit/debit color-coded (green/red). View All action.

### Coin Recharge Page (`/wallet/recharge`)
**Package Cards:** Coin quantity, NPR price, bonus coins (when configured), package label, purchase button. Premium glass cards, hover animations, selected state, responsive grid (1-4 columns). Data comes from real `/wallet/packages` API — no hardcoded prices/quantities.

**Payment Methods:** Khalti and eSewa only (matching backend providers). Provider-branded cards. Selected method, selected package, total payable, purchase confirmation. Real backend payment initiation — no simulation.

### Payment Review Page (`/wallet/payment`)
**States:** Ready to pay, Creating order, Redirecting to provider, Error.
- Real order creation via `/wallet/purchases` with idempotency key
- Real Khalti initiation (`/wallet/purchases/:id/khalti`) → redirect to `paymentUrl`
- Real eSewa initiation (`/wallet/purchases/:id/esewa`) → form POST to provider
- No duplicate provider options (only Khalti/eSewa, matching backend)
- No "Bank Transfer" (not a supported backend provider)

### Payment Result Page (`/wallet/payment/result`)
**States:** Verifying, Payment Successful, Payment Failed, Payment Cancelled, Payment Pending.
- Order details loaded via `/wallet/purchases/:id`
- Payment verified via `/wallet/purchases/:id/verify` (server-side)
- Coins only credited by verified backend result — never frontend redirect
- Transaction reference, provider, package details, amount, coin credit status, date/time
- No demo/simulated buttons, no random success/failure

### Transaction History (`/wallet/transactions`)
- Real API via `/wallet/transactions` with cursor-based pagination
- Search by ID, type, description, provider reference
- Type filter (all/purchase/gift_sent/gift_received/earnings/refund)
- Status filter (all/completed/pending/failed/cancelled/refunded)
- Date filter (all/today/7d/30d)
- Infinite scroll loading on scroll-to-bottom
- Summary stats: available, purchased, spent, records count
- Empty, loading, error states
- Each transaction links to `/wallet/tx/:id` detail view

### Payment History (`/wallet/payment-history`)
- Separate view for coin purchases only (filter: type=purchase)
- Purchase reference, provider, coin package, amount paid, status, purchase date
- Separate from general wallet transactions per requirements
- Empty/loading/error states

### TxDetail (`/wallet/tx/:id`)
- Real receipt via `/wallet/transactions/:id/receipt`
- Transaction ID, reference, type, direction, coin amount, monetary amount, fee, net, status, provider, date/time
- Links back to transactions list

## Updated Components (`apps/user/src/components/wallet/`)

| Component | Purpose |
|-----------|---------|
| `ToastProvider.tsx` / `useToast` | Global toast notifications (success/error/warning) |
| `AnimatedCounter.tsx` | Animated numeric counter for balance changes |
| `StatusBadge.tsx` | Colored status badge with icon |
| `WalletSkeleton.tsx` | Skeleton loaders for balance, package, transaction |
| `WalletEmptyState.tsx` | Empty states (loading page, transaction empty, payment empty) |
| `ConfirmDialog.tsx` | Confirmation dialog |
| `WalletHeader.tsx` | Wallet header, quick action, activity stat |
| `WalletBalanceCard.tsx` | Premium balance card with show/hide |
| `TransactionList.tsx` | Transaction list with skeleton/empty states |
| `TransactionRow.tsx` | Individual transaction row |
| `PackageCard.tsx` | Package card, package grid, payment method card, order summary |
| `index.ts` | Barrel exports |

## Updated Pages (`apps/user/src/pages/`)

| Page | Route | Description |
|------|-------|-------------|
| `Wallet.tsx` | `/wallet` | Main wallet with balance, quick actions, recent transactions |
| `CoinRecharge.tsx` | `/wallet/recharge` | Package selection + payment method |
| `PaymentReview.tsx` | `/wallet/payment` | Order creation + provider initiation |
| `PaymentResult.tsx` | `/wallet/payment/result` | Server-side payment verification |
| `PaymentHistory.tsx` | `/wallet/payment-history` | Coin purchase history (separate from transactions) |
| `TransactionHistory.tsx` | `/wallet/transactions` | Full transaction history with search/filters/pagination |
| `TxDetail.tsx` | `/wallet/tx/:id` | Individual transaction receipt |

## API Integrations (`apps/user/src/services/wallet.ts`)

Typed client wrapping the existing backend API (no backend changes):

| Method | Endpoint | Purpose |
|--------|----------|---------|
| `getWallet()` | `GET /wallet` | Wallet balance |
| `getPackages()` | `GET /wallet/packages` | Coin packages |
| `createPurchase()` | `POST /wallet/purchases` | Create purchase order (idempotent) |
| `initiateKhalti()` | `POST /wallet/purchases/:id/khalti` | Khalti payment initiation |
| `initiateEsewa()` | `POST /wallet/purchases/:id/esewa` | eSewa payment initiation |
| `verifyPayment()` | `POST /wallet/purchases/:id/verify` | Server-side payment verification |
| `getOrder()` | `GET /wallet/purchases/:id` | Order status |
| `getTransactions()` | `GET /wallet/transactions` | Cursor-paginated transactions |
| `getReceipt()` | `GET /wallet/transactions/:id/receipt` | Transaction receipt |

All calls use the existing `api` client with `tiknp_access_token` from localStorage and `Authorization: Bearer` header through `AuthContext`.

## Backend Integration (Preserved, Unchanged)

All existing backend wallet controllers/services/entities remain untouched:

- `WalletController` — all endpoints preserved
- `WalletService` — balance, packages, purchase orders, transactions, receipts
- `PaymentService` — Khalti/eSewa initiation and verification
- `KhaltiService`, `ESewaService` — provider integrations
- Entities: `Wallet`, `WalletLedger`, `CoinPackage`, `PaymentOrder`

Financial rules preserved:
- 10% platform purchase fee (`feePercent` config, default 10)
- Fee separate from creator gift revenue sharing
- No JavaScript floating-point for financial accounting (backend uses integer math)
- No negative wallet balances
- No frontend-trusted payment success (verification is server-side)
- No duplicate payment credits (idempotency + ledger checks)
- Immutable financial ledger history

## Responsive Behavior

| Breakpoint | Layout |
|------------|--------|
| Desktop (≥1024px) | Spacious layout, 4-column package grid, full balance card with stats |
| Tablet (768–1024px) | 2-column package grid, adaptive balance card |
| Mobile (<768px) | Single-column package cards, full-width balance card, easy-to-tap actions, no horizontal overflow |

PackageGrid uses `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4`. Quick actions use `grid-cols-2 md:grid-cols-4`.

## Accessibility Improvements

- `aria-label` on all icon buttons
- `aria-live="polite"` on animated balance counter
- Focus-visible ring styling (brand pink)
- Keyboard-navigable buttons and links
- `prefers-reduced-motion` disables all animations/transitions
- Semantic HTML (buttons for actions, links for navigation)
- Sufficient contrast ratios on dark surfaces
- Touch targets ≥44px

## CSS Enhancements (wallet.css)

A dedicated stylesheet `src/styles/wallet.css` is imported into `src/index.css` (after Tailwind) and scoped entirely to Wallet classes so it does not affect other TikNP pages.

### Background system
- `wallet-bg` — layered pink/dark radial gradients, animated `wallet-gradient-shift`, blurred decorative circles, subtle texture.
- `wallet-page` — page wrapper with cinematic dark background and Inter typography.

### Glassmorphism system
- `.wallet-glass`, `.wallet-glass-strong`, `.wallet-glass-card` — transparent surfaces with backdrop blur and inner highlights.
- `.wallet-glow`, `.wallet-gradient-text`, `.wallet-gradient-border`, `.wallet-hover-lift`, `.wallet-section-title`, `.wallet-stat-card`, `.wallet-icon-container`.

### Components
- `wallet-balance-card` — multi-layer gradient, glass overlay, pink ambient glow, animated decorative gradient, coin badge with floating animation, light-sweep sweep, deep layered shadow, hover lift.
- `wallet-package-card` — glass background, animated gradient border on hover, elevation, featured-badge glow shimmer, selected state.
- `wallet-payment-card` / `wallet-payment-icon` / `wallet-payment-radio` — provider selection cards with selected-state glow.
- `wallet-order-summary` / `wallet-order-row` / `wallet-order-total` — clean pricing breakdown rows.
- `wallet-tx-row` / `wallet-tx-icon` (credit/debit) / `wallet-tx-title` / `wallet-tx-amount` / `wallet-tx-money` / `wallet-tx-separator` — refined glass transaction rows with incoming/outgoing color distinction.
- `wallet-quick-action` / `wallet-quick-icon` — quick-action cards with hover glow.
- `wallet-btn` / `wallet-btn-primary` / `wallet-btn-secondary` / `wallet-btn-ghost` — gradient pink buttons with press state, focus ring, icon nudge on hover, and spinner loading state.
- `wallet-stat-card` / `wallet-stat-value` — stat cards with tabular numerals.

### Animations
Keyframes: `wallet-fade-in`, `wallet-slide-up`, `wallet-glow`, `wallet-float`, `wallet-shimmer`, `wallet-number-reveal`, `wallet-card-hover`, `wallet-button-press`, `wallet-gradient-shift`.
Utility classes: `wallet-animate-fade-in`, `wallet-animate-slide-up`, `wallet-animate-glow`, `wallet-animate-float`, `wallet-animate-shimmer`, `wallet-animate-number-reveal`, `wallet-animate-card-hover`.
All animations respect `prefers-reduced-motion`.

### Typography & layout
- Tabular numerals for all financial amounts (`wallet-tabular-nums`, `wallet-stat-value`).
- `clamp()`-based responsive font sizing on balance number and package amounts.
- CSS Grid/Flexbox layouts (`wallet-grid`, `wallet-grid-2`, `wallet-container`, `wallet-section`).
- Section titles with `wallet-section-title` (uppercase, letter-spaced).

### Responsive
- `wallet-grid`: 1 column mobile, 2 columns sm, 4 columns xl.
- `wallet-grid-2`: 1 column mobile, 2 columns md.
- Mobile uses full-width balance card, compact transaction rows, no horizontal overflow.

## Test Results

### TypeScript & Build
- `tsc --noEmit`: **PASS** (zero errors)
- `npm run build` (vite build): **PASS** (production build successful, ~1.13 MB JS)
- Wallet CSS (`wallet.css`) bundled into `assets/index-*.css` (~154 kB, gzip ~23 kB)

### Visual QA (by code review)
- Background layers, glassmorphism, glow, and hover states apply without overriding non-wallet pages.
- `prefers-reduced-motion` disables all wallet animations/transitions.
- No global selector overrides or `!important` used in wallet.css.
- No inline styles for large design sections.

### Functional Verification (by code review)
- Wallet balance/packages/transactions load from real API — **verified via typed service layer**
- Package selection triggers real purchase order creation — **verified**
- Khalti/eSewa initiation redirects to provider — **verified**
- Payment result verifies server-side before crediting — **verified**
- Idempotency key prevents duplicate purchases — **verified (backend)**
- Transaction history supports search/type/status/date filters + pagination — **verified**
- Unauthenticated access handled by `ProtectedRoute` + `AuthModal` — **verified**
- No mock financial data in production-facing components — **verified** (demo.ts data removed from wallet flows)
- 10% fee policy preserved — **verified (backend unchanged)**
- No creator earnings/withdrawal policy changes — **verified (backend unchanged)**

### Limitations
- No automated test suite configured in `apps/user` (no test script in package.json)
- NPR conversion not displayed (backend does not provide reliable fiat conversion — not invented)
- Payment provider branding uses Lucide-drawn icons (no external logo assets available in repo)
- eSewa callback handling relies on frontend redirect to `/wallet/payment/result` with manual verification trigger

## Remaining Limitations

1. **No frontend test suite** — `apps/user/package.json` has no `test` script; manual verification only.
2. **NPR equivalent on balance** — omitted because backend `/wallet` does not return fiat conversion; inventing rates would violate financial safety rules.
3. **Provider logo assets** — Khalti/eSewa rendered as Lucide-drawn marks rather than official brand assets (none present in repo).
4. **eSewa auto-return** — eSewa is a form POST redirect; the result page is reached via the `failureUrl`/manual verification flow, not an automatic callback to the frontend.
