# TikNP Complete UI/UX Upgrade Master Plan

> **Phase 0 deliverable — Inspection, Analysis, Planning & Documentation only.**
> No application source code, APIs, schemas, auth, business logic, Socket.IO contracts, MediaMTX integration, LIVE lifecycle, or wallet/transaction behaviour was modified during this audit.

- **Document type:** Master blueprint (repository-grounded)
- **Prepared by:** Principal UI/UX Architect / Design System Engineer / Frontend Architecture Auditor
- **Repository root:** `C:\Users\Bishal\OneDrive\Desktop\Projects\TikNP`
- **Audit basis:** Direct source inspection of `apps/user`, `apps/admin`, `packages/shared`, and `backend` structure. No runtime/browser inspection was performed in this phase (see §12 Visual Evidence).
- **Status legend used throughout:** `NOT STARTED` · `PLANNED` · `IN PROGRESS` · `VERIFIED` · `BLOCKED` · `NOT VERIFIED`

---

## Table of contents

1. Executive summary
2. Repository architecture overview
3. Verified route inventory
4. Complete page inventory
5. Component inventory
6. Current design system analysis
7. Page-by-page UI/UX audit
8. Element-by-element upgrade recommendations
9. Proposed Neon design system
10. Responsive design recommendations
11. Accessibility audit
12. Performance considerations & visual evidence
13. Prioritized issue register
14. Complete implementation roadmap
15. Stage-by-stage acceptance criteria
16. Regression testing strategy
17. Final completion checklist

---

## 1. Executive summary

TikNP is a **functioning, production-grade** Nepal-first short-video platform delivered as an npm-workspaces monorepo: two React 19 + Vite 6 single-page apps (`apps/user`, `apps/admin`), a NestJS backend, and a shared package. The user app already implements real, API-connected flows for feed, explore, search, profiles, social actions, wallet, gifts, earnings, notifications, messaging, and a genuinely real-time LIVE system (Socket.IO + WebRTC WHIP/WHEP + HLS + MediaMTX) with multi-guest layouts up to 16 participants. The admin app exposes a broad operations surface, but a significant portion is demo/placeholder data.

The product's biggest UI/UX problem is **not missing functionality — it is design-system fragmentation and inconsistent execution**:

- **Two disjoint token systems.** The user app uses a sophisticated `--ds-*` design-token namespace with three themes (light default `#FFF7F9`, dark `#121212`, golden-rose `#FDF8F1`). The admin app defines a *separate* `--color-*` palette (`#0B0C10`) plus a `--ds-*`→admin bridge. The two apps do not share tokens.
- **The neon vision is only half-realised.** Dark theme already contains the target neon accents (`#F23868` pink, `#25F4EE` cyan, `#B388FF` violet), but the **default theme is light blush**, and the neon gradient `linear-gradient(135deg,#F23868,#FF5C9E 55%,#B388FF)` is **hardcoded inline in 15+ files** instead of being a token.
- **The admin shell bypasses the design system entirely.** `AdminDashboardLayout.tsx` uses raw `bg-slate-900/800/700` Tailwind classes; `Dashboard.tsx` is an 8-line stub; the 30 "centre" pages share one demo-data template.
- **Duplicated component libraries.** `apps/user/src/components/ui.tsx` and `apps/admin/src/components/ui.tsx` are near-identical (~39 exports each) but have drifted (e.g., admin `IconButton` is `w-9 h-9`, user is `w-11 h-11`; admin `Dialog` ignores its `title`).
- **Hardcoded brand hex everywhere.** `#F23868`, `#FF5C9E`, `#B388FF`, `#25F4EE`, `#FFD97A`, `#14101C`, provider colours (Khalti `#6C5CE7`, eSewa `#1ABC9C`) and slate/white literals appear inline across dozens of components.
- **Mock/placeholder surfaces are mixed with real ones** and not always labelled (Comments, Saved, MessageRequests, PayoutHistory, Withdrawal, Blocked, ContentAnalytics, Help reports, ReportUser are mock/placeholder; several admin centres are demo).

**The transformation** therefore is primarily a **consolidation + premium-polish programme**: unify tokens, make dark-neon the canonical premium theme, extract shared components, tokenize hardcoded values, finish the admin design language, and elevate hierarchy/spacing/typography/responsiveness/accessibility — **without touching functionality**.

**Recommended first implementation stage:** **Stage 1 — Global design tokens & shared design system** (unify `--ds-*`, add neon/motion/radius tokens, de-duplicate the UI kit). It is the dependency root for every subsequent stage.

---

## 2. Repository architecture overview

### 2.1 Monorepo layout (verified)

| Path | Type | Stack | Role |
|---|---|---|---|
| `apps/user` | App | React 19, Vite 6, React Router 7, Tailwind CSS v4 (`@tailwindcss/vite`), `lucide-react`, `socket.io-client`, `hls.js` | User-facing social app (port 5173) |
| `apps/admin` | App | React 19, Vite 6, React Router 7, Tailwind CSS v4, `lucide-react`, `socket.io-client` | Administration console |
| `backend` | Service | NestJS (TypeORM; `data-source.ts`), Vitest | REST API at `http://localhost:3001/api/v1`, Socket.IO, MediaMTX control |
| `packages/shared` | Package | TypeScript (`src/index.ts` → `./api/api`) | Shared `ApiClient` (`@tiknp/shared`) used by admin |

Root `package.json` scripts: `dev:user`, `dev:admin`, `dev` (concurrently), `build:user`, `build:admin`, `backend:dev`.

### 2.2 Backend modules (verified directory listing — *not modified*)

`backend/src/`: `admin/`, `auth/`, `common/`, `config/`, `database/`, `earnings/`, `explore/`, `feed/`, `follows/`, `gifts/`, `hashtags/`, `health/`, `live/`, `media-processing/`, `mediamtx/`, `messaging/`, `music/`, `notifications/`, `observability/`, `posts/`, `search/`, `sidebar/`, `storage/`, `users/`, `wallet/`, `withdrawals/`.

> These modules map directly to the frontend feature set and **must remain contractually stable**. The redesign must not rename routes, change request/response shapes, alter Socket.IO event names, or modify the LIVE lifecycle.

### 2.3 User app internal structure (verified)

```
apps/user/src/
  app/App.tsx                # route table (single source of route truth)
  main.tsx                   # providers: Theme > Auth > AuthModal > SidebarData > Guest
  index.css                  # Tailwind v4 @theme inline bridge + legacy aliases
  design-system/tokens.css   # --ds-* tokens, 3 themes (light/dark/pink)
  design-system/base.css     # 3D elevation, glass, buttons, inputs, tables
  styles/                    # icon-system, spatial-experience, mobile, create-workflow, live-v1
  components/                # ui.tsx, social-ui.tsx, Shell.tsx, AuthModal, CreateSheet, ...
    auth/ discover/ icons/ profile/ social/ upload/ wallet/
  features/                  # live/ (pages, components, webrtc, hooks, api, contexts, utils), feed/, create/
  pages/                     # 40+ route pages
  contexts/ hooks/ lib/ services/ data/ config/ shared/ assets/
```

### 2.4 Admin app internal structure (verified)

```
apps/admin/src/
  App.tsx                    # route table
  main.tsx                   # AuthProvider
  index.css                  # --color-* palette + glass/neon utilities + --ds-* bridge
  layouts/AdminDashboardLayout.tsx   # raw slate shell
  components/                # ui.tsx (near-dup of user), SpatialExperience, RequireAdmin, icons/
  pages/                     # 42 page components (12 in layout + 30 standalone centres)
  contexts/AuthContext.tsx  services/adminAuthorization.ts  data/demo.ts
```

### 2.5 Existing design/technical debt themes (verified)

- Duplicated UI kits (`components/ui.tsx` ×2).
- Two token namespaces (`--ds-*` user, `--color-*` admin) bridged one-way.
- `SpatialExperience` ambient 3D layer duplicated in both apps.
- Hardcoded brand hex and provider colours across pages.
- Mock data (`data/demo.ts`, inline `mockPayouts`, `seedComments`, `seedItems`) mixed with real API calls.
- Dead/placeholder code: `LiveRoomPage` `mobileChatOpen`/`spotlightPid` hardcoded, `LiveCreatorStudioPage` `void [...]`-suppressed diagnostics, `VideoDetail` empty `videos` export, `EditPost` `object-${fit}` dynamic class.

---

## 3. Verified route inventory

Routes are read directly from `apps/user/src/app/App.tsx` and `apps/admin/src/App.tsx`. Counts are exact route entries.

### 3.1 User application routes (`apps/user/src/app/App.tsx`)

