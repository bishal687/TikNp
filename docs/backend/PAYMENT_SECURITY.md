# Payment Security

## Principles
- Never trust client-provided payment status.
- All verification is server-side via provider APIs.
- Amounts, currency, and references are verified against stored orders.
- Idempotency keys and unique provider references prevent duplicates.
- Pessimistic locks prevent concurrent double-crediting.

## Protections
- Unique `idempotency_key` on payment_orders.
- Unique `provider_reference` (where not null).
- State machine rejects invalid transitions.
- Ledger idempotency check before crediting.
- User ownership checks on all endpoints.
- Secret keys are server-only env vars.

## Replay / duplicate callbacks
Repeated verify calls on a SUCCESS order short-circuit and return alreadyCredited=true without re-crediting.

## Unresolved
- Per-endpoint rate limiting.
- Webhook signature verification for provider push callbacks (not implemented; polling verification used).
- Refund/chargeback policies.
- Creator revenue-sharing percentage.
