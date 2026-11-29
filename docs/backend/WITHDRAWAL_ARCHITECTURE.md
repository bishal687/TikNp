# Withdrawal Architecture

## Entities
- `withdrawal_requests` — request records with status lifecycle.
- `payout_methods` — creator payout methods (masked identifiers).
- `withdrawal_status_history` — append-only audit trail.

## Lifecycle
REQUESTED → UNDER_REVIEW → APPROVED/REJECTED → (APPROVED → PROCESSING → PAID/FAILED) or CANCELLED.

## Policy
Withdrawals are disabled until `WITHDRAWAL_POLICY_CONFIGURED=true`. Payouts require `PAYOUTS_ENABLED=true`. Eligibility returns policy-not-configured otherwise.

## Payouts
Real money transfers are NOT implemented. Provider adapters are a follow-up. Payout status transitions to APPROVED/PROCESSING/PAID are blocked when payouts disabled.

## Financial integrity
- Idempotency keys on requests.
- State machine validation.
- Audit history on every transition.
- Available earnings come from EarningsService (currently 0 until revenue policy approved).
