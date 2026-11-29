# TikNP Markdown Documentation Inventory

**Phase 1 deliverable — Inventory & audit only.** No files have been moved, edited, or deleted.
**Audit date:** 2026-11-27
**Auditor:** Kilo (documentation architecture pass)

---

## 1. Scope & method

- **Goal:** Discover every Markdown (`.md`) file, record its subject/purpose/quality/uniqueness/duplication/currency, and recommend `KEEP`, `MERGE`, `REWRITE`, or `REMOVE`.
- **Method:** Recursive discovery, then a complete read of every in-scope file (batched across parallel readers). The actual source tree (`package.json`, `apps/*`, `backend/*`, `infrastructure/*`) was used as ground truth for the technology stack.
- **Ground-truth stack:** npm-workspaces monorepo — `apps/user` (`tiknp-user`) and `apps/admin` (`tiknp-admin`) on **React 19 + Vite 6 + Tailwind 4 + react-router-dom 7 + socket.io-client**; `packages/shared` (`@tiknp/shared`); `backend` on **NestJS 12 + TypeORM + PostgreSQL 16 + Redis 7 + socket.io + JWT/Passport + AWS S3/MinIO + bcryptjs** (tests: vitest/mocha/`node --test`). Infra: Docker Compose, Kubernetes, Terraform, **MediaMTX (WHIP/WHEP), pinned `bluenviron/mediamtx:1.21.3`**. LIVE browser testing: `tools/stage2-2-harness`.

### Exclusions (not project documentation)

- `node_modules/**` (root + `backend`) — dependency READMEs.
- `tools/stage2-2-harness/evidence/**` — generated browser-harness evidence `README.md` files.

### Legend

- **Quality:** `H` high (substantive, specific) · `M` medium · `L` low (stub/placeholder/boilerplate).
- **Action:** `KEEP` (authoritative/unique) · `MERGE` (fold into another) · `REWRITE` (keep path but replace content) · `REMOVE` (redundant/obsolete/empty).
- **Status terms** are preserved exactly as the sources state them; nothing is upgraded (code-reviewed ≠ runtime-verified; planned ≠ implemented; implemented ≠ production-ready; sandbox ≠ production).

---

## 2. Summary statistics

| Group | Files |
|---|---|
| Root-level (`DESIGN_AUDIT.md`) | 1 |
| `backend/README.md` | 1 |
| `tools/stage2-2-harness/README.md` | 1 |
| `infrastructure/**` READMEs | 5 |
| `docs/` root files | 2 |
| `docs/architecture/` | 19 |
| `docs/backend/` | 63 |
| `docs/chat/` | 20 |
| `docs/database/` | 9 |
| `docs/deployment-cost/` | 8 |
| `docs/design/` | 16 |
| `docs/design-system/` | 14 |
| `docs/design-progress/` | 1 |
| `docs/frontend/` | 6 |
| `docs/following/` | 2 |
| `docs/integration/` | 2 |
| `docs/live/` | 1 |
| `docs/live-infrastructure/` | 26 |
| `docs/live-mediamtx/` | 74 |
| `docs/live-removal/` | 2 |
| `docs/messages/` | 2 |
| `docs/profile/` | 1 |
| `docs/requirements/` | 2 |
| `docs/sidebar/` | 2 |
| `docs/stage-6/` | 18 |
| `docs/wallet/` | 3 |
| `docs/_archive/design-2026-10/` | 201 |
| **TOTAL discovered (project)** | **502** |
| — of which current (non-archive) | 301 |
| — of which archived design history | 201 |

---

## 3. Root, backend, tools & infrastructure (8 files)

| Path | Subject | Purpose | Q | Unique | Dup of | Outdated | Action |
|---|---|---|---|---|---|---|---|
| `DESIGN_AUDIT.md` | Consolidated UI/element design audit (2026-11-21) | Static inspection of every mounted page; 10 systemic gaps, per-page gaps, element catalog, P0–P2 plan, corruption/route appendices | H | Y — only consolidated design audit; corrects `docs/design/*` drift | — | N (current) | KEEP |
| `backend/README.md` | Backend service | **Unmodified NestJS starter template** (badges, Mau, MIT) | L | N — zero TikNP-specific content | nestjs starter template | Y — wrong stack | REWRITE |
| `tools/stage2-2-harness/README.md` | Stage 2.2 WHIP/WHEP harness | Run command, fake-device media, safety boundaries, evidence output | M | Y — only harness doc; pins MediaMTX 1.21.3 | — | N | KEEP |
| `infrastructure/mediamtx/README.md` | MediaMTX pointer | One-line pin `bluenviron/mediamtx 1.21.3` → live-mediamtx docs | L | N — cross-reference only | live-mediamtx 14/19 | UNKNOWN (targets) | MERGE |
| `infrastructure/terraform/README.md` | Terraform foundation | Scaffolding-only status, module/env layout, safety gates, validate cmds | M | Y — declares scaffolding-only + gates | providers/example | N | KEEP |
| `infrastructure/terraform/providers/example/README.md` | Provider placeholder | Where aws/hetzner providers go; "not wired" | M | Y (minimal) | terraform README | N | KEEP |
| `infrastructure/kubernetes/overlays/development/README.md` | Dev K8s overlay | Single-replica, port-forward, secret creation | M | Y — dev overlay guidance | prod overlay (sibling) | N | KEEP |
| `infrastructure/kubernetes/overlays/production/README.md` | Prod K8s overlay | Prerequisites before prod (secrets, TLS, UDP/TURN, obs, backups, RBAC, load test) | M | Y — prod prerequisite list | dev overlay (sibling) | N | KEEP |

> **Root `README.md` does NOT exist** (confirmed via filesystem check). It is a Phase 5 deliverable.

---

## 4. `docs/architecture/` (19 files)

