# Monetization Policy

## Table of Contents
- [Overview](#overview)
- [Coin Packages](#coin-packages)
- [10% Purchase Fee](#10-purchase-fee)
- [Order State Machine](#order-state-machine)
- [Server-Side Verification](#server-side-verification)
- [Idempotency](#idempotency)
- [Purchase Fee vs Creator Gift-Revenue Split](#purchase-fee-vs-creator-gift-revenue-split)
- [Current Status vs Planned](#current-status-vs-planned)
- [Open Decisions (PENDING)](#open-decisions-pending)
- [Cross-References](#cross-references)

## Overview
TikNP monetizes through coin purchases: users buy coin packages (coins + bonus coins) via Khalti/eSewa. A 10% purchase fee is deducted per successful order. Financial source of truth = PostgreSQL append-only ledger.

## Coin Packages
`coin_packages` — configurable: `coins`, `bonus_coins`, `price_npr`, `is_active`. Coin quantity granted comes from package config (`coins + bonus_coins`), not NPR conversion.

## 10% Purchase Fee
- Fee = `floor(gross * 10 / 100)` integer arithmetic, no floats.
- Stored: `payment_orders.amount_npr` (gross), `fee_npr`, `net_npr`; ledger entry `fee_amount_npr`.
- Applied exactly once per order.

Example: NPR 1,000 → gross 1,000, fee 100, net allocation 900.

## Order State Machine
`PaymentOrder.status`: CREATED → PENDING/INITIATED/FAILED/CANCELLED → INITIATED → SUCCESS/FAILED/CANCELLED → SUCCESS → REFUNDED. Invalid transitions throw. Duplicate verification safe (SUCCESS short-circuits).

## Server-Side Verification
Khalti/eSewa initiation + lookup; PaymentService orchestrates. Sandbox NOT executed; production BLOCKED pending credentials/verification.

## Idempotency
- `idempotency_key` unique on `payment_orders`.
- `provider_reference` unique (where not null).
- Crediting checks existing purchase ledger entry before granting; safe under concurrent verification; pessimistic row locks.

## Purchase Fee vs Creator Gift-Revenue Split
The 10% purchase fee is distinct from the future creator gift-revenue split, which remains unresolved and is NOT implemented. Purchase fee does NOT affect creator earnings.

## Current Status vs Planned
- Implemented: purchase rules, fee calc, state machine, idempotency, ledger.
- NOT implemented: Khalti/eSewa sandbox executed, production credentials, refunds automatic.

## Open Decisions (PENDING)
Owner approval required:
1. Creator revenue percentage (share of gift value).
2. NPR-to-coin conversion rate for earnings.
3. Minimum withdrawal threshold.
4. Payout schedule.
5. Withdrawal fees.
6. Tax deductions.
7. Required creator KYC documents.
8. Refund/chargeback handling for gifts.
9. Whether 10% purchase fee affects creator earnings (it does not; purchase fee) — clarification.

All marked PENDING owner approval.

## Cross-References
- `COIN_AND_WALLET_POLICY.md`
- `CREATOR_REVENUE_POLICY.md`
- `../features/WALLET_AND_PAYMENTS.md`
- `../features/GIFTS_AND_CREATOR_EARNINGS.md`
- `../quality/KNOWN_ISSUES.md`

Sources: docs/backend/COIN_PURCHASE_RULES.md, docs/backend/WALLET_ARCHITECTURE.md, docs/backend/FINANCIAL_LEDGER.md, docs/stage-6/STAGE_6_PRODUCTION_PAYMENT_READINESS.md, docs/backend/UNRESOLVED_BUSINESS_DECISIONS.md
EOF