| # | Route | Element | Source | Auth | Chrome* |
|---|---|---|---|---|---|
| 1 | `/auth` | `Auth` | `pages/Auth.tsx` | No | standalone |
| 2 | `/` | `Feed` | `pages/Feed.tsx` | No | standard |
| 3 | `/following` | `Feed initialFeed="following"` | `pages/Feed.tsx` | No | standard |
| 4 | `/following/:id?` | `FollowingList` | `pages/FollowingList.tsx` | No | standard |
| 5 | `/explore` | `Explore` | `pages/Explore.tsx` | No | standard |
| 6 | `/live` | `LiveDiscoveryPage` | `features/live/pages/LiveDiscoveryPage.tsx` | No | standard |
| 7 | `/live/studio` | `LiveGoLiveEntry` | `app/App.tsx` → QuickStart/Mobile or Studio/Desktop | Yes | standard |
| 8 | `/live/start` | `LiveQuickStartPage` | `features/live/pages/LiveQuickStartPage.tsx` | Yes | standard |
| 9 | `/live/:id` | `LiveParticipantRoom` | `features/live/LiveParticipantRoom.tsx` | No (join needs token) | immersive |
| 10 | `/search` | `Search` | `pages/Search.tsx` | No | standard |
| 11 | `/create` | `Create` (CreateSessionProvider) | `pages/Create.tsx` | Yes | focus |
| 12 | `/drafts` | `Drafts` | `pages/Drafts.tsx` | Yes | standard |
| 13 | `/upload` | → redirect `/create` | `app/App.tsx` | — | — |
| 14 | `/upload/edit` | `EditPost` | `pages/EditPost.tsx` | Yes | focus |
| 15 | `/notifications` | `Notifications` | `pages/Notifications.tsx` | Yes | standard |
| 16 | `/sound/:id` | `SoundDetail` | `pages/SoundDetail.tsx` | No | focus |
| 17 | `/inbox` | `Messages` | `pages/Messages.tsx` | Yes | split |
| 18 | `/inbox/requests` | `MessageRequests` | `pages/MessageRequests.tsx` | Yes | split |
| 19 | `/profile` | `Profile` | `pages/Profile.tsx` | No | standard |
| 20 | `/profile/:id` | `Profile` | `pages/Profile.tsx` | No | standard |
| 21 | `/profile/edit` | `EditProfile` | `pages/EditProfile.tsx` | No | focus |
| 22 | `/saved` | `Saved` | `pages/Saved.tsx` | Yes | standard |
| 23 | `/followers/:id?` | `Followers` | `pages/Followers.tsx` | No | standard |
| 24 | `/post/:id` | `Comments` | `pages/Comments.tsx` | No | focus |
| 25 | `/watch/:id` | `VideoDetail` | `pages/VideoDetail.tsx` | No | immersive |
| 26 | `/wallet` | `Wallet` | `pages/Wallet.tsx` | Yes | standard |
| 27 | `/wallet/transactions` | `TransactionHistory` | `pages/TransactionHistory.tsx` | Yes | standard |
| 28 | `/wallet/recharge` | `CoinRecharge` | `pages/CoinRecharge.tsx` | Yes | standard |
| 29 | `/wallet/payment` | `PaymentReview` | `pages/PaymentReview.tsx` | Yes | focus |
| 30 | `/wallet/payment/result` | `PaymentResult` | `pages/PaymentResult.tsx` | No | focus |
| 31 | `/wallet/payment-history` | `PaymentHistory` | `pages/PaymentHistory.tsx` | Yes | standard |
| 32 | `/wallet/tx/:id` | `TxDetail` | `pages/TxDetail.tsx` | No | standard |
| 33 | `/gifts` | `GiftCatalog` | `pages/GiftCatalog.tsx` | No | standard |
| 34 | `/earnings` | `Earnings` | `pages/Earnings.tsx` | Yes | standard |
| 35 | `/earnings/payouts` | `PayoutHistory` | `pages/PayoutHistory.tsx` | Yes | standard |
| 36 | `/earnings/withdraw` | `Withdrawal` | `pages/Withdrawal.tsx` | No | standard |
| 37 | `/settings` | `Settings` | `pages/Settings.tsx` | Yes | standard |
| 38 | `/settings/appearance` | `AppearanceSettings` | `pages/AppearanceSettings.tsx` | No | standard |
| 39 | `/settings/appearance/pages` | `PageDesignSettings` | `pages/PageDesignSettings.tsx` | No | standard |
| 40 | `/settings/blocked` | `Blocked` | `pages/Blocked.tsx` | No | standard |
| 41 | `/settings/report` | `ReportUser` | `pages/ReportUser.tsx` | No | standard |
| 42 | `/settings/guidelines` | `Guidelines` | `pages/Guidelines.tsx` | No | standard |
| 43 | `/settings/privacy` | `PrivacySecurity` | `pages/PrivacySecurity.tsx` | No | standard |
| 44 | `/settings/security` | `Security` | `pages/Security.tsx` | No | standard |
| 45 | `/studio` | `Studio` | `pages/Studio.tsx` | Yes | standard |
| 46 | `/studio/analytics` | `ContentAnalytics` | `pages/ContentAnalytics.tsx` | No | standard |
| 47 | `/hashtag/:tag` | `Hashtag` | `pages/Hashtag.tsx` | No | standard |
| 48 | `/help` | `Help` | `pages/Help.tsx` | No | standard |
| 49 | `/terms` | `Guidelines` | `pages/Guidelines.tsx` | No | standard |
| 50 | `/privacy` | `PrivacySecurity` | `pages/PrivacySecurity.tsx` | No | standard |
| 51 | `*` | → redirect `/` | `app/App.tsx` | — | — |

\* Chrome from `lib/route-chrome.ts` (`standard | immersive | focus | split`); drives sidebar/mobile-nav visibility.
**User totals:** 51 route entries (50 named + 1 catch-all); 44 distinct page components (Feed, Profile, Guidelines, PrivacySecurity reused).

### 3.2 Admin application routes (`apps/admin/src/App.tsx`)

| # | Route | Element | Source | Layout |
|---|---|---|---|---|
| 1 | `/login` | `AdminLogin` | `pages/Login.tsx` | standalone |
| 2 | `/` (index) | → redirect `/dashboard` | `App.tsx` | — |
| 3 | `/dashboard` | `AdminDashboard` | `pages/Dashboard.tsx` | AdminDashboardLayout |
| 4 | `/users` | `AdminUsers` | `pages/Users.tsx` | AdminDashboardLayout |
| 5 | `/gifts` | `AdminGifts` | `pages/Gifts.tsx` | AdminDashboardLayout |
| 6 | `/payments` | `AdminPayments` | `pages/Payments.tsx` | AdminDashboardLayout |
| 7 | `/finance` | `AdminFinance` | `pages/Finance.tsx` | AdminDashboardLayout |
| 8 | `/creator-earnings` | `AdminCreatorEarnings` | `pages/CreatorEarnings.tsx` | AdminDashboardLayout |
| 9 | `/withdrawals` | `AdminWithdrawals` | `pages/Withdrawals.tsx` | AdminDashboardLayout |
| 10 | `/reconciliation` | `AdminReconciliation` | `pages/Reconciliation.tsx` | AdminDashboardLayout |
| 11 | `/moderation` | `AdminAuditLogs` | `pages/AuditLogs.tsx` | AdminDashboardLayout |
| 12 | `/audit` | `AdminAuditLogs` | `pages/AuditLogs.tsx` | AdminDashboardLayout |
| 13 | `/roles-permissions` | `AdminRolesPermissions` | `pages/RolesPermissions.tsx` | AdminDashboardLayout |
| 14 | `/settings` | `AdminSettings` | `pages/Settings.tsx` | AdminDashboardLayout |
| 15 | `/admin` | `Admin` | `pages/Admin.tsx` | standalone |
| 16 | `/admin/search-intelligence` | `AdminSearchIntelligence` | `pages/SearchIntelligence.tsx` | standalone |
| 17 | `/admin/crm` | `CRMCenter` | `pages/CRMCenter.tsx` | standalone |
| 18 | `/admin/security` | `SecurityCenter` | `pages/SecurityCenter.tsx` | standalone |
| 19 | `/admin/communications` | `AdminCommunications` | `pages/AdminCommunications.tsx` | standalone |
| 20 | `/admin/infrastructure` | `AdminInfrastructure` | `pages/AdminInfrastructure.tsx` | standalone |
| 21 | `/admin/analytics` | `AdminAnalytics` | `pages/AdminAnalytics.tsx` | standalone |
| 22 | `/admin/advertising` | `AdminAdvertising` | `pages/AdminAdvertising.tsx` | standalone |
| 23 | `/admin/partnerships` | `AdminPartnerships` | `pages/AdminPartnerships.tsx` | standalone |
| 24 | `/admin/discovery` | `AdminDiscovery` | `pages/AdminDiscovery.tsx` | standalone |
| 25 | `/admin/performance` | `AdminPlatformPerformance` | `pages/AdminPlatformPerformance.tsx` | standalone |
| 26 | `/admin/users` | `UserManagement` | `pages/UserManagement.tsx` | standalone |
| 27 | `/admin/moderation` | `ContentModeration` | `pages/ContentModeration.tsx` | standalone |
| 28 | `/admin/reports` | `ReportsAppeals` | `pages/ReportsAppeals.tsx` | standalone |
| 29 | `/admin/coins` | `CoinTxMgmt` | `pages/CoinTxMgmt.tsx` | standalone |
| 30 | `/admin/payouts` | `PayoutMgmt` | `pages/PayoutMgmt.tsx` | standalone |
| 31 | `/admin/audit` | `AuditLog` | `pages/AuditLog.tsx` | standalone |
| 32 | `/admin/videos` | `VideoManagement` | `pages/VideoManagement.tsx` | standalone |
| 33 | `/admin/support` | `SupportCenter` | `pages/SupportCenter.tsx` | standalone |
| 34 | `/admin/procurement` | `ProcurementCenter` | `pages/ProcurementCenter.tsx` | standalone |
| 35 | `/admin/business-ops` | `BusinessOpsCenter` | `pages/BusinessOpsCenter.tsx` | standalone |
| 36 | `/admin/legal-ops` | `LegalOpsCenter` | `pages/LegalOpsCenter.tsx` | standalone |
| 37 | `/admin/hr` | `AdminHR` | `pages/AdminHR.tsx` | standalone |
| 38 | `/admin/release-ops` | `ReleaseOpsCenter` | `pages/ReleaseOpsCenter.tsx` | standalone |
| 39 | `/admin/sre` | `SreCenter` | `pages/SreCenter.tsx` | standalone |
| 40 | `/admin/ai-ops` | `AiOpsCenter` | `pages/AiOpsCenter.tsx` | standalone |
| 41 | `/admin/nepal-market` | `NepalMarketCenter` | `pages/NepalMarketCenter.tsx` | standalone |
| 42 | `/admin/finance` | `FinanceCenter` | `pages/FinanceCenter.tsx` | standalone |
| 43 | `/admin/governance` | `AdminGovernance` | `pages/AdminGovernance.tsx` | standalone |
| 44 | `/admin/database` | `DatabaseCenter` | `pages/DatabaseCenter.tsx` | standalone |
| 45 | `*` | → redirect `/dashboard` | `App.tsx` | — |

**Admin totals:** 45 route entries (43 pages + index redirect + catch-all); 42 distinct page components (AuditLogs reused for `/audit` and `/moderation`). All protected routes are wrapped by `RequireAdmin` (`services/adminAuthorization.ts` validates `staffPermissions`).

### 3.3 Verified route totals

| App | Route entries | Distinct page components |
|---|---|---|
| User | 51 | 44 |
| Admin | 45 | 42 |
| **Total** | **96** | **86** |

---

## 4. Complete page inventory

Status reflects **functional connectedness** (REAL / MIXED / MOCK / PLACEHOLDER) and **redesign readiness** (all `NOT STARTED` for redesign in this phase).

### 4.1 User pages