| Path | Subject | Purpose | Q | Unique | Dup of | Outdated | Action |
|---|---|---|---|---|---|---|---|
| `TIKNP_ARCHITECTURE_BLUEPRINT.md` | **Canonical architecture** | Full system architecture (components/modules/layers/data/flows) | H | Y — authoritative | ADR register / open decisions | Y — Flutter/Dart baseline (now React) | KEEP (authoritative) |
| `TIKNP_ARCHITECTURE_DECISION_REGISTER.md` | ADR-001..033 | Decision log w/ statuses | H | Y — ADR list | blueprint §5 | Y — "no code exists" | KEEP |
| `TIKNP_OPEN_DECISIONS_AND_ASSUMPTIONS.md` | D-01..D-15 | Open decisions tracker (2026-10-29) | H | Y — D-01..D-15 | ADR register (links) | N | KEEP |
| `USER_ADMIN_SECURITY_BOUNDARIES.md` | Security boundaries | FE guards UX-only; no backend RBAC; JWT-only admin | M | Y — boundary rules | separation audit | N | KEEP |
| `INDEPENDENT_APPLICATION_ARCHITECTURE.md` | App architecture | apps/user 5173, apps/admin 5174, shared, backend 3001 | M | Y — ports/topology | USER/ADMIN_APPLICATION | N | KEEP |
| `USER_APPLICATION.md` | User app | Port/root/routes/build | L | Y (5173) | INDEPENDENT_APPLICATION_ARCHITECTURE | N | MERGE |
| `ADMIN_APPLICATION.md` | Admin app | Port/root/routes/build | L | Y (5174) | INDEPENDENT_APPLICATION_ARCHITECTURE | N | MERGE |
| `SHARED_PACKAGE_BOUNDARIES.md` | Shared package | exports (transport/utils only) | L | Y | INDEPENDENT_APPLICATION_ARCHITECTURE | N | MERGE |
| `LOCAL_DEVELOPMENT_GUIDE.md` | Dev commands | Ports/commands, API base | M | Y | INDEPENDENT_APPLICATION_ARCHITECTURE | N | MERGE |
| `INDEPENDENT_DEPLOYMENT_GUIDE.md` | Deploy | Build/deploy separate dist | L | Y (dist paths) | DASHBOARD_MIGRATION_REPORT | N | MERGE |
| `INDEPENDENT_USER_ADMIN_APPLICATION_AUDIT.md` | Migration audit | root src → apps/user | L | Y | FRONTEND_MIGRATION_REPORT / SEPARATION_AUDIT | N | MERGE |
| `FRONTEND_USER_ADMIN_SEPARATION_AUDIT.md` | FE separation | before/after separation | M | Y | FRONTEND_MIGRATION_REPORT | N | MERGE |
| `FRONTEND_USER_ADMIN_ARCHITECTURE.md` | FE architecture | folders/routes/guards/layouts | M | Y (guards) | FRONTEND_ROUTE_MAP / DASHBOARD_DIRECTORY_STRUCTURE | Y (pre-migration layout) | MERGE |
| `FRONTEND_ROUTE_MAP.md` | Route map | public/user/admin routes | M | Y (legacy routes) | DASHBOARD_ROUTE_MIGRATION | N | MERGE |
| `FRONTEND_MIGRATION_REPORT.md` | Migration report | files created/modified/build | M | Y (build passes) | DASHBOARD_MIGRATION_REPORT | N | KEEP (historical) |
| `DASHBOARD_ROUTE_MIGRATION.md` | Dashboard routes | route files/maps/guards; shadowing note | H | Y (shadowing) | FRONTEND_ROUTE_MAP | N | KEEP |
| `DASHBOARD_MIGRATION_REPORT.md` | Dashboard migration | Phase 1 report + verification | H | Y (tsc/vite cmds) | FRONTEND_MIGRATION_REPORT | N | KEEP (historical) |
| `DASHBOARD_DIRECTORY_STRUCTURE.md` | Dir structure | new tree + moves | M | Y (re-export shims) | DIRECTORY_MIGRATION_AUDIT | N | MERGE |
| `DASHBOARD_DIRECTORY_MIGRATION_AUDIT.md` | Migration audit | ownership/moves/imports | M | Y (ownership) | DASHBOARD_MIGRATION_REPORT | N | MERGE |

> **Authoritative:** `TIKNP_ARCHITECTURE_BLUEPRINT.md`. Nine files overlap on user/admin separation & dashboard migration (consolidation candidates).

---

## 5. `docs/backend/` (63 files)

### 5a. Empty placeholders ("Backend project not present in this workspace") — REMOVE/REWRITE

| Path | Q | Action |
|---|---|---|
| `API_INVENTORY.md` | L | REWRITE (real inventory exists across API docs) |
| `BACKEND_ARCHITECTURE_AUDIT.md` | L | REMOVE |
| `BACKEND_AUDIT.md` | L | REMOVE |
| `BACKEND_FILE_IMPLEMENTATION_MAP.md` | L | REMOVE |
| `BACKEND_FILE_INVENTORY.md` | L | REMOVE |
| `BACKEND_IMPLEMENTATION_PLAN.md` | L | REMOVE |
| `BACKEND_IMPLEMENTATION_ROADMAP.md` | L | REMOVE |
| `DATABASE_AUDIT.md` (backend copy) | L | REMOVE (superseded by `docs/database/DATABASE_AUDIT.md`) |
| `FEATURE_STATUS.md` | L | REWRITE (consolidated feature status) |
| `IMPLEMENTATION_DEPENDENCIES.md` | L | REMOVE |
| `PERFORMANCE_AUDIT.md` | L | REMOVE |
| `PHASE_1_COMPLETION_REPORT.md` | L | REMOVE |
| `SECURITY_AUDIT.md` (backend copy) | L | REWRITE (real security consolidated) |
| `TESTING_AUDIT.md` | L | REWRITE (consolidated testing status) |
| `UNRESOLVED_DECISIONS.md` | L | REMOVE (use UNRESOLVED_BUSINESS_DECISIONS) |

### 5b. Substantive backend docs — KEEP (unique)

