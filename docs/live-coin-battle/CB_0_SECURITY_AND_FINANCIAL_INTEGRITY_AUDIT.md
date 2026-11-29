# CB-0 — Security & Financial Integrity Audit

## Verified current controls (VERIFIED IN SOURCE)

- Gift send (`live-gifts.service.ts`): `idempotency_key` dedupe → `pessimistic_write` wallet lock → balance check → debit → `WalletLedger` entry keyed `gift_send:{public_id}` → optional `battles.recordScore` **inside same transaction** → creator revenue ingest idempotent on `source_reference`.
- `recordScore`: row lock, requires `status='active'`, validates `live_session_id`, auto-expires at `ends_at`.
- Battle create: session must be LIVE; actor role host/co-host/moderator; opponent must be active participant; self-battle rejected; one-battle check (app-level).
- respond/end: participant-or-manager authorization; idempotent terminal states.

## Risks for cross-room (must close in CB-2/CB-5)

| Risk | Status | Mitigation |
|---|---|---|
| Gift credited to wrong side | OPEN | Map side by **session ownership** server-side; never trust client `battleSide` alone — derive side from `gift.session_id == battle.sessionA/B` |
| Double score on retry | PARTIAL | Gift idempotency exists; battle score must live inside same tx (it does) — keep atomic |
| Score after battle end | COVERED | `recordScore` returns false when not active/expired |
| Forged battleId | OPEN | Validate battle exists, is active, and sender's session is one of the pair |
| Invite spoofing / accepting for others | OPEN | `respond` must verify actor == opponent creator of `opponent_session_id` |
| Concurrent invites (A→B and B→A) | OPEN | Unique partial indexes + first-accept-wins conditional update |
| One user in two battles | OPEN | Unique constraint on (user, active battle) both sides |
| Battle end kills live session | N/A by design | Battle is separate aggregate; never call session stop from battle code — enforce via code review + test |
| Socket spoofing | PARTIAL | Server emits all battle events; clients must not emit score/battle mutations — audit gateway for client-emitable battle handlers |
| Rate abuse on gifts | EXISTING | Wallet debit is atomic; add per-session gift rate limit if absent (NEEDS VERIFICATION) |
| Score manipulation via replayed idempotency key | COVERED | Unique key + ledger dedupe |

## Financial invariants to test (CB-5 gate)

1. One gift → exactly one debit, one ledger row, ≤1 score increment.
2. Score increment only while `status='active'` and `now < ends_at`.
3. Battle score units == gift `coinAmount` (full value) — confirm product decision; do NOT reuse viewer-coin vs creator-earnings vs battle-points interchangeably.
4. Battle end concurrent with gift tx → serializable outcome (lock ordering: wallet → gift → battle).
