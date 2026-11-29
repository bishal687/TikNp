# Coin Purchase Rules

## 10% purchase fee
TikNP takes a 10% fee on each successful coin purchase.

Example: NPR 1,000 purchase → gross 1,000, fee 100 (10%), net allocation 900.

- Fee is calculated as `floor(gross * 10 / 100)` using integer arithmetic (no floats).
- Stored separately: `payment_orders.amount_npr` (gross), `fee_npr`, `net_npr`.
- The fee is recorded on the purchase ledger entry (`fee_amount_npr`).
- Applied exactly once per order.
- The coin quantity granted comes from the package configuration (`coins + bonus_coins`), not from NPR conversion.

## Fee vs creator revenue share
The 10% purchase fee is distinct from the future creator gift-revenue split, which remains unresolved and is NOT implemented here.

## Idempotency
- `idempotency_key` is unique on payment_orders.
- `provider_reference` is unique (where not null).
- Crediting checks for an existing purchase ledger entry before granting; safe under concurrent verification.
