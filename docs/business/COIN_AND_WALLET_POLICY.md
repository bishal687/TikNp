# Coin and Wallet Policy

## Table of Contents
- [Overview](#overview)
- [Wallet Rules](#wallet-rules)
- [Append-Only Ledger](#append-only-ledger)
- [Balance Computation](#balance-computation)
- [Refunds](#refunds)
- [No Fiat / No Peer Transfer](#no-fiat--no-peer-transfer)
- [Redis Not Used for Balances](#redis-not-used-for-balances)
- [Numeric Money Types](#numeric-money-types)
- [Coin Packages Config](#coin-packages-config)
- [Current Status vs Planned](#current-status-vs-planned)
- [Open Decisions (PENDING)](#open-decisions-pending)
- [Cross-References](#cross-references)

## Overview
One wallet per user; balance in coins (BIGINT). All balance changes recorded in append-only `wallet_ledger`. Financial source of truth = PostgreSQL.

## Wallet Rules
- 1 wallet per user.
- Balance stored as BIGINT coins.
- Balance updated inside same DB transaction as ledger insert.

## Append-Only Ledger
`wallet_ledger` append-only; historical rows never edited/deleted. Corrections via compensating entries. Fields: id, public_id (UUID), wallet_id, transaction_type (purchase, refund, adjustment, ...), direction (credit/debit), coin_amount (integer coins), gross_amount_npr, fee_amount_npr, net_amount_npr (integer NPR, purchase rows), payment_order_id, provider_reference, idempotency_key, status, description, created_at.

## Balance Computation
`balance = SUM(credit) - SUM(debit)` should equal `wallets.balance`. Reconciliation check.

## Refunds
Compensating debit ledger entry + decrement balance. Designed (SUCCESS→REFUNDED) but automatic refund policies not implemented without approval.

## No Fiat / No Peer Transfer
No NPR fiat balance. No send-coins/peer transfer.

## Redis Not Used for Balances
Redis not used for balances. PostgreSQL is source of truth.

## Numeric Money Types
All values integer (coins / minor units). NUMERIC money types; no floats.

## Coin Packages Config
`coin_packages`: coins, bonus_coins, price_npr, is_active.

## Current Status vs Planned
- Implemented: wallet, ledger, balance, packages, idempotency.
- NOT implemented: refunds automatic, peer transfer, fiat.

## Open Decisions (PENDING)
See `MONETIZATION_POLICY.md` Open Decisions; currency/conversion rate pending owner approval.

## Cross-References
- `MONETIZATION_POLICY.md`
- `CREATOR_REVENUE_POLICY.md`
- `../features/WALLET_AND_PAYMENTS.md`
- `../features/GIFTS_AND_CREATOR_EARNINGS.md`
- `../quality/KNOWN_ISSUES.md`

Sources: docs/backend/WALLET_ARCHITECTURE.md, docs/backend/FINANCIAL_LEDGER.md
EOF