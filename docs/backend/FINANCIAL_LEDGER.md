# Financial Ledger

## Append-only
`wallet_ledger` is append-only. Historical rows are never edited or deleted. Corrections use compensating entries (e.g., a refund creates a new debit row).

## Fields
- `id`, `public_id` (UUID)
- `wallet_id`, `transaction_type` (purchase, refund, adjustment, ...), `direction` (credit/debit)
- `coin_amount` (integer coins)
- `gross_amount_npr`, `fee_amount_npr`, `net_amount_npr` (integer NPR, for purchase rows)
- `payment_order_id`, `provider_reference`, `idempotency_key`
- `status`, `description`, `created_at`

## Balance consistency
Wallet balance is updated inside the same DB transaction as the ledger insert. Reconciliation: `sum(coin_amount where direction='credit') - sum(coin_amount where direction='debit')` should equal `wallets.balance`.

## Idempotency
Before crediting, the service checks for an existing `purchase` ledger row for the order. If present, crediting is skipped (alreadyCredited=true). Pessimistic row locks prevent concurrent double-credit.

## Refunds
Refund support is designed (state transition SUCCESS→REFUNDED) but automatic refund policies are not implemented without approval. Refunds would create a compensating debit ledger entry and decrement balance.