| Path | Subject | Q | Notes | Action |
|---|---|---|---|---|
| `AUTH_API.md` | Auth API (13 eps, bcrypt12, refresh rotation, lockout, cookies) | H | unique | KEEP |
| `BACKEND_ARCHITECTURE.md` | Modules/DB/indexes/auth/env | H | version claims (NestJS 12/TypeORM 1.x/TS6/Node24) partly wrong | KEEP (correct versions) |
| `COIN_PURCHASE_RULES.md` | 10% fee, integer math, idempotency | H | unique | KEEP |
| `COMMENT_SYSTEM.md` | Comment model + 5 eps + privacy | H | unique | KEEP |
| `CREATE_POST_API.md` | 8 draft/publish eps, S3 presign, validation | H | unique | KEEP |
| `CREATOR_EARNINGS_ARCHITECTURE.md` | 2 entities, pending_policy, append-only | H | unique | KEEP |
| `DOCKER_SETUP.md` | Compose backend/pg/redis, health, backup | H | unique | KEEP |
| `EARNINGS_API.md` | 6 creator earnings eps | H | unique | KEEP |
| `ESEWA_INTEGRATION.md` | eSewa HMAC flow + env | H | unique | KEEP |
| `EXPLORE_API.md` | 5 explore eps + DTOs | H | unique | KEEP |
| `EXPLORE_CACHE_STRATEGY.md` | Planned Redis cache keys/TTL | H | explicitly "not yet used" | KEEP |
| `FEED_API.md` | for-you feed | M | overlaps EXPLORE | KEEP |
| `FINANCIAL_LEDGER.md` | wallet_ledger, balance consistency, refunds | H | unique | KEEP |
| `FOLLOW_SYSTEM.md` | follows schema + 7 eps + rules | H | authoritative follow doc | KEEP |
| `HASHTAG_API.md` | 6 hashtag eps + DTOs | H | unique | KEEP |
| `HASHTAG_DATA_MODEL.md` | reused tables schema | H | unique | KEEP |
| `HASHTAG_RANKING.md` | trending score formula | H | unique | KEEP |
| `KHALTI_INTEGRATION.md` | Khalti flow + env | M | unique | KEEP |
| `MEDIA_PROCESSING.md` | async Redis jobs, magic-byte, ffprobe | H | thumbnails unresolved | KEEP |
| `MEDIA_UPLOAD_ARCHITECTURE.md` | S3 StorageService, presigned flow | H | unique | KEEP |
| `MESSAGE_MEDIA_UPLOAD.md` | message attachments presigned | M | unique | KEEP |
| `MESSAGING_API.md` | conversations/messages eps | H | unique | KEEP |
| `MESSAGING_ARCHITECTURE.md` | data model + /chat gateway + presence | H | unique | KEEP |
| `MESSAGING_SECURITY.md` | authz/blocks/rate-limit unresolved | M | unique | KEEP |
| `NESTJS_SETUP.md` | prereqs/env/migrations/scripts | M | some unverified claims | KEEP |
| `NOTIFICATION_EVENTS.md` | 7 event types, idempotency | H | unique | KEEP |
| `NOTIFICATIONS_API.md` | 6 notification eps | H | unique | KEEP |
| `PAYMENT_SECURITY.md` | idempotency/locks/replay | M | unique | KEEP |
| `PAYOUT_PROVIDER_STATUS.md` | payouts NOT IMPLEMENTED | M | unique | KEEP |
| `POST_DETAIL_API.md` | post detail + engagement eps | H | authoritative post doc | KEEP |
| `POST_ENGAGEMENT.md` | engagement internals/tx/indexes | H | overlaps POST_DETAIL | MERGE → POST_DETAIL |
| `POST_PUBLISHING_WORKFLOW.md` | 8-step validate + atomic publish | H | unique | KEEP |
| `PROFILE_PRIVACY.md` | privacy_settings schema + rules | H | authoritative privacy | KEEP |
| `REALTIME_NOTIFICATIONS.md` | NOT IMPLEMENTED + proposed design | M | unique | KEEP |
| `RECOMMENDATION_ENGINE.md` | 3-line trivial | L | overlaps TRENDING | MERGE → TRENDING / REMOVE |
| `SEARCH_API.md` | search/trending/suggestions eps | M | minimal | KEEP (expand) |
| `TRENDING_ALGORITHM.md` | scoring/decay/creator cap | H | authoritative trending | KEEP |
| `UNRESOLVED_BUSINESS_DECISIONS.md` | 9 pending decisions | H | authoritative unresolved | KEEP |
| `USER_PROFILE_API.md` | profile endpoints (minimal) | M | overlaps PROFILE_PRIVACY | MERGE → PROFILE_PRIVACY |
| `WALLET_API.md` | 8 wallet eps | H | unique | KEEP |
| `WALLET_ARCHITECTURE.md` | entities + state machine | H | unique | KEEP |
| `WEBSOCKET_EVENTS.md` | /chat events catalog | H | client-not-wired limitation | KEEP |
| `WITHDRAWAL_API.md` | creator/admin withdrawal eps | H | policy-disabled status | KEEP |
| `WITHDRAWAL_ARCHITECTURE.md` | entities + lifecycle + flags | H | payouts NOT IMPLEMENTED | KEEP |
| `pages/FOLLOWING_PAGE_API.md` | following feed + follow eps | H | conflicts w/ FOLLOWING_FEED_API | MERGE |
| `pages/FOLLOWING_PAGE_BACKEND.md` | following backend impl + tests 12/12 | M/H | unique file inventory | KEEP |
| `pages/FOLLOWING_PAGE_TEST_REPORT.md` | test report (Node v24.14.0) | M | 12/12 PASS (mocks) | KEEP |
| `FOLLOWING_FEED_API.md` | 11-line stub | L | contradicts pages/FOLLOWING_PAGE_API | REMOVE |

---

## 6. `docs/chat/` (20 files)

| Path | Subject | Q | Unique | Action |
|---|---|---|---|---|
| `CHAT_BACKEND_AUDIT.md` | Full chat backend audit (schema, 9 critical security issues, 8-phase plan) | H | Y — single source of truth | KEEP |
| `PHASE_3_VERIFICATION_REPORT.md` | Phase 3 service stubs (no DB ops) | M | Y | KEEP |
| `PHASE_3_REMAINING_FIXES.md` | Outstanding fixes | M | overlaps verification | MERGE |
| `PHASE_3_FINAL_TEST_REPORT.md` | "Build passes. No Phase 3 tests executed." | L | Y (honest) | KEEP |
| `PHASE_1_TEST_PLAN.md` | empty stub | L | N | REMOVE |
| `PHASE_1_OPEN_DECISIONS.md` | empty stub | L | N | REMOVE |
| `PHASE_1_MIGRATION_PLAN.md` | empty stub | L | N | REMOVE |
| `PHASE_1_INDEX_AND_CONSTRAINT_PLAN.md` | empty stub | L | N | REMOVE |
| `PHASE_1_EXISTING_DATABASE_AUDIT.md` | empty stub | L | N | REMOVE |
| `PHASE_1_ENTITY_RELATIONSHIPS.md` | empty stub | L | N | REMOVE |
| `PHASE_1_DATABASE_SCHEMA.md` | empty stub | L | N | REMOVE |
| `PHASE_1_BACKWARD_COMPATIBILITY.md` | empty stub | L | N | REMOVE |
| `CHAT_API_GAP_ANALYSIS.md` | cross-ref only | L | N | MERGE → CHAT_BACKEND_AUDIT |
| `CHAT_DATABASE_GAP_ANALYSIS.md` | cross-ref only | L | N | MERGE |
| `CHAT_DATABASE_MIGRATION_PLAN.md` | cross-ref only | L | N | MERGE |
| `CHAT_IMPLEMENTATION_ROADMAP.md` | cross-ref only | L | N | MERGE |
| `CHAT_MEDIA_AUDIT.md` | cross-ref only | L | N | MERGE |
| `CHAT_REALTIME_AUDIT.md` | cross-ref only | L | N | MERGE |
| `CHAT_SECURITY_AUDIT.md` | cross-ref only | L | N | MERGE |
| `CHAT_TEST_COVERAGE.md` | cross-ref only | L | N | MERGE |

---

## 7. `docs/database/` (9) + `docs/deployment-cost/` (8)

### 7a. Database (all written for Laravel/Eloquent — ORM layer outdated vs NestJS/TypeORM; schema concepts sound)

