# Wallet, Gifts and Earnings

| Route | Component | Guard | Data |
|---|---|---|---|
| `/wallet` | `Wallet` | ✓ | **Live** |
| `/wallet/transactions` | `TransactionHistory` | ✓ | **Live** |
| `/wallet/recharge` | `CoinRecharge` | ✓ | **Live** |
| `/wallet/payment` | `PaymentReview` | ✓ | **Live** |
| `/wallet/payment/result` | `PaymentResult` | — | **Live** |
| `/wallet/payment-history` | `PaymentHistory` | ✓ | **Live** |
| `/wallet/tx/:id` | `TxDetail` | — | **Live** |
| `/gifts` | `GiftCatalog` | — | **Live** |
| `/earnings` | `Earnings` | ✓ | **Live** |
| `/earnings/payouts` | `PayoutHistory` | ✓ | ⚠️ **Demo** |
| `/earnings/withdraw` | `Withdrawal` | — | **Static** (local form only) |

Service: `apps/user/src/services/wallet.ts` (`walletApi`) plus direct `api` calls on some pages.

## Financial rules — do not re-derive in the UI

These are **backend-owned** and must be displayed, never recomputed:

- **10 % platform fee** on coin purchases: `fee = floor(gross * 10 / 100)`, `net = gross - fee`.
- `coinsToGrant = coins + bonus_coins`.
- The purchase fee is separate from creator gift revenue sharing.
- Coins are credited only after **server-side** payment verification.
- Order states: `CREATED → INITIATED → SUCCESS | FAILED | CANCELLED`.
- Purchases are idempotent via `idempotency_key`.

Authoritative references: `docs/backend/COIN_PURCHASE_RULES.md`, `docs/database/DATABASE_FINANCIAL_DESIGN.md`.

## `walletApi` surface

| Method | Endpoint |
|---|---|
| `getWallet` | `GET /wallet` |
| `getPackages` | `GET /wallet/packages` |
| `createPurchase` | `POST /wallet/purchases` (`{ packageId, provider, idempotencyKey }`) |
| `initiateKhalti` | `POST /wallet/purchases/:orderId/khalti` |
| `initiateEsewa` | `POST /wallet/purchases/:orderId/esewa` |
| `verifyPurchase` | `POST /wallet/purchases/:orderId/verify` |
| `getPurchase` | `GET /wallet/purchases/:orderId` |
| `getTransactions` | `GET /wallet/transactions` (cursor + type filter) |
| `getReceipt` | `GET /wallet/transactions/:id/receipt` |

## `CoinRecharge` — the reference premium page

Documented in depth at `docs/design-progress/COIN_RECHARGE_PAGE_V3.md`. Summary:

- Hero with a **CSS-drawn** metallic coin (no image assets exist for coin artwork).
- Provider selection via `PaymentMethodCard` using Lucide icons — **no Khalti/eSewa logo assets exist in the repo, and none were fabricated**.
- Sticky order summary on desktop, fixed CTA on mobile.
- Reuses `PackageGrid`, `PaymentMethodCard`, `OrderSummary`, `WalletLoadingPage`, `ToastProvider`.
- Extends `styles/wallet.css` with a recharge-specific section.

Treat that document as the design rationale; this file is the route map.

## `/wallet/payment/result`

Deliberately **unguarded**. Khalti/eSewa redirect the browser here; the page reads order status by reference rather than relying on session state. It must stay reachable without a token.

## States

Across wallet pages: loading skeleton (`WalletSkeleton`), empty (`WalletEmptyState`), error with retry, pending/processing, success, and disabled actions while submitting. Financial figures use tabular numerals.

## Known gaps

- **`PayoutHistory` renders `mockPayouts`** with `WD-DEMO-*` references. No payouts endpoint is called.
- **`Withdrawal` has no backend.** It is a local form ending in a confirmation dialog; no transfer is created.
- **No live payment provider credentials in development.** Khalti/eSewa initiation will fail without sandbox keys; a failed initiation is surfaced honestly rather than mocked as success.
- **Withdrawal has no destination-account management UI** in this component set.
- Wallet CSS is a separate 4th stylesheet (`styles/wallet.css`) — mobile-safe padding and `overflow-x-hidden` were applied there specifically; see `docs/design-system/TIKNP_RESPONSIVE_DESIGN_UPGRADE.md`.
