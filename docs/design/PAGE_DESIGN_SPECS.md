# TikNP Page Design Specifications (Consolidated)

> **Scope:** per-route-group design specs for `apps/user`, consolidated from
> `docs/design/PAGES/*.md` plus `WALLET_PAGE_DESIGN_GUIDE.md`,
> `docs/design-progress/COIN_RECHARGE_PAGE_V3.md`, and the responsive/layout reports.
> **Template (every group):** Route → Source → Data → Layout → States → A11y → Known gaps.
> **Method:** static source inspection; a page is labelled **Live** only where a call site was
> verified. **Design ≠ implemented:** "Live" means a backend call exists, not that the UX is
> finished. No status upgraded at consolidation (2026-11-27).
>
> **Siblings:** [`DESIGN_SYSTEM.md`](./DESIGN_SYSTEM.md) ·
> [`DESIGN_AUDIT.md`](./DESIGN_AUDIT.md) ·
> [`PAGE_DESIGN_SPECS.md`](./PAGE_DESIGN_SPECS.md) (this doc) ·
> [`DESIGN_HISTORY.md`](./DESIGN_HISTORY.md) ·
> [`../features/AUTHENTICATION.md`](../features/AUTHENTICATION.md),
> [`../features/USER_PROFILES.md`](../features/USER_PROFILES.md).

## Table of contents

