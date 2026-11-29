# `apps/admin` — Staff Console

> **Derived from** `apps/admin/src`. Verified 2026-11-21. This application has **no design coverage in any prior document** — this file is its first specification.

## Identity

| Field | Value |
|---|---|
| Framework | React + TypeScript + Vite (port **5174**; user app runs on 5173) |
| Styling | Tailwind v4 via `@tailwindcss/vite` |
| Stylesheet | `apps/admin/src/index.css` — **15 KB standalone file** |
| Routes | 13 destinations — `/login` plus 12 dashboard children (see [ROUTES.md](ROUTES.md#appsadmin--13-destinations)) |
| Layout | `layouts/AdminDashboardLayout.tsx` (single layout, route-level children) |
| Auth | `contexts/AuthContext.tsx` + `pages/Login.tsx`; router itself is **unguarded** |

## Relationship to `apps/user`

They are separate deployments that talk to the same backend. `apps/admin` does **not** import `apps/user` code, does not load `--ds-*` tokens, and does not reuse the consumer `Shell`.

Consequence: a visual change in `apps/user` has **no effect** on the admin console. Treat them as two design surfaces that happen to share a brand colour.

## Token divergence — important

`apps/admin/src/index.css` predates the `--ds-*` token layer and hardcodes its own palette. The two surfaces are **not colour-guaranteed to match** even where class names look identical.

Cross-check `apps/admin/src/index.css` against `docs/design/TOKENS.md` before asserting any colour in admin screens. Do not claim shared tokens.

## Page inventory

`apps/admin/src/pages` contains **16 files**, but only **12 are mounted** as page components (covering 13 routes once `/login` is counted). Four are dead code — they are not imported by `App.tsx`:

| Orphan file | Superseded by |
|---|---|
| `UserManagement.tsx` | `Users.tsx` |
| `AuditLog.tsx` | `AuditLogs.tsx` |
| `FinanceCenter.tsx` | `Finance.tsx` |
| `PayoutMgmt.tsx` | `Withdrawals.tsx` |

Cleanup of these four is safe (verify no dynamic import first) but has not been done.

### Mounted pages

| Route | Page | Domain |
|---|---|---|
| `/login` | `Login` | Staff authentication |
| `/dashboard` | `Dashboard` | KPI overview |
| `/users` | `Users` | User administration |
| `/gifts` | `Gifts` | Gift catalogue |
| `/payments` | `Payments` | Coin purchase payments |
| `/finance` | `Finance` | Financial overview |
| `/creator-earnings` | `CreatorEarnings` | Creator revenue |
| `/withdrawals` | `Withdrawals` | Payout requests |
| `/reconciliation` | `Reconciliation` | Ledger reconciliation |
| `/moderation` | `AuditLogs` | *(see note)* |
| `/audit` | `AuditLogs` | Audit trail |
| `/roles-permissions` | `RolesPermissions` | RBAC matrix |
| `/settings` | `Settings` | Console preferences |

**`/moderation` renders the audit log page.** There is no dedicated moderation queue in this app; the moderation UI lives in `apps/user` at `/admin/moderation`. This is almost certainly a wiring bug rather than intent.

## Overlap with `apps/user/admin/*`

The two admin surfaces duplicate responsibility:

| Concern | `apps/user/admin/*` | `apps/admin` |
|---|---|---|
| Users | `/admin/users` → `UserManagement` | `/users` → `Users` |
| Payouts | `/admin/payouts` → `PayoutMgmt` | `/withdrawals` → `Withdrawals` |
| Audit | `/admin/audit` → `AuditLog` | `/audit` → `AuditLogs` |
| Finance | `/admin/finance` → `FinanceCenter` | `/finance` → `Finance` |
| Coins | `/admin/coins` → `CoinTxMgmt` | `/payments` → `Payments` |

There is no documented decision on which surface is authoritative. Resolving this is an open item (see below).

## Financial display rules

Admin screens display money, so the approved business rules still apply and must not be re-derived:

- **10 % platform fee** on coin purchases — computed server-side (`fee = floor(gross * 10 / 100)`, `net = gross - fee`). Admin screens must display the backend value, never recompute it.
- Gift revenue sharing is separate from the purchase fee.
- Amounts use tabular numerals.

See `docs/backend/COIN_PURCHASE_RULES.md` and `docs/database/DATABASE_FINANCIAL_DESIGN.md`.

## Open items

1. **No route guard.** `/` and every child route render regardless of session; only `pages/Login.tsx` exists. Role enforcement is presumably backend-only.
2. **No `--ds-*` tokens.** A shared token layer would require extracting `tokens.css` into a package both apps consume.
3. **`/moderation` mis-wired** to `AuditLogs`.
4. **Four orphan page files** (table above).
5. **Duplicate admin surfaces** — no decision on which is canonical.
6. **No responsive specification** for admin tables at 375/430 px. Prior (now-removed) design documents flagged horizontal overflow in tables as an untested risk; that remains unverified here.
