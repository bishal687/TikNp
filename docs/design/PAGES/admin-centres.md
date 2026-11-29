# `/admin/*` — Admin Centres (inside `apps/user`)

29 routes. All render inside the consumer `Shell`, and **none is guarded** — there is no `ProtectedRoute` and no role check at the router.

> This is **not** the `apps/admin` application. See [../APPS_ADMIN.md](../APPS_ADMIN.md) for the separate staff console.

## Data status — read this first

**No `/admin/*` page calls the backend.** Verified by searching every page for `api.get` / `api.post` / `api.patch` — the only admin-area pages that import data at all are `UserManagement` and `VideoManagement`, and both import from `src/data/demo`.

So the admin centres fall into three groups:

| Group | Status |
|---|---|
| Demo-backed | 2 pages |
| Static scaffolds | 27 pages |

Any earlier documentation describing these as "implemented" or "premium" admin dashboards was describing layout, not functionality.

## Demo-backed

| Route | Component | Data |
|---|---|---|
| `/admin/users` | `UserManagement` | `users` from `src/data/demo` |
| `/admin/videos` | `VideoManagement` | demo content |

These render real tables over fixed data. Interaction is local only — no mutation reaches the server.

## Static scaffolds

These render KPI cards, tables and charts built from hardcoded constants. They are useful as layout prototypes and **must not** be presented as monitoring or management tools.

| Group | Routes | Component |
|---|---|---|
| Overview | `/admin` | `Admin` |
| Trust & safety | `/admin/moderation`, `/admin/reports` | `ContentModeration`, `ReportsAppeals` |
| Finance | `/admin/coins`, `/admin/payouts`, `/admin/audit`, `/admin/finance` | `CoinTxMgmt`, `PayoutMgmt`, `AuditLog`, `FinanceCenter` |
| Data & search | `/admin/search-intelligence`, `/admin/database`, `/admin/discovery`, `/admin/analytics`, `/admin/performance` | `SearchIntelligence`, `DatabaseCenter`, `AdminDiscovery`, `AdminAnalytics`, `AdminPlatformPerformance` |
| Customer | `/admin/crm`, `/admin/support`, `/admin/communications` | `CRMCenter`, `SupportCenter`, `AdminCommunications` |
| Growth | `/admin/advertising`, `/admin/partnerships` | `AdminAdvertising`, `AdminPartnerships` |
| Corporate ops | `/admin/procurement`, `/admin/business-ops`, `/admin/legal-ops`, `/admin/hr` | `ProcurementCenter`, `BusinessOpsCenter`, `LegalOpsCenter`, `AdminHR` |
| Platform ops | `/admin/release-ops`, `/admin/sre`, `/admin/ai-ops`, `/admin/infrastructure` | `ReleaseOpsCenter`, `SreCenter`, `AiOpsCenter`, `AdminInfrastructure` |
| Security | `/admin/security` | `SecurityCenter` |
| Market | `/admin/nepal-market` | `NepalMarketCenter` |

## Orphan page

`pages/AdminGovernance.tsx` exists but **has no route**. `/admin/governance` was listed in earlier design documents and never wired. Either mount it or delete it — do not document it as a page.

Also unreferenced by the router: `pages/FeedOld.tsx` (a legacy feed) which still imports `data/demo`.

## Access control

There is no route-level protection. Anyone who can load the app can open `/admin/users`. Access control is expected from the backend, but since these pages call **no** endpoint, there is currently nothing to enforce — the pages simply display demo rows.

Before any admin page is wired to real data, a role gate must be added. This is the single most important open item for this area.

## Design guidance for wiring a real admin page

1. Add a role check (route guard or backend-verified fetch) **before** wiring data.
2. Reuse the financial display rules in [../PAGES/wallet.md](../PAGES/wallet.md) — never recompute fees in the browser.
3. Replace hardcoded KPI constants with endpoint data or an explicit empty state; do not keep a plausible-looking number when the source is missing.
4. Tabular numerals for all amounts and counts.
5. Admin tables need a horizontal-overflow strategy at 375/430 px — this was flagged as untested risk in the archived Oct 2026 documents and remains unverified.