| Page | Route | Source | Functional state | Redesign status |
|---|---|---|---|---|
| Auth | `/auth` | `pages/Auth.tsx` | REAL (`/auth/*`) | NOT STARTED |
| Feed (For You) | `/` | `pages/Feed.tsx` | REAL (`/feed/for-you`) | NOT STARTED |
| Feed (Following) | `/following` | `pages/Feed.tsx` | REAL (`/feed/following`) | NOT STARTED |
| Following list | `/following/:id?` | `pages/FollowingList.tsx` | REAL | NOT STARTED |
| Explore | `/explore` | `pages/Explore.tsx` | REAL | NOT STARTED |
| LIVE discovery | `/live` | `features/live/pages/LiveDiscoveryPage.tsx` | REAL (Socket/WebRTC/HLS) | NOT STARTED |
| LIVE studio (desktop) | `/live/studio` | `features/live/pages/LiveCreatorStudioPage.tsx` | REAL (WHIP/MediaMTX) | NOT STARTED |
| LIVE quick start (mobile) | `/live/start` | `features/live/pages/LiveQuickStartPage.tsx` | REAL | NOT STARTED |
| LIVE room | `/live/:id` | `features/live/LiveParticipantRoom.tsx` → `pages/LiveRoomPage.tsx` | REAL | NOT STARTED |
| Search | `/search` | `pages/Search.tsx` | REAL | NOT STARTED |
| Create | `/create` | `pages/Create.tsx` | REAL (`/posts`, media, publish; IndexedDB) | NOT STARTED |
| Drafts | `/drafts` | `pages/Drafts.tsx` | REAL (`/users/me/drafts`) | NOT STARTED |
| Edit post (legacy) | `/upload/edit` | `pages/EditPost.tsx` | MOCK (localStorage; prototype) | NOT STARTED |
| Notifications | `/notifications` | `pages/Notifications.tsx` | REAL | NOT STARTED |
| Sound detail | `/sound/:id` | `pages/SoundDetail.tsx` | MIXED (catalog API; local favourites) | NOT STARTED |
| Messages | `/inbox` | `pages/Messages.tsx` | MIXED (REAL conversations; demo new-message list; 8s poll) | NOT STARTED |
| Message requests | `/inbox/requests` | `pages/MessageRequests.tsx` | MOCK (demo data, local state) | NOT STARTED |
| Profile | `/profile`, `/profile/:id` | `pages/Profile.tsx` | REAL | NOT STARTED |
| Edit profile | `/profile/edit` | `pages/EditProfile.tsx` | REAL (avatar preview only) | NOT STARTED |
| Saved | `/saved` | `pages/Saved.tsx` | MOCK (local state; depends on empty `videos`) | NOT STARTED |
| Followers | `/followers/:id?` | `pages/Followers.tsx` | REAL | NOT STARTED |
| Comments | `/post/:id` | `pages/Comments.tsx` | MOCK (seed data; zero API) | NOT STARTED |
| Video detail | `/watch/:id` | `pages/VideoDetail.tsx` | MIXED (REAL post/comments; empty `videos` export; no related) | NOT STARTED |
| Wallet | `/wallet` | `pages/Wallet.tsx` | REAL (`walletApi`) | NOT STARTED |
| Transactions | `/wallet/transactions` | `pages/TransactionHistory.tsx` | REAL | NOT STARTED |
| Recharge | `/wallet/recharge` | `pages/CoinRecharge.tsx` | REAL | NOT STARTED |
| Payment review | `/wallet/payment` | `pages/PaymentReview.tsx` | REAL (auto-pay not invoked — defect) | NOT STARTED |
| Payment result | `/wallet/payment/result` | `pages/PaymentResult.tsx` | REAL | NOT STARTED |
| Payment history | `/wallet/payment-history` | `pages/PaymentHistory.tsx` | REAL | NOT STARTED |
| Tx detail | `/wallet/tx/:id` | `pages/TxDetail.tsx` | REAL (`getReceipt` — verify export) | NOT STARTED |
| Gifts | `/gifts` | `pages/GiftCatalog.tsx` | REAL | NOT STARTED |
| Earnings | `/earnings` | `pages/Earnings.tsx` | MIXED (REAL summary; demo trend) | NOT STARTED |
| Payout history | `/earnings/payouts` | `pages/PayoutHistory.tsx` | MOCK (`mockPayouts`) | NOT STARTED |
| Withdrawal | `/earnings/withdraw` | `pages/Withdrawal.tsx` | MOCK (simulated) | NOT STARTED |
| Settings | `/settings` | `pages/Settings.tsx` | MIXED (account+privacy REAL; rest local) | NOT STARTED |
| Appearance settings | `/settings/appearance` | `pages/AppearanceSettings.tsx` | REAL (local persistence) | NOT STARTED |
| Page design settings | `/settings/appearance/pages` | `pages/PageDesignSettings.tsx` | REAL (local) | NOT STARTED |
| Blocked | `/settings/blocked` | `pages/Blocked.tsx` | MOCK (demo; unblock inert) | NOT STARTED |
| Report user | `/settings/report` | `pages/ReportUser.tsx` | PLACEHOLDER (`ReportDialog` not supported) | NOT STARTED |
| Guidelines / Terms | `/settings/guidelines`, `/terms` | `pages/Guidelines.tsx` | Static content | NOT STARTED |
| Privacy & security | `/settings/privacy`, `/privacy` | `pages/PrivacySecurity.tsx` | MOCK/placeholder (demo) | NOT STARTED |
| Security | `/settings/security` | `pages/Security.tsx` | MOCK/placeholder (demo) | NOT STARTED |
| Studio | `/studio` | `pages/Studio.tsx` | MIXED (earnings REAL; metrics demo) | NOT STARTED |
| Content analytics | `/studio/analytics` | `pages/ContentAnalytics.tsx` | MOCK (static) | NOT STARTED |
| Hashtag | `/hashtag/:tag` | `pages/Hashtag.tsx` | REAL | NOT STARTED |
| Help | `/help` | `pages/Help.tsx` | MOCK (static; report/ticket simulated) | NOT STARTED |

### 4.2 Admin pages

| Page | Route | Source | Functional state | Redesign status |
|---|---|---|---|---|
| Login | `/login` | `pages/Login.tsx` | REAL (`/auth/login`) | NOT STARTED |
| Dashboard | `/dashboard` | `pages/Dashboard.tsx` | PLACEHOLDER (8-line stub) | NOT STARTED |
| Users | `/users` | `pages/Users.tsx` | NOT VERIFIED (thin) | NOT STARTED |
| Gifts | `/gifts` | `pages/Gifts.tsx` | REAL (`/admin/catalog/*`) | NOT STARTED |
| Payments | `/payments` | `pages/Payments.tsx` | NOT VERIFIED | NOT STARTED |
| Finance | `/finance` | `pages/Finance.tsx` | NOT VERIFIED | NOT STARTED |
| Creator earnings | `/creator-earnings` | `pages/CreatorEarnings.tsx` | NOT VERIFIED | NOT STARTED |
| Withdrawals | `/withdrawals` | `pages/Withdrawals.tsx` | NOT VERIFIED | NOT STARTED |
| Reconciliation | `/reconciliation` | `pages/Reconciliation.tsx` | NOT VERIFIED | NOT STARTED |
| Audit logs | `/audit`, `/moderation` | `pages/AuditLogs.tsx` | NOT VERIFIED | NOT STARTED |
| Roles & permissions | `/roles-permissions` | `pages/RolesPermissions.tsx` | NOT VERIFIED | NOT STARTED |
| Settings | `/settings` | `pages/Settings.tsx` | NOT VERIFIED | NOT STARTED |
| Admin hub | `/admin` | `pages/Admin.tsx` | NOT VERIFIED | NOT STARTED |
| Search intelligence | `/admin/search-intelligence` | `pages/SearchIntelligence.tsx` | DEMO (centre template) | NOT STARTED |
| CRM | `/admin/crm` | `pages/CRMCenter.tsx` | DEMO | NOT STARTED |
| Security | `/admin/security` | `pages/SecurityCenter.tsx` | DEMO | NOT STARTED |
| Communications | `/admin/communications` | `pages/AdminCommunications.tsx` | DEMO | NOT STARTED |
| Infrastructure | `/admin/infrastructure` | `pages/AdminInfrastructure.tsx` | DEMO | NOT STARTED |
| Analytics & BI | `/admin/analytics` | `pages/AdminAnalytics.tsx` | DEMO (explicit "demo data") | NOT STARTED |
| Advertising | `/admin/advertising` | `pages/AdminAdvertising.tsx` | DEMO | NOT STARTED |
| Partnerships | `/admin/partnerships` | `pages/AdminPartnerships.tsx` | DEMO | NOT STARTED |
| Discovery | `/admin/discovery` | `pages/AdminDiscovery.tsx` | DEMO | NOT STARTED |
| Platform performance | `/admin/performance` | `pages/AdminPlatformPerformance.tsx` | DEMO | NOT STARTED |
| User management | `/admin/users` | `pages/UserManagement.tsx` | MOCK (`data/demo.ts`) | NOT STARTED |
| Content moderation | `/admin/moderation` | `pages/ContentModeration.tsx` | NOT VERIFIED | NOT STARTED |
| Reports & appeals | `/admin/reports` | `pages/ReportsAppeals.tsx` | DEMO | NOT STARTED |
| Coin tx mgmt | `/admin/coins` | `pages/CoinTxMgmt.tsx` | DEMO | NOT STARTED |
| Payout mgmt | `/admin/payouts` | `pages/PayoutMgmt.tsx` | DEMO | NOT STARTED |
| Audit log | `/admin/audit` | `pages/AuditLog.tsx` | DEMO | NOT STARTED |
| Video management | `/admin/videos` | `pages/VideoManagement.tsx` | MOCK (`data/demo.ts`) | NOT STARTED |
| Support | `/admin/support` | `pages/SupportCenter.tsx` | DEMO | NOT STARTED |
| Procurement | `/admin/procurement` | `pages/ProcurementCenter.tsx` | DEMO | NOT STARTED |
| Business ops | `/admin/business-ops` | `pages/BusinessOpsCenter.tsx` | DEMO | NOT STARTED |
| Legal ops | `/admin/legal-ops` | `pages/LegalOpsCenter.tsx` | DEMO | NOT STARTED |
| HR | `/admin/hr` | `pages/AdminHR.tsx` | DEMO | NOT STARTED |
| Release ops | `/admin/release-ops` | `pages/ReleaseOpsCenter.tsx` | DEMO | NOT STARTED |
| SRE | `/admin/sre` | `pages/SreCenter.tsx` | DEMO | NOT STARTED |
| AI ops | `/admin/ai-ops` | `pages/AiOpsCenter.tsx` | DEMO | NOT STARTED |
| Nepal market | `/admin/nepal-market` | `pages/NepalMarketCenter.tsx` | DEMO | NOT STARTED |
| Finance centre | `/admin/finance` | `pages/FinanceCenter.tsx` | DEMO | NOT STARTED |
| Governance | `/admin/governance` | `pages/AdminGovernance.tsx` | DEMO | NOT STARTED |
| Database | `/admin/database` | `pages/DatabaseCenter.tsx` | DEMO | NOT STARTED |

