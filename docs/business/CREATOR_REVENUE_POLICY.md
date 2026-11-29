# Creator Revenue Policy

## Table of Contents
- [Overview](#overview)
- [Creator Earnings Entities](#creator-earnings-entities)
- [Idempotent Ingest](#idempotent-ingest)
- [Pending Policy (allocated_coins = 0)](#pending-policy-allocated_coins--0)
- [Reconciliation](#reconciliation)
- [Revenue-Share Options](#revenue-share-options)
- [Unresolved Business Decisions](#unresolved-business-decisions)
- [Withdrawals](#withdrawals)
- [Payout Provider Status](#payout-provider-status)
- [Gift Commission (BR-002)](#gift-commission-br-002)
- [Blockers Before Payouts Enabled](#blockers-before-payouts-enabled)
- [Current Status vs Planned](#current-status-vs-planned)
- [Open Decisions (PENDING)](#open-decisions-pending)
- [Cross-References](#cross-references)

## Overview
Creator earnings from gifts are ingested as `pending_policy` with `allocated_coins = 0` until a revenue policy is approved. No creator revenue percentage is applied. Payouts are NOT implemented. Financial source of truth = PostgreSQL append-only ledger.

## Creator Earnings Entities

| Entity | Purpose |
|---|---|
| `creator_earnings_sources` | One row per source gift transaction (unique `source_reference`) |
| `creator_earnings` | One allocation record per source (unique `source_id`, append-only) |

## Idempotent Ingest
`ingestSource()` is idempotent by `source_reference`. Creates a source row + a `pending_policy` earning row (`allocated_coins = 0`). No invented revenue percentages, conversion rates, or payout amounts.

## Pending Policy (allocated_coins = 0)
- No creator revenue percentage applied (unapproved).
- Allocated amounts remain 0.
- Pending earnings cannot be settled until policy approved.

## Reconciliation
`reconcile()` compares sources vs earnings; reports missing / orphan / duplicate.

## Revenue-Share Options

| Option | Description | Implications |
|---|---|---|
| 0% | No creator payout | Platform keeps all gift value; no creator incentive |
| 50% | Half of gift coin value | Balanced creator/platform split |
| 70% | Typical creator share | Creator-favorable; lower platform revenue |
| 100% | Full gift value to creator | No platform revenue from gifts |

Must be decided by project owner. Affects creator payouts and platform revenue.

## Unresolved Business Decisions
The following must be approved before enabling creator payouts (all PENDING):

1. Creator revenue percentage (share of gift value).
2. NPR-to-coin conversion rate for earnings.
3. Minimum withdrawal threshold.
4. Payout schedule (weekly/monthly).
5. Withdrawal fees.
6. Tax deductions.
7. Required creator verification/KYC documents.
8. Refund/chargeback handling for gifts.
9. Whether the 10% purchase fee affects creator earnings (it does not; it is a purchase fee).

## Withdrawals

### Entities
- `withdrawal_requests` — request records with status lifecycle.
- `payout_methods` — creator payout methods (masked identifiers).
- `withdrawal_status_history` — append-only audit trail.

### Lifecycle
REQUESTED → UNDER_REVIEW → APPROVED / REJECTED → (APPROVED → PROCESSING → PAID / FAILED) or CANCELLED.

### Policy Flags
- `WITHDRAWAL_POLICY_CONFIGURED` — withdrawals disabled until `true`.
- `PAYOUTS_ENABLED` — payouts require `true`.
- Eligibility returns policy-not-configured otherwise.

### Financial Integrity
- Idempotency keys on requests.
- State machine validation.
- Audit history on every transition.
- Available earnings from EarningsService (currently 0 until revenue policy approved).

## Payout Provider Status
**NOT IMPLEMENTED.** Real money transfers disabled. Provider adapters are a follow-up.

| Provider | Collections | Payout/Disbursement |
|---|---|---|
| Khalti | Supported | Must be verified against official docs |
| eSewa | Supported | Must be verified |
| Bank transfer | N/A | Requires banking partner integration |

Verification required: official merchant/payout API docs, sandbox disbursement endpoints, settlement confirmation webhooks, failure/reversal handling. No payout marked PAID without provider confirmation; no fake payouts generated.

## Gift Commission (BR-002)
Proposed 20% commission on gifts (BR-002) — pending approval. Not implemented.

## Blockers Before Payouts Enabled
- Revenue percentage undecided.
- NPR conversion rate undecided.
- Min withdrawal threshold undecided.
- Payout schedule undecided.
- Withdrawal fees undecided.
- Tax deductions undecided.
- KYC requirements undecided.
- Refund/chargeback handling undecided.
- Payout providers NOT implemented; sandbox NOT executed.
- Policy flags not configured.
- Production credentials not configured (Khalti/eSewa).

## Current Status vs Planned
- Implemented: earnings ingest (pending_policy), reconcile, withdrawal state machine, audit history, policy flags.
- NOT implemented: payouts, provider adapters, sandbox, production credentials, revenue %, gift commission.

## Open Decisions (PENDING)
All 9 unresolved business decisions above are PENDING owner approval. Revenue share undecided. No status upgrades.

## Cross-References
- `MONETIZATION_POLICY.md`
- `COIN_AND_WALLET_POLICY.md`
- `../features/WALLET_AND_PAYMENTS.md`
- `../features/GIFTS_AND_CREATOR_EARNINGS.md`
- `../quality/KNOWN_ISSUES.md`

Sources: docs/backend/CREATOR_EARNINGS_ARCHITECTURE.md, docs/backend/WITHDRAWAL_ARCHITECTURE.md, docs/backend/PAYOUT_PROVIDER_STATUS.md, docs/stage-6/STAGE_6_CREATOR_REVENUE_POLICY_DECISION.md, docs/backend/UNRESOLVED_BUSINESS_DECISIONS.md
EOF