# Wallet and Payments

Consolidated reference for TikNP wallet + payment feature. Combines wallet API, architecture, coin purchase rules, Khalti/eSewa integrations, payment security, financial ledger, and UI redesign status.

## Table of Contents

- [Current status vs planned](#current-status-vs-planned)
- [Wallet endpoints](#wallet-endpoints)
- [Coin packages](#coin-packages)
- [10% purchase fee](#10-purchase-fee)
- [Order state machine](#order-state-machine)
- [Khalti flow](#khalti-flow)
- [eSewa flow](#esewa-flow)
- [Payment security](#payment-security)
- [Financial ledger](#financial-ledger)
- [Wallet UI redesigns](#wallet-ui-redesigns)
- [Payouts / withdrawals](#payouts--withdrawals)
- [Sandbox status](#sandbox-status)
- [Known issues / limitations](#known-issues--limitations)
- [Cross-links](#cross-links)

## Current status vs planned

Implemented (backend): wallet CRUD, coin packages, purchase orders, Khalti + eSewa initiation/verification, server-side verification, idempotency, append-only ledger, fee calculation. Implemented (frontend): wallet dashboard, premium/Everest redesigns, coin recharge V3, transaction history, payment pages. Not implemented: payouts/withdrawals as functional flow, payouts endpoints wired to wallet UI, provider connection state, server aggregation endpoints. Sandbox credentials not verified. Manual QA not performed.

## Wallet endpoints

Base `/api/v1/wallet`, auth required. Envelope `{ success, message, data }`.

| Method | Path | Notes |
|---|---|---|
| GET | `/wallet` | `{ balance, currency: 'coins', status, walletId }` |
| GET | `/wallet/packages` | active packages `{ id, name, coins, bonusCoins, totalCoins, priceNpr, description }` |
| POST | `/wallet/purchases` | `{ packageId, provider ('khalti'|'esewa'), idempotencyKey }` → order DTO |
| POST | `/wallet/purchases/:orderId/khalti` | `{ pidx, paymentUrl, orderId }` |
| POST | `/wallet/purchases/:orderId/esewa` | `{ formUrl, fields, orderId }` |
| POST | `/wallet/purchases/:orderId/verify` | `{ provider, data? }` → `{ status, credited?, alreadyCredited? }` |
| GET | `/wallet/purchases/:orderId` | order status |
| GET | `/wallet/transactions` | `cursor`, `limit`, `type` → `{ items, pagination }` |
| GET | `/wallet/transactions/:transactionId/receipt` | receipt details |

## Coin packages

Configurable (`coin_packages`): `coins`, `bonus_coins`, `price_npr`, `is_active`, sort order. `totalCoins = coins + bonusCoins`. Coins granted come from package config, not NPR conversion.

## 10% purchase fee

TikNP takes 10% fee on each successful purchase. `fee = floor(gross * 10 / 100)` integer arithmetic. Stored: `payment_orders.amount_npr` (gross), `fee_npr`, `net_npr`. Fee recorded on purchase ledger entry (`fee_amount_npr`). Applied exactly once per order. Distinct from future creator gift revenue split (not implemented). See `../business/COIN_AND_WALLET_POLICY.md`.

## Order state machine

`PaymentOrder.status`: `CREATED → INITIATED → SUCCESS/FAILED/CANCELLED → (SUCCESS →) REFUNDED`. Invalid transitions throw. Duplicate verification safe: SUCCESS short-circuits; ledger idempotency prevents double credit. Refund support designed (SUCCESS→REFUNDED) but automatic refund policies not implemented without approval.

## Khalti flow

1. Create purchase order (`POST /wallet/purchases`).
2. Initiate Khalti (`POST /wallet/purchases/:orderId/khalti`) → server calls Khalti ePayment initiate (sandbox/production secret). Returns `payment_url`.
3. Frontend redirects user to `payment_url`.
4. Khalti redirects to `return_url` with `pidx`.
5. Frontend calls `POST /wallet/purchases/:orderId/verify` `{ provider: 'khalti' }`.
6. Server calls Khalti lookup; verifies status=Completed, purchase_order_id match, total_amount match (paisa).
7. On success, transition to SUCCESS and credit wallet (idempotent).

Env: `KHALTI_SECRET_KEY`, `KHALTI_PUBLIC_KEY`, `KHALTI_INITIATE_URL` (default sandbox), `KHALTI_LOOKUP_URL` (default sandbox), `APP_BASE_URL`, `API_BASE_URL`. Secret never exposed to frontend; verification server-side.

## eSewa flow

1. Create purchase order.
2. Initiate eSewa (`POST /wallet/purchases/:orderId/esewa`) → server generates HMAC-SHA256 signature over `total_amount,transaction_uuid,product_code`; returns form fields + form URL.
3. Frontend POSTs fields to eSewa.
4. eSewa redirects to success_url (backend callback) or failure_url.
5. Frontend/backend calls `POST /wallet/purchases/:orderId/verify` `{ provider: 'esewa' }`.
6. Server calls eSewa status API; verifies status=COMPLETE, transaction_uuid match, total_amount match.
7. On success, transition to SUCCESS and credit wallet (idempotent).

Signature: `base64(HMAC-SHA256(secret, "total_amount={n},transaction_uuid={uuid},product_code={code}"))`.

Env: `ESEWA_MERCHANT_CODE` (default EPAYTEST sandbox), `ESEWA_SECRET_KEY`, `ESEWA_FORM_URL`, `ESEWA_STATUS_URL`, `APP_BASE_URL`, `API_BASE_URL`. Unsigned callbacks not trusted; verification server-side via status API.

## Payment security

Principles: never trust client-provided status; all verification server-side via provider APIs; amounts/currency/references verified against stored orders; idempotency keys + unique provider references prevent duplicates; pessimistic locks prevent concurrent double-crediting. Protections: unique `idempotency_key` on payment_orders; unique `provider_reference` (where not null); state machine rejects invalid transitions; ledger idempotency check before crediting; user ownership checks; secret keys server-only env vars. Replay: repeated verify on SUCCESS short-circuits, returns `alreadyCredited=true`. Unresolved: per-endpoint rate limiting; webhook signature verification for provider push callbacks (not implemented; polling verification used); refund/chargeback policies; creator revenue-sharing percentage.

## Financial ledger

`wallet_ledger` append-only; historical rows never edited/deleted; corrections use compensating entries. Fields: `id`, `public_id` (UUID), `wallet_id`, `transaction_type` (purchase, refund, adjustment, ...), `direction` (credit/debit), `coin_amount`, `gross_amount_npr`, `fee_amount_npr`, `net_amount_npr`, `payment_order_id`, `provider_reference`, `idempotency_key`, `status`, `description`, `created_at`. Balance updated inside same DB transaction as ledger insert. Reconciliation: `sum(credit) - sum(debit)` should equal `wallets.balance`. Idempotency: service checks for existing purchase ledger row for order before crediting; pessimistic row locks prevent concurrent double-credit. Refunds: designed (SUCCESS→REFUNDED) but automatic refund policies not implemented; would create compensating debit ledger entry and decrement balance. PostgreSQL is source of truth; Redis not used for balances.

## Wallet UI redesigns

Three documented redesign passes: premium dashboard (`WALLET_PREMIUM_DASHBOARD_REDESIGN.md`), Everest premium (`TIKNP_EVEREST_WALLET_PREMIUM_REDESIGN.md`), coin recharge V3 (`COIN_RECHARGE_PAGE_V3.md`). All frontend-only; no backend changes. Features: Everest hero with self-contained SVG asset, summary cards, SVG analytics from loaded transactions, transaction filters, coin package preview, provider row, add-money form, conditional creator earnings, withdrawal/insights panels. Tests: TypeScript build passed, Vite build passed; backend build passed (sanity). Manual browser/UI interaction testing NOT performed. Responsive breakpoints claimed but not manually verified. Analytics derived from bounded loaded history (not server aggregation). Creator earnings/withdrawals shown as unavailable unless real data supports. Provider "connected" state not API-backed.

## Payouts / withdrawals

**Not implemented as functional flow.** `PayoutHistory` renders `mockPayouts` with `WD-DEMO-*` references; no payouts endpoint called. `Withdrawal` page is local form only, no transfer created. Withdrawal APIs exist under `/creator/withdrawals` but wallet dashboard does not integrate them. Earnings module tracks gift-coin sources but revenue policy pending approval; no payable/withdrawable conversion guaranteed. Payouts route `/earnings/payouts` marked Demo, `/earnings/withdraw` Static.

## Sandbox status

Khalti/eSewa sandbox credentials not verified in this environment; initiation will fail without sandbox keys; failed initiation surfaced honestly rather than mocked. No real payment provider credentials in development. Sandbox != production. Manual QA not performed. End-to-end callback reachability not validated.

## Known issues / limitations

- No separate NPR fiat wallet balance; balance is coins.
- No send-coins/peer-transfer API.
- Creator earnings not unified into wallet API; `/creator/earnings` separate with policy constraints.
- Withdrawals not integrated into wallet dashboard.
- No provider connection state API.
- No server-side time-series aggregation endpoint; charts derived from loaded transactions.
- Per-endpoint rate limiting not wired.
- Webhook signature verification for provider push callbacks not implemented.
- Refund/chargeback policies unresolved.
- Creator revenue-sharing percentage unresolved.
- Large frontend bundle chunk-size warning (pre-existing).

## Cross-links

- `MESSAGING_AND_NOTIFICATIONS.md`
- `GIFTS_AND_CREATOR_EARNINGS.md`
- `../business/COIN_AND_WALLET_POLICY.md`
- `../architecture/SECURITY_ARCHITECTURE.md`
- `../quality/KNOWN_ISSUES.md`
- Sources: `docs/backend/WALLET_API.md`, `docs/backend/WALLET_ARCHITECTURE.md`, `docs/backend/COIN_PURCHASE_RULES.md`, `docs/backend/ESEWA_INTEGRATION.md`, `docs/backend/KHALTI_INTEGRATION.md`, `docs/backend/PAYMENT_SECURITY.md`, `docs/backend/FINANCIAL_LEDGER.md`, `docs/wallet/*`, `docs/design/PAGES/wallet.md`, `docs/design/WALLET_PAGE_DESIGN_GUIDE.md`, `docs/design-progress/COIN_RECHARGE_PAGE_V3.md`.
