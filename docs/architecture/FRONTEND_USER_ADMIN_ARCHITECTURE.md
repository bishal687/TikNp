# Frontend User/Admin Architecture

## Folder Structure
See `src/app`, `src/modules`, `src/shared`.

## Route Map
- Public: `/`, `/auth`, `/explore`, `/search`, and existing social routes.
- User: `/dashboard/*`
- Admin: `/admin/login`, `/admin/*`

## Guards
- `AuthenticatedUserGuard`, `AdminGuard`, `PublicOnlyGuard`, `PermissionGuard`.

## Layouts
- `UserDashboardLayout`, `AdminDashboardLayout` are independent.

## API Boundaries
- Shared transport `src/shared/services/api.ts` re-exports `src/services/api.ts`.
- User/admin service folders reserved for scoped services.
EOF