| Path | Subject | Q | Outdated | Action |
|---|---|---|---|---|
| `DATABASE_AUDIT.md` | Stage 3A baseline (found no prior DB) | H | Y — "no backend" now false; Laravel framing | REWRITE |
| `DATABASE_SCHEMA_RECONCILIATION.md` | 57-table CREATE reconciliation | H | Y — Laravel infra refs | KEEP (align ORM note) |
| `DATABASE_OPEN_DECISIONS.md` | D-DB-01..15 | H | Y — D-DB-01/02 resolved (NestJS) | KEEP / light REWRITE |
| `DATABASE_MODEL_RELATIONSHIPS.md` | Eloquent relations/casts | H | Y — Eloquent ≠ TypeORM | REWRITE (to TypeORM) |
| `DATABASE_MIGRATION_PLAN.md` | 56-migration order | H | Y — Laravel `.php` names/paths | REWRITE |
| `DATABASE_INTEGRITY_RULES.md` | constraints/txn/idempotency | H | partial (Laravel validation) | KEEP (swap to class-validator) |
| `DATABASE_INDEXING_STRATEGY.md` | B-tree/partial/partition/retention | H | N (DB-agnostic) | KEEP |
| `DATABASE_FINANCIAL_DESIGN.md` | wallet/payment/earnings/withdrawal, NUMERIC money | H | N (minor) | KEEP |
| `DATABASE_ER_DIAGRAM.md` | full 57-table Mermaid ER | H | N | KEEP |

### 7b. Deployment cost (target 20k MAU; all prices "as of Nov 2026", 1 USD = 148.58 NPR sell 2026-11-21)

| Path | Subject | Q | Outdated | Action |
|---|---|---|---|---|
| `EXECUTIVE_SUMMARY.md` | 9-answer summary; B=$136.01/mo | H | N (2.5% fee is estimate) | KEEP |
| `DEPLOYMENT_ARCHITECTURE_20K.md` | single vs split Hetzner sizing | H | N | KEEP |
| `MONTHLY_DEPLOYMENT_BILL_20K.md` | itemized bill A/B/C | H | Y — §1 summary ($115.66) contradicts §3 ($136.01) | REWRITE (fix) |
| `USER_USAGE_ASSUMPTIONS.md` | DAU 6,000; 70/25/5 segments | H | N | KEEP |
| `PROVIDER_PRICING_SOURCES.md` | Hetzner/R2/CDN/Stream/NRB sources+dates | H | time-sensitive | KEEP |
| `PROJECT_INFRASTRUCTURE_INVENTORY.md` | current monorepo/module/compose state | H | N (most current) | KEEP |
| `FEATURE_COST_AUDIT.md` | per-feature cost | M | Y — payment fees inconsistent w/ bill; omits gift fees | REWRITE |
| `COST_OPTIMIZATION_REPORT.md` | P1–P6 savings ($31–85/mo) | H | N | KEEP |

---

## 8. `docs/design/` (16) + `docs/design-system/` (14) + `docs/design-progress/` (1)

### 8a. `docs/design/`

| Path | Subject | Q | Outdated/Conflict | Action |
|---|---|---|---|---|
| `README.md` | Authoritative design index ("code wins") | H | N | KEEP |
| `ROUTES.md` | 71 user + 13 admin routes (2026-11-21) | H | drift (actual 73 in `src/app/App.tsx`) | KEEP |
| `COMPONENT_DESIGN_SPEC.md` | 30-component minimalist spec | H | conflicts w/ glass wallet/sidebar docs | KEEP |
| `WALLET_PAGE_DESIGN_GUIDE.md` | wallet visual language (glass) | H | conflicts w/ minimalist spec | KEEP |
| `APPS_ADMIN.md` | apps/admin console spec | H | N | KEEP |
| `PAGES/README.md` | page-spec index + data-source legend | M | N | KEEP |
| `PAGES/auth.md` | /auth spec (tnl-* effects, dead CSS) | H | dead-code candidates | KEEP (historical) |
| `PAGES/feed-social.md` | feed/discovery/social (demo honesty) | H | N | KEEP |
| `PAGES/live.md` | LIVE pages lifecycle | H | N | KEEP |
| `PAGES/wallet.md` | wallet/earnings routes + financial rules | H | N | KEEP |
| `PAGES/settings.md` | settings/help guard inconsistency | H | N | KEEP |
| `PAGES/creator.md` | creator tooling (analytics demo stub) | M | N | KEEP |
| `PAGES/admin-centres.md` | 29 `/admin/*` routes (none guarded, none call backend) | H | N | KEEP |
| `COMPONENTS.md` | component inventory (overlaps spec) | M | accent-token wrong | MERGE → COMPONENT_DESIGN_SPEC |
| `TOKENS.md` | `--ds-*` token table | L | Y — accent `#3B82F6` wrong; 7-step type superseded | REWRITE |
| `UPGRADE_PLAN.md` | Phase 0–3 design upgrade | M | Y — references nonexistent `DESIGN_AUDIT.md` (it exists at root) | REWRITE |

### 8b. `docs/design-system/`

| Path | Subject | Q | Conflict | Action |
|---|---|---|---|---|
| `TIKNP_GLOBAL_THEME_SYSTEM.md` | 5 themes, architecture, palettes | H | authoritative theme | KEEP |
| `TIKNP_ELEMENT_COLOR_CUSTOMIZATION.md` | per-element `--tint-*` recolor | H | builds on theme | KEEP |
| `ELEMENT_COLOR_IMPLEMENTATION_AUDIT.md` | element-color impl (77 tests) | H | §19 overlaps page-design | KEEP |
| `TIKNP_PAGE_DESIGN_SYSTEM.md` | per-page radius/density | H | N | KEEP |
| `THEME_IMPLEMENTATION_AUDIT.md` | page-by-page theme matrix | H | companion | KEEP |
| `TIKNP_GLOBAL_TYPOGRAPHY_UPGRADE.md` | 12-step type scale | H | supersedes TOKENS type | KEEP |
| `TIKNP_RESPONSIVE_DESIGN_UPGRADE.md` | wallet+shell responsive | M | N | KEEP |
| `TIKNP_RESPONSIVE_LAYOUT_BUGFIX.md` | 768px sidebar bugfix | M | overlaps upgrade | KEEP |
| `ICON_SYSTEM_FOUNDATION_REPORT.md` | AppIcon/registry/tokens | H | authoritative icon | KEEP |
| `ICON_VISUAL_UPGRADE_PROGRESS.md` | icon migration status | M | Phase 3.10 pending | KEEP |
| `ICON_AUDIT_REPORT.md` | pre-fix icon problems (blue vs pink) | H | historical (fixed) | KEEP (historical) |
| `TIKNP_DESKTOP_LAYOUT_REDESIGN_REPORT.md` | desktop restyle, `#F23868` | M | conflicts TIKTOK on accent | KEEP |
| `TIKTOK_REDESIGN_PROGRESS.md` | TikTok palette `#FE2C55` | M | Y — accent contradicts `#F23868` | REWRITE |
| `HOME_PAGE_SIDEBAR_STYLE_AUDIT.md` | sidebar glass tokens (2026-11-12) | M | Y — glass contradicts minimalist spec | REWRITE |

### 8c. `docs/design-progress/`

| Path | Subject | Q | Action |
|---|---|---|---|
| `COIN_RECHARGE_PAGE_V3.md` | /wallet/recharge V3 (full spec, build sizes) | H | KEEP |

