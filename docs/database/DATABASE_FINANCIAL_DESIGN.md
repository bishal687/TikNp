# TikNP — DATABASE_FINANCIAL_DESIGN.md

**Stage 3A — Financial Schema Review**  
**Project:** TikNP  
**Database:** PostgreSQL  
**Status:** Proposed — no financial code implemented

## 1. Financial Domain Tables

| Table | Purpose | Financial role |
|---|---|---|
| wallets | User coin balance | Holds `coin_balance` (BIGINT integer coin units) per user |
| wallet_ledgers | Immutable coin ledger | Append-only record of every coin credit/debit with before/after balance |
| coin_packages | Coin purchase catalog | Definable coin bundles with price, currency, bonus coins |
| payment_orders | Purchase order | Snapshot of gross amount, 10% platform fee, coin amount, provider |
| payment_transactions | Provider transactions | Individual provider transaction attempts linked to an order |
| payment_provider_events | Provider callbacks | Idempotent recording of provider webhook events |
| payment_refunds | Refunds | Refund records linked to a payment order |
| gifts | Gift catalog | Gift coin cost, media keys, active flag |
| live_gift_transactions | Gift sends | Links sender, recipient, stream creator, gift, coin amount, ledger entry |
| creator_earnings | Creator earning | Snapshot of gross coins, platform share, creator share, conversion |
| creator_earnings_ledgers | Creator earnings ledger | Append-only ledger of earnings, reserves, releases, settlements |
| creator_payout_accounts | Payout accounts | Encrypted payout account references per creator |
| withdrawal_policy_versions | Policy versions | Snapshot of withdrawal policy (min, max, fee, schedule) per version |
| withdrawal_requests | Withdrawal requests | Creator-initiated payout requests with amount, fee, status, idempotency |
| withdrawal_transactions | Payout execution | Provider payout transactions linked to a withdrawal request |

## 2. Transaction Flow & Duplicate Prevention

### Coin purchase
1. User selects coin package → `payment_orders` created with gross_amount, `platform_fee_amount` (10% snapshot), coin_amount, `payment_status = pending`.
2. Provider callback arrives → `payment_provider_events` inserted with unique `(provider, event_reference)` (dedup).
3. On verified success → DB transaction: insert `wallet_ledgers` with idempotency_key, increment `wallets.coin_balance`, mark `payment_orders.paid_at`.
4. `wallet_ledgers.idempotency_key` unique prevents duplicate coin crediting on retry.

### Gift send (LIVE)
1. Sender selects gift → validate sender has sufficient `wallets.coin_balance`.
2. DB transaction: debit sender wallet, insert `wallet_ledgers` (debit), insert `live_gift_transactions` with `wallet_ledger_id` unique, insert `creator_earnings` (snapshot), insert `creator_earnings_ledgers` (earning entry).
3. `live_gift_transactions.wallet_ledger_id` unique ensures one ledger entry per gift.
4. `creator_earnings.live_gift_transactions.id` unique ensures one earning per gift transaction.

### Withdrawal
1. Creator requests payout → validate available balance ≥ minimum.
2. DB transaction: reserve earnings (insert `creator_earnings_ledgers` reserve entry), create `withdrawal_requests` with idempotency_key.
3. On approval/payout → insert `withdrawal_transactions`, insert `creator_earnings_ledgers` settlement entry.
4. On rejection/failure → insert `creator_earnings_ledgers` release entry (restore reserve).
5. `withdrawal_requests.idempotency_key` unique prevents duplicate requests.

## 3. Fee Separation

- **10% coin-purchase fee** (ADR-009, accepted): recorded in `payment_orders.platform_fee_amount` as a snapshot at order creation. Separate from creator earnings.
- **Creator gift revenue percentage** (undecided): NOT hardcoded. `creator_earnings.platform_share_amount` and `creator_share_amount` are stored as accounting amounts at calculation time, preserving the snapshot. The actual percentage requires separate approval.

## 4. Money Representation

- Coin quantities: `BIGINT` (integer coin units, no decimals).
- Fiat amounts: `NUMERIC(12,2)` for payment orders/transactions/refunds; `NUMERIC(14,2)` for earnings/withdrawals.
- Conversion rate: `NUMERIC(18,8)` nullable in creator_earnings.
- No `FLOAT`, `REAL`, or `DOUBLE PRECISION` for financial values.
- Currency: `CHAR(3)` (e.g., NPR).

## 5. Immutability & Audit

- `wallet_ledgers`, `creator_earnings_ledgers`, `audit_logs`: append-only. Corrections use compensating entries, not row updates.
- `payment_orders`, `creator_earnings`: store snapshots (fee amounts, conversion rates) so historical records are not altered when config changes.
- `withdrawal_policy_versions`: each `withdrawal_requests` snapshots the policy version in force at request time.

## 6. No Assumed Conversion Rate

No coin-to-NPR conversion rate is assumed. `creator_earnings.conversion_rate` is nullable and populated only when an approved rate exists. Do not invent a rate.

## 7. Relationships Traceability

```
wallets.user_id → users.id (unique, one wallet per user)
wallet_ledgers.wallet_id → wallets.id
payment_orders.user_id → users.id
payment_orders.coin_package_id → coin_packages.id
payment_transactions.payment_order_id → payment_orders.id
payment_provider_events.payment_order_id → payment_orders.id (nullable)
payment_refunds.payment_order_id → payment_orders.id
live_gift_transactions.wallet_ledger_id → wallet_ledgers.id (unique)
live_gift_transactions.stream_creator_id → users.id (validates stream ownership)
creator_earnings.live_gift_transactions.id → live_gift_transactions.id (unique)
creator_earnings_ledgers.creator_earning_id → creator_earnings.id (nullable)
creator_earnings_ledgers.withdrawal_request_id → withdrawal_requests.id (nullable)
withdrawal_requests.creator_id → users.id
withdrawal_requests.payout_account_id → creator_payout_accounts.id (nullable)
withdrawal_requests.reviewed_by → users.id (nullable)
withdrawal_requests.withdrawal_policy_version → withdrawal_policy_versions.id
withdrawal_transactions.withdrawal_request_id → withdrawal_requests.id
```

## 8. Unresolved Financial Decisions

- Coin-purchase fee calculation basis (deducted from purchase vs added on top vs internal allocation) — D-01.
- Coin bundles, gift prices, taxes, refunds, chargebacks — D-02.
- Creator payout rules, eligibility, reconciliation — D-03.
- Creator gift revenue percentage — undecided, not hardcoded.
- Coin-to-NPR conversion methodology — undecided.
- Tax treatment of coin purchase fees and creator earnings — undecided.
