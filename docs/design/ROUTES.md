# Routes

> **Generated from** `apps/user/src/App.tsx` and `apps/admin/src/App.tsx`. Verified against source on 2026-11-21.

Two independent routers. The user application mounts **71 routes**; the admin console mounts **13 destinations** (a login page plus 12 dashboard children). They do not share a shell, a layout or a token layer.

Guarded routes wrap their element in `<ProtectedRoute>`, which redirects unauthenticated visitors to `/auth` and returns them to the original location after login (`resolveRedirect` accepts same-origin paths only).

---

## `apps/user` — 71 routes

### Public / auth

| Path | Component | Guard | File |
|---|---|---|---|
| `/auth` | `Auth` | — | `pages/Auth.tsx` |

`/auth` selects its panel from `?mode=` — `login` (default), `signup`, `forgot`, `reset`. Mode lives in the URL so browser back/forward navigates between panels.

### Feed and discovery

| Path | Component | Guard | File |
|---|---|---|---|
| `/` | `Feed` | — | `pages/Feed.tsx` |
| `/following` | `Feed` (`initialFeed="following"`) | — | `pages/Feed.tsx` |
| `/following/:id?` | `FollowingList` | — | `pages/FollowingList.tsx` |
| `/explore` | `Explore` | — | `pages/Explore.tsx` |
| `/search` | `Search` | — | `pages/Search.tsx` |
| `/hashtag/:tag` | `Hashtag` | — | `pages/Hashtag.tsx` |

### Profile and social graph

| Path | Component | Guard | File |
|---|---|---|---|
| `/profile` | `Profile` | — | `pages/Profile.tsx` |
| `/profile/:id` | `Profile` | — | `pages/Profile.tsx` |
| `/profile/edit` | `EditProfile` | — | `pages/EditProfile.tsx` |
| `/saved` | `Saved` | ✓ | `pages/Saved.tsx` |
| `/followers/:id?` | `Followers` | — | `pages/Followers.tsx` |
| `/post/:id` | `Comments` | — | `pages/Comments.tsx` |
| `/watch/:id` | `VideoDetail` | — | `pages/VideoDetail.tsx` |

### Content creation

| Path | Component | Guard | File |
|---|---|---|---|
| `/upload` | `Upload` | ✓ | `pages/Upload.tsx` |
| `/upload/edit` | `EditPost` | ✓ | `pages/EditPost.tsx` |
| `/studio` | `Studio` | ✓ | `pages/Studio.tsx` |
| `/studio/analytics` | `ContentAnalytics` | — | `pages/ContentAnalytics.tsx` |

### Inbox

| Path | Component | Guard | File |
|---|---|---|---|
| `/notifications` | `Notifications` | ✓ | `pages/Notifications.tsx` |
| `/inbox` | `Messages` | ✓ | `pages/Messages.tsx` |
| `/inbox/requests` | `MessageRequests` | ✓ | `pages/MessageRequests.tsx` |

### LIVE

| Path | Component | Guard | File |
|---|---|---|---|
| `/live` | `LiveDiscoveryPage` | — | `features/live/pages/LiveDiscoveryPage.tsx` |
| `/live/studio` | `LiveCreatorStudioPage` | ✓ | `features/live/pages/LiveCreatorStudioPage.tsx` |
| `/live/:id` | `LiveRoomPage` | — | `features/live/pages/LiveRoomPage.tsx` |

### Wallet and monetisation

| Path | Component | Guard | File |
|---|---|---|---|
| `/wallet` | `Wallet` | ✓ | `pages/Wallet.tsx` |
| `/wallet/transactions` | `TransactionHistory` | ✓ | `pages/TransactionHistory.tsx` |
| `/wallet/recharge` | `CoinRecharge` | ✓ | `pages/CoinRecharge.tsx` |
| `/wallet/payment` | `PaymentReview` | ✓ | `pages/PaymentReview.tsx` |
| `/wallet/payment/result` | `PaymentResult` | — | `pages/PaymentResult.tsx` |
| `/wallet/payment-history` | `PaymentHistory` | ✓ | `pages/PaymentHistory.tsx` |
| `/wallet/tx/:id` | `TxDetail` | — | `pages/TxDetail.tsx` |
| `/gifts` | `GiftCatalog` | — | `pages/GiftCatalog.tsx` |
| `/earnings` | `Earnings` | ✓ | `pages/Earnings.tsx` |
| `/earnings/payouts` | `PayoutHistory` | ✓ | `pages/PayoutHistory.tsx` |
| `/earnings/withdraw` | `Withdrawal` | — | `pages/Withdrawal.tsx` |

`/wallet/payment/result` is intentionally unguarded: the payment provider returns the browser there, and the page reads order status rather than session state.

### Settings

