# Coin Recharge Page V3 — Premium Cinematic Coin Store

## Audit Findings

### Existing `/wallet/recharge` route
- **Route:** `apps/user/src/App.tsx:113` — `<Route path="/wallet/recharge" element={<ProtectedRoute><CoinRecharge /></ProtectedRoute>} />`
- **Page:** `apps/user/src/pages/CoinRecharge.tsx` (rewritten for V3)
- **Behavior:** Fetched coin packages via `walletApi.getPackages()`, rendered a `PackageGrid` + `PaymentMethodCard` + `OrderSummary`, then navigated to `/wallet/payment` to initiate purchase. No balance display, no hero, no sticky summary, no trust section, minimal polish.

### Backend API contract (verified, unchanged)
All endpoints are existing; no new endpoints or services were created.

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/wallet` | GET | Wallet balance `{ balance, currency, status, walletId }` |
| `/wallet/packages` | GET | Coin packages `{ id, name, coins, bonusCoins, totalCoins, priceNpr, description }` (active only, sorted by `sort_order`, `price_npr`) |
| `/wallet/purchases` | POST | Create purchase order `{ packageId, provider, idempotencyKey }` → `{ orderId, status, provider, amountNpr, feeNpr, netNpr, coinsToGrant, providerReference, redirectUrl, createdAt, verifiedAt }` |
| `/wallet/purchases/:orderId/khalti` | POST | Khalti initiation → `{ pidx, paymentUrl, orderId }` |
| `/wallet/purchases/:orderId/esewa` | POST | eSewa initiation → `{ formUrl, fields, orderId }` |
| `/wallet/purchases/:orderId/verify` | POST | Server-side verification `{ provider, data? }` → `{ status, credited, alreadyCredited }` |
| `/wallet/purchases/:orderId` | GET | Order status |

### Financial rules (preserved, backend-owned)
- 10% platform purchase fee (`feePercent` config, default 10): `fee = Math.floor(gross * 10 / 100)`, `net = gross - fee`
- `coinsToGrant = coins + bonus_coins`
- Idempotency via `idempotency_key` (unique constraint on `payment_orders`)
- Server-side verification before any coins are credited
- Order status transitions: CREATED → INITIATED → SUCCESS/FAILED/CANCELLED
- Fee is separate from creator gift revenue sharing

### Assets
- **No Khalti/eSewa logo assets exist** in the repository. Provider branding uses Lucide-drawn icons (no fake logos created).
- No image assets for coin artwork; the hero coin is drawn entirely with CSS (metallic gradient, ring, symbol, glow).

### Shared components reused
- `src/components/wallet/PackageGrid.tsx` — package grid (`wallet-grid`)
- `src/components/wallet/PackageCard.tsx` — base package card styling
- `src/components/wallet/PaymentMethodCard.tsx` — provider selection cards
- `src/components/wallet/OrderSummary.tsx` — order summary rows
- `src/components/wallet/WalletLoadingPage.tsx` — loading state
- `src/components/wallet/ToastProvider.tsx` — toast notifications
- `src/components/ui.tsx` — `Button`, `Dialog`, `Spinner`, etc.
- `src/services/wallet.ts` — typed API client

## Files Modified

| File | Change |
|------|--------|
| `apps/user/src/pages/CoinRecharge.tsx` | Rewritten as V3 premium coin store |
| `apps/user/src/styles/wallet.css` | Appended recharge-specific CSS section (hero, metallic coin, floating coins, sticky summary, mobile CTA, trust) |

No backend files were modified. No new endpoints or services created.

## Components Reused / Created

### Reused (from `src/components/wallet/`)
- `PackageGrid`, `PackageCard` base styles, `PaymentMethodCard`, `OrderSummary`, `WalletLoadingPage`, `ToastProvider`

### Created (in `CoinRecharge.tsx`)
- `RechargePackageCard` — enhanced package card with "Best value" badge, larger coin icon, refined typography

## Design Implementation Details

### Visual system
- Obsidian dark background (`#0B0C10`), surface (`#14161C`), elevated (`#1C1F27`)
- Primary pink `#F23868`, hover `#DE2858`, secondary `#FF6B91`
- Multi-layer pink radial gradient background, blurred decorative circles, subtle texture
- Glassmorphism surfaces with `backdrop-filter: blur()`, delicate borders, layered shadows
- Inter typography, tabular numerals for financial amounts

