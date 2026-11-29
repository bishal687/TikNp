# Stage 6 Implementation Baseline

## Existing implementation
- Wallet module: getWallet, packages, purchase orders, Khalti/eSewa initiation/verification services.
- Earnings module: creator earnings sources/ledger, pending_policy.
- Withdrawals module: request, admin review, status history.
- Gifts module: gift catalog, gift send transaction, socket broadcast.
- Frontend: Wallet, GiftCatalog, Earnings, Withdrawal pages.

## Missing for production
- Payment sandbox verification (no credentials).
- Creator revenue-share policy decision.
- Automated payout provider integration.
- Production Docker/TLS/reconciliation rehearsal.
- Runtime RBAC and integration tests.

## Security concerns
- No negative balance checks at DB constraint level? Need inspect.
- Secrets must be provided via env.

## Test evidence
- Backend build PASS.
- Frontend build PASS.
- wallet.verify.ts, earnings.verify.ts, withdrawals.verify.ts, live.verify.ts, gift.verify.ts PASS.

## Files to modify (if proceeding)
- backend/src/wallet/*.ts
- backend/src/gifts/*.ts
- docker-compose.yml
- frontend pages.

## External dependencies
- Khalti/eSewa credentials.
- Owner decision on revenue share.
- Payout provider.