> **Unresolved design conflict (must inspect `apps/user/src/design-system/tokens.css`):** accent is variously `#3B82F6` (TOKENS.md), `#F23868` (theme/desktop/recharge docs + LIVE docs), `#FE2C55` (TIKTOK_REDESIGN). Current value = **NOT VERIFIED from docs**.

---

## 9. `docs/frontend/` (6) + `docs/profile/` (1)

| Path | Subject | Q | Action |
|---|---|---|---|
| `frontend/UPLOAD_PAGE_REDESIGN.md` | upload studio (endpoints, 6-state, tests) | H | KEEP |
| `frontend/PROFILE_PAGE_REDESIGN.md` | profile redesign (API + checklist) | H | KEEP (merge w/ visual) |
| `frontend/PROFILE_PAGE_VISUAL_UPGRADE.md` | profile visual (CSS/anim) 2026-11-10 | H | KEEP (merge w/ redesign) |
| `frontend/POST_INTERACTION_SYSTEM.md` | PostInteractions (double-tap like) | M | KEEP |
| `frontend/AUTHENTICATION_DESIGN_UPGRADE_REPORT.md` | split-screen auth redesign | H | KEEP |
| `frontend/PAGE_IMPLEMENTATION_TRACKER.md` | only Feed row; stale | L | REWRITE (expand/remove) |
| `profile/PROFILE_COMPLETE_REDESIGN_AUDIT.md` | profile contracts/bugs audit 2026-11-13 | H | KEEP |

---

## 10. `docs/wallet/` (3) + `docs/requirements/` (2) + `docs/sidebar/` (2) + `docs/messages/` (2) + `docs/following/` (2) + `docs/integration/` (2) + `docs/` root (2)

| Path | Subject | Q | Action |
|---|---|---|---|
| `wallet/WALLET_PREMIUM_DASHBOARD_REDESIGN.md` | wallet dashboard redesign | H | KEEP |
| `wallet/TIKNP_EVEREST_WALLET_PREMIUM_REDESIGN.md` | Everest wallet variant | H | KEEP |
| `wallet/TIKNP_EVEREST_WALLET_DESIGN_AUDIT.md` | pre-redesign wallet audit | H | KEEP |
| `requirements/TIKNP_REQUIREMENTS_SPECIFICATION.md` | canonical reqs (FR/NFR, BR-001..004) 2026-10-29 | H | KEEP |
| `requirements/TIKNP_REQUIREMENTS_TRACEABILITY_MATRIX.md` | 111 FR + 16 NFR, all "not started" | H | KEEP (key) |
| `sidebar/SIDEBAR_REAL_BACKEND_IMPLEMENTATION.md` | sidebar summary API + badges | H | KEEP |
| `sidebar/SIDEBAR_BACKEND_INTEGRATION_AUDIT.md` | pre-change sidebar audit | H | KEEP |
| `messages/MESSAGES_PAGE_PREMIUM_REDESIGN.md` | /inbox redesign | M | KEEP |
| `messages/MESSAGES_PAGE_DESIGN_AUDIT.md` | pre-change messages audit | H | KEEP |
| `following/FOLLOWING_PAGE_REAL_DATA_IMPLEMENTATION.md` | real-data following (2026-11-11) | H | KEEP |
| `following/FOLLOWING_PAGE_REAL_DATA_AUDIT.md` | pre-change following audit | H | KEEP |
| `integration/TIKNP_FULL_STACK_INTEGRATION_REPORT.md` | PARTIALLY IMPLEMENTED / IN PROGRESS | M | KEEP |
| `integration/TIKNP_FRONTEND_BACKEND_INTEGRATION_MATRIX.md` | 14-feature integration matrix | M | KEEP |
| `PAGE_UPGRADE_CHECKLIST.md` | golden-theme page checklist | L | KEEP |
| `THEME_UPGRADE_GUIDE.md` | theme token guide | M | KEEP |

---

## 11. `docs/live/` (1) + `docs/live-infrastructure/` (26) + `docs/live-removal/` (2)

### 11a. `docs/live/`

| Path | Subject | Q | Action |
|---|---|---|---|
| `TIKNP_LIVE_COMPLETE_DESIGN_AUDIT.md` | **Current** LIVE audit (2026-11-27): `/live` routes, WHIP/WHEP, line counts | H | KEEP (most current) |

### 11b. `docs/live-infrastructure/` (design 2026-11-14; MediaMTX pinned v1.15.0 — outdated vs 1.21.3)

| Path | Subject | Q | Outdated | Action |
|---|---|---|---|---|
| `SYSTEM_ARCHITECTURE.md` | 4-plane umbrella | H | N (design) | KEEP |
| `STREAMING_PLANE_ARCHITECTURE.md` | MediaMTX+coturn roles | H | N | KEEP |
| `STREAMING_NETWORK_REQUIREMENTS.md` | port matrix | H | N | KEEP |
| `HYBRID_STREAMING_ARCHITECTURE.md` | WebRTC/HLS selection/fallback | H | N | KEEP |
| `LIVE_SECURITY_ARCHITECTURE.md` | tokens/mTLS/TURN/kill-switch | H | N | KEEP |
| `LIVE_DATABASE_ARCHITECTURE.md` | 9 entities + Redis keys | H | N | KEEP |
| `LIVE_AUTOSCALING_DESIGN.md` | multi-signal autoscaling | H | N | KEEP |
| `CONTROL_PLANE_ARCHITECTURE.md` | 10 NestJS modules + state machines | H | N | KEEP |
| `INFRASTRUCTURE_PLANE_ARCHITECTURE.md` | K8s/Terraform layout | H | Y — proposes `infra/` (actual `infrastructure/`) | KEEP |
| `KUBERNETES_ARCHITECTURE.md` | k8s base resources | H | N | KEEP |
| `KUBERNETES_DEPLOYMENT_GUIDE.md` | kubectl commands | H | Y — `1.15.0-foundation` tag | KEEP |
| `DOCKER_INFRASTRUCTURE.md` | docker files/ports | H | Y — `v1.15.0` | KEEP |
| `DOCKER_COMPOSE_GUIDE.md` | compose commands | M | N | KEEP |
| `ENVIRONMENT_CONFIGURATION.md` | env matrix | M | N | KEEP |
| `OBSERVABILITY_ARCHITECTURE.md` | metrics/logging/alerting | H | N | KEEP |
| `MONITORING_FOUNDATION.md` | Prometheus/Grafana scope | M | Y — v1.15.0 | KEEP |
| `CLOUD_PROVIDER_ABSTRACTION.md` | provider interfaces | H | N | KEEP |
| `CLOUD_PROVISIONING_READINESS.md` | provisioning workflow | M | N | KEEP |
| `INFRASTRUCTURE_SECURITY.md` | controls + risks | M | N | KEEP |
| `INFRASTRUCTURE_GAP_ANALYSIS.md` | 20-component matrix | H | Y — "MediaMTX MISSING" | KEEP |
| `CURRENT_INFRASTRUCTURE_REPORT.md` | current repo state | H | Y — "MediaMTX absent" | KEEP |
| `ARCHITECTURE_AUDIT.md` | Prompt 1 repo audit | H | Y — "LIVE removed" | KEEP |
| `IMPLEMENTATION_ROADMAP.md` | Prompts 1–10 | H | N | KEEP |
| `PROMPT_1_COMPLETION_REPORT.md` | Stage 1 report | H | Y — LIVE absent | KEEP (historical) |
| `PROMPT_2_COMPLETION_REPORT.md` | Stage 2 report | H | Y — v1.15.0 | KEEP (historical) |
| `MEDIAMTX_CONTAINER_CONFIGURATION.md` | container config | H | Y — `v1.15.0` | REWRITE (version) |

