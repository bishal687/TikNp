# Dashboard Route Migration

## Route files
- `src/routes/user-dashboard.routes.tsx` defines `userRoutes`.
- `src/routes/admin-dashboard.routes.tsx` defines `adminLoginRoute` and `adminRoutes`.
- `src/routes/index.tsx` re-exports both route groups.
- `src/app/App.tsx` registers `{userRoutes}` and `{adminLoginRoute}`/`{adminRoutes}` inside the Shell route tree.

## User dashboard routes (URLs preserved)
- `/dashboard` -> UserDashboardLayout > UserDashboard
- `/dashboard/wallet` -> UserWallet
- `/dashboard/transactions` -> UserTransactions
- `/dashboard/gifts` -> UserGifts
- `/dashboard/earnings` -> UserEarnings
- `/dashboard/withdrawals` -> UserWithdrawals
- `/dashboard/activity` -> UserActivity
- `/dashboard/settings` -> UserSettings

All user routes render `UserDashboardLayout` and are guarded by `AuthenticatedUserGuard`.

## Admin dashboard routes (URLs preserved)
- `/admin/login` -> AdminLogin (no layout guard)
- `/admin/dashboard` -> AdminDashboardLayout > AdminDashboard
- `/admin/users` -> AdminUsers
- `/admin/gifts` -> AdminGifts
- `/admin/payments` -> AdminPayments
- `/admin/finance` -> AdminFinance
- `/admin/creator-earnings` -> AdminCreatorEarnings
- `/admin/withdrawals` -> AdminWithdrawals
- `/admin/reconciliation` -> AdminReconciliation
- `/admin/audit` -> AdminAuditLogs
- `/admin/roles-permissions` -> AdminRolesPermissions
- `/admin/settings` -> AdminSettings

All `/admin/*` dashboard routes except `/admin/login` render `AdminDashboardLayout` and are guarded by `AdminGuard`.

## Route guard behavior
- `AuthenticatedUserGuard`: redirect to `/auth` when unauthenticated. Preserved.
- `AdminGuard`: redirect to `/admin/login` when unauthenticated. Preserved.
- `PermissionGuard` preserved as a no-op hint.

## Redirects / not-found
- No URL changes were made, so no redirects are required for existing bookmarks or callbacks.
- Existing fallback `path="*"` -> `Navigate to="/"` remains in `src/app/App.tsx`.
- No redirect loops introduced.

## Remaining structural notes
- `src/app/App.tsx` still contains legacy `/wallet`, `/earnings`, `/admin/*` center routes outside the dashboard route groups. These predate this phase and were intentionally preserved; they are outside the dashboard directory scope.
- Because legacy `/admin/users`, `/admin/gifts`, etc. are declared before `{adminRoutes}` in `src/app/App.tsx`, those legacy paths can shadow the corresponding dashboard routes. This is pre-existing behavior and was not changed to avoid altering existing route contracts.
