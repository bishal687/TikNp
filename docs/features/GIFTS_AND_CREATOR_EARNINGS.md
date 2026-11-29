# Gifts & Creator Earnings

## Table of Contents
1. [Gift Catalog & Send Flow](#gift-catalog--send-flow)
2. [Gift Integration Tests](#gift-integration-tests)
3. [Creator Earnings Architecture](#creator-earnings-architecture)
4. [Earnings API](#earnings-api)
5. [Withdrawals](#withdrawals)
6. [Payout Provider Status](#payout-provider-status)
7. [Unresolved Business Decisions](#unresolved-business-decisions)
8. [Current Status vs Planned](#current-status-vs-planned)
9. [Known Issues / Limitations](#known-issues--limitations)
10. [External Blockers](#external-blockers)
11. [Cross-References](#cross-references)

---

## Gift Catalog & Send Flow

### Entities
| Entity | Description |
|--------|-------------|
| `GiftCatalog` | Defines available gifts with `id`, `name`, `coinPrice`, `iconUrl`, `animationUrl`, `isActive`, `sortOrder`. Seeded via migration. |
| `GiftSend` | Records each gift sent: `id`, `sessionId`, `senderId`, `giftId`, `coinPrice`, `idempotencyKey`, `createdAt`. Unique index on `idempotencyKey`. |

### Transactional Send Flow (`GiftService.sendGift`)
1. **Idempotency check** — reject duplicate `idempotencyKey`.
2. **Validate session** — must exist, be `LIVE`, and `senderId` ≠ `session.hostId`.
3. **Validate gift** — must exist and be active.
4. **Balance check** — sender wallet `balanceCoins >= coinPrice`.
5. **Atomic transaction**:
   - Debit sender wallet (`balanceCoins -= coinPrice`).
   - Create `WalletLedger` entry (`GIFT_SEND`, `-coinPrice`).
   - Insert `GiftSend` record.
   - Call `EarningsService.ingestSource()` with `source_reference = giftSend.id`.
   - Emit socket event `live:gift:new` to session room with `{ giftSend, gift, sender }`.
6. **Return** `{ giftSend, remainingBalance }`.

### Security Guarantees
- Server-side price validation (client cannot override `coinPrice`).
- Server-side balance validation (no negative balance possible).
- Idempotency key prevents double-charge on retry.
- Atomic DB transaction — all steps succeed or none.
- No client-trusted amounts.

### Socket Event
- **Event**: `live:gift:new`
- **Room**: `live:session:{sessionId}`
- **Payload**: `{ giftSend: GiftSend, gift: GiftCatalog, sender: { id, username, avatarUrl } }`
- Emitted only on successful transaction commit.

### Endpoints (`GiftController`)
| Method | Path | Description |
|--------|------|-------------|
| GET | `/api/v1/gifts` | List active gifts (catalog). |
| POST | `/api/v1/gifts/send` | Send gift — `{ sessionId, giftId, idempotencyKey }`. |

---

## Gift Integration Tests

**File**: `backend/test/gift.verify.ts`  
**Date verified**: 2026-11-21 (per STAGE_6_GIFT_INTEGRATION_TEST_REPORT.md)

| Test | Status | Coverage |
|------|--------|----------|
| `listGifts` | PASS | Returns seeded catalog. |
| `sendGift unknown gift` | PASS | Rejects non-existent giftId. |
| `sendGift non-live session` | PASS | Rejects when session not LIVE. |

### Limitations (per test report)
- Socket.IO broadcast not tested in automated suite.
- Concurrency and transaction failure paths not tested.
- No multi-client integration test exists.

---

## Creator Earnings Architecture

### Entities
| Entity | Description |
|--------|-------------|
| `creator_earnings_sources` | One row per source gift transaction. Unique `source_reference` (maps to `GiftSend.id`). Idempotent ingest. |
| `creator_earnings` | One allocation record per source. Unique `source_id` (FK to sources). Append-only. |

### Processing (`EarningsService.ingestSource()`)
- Idempotent by `source_reference` — safe to re-call.
- Creates source row + `pending_policy` earning row with `allocated_coins = 0`.
- **No creator revenue percentage applied** — unapproved. All allocated amounts remain 0.
- Gift coins reported separately from earnings.

### Reconciliation (`EarningsService.reconcile()`)
- Compares `creator_earnings_sources` vs `creator_earnings`.
- Reports: missing earnings for sources, orphan earnings without source, duplicates.

### Financial Safety
- No invented revenue percentages, conversion rates, or payout amounts.
- Append-only; corrections via compensating entries only.
- All values integer (coins / minor units).

---

## Earnings API

**Base path**: `/api/v1/creator/earnings` — all endpoints require creator authentication.

| Method | Endpoint | Response / Notes |
|--------|----------|------------------|
| GET | `/summary` | `{ totalGiftCoinsReceived, totalGiftsReceived, liveSessionsWithGifts, allocatedEarningsCoins, availableForWithdrawalCoins, pendingAllocationCount, revenuePolicyStatus: 'pending_approval', note }` |
| GET | `/transactions` | Cursor pagination, optional `status` filter. |
| GET | `/transactions/:id` | Single earning record. |
| GET | `/live/:sessionId` | Sources for a live session. |
| GET | `/pending` | Pending-policy records (allocated_coins = 0). |
| GET | `/export` | CSV download. |

**Key behaviour**: `allocatedEarningsCoins` and `availableForWithdrawalCoins` are 0 until creator revenue percentage is approved.

---

## Withdrawals

### Entities
| Entity | Description |
|--------|-------------|
| `withdrawal_requests` | Request records with status lifecycle. |
| `payout_methods` | Creator payout methods (masked identifiers). |
| `withdrawal_status_history` | Append-only audit trail for every transition. |

### Lifecycle (State Machine)
```
REQUESTED → UNDER_REVIEW → APPROVED/REJECTED
    ↓
APPROVED → PROCESSING → PAID/FAILED
    ↓
CANCELLED (from REQUESTED or UNDER_REVIEW)
```

### Policy Gates
- `WITHDRAWAL_POLICY_CONFIGURED=true` — enables eligibility & creation.
- `PAYOUTS_ENABLED=true` — enables approve/processing/pay transitions.
- If policy not configured → eligibility returns disabled; create throws.
- If payouts disabled → approve/processing/pay blocked.

### Financial Integrity
- Idempotency keys on `POST /creator/withdrawals`.
- State machine validation on every transition.
- Append-only `withdrawal_status_history` audit trail.
- Available earnings sourced from `EarningsService` (currently 0 until revenue policy approved).

---

## Payout Provider Status

**Status**: **NOT IMPLEMENTED** (per PAYOUT_PROVIDER_STATUS.md, verified 2026-11-21)

Real money transfers are disabled. Provider adapters are a follow-up.

### Providers Considered
| Provider | Status | Verification Required |
|----------|--------|----------------------|
| Khalti | Collections implemented; payout NOT verified | Official payout API docs, sandbox disbursement endpoints, settlement webhooks, failure handling |
| eSewa | Collections implemented; payout NOT verified | Same as above |
| Bank transfer | NOT implemented | Banking partner integration |

### Hard Rules
- No payout is marked `PAID` without provider confirmation.
- No fake payouts are generated.
- Payout status transitions to `APPROVED`/`PROCESSING`/`PAID` are blocked when `PAYOUTS_ENABLED=false`.

---

## Unresolved Business Decisions

The following **9 decisions** must be approved before enabling creator payouts (per UNRESOLVED_BUSINESS_DECISIONS.md and STAGE_6_CREATOR_REVENUE_POLICY_DECISION.md):

| # | Decision | Current State |
|---|----------|---------------|
| 1 | Creator revenue percentage (share of gift value) | Undecided — options: 0%, 50%, 70%, 100% |
| 2 | NPR-to-coin conversion rate for earnings | Undecided |
| 3 | Minimum withdrawal threshold | Undecided |
| 4 | Payout schedule (weekly/monthly) | Undecided |
| 5 | Withdrawal fees | Undecided |
| 6 | Tax deductions | Undecided |
| 7 | Required creator verification/KYC documents | Undecided |
| 8 | Refund/chargeback handling for gifts | Undecided |
| 9 | Whether 10% purchase fee affects creator earnings | **Clarified**: It does NOT; purchase fee is separate |

**Until approved**: All allocations remain `pending_policy` with `allocated_coins = 0`. The 10% TikNP coin-purchase fee remains separate and unchanged.

---

## Current Status vs Planned

| Area | Current Status | Planned / Required for Production |
|------|----------------|-----------------------------------|
| Gift catalog | Implemented, seeded, API exposed | — |
| Gift send (transactional) | Implemented, idempotent, atomic, socket broadcast | Concurrency/integration tests |
| Gift integration tests | 3 unit tests PASS | Multi-client, socket, failure injection |
| Earnings ingest | Implemented, idempotent, `pending_policy` | Revenue % decision → apply allocation |
| Earnings API | 6 endpoints implemented | — |
| Withdrawal requests | Implemented, lifecycle, audit trail | Policy config, payout integration |
| Withdrawal admin review | Implemented (approve/reject/audit) | — |
| Payout provider | **NOT IMPLEMENTED** | Provider selection, sandbox verification, webhook handling |
| Creator revenue policy | **UNDECIDED** | Owner decision required |
| Payment sandbox (Khalti/eSewa) | Code exists, **NOT VERIFIED** | Credentials + sandbox transaction proof |

---

## Known Issues / Limitations

1. **Creator revenue share undecided** — all earnings stuck at `allocated_coins = 0` (`pending_policy`).
2. **Payout provider not implemented** — no real money can be disbursed; `PAYOUTS_ENABLED=false` blocks transitions.
3. **Payment sandbox not verified** — Khalti/eSewa credentials not configured; no sandbox transaction executed.
4. **Gift integration tests incomplete** — no socket broadcast test, no concurrency test, no multi-client test.
5. **No production Docker/TLS/reconciliation rehearsal** — infrastructure not validated.
6. **Negative balance check at DB constraint level** — not confirmed (flagged in STAGE_6_IMPLEMENTATION_BASELINE.md).
7. **10% purchase fee clarification** — decision #9 confirms it does NOT affect creator earnings, but this must be enforced in allocation logic when revenue % is implemented.

---

## External Blockers

| Blocker | Status | Missing Dependency | Responsible | Required Action | Evidence Needed |
|---------|--------|-------------------|-------------|-----------------|-----------------|
| Khalti sandbox | BLOCKED | Sandbox credentials | Owner | Provide `KHALTI_SECRET_KEY` / `KHALTI_PUBLIC_KEY` | Successful sandbox transaction + lookup |
| eSewa sandbox | BLOCKED | Sandbox credentials | Owner | Provide `ESEWA_SECRET_KEY` | Successful sandbox transaction + verification |
| Creator revenue share | BLOCKED | Owner decision | Owner | Approve percentage | Policy version record |
| Payout provider | BLOCKED | Provider selection | Owner | Select/approve provider | Verified payout integration |
| Production infra | BLOCKED | Hosting/TLS/domain | Ops | Deploy staging | Successful rehearsal |

**Source**: `docs/stage-6/STAGE_6_EXTERNAL_BLOCKER_REGISTER.md` (verified 2026-11-21)

---

## Cross-References

- `ADMIN_AND_MODERATION.md` — admin surfaces for gifts, earnings, withdrawals
- `WALLET_AND_PAYMENTS.md` — coin purchase, wallet balance, Khalti/eSewa integration
- `../business/CREATOR_REVENUE_POLICY.md` — revenue share decision tracking
- `../quality/KNOWN_ISSUES.md` — aggregated issue tracker
- `../architecture/SECURITY_ARCHITECTURE.md` — financial safety patterns
- `../stage-6/STAGE_6_PRODUCTION_GAP_AUDIT.md` — gap audit
- `../stage-6/STAGE_6_EXTERNAL_BLOCKER_REGISTER.md` — blocker register

---

**Stage 6 Verdict**: **NOT PRODUCTION READY** — blocked by external credentials (Khalti/eSewa sandbox), unresolved creator revenue-share policy, and no automated payout provider integration. See `STAGE_6_FINAL_PRODUCTION_READINESS.md` and `STAGE_6_FINAL_APPROVAL_REPORT.md` for detailed verdicts.