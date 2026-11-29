# TikNP — DATABASE_OPEN_DECISIONS.md

**Stage 3A — Unresolved Database Decisions**  
**Project:** TikNP  
**Status:** Proposed — decisions require approval before implementation

## 1. Open Decisions

| ID | Decision | Why it matters | Current position | Options | Risks if unresolved | Owner | Target milestone | Status |
|---|---|---|---|---|---|---|---|---|
| D-DB-01 | Backend framework: Laravel 12 (task) vs NestJS/TypeScript (architecture docs) | Determines migration tooling, model structure, ORM, package ecosystem | Conflict: task says Laravel 12; architecture docs say NestJS; no backend code exists | Select one framework; align task with architecture | Incompatible migration/model code; rework | Architecture lead | Before Stage 3B | unresolved |
| D-DB-02 | Repository location: `D:\TikNP\TikNP` not present; actual workspace has no backend | Cannot run migrations or inspect a real database | No backend present | Create backend repo; point to correct path | Stage 3B cannot execute | Project lead | Before Stage 3B | unresolved |
| D-DB-03 | NPR 1,000 minimum withdrawal | Determines withdrawal validation and finance workflow | Recommended, not approved | Adopt NPR 1,000; different threshold; defer | Creator dissatisfaction; compliance risk | Finance/Product | Before withdrawal implementation | unresolved |
| D-DB-04 | Withdrawal payout schedule (weekly vs other) | Determines processing cadence and policy version | Proposed weekly, not approved | Weekly; daily; on-demand; manual | Operational burden; SLA risk | Finance/Product | Before withdrawal implementation | unresolved |
| D-DB-05 | Payout fee payer (creator vs TikNP) | Determines `withdrawal_fee` accounting | Proposed, not approved | Creator pays; TikNP absorbs; shared | Revenue impact; creator experience | Finance/Product | Before withdrawal implementation | unresolved |
| D-DB-06 | KYC requirement scope | Determines payout account verification and `is_verified` usage | Proposed, not approved | Every creator; threshold-based; none | Regulatory risk; onboarding friction | Legal/Product | Before launch | unresolved |
| D-DB-07 | Payout methods at launch (bank transfer, Khalti, eSewa) | Determines `creator_payout_accounts.provider` values | Proposed, not approved | Subset or all | Provider integration effort; availability | Product | Before payout implementation | unresolved |
| D-DB-08 | Creator gift revenue percentage | Determines `creator_earnings.platform_share_amount` / `creator_share_amount` | Undecided; not hardcoded | Fixed %; tiered %; negotiated | Revenue miscalculation; dispute risk | Finance/Product | Before gift earnings implementation | unresolved |
| D-DB-09 | Coin-to-NPR conversion methodology | Determines `creator_earnings.conversion_rate` and gross value | Undecided; nullable | Fixed rate; provider rate; dynamic rate | Earnings valuation error | Finance/Product | Before earnings implementation | unresolved |
| D-DB-10 | Tax treatment of coin purchase fees and creator earnings | Determines fee snapshot and earning amounts | Undecided | Include tax; exclude tax; separate line | Compliance risk; reconciliation errors | Finance/Legal | Before payment implementation | unresolved |
| D-DB-11 | Media retention and deletion rules | Determines post_views partitioning and media cleanup | Undecided | Time-based TTL; indefinite; user-triggered | Storage cost; compliance | Engineering/Product | Before media implementation | unresolved |
| D-DB-12 | Account age and eligibility (minimum 16 self-declared) | Determines `users.date_of_birth` validation | Accepted subject to legal verification (ADR-011) | Self-declared; verified age; higher threshold | Legal risk | Legal/Product | Before registration implementation | unresolved |
| D-DB-13 | Post media max (10) enforcement | Determines trigger vs app validation | Proposed | Application only; DB trigger; both | Inconsistent limits | Engineering | Before post implementation | unresolved |
| D-DB-14 | Comment one-level reply enforcement | Determines trigger on comments.parent_id | Proposed | Application only; DB trigger; both | Invalid nesting | Engineering | Before comment implementation | unresolved |
| D-DB-15 | Conversation exactly-two-participants enforcement | Determines trigger/unique pair strategy | Proposed | Application service only; DB trigger; both | Duplicate conversations | Engineering | Before messaging implementation | unresolved |

## 2. Decisions That Must Not Be Invented

Per project rules, the following must NOT be silently decided by implementation:
- Creator gift revenue percentage (D-DB-08)
- Coin-to-NPR conversion rate (D-DB-09)
- NPR 1,000 minimum withdrawal as approved (D-DB-03 — recommended only)
- Withdrawal schedule (D-DB-04)
- KYC scope (D-DB-06)
- Tax treatment (D-DB-10)

These are documented as `NULL`-able or undecided in the schema and must be approved before dependent features are built.

## 3. Schema Impact of Unresolved Decisions

- `creator_earnings.platform_share_amount` / `creator_share_amount`: stored as amounts, no percentage column — safe to implement now; percentage applied at business-logic layer after approval.
- `withdrawal_requests.withdrawal_fee` default 0 — safe to implement; fee value applied after approval.
- `creator_earnings.conversion_rate` nullable — safe to implement; populated when rate approved.
- `withdrawal_policy_versions` table created empty — safe to implement; first version inserted after policy approval.

## 4. Recommendation

Proceed with schema/migration implementation for all tables that do not depend on unresolved financial percentages or rates. Defer business-logic configuration (fee %, conversion rate, payout minimums) until approved. Do not hardcode undecided values into migrations or models.
