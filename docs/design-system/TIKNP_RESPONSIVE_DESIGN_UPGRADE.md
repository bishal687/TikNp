# TikNP — Responsive Premium UI/UX Design Upgrade

## 1. Scope and audit (approved scope: Wallet + required shared components)

- **Audit**: Reviewed `apps/user` shell/navigation (`components/Shell.tsx`), global tokens/styles (`index.css`, `styles/wallet.css`), wallet routes/pages (`pages/Wallet.tsx`, `TransactionHistory.tsx`, `PaymentHistory.tsx`, `CoinRecharge.tsx`, `PaymentReview.tsx`, `PaymentResult.tsx`, `TxDetail.tsx`), wallet components/services (`components/wallet/*`, `components/wallet/dashboard/*`, `services/wallet.ts`), and backend wallet contracts (read-only; unchanged).
- **Scope applied**: Responsive design upgrade prioritized for Wallet dashboard and all wallet subpages, plus shared shell/navigation and wallet styling/components required for Wallet discoverability and mobile usability. No uncontrolled redesign of unrelated social pages.
- **Preserved**: existing APIs, auth, routes, wallet accounting, Khalti/eSewa initiation/callback/verification flows, backend business logic, and existing page functionality. No mock/fake financial data introduced.

## 2. Design decisions and identity

- **Brand/tokens (aligned with project)**: background `#0B0C10`, surfaces `#14161C`/`#1C1F27`, primary `#F23868`, hover `#DE2858`, secondary `#FF6B91`, Inter/system typography, `lucide-react` icons.
- **Direction**: premium dark fintech dashboard (desktop/laptop) with glassmorphism, subtle pink ambient glow, refined borders/shadows, clear financial hierarchy/tabular numerics; compact dark mobile cards, rounded panels, pink primary actions, readable small typography, touch-friendly controls, stacked layouts (per provided references, applied to Wallet scope).
- **Charts/analytics**: real ledger-derived SVG visualizations with empty/loading states when data/range unavailable (no fabricated charts/metrics). No new chart dependency added.
- **Motion**: subtle transitions retained; `prefers-reduced-motion` respected via existing and appended CSS rules.

## 3. Desktop / laptop layout (Wallet)

- Wide dashboard container (`max-w-[1320px]`), premium header (status, date, refresh, transactions shortcut), 4-up/2-up summary cards, analytics + actions/quick-recharge panels, recent transactions + packages/withdrawal/notes side panels using responsive `xl` grid splits.
- Balanced whitespace, multi-column where appropriate, full-width action cards/buttons, consistent rounded/glass panels and pink-accent emphasis.
- Existing desktop sidebar/navigation behavior preserved (collapsed behavior unchanged).

## 4. Tablet layout

- `md/lg` breakpoints collapse multi-column dashboard into stacked/2-column arrangements as space allows; summary and action grids adapt (`sm`/`lg`/`xl`), charts remain fluid (SVG `viewBox`), filters/actions wrap.
- No horizontal page overflow; containers use `w-full`, `min-w-0`, and `overflow-x-hidden`.

## 5. Mobile layout (Wallet + required shell)

- **Bottom navigation (shared shell, required for Wallet access)**: added **Wallet** destination to mobile bottom nav (`Shell.tsx`) with 6-column layout, `lucide-react` Wallet icon, pink active state, auth gate behavior consistent with other protected destinations, safe-area-aware height/padding (`env(safe-area-inset-bottom)`), and preserved existing destinations (Home/Discover/Create/Inbox/Profile).
- **Wallet pages mobile treatment**: compact/stacked single-column flow, full-width cards/buttons, touch-friendly targets, readable hierarchy, rounded dark panels, mobile bottom padding to clear fixed bottom nav (`pb-24` + safe-area on mobile containers) and `overflow-x-hidden` to prevent horizontal scroll.
- **Components**: summary cards, analytics panels (range controls, SVG charts), transaction rows/lists, quick add/recharge forms, package previews, empty/loading/error states, and dialogs remain usable on small widths through existing responsive classes plus targeted wallet CSS refinements.
- **Subpages updated for responsive containers/safe spacing**: Wallet, Transaction History, Payment History, Coin Recharge, Payment Review, Payment Result, Tx Detail.

## 6. Breakpoints and responsive behavior

- Targeted/considered widths: **320px, 375px, 430px, 768px, 1024px, 1280px, 1440px, 1920px**.
- Implemented via Tailwind responsive utilities and wallet CSS media queries:
  - `< md`: single-column stacking, mobile nav visible, increased bottom safe padding, tighter spacing/radii, no desktop multi-column crowding.
  - `md` (tablet): expanded padding/grids, sidebar visible per shell behavior.
  - `lg/xl+`: multi-column dashboard composition, sticky/side panels where already designed, max-width content framing.
- Responsive safeguards: `overflow-x-hidden` on wallet page wrappers, fluid SVG charts, truncation/wrapping for labels/amounts, touch-friendly buttons/filters, safe-area-aware mobile nav/content spacing.

## 7. Shared components improved/reused

- **Shared shell/navigation**: `components/Shell.tsx` — mobile bottom nav now includes Wallet for discoverability/access (existing auth/routing preserved).
- **Reused wallet/shared components** (no duplicates created): `ToastProvider`, `AnimatedCounter`, `StatusBadge`, `WalletSkeleton`/empty states, `TransactionList`/`TransactionRow`, `AddMoneyForm`, `WithdrawalSection`, package/payment UI, `components/ui` primitives (buttons, inputs, dialogs, skeletons).
- **Wallet dashboard components** (created in prior wallet redesign, responsive-aware): `components/wallet/dashboard/{WalletDashboardHeader,WalletSummaryCards,WalletAnalyticsPanel,WalletActionsPanel,index}.ts`.
- **Minor build-correctness fixes (pre-existing blockers, no UX regressions intended)**: removed unused import in `components/wallet/WalletHeader.tsx`; removed unused fullscreen state in `components/live/LiveVideoPlayer.tsx` (unrelated file but required for strict production build to pass).

## 8. Files modified / created (this responsive upgrade pass)

### Modified
- `apps/user/src/components/Shell.tsx` — add Wallet to mobile bottom navigation (6 items), maintain safe-area/active/auth behavior.
- `apps/user/src/pages/Wallet.tsx` — mobile-safe bottom padding/overflow handling for fixed bottom nav.
- `apps/user/src/pages/TransactionHistory.tsx` — responsive container/overflow/mobile-safe bottom padding.
- `apps/user/src/pages/PaymentHistory.tsx` — responsive container/overflow/mobile-safe bottom padding.
- `apps/user/src/pages/CoinRecharge.tsx` — responsive container/overflow/mobile-safe bottom padding.
- `apps/user/src/pages/PaymentReview.tsx` — responsive container/overflow/mobile-safe bottom padding.
- `apps/user/src/pages/PaymentResult.tsx` — responsive container/overflow/mobile-safe bottom padding.
- `apps/user/src/pages/TxDetail.tsx` — responsive container/overflow/mobile-safe bottom padding.
- `apps/user/src/styles/wallet.css` — appended responsive/mobile-safe refinements and reduced-motion safeguards for wallet scope.

### Created
- `docs/design-system/TIKNP_RESPONSIVE_DESIGN_UPGRADE.md` (this document).

### Related files from prior approved Wallet redesign pass (in scope, unchanged in this pass except where noted above)
- `apps/user/src/components/wallet/dashboard/*`, `apps/user/src/pages/Wallet.tsx` redesign, `docs/wallet/WALLET_PREMIUM_DASHBOARD_REDESIGN.md`, and supporting wallet component fixes noted earlier.

## 9. Tests performed (actual results)

| Check | Command / scope | Result |
|---|---|---|
| Frontend TypeScript (user app) | `cd apps/user; npx tsc -b --pretty false` | **Passed** (exit 0). |
| Production frontend build (user app) | `cd apps/user; npm run build` (`tsc -b && vite build`) | **Passed** (exit 0). Vite build succeeded (`✓ 2275 modules transformed`, `built in 12.03s`); non-fatal chunk-size warning (>500 kB main chunk, pre-existing/app-wide) observed. |
| Backend tests | N/A | **Not run** — no backend changes. |
| Manual device/browser responsive QA | 320/375/430/768/1024/1280/1440/1920 visual inspection, console/network checks, real payment/wallet flow interaction | **Not performed** in this environment (no interactive browser/device). |
| Screenshots / visual evidence | Desktop and mobile width captures | **Not captured** in this environment; automated checks only. |

## 10. Known limitations and follow-ups

- **No manual visual evidence**: screenshots at desktop/mobile widths were not produced because interactive browser/device capture was unavailable in this environment; responsive behavior is implemented via code but requires human visual QA.
- **Mobile nav density**: bottom nav now shows 6 primary destinations including Wallet for discoverability; if product prefers fewer items, move secondary destinations (e.g. Discover/Profile) into a More sheet while keeping Wallet accessible.
- **Analytics data depth**: dashboard analytics remain bounded to client-loaded ledger data (up to 100 recent transactions in current implementation) rather than server-side aggregates.
- **Bundle size**: pre-existing large JS chunk warning remains; consider route-level code-splitting.
- **Recommended manual QA**: verify at 320/375/430/768/1024/1280/1440/1920 for overflow/clipping, nav overlap, chart readability, dialog/dropdown behavior, touch targets, safe areas, Khalti/eSewa recharge/payment flows, transaction history/pagination/receipt navigation, and console/network cleanliness on real data.