> **NOT VERIFIED** admin pages are those the audit did not open individually; they are marked honestly rather than assumed. `Users.tsx`, `Payments.tsx`, `Finance.tsx`, `CreatorEarnings.tsx`, `Withdrawals.tsx`, `Reconciliation.tsx`, `AuditLogs.tsx`, `RolesPermissions.tsx`, `Settings.tsx`, `Admin.tsx`, `ContentModeration.tsx` require per-file confirmation in Stage 0 completion.

---

## 5. Component inventory

### 5.1 User shared UI kit — `apps/user/src/components/ui.tsx` (39 exports)

`Avatar`, `Button`, `IconButton`, `VerifiedBadge`, `FollowButton`, `EmptyState`, `Skeleton`, `Toast`, `Dialog`, `Input`, `Textarea`, `Select`, `Checkbox`, `Radio`, `RadioGroup`, `Toggle`, `Tabs`, `Card`, `Surface`, `Badge`, `Spinner`, `Progress`, `Alert`, `Divider`, `Tooltip`, `Logo`, `SearchInput`, `StatCard`, `SectionHeader`, `SectionCard`, `FollowListItem`, `Dropdown`, `Table`, `TableHeader`, `TableBody`, `TableRow`, `TableHead`, `TableCell`, `Pagination`.

### 5.2 Admin shared UI kit — `apps/admin/src/components/ui.tsx` (near-duplicate, ~39 exports)

Same export set as user kit, with drift: `IconButton` `w-9 h-9` (user `w-11 h-11`); `Dialog` ignores `title` prop; `Toast` close button not a fixed-size hit target; `Button.onClick` typed `() => void` (user uses `ButtonHTMLAttributes`).

### 5.3 Social & layout components (user)

| Component | Source | Role |
|---|---|---|
| `SocialPage` | `components/social-ui.tsx` | Page shell (`max-w-5xl`, token bg) |
| `SocialHeader` | `components/social-ui.tsx` | Sticky glass header (hardcoded gradient inline) |
| `SocialTabs` | `components/social-ui.tsx` | Accessible tablist (hardcoded gradient indicator) |
| `SocialEmptyState` | `components/social-ui.tsx` | Artwork empty state |
| `SocialListLayout` / `SocialList` | `components/social/SocialList.tsx` | Follower/following list shell |
| `Shell` | `components/Shell.tsx` | App shell: sidebar + mobile bottom nav + more drawer + create sheet |
| `AuthModal` | `components/AuthModal.tsx` | Login/signup modal |
| `CreateSheet` | `components/CreateSheet.tsx` | Mobile create/Go-Live sheet (hardcoded hex) |
| `ThemeSelector` | `components/ThemeSelector.tsx` | Theme radiogroup |
| `ReportDialog` | `components/ReportDialog.tsx` | Placeholder report dialog |
| `ProfileActionMenu` | `components/profile/ProfileActionMenu.tsx` | Profile overflow menu |
| `SupportersPanel` | `components/SupportersPanel.tsx` | Creator supporters |
| `PageArt` (`PageHero`) | `components/PageArt.tsx` | Decorative page hero variants |
| `SpatialExperience` | `components/SpatialExperience.tsx` | Ambient 3D background |
| `ProtectedRoute` | `components/ProtectedRoute.tsx` | Auth gate |
| `FeedTabBar` | `components/FeedTabBar.tsx` | Feed For You/Following tabs |
| `GuestSignupInvitation` | `components/GuestSignupInvitation.tsx` | Guest CTA |

### 5.4 Discover components — `components/discover/`

`DiscoverVideoCard`, `DiscoveryCreatorCard`, `DiscoverCollections`, `DiscoverControls`, `discovery-data.ts` (normalisers + empty artwork).

### 5.5 Wallet components — `components/wallet/`

`WalletHeader` (+`QuickAction`,`ActivityStat`), `WalletBalanceCard` (+`AnimatedCounter`), `TransactionList`, `TransactionRow`, `WithdrawalSection`, `PackageCard` (+`PackageGrid`,`PaymentMethodCard`,`OrderSummary`), `PaymentProviderCard` (+`PaymentProviderRow`,`WalletActionButtons`), `StatusBadge`, `WalletSkeleton`, `WalletEmptyState`, `ToastProvider` (+`useToast`).

### 5.6 LIVE components — `features/live/components/`

`ParticipantTile`, `ParticipantStreamTile`, `ParticipantList`, `LiveVideoStage`, `LiveSocialActions`, `LiveLeaderboardPanel`, `LiveGoalBar`, `LiveGiftSheet`, `LayoutSelector`, `BattleDualPlayer`, `BattleChallenge` (+`BattleChallengeSheet`,`BattleInviteCard`), `AddGuestSheet` (+`GuestPicker`). Supporting: `LiveParticipantContext` + `liveParticipantReducer` (cap 16), `liveLayoutPreference`, `liveApi`, `useLiveSocket`, `useLiveSessions/useLiveSession`, `webrtc/*`, `styles/live-v1.css`.

### 5.7 Create workflow — `features/create/workflow/`

`CreateSessionProvider`, `CreateShell`, `CreateDialogs`, `CreateResultStage`, `model.ts`, `navigation.ts`, `lifecycle.ts`, `storage.ts` (IndexedDB). Stage components: `VideoRecorder`, `VideoEditor`, `PublishComposer`.

### 5.8 Icons

Custom icon set in `components/icons/` (user & admin) with `AppIcon`/`iconRegistry`/`iconSizes` (admin) — duotone-capable SVG icons. `lucide-react` used in a few files (ui kits, CreateSheet, LiveQuickStart, wallet components).

### 5.9 Component count summary

| Group | Count (source-listed) |
|---|---|
| User `ui.tsx` exports | 39 |
| Admin `ui.tsx` exports | ~39 (near-duplicate) |
| Social/layout (user) | ~17 |
| Discover | 5 |
| Wallet | ~12 |
| LIVE | ~12 + context/utils |
| Create workflow | ~11 |
| Admin icons/layout/misc | ~6 |
| **Distinct reusable components inventoried** | **≈ 130 (incl. duplicates across apps)** |

---

## 6. Current design system analysis

### 6.1 User app token system (`design-system/tokens.css`, `index.css`)

- **Namespace:** `--ds-*` source of truth, `--tint-*` element tints, shadcn-style aliases, Tailwind v4 `@theme inline` bridge (`bg-surface`, `text-fg-muted`, `border-line`, `rounded-pill`, `ease-spring`).
- **Themes:** `data-theme="light"` (default, blush `#FFF7F9`, accent `#E86A92`), `data-theme="dark"` (`#121212`, accent `#F23868`, cyan `#25F4EE`, violet `#B388FF`), `data-theme="pink"` (golden-rose `#FDF8F1`, accent `#C08A5E`).
- **Strengths:** comprehensive 3D elevation (`--ds-elevation-1..5`), inner highlights, button/card depth, focus rings, motion tokens, safe-area tokens, media tokens, per-page density (`--ds-density`, `--ds-space-*`).
- **Weakness vs vision:** default is **light**, not premium dark-neon; neon gradient is a token in dark (`--ds-gradient-primary`) but **hardcoded inline** in most components; three themes triple the QA surface.

### 6.2 Admin token system (`index.css`)

- **Namespace:** `--color-*` (brand `#F23868`, bg `#0B0C10`, surfaces, text, borders, radii, shadows) + glass/neon utility classes (`.glass-panel`, `.glass-card`, `.border-animated`, `.text-gradient`, `.glow-pink`, `.floating-card`, `.stat-card`, `.video-card`, `.badge-live`, etc.) + a `--ds-*`→admin bridge block.
- **Strengths:** rich glass/neon CSS vocabulary; `prefers-reduced-motion` handled.
- **Weakness:** entirely separate from user tokens; heavy always-on animations (`.ambient-glow` 20s rotate, `.text-gradient` infinite) risk performance; `AdminDashboardLayout` and `Login` use raw hex/slate, not tokens.

### 6.3 Typography

- Font: **Inter** (Google Fonts import in both `index.css`).
- User scale via `.tn-display/.tn-h1/.tn-h2/.tn-h3/.tn-body/.tn-body-sm/.tn-small` + `--ds-step-*` tokens; tabular nums helper `.tn-nums`.
- Admin uses ad-hoc `text-xs/sm/base/xl/2xl` + `.section-title/.page-title` classes; no consistent scale.

### 6.4 Spacing, radius, colour

- User spacing tokens `--ds-space-1..6`, `--ds-section-gap`, `--ds-card-pad`; radii `--ds-radius-sm..2xl` + `pill` + `tile`.
- Admin radii `--radius-sm..2xl`; spacing ad-hoc.
- Colour: user semantic tokens complete; admin semantic tokens complete but **provider colours and rarity colours are not tokenised**.

### 6.5 Effects

- Glassmorphism present in both (user `.glass*`, admin `.glass-*`).
- Neon glow via `--ds-shadow-glow` (user) / `--shadow-glow-pink` (admin).
- **Problem:** glow/gradient/3D effects are applied inconsistently and often via inline styles, causing duplication and theme drift.

### 6.6 Design-system verdict

| Dimension | User app | Admin app | Target |
|---|---|---|---|
| Token coverage | High (`--ds-*`) | Medium (`--color-*` + bridge) | Single unified `--ds-*` |
| Theme model | 3 themes | dark only | Dark-neon canonical + optional light |
| Component reuse | High | Duplicated kit | One shared kit |
| Hardcoded values | Medium | High | Near-zero |
| Motion discipline | Good (reduced-motion) | Heavy always-on | Reduced-motion-first |

---

## 7. Page-by-page UI/UX audit

Each entry: **A. Current layout · B. UX problems · C. Proposed redesign · D. Element upgrades**. Source-grounded; issues only where supported by code.

### 7.1 USER — Core navigation & feed