| Path | Component | Guard | File |
|---|---|---|---|
| `/settings` | `Settings` | ✓ | `pages/Settings.tsx` |
| `/settings/blocked` | `Blocked` | — | `pages/Blocked.tsx` |
| `/settings/report` | `ReportUser` | — | `pages/ReportUser.tsx` |
| `/settings/guidelines` | `Guidelines` | — | `pages/Guidelines.tsx` |
| `/settings/privacy` | `PrivacySecurity` | — | `pages/PrivacySecurity.tsx` |
| `/settings/security` | `Security` | — | `pages/Security.tsx` |

### Admin centres inside the user app

These live in `apps/user/src/pages` and share the consumer `Shell`. They are **not** the `apps/admin` application (see [APPS_ADMIN.md](APPS_ADMIN.md)).

| Path | Component |
|---|---|
| `/admin` | `Admin` |
| `/admin/users` | `UserManagement` |
| `/admin/moderation` | `ContentModeration` |
| `/admin/reports` | `ReportsAppeals` |
| `/admin/coins` | `CoinTxMgmt` |
| `/admin/payouts` | `PayoutMgmt` |
| `/admin/audit` | `AuditLog` |
| `/admin/videos` | `VideoManagement` |
| `/admin/analytics` | `AdminAnalytics` |
| `/admin/search-intelligence` | `SearchIntelligence` |
| `/admin/crm` | `CRMCenter` |
| `/admin/security` | `SecurityCenter` |
| `/admin/communications` | `AdminCommunications` |
| `/admin/infrastructure` | `AdminInfrastructure` |
| `/admin/advertising` | `AdminAdvertising` |
| `/admin/partnerships` | `AdminPartnerships` |
| `/admin/discovery` | `AdminDiscovery` |
| `/admin/performance` | `AdminPlatformPerformance` |
| `/admin/support` | `SupportCenter` |
| `/admin/procurement` | `ProcurementCenter` |
| `/admin/business-ops` | `BusinessOpsCenter` |
| `/admin/legal-ops` | `LegalOpsCenter` |
| `/admin/hr` | `AdminHR` |
| `/admin/release-ops` | `ReleaseOpsCenter` |
| `/admin/sre` | `SreCenter` |
| `/admin/ai-ops` | `AiOpsCenter` |
| `/admin/nepal-market` | `NepalMarketCenter` |
| `/admin/finance` | `FinanceCenter` |
| `/admin/database` | `DatabaseCenter` |

### Other

| Path | Behaviour |
|---|---|
| `/help` | `Help` |
| `*` | `<Navigate to="/" replace />` |

---

## `apps/admin` — 13 destinations

Standalone staff console. Own `AdminDashboardLayout`; no `ProtectedRoute` wrapper and no auth gate on the router.

| Path | Component | File |
|---|---|---|
| `/login` | `AdminLogin` | `pages/Login.tsx` |
| `/` | `AdminDashboardLayout` → redirects to `/dashboard` | `layouts/AdminDashboardLayout.tsx` |
| `/dashboard` | `AdminDashboard` | `pages/Dashboard.tsx` |
| `/users` | `AdminUsers` | `pages/Users.tsx` |
| `/gifts` | `AdminGifts` | `pages/Gifts.tsx` |
| `/payments` | `AdminPayments` | `pages/Payments.tsx` |
| `/finance` | `AdminFinance` | `pages/Finance.tsx` |
| `/creator-earnings` | `AdminCreatorEarnings` | `pages/CreatorEarnings.tsx` |
| `/withdrawals` | `AdminWithdrawals` | `pages/Withdrawals.tsx` |
| `/reconciliation` | `AdminReconciliation` | `pages/Reconciliation.tsx` |
| `/moderation` | `AdminAuditLogs` | `pages/AuditLogs.tsx` |
| `/audit` | `AdminAuditLogs` | `pages/AuditLogs.tsx` |
| `/roles-permissions` | `AdminRolesPermissions` | `pages/RolesPermissions.tsx` |
| `/settings` | `AdminSettings` | `pages/Settings.tsx` |
| `*` | redirect to `/dashboard` | — |

---

## Drift notes

Recorded because older design documents described routes that do not exist:

- **Never existed in this codebase:** `/live/create`, `/live/end`, `/live/cohost`, `/live/broadcast`, `/admin/live`, `/admin/live-ops`, `/admin/governance`. LIVE creation is `/live/studio`; there is no `/admin/live-*` family.
- **Missing from older route maps:** `/live/studio`, `/wallet/payment/result`, `/wallet/payment-history`, `/admin/finance`, `/studio`, `/studio/analytics`.
- **Duplicated in `apps/admin`:** `/moderation` and `/audit` both render `AuditLogs`. Four page files are never imported: `UserManagement.tsx`, `AuditLog.tsx`, `FinanceCenter.tsx`, `PayoutMgmt.tsx`.
- **`/admin/*` has no route-level guard.** Neither `SecurityCenter` nor any other centre checks a role at the router; access control is expected from the backend.
