# TikNP LIVE — Stage 6 Coins, Wallet, LIVE Gifts, Payments & Creator Earnings

## Summary
- Wallet, coin packages, Khalti/eSewa payment services already existed.
- Added Gift catalog entity and migration.
- Added GiftSend entity and migration.
- Added GiftService with transactional send: balance check, debit, ledger entry, gift send record, earnings ingest, socket broadcast.
- Added GiftController: GET /gifts, POST /gifts/send.
- Added seed migration for default gifts.
- Frontend LiveRoom gift panel to fetch gifts and send gift.
- Socket event live:gift:new broadcast on successful send.

## Security
- Server-side price and balance validation.
- Idempotency key.
- Atomic transaction.
- No client-trusted amounts.

## Tests
- Backend build: PASS
- Frontend build: PASS
- live.verify.ts: PASS

## Limitations
- Creator revenue percentage remains pending_policy.
- Withdrawal/payout not implemented in this subset.
- Khalti/eSewa use existing services (sandbox config required).
- Gift panel minimal UI.
