# Admin & Moderation

## Table of Contents
1. [apps/admin — Staff Console](#appsadmin--staff-console)
2. [apps/user /admin/* — Admin Centres](#appsuser-admin---admin-centres)
3. [RBAC Status](#rbac-status)
4. [Moderation](#moderation)
5. [Backend RBAC Gap](#backend-rbac-gap)
6. [Stage 6 Conditions (S6-C01..C06)](#stage-6-conditions-s6-c01c06)
7. [Final Production Readiness Verdict](#final-production-readiness-verdict)
8. [Current Status vs Planned](#current-status-vs-planned)
9. [Known Issues / Limitations](#known-issues--limitations)
10. [Cross-References](#cross-references)

---

## apps/admin — Staff Console

**Source**: `docs/design/APPS_ADMIN.md` (derived from `apps/admin/src`, verified 2026-11-21)

### Identity
| Field | Value |
|-------|-------|
| Framework | React + TypeScript + Vite (port **5174**; user app runs on 5173) |
| Styling | Tailwind v4 via `@tailwindcss/vite` |
| Stylesheet | `apps/admin/src/index.css` — **15 KB standalone file** |
| Routes | 13 destinations — `/login` plus 12 dashboard children |
| Layout | `layouts/AdminDashboardLayout.tsx` (single layout, route-level children) |
| Auth | `contexts/AuthContext.tsx` + `pages/Login.tsx`; **router is unguarded** |

### Relationship to `apps/user`
Separate deployments sharing the same backend. `apps/admin` does **not** import `apps/user` code, does not load `--ds-*` design tokens, and does not reuse the consumer `Shell`. Visual changes in `apps/user` have **no effect** on the admin console.

### Token Divergence — Important
`apps/admin/src/index.css` predates the `--ds-*` token layer and hardcodes its own palette. The two surfaces are **not colour-guaranteed to match** even where class names look identical. Cross-check `apps/admin/src/index.css` against `docs/design/TOKENS.md` before asserting any colour in admin screens. Do not claim shared tokens.

### Page Inventory
`apps/admin/src/pages` contains **16 files**, but only **12 are mounted** as page components (covering 13 routes once `/login` is counted). **Four are dead code** — not imported by `App.tsx`:

| Orphan File | Superseded By |
|-------------|---------------|
| `UserManagement.tsx` | `Users.tsx` |
| `AuditLog.tsx` | `AuditLogs.tsx` |
| `FinanceCenter.tsx` | `Finance.tsx` |
| `PayoutMgmt.tsx` | `Withdrawals.tsx` |

Cleanup is safe (verify no dynamic import first) but has not been done.

### Mounted Pages

| Route | Page | Domain |
|-------|------|--------|
| `/login` | `Login` | Staff authentication |
| `/dashboard` | `Dashboard` | KPI overview |
| `/users` | `Users` | User administration |
| `/gifts` | `Gifts` | Gift catalogue |
| `/payments` | `Payments` | Coin purchase payments |
| `/finance` | `Finance` | Financial overview |
| `/creator-earnings` | `CreatorEarnings` | Creator revenue |
| `/withdrawals` | `Withdrawals` | Payout requests |
| `/reconciliation` | `Reconciliation` | Ledger reconciliation |
| `/moderation` | `AuditLogs` | **See note below** |
| `/audit` | `AuditLogs` | Audit trail |
| `/roles-permissions` | `RolesPermissions` | RBAC matrix |
| `/settings` | `Settings` | Console preferences |

**Critical wiring bug**: `/moderation` renders the `AuditLogs` page. There is **no dedicated moderation queue** in this app; the moderation UI lives in `apps/user` at `/admin/moderation`. This is almost certainly a wiring bug rather than intent.

### Overlap with `apps/user/admin/*` (Duplicate Admin Surfaces)

| Concern | `apps/user/admin/*` | `apps/admin` |
|---------|---------------------|--------------|
| Users | `/admin/users` → `UserManagement` | `/users` → `Users` |
| Payouts | `/admin/payouts` → `PayoutMgmt` | `/withdrawals` → `Withdrawals` |
| Audit | `/admin/audit` → `AuditLog` | `/audit` → `AuditLogs` |
| Finance | `/admin/finance` → `FinanceCenter` | `/finance` → `Finance` |
| Coins | `/admin/coins` → `CoinTxMgmt` | `/payments` → `Payments` |

**No documented decision** on which surface is authoritative. Resolving this is an open item.

### Financial Display Rules (Must Not Be Re-derived)
- **10% platform fee** on coin purchases — computed server-side (`fee = floor(gross * 10 / 100)`, `net = gross - fee`). Admin screens must display the backend value, never recompute it.
- Gift revenue sharing is separate from the purchase fee.
- Amounts use tabular numerals.

**References**: `docs/backend/COIN_PURCHASE_RULES.md`, `docs/database/DATABASE_FINANCIAL_DESIGN.md`

### Open Items (from APPS_ADMIN.md)
1. **No route guard** — `/` and every child route render regardless of session; only `pages/Login.tsx` exists. Role enforcement is presumably backend-only.
2. **No `--ds-*` tokens** — shared token layer would require extracting `tokens.css` into a package both apps consume.
3. **`/moderation` mis-wired** to `AuditLogs`.
4. **Four orphan page files** (table above).
5. **Duplicate admin surfaces** — no decision on which is canonical.
6. **No responsive specification** for admin tables at 375/430 px — horizontal overflow flagged as untested risk in archived Oct 2026 documents; remains unverified.

---

## apps/user /admin/* — Admin Centres

**Source**: `docs/design/PAGES/admin-centres.md` (verified 2026-11-21)

### Data Status — Read This First
**No `/admin/*` page calls the backend.** Verified by searching every page for `api.get` / `api.post` / `api.patch`. The only admin-area pages that import data at all are `UserManagement` and `VideoManagement`, and both import from `src/data/demo`.

So the admin centres fall into three groups:

| Group | Status | Count |
|-------|--------|-------|
| Demo-backed | 2 pages | 2 |
| Static scaffolds | 27 pages | 27 |

Any earlier documentation describing these as "implemented" or "premium" admin dashboards was describing layout, not functionality.

### Demo-Backed Pages
| Route | Component | Data Source |
|-------|-----------|-------------|
| `/admin/users` | `UserManagement` | `users` from `src/data/demo` |
| `/admin/videos` | `VideoManagement` | demo content |

These render real tables over fixed data. Interaction is local only — **no mutation reaches the server**.

### Static Scaffolds (27 routes)
These render KPI cards, tables, and charts built from **hardcoded constants**. They are useful as layout prototypes and **must not** be presented as monitoring or management tools.

| Group | Routes | Component |
|-------|--------|-----------|
| Overview | `/admin` | `Admin` |
| Trust & Safety | `/admin/moderation`, `/admin/reports` | `ContentModeration`, `ReportsAppeals` |
| Finance | `/admin/coins`, `/admin/payouts`, `/admin/audit`, `/admin/finance` | `CoinTxMgmt`, `PayoutMgmt`, `AuditLog`, `FinanceCenter` |
| Data & Search | `/admin/search-intelligence`, `/admin/database`, `/admin/discovery`, `/admin/analytics`, `/admin/performance` | `SearchIntelligence`, `DatabaseCenter`, `AdminDiscovery`, `AdminAnalytics`, `AdminPlatformPerformance` |
| Customer | `/admin/crm`, `/admin/support`, `/admin/communications` | `CRMCenter`, `SupportCenter`, `AdminCommunications` |
| Growth | `/admin/advertising`, `/admin/partnerships` | `AdminAdvertising`, `AdminPartnerships` |
| Corporate Ops | `/admin/procurement`, `/admin/business-ops`, `/admin/legal-ops`, `/admin/hr` | `ProcurementCenter`, `BusinessOpsCenter`, `LegalOpsCenter`, `AdminHR` |
| Platform Ops | `/admin/release-ops`, `/admin/sre`, `/admin/ai-ops`, `/admin/infrastructure` | `ReleaseOpsCenter`, `SreCenter`, `AiOpsCenter`, `AdminInfrastructure` |
| Security | `/admin/security` | `SecurityCenter` |
| Market | `/admin/nepal-market` | `NepalMarketCenter` |

### Orphan Page
`pages/AdminGovernance.tsx` exists but **has no route**. `/admin/governance` was listed in earlier design documents and never wired. Either mount it or delete it — do not document it as a page.

Also unreferenced by the router: `pages/FeedOld.tsx` (a legacy feed) which still imports `data/demo`.

### Access Control
**There is no route-level protection.** Anyone who can load the app can open `/admin/users`. Access control is expected from the backend, but since these pages call **no endpoint**, there is currently nothing to enforce — the pages simply display demo rows.

Before any admin page is wired to real data, a role gate must be added. This is the single most important open item for this area.

### Design Guidance for Wiring a Real Admin Page
1. Add a role check (route guard or backend-verified fetch) **before** wiring data.
2. Reuse the financial display rules in `docs/design/PAGES/wallet.md` — never recompute fees in the browser.
3. Replace hardcoded KPI constants with endpoint data or an explicit empty state; do not keep a plausible-looking number when the source is missing.
4. Tabular numerals for all amounts and counts.
5. Admin tables need a horizontal-overflow strategy at 375/430 px — flagged as untested risk in archived Oct 2026 documents; remains unverified.

---

## RBAC Status

### Backend
- **Guards present** on admin endpoints (per STAGE_6_ADMIN_RBAC_TEST_REPORT.md).
- **Test**: `admin-rbac.verify.ts` — 1 placeholder test, **PASS**.
- **Limitation**: Runtime RBAC **not fully verified** (no integration tests executed).

### Frontend (`apps/admin`)
- **No route guard** — all routes render regardless of session.
- `AuthContext.tsx` + `Login.tsx` exist but router is unguarded.
- Role enforcement presumed backend-only (but backend has no role model — see below).

### Frontend (`apps/user/admin/*`)
- **No route-level protection** — no `ProtectedRoute`, no role check at router.
- Pages call no backend endpoints, so no enforcement occurs.

---

## Moderation

### `apps/user` — `/admin/moderation`
- **UI exists**: `pages/admin/ContentModeration.tsx` (mounted at `/admin/moderation`).
- **Data**: Static scaffold — hardcoded constants, no backend calls.
- **Status**: Layout prototype only; not a functional moderation queue.

### `apps/admin` — `/moderation`
- **Mis-wired**: Renders `AuditLogs` page (same as `/audit`).
- **No dedicated moderation queue** in this app.
- **Almost certainly a wiring bug** (per APPS_ADMIN.md).

---

## Backend RBAC Gap

**Source**: `docs/architecture/USER_ADMIN_SECURITY_BOUNDARIES.md` (verified 2026-11-21)

- Frontend guards are UX only; backend remains final authority.
- **No role model exists in backend `User` entity**.
- Admin endpoints currently rely on **JWT authentication only** (no role/permission checks).
- **Recommended backend work**: Add role/permission model and guards for admin endpoints.
- Do not rely on `localStorage` role values.

---

## Stage 6 Conditions (S6-C01..C06)

**Source**: `docs/stage-6/STAGE_6_CONDITIONS_CLOSURE_REPORT.md`

| Condition | Status | Evidence | Reason |
|-----------|--------|----------|--------|
| **S6-C01** Khalti sandbox verification | BLOCKED | `STAGE_6_KHALTI_SANDBOX_SETUP.md` | `KHALTI_SECRET_KEY` / `KHALTI_PUBLIC_KEY` not configured. No real sandbox transaction executed. |
| **S6-C02** eSewa sandbox verification | BLOCKED | `STAGE_6_ESEWA_SANDBOX_SETUP.md` | `ESEWA_SECRET_KEY` not configured. No real sandbox transaction executed. |
| **S6-C03** Automated LIVE gift integration tests | CLOSED | `backend/test/gift.verify.ts` (3 tests pass) | No automated multi-client gift integration test exists. Backend unit tests for gift service not present. |
| **S6-C04** Admin financial RBAC | CLOSED | `backend/test/admin-rbac.verify.ts` (1 test pass); guards present | Runtime RBAC tests not executed. Frontend route protection exists; backend guards present but not verified in integration. |
| **S6-C05** Creator revenue-share policy | OPEN (Pending decision) | `STAGE_6_CREATOR_REVENUE_POLICY_DECISION.md` | Creator revenue share remains configurable and undecided. Earnings ingested as pending_policy. 10% coin-purchase fee separate. |
| **S6-C06** Production payment configuration | BLOCKED | `STAGE_6_PRODUCTION_PAYMENT_READINESS.md` | No production payment credentials configured. Sandbox/production separation exists via env vars. |

**Final decision**: PARTIALLY CLOSED — REMAINING CONDITIONS LISTED

---

## Final Production Readiness Verdict

**Source**: `docs/stage-6/STAGE_6_FINAL_PRODUCTION_READINESS.md` and `docs/stage-6/STAGE_6_FINAL_APPROVAL_REPORT.md`

### Stage 6 Final Production Readiness Report
- **Decision**: **C. NOT PRODUCTION READY**
- **Progress**: Financial hardening migration and versioned revenue policy added; reconciliation service added. Payment sandbox verification still blocked.
- **Blockers**:
  1. Khalti sandbox not executed (no credentials).
  2. eSewa sandbox not executed (no credentials).
  3. Creator revenue-share percentage undecided.
  4. No automated payout provider integration.
  5. No production Docker/TLS/reconciliation rehearsal.
- **Status**: NOT PRODUCTION READY pending external credentials, policy decisions, and infrastructure verification.

### Stage 6 Final Approval Report
- **Executive Decision**: **CONDITIONALLY APPROVED — SPECIFIC ITEMS REMAIN**
- Core wallet, payment, gift, earnings, and withdrawal implementations exist and builds pass.
- Live payment provider sandbox verification and creator revenue-share policy remain unresolved.

#### Verification Matrix (Summary)
| Feature | Status | Evidence |
|---------|--------|----------|
| Wallet balance API | VERIFIED | `wallet.verify.ts` passes |
| Coin packages | VERIFIED | `wallet.service.getPackages` |
| Khalti integration | IMPLEMENTED BUT UNVERIFIED | `khalti.service.ts` exists; sandbox credentials required |
| eSewa integration | IMPLEMENTED BUT UNVERIFIED | `esewa.service.ts` exists; sandbox credentials required |
| LIVE gift transaction | VERIFIED | `gift.service.ts` + build passes |
| Creator earnings | VERIFIED | `earnings.verify.ts` passes |
| Withdrawals | VERIFIED | `withdrawals.verify.ts` passes |
| Admin finance | IMPLEMENTED BUT UNVERIFIED | Pages exist; RBAC needs runtime test |
| Socket gift event | IMPLEMENTED | `live.gateway` emits `live:gift:new` |
| Frontend wallet/gifts | IMPLEMENTED | `Wallet.tsx`, `GiftCatalog.tsx`, LiveRoom gift panel |

#### Test Results
- Backend build: PASS
- Frontend build: PASS
- `wallet.verify.ts`: PASS
- `earnings.verify.ts`: PASS
- `withdrawals.verify.ts`: PASS
- `live.verify.ts`: PASS

#### Financial Security Assessment
- Atomic transactions used for gift sends.
- Idempotency keys present.
- Ledger entries immutable by design.
- Concurrency protection via transactional updates.
- Payment verification server-side.

#### Production Readiness Limitations
- Khalti/eSewa sandbox not actually executed (no credentials).
- Creator revenue-share percentage undecided (`pending_policy`).
- Withdrawal payouts manual (no automated provider).
- Gift integration tests not automated.

#### Final Stage 7 Decision
Stage 6 is substantially complete but blocked from full production approval until payment sandbox verification and revenue-share policy are resolved.

---

## Current Status vs Planned

| Area | Current Status | Planned / Required for Production |
|------|----------------|-----------------------------------|
| `apps/admin` staff console | 13 routes, 12 mounted pages, unguarded router, no `--ds-*` tokens, 4 orphan files | Route guards, token unification, orphan cleanup, canonical surface decision |
| `apps/user/admin/*` centres | 29 routes, 2 demo-backed, 27 static scaffolds, **no backend calls**, no route guards | Backend integration, role gates, replace hardcoded KPIs, horizontal overflow strategy |
| Duplicate admin surfaces | Two parallel surfaces (apps/admin + apps/user/admin) with overlapping domains | Decision on canonical surface; deprecate or merge |
| Backend RBAC | JWT-only auth on admin endpoints; **no role model in User entity** | Add role/permission model; guards for admin endpoints |
| Moderation UI | `apps/user/admin/moderation` (static); `apps/admin/moderation` mis-wired to AuditLogs | Functional moderation queue wired to backend; fix wiring bug |
| Admin financial RBAC | Guards present; 1 placeholder test PASS; **runtime not verified** | Integration tests; runtime verification |
| Payment sandbox | Code exists; **no credentials; no sandbox transaction** | Credentials + verified sandbox transactions |
| Creator revenue policy | **Undecided** — all earnings `pending_policy` | Owner decision on revenue % |
| Payout provider | **NOT IMPLEMENTED** | Provider selection, integration, verification |
| Production infra | **No Docker/TLS/reconciliation rehearsal** | Staging deployment + rehearsal |

---

## Known Issues / Limitations

1. **No route guards in `apps/admin`** — all dashboard routes accessible without authentication.
2. **No `--ds-*` design tokens in `apps/admin`** — visual divergence from `apps/user` guaranteed.
3. **`/moderation` mis-wired in `apps/admin`** — renders `AuditLogs` instead of moderation queue.
4. **Four orphan page files in `apps/admin`** — dead code not cleaned up.
5. **Duplicate admin surfaces** — no decision on canonical surface; confusion risk.
6. **`apps/user/admin/*` — zero backend integration** — all 29 routes are static/demo; no real admin functionality.
7. **No route protection in `apps/user/admin/*`** — anyone can access `/admin/users`.
8. **Backend has no role model** — admin endpoints rely on JWT only; no authorization.
9. **Admin RBAC runtime not verified** — only 1 placeholder test passes; no integration tests.
10. **Horizontal overflow at 375/430 px untested** — flagged since Oct 2026, remains unverified.
11. **Moderation queue not implemented** — UI exists only as static scaffold in `apps/user`; mis-wired in `apps/admin`.
12. **Orphan `AdminGovernance.tsx` and `FeedOld.tsx`** in `apps/user` — unmounted, undocumented.
13. **Khalti/eSewa sandbox not verified** — no credentials, no sandbox transactions executed.
14. **Creator revenue share undecided** — blocks earnings allocation and withdrawals.
15. **Payout provider not implemented** — blocks real money disbursement.
16. **Production infrastructure not rehearsed** — no Docker/TLS/reconciliation validation.

---

## Cross-References

- `GIFTS_AND_CREATOR_EARNINGS.md` — gift catalog, send flow, earnings, withdrawals, payout status
- `WALLET_AND_PAYMENTS.md` — coin purchase, wallet balance, Khalti/eSewa integration
- `../business/CREATOR_REVENUE_POLICY.md` — revenue share decision tracking
- `../quality/KNOWN_ISSUES.md` — aggregated issue tracker
- `../architecture/SECURITY_ARCHITECTURE.md` — financial safety patterns, auth boundaries
- `../architecture/USER_ADMIN_SECURITY_BOUNDARIES.md` — backend RBAC gap details
- `../design/APPS_ADMIN.md` — staff console specification
- `../design/PAGES/admin-centres.md` — admin centres specification
- `../stage-6/STAGE_6_CONDITIONS_CLOSURE_REPORT.md` — S6-C01..C06 detail
- `../stage-6/STAGE_6_FINAL_PRODUCTION_READINESS.md` — final verdict
- `../stage-6/STAGE_6_FINAL_APPROVAL_REPORT.md` — approval matrix

---

**Stage 6 Verdict**: **NOT PRODUCTION READY** — blocked by external credentials (Khalti/eSewa sandbox), unresolved creator revenue-share policy, no automated payout provider, and admin/moderation surfaces lack runtime RBAC verification and backend integration. See `STAGE_6_FINAL_PRODUCTION_READINESS.md` and `STAGE_6_FINAL_APPROVAL_REPORT.md` for detailed verdicts.