#### Feed (`/`, `/following`) — `pages/Feed.tsx`
- **A.** Full-bleed vertical pager; fixed gradient `FeedHeader` (`h-[calc(var(--ds-safe-top)+66px)]`) with centred `FeedTabBar`; desktop right action rail + prev/next chevrons + bottom media bar; mobile floating bottom action rail; decorative radial gradients.
- **B.** Inline style objects copy-pasted across ~6 action buttons; hardcoded `#F23868/#FF5C9E/#25F4EE/#B388FF/#FFD97A/#14101C` mixed with tokens; `✓`/`+` glyphs for follow state; `i.pravatar.cc` fallback avatars; desktop follow button absolutely overlaps video edge; caption hashtag buttons lack roles.
- **C.** Single `<video>` stage with tokenised overlay scrims; unified `VideoActionBar` component; neon like-burst as a shared effect; content-first spacing; keep dual desktop/mobile layouts but drive from tokens.
- **D.** Action rail → `VideoActionBar` (tokens); header → glass token header; follow glyph → `FollowButton`; avatars → local fallback; like animation → shared `LikeBurst`.

#### Explore (`/explore`) — `pages/Explore.tsx`
- **A.** `SocialPage`; search card; sort/media pills; sections (Live now, Trending sounds, Go LIVE CTA, Popular creators, Trending hashtags, Trending posts grid) + manual Load more.
- **B.** Hardcoded gradient badges/CTAs per section; inline-style pills; `Skeleton` uses hardcoded gradient; no infinite scroll; auth-gated search hint mismatch.
- **C.** Tokenised section headers via `SectionHeader`; shared `Pill`/`Chip`; `DiscoverVideoCard` grid with consistent aspect; infinite scroll or keep Load-more but tokenised.
- **D.** Section badge → token; selects → `Select`; skeleton → token shimmer.

#### Search (`/search`) — `pages/Search.tsx`
- **A.** `SocialPage` + `SocialHeader`; search form with debounced suggestions (combobox a11y); RecentSearches; `SocialTabs` (Top/Users/Videos/Hashtags/Sounds).
- **B.** `ResultSection` icon badge hardcoded gradient (duplicated pattern); arbitrary Top-tab slicing (4/6/6/3); "See all" only switches tab; auth required.
- **C.** Consistent result cards; dedicated "all results" view or full-tab parity; tokenised badges.
- **D.** Badge → token; recent-search chips → shared `Chip`.

#### Hashtag (`/hashtag/:tag`) — `pages/Hashtag.tsx`
- **A.** `SocialPage`; summary banner (gradient); tabs Recent/Popular; video grid; related hashtags; Load more.
- **B.** Banner gradient/shadow hardcoded; repair-pagination complexity; duplicated empty-state buttons.
- **C.** Tokenised summary banner component; standard pagination.
- **D.** Banner → `HashtagSummaryCard` tokenised.

#### Following / Followers lists — `pages/FollowingList.tsx`, `pages/Followers.tsx`
- **A.** `SocialListLayout`; rows with `FollowButton` + `ProfileActionMenu`; block dialog; toast.
- **B.** Asymmetric actions (Following has Share/Copy, Followers has "Remove follower (unavailable)"); `!important` overrides on `Button`; disabled "Report (unavailable)" shipped.
- **C.** Symmetric action set; remove dead items; tokenised toast.
- **D.** Follow button → token; toast → shared `Toast`.

#### Profile (`/profile`, `/profile/:id`) — `pages/Profile.tsx`
- **A.** Profile card (conic-gradient avatar ring), stats, action row, `SupportersPanel`, tabs (Videos/Favorites/Liked + Drafts), grid/list toggle, `EditProfileModal` embedded.
- **B.** Video-card markup duplicated 3–4×; `onMouseEnter` mutates `element.style.boxShadow` (React anti-pattern); pravatar/picsum fallbacks; two edit-profile flows; `/likes/:id` route unverified.
- **C.** Extract `ProfileVideoCard`; CSS hover classes; single edit flow; tokenised ring.
- **D.** Avatar ring → token gradient; cards → shared; inline style handlers → CSS.

#### Edit profile (`/profile/edit`) — `pages/EditProfile.tsx`
- **A.** Two-column form + sticky live preview; clean token usage.
- **B.** Repeated "photo uploads not saved" messaging; username field read-only; possible undefined `--ds-surface-elevated` in loader.
- **C.** Clarify avatar persistence; token loader.
- **D.** Field/Alert already tokenised — keep.

#### Video detail (`/watch/:id`) — `pages/VideoDetail.tsx`
- **A.** Player + info + creator + engagement + inline comments; "Up next" aside placeholder.
- **B.** **Defect:** `reportPost` ignores selected reason (always `inappropriate_content`); **data bug:** `savesCount: p.likesCount`, `sharesCount: p.commentsCount`; empty `videos` export; volume hidden on mobile; related videos placeholder.
- **C.** Fix mappings (separate defect ticket, not redesign); tokenised engagement bar; related-videos wired or hidden.
- **D.** Engagement buttons → tokens; player controls consistent.

#### Comments (`/post/:id`) — `pages/Comments.tsx`
- **A.** Video context card; sort chips; composer; threaded comments; report/delete dialogs.
- **B.** **Fully mock** (seed data, zero API); fake 400ms loading; "prototype" language leaks; duplicated `BadgeCheckIcon`.
- **C.** Wire to real `/posts/:id/comments` (functional, separate); tokenised UI.
- **D.** Composer/rows → tokens; remove prototype copy.

#### Sound detail (`/sound/:id`) — `pages/SoundDetail.tsx`
- **A.** `SocialPage`; audio player; artwork; position slider; related sounds; Use-this-sound.
- **B.** Fetches 50 tracks then client-filters (no detail endpoint); favourites localStorage-only; `bg-[#111827]` literals.
- **C.** Tokenised artwork; server favourites (functional).
- **D.** Artwork → token surface.

#### Saved (`/saved`) — `pages/Saved.tsx`
- **A.** Sidebar collections + main grid/list; PageHero; dialogs.
- **B.** **Fully mock**; depends on empty `videos`; white/10 literals on dark; 5-button hover overlay.
- **C.** Wire to real saved API (functional); tokenised chips.
- **D.** Chips/overlays → tokens.

### 7.2 USER — Communication & financial

#### Notifications — `pages/Notifications.tsx`
- **A.** `SocialPage` + header (mark-all-read/settings) + `SocialTabs` + list.
- **B.** Hardcoded `#F23868/#25F4EE/#34D399/#FFD97A` in 5+ places; inline gradient follow-back; pravatar fallback.
- **C.** Tokenised type icons; shared follow-back button.
- **D.** Icons/dot → tokens.

#### Messages — `pages/Messages.tsx`
- **A.** Split view (conversation list + thread); composer; dialogs.
- **B.** Extensive hardcoded gradients/hex; demo new-message list; 8s polling (no backoff); `conv.user.id` vs username nav bug.
- **C.** Tokenised bubbles; real user search (functional); WebSocket/SSE (functional).
- **D.** Bubbles/buttons → tokens.

#### Message requests — `pages/MessageRequests.tsx`
- **A.** `PageHero` + request list (Accept/Decline/Block).
- **B.** **Mock**, no API, no loading/error.
- **C.** Wire to real endpoints (functional).
- **D.** Tokenised rows.

#### Wallet — `pages/Wallet.tsx`
- **A.** Balance hero + 2-col grid (buy coins, activity, providers, earnings, safety).
- **B.** 20+ hardcoded gradients/hex; local `PackageCard`/`TransactionRow` duplicate `components/wallet`; untyped `creatorSummary`.
- **C.** Use shared wallet components; tokenise; extract background orbs.
- **D.** Cards/rows → shared + tokens.

#### Transactions / Tx detail / Payment history — `pages/TransactionHistory.tsx`, `TxDetail.tsx`, `PaymentHistory.tsx`
- **A.** Hero + summary + filters + infinite list/table; detail card.
- **B.** Duplicated `StatusChip`/`typeMeta`/`TxSkeleton`; window-scroll infinite scroll; `TxDetail` `any` + verify `getReceipt` export.
- **C.** Shared hooks/components; typed models.
- **D.** Tables/rows → tokens.

#### Recharge / Payment review / Result — `pages/CoinRecharge.tsx`, `PaymentReview.tsx`, `PaymentResult.tsx`
- **A.** Package grid + provider cards + sticky order summary; review; result.
- **B.** Hardcoded Khalti/eSewa colours; local cards duplicate shared; **PaymentReview `pay()` never auto-invoked (defect)**.
- **C.** Tokenise provider colours; shared cards; fix auto-pay (defect ticket).
- **D.** Provider cards → tokens.

#### Gifts — `pages/GiftCatalog.tsx`
- **A.** Sticky header + catalogue + details/activity.
- **B.** Rarity colours use Tailwind `sky/violet/amber-400`; `glass-panel` undefined dependency.
- **C.** Tokenise rarity; define glass utility.
- **D.** Rarity badges → tokens.

#### Earnings / Payouts / Withdrawal — `pages/Earnings.tsx`, `PayoutHistory.tsx`, `Withdrawal.tsx`
- **A.** Stats + sources + activity; payout table + filters + detail; withdrawal form + review.
- **B.** Earnings demo trend; **Payouts & Withdrawal fully mock**; global CSS classes (`wallet-page`, `wallet-premium-card`); hardcoded balances.
- **C.** Wire to real APIs (functional); tokenise; remove demo disclaimers when ready.
- **D.** Cards/tables → tokens.

### 7.3 USER — Create, LIVE, Settings

#### Create / Drafts / EditPost — `pages/Create.tsx`, `Drafts.tsx`, `EditPost.tsx`
- **A.** Create: 5-stage state machine (source→editor→preview→details→result) with IndexedDB; Drafts: library; EditPost: legacy 2-col prototype.
- **B.** Create uses `--create-*` tokens (hardcoded `#0B0C10/#F23868` in CSS); EditPost **mock**, `object-${fit}` dynamic class broken, pravatar, prototype copy.
- **C.** Tokenise create CSS; reconcile/deprecate EditPost.
- **D.** Stage chrome/buttons → tokens.

#### LIVE discovery / studio / quick-start / room — `features/live/**`
- **A.** Discovery dual layout (desktop grid / mobile snap feed); Studio (preview + settings, real WHIP); Quick Start (staged); Room (stage + chat rail, 2/4/6/9/16 layouts, gifts, battles, moderation).
- **B.** Skeleton aspect ≠ card aspect (layout shift); invalid `transparent/55` class; mobile truncates categories to 8; dead `mobileChatOpen`/`spotlightPid`; host/guest capacity-count mismatch; no replay/ending summary; heavy inline battle hex; 768 vs 1024 breakpoint mismatch.
- **C.** Fix skeleton ratio/class (P0); unify capacity semantics; tokenise battle hex; add replay/ended summary (planned); surface studio diagnostics.
- **D.** Cards/tiles/rails → `--lv-*` tokens (already partly), remove dead modes.

