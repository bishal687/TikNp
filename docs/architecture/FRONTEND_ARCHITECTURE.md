# TikNP Frontend Architecture

## Document Control

| Field | Value |
|-------|-------|
| Document | TikNP Frontend Architecture (Consolidated) |
| Path | `docs/architecture/FRONTEND_ARCHITECTURE.md` |
| Version | 1.0 |
| Status | Current as of 2026-11-27 |
| Source documents | `USER_APPLICATION.md`, `ADMIN_APPLICATION.md`, `FRONTEND_USER_ADMIN_ARCHITECTURE.md`, `FRONTEND_ROUTE_MAP.md`, `DASHBOARD_ROUTE_MIGRATION.md`, `DASHBOARD_DIRECTORY_STRUCTURE.md`, `SHARED_PACKAGE_BOUNDARIES.md`, `USER_ADMIN_SECURITY_BOUNDARIES.md` |

---

## Table of Contents

1. [Architecture Status](#1-architecture-status)
2. [Monorepo Structure](#2-monorepo-structure)
3. [User Application (`apps/user`)](#3-user-application-appsuser)
4. [Admin Application (`apps/admin`)](#4-admin-application-appsadmin)
5. [Shared Package (`packages/shared`)](#5-shared-package-packagesshared)
6. [Routing Architecture](#6-routing-architecture)
7. [Route Guards](#7-route-guards)
8. [Layout System](#8-layout-system)
9. [Dashboard Migration Outcome](#9-dashboard-migration-outcome)
10. [API Transport](#10-api-transport)
11. [Security Boundaries](#11-security-boundaries)
12. [Current Status vs Planned](#12-current-status-vs-planned)
13. [Cross-References](#13-cross-references)

---

## 1. Architecture Status

**Status**: Implemented. Both applications run on React 19 + Vite 6 + Tailwind 4 + react-router-dom 7. The dashboard route migration (2026-11) consolidated routes under `src/app/App.tsx` as the canonical router; `src/App.tsx` is a legacy duplicate retained for backward compatibility but not the active entry point.

---

## 2. Monorepo Structure

```
apps/
├── user/
│   ├── src/
│   │   ├── app/                    # Canonical app shell
│   │   │   ├── App.tsx             # Main router (canonical)
│   │   │   ├── guards/             # Route guards
│   │   │   ├── providers/          # Context providers
│   │   │   └── contexts/           # App-level contexts
│   │   ├── dashboards/             # Dashboard feature modules
│   │   │   ├── user/               # User dashboard
│   │   │   │   ├── layouts/
│   │   │   │   ├── pages/
│   │   │   │   ├── components/
│   │   │   │   ├── hooks/
│   │   │   │   ├── services/
│   │   │   │   ├── types/
│   │   │   │   └── index.ts
│   │   │   └── admin/              # Admin dashboard (also in apps/admin)
│   │   ├── routes/                 # Route definitions
│   │   │   ├── user-dashboard.routes.tsx
│   │   │   ├── admin-dashboard.routes.tsx
│   │   │   └── index.tsx
│   │   ├── shared/                 # Cross-cutting shared (user app only)
│   │   ├── components/             # Legacy global components
│   │   ├── contexts/               # Legacy global contexts
│   │   ├── hooks/                  # Legacy global hooks
│   │   ├── pages/                  # Legacy full page implementations
│   │   ├── services/api.ts         # Legacy API service (re-exports shared)
│   │   ├── utils/
│   │   ├── App.tsx                 # Legacy duplicate router
│   │   ├── index.css
│   │   └── main.tsx                # Entry point
│   ├── package.json
│   └── vite.config.ts
│
└── admin/
    ├── src/                        # Mirrors user structure for admin pages
    │   └── (same structure, admin-specific pages)
    ├── package.json
    └── vite.config.ts

packages/
└── shared/
    ├── src/
    │   ├── services/api.ts         # Canonical API transport
    │   ├── types/
    │   ├── utils/
    │   ├── hooks/
    │   └── components/
    ├── package.json
    └── tsconfig.json
```

---

## 3. User Application (`apps/user`)

| Property | Value |
|----------|-------|
| **Port** | 5173 |
| **Dev Command** | `npm run dev:user` |
| **Build Command** | `npm run build:user` |
| **Entry Point** | `src/main.tsx` → `src/app/App.tsx` |
| **Public Routes** | ~71 routes (see Route Inventory) |
| **Dashboard Routes** | 7 routes under `/dashboard/*` |

### 3.1 Public Route Inventory (from `FRONTEND_ROUTE_MAP.md`)

| Route | Description |
|-------|-------------|
| `/` | Home/feed |
| `/auth` | Authentication pages (login, register, etc.) |
| `/explore` | Explore/discover |
| `/search` | Global search |
| `/profile` | Profile view |
| `/live` | Live streaming pages |
| `/wallet` | Legacy wallet (pre-dashboard) |
| `/hashtag/:tag` | Hashtag view |
| `/post/:id` | Post detail |
| `/inbox` | Messages inbox |
| `/inbox/requests` | Message requests |
| `/notifications` | Notifications |
| `/saved` | Bookmarked posts |
| `/following` | Following list |
| `/followers` | Followers list |
| `/settings` | User settings (legacy) |
| `/help` | Help center |
| ... | Additional social routes |

### 3.2 User Dashboard Routes (from `DASHBOARD_ROUTE_MIGRATION.md`)

| Route | Page Component | Layout | Guard |
|-------|----------------|--------|-------|
| `/dashboard` | `UserDashboard` | `UserDashboardLayout` | `AuthenticatedUserGuard` |
| `/dashboard/wallet` | `UserWallet` | `UserDashboardLayout` | `AuthenticatedUserGuard` |
| `/dashboard/transactions` | `UserTransactions` | `UserDashboardLayout` | `AuthenticatedUserGuard` |
| `/dashboard/gifts` | `UserGifts` | `UserDashboardLayout` | `AuthenticatedUserGuard` |
| `/dashboard/earnings` | `UserEarnings` | `UserDashboardLayout` | `AuthenticatedUserGuard` |
| `/dashboard/withdrawals` | `UserWithdrawals` | `UserDashboardLayout` | `AuthenticatedUserGuard` |
| `/dashboard/activity` | `UserActivity` | `UserDashboardLayout` | `AuthenticatedUserGuard` |
| `/dashboard/settings` | `UserSettings` | `UserDashboardLayout` | `AuthenticatedUserGuard` |

---

## 4. Admin Application (`apps/admin`)

| Property | Value |
|----------|-------|
| **Port** | 5174 |
| **Dev Command** | `npm run dev:admin` |
| **Build Command** | `npm run build:admin` |
| **Entry Point** | `src/main.tsx` → `src/app/App.tsx` (shared with user) |
| **Routes** | 13 routes under `/admin/*` |

### 4.1 Admin Route Inventory (from `DASHBOARD_ROUTE_MIGRATION.md`)

| Route | Page Component | Layout | Guard |
|-------|----------------|--------|-------|
| `/admin/login` | `AdminLogin` | None | None (public) |
| `/admin/dashboard` | `AdminDashboard` | `AdminDashboardLayout` | `AdminGuard` |
| `/admin/users` | `AdminUsers` | `AdminDashboardLayout` | `AdminGuard` |
| `/admin/gifts` | `AdminGifts` | `AdminDashboardLayout` | `AdminGuard` |
| `/admin/payments` | `AdminPayments` | `AdminDashboardLayout` | `AdminGuard` |
| `/admin/finance` | `AdminFinance` | `AdminDashboardLayout` | `AdminGuard` |
| `/admin/creator-earnings` | `AdminCreatorEarnings` | `AdminDashboardLayout` | `AdminGuard` |
| `/admin/withdrawals` | `AdminWithdrawals` | `AdminDashboardLayout` | `AdminGuard` |
| `/admin/reconciliation` | `AdminReconciliation` | `AdminDashboardLayout` | `AdminGuard` |
| `/admin/audit` | `AdminAuditLogs` | `AdminDashboardLayout` | `AdminGuard` |
| `/admin/roles-permissions` | `AdminRolesPermissions` | `AdminDashboardLayout` | `AdminGuard` |
| `/admin/settings` | `AdminSettings` | `AdminDashboardLayout` | `AdminGuard` |

---

## 5. Shared Package (`packages/shared`)

**Purpose**: Single source of truth for API transport, shared types, and utilities.

| Export | Path | Consumers |
|--------|------|-----------|
| API Transport | `src/services/api.ts` | `apps/user`, `apps/admin` |
| Types | `src/types/` | Both apps |
| Utilities | `src/utils/` | Both apps |
| Hooks | `src/hooks/` | Both apps |
| Components | `src/components/` | Both apps |

**Boundaries** (from `SHARED_PACKAGE_BOUNDARIES.md`):
- Exports API transport and common utilities **only**
- No user/admin navigation or pages
- No app-specific business logic

**Usage in Apps**:
```typescript
// apps/user/src/shared/services/api.ts (re-export)
export * from '@tiknp/shared/services/api';

// apps/user/src/services/api.ts (legacy, re-exports shared)
export * from '../shared/services/api';
```

---

## 6. Routing Architecture

### 6.1 Canonical Router: `src/app/App.tsx`

The **single source of truth** for route registration. Contains:

```tsx
// Public routes
<Route path="/" element={<PublicLayout />}>
  <Route index element={<Home />} />
  <Route path="auth" element={<AuthRoutes />} />
  <Route path="explore" element={<Explore />} />
  {/* ... ~71 public routes ... */}
</Route>

// User dashboard routes (imported from routes/user-dashboard.routes.tsx)
<Route element={<UserDashboardLayout />}>
  {userRoutes.map(route => <Route key={route.path} {...route} />)}
</Route>

// Admin login (no layout)
<Route path="admin/login" element={<AdminLogin />} />

// Admin dashboard routes (imported from routes/admin-dashboard.routes.tsx)
<Route element={<AdminDashboardLayout />}>
  {adminRoutes.map(route => <Route key={route.path} {...route} />)}
</Route>

// Fallback
<Route path="*" element={<Navigate to="/" replace />} />
```

### 6.2 Route Definition Files

| File | Exports | Description |
|------|---------|-------------|
| `src/routes/user-dashboard.routes.tsx` | `userRoutes` | 8 user dashboard route objects |
| `src/routes/admin-dashboard.routes.tsx` | `adminLoginRoute`, `adminRoutes` | Admin login + 12 dashboard routes |
| `src/routes/index.tsx` | Re-exports both | Single import point for `App.tsx` |

### 6.3 Legacy Routes Preserved

Per `DASHBOARD_ROUTE_MIGRATION.md`, `src/app/App.tsx` still contains legacy routes **outside** the dashboard route groups:

- `/wallet`, `/earnings` (center routes, pre-dashboard)
- `/admin/*` center routes (declared before `{adminRoutes}`, can shadow dashboard routes)

These were **intentionally preserved** to avoid altering existing route contracts. No redirects were added since URLs did not change.

---

## 7. Route Guards

All guards are defined in `src/app/guards/index.tsx`.

| Guard | Purpose | Redirect Target | Backend Enforcement |
|-------|---------|-----------------|---------------------|
| `AuthenticatedUserGuard` | Requires valid user session | `/auth` | **UX only** — backend validates JWT on every API call |
| `AdminGuard` | Requires admin session | `/admin/login` | **UX only** — no backend RBAC exists |
| `PublicOnlyGuard` | Redirects authenticated users away from auth pages | `/` | UX only |
| `PermissionGuard` | Placeholder for fine-grained permissions | — | No-op hint; not implemented |

### 7.1 Critical Security Note (from `USER_ADMIN_SECURITY_BOUNDARIES.md`)

> **Frontend guards are UX only; backend remains final authority.**
> - No role model exists in backend `User` entity
> - Admin endpoints currently rely on JWT authentication only
> - Recommended backend work: add role/permission model and guards for admin endpoints
> - Do not rely on `localStorage` role values

**Status**: This is a **known security gap**. The backend does not enforce admin authorization; any authenticated user with a valid JWT can call admin API endpoints if they know the URLs.

---

## 8. Layout System

### 8.1 User Dashboard Layout (`UserDashboardLayout.tsx`)
- Sidebar navigation for dashboard sections
- Header with user avatar, notifications, settings
- Responsive: collapses to drawer on mobile
- Wraps all `/dashboard/*` routes

### 8.2 Admin Dashboard Layout (`AdminDashboardLayout.tsx`)
- Separate sidebar for admin sections (Users, Finance, LIVE, etc.)
- Header with admin branding, logout
- Wraps all `/admin/*` routes except `/admin/login`

### 8.3 Public Layout
- Header with logo, search, auth buttons
- No persistent sidebar
- Wraps all public routes

### 8.4 Independence
> `UserDashboardLayout` and `AdminDashboardLayout` are **independent** (from `FRONTEND_USER_ADMIN_ARCHITECTURE.md`). No shared layout components between user and admin dashboards.

---

## 9. Dashboard Migration Outcome

### 9.1 Summary (from `DASHBOARD_DIRECTORY_STRUCTURE.md` and `DASHBOARD_ROUTE_MIGRATION.md`)

| Aspect | Before | After |
|--------|--------|-------|
| Router entry | `src/app/router/*.tsx` | `src/routes/*.tsx` → `src/app/App.tsx` |
| User dashboard code | `src/modules/user/*` | `src/dashboards/user/*` |
| Admin dashboard code | `src/modules/admin/*` | `src/dashboards/admin/*` |
| Route registration | Split across router files | Centralized in `src/app/App.tsx` |
| Canonical `App.tsx` | `src/App.tsx` (legacy) | `src/app/App.tsx` (active) |

### 9.2 Files Created
- `src/routes/user-dashboard.routes.tsx`
- `src/routes/admin-dashboard.routes.tsx`
- `src/routes/index.tsx`
- `src/dashboards/user/index.ts`
- `src/dashboards/admin/index.ts`
- `src/shared/{components,hooks,services,types,utils}` directories

### 9.3 Files Deleted
- `src/app/router/*` (user.routes.tsx, admin.routes.tsx, public.routes.tsx, route.constants.ts, index.tsx)
- Original `src/modules/user/*` and `src/modules/admin/*` (contents moved; directories removed)

### 9.4 Separation Rules Enforced
- User pages import only user layouts/routes and shared app-level modules
- Admin pages import only admin layouts/routes and shared app-level modules
- `src/modules/public` left unchanged (non-dashboard)
- Legacy `src/pages/*` implementations remain as re-export targets for moved dashboard page shims

### 9.5 Known Shadowing Issue
> Legacy `/admin/users`, `/admin/gifts`, etc. are declared **before** `{adminRoutes}` in `src/app/App.tsx`. These legacy paths can shadow the corresponding dashboard routes. This is pre-existing behavior and was not changed to avoid altering existing route contracts.

---

## 10. API Transport

### 10.1 Canonical Transport: `@tiknp/shared/services/api.ts`
- Axios instance with base URL `/api/v1` (proxied via Vite to `http://localhost:3001`)
- Automatic JWT attachment from auth context
- Response interceptor for error envelope normalization
- Request/response TypeScript types

### 10.2 Vite Proxy Configuration (both apps)
```typescript
// vite.config.ts
server: {
  proxy: {
    '/api/v1': {
      target: 'http://localhost:3001',
      changeOrigin: true,
    },
  },
}
```

### 10.3 Scoped Service Folders
Per `FRONTEND_USER_ADMIN_ARCHITECTURE.md`:
- `src/dashboards/user/services/` — user-dashboard-scoped API calls
- `src/dashboards/admin/services/` — admin-dashboard-scoped API calls
- Both import base transport from `@tiknp/shared`

---

## 11. Security Boundaries

### 11.1 Frontend-Enforced (UX Only)
- Route guards prevent navigation to protected pages without session
- Admin UI not accessible without admin login flow
- No sensitive data rendered without authentication check

### 11.2 Backend-Enforced (Actual Security)
- **JWT validation** on all personalized endpoints (`JwtAuthGuard`)
- **Public UUIDs** only — no internal BIGINT IDs in API responses
- **Block relationships** enforced in follow/feed queries
- **Private account** posts require accepted follow
- **No backend RBAC** — admin endpoints accept any valid JWT

### 11.3 Unresolved Gap
| Gap | Risk | Mitigation |
|-----|------|------------|
| No backend role/permission model | Authenticated non-admin can call admin APIs | Implement backend RBAC; add `RolesGuard`; validate `user.role` claim in JWT |

---

## 12. Current Status vs Planned

| Area | Current | Planned / Unresolved |
|------|---------|---------------------|
| Framework | React 19 + Vite 6 + Tailwind 4 + RR7 | — |
| Routing | Canonical `src/app/App.tsx` | Legacy `src/App.tsx` removal (when safe) |
| User Routes | ~71 public + 8 dashboard | Complete |
| Admin Routes | 1 login + 12 dashboard | Complete |
| Route Guards | 4 guards (UX only) | Backend RBAC integration |
| Shared Package | API transport, types, utils | Expand shared component library |
| Dashboard Migration | Complete (structure + routes) | Legacy route cleanup |
| Admin Shadowing | Legacy routes shadow dashboard | Resolve when contracts allow |
| Build/Dev | `npm run dev:user`, `dev:admin`, `dev` | Production build optimization |

---

## 13. Cross-References

- `SYSTEM_ARCHITECTURE.md` — Monorepo topology, ports, request flows
- `BACKEND_ARCHITECTURE.md` — Backend modules, API contracts
- `API_ARCHITECTURE.md` — REST conventions, endpoint index
- `SECURITY_ARCHITECTURE.md` — AuthN/authZ model, security gaps
- `../features/AUTHENTICATION.md` — Auth flow details
- `../quality/SECURITY_AUDIT.md` — Security audit findings (when available)

---

*End of FRONTEND_ARCHITECTURE.md*