1. [Data-source legend](#1-data-source-legend)
2. [Auth](#2-auth)
3. [Feed, discovery & social](#3-feed-discovery--social)
4. [LIVE](#4-live)
5. [Wallet, gifts & earnings](#5-wallet-gifts--earnings)
6. [Settings & help](#6-settings--help)
7. [Creator tooling](#7-creator-tooling)
8. [Admin centres (user app)](#8-admin-centres-user-app)
9. [Wallet visual language + Coin Recharge V3](#9-wallet-visual-language--coin-recharge-v3)
10. [Responsive & layout rules](#10-responsive--layout-rules)
11. [Current status vs planned](#11-current-status-vs-planned)

---

## 1. Data-source legend

| Label | Meaning |
|---|---|
| **Live** | Calls the real backend via `services/api.ts` or a domain service |
| **Partial** | Some sections live, others static/demo-imported |
| **Demo** | Reads only `src/data/demo` / a mock array; no network |
| **Static** | Fixed copy/placeholders; no data layer |

---

## 2. Auth

**Route → Source.** `/auth` (single route, four panels via `?mode=`). Page frame
`pages/Auth.tsx`; shared body `components/auth/AuthPanel.tsx`; dialog `components/AuthModal.tsx`.
The page and the in-app popup render the **same** `AuthPanel` — restyle once.

**Data.** **Live.** `POST /auth/login`, `/auth/register`, `/auth/forgot-password`,
`/auth/reset-password`. `?mode=` = `login|signup|forgot|reset` (URL-driven; back/forward works).

**Layout.** One card, 480 px max, `.tnl-glass` translucent panel over `.tnl-scene` mesh
gradient (`#07080e` + rose/violet/magenta orbs). 3D `BrandLockup` (5-stop rose→magenta→violet).
Primary button `#F23868 → #FF6B91`. Social = Google + Facebook only.

**States.** Submitting (button loading), validation failure (red banner `#E5484D`), server error
(verbatim message), info (pink "coming soon" on social), success (green `#20B99A`).

**A11y.** Dialog `role="dialog"` + `aria-modal`, labelled `#auth-panel-title`; first field
focused on mount/panel change; password reveal `aria-label`; visible social labels;
`prefers-reduced-motion` honoured.

**Known gaps.** `tnl-*` effects are pure CSS in `styles/auth.css`; the entire `.auth-page`
block (~2,000 lines, `--auth-*`) is **dead CSS**; `features/auth/*` has **no importers**. Phone
OTP / QR sign-in removed from UI (no backend). Password min length client-only (≥6), backend
accepts any non-empty. OAuth not configured. Reset trusts a pasted token. See
`../features/AUTHENTICATION.md`.

---

## 3. Feed, discovery & social

**Routes → Source.** `/`+`/following` `Feed`; `/explore` `Explore`; `/search` `Search`;
`/hashtag/:tag` `Hashtag`; `/profile*` `Profile`/`EditProfile`; `/followers/:id?` `Followers`;
`/following/:id?` `FollowingList`; `/post/:id` `Comments`; `/watch/:id` `VideoDetail`; `/saved`
`Saved`; `/notifications` `Notifications`; `/inbox*` `Messages`/`MessageRequests`.

**Data.**

| Route | Data | Note |
|---|---|---|
| `/`, `/following` | **Live** | `/feed` cursor-paginated; like/save/share/follow |
| `/explore` | **Live** + silent demo fallback | `/explore`, `/explore/trending` |
| `/search` | ⚠️ **Demo** | no network; filters `src/data/demo` |
| `/hashtag/:tag` | Live + placeholders | |
| `/profile*` | **Live** | `/users/:username`, follow-status, posts |
| `/saved` | ⚠️ **Demo** | imports `videos` from `VideoDetail` (empty) |
| `/inbox/requests` | ⚠️ **Demo** | `src/data/demo` users |
| `/notifications`, `/inbox` | **Live** | `clientMessageId` for send dedup |

**Layout.** Feed: full-bleed 9:16 stage, three columns inside `max-w-[1500px]`; scroll owned by
Shell `<main>`. Profile: cover + identity + stats + tabs + video grid. Saved: only true two-pane
(240px aside). Messages: two-pane at `md+`.

**States.** Loading (spinner/skeleton/`animate-pulse` — 3 styles), error (real retry on
Feed/Explore/Messages/VideoDetail; none on Saved/Comments), empty, per-clip `videoFailed`.
Autoplay muted by default.

**A11y.** Guest actions intercepted (`useRequireAuth`/`useAuthModal`) not hidden; optimistic
like/save/follow with rollback; skeletons from `ui.tsx`. Gaps: clickable `img`/`div`/`span`;
tabs lack `role="tab"`; no `aria-live` for "Copied!".

**Known gaps.** `/search`, `/saved`, `/inbox/requests` demo-only; no realtime push (counts
refresh on navigation); no typing indicators/read receipts in client; `Feed` holds large local
state.

---

## 4. LIVE

**Routes → Source.** `/live` `LiveDiscoveryPage`; `/live/studio` `LiveCreatorStudioPage`
(guarded); `/live/:id` `LiveRoomPage`. Service `features/live/api/liveApi.ts`.

**Data.** **Live** (all three). Lifecycle: `create → prepare → start → stop|end|cancel`; plus
`/publisher/verify`, `/connection-status`, `/playback`, `/join`, `/leave`, `/heartbeat`,
`/viewers/count`, `/chat/messages`, `/live/creator/me[/history]`. Transport implies
MediaMTX/WHIP/WHEP — see `docs/live-mediamtx/` before changing transport.

**Layout.** Discovery: `max-w-7xl` grid + featured hero. Studio: three-panel
`340/1fr/340` at `xl`, sticky side panels, mobile sticky action bar (safe-area). Room:
`1fr/360px` split, 16:9 player, chat 520px sticky at `lg`.

**States.** Discovery skeleton hero + 8 cards, error banner, empty. Room amber banners
(connecting/ended/unmute). Studio preflight progress, diagnostics.

**A11y.** Room chat **not** `aria-live`/`role="log"`; composer unlabelled; `AudioMeter` no
`role="meter"`. Studio end-confirm modal lacks `role`/`aria-modal`/Escape/trap.

**Known gaps.** No documented reconnect policy in UI; no chat moderation in room; **no**
`/live/create|end|cohost|broadcast` routes (older docs wrong — creation is state inside
`/live/studio`); developer diagnostics (phase, WHEP mode, WHIP URL) shipped in viewer UI; ~700
lines `.live-*` CSS unused.

---

## 5. Wallet, gifts & earnings

**Routes → Source.** `/wallet` `Wallet`; `/wallet/transactions` `TransactionHistory`;
`/wallet/recharge` `CoinRecharge`; `/wallet/payment` `PaymentReview`;
`/wallet/payment/result` `PaymentResult` (**unguarded** by design);
`/wallet/payment-history` `PaymentHistory`; `/wallet/tx/:id` `TxDetail`; `/gifts` `GiftCatalog`;
`/earnings` `Earnings`; `/earnings/payouts` `PayoutHistory`; `/earnings/withdraw` `Withdrawal`.
Service `services/wallet.ts` (`walletApi`).

**Data.** Mostly **Live**. `PayoutHistory` ⚠️ **Demo** (`mockPayouts`, `WD-DEMO-*`);
`Withdrawal` **Static** (local form, `setTimeout`); `GiftCatalog`/`Earnings` **Partial**.

**Financial rules — backend-owned, never re-derive in UI:**

- 10% platform fee: `fee = floor(gross * 10 / 100)`, `net = gross - fee`.
- `coinsToGrant = coins + bonus_coins`; fee separate from gift revenue sharing.
- Coins credited only after **server-side** verification; idempotent via `idempotency_key`.
- Order states `CREATED → INITIATED → SUCCESS | FAILED | CANCELLED`.

**Layout.** `.wallet-page` + `.wallet-dashboard-container` (1200px); two-column `1.15fr/.85fr`
≥980px; balance grid 1/2/3-col; Everest hero 2-col ≥900. `PaymentResult` reads order status by
reference (must stay reachable without a token).

**States.** `WalletSkeleton`, `WalletEmptyState`, error-with-retry, pending/processing, success,
disabled-while-submitting; tabular numerals; `AnimatedCounter`.

**A11y.** Panels `aria-label`; icon buttons labelled; tabs `role="tablist"`; errors
`role="alert"`; figures never colour-only (include `+`/`-`).

**Known gaps.** `PayoutHistory` mock; `Withdrawal` no backend / no destination-account UI; no
live Khalti/eSewa creds in dev (honest failure, not mocked success); wallet CSS is a separate
4th stylesheet; several `wallet-page-shell`/`recharge-*` classes **undefined** (see
`DESIGN_AUDIT.md` gap #4).

---

## 6. Settings & help

**Routes → Source.** `/settings` `Settings` (guarded); `/settings/blocked` `Blocked`;
`/settings/report` `ReportUser`; `/settings/guidelines` `Guidelines`; `/settings/privacy`
`PrivacySecurity`; `/settings/security` `Security`; `/help` `Help`.

**Data.** Only `/settings` is **Live** (`GET /users/:username`, `GET /users/me/privacy`;
`PATCH /users/me/profile`, `PATCH /users/me/privacy`). `/settings/blocked` ⚠️ **Demo**;
`report`/`guidelines`/`privacy`/`security`/`help` **Static** (local forms/dialog).

**Layout.** `max-w-6xl`; 256px category rail (sticky `md`, horizontal scroll mobile) + card.

**States.** `/settings` partial (saved badge only on Account tab; errors `console.error` only).
Sub-routes largely stateless.

**A11y.** `Dialog` a11y holes; hand-rolled toggles lack `role="switch"`/`aria-checked`; no
`aria-current` on rail.

**Known gaps (guard inconsistency):**

| Route | Guarded |
|---|---|
| `/settings` | ✓ |
| `/settings/privacy`, `/security`, `/blocked`, `/report`, `/guidelines` | ✗ |

Legal pages must stay reachable signed-out (auth footer links) — but `/settings/security` and
`/settings/blocked` being open is an **open security question**, not a settled decision.
Privacy/security editing duplicated (live on `/settings`, inert on sub-routes). No
account-deletion flow. See `../features/USER_PROFILES.md`.

---

## 7. Creator tooling

**Routes → Source.** `/upload` `Upload` (guarded, `hooks/useVideoUpload`); `/upload/edit`
`EditPost` (guarded); `/studio` `Studio` (guarded); `/studio/analytics` `ContentAnalytics`
(**unguarded**); earnings routes in §5.

**Data.** `/upload` **Live** (real byte progress); `/upload/edit` Live; `/studio` **Partial**
(only earnings live); `/studio/analytics` ⚠️ **Demo** (13-line stub).

**Layout.** Upload: 4-step wizard (`VideoDropzone`→`VideoPreview`→`VideoDetailsForm`→
`UploadProgress`), `max-w-6xl`, 7/5 grid, fixed mobile bar. Studio: KPI grid + charts + content
grid.

**States.** Upload `idle → uploading → processing → publishing → success|error`; guests see
"Log in to upload" (auth modal with return path). Analytics: 4 hardcoded KPIs + "Demo data only."

**A11y.** Dropzone keyboard-operable; progress exposes accessible value (not colour-only).

**Known gaps.** `/studio/analytics` demo stub + unguarded (sensitive); no resume-on-failure;
no client-side transcoding/thumbnails; `EditPost` route never linked (direct visit = empty
state); success card says "published" while progress still spins.

---

## 8. Admin centres (user app)

**Routes → Source.** **29 routes** under `/admin/*`, all rendered inside the consumer `Shell`
(components in `apps/user/src/pages/Admin*.tsx` and `*Center.tsx`).

**Data.** **None call the backend.** Only `UserManagement` and `VideoManagement` import data, and
both from `src/data/demo`. Groups: **Demo-backed (2)** + **Static scaffolds (27)**.

**Layout.** Shared scaffold: icon chip `bg-[#F23868]/15`, `h1 text-2xl`, subtitle
`text-[#9CA3B4]`, hand-rolled scrolling tab strip, amber "backend required" panel, feature cards
`bg-[#1C1F27] border-[#292C35]`.

**States.** Mostly none (appropriate for scaffolds, but should be one data-driven page).

**A11y.** Tabs lack `role="tab"`/`tabpanel`/URL sync; tables in `overflow-hidden`; no `<th
scope>`.

**Known gaps.**

- **None guarded** — no `ProtectedRoute`, no role check at router.
- **None call backend** — access control unenforceable today.
- Orphans: `AdminGovernance.tsx` (no route; `/admin/governance` linked but missing),
  `FeedOld.tsx` (legacy, imports demo).
- 10 near-identical scaffold clones (~2,600 lines) should collapse to one
  `BackendRequiredPage`; HR page has **21 tabs**.
- Admin tables need a 375/430 overflow strategy (untested).
- **Before wiring real data:** add a role gate first, reuse financial display rules, replace
  hardcoded KPIs with endpoint data or explicit empty state. See `../features/ADMIN_AND_MODERATION.md`.

---

## 9. Wallet visual language + Coin Recharge V3

**Wallet visual language (`WALLET_PAGE_DESIGN_GUIDE.md`).** Dark premium financial surface:
canvas `#07080d`, panels `#0f1117`, elevated `#181818`; accent pink `#F23868`→rose `#FF6B91`,
gold `#F5B942` (coins), teal `#20B99A` (credits); violet `#8B7CFF` only in gradient stops.
Wallet-scoped tokens `--wallet-*` (not `--ds-*`). Shell:
`.wallet-page.tnl.tnl-scene` → `.wallet-bg` (fixed, one per page) →
`.wallet-dashboard-container` (1200px). Reuse `.wallet-glass-card`, `.wallet-panel`,
`.wallet-action-button`, `.wallet-tx-row`; tabular nums; `overflow-x-hidden`; reduced-motion
neutralised. States order: loading skeleton → auth gate → error-with-retry → content.

**Coin Recharge V3 (`COIN_RECHARGE_PAGE_V3.md`).**

- **Route → Source:** `/wallet/recharge` → `pages/CoinRecharge.tsx` (rewritten V3).
- **Data:** Live — `walletApi.getWallet/getPackages/createPurchase`; no new endpoints.
- **Layout:** header (balance chip) → CSS-drawn metallic coin hero → package store (1/2/4-col,
  "Best value" from real coins-per-NPR) → provider selection (Khalti/eSewa, Lucide icons, **no
  logo assets fabricated**) → sticky order summary (desktop) / fixed CTA (mobile) → trust section.
- **States:** initial/package loading, selection updates summary, initiation (idempotency key,
  disabled), redirect, pending/success/failed/cancelled, network error + retry, empty packages,
  401 → auth modal.
- **A11y:** semantic headings, keyboard package selection, focus-visible rings, `aria-label` on
  icon buttons, reduced-motion.
- **Known gaps:** no automated test suite in `apps/user` at time of V3 (verified via
  typecheck + build + code review); no real Khalti/eSewa sandbox creds; screenshots not captured.
- **Conflict note:** V3 doc quotes `#F23868`/`#DE2858`/`#FF6B91`; current token is `#E86A92`
  (see `DESIGN_SYSTEM.md` §2.4) — accent **NOT reconciled**.

---

## 10. Responsive & layout rules

- **Breakpoints:** 320 / 375 / 430 / 768 / 1024 / 1280 / 1440 / 1920.
- **Shell visibility:** `sidebar.css` enforces `.tn-sidebar{display:none}` base +
  `@media(min-width:768px){ .tn-sidebar{display:flex} .tn-mobile-nav,…{display:none!important} }`
  (fixes mobile chrome rendering on desktop).
- **Wallet:** `overflow-x-hidden`, safe-area `pb-24`, balance grid 1/2/3-col (640/720/1100),
  hero 2-col ≥900, dashboard 2-col ≥980, disable hover transforms ≤1024.
- **Type:** headings `clamp()`; reduced sizes 320–480.
- **Unverified:** manual visual QA at 375/430 (overflow, nav overlap, chart readability, touch
  targets, safe areas, payment flows) was **not captured** in the source environments — requires
  human verification.

---

## 11. Current status vs planned

| Group | Current status | Planned / not done |
|---|---|---|
| Auth | Live; `tnl-*` effects; ~2,000 lines dead CSS | delete dead CSS + `features/auth/*`; OAuth; backend password rule |
| Feed/social | mostly Live | `/search`, `/saved`, `/inbox/requests` demo → real endpoints |
| LIVE | Live | reconnect policy; chat moderation; remove dev diagnostics |
| Wallet | Live; V3 recharge | `PayoutHistory`/`Withdrawal` real; define `wallet-*` contracts |
| Settings | `/settings` Live | collapse duplicate privacy/security; fix sub-route guards |
| Creator | upload Live | `/studio/analytics` real + guarded; resume-on-failure |
| Admin centres | 29 routes, none guarded, none backend | role gate first, then wire data; collapse scaffolds |
| Responsive | code paths + sidebar fix | manual 375/430 QA |

*Consolidated 2026-11-27 from `PAGES/*.md` + wallet/recharge/responsive sources; no status
upgraded.*