### 11c. `docs/live-removal/` (historical pre-removal; paths now stale)

| Path | Subject | Q | Action |
|---|---|---|---|
| `LIVE_DEPENDENCY_MAP.md` | preserve/remove boundaries | H | KEEP (historical) / REWRITE paths |
| `LIVE_SYSTEM_FULL_AUDIT.md` | pre-removal inventory | H | KEEP (historical) |

---

## 12. `docs/live-mediamtx/` (74 files) — LIVE core

> **Critical:** This group contains **status inflation**. The most current, evidence-based verdict is `STAGE_4_READINESS_GATE_REPORT.md` (2026-11-27): **Stage 4 NOT APPROVED / NOT production-ready** (8 blockers). Earlier "COMPLETE/ALL GATES PASSED" claims (`STAGE_2_RUNTIME_VERIFICATION...`, `STAGE_4_BASELINE_AUDIT`) are contradicted by later gates and must be preserved as **historical**, not current.

### 12a. Numbered design/spec (01–19)

| Path | Subject | Q | Outdated | Action |
|---|---|---|---|---|
| `01_REPOSITORY_AUDIT.md` | repo/infra baseline | H | Y (v1.15.0; LIVE absent) | KEEP |
| `02_MEDIAMTX_CAPABILITY_AUDIT.md` | capability matrix | H | Y (v1.15.0) | KEEP |
| `03_TIKNP_CURRENT_SYSTEM_AUDIT.md` | current-state tables | H | Y (LIVE absent) | KEEP |
| `04_INTEGRATION_ARCHITECTURE.md` | 4-layer design | H | Y (v1.15.0) | KEEP |
| `05_FRONTEND_IMPLEMENTATION_PLAN.md` | 10 LIVE surfaces | H | Y (v1.15.0) | KEEP |
| `06_BACKEND_IMPLEMENTATION_PLAN.md` | `live/` module plan | H | Y (not impl then) | KEEP |
| `07_DATABASE_DESIGN.md` | 10 entities + Redis keys | H | Y (migrations not run then) | KEEP |
| `08_API_SPECIFICATION.md` | full REST/WS spec | H | Y (v1.15.0) | KEEP |
| `09_HYBRID_STREAMING_DESIGN.md` | WebRTC+HLS design | H | Y | KEEP |
| `10_SECURITY_DESIGN.md` | threat model/tokens | H | Y | KEEP |
| `11_SCALABILITY_DESIGN.md` | 100k path | H | Y (minor) | KEEP |
| `12_FAILURE_RECOVERY_DESIGN.md` | 7-state + failure matrix | H | Y (minor) | KEEP |
| `13_IMPLEMENTATION_ROADMAP.md` | stages 0–6 | H | Y | KEEP |
| `14_MEDIAMTX_DOCKER_IMPLEMENTATION.md` | **authoritative version 1.21.3** | H | N | KEEP |
| `15_NESTJS_MEDIAMTX_ADAPTER.md` | adapter layer | H | Y (v1.15.0) | KEEP |
| `16_STREAMING_NETWORK_CONFIGURATION.md` | network/ports/firewall | H | Y | KEEP |
| `17_STREAMING_SECURITY_CONFIGURATION.md` | secure config + outstanding | H | Y | KEEP |
| `18_MEDIAMTX_HEALTH_INTEGRATION.md` | /health/streaming | H | Y | KEEP |
| `19_LOCAL_STREAMING_SETUP.md` | local run commands | H | Y | KEEP |

### 12b. Phase 0 / Prompt completion / discovery / runtime errors

| Path | Subject | Q | Action |
|---|---|---|---|
| `PHASE_0_COMPLETE_IMPLEMENTATION_AUDIT.md` | most current E2E (Stage 2.2 PASS 2026-11-22) + blockers | H | KEEP (has internal contradiction) |
| `PROMPT_1_COMPLETION_REPORT.md` | audit-stage summary | M | MERGE |
| `PROMPT_2_COMPLETION_REPORT.md` | Docker/config/adapter | H | KEEP |
| `PROMPT_3_COMPLETION_REPORT.md` | backend control plane + DB | H | KEEP |
| `PROMPT_8_MONITORING_SECURITY_RECOVERY_REPORT.md` | observability/security/recovery | H | KEEP |
| `PROMPT_8_SECURITY_RELIABILITY_GAP_CHECKLIST.md` | 38 gaps | M | KEEP |
| `CREATOR_STUDIO_IMPLEMENTATION_REPORT.md` | studio rewrite 2026-11-15 | H | KEEP |
| `LIVE_DISCOVERY_DESIGN_AND_INTEGRATION_AUDIT.md` | discovery audit 2026-11-15 | H | KEEP (historical) |
| `LIVE_RUNTIME_ERRORS_DIAGNOSIS_2026-11-16.md` | 4-error diagnosis | H | KEEP |
| `LIVE_RUNTIME_ERRORS_REPAIR_REPORT_2026-11-16.md` | repair + 200/401 evidence | H | KEEP |
| `TIKNP_LIVE_MASTER_IMPLEMENTATION_TRACKER.md` | cross-stage tracker (partly outdated) | H | KEEP (update) |

### 12c. Stage 1–2

| Path | Subject | Q | Action |
|---|---|---|---|
| `STAGE_1_CRITICAL_INTEGRATION_REPAIR_REPORT.md` | GAP-001/002/006 fixes | H | KEEP |
| `STAGE_1_IMPLEMENTATION_REPORT_2026-11-16.md` | reconciliation + brace fix | H | KEEP |
| `STAGE_2_2_CONTROLLED_PUBLISHER_VERIFICATION_REPORT.md` | harness 38-step, blocker (auth timeout) 2026-11-19 | H | KEEP |
| `STAGE_2_3_PRODUCTION_INTEGRATION_VERIFICATION_REPORT.md` | API integration verified, media E2E blocked | H | KEEP |
| `STAGE_2_5_SECURITY_AND_ACCESS_CONTROL_REPORT.md` | 9 threats, controls | M | KEEP |
| `STAGE_2_RUNTIME_VERIFICATION_AND_COMPLETION_REPORT.md` | **claims COMPLETE (contradicted)** | H | REWRITE (reflect PARTIAL) |
| `STAGE_2_SESSION_MANAGEMENT_IMPLEMENTATION_REPORT.md` | lifecycle/Redis/recovery | H | KEEP |