#### Settings / Appearance / Page design — `pages/Settings.tsx`, `AppearanceSettings.tsx`, `PageDesignSettings.tsx`
- **A.** Settings: purpose-built mobile accordion + desktop sidebar; Appearance: theme + colour customiser; Page design: per-page radius/density.
- **B.** Theme naming inconsistency ("Golden Rose" vs "Pink"); panel styling differs (`panel3d` vs `surface`/`--tint-*`) between sibling pages; large single file.
- **C.** Unify labels + panel styling; split modules.
- **D.** Panels → one tokenised surface.

#### Blocked / Report / Guidelines / Privacy / Security / Help — corresponding `pages/*.tsx`
- **A.** Simple card/hero layouts.
- **B.** **Mock/placeholder**: Blocked (inert unblock), ReportUser (unsupported), PrivacySecurity & Security (demo), Help (simulated report/ticket); duplicate `md:p-3 md:p-4` classes; inline toggle instead of shared `Toggle`.
- **C.** Wire or clearly label (functional); dedupe padding; shared `Toggle`.
- **D.** Rows/inputs → tokens.

#### Auth — `pages/Auth.tsx`
- **A.** `AuthLayout` with mode via `?mode=`; real forms.
- **B.** `<a href>` full reload for terms/privacy.
- **C.** Use `Link`.
- **D.** Already tokenised.

### 7.4 ADMIN

#### AdminDashboardLayout — `layouts/AdminDashboardLayout.tsx`
- **A.** `flex min-h-screen bg-slate-900`; `aside w-64 bg-slate-800`; header `bg-slate-800`; `main p-4`.
- **B.** **Bypasses design tokens entirely** (raw slate); no mobile nav; no active neon state; no user menu; minimal.
- **C.** Rebuild with `--ds-*` tokens: glass sidebar, neon active pill, collapse, mobile drawer, top bar with admin identity/logout; content max-width + padding scale.
- **D.** Sidebar/header/nav → tokens; active → neon indicator.

#### Login — `pages/Login.tsx`
- **A.** Polished two-column hero + glass form; real `/auth/login`.
- **B.** Hardcoded hex (`#0B0C10/#F23868/#FF8CAB/#8B7CFF/#14161C`); always-on ambient.
- **C.** Tokenise; keep layout; respect reduced-motion.
- **D.** Inputs/button → tokens.

#### Dashboard — `pages/Dashboard.tsx`
- **A.** 8-line stub (`h1` + `p`).
- **B.** No content, no tokens, no data.
- **C.** Build real overview: stat cards, charts, recent activity (functional data or clearly-labelled demo).
- **D.** StatCard/SectionCard → shared kit.

#### Centre template (30 pages) — e.g. `AdminAnalytics.tsx`
- **A.** Back → `/admin`; gradient `tn-display` title; period pills; `Tabs`; metric cards (`bg-[var(--ds-surface)]`); CSS bar charts; explicit "demo data" note.
- **B.** All demo values; `barChart` inline; duplicated `metric()` per page; no loading/empty/error; two tabs/period local only.
- **C.** Shared `AdminCentreShell` + `MetricCard` + `ChartCard`; tokenised; wire real endpoints where available, else keep labelled demo.
- **D.** Metric/chart/tabs → shared + tokens.

#### Users/UserManagement, VideoManagement — `pages/Users.tsx`, `UserManagement.tsx`, `VideoManagement.tsx`
- **A.** Management tables/grids.
- **B.** `UserManagement`/`VideoManagement` use `data/demo.ts` mock; `Users.tsx` thin/NOT VERIFIED; two overlapping user pages.
- **C.** Consolidate to one tokenised management page; wire real admin endpoints.
- **D.** Tables/filters → shared kit.

---

## 8. Element-by-element upgrade recommendations

| Element | Current condition | Proposed improvement | Priority |
|---|---|---|---|
| App background | User default light blush; admin `#0B0C10` | Canonical premium dark `#08090D` with `#10121A` secondary | P1 |
| Sidebar (user) | Token-based, gradient active, collapse | Refine to neon active rail + glass; keep collapse | P2 |
| Sidebar (admin) | Raw `bg-slate-800` | Rebuild with tokens + neon active + mobile drawer | P0 |
| Header (user `SocialHeader`) | Inline gradient/box-shadow | Token glass header component | P2 |
| Header (admin layout) | `bg-slate-800` | Token glass top bar with identity/logout | P0 |
| Buttons | `Button` variants tokenised but gradients inline elsewhere | Single `Button` + `variant` tokens; remove inline gradients | P1 |
| Cards | `Card`/`panel3d`/`.glass-card` mixed | One `Card`/`Surface` with token depth | P1 |
| Inputs | `Input`/`SearchInput` tokenised | Keep; add token focus/validation (already good) | P2 |
| Selects / pills | Inline styles in Explore | Shared `Select`/`Chip` tokens | P2 |
| Tabs | `Tabs` + `SocialTabs` (gradient inline) | Token indicator | P2 |
| Badges / rarity | Tailwind `sky/violet/amber` | Token rarity + semantic badges | P2 |
| Modals / Drawers | `Dialog` (admin ignores title) | Fix admin `Dialog`; token scrim | P1 |
| Toasts | `Toast` + `ToastProvider` (`--color-*`) | Unify on `--ds-*` | P2 |
| Icons | Custom set + lucide mix | Standardise on custom set; token colours | P2 |
| Avatars | pravatar/picsum fallbacks | Local generated fallback | P2 |
| Media controls | Per-page custom | Shared `VideoControls` | P2 |
| Skeletons | Hardcoded gradients (Explore/Wallet) | Token shimmer | P2 |
| Empty states | `EmptyState` + `SocialEmptyState` + art | Consolidate + token art | P2 |
| LIVE tiles/rails | `--lv-*` + inline hex | Token battle hex; unify capacity | P1 |
| Provider colours | Hardcoded Khalti/eSewa | `--ds-provider-*` tokens | P2 |
| 3D/ambient | Always-on animations | Reduced-motion-first, token-driven | P2 |

---

## 9. Proposed Neon design system

> Reconciles the proposed brief tokens with the existing `--ds-*` system. **Recommendation:** make dark the canonical premium theme, keep light/pink as optional, and add neon/motion tokens. All values below extend — not replace — `--ds-*`.

### 9.1 Colour tokens (canonical dark-neon)

| Token | Value | Notes |
|---|---|---|
| `--ds-bg` | `#08090D` | Primary background (was `#121212`) |
| `--ds-bg-secondary` | `#10121A` | Secondary background |
| `--ds-card` | `#171A24` | Card background |
| `--ds-surface-elevated` | `#1E2230` | Elevated surface |
| `--ds-accent` (neon pink) | `#F23868` | Primary neon |
| `--ds-accent-2` (cyan) | `#00E5FF` | Secondary neon (was `#25F4EE`) |
| `--ds-accent-violet` | `#A855F7` | Purple (was `#B388FF`) |
| `--ds-accent-magenta` | `#FF4FD8` | Magenta |
| `--ds-text-primary` | `#F8F8FC` | Primary text |
| `--ds-text-secondary` | `#9295A5` | Secondary text |
| `--ds-border` | `rgba(255,255,255,0.08)` | Border |
| `--ds-success` | `#2BD9A8` | Success |
| `--ds-warning` | `#F5B942` | Warning |
| `--ds-error` | `#FF4D5E` | Error |
| `--ds-info` | `#38BDF8` | Info |
| `--ds-gradient-primary` | `linear-gradient(135deg,#F23868 0%,#FF4FD8 55%,#A855F7 100%)` | **Tokenise the repeated inline gradient** |
| `--ds-gradient-text` | `linear-gradient(135deg,#F8F8FC 0%,#F23868 45%,#A855F7 100%)` | Gradient text |
| `--ds-provider-khalti` | `#6C5CE7` | Provider |
| `--ds-provider-esewa` | `#1ABC9C` | Provider |
| `--ds-rarity-rare/epic/legendary/exclusive` | cyan/violet/amber/pink | Gift rarity |

### 9.2 Typography

| Role | Token | Size (desktop → mobile) | Weight |
|---|---|---|---|
| Display | `--ds-step-display` | 48 → 32 | 800 |
| H1 | `--ds-step-h1` | 32 → 24 | 700 |
| H2 | `--ds-step-h2` | 24 → 20 | 600 |
| H3 | `--ds-step-h3` | 18 → 16 | 600 |
| Body | `--ds-step-body` | 15 → 14 | 400 |
| Body-sm | `--ds-step-body-sm` | 13 → 12 | 400 |
| Small/label | `--ds-step-small` | 11 → 10 | 500 |
| Numbers | `.tn-nums` | tabular-nums | — |

### 9.3 Spacing scale

`4 · 8 · 12 · 16 · 24 · 32 · 48 · 64` px → `--ds-space-1..8`; section gap 28; card pad 18; page max-width 1200.

### 9.4 Radius

`sm 6 · md 10 · lg 14 · xl 20 · 2xl 28 · pill 9999 · tile 10` (keep existing `--ds-radius-*`).

### 9.5 Component standards

- **Primary button:** gradient token, depth shadow, hover lift, focus ring.
- **Secondary/ghost/outline/glass/danger:** token variants (fix admin drift).
- **Input/Textarea/Select:** token bg/border/focus; error/success states.
- **Card/Surface:** one depth model (`--ds-card-depth-*`).
- **Modal/Drawer:** token scrim (`--ds-overlay-strong`), slide-up, focus trap.
- **Toast:** `--ds-*` only (fix `ToastProvider`).
- **Skeleton:** token shimmer.
- **Empty/Error:** `EmptyState` + `Alert` tokens.
- **Video controls:** shared `VideoControls` (play/mute/seek/rate/fullscreen).

### 9.6 Effects

- **Neon glow:** restrained (`--ds-shadow-glow`), active/hover only.
- **Glassmorphism:** controlled (header, modals, sheets) — not on every card.
- **Gradients:** token-only, no random per-page gradients.
- **Motion:** `--ds-motion-*`, reduced-motion-first; remove always-on admin ambient loops.

---

## 10. Responsive design recommendations

Breakpoints: mobile 320–480 · large mobile 481–767 · tablet 768–1023 · laptop 1024–1439 · desktop 1440–1919 · large desktop ≥1920.