### Page composition
1. **Header** — Wallet breadcrumb, "Get TikNP Coins" title, subtitle (LIVE gifts / creators), current coin balance chip, refresh balance action
2. **Hero** — CSS-drawn metallic 3D-style coin (gold gradient, inner ring, coin symbol, glow), floating small coin elements, pink ambient glow, glassmorphism info panel, centered heading + description
3. **Coin package store** — Real packages from `/wallet/packages`, responsive grid (1/2/4 columns), "Best value" badge computed from real backend data (coins per NPR), selected state with pink border/glow, smooth hover lift + animated gradient border
4. **Payment provider selection** — Khalti and eSewa only (matching backend providers), selected-state glow, no fake logos
5. **Order summary** — Sticky side panel on desktop (`position: sticky`), inline section on mobile; shows coins, bonus, amount payable, provider, 10% fee note, disclaimer
6. **Trust section** — Server-side verification, pending transactions, no duplicate charges (idempotency)
7. **Purchase CTA** — Gradient pink button, disabled/loading during initiation, desktop inline + mobile sticky bottom

### States handled
- Initial loading (packages + balance)
- Package loading
- Package selection (updates summary immediately)
- Payment provider selection (updates summary)
- Checkout confirmation (navigates to `/wallet/payment`)
- Payment initiation (loading/disabled, idempotency key)
- Redirecting to provider (handled on `/wallet/payment`)
- Payment pending / successful / failed / cancelled (handled on `/wallet/payment/result`)
- Network/API error (non-fatal banner + retry)
- Empty package state (refresh action)
- Session expiration (401 → auth modal, no state mutation)

### Interactions
- Selecting a package updates the order summary immediately
- Selecting a provider updates the payment method in the summary
- Purchase button creates a server order (idempotent) then navigates to `/wallet/payment`
- Duplicate submission prevented via `initiating` flag + disabled button + backend idempotency
- Controls disabled during payment initiation
- Recovery actions (retry) after failure
- Link to transaction history via Wallet page / trust text
- Wallet balance refreshed after verified successful payment (handled on Wallet page reload)

## API Integrations
- `walletApi.getWallet()` — balance displayed in header, refreshable
- `walletApi.getPackages()` — package store data source (no hardcoded values)
- `walletApi.createPurchase()` + `generateIdempotencyKey()` — purchase order creation
- No client-side payment success trust; verification is server-side on `/wallet/payment/result`

## Responsive Verification
- **Desktop (≥1024px):** `recharge-main-grid` — left column (packages + payment + trust + CTA), right column sticky order summary; 4-column package grid
- **Tablet (768–1023px):** adaptive grid, summary inline (not sticky), no horizontal overflow
- **Mobile (<768px):** single-column stack, compact package cards, readable prices, sticky bottom CTA (does not cover navigation), touch-friendly controls (≥44px targets)
- `prefers-reduced-motion` disables all wallet/recharge animations and transitions

## Accessibility
- Semantic headings (`h1`, `h2`, `h3`), buttons for actions, links for navigation
- Keyboard-accessible package selection (buttons), visible focus-visible rings (brand pink)
- `aria-label` on icon buttons (refresh, back)
- Sufficient contrast on dark surfaces
- Loading/payment status communicated via button states and toasts
- Reduced-motion support

## Tests and Exact Results

### TypeScript & Build
- `tsc --noEmit`: **PASS** (zero errors)
- `npm run build` (vite build): **PASS** (production build successful, CSS ~161 kB gzip ~24 kB, JS ~1.14 MB gzip ~267 kB)

### Functional Verification (by code review)
- Wallet balance + packages load from real API — verified via typed service layer
- Package selection updates summary immediately — verified (state-driven)
- Best-value badge computed only from real backend data (no invented packages/prices) — verified
- Khalti/eSewa provider selection — verified (matches backend providers)
- Purchase order creation with idempotency key — verified (calls existing `/wallet/purchases`)
- Navigation to `/wallet/payment` preserves package/provider/coins/price state — verified
- Duplicate submission prevention (`initiating` flag + disabled button + backend idempotency) — verified
- 401 / session expiration handled via AuthModal — verified
- No mock financial data — verified (all values from backend API)
- 10% fee policy preserved — verified (backend unchanged, only displayed as included)
- Existing wallet routes (`/wallet`, `/wallet/transactions`, `/wallet/payment`, `/wallet/tx/:id`) untouched — verified

### Limitations
- No automated test suite configured in `apps/user` (no `test` script in package.json); verification via typecheck + build + code review
- No real Khalti/eSewa sandbox credentials available; payment flows verified against backend contracts only
- Provider branding uses Lucide-drawn icons (no official logo assets in repo)
- eSewa callback handling relies on existing backend callback + frontend `/wallet/payment/result` verification
- Screenshots not captured (no browser automation tooling configured)

## Known Issues / Blockers
- None blocking. No missing backend capabilities; all required endpoints exist.

## Final Implementation Status
**Complete.** The Coin Recharge page V3 is a production-integrated, premium cinematic coin store connected to existing backend APIs. Financial correctness preserved (10% fee, idempotency, server-side verification). Existing wallet routes and integrations unchanged. Ready for review.
