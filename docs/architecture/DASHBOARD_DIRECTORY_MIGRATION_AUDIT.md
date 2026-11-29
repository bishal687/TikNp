# Dashboard Directory Migration Audit

## Audited frontend
`apps/user` (the TikNP user/admin monolithic frontend). `apps/admin` is a separate already-separated application and is out of scope for this directory refactor.

## Original structure (relevant dashboard files)
- `src/modules/user/layouts/UserDashboardLayout.tsx`
- `src/modules/user/pages/{Dashboard,Wallet,Transactions,Gifts,Earnings,Withdrawals,Activity,Settings}.tsx`
- `src/modules/admin/layouts/AdminDashboardLayout.tsx`
- `src/modules/admin/pages/{Login,Dashboard,Users,Gifts,Payments,Finance,CreatorEarnings,Withdrawals,Reconciliation,AuditLogs,RolesPermissions,Settings}.tsx`
- Route definitions: `src/app/router/user.routes.tsx`, `src/app/router/admin.routes.tsx`, `src/app/router/route.constants.ts`
- Guards: `src/app/guards/index.tsx`
- Shared transport: `src/shared/services/api.ts` (re-exports `src/services/api.ts`), `packages/shared`

## Ownership determination
Files were classified by imports/responsibility, not only by name:
- `src/modules/user/*` render `/dashboard/*` and use user navigation/logout. -> user dashboard.
- `src/modules/admin/*` render `/admin/*` and use admin navigation/logout/guards. -> admin dashboard.
- `src/modules/public/*` is not a dashboard and was left in place.
- `src/pages/*` legacy full implementations remain referenced by re-export shims in the moved module pages; moving them was out of scope for this structural phase to avoid route churn.

## Files requiring moves
User dashboard:
- `src/modules/user/layouts/UserDashboardLayout.tsx` -> `src/dashboards/user/layouts/UserDashboardLayout.tsx`
- `src/modules/user/pages/*.tsx` -> `src/dashboards/user/pages/*.tsx`

Admin dashboard:
- `src/modules/admin/layouts/AdminDashboardLayout.tsx` -> `src/dashboards/admin/layouts/AdminDashboardLayout.tsx`
- `src/modules/admin/pages/*.tsx` -> `src/dashboards/admin/pages/*.tsx`

## Imports requiring correction
- `src/app/router/user.routes.tsx` and `admin.routes.tsx` imported from `../../modules/user/...` and `../../modules/admin/...`; moved to `src/routes/user-dashboard.routes.tsx` and `src/routes/admin-dashboard.routes.tsx` importing from `../dashboards/user/...` and `../dashboards/admin/...`.
- `src/app/App.tsx` imported route modules from `./router/...`; updated to `../routes/...`.
- Moved layout/page files keep the same relative depth to `src/contexts` and `src/shared/services`, so their internal relative imports remain valid.
- `src/app/router` removed after route migration.

## Shared files (not duplicated)
- `src/shared/services/api.ts` and `src/services/api.ts` API transport remain shared.
- `src/contexts/AuthContext.tsx` remains shared by both layouts.
- `src/components/ui.tsx` remains the shared UI primitive source.
- `packages/shared` remains the cross-package shared API contract.