| Area | Current issue | Recommendation |
|---|---|---|
| Feed | Desktop rail overlaps video edge | Constrain rail within stage; token spacing |
| Explore/Hashtag grids | 2→5 cols; hardcoded card sizes | Consistent `aspect` + token gaps; unify skeleton ratio |
| Profile | Duplicated card markup; inline hover | `ProfileVideoCard` responsive grid/list |
| Wallet | 20+ inline styles; local cards | Shared responsive cards; token orbs |
| Messages | 8s poll; split breakpoints | Token split; WebSocket; tablet drawer |
| LIVE discovery | Skeleton `aspect-video` vs card `4/5` (shift) | Match aspect (P0) |
| LIVE room | Two big-screen breakpoints (`lg` vs `max-lg`) | One breakpoint system |
| Settings | Purpose-built mobile/desktop (good) | Keep; tokenise |
| Admin layout | No mobile nav; fixed `w-64` | Collapsible + mobile drawer |
| Admin centres | `grid-cols-2 md:grid-cols-4` | Add `sm`/`xl` steps; token |
| ContentAnalytics | 1-col mobile (4 tall cards) | `grid-cols-2 md:grid-cols-4` |
| Global | Horizontal overflow risk from fixed widths | Audit `w-[…]`, `min-w`, tables `overflow-x-auto` |

---

## 11. Accessibility audit

| Concern | Finding | Recommendation |
|---|---|---|
| Contrast | `white/10`–`white/15` literals on dark (Saved selects); `#9295A5` on `#08090D` borderline | Token + verify ≥4.5:1 |
| Focus visibility | Global `:focus-visible` outline present (good) | Keep; token ring |
| Keyboard | Tabs/combobox/menu implement arrows (good); admin `Tabs` lacks arrow nav | Add roving tabindex to admin `Tabs` |
| Labels | Inputs use `useId` + `aria-*` (good); some icon-only rail buttons need labels | Audit LIVE/Feed rails |
| Touch targets | User `IconButton` 44px (good); admin 36px; toast close tiny | ≥44px |
| Reduced motion | User + admin CSS handle it; `SpatialExperience` respects it | Keep; remove always-on loops |
| Screen reader | `aria-live` toasts/alerts good; decorative `SpatialExperience` `aria-hidden` | Keep |
| Media | `<video>` no captions track noted | Add captions where available |

---

## 12. Performance considerations & visual evidence

### 12.1 Performance
- **CSS duplication:** two UI kits + inline styles inflate CSS; consolidate.
- **Always-on animations:** admin `.ambient-glow`/`.text-gradient` infinite loops → gate behind reduced-motion / remove.
- **Backdrop-filter:** heavy glass on many cards → limit to chrome/modals.
- **DOM complexity:** duplicated card markup (Profile) → componentise.
- **Video:** HLS/WebRTC already efficient; do not add effects that recolour/blend media.
- **Bundle:** `lucide-react` + custom icons both bundled → standardise.
- **Lists:** window-scroll infinite scroll (Wallet) → `IntersectionObserver`/virtualisation.
- **Data:** client-side filtering (SoundDetail 50 tracks) → server endpoints.

### 12.2 Visual evidence
- **No browser/runtime inspection was performed in this phase.** No new screenshots were captured.
- A `.screenshots/` directory exists at repo root and `docs/design/` contains prior design assets, but these were **not** produced or verified by this audit.
- All pages in §7 are **source-reviewed**, not visually inspected. Pages marked `NOT VERIFIED` (admin) were not opened at all.
- **Action (Stage 0/13):** run `npm run dev:user` / `dev:admin`, capture screenshots at the six breakpoints into `docs/design/screenshots/`, and record viewport dimensions.

---

## 13. Prioritized issue register

Priority: **P0** critical usability/visual defect · **P1** major page/global · **P2** component-level · **P3** micro/decorative. Risk: L/M/H. Complexity: S/M/L.

| ID | Issue | Scope | Priority | Risk | Complexity | Status |
|---|---|---|---|---|---|---|
| D-01 | Two disjoint token systems (user `--ds-*` vs admin `--color-*`) | Shared | P1 | M | L | NOT STARTED |
| D-02 | Duplicated UI kit (`ui.tsx` ×2) with drift | Shared | P1 | M | M | NOT STARTED |
| D-03 | Admin layout raw `bg-slate-*`, no tokens/mobile nav | Admin | P0 | M | M | NOT STARTED |
| D-04 | Neon gradient hardcoded inline 15+ files | Shared | P1 | L | M | NOT STARTED |
| D-05 | Default theme is light, not premium dark | User | P1 | M | S | NOT STARTED |
| D-06 | Provider colours (Khalti/eSewa) hardcoded | User | P2 | L | S | NOT STARTED |
| D-07 | Rarity colours use Tailwind palette | User | P2 | L | S | NOT STARTED |
| D-08 | `SocialHeader`/`SocialTabs` inline gradient | User | P2 | L | S | NOT STARTED |
| D-09 | Explore/Hashtag/Wallet hardcoded section styles | User | P2 | L | M | NOT STARTED |
| D-10 | `ToastProvider` uses `--color-*` not `--ds-*` | User | P2 | L | S | NOT STARTED |
| D-11 | Admin `Dialog` ignores `title`; `IconButton` 36px | Admin | P2 | L | S | NOT STARTED |
| D-12 | Admin `Tabs` lacks keyboard arrow nav | Admin | P2 | L | S | NOT STARTED |
| D-13 | LIVE skeleton aspect ≠ card aspect (shift) | User | P0 | L | S | NOT STARTED |
| D-14 | LIVE invalid `transparent/55` class | User | P0 | L | S | NOT STARTED |
| D-15 | LIVE host/guest capacity-count mismatch | User | P1 | M | S | NOT STARTED |
| D-16 | LIVE dead `mobileChatOpen`/`spotlightPid` | User | P2 | L | S | NOT STARTED |
| D-17 | LIVE no replay/ending summary | User | P2 | M | M | NOT STARTED |
| D-18 | LIVE breakpoint mismatch 768 vs 1024 | User | P2 | L | S | NOT STARTED |
| D-19 | Studio diagnostics collected but `void`-suppressed | User | P3 | L | S | NOT STARTED |
| F-01 | `PaymentReview.pay()` never auto-invoked | User | P1 | M | S | NOT STARTED |
| F-02 | `VideoDetail` count mapping bug + empty `videos` export | User | P1 | M | S | NOT STARTED |
| F-03 | `VideoDetail.reportPost` ignores reason | User | P2 | L | S | NOT STARTED |
| F-04 | `EditPost` `object-${fit}` dynamic class broken | User | P2 | L | S | NOT STARTED |
| F-05 | `TxDetail` `getReceipt` export unverified | User | P2 | M | S | NOT STARTED |
| M-01 | Comments fully mock (zero API) | User | P1 | M | M | NOT STARTED |
| M-02 | Saved fully mock (empty `videos`) | User | P1 | M | M | NOT STARTED |
| M-03 | MessageRequests mock | User | P2 | L | S | NOT STARTED |
| M-04 | PayoutHistory mock | User | P2 | L | M | NOT STARTED |
| M-05 | Withdrawal simulated | User | P2 | M | M | NOT STARTED |
| M-06 | Blocked/Report/Privacy/Security/Help mock/placeholder | User | P2 | L | M | NOT STARTED |
| M-07 | Messages 8s poll + demo new-message list | User | P2 | M | M | NOT STARTED |
| M-08 | Admin centres demo data | Admin | P2 | L | M | NOT STARTED |
| M-09 | Admin Dashboard 8-line stub | Admin | P1 | L | M | NOT STARTED |
| M-10 | Overlapping admin user pages (Users vs UserManagement) | Admin | P2 | M | S | NOT STARTED |
| R-01 | Duplicate `md:p-3 md:p-4` classes (4 pages) | User | P3 | L | S | NOT STARTED |
| R-02 | Theme label inconsistency (Golden Rose vs Pink) | User | P3 | L | S | NOT STARTED |
| R-03 | Panel styling differs between appearance pages | User | P3 | L | S | NOT STARTED |
| R-04 | pravatar/picsum external fallbacks | User | P3 | L | S | NOT STARTED |
| R-05 | `<a href>` reload in Auth links | User | P3 | L | S | NOT STARTED |
| A-01 | `white/10` contrast risk (Saved) | User | P2 | M | S | NOT STARTED |
| A-02 | Touch targets <44px (admin) | Admin | P2 | L | S | NOT STARTED |

**Counts:** 40 register entries — P0: 3 · P1: 8 · P2: 22 · P3: 7 (functional F-*, mock M-*, responsive R-*, a11y A-* grouped within).

---

## 14. Complete implementation roadmap

> Each stage lists scope, pages, components, source refs, objectives, tasks, dependencies, regression risks, acceptance, verification. All statuses `NOT STARTED`.

### Stage 0 — Repository discovery & UI/UX audit
- **Scope:** finish opening `NOT VERIFIED` admin pages; capture screenshots at 6 breakpoints.
- **Pages:** admin `Users/Payments/Finance/CreatorEarnings/Withdrawals/Reconciliation/AuditLogs/RolesPermissions/Settings/Admin/ContentModeration`.
- **Components:** all.
- **Source refs:** `apps/admin/src/pages/*`.
- **Objectives:** 100% verified inventory + visual evidence.
- **Tasks:** `[ ]` open each NOT VERIFIED page `[ ]` capture screenshots `[ ]` record viewports.
- **Dependencies:** none.
- **Regression risks:** none (read-only).
- **Acceptance:** no `NOT VERIFIED` remains; screenshots saved.
- **Verification:** checklist §17.

### Stage 1 — Global design tokens & design system
- **Scope:** unify `--ds-*`; add neon/motion/radius/provider/rarity tokens; de-duplicate UI kit; make dark canonical.
- **Pages:** global.
- **Components:** `ui.tsx` (both), `social-ui.tsx`, `ToastProvider`.
- **Source refs:** `design-system/tokens.css`, `design-system/base.css`, `index.css` (both), `components/ui.tsx`.
- **Objectives:** one token source; one UI kit; dark-neon default.
- **Tasks:** `[ ]` merge tokens `[ ]` add `--ds-gradient-primary` etc. `[ ]` replace inline gradients `[ ]` unify `IconButton`/`Dialog`/`Tabs` `[ ]` fix `ToastProvider`.
- **Dependencies:** Stage 0.
- **Regression risks:** theme regressions (M).
- **Acceptance:** no hardcoded brand hex in shared kit; both apps import same tokens.
- **Verification:** visual diff light/dark/pink; grep for hex.

