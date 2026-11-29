# Withdrawal API

Base paths: `/api/v1/creator/withdrawals`, `/api/v1/creator/payout-methods`, `/api/v1/admin/withdrawals`. All require authentication.

## Creator
- `GET /creator/withdrawals/eligibility` — policy/eligibility status.
- `GET /creator/withdrawals` — list (cursor, limit).
- `POST /creator/withdrawals` — create `{ amountMinor, method, payoutMethodId?, idempotencyKey? }`.
- `GET /creator/withdrawals/:id`
- `POST /creator/withdrawals/:id/cancel`
- `GET /creator/payout-methods`
- `POST /creator/payout-methods` — `{ method, accountIdentifier, accountName? }`
- `POST /creator/payout-methods/:id/delete`

## Admin
- `GET /admin/withdrawals?status=&cursor=&limit=`
- `POST /admin/withdrawals/:id/approve` — `{ reason? }`
- `POST /admin/withdrawals/:id/reject` — `{ reason }`
- `GET /admin/withdrawals/:id/audit`

## Status
Policy not configured → eligibility returns disabled; createRequest throws.
Payouts disabled → approve/processing/pay blocked.