### 12d. Stage 3

| Path | Subject | Q | Action |
|---|---|---|---|
| `STAGE_3_IMPLEMENTATION_PLAN.md` | 49 deficiencies, 4 phases | H | KEEP |
| `STAGE_3_PHASE_1_IMPLEMENTATION_REPORT.md` | WebRTC reliability, 25 tests | H | KEEP |
| `STAGE_3_PHASE_2_BACKEND_TEARDOWN_VERIFICATION_REPORT.md` | kick API, 5× END PASS | H | KEEP |
| `STAGE_3_PHASE_3_FRONTEND_INTEGRATION_REPORT.md` | studio/room integration, 21-step PASS | H | KEEP |
| `STAGE_3_PREREQUISITE_GATE_REPORT.md` | **FAILED gate (2026-11-19)** | H | KEEP |
| `STAGE_3_BROWSER_HARNESS_REFACTOR_REPORT.md` | broken refactor | M | KEEP |
| `STAGE_3_HARNESS_RECOVERY_REPORT.md` | harness reconstructed; env blocker 2026-11-27 | H | KEEP |
| `STAGE_3_CREDENTIAL_SETUP_REVIEW.md` | setup script, 15 mocked tests | H | KEEP |
| `STAGE_3_LOCAL_E2E_EXECUTION_GUIDE.md` | run guide | M | KEEP |
| `STAGE_3_LOCAL_ENVIRONMENT_DIAGNOSIS.md` | env diagnosis | M | KEEP |
| `STAGE_3_TEST_ACCOUNT_SETUP_REPORT.md` | env vars/accounts | M | KEEP |
| `STAGE_3_TEST_ACCOUNT_RECOVERY_GUIDE.md` | accounts 258/259 | H | KEEP |

### 12e. Stage 4 / 4.1 / 4.2 (current verdict: NOT APPROVED)

| Path | Subject | Q | Action |
|---|---|---|---|
| `STAGE_4_BASELINE_AUDIT.md` | **claims ALL GATES PASSED (contradicted)** | H | REWRITE (reflect NOT APPROVED) |
| `STAGE_4_READINESS_GATE_REPORT.md` | **NOT APPROVED — 8 blockers (2026-11-27, most current)** | H | KEEP (canonical verdict) |
| `STAGE_4_1_CONCURRENCY_AUDIT.md` | 33 race findings | H | KEEP |
| `STAGE_4_1_RUNTIME_VERIFICATION_REPORT.md` | 9/10 PASS, Test C FAIL | H | KEEP |
| `STAGE_4_1_REMAINING_GAPS.md` | Test C open | M | KEEP |
| `STAGE_4_2_RECOVERY_AUDIT.md` | 43/45 findings, CG-1..5 | H | KEEP |
| `STAGE_4_2_IMPLEMENTATION_REPORT.md` | recovery rewrite, 7 authority rules | M | KEEP |
| `STAGE_4_2_RUNTIME_VERIFICATION_REPORT.md` | A/I NOT TESTED, gate NOT APPROVED | H | KEEP |
| `STAGE_4_2_REMAINING_GAPS.md` | A/I NOT TESTED, Test C open | M | KEEP |
| `STAGE_4_2_FINDING_BY_FINDING_RECONCILIATION.md` | 45-finding map (totals disputed) | H | KEEP (reconcile) |
| `STAGE_4_2_RECONCILIATION_VALIDATION.md` | totals + scenario validation (disputed) | M | KEEP (reconcile) |
| `STAGE_4_RECOVERY_BROWSER_HARNESS_CODE_AUDIT.md` | harness file does NOT exist; creds exposed | M | KEEP |
| `STAGE_4_RECOVERY_BROWSER_HARNESS_REPORT.md` | claims harness created (contradicted) | L | REWRITE |
| `STAGE_4_RECOVERY_BROWSER_HARNESS_USAGE.md` | usage for absent harness | L | REWRITE |

### 12f. Phase 0/1 design (16-participant / SFU — design-only, not implemented)

| Path | Subject | Q | Action |
|---|---|---|---|
| `TIKNP_LIVE_PHASE_0_SYSTEM_AUDIT.md` | most complete baseline | H | KEEP |
| `TIKNP_LIVE_PHASE_0_DATABASE_AND_API_GAP_ANALYSIS.md` | tables/APIs + proposed contracts | H | KEEP |
| `TIKNP_LIVE_PHASE_0_MEDIA_ARCHITECTURE_COMPARISON.md` | MediaMTX vs LiveKit vs mediasoup | H | KEEP |
| `TIKNP_LIVE_PHASE_0_IMPLEMENTATION_ROADMAP.md` | 10-phase plan | H | KEEP |
| `TIKNP_LIVE_PHASE_1_MEDIA_ARCHITECTURE_DECISION.md` | LiveKit-primary decision | M | KEEP |
| `TIKNP_LIVE_PHASE_1_BACKEND_AND_REALTIME_DESIGN.md` | 12-step flow, capacity | M | KEEP (fix ref) |
| `TIKNP_LIVE_PHASE_1_FRONTEND_AND_MEDIA_FLOW_DESIGN.md` | layouts, MediaAdapter | M | KEEP |
| `TIKNP_LIVE_PHASE_1_DEPLOYMENT_AND_TESTING_DESIGN.md` | ports/secrets/bench | M | KEEP |
| `TIKNP_LIVE_FRONTEND_BACKEND_INTEGRATION_AUDIT.md` | 2026-11-15 integration audit | H | KEEP (historical) |
| `TIKNP_LIVE_INTEGRATION_FINAL_REPORT.md` | condensed restatement | M | MERGE |
| `TIKNP_LIVE_INTEGRATION_GAP_REPORT.md` | GAP-001..020 register | H | KEEP |

---

## 13. `docs/stage-6/` (18 files) — Admin RBAC, payments, revenue policy

> **Current verdict:** **NOT PRODUCTION READY.** Builds + verify scripts PASS, but Khalti/eSewa sandbox never executed (no creds), creator revenue-share % undecided (`pending_policy`), no automated payout provider, production Docker/TLS/rehearsal NOT PERFORMED, runtime RBAC not verified.