### Stage 2 — App shell, sidebar, header, navigation
- **Scope:** user `Shell` refine; admin layout rebuild.
- **Pages:** all (shell).
- **Components:** `Shell`, `AdminDashboardLayout`, `SocialHeader`, `FeedTabBar`.
- **Source refs:** `components/Shell.tsx`, `layouts/AdminDashboardLayout.tsx`.
- **Objectives:** consistent neon nav, mobile drawer, admin identity.
- **Tasks:** `[ ]` tokenise `SocialHeader` `[ ]` rebuild admin shell `[ ]` mobile nav parity.
- **Dependencies:** Stage 1.
- **Regression risks:** navigation/guards (M).
- **Acceptance:** nav works all breakpoints; `RequireAdmin` intact.
- **Verification:** click-through all routes.

### Stage 3 — Home, Following, Explore, Discover
- **Pages:** Feed, FollowingList, Explore, Hashtag.
- **Components:** `FeedTabBar`, `DiscoverVideoCard`, `SectionHeader`, `Chip`.
- **Source refs:** `pages/Feed.tsx`, `Explore.tsx`, `Hashtag.tsx`, `FollowingList.tsx`.
- **Objectives:** tokenised sections, consistent cards, infinite scroll.
- **Tasks:** `[ ]` tokenise `[ ]` shared cards `[ ]` fix Explore skeleton.
- **Dependencies:** Stage 1–2. **Risks:** feed perf (M).
- **Acceptance:** no inline gradients; grids consistent.
- **Verification:** visual + no console errors.

### Stage 4 — Video feed & player experience
- **Pages:** Feed (video), VideoDetail, Comments (UI), SoundDetail.
- **Components:** `VideoActionBar`, `VideoControls` (new shared), `LikeBurst`.
- **Source refs:** `pages/Feed.tsx`, `VideoDetail.tsx`, `Comments.tsx`, `SoundDetail.tsx`.
- **Objectives:** unified player controls, token overlays.
- **Tasks:** `[ ]` extract controls `[ ]` tokenise `[ ]` fix D-13/D-14 (LIVE skeleton in Stage 9 too).
- **Dependencies:** Stage 1. **Risks:** playback (M).
- **Acceptance:** controls consistent; no playback regression.
- **Verification:** play/pause/seek/rate/fullscreen.

### Stage 5 — Profiles & creator experience
- **Pages:** Profile, EditProfile, Followers, FollowingList.
- **Components:** `ProfileVideoCard`, `ProfileActionMenu`, `SupportersPanel`.
- **Source refs:** `pages/Profile.tsx`, `EditProfile.tsx`.
- **Objectives:** dedupe cards, CSS hover, token ring.
- **Tasks:** `[ ]` extract card `[ ]` remove inline style handlers.
- **Dependencies:** Stage 1. **Risks:** profile data (M).
- **Acceptance:** single card component; no direct style mutation.
- **Verification:** grid/list/tabs.

### Stage 6 — Search, notifications, messaging
- **Pages:** Search, Notifications, Messages, MessageRequests.
- **Components:** `ResultSection`, `SocialTabs`, message bubbles.
- **Source refs:** `pages/Search.tsx`, `Notifications.tsx`, `Messages.tsx`.
- **Objectives:** tokenise; real user search (functional).
- **Tasks:** `[ ]` tokenise `[ ]` fix conv nav bug.
- **Dependencies:** Stage 1. **Risks:** realtime (M).
- **Acceptance:** tokenised; no `conv.user.id` nav bug.
- **Verification:** send/receive.

### Stage 7 — Upload & publishing
- **Pages:** Create, Drafts, EditPost (deprecate).
- **Components:** workflow stages, `CreateShell`.
- **Source refs:** `pages/Create.tsx`, `features/create/workflow/*`, `styles/create-workflow.css`.
- **Objectives:** tokenise create CSS; reconcile EditPost.
- **Tasks:** `[ ]` tokenise `[ ]` fix `object-${fit}` or deprecate.
- **Dependencies:** Stage 1. **Risks:** upload flow (H).
- **Acceptance:** publish works; no prototype UI.
- **Verification:** end-to-end upload.

### Stage 8 — Wallet, earnings, gifts, withdrawals
- **Pages:** Wallet, TransactionHistory, TxDetail, CoinRecharge, PaymentReview/Result/History, Gifts, Earnings, Payouts, Withdrawal.
- **Components:** shared wallet set, `StatusBadge`, `PackageCard`.
- **Source refs:** `pages/Wallet*.tsx`, `components/wallet/*`.
- **Objectives:** shared components, tokenise provider/rarity, fix F-01/F-05.
- **Tasks:** `[ ]` dedupe `[ ]` tokenise `[ ]` fix auto-pay.
- **Dependencies:** Stage 1. **Risks:** money flow (H).
- **Acceptance:** payment works; no duplicate cards.
- **Verification:** test purchase (sandbox).

### Stage 9 — LIVE system & multi-guest
- **Pages:** LiveDiscovery, Studio, QuickStart, Room.
- **Components:** LIVE set, `LiveVideoStage`, `LayoutSelector`.
- **Source refs:** `features/live/**`, `styles/live-v1.css`.
- **Objectives:** fix P0 skeleton/class, capacity semantics, tokenise battle hex, replay (planned).
- **Tasks:** `[ ]` D-13 `[ ]` D-14 `[ ]` D-15 `[ ]` tokenise.
- **Dependencies:** Stage 1. **Risks:** LIVE lifecycle (H).
- **Acceptance:** 16-participant layout stable; no shift.
- **Verification:** 2/4/6/9/16 layouts.

### Stage 10 — Gaming interfaces
- **Scope:** inspect for gaming pages (none confirmed in routes; battles are LIVE). Mark `NOT VERIFIED`/none.
- **Tasks:** `[ ]` confirm absence/presence.
- **Dependencies:** Stage 9. **Risks:** none.

### Stage 11 — Settings & account management
- **Pages:** Settings, Appearance, PageDesign, Blocked, Report, Guidelines, Privacy, Security, Help.
- **Objectives:** unify labels/panels; shared `Toggle`; label mock.
- **Tasks:** `[ ]` dedupe padding `[ ]` unify theme labels.
- **Dependencies:** Stage 1. **Risks:** settings persistence (M).

### Stage 12 — Complete admin redesign
- **Pages:** all admin.
- **Components:** `AdminCentreShell`, `MetricCard`, `ChartCard`, admin `ui.tsx`.
- **Source refs:** `apps/admin/src/**`.
- **Objectives:** tokenise; real dashboard; consistent centres.
- **Tasks:** `[ ]` rebuild shell `[ ]` dashboard `[ ]` centre template.
- **Dependencies:** Stage 1–2. **Risks:** auth/permissions (H).

### Stage 13 — Responsive & accessibility
- **Scope:** all pages at 6 breakpoints; a11y fixes (A-01/A-02, contrast, targets).
- **Tasks:** `[ ]` overflow audit `[ ]` contrast `[ ]` touch targets.
- **Dependencies:** Stages 3–12. **Risks:** layout (M).

### Stage 14 — Final visual consistency & regression verification
- **Scope:** grep for hex/inline gradients; visual diff; full regression.
- **Tasks:** `[ ]` token lint `[ ]` screenshot diff `[ ]` regression pass.
- **Dependencies:** all. **Risks:** regressions (M).

---

## 15. Stage-by-stage acceptance criteria

| Stage | Acceptance criteria |
|---|---|
| 0 | No `NOT VERIFIED`; screenshots at 320/480/768/1024/1440/1920 saved |
| 1 | Single `--ds-*` source; one UI kit; dark default; zero brand hex in kit |
| 2 | Nav works all breakpoints; admin shell tokenised; guards intact |
| 3 | No inline gradients in Feed/Explore/Hashtag; consistent grids |
| 4 | Unified `VideoControls`; playback parity; no console errors |
| 5 | Single `ProfileVideoCard`; no direct DOM style mutation |
| 6 | Tokenised messaging; conv nav fixed; realtime works |
| 7 | Publish end-to-end; no prototype UI; EditPost reconciled |
| 8 | Shared wallet cards; payment auto-init fixed; sandbox purchase OK |
| 9 | D-13/14/15 fixed; 16-tile layout stable; battle hex tokenised |
| 10 | Gaming presence confirmed/absent documented |
| 11 | Unified labels/panels; shared `Toggle`; mock labelled |
| 12 | Admin tokenised; real dashboard; centre template consistent |
| 13 | No horizontal overflow 320–1920; contrast ≥4.5:1; targets ≥44px |
| 14 | Token lint clean; screenshot diff approved; regression green |

---

## 16. Regression testing strategy

- **Route smoke:** iterate every route in §3; assert no redirect loops, guards intact (`ProtectedRoute`, `RequireAdmin`).
- **Auth:** login/signup/reset/logout; 401 handling (`tiknp:unauthorized`).
- **Feed:** infinite scroll, like/save/share/follow optimistic + rollback.
- **Wallet:** purchase → Khalti/eSewa → result → transactions (sandbox).
- **LIVE:** create → publish → join → chat → gifts → 2/4/6/9/16 layouts → end; WebRTC/HLS fallback.
- **Create:** record/upload → publish; draft save/resume (IndexedDB).
- **Messaging:** send/receive, requests, block.
- **Theme:** light/dark/pink visual diff; reduced-motion.
- **Responsive:** six breakpoints per page.
- **Contracts:** no API/Socket.IO/MediaMTX contract changes (diff `services/*`, `features/live/api`, `webrtc/*`).
- **Automated:** `npm run build:user`, `build:admin`, Playwright (`apps/user` has `@playwright/test`), backend Vitest.

---

## 17. Final completion checklist

- [ ] Stage 0 complete (all pages verified + screenshots)
- [ ] Stage 1 tokens unified; dark-neon canonical
- [ ] Stage 2 shells/navigation tokenised
- [ ] Stages 3–11 page groups redesigned
- [ ] Stage 12 admin fully redesigned
- [ ] Stage 13 responsive + a11y pass
- [ ] Stage 14 token lint + regression green
- [ ] No API/schema/auth/Socket.IO/MediaMTX/LIVE/wallet contract changes
- [ ] No feature removed; no mock replacing working functionality
- [ ] Visual evidence captured for all breakpoints
- [ ] Completion report published

---

*End of Phase 0 master plan. Implementation must not begin until explicit approval.*