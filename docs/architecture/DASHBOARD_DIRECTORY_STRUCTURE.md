# Dashboard Directory Structure

## New structure (`apps/user/src`)
```
src/
├── app/
│   ├── App.tsx
│   ├── guards/index.tsx
│   ├── providers/AppProviders.tsx
│   ├── providers/AuthProvider.tsx
│   └── contexts/... (shared app-level contexts)
├── dashboards/
│   ├── user/
│   │   ├── layouts/UserDashboardLayout.tsx
│   │   ├── pages/{Dashboard,Wallet,Transactions,Gifts,Earnings,Withdrawals,Activity,Settings}.tsx
│   │   ├── components/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── types/
│   │   └── index.ts
│   │
│   └── admin/
│       ├── layouts/AdminDashboardLayout.tsx
│       ├── pages/{Login,Dashboard,Users,Gifts,Payments,Finance,CreatorEarnings,Withdrawals,Reconciliation,AuditLogs,RolesPermissions,Settings}.tsx
│       ├── components/
│       ├── hooks/
│       ├── services/
│       ├── types/
│       └── index.ts
│
├── routes/
│   ├── user-dashboard.routes.tsx
│   ├── admin-dashboard.routes.tsx
│   └── index.tsx
│
├── shared/
│   ├── components/
│   ├── hooks/
│   ├── services/api.ts
│   ├── types/
│   └── utils/
│
├── components/
├── contexts/
├── hooks/
├── pages/ (legacy full implementations, unchanged)
├── services/api.ts
├── utils/
├── App.tsx (legacy duplicate)
├── index.css
└── main.tsx
```

## Moved files
- `src/modules/user/*` -> `src/dashboards/user/*`
- `src/modules/admin/*` -> `src/dashboards/admin/*`

## Created files
- `src/routes/user-dashboard.routes.tsx`
- `src/routes/admin-dashboard.routes.tsx`
- `src/routes/index.tsx`
- `src/dashboards/user/index.ts`
- `src/dashboards/admin/index.ts`
- `src/shared/{components,hooks,services,types,utils}` directories
- `docs/architecture/DASHBOARD_DIRECTORY_MIGRATION_AUDIT.md`
- `docs/architecture/DASHBOARD_DIRECTORY_STRUCTURE.md`
- `docs/architecture/DASHBOARD_ROUTE_MIGRATION.md`
- `docs/architecture/DASHBOARD_MIGRATION_REPORT.md`

## Modified files
- `src/app/App.tsx`: route imports changed from `./router/user.routes` / `./router/admin.routes` to `../routes/user-dashboard.routes` / `../routes/admin-dashboard.routes`.

## Deleted files
- `src/app/router/*` (user.routes.tsx, admin.routes.tsx, public.routes.tsx, route.constants.ts, index.tsx)
- Original `src/modules/user/*` and `src/modules/admin/*` paths (contents moved; directories removed)

## Separation rules applied
- User pages import only user layouts/routes and shared app-level modules.
- Admin pages import only admin layouts/routes and shared app-level modules.
- `src/modules/public` left unchanged (non-dashboard).
- Legacy `src/pages/*` implementations remain as re-export targets for moved dashboard page shims to avoid changing page behavior.