| Path | Subject | Q | Action |
|---|---|---|---|
| `STAGE_6_FINAL_PRODUCTION_READINESS.md` | Decision C: NOT PRODUCTION READY | M | KEEP (canonical verdict) |
| `STAGE_6_FINAL_APPROVAL_REPORT.md` | CONDITIONALLY APPROVED + matrix | H | KEEP |
| `STAGE_6_FINAL_EVIDENCE_REPORT.md` | builds/tests/blocked | M | KEEP |
| `STAGE_6_EXTERNAL_BLOCKER_REGISTER.md` | blocker table | M | KEEP |
| `STAGE_6_CONDITIONS_CLOSURE_REPORT.md` | S6-C01..C06 | M | KEEP |
| `STAGE_6_PRODUCTION_GAP_AUDIT.md` | 5 critical gaps | M | MERGE |
| `STAGE_6_PRODUCTION_GAP_IMPLEMENTATION_PROGRESS.md` | completed/blocked/next | M | MERGE |
| `STAGE_6_PRODUCTION_PAYMENT_READINESS.md` | env + checklist | M | KEEP |
| `STAGE_6_PRODUCTION_REHEARSAL_RUNBOOK.md` | rehearsal (NOT PERFORMED) | M | KEEP |
| `STAGE_6_SANDBOX_VERIFICATION_RUNBOOK.md` | sandbox steps | M | KEEP |
| `STAGE_6_KHALTI_SANDBOX_SETUP.md` | Khalti env/flow | M | KEEP |
| `STAGE_6_ESEWA_SANDBOX_SETUP.md` | eSewa env/flow | M | KEEP |
| `STAGE_6_IMPLEMENTATION.md` | gift/coins impl | M | KEEP |
| `STAGE_6_IMPLEMENTATION_BASELINE.md` | baseline + missing + security | M | KEEP |
| `STAGE_6_CREATOR_REVENUE_POLICY_DECISION.md` | pending_policy + options | M | KEEP |
| `STAGE_6_GIFT_INTEGRATION_TEST_REPORT.md` | gift.verify 3 tests (+ appended RBAC) | M | REWRITE (normalize) |
| `STAGE_6_ADMIN_RBAC_TEST_REPORT.md` | admin-rbac.verify 1 test | L | MERGE |
| `WALLET_UI_UX_UPGRADE.md` | wallet UX rewrite | H | KEEP |

---

## 14. `docs/_archive/design-2026-10/` (201 files) — historical archive

Explicitly superseded design history (README states "kept for history only"). Per-page specs are template filler; status/tokens/routes inside are **false relative to current code** and must never be treated as spec.

| Subfolder | Files | Subject | Unique to preserve | Recommended action |
|---|---|---|---|---|
| (root) | 1 | archive README | pointers to still-current docs | KEEP-AS-ARCHIVE |
| design-discovery | 13 | discovery master plan/inventories/flows | user roles/flows, design direction, responsive intent (historical) | KEEP-AS-ARCHIVE |
| design-discovery/page-specifications | 1 | index | — | KEEP-AS-ARCHIVE |
| …/account-settings | 7 | per-page templates | none | KEEP-AS-ARCHIVE |
| …/admin | 22 | per-page templates | none | KEEP-AS-ARCHIVE |
| …/creator | 3 | per-page templates | none | KEEP-AS-ARCHIVE |
| …/enterprise-operations | 59 | per-page templates | none | KEEP-AS-ARCHIVE |
| …/public-auth | 2 | per-page templates | none | KEEP-AS-ARCHIVE |
| …/social-app | 20 | per-page templates | none | KEEP-AS-ARCHIVE |
| …/wallet-monetization | 10 | per-page templates | none | KEEP-AS-ARCHIVE |
| design-discovery/references | 1 | reference index | — | KEEP-AS-ARCHIVE |
| design-system | 12 | token/component stubs | none (superseded by TOKENS/COMPONENTS) | KEEP-AS-ARCHIVE |
| premium-ui-ux | 15 | premium UI/UX outline | none | KEEP-AS-ARCHIVE |
| ui-ux | 23 | screen specs/journeys/QA (Oct 29–31) | **USER_JOURNEYS.md, SCREEN_SPECIFICATIONS.md** | KEEP-AS-ARCHIVE (extract 2) |
| ui-ux-layout | 12 | layout stubs | none | KEEP-AS-ARCHIVE |

> **Recommendation:** keep the archive intact; before any future consolidation extract `ui-ux/USER_JOURNEYS.md` and `ui-ux/SCREEN_SPECIFICATIONS.md` as non-normative historical research.

---

## 15. Cross-cutting contradictions (to resolve in Phase 4)

1. **LIVE status inflation** — `STAGE_2_RUNTIME_VERIFICATION...` & `STAGE_4_BASELINE_AUDIT` claim COMPLETE/ALL-GATES-PASSED; contradicted by `STAGE_4_READINESS_GATE_REPORT` (2026-11-27, NOT APPROVED) and `STAGE_3_PREREQUISITE_GATE` (FAILED). Preserve early reports as historical; current status = NOT APPROVED.
2. **MediaMTX version** — most docs pin `v1.15.0`; authoritative is `1.21.3` (`14_MEDIAMTX_DOCKER_IMPLEMENTATION.md`, `infrastructure/docker/mediamtx/Dockerfile`).
3. **LIVE "removed/absent"** — 2026-11-14 infra/removal docs say LIVE/MediaMTX absent; superseded by implemented `backend/src/live/*` + `apps/user/src/features/live/*` (2026-11-27 audit).
4. **Backend placeholders** — 15 `docs/backend/*` files say "Backend project not present"; contradicted by the full NestJS backend.
5. **Database ORM** — all `docs/database/*` are Laravel/Eloquent; actual is NestJS/TypeORM (schema concepts reusable).
6. **Accent color** — `#3B82F6` vs `#F23868` vs `#FE2C55` across design docs; current `tokens.css` value NOT VERIFIED from docs.
7. **Glassmorphism** — `COMPONENT_DESIGN_SPEC` (minimalist) vs wallet/sidebar docs (glass) — two coexisting design languages.
8. **Cost bill internal** — `MONTHLY_DEPLOYMENT_BILL_20K.md` §1 ($115.66) vs §3 ($136.01); `FEATURE_COST_AUDIT` payment fees don't reconcile.
9. **Stage 6 approval** — "CONDITIONALLY APPROVED" vs "NOT PRODUCTION READY"; conditions S6-C03/C04 marked CLOSED despite runtime tests not executed.
10. **Chat readiness** — "READY WITH REQUIRED CHANGES" vs Phase 3 stubs "requires real implementation".
11. **Following feed contract** — `FOLLOWING_FEED_API.md` (default 10/max 20/`items[]`) vs `pages/FOLLOWING_PAGE_API.md` (default 20/max 50/`posts[]`).
12. **Broken refs** — `TIKNP_LIVE_PHASE_1_BACKEND...` cites `TIKNP_LIVE_SYSTEM_AUDIT.md` (actual `..._PHASE_0_SYSTEM_AUDIT.md`); `run-stage4-recovery-browser.mjs` referenced but does not exist; `UPGRADE_PLAN.md` cites `DESIGN_AUDIT.md` (exists at root, not in docs/).

---

*End of Phase 1 inventory. Phase 2 analysis is incorporated above. Phase 3 (proposed structure + merge/removal plan) is presented separately for approval.*