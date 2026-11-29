# Payout Provider Status

## Status: NOT IMPLEMENTED
Real money transfers are disabled. Provider adapters are a follow-up.

## Providers considered
- Khalti: supports payments (collections). Disbursement/payout capability must be verified against official docs before implementation.
- eSewa: supports payments (collections). Payout capability must be verified.
- Bank transfer: requires banking partner integration.

## Verification required
- Official merchant/payout API documentation.
- Sandbox disbursement endpoints.
- Settlement confirmation webhooks.
- Failure/reversal handling.

No payout is marked PAID without provider confirmation. No fake payouts are generated.
