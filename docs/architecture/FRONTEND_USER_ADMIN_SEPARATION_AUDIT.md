# Frontend User/Admin Separation Audit

## Before
- Single `src/App.tsx` routed public, user, and admin pages together.
- Admin pages mixed under `src/pages` and `/admin/*` routes without dedicated guards.
- No separate layouts for user vs admin dashboards.
- Shared `src/services/api.ts` transport.

## After
- `src/app` holds App, router, providers, guards.
- `src/modules/public`, `src/modules/user`, `src/modules/admin`.
- `src/shared` holds reusable services.
- User and admin dashboards use independent layouts and route guards.

## Findings
- No backend RBAC role model exists; admin endpoints rely on JWT only.
- Many admin pages remain in `src/pages` and are re-exported from admin module.
- Payment/OAuth/live routes preserved in `src/app/App.tsx`.
EOF