# Creator Earnings Architecture

## Entities
- `creator_earnings_sources` — one row per source gift transaction (unique `source_reference`).
- `creator_earnings` — one allocation record per source (unique `source_id`, append-only).

## Processing
- `ingestSource()` is idempotent by `source_reference`.
- Creates a source row + a `pending_policy` earning row (allocated_coins = 0).
- No creator revenue percentage is applied (unapproved). Allocated amounts remain 0.

## Reconciliation
- `reconcile()` compares sources vs earnings; reports missing/orphan/duplicate.

## Financial safety
- No invented revenue percentages, conversion rates, or payout amounts.
- Append-only; corrections via compensating entries.
- All values integer (coins / minor units).
