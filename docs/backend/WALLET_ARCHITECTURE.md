# Wallet Architecture

## Entities
- `wallets` — one per user, balance in coins (bigint).
- `coin_packages` — configurable packages (coins, bonus_coins, price_npr, is_active).
- `payment_orders` — purchase attempts with state machine.
- `wallet_ledger` — append-only ledger; every balance change has a row.

## Services
- `WalletService` — wallet/package/order/ledger CRUD, fee calculation, crediting.
- `PaymentService` — orchestrates Khalti/eSewa initiation and verification.
- `KhaltiService` — Khalti ePayment initiate + lookup.
- `ESewaService` — eSewa ePay v2 signature + status check.

## State machine (PaymentOrder.status)
CREATED → PENDING/INITIATED/FAILED/CANCELLED → INITIATED → SUCCESS/FAILED/CANCELLED → SUCCESS → REFUNDED.

Invalid transitions throw. Duplicate verification is safe (SUCCESS short-circuits; ledger idempotency prevents double credit).

## Financial source of truth
PostgreSQL. Redis is not used for balances. Ledger is append-only; corrections use compensating entries.
