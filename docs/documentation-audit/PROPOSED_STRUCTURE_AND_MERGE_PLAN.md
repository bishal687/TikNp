# Proposed Documentation Structure & Merge/Removal Plan

**Phase 3 deliverable — for approval.** No files moved/edited/deleted yet.
Companion to `MARKDOWN_INVENTORY.md` (Phase 1/2). Audit date 2026-11-27.

> The template in the brief is a starting point. The structure below is **adapted to TikNP's actual content** — only documents backed by real material are created. Component-level READMEs (`infrastructure/**`, `tools/**`) stay in place; `backend/README.md` is rewritten.

---

## A. Target structure

```text
README.md                         (NEW — project root)
docs/
├── README.md                     (NEW — documentation index)
├── documentation-audit/
│   ├── MARKDOWN_INVENTORY.md     (done)
│   ├── PROPOSED_STRUCTURE_AND_MERGE_PLAN.md  (this file)
│   └── DOCUMENTATION_CLEANUP_FINAL_REPORT.md (Phase 7)
├── overview/
│   ├── PROJECT_OVERVIEW.md
│   ├── PRODUCT_REQUIREMENTS.md
│   ├── FEATURES_AND_MODULES.md
│   └── ROADMAP.md
├── architecture/
│   ├── SYSTEM_ARCHITECTURE.md
│   ├── FRONTEND_ARCHITECTURE.md
│   ├── BACKEND_ARCHITECTURE.md
│   ├── DATABASE_ARCHITECTURE.md
│   ├── API_ARCHITECTURE.md
│   └── SECURITY_ARCHITECTURE.md
├── development/
│   ├── DEVELOPMENT_SETUP.md
│   ├── ENVIRONMENT_CONFIGURATION.md
│   ├── TESTING_GUIDE.md
│   └── TROUBLESHOOTING.md
├── features/
│   ├── AUTHENTICATION.md
│   ├── USER_PROFILES.md
│   ├── VIDEO_POSTS_AND_FEED.md
│   ├── FOLLOWING_AND_DISCOVERY.md
│   ├── MESSAGING_AND_NOTIFICATIONS.md
│   ├── WALLET_AND_PAYMENTS.md
│   ├── GIFTS_AND_CREATOR_EARNINGS.md
│   └── ADMIN_AND_MODERATION.md
├── live/
│   ├── LIVE_OVERVIEW.md
│   ├── LIVE_ARCHITECTURE.md
│   ├── LIVE_BACKEND.md
│   ├── LIVE_FRONTEND.md
│   ├── LIVE_WEBRTC_AND_MEDIAMTX.md
│   ├── LIVE_RECOVERY_AND_RELIABILITY.md
│   ├── LIVE_SECURITY.md
│   ├── LIVE_TESTING_AND_VERIFICATION.md
│   └── LIVE_REMAINING_GAPS.md
├── infrastructure/
│   ├── DOCKER_AND_LOCAL_INFRASTRUCTURE.md
│   ├── STORAGE_AND_MEDIA_PROCESSING.md
│   ├── DEPLOYMENT_GUIDE.md
│   ├── MONITORING_AND_OBSERVABILITY.md
│   └── SCALABILITY_AND_CAPACITY.md
├── business/
│   ├── MONETIZATION_POLICY.md
│   ├── COIN_AND_WALLET_POLICY.md
│   └── CREATOR_REVENUE_POLICY.md
├── quality/
│   ├── SECURITY_AUDIT.md
│   ├── QUALITY_STATUS.md
│   └── KNOWN_ISSUES.md
├── design/
│   ├── DESIGN_SYSTEM.md
│   ├── DESIGN_AUDIT.md
│   ├── PAGE_DESIGN_SPECS.md
│   └── DESIGN_HISTORY.md
├── history/
│   ├── ARCHITECTURE_DECISIONS.md
│   ├── IMPLEMENTATION_HISTORY.md
│   └── HISTORICAL_VERIFICATION_RECORDS.md
└── _archive/design-2026-10/       (UNCHANGED — historical archive, 201 files)
```

Kept in place (component READMEs, not part of `docs/`): `backend/README.md` (rewritten), `tools/stage2-2-harness/README.md`, `infrastructure/mediamtx/README.md`, `infrastructure/terraform/README.md` (+ `providers/example`), `infrastructure/kubernetes/overlays/{development,production}/README.md`.

---

## B. File-by-file disposition (source → destination)

### overview/
| Destination | Sources | Action |
|---|---|---|
| PROJECT_OVERVIEW.md | architecture/TIKNP_ARCHITECTURE_BLUEPRINT.md (vision/scope), live/TIKNP_LIVE_COMPLETE_DESIGN_AUDIT.md (current state) | new (synthesize) |
| PRODUCT_REQUIREMENTS.md | requirements/TIKNP_REQUIREMENTS_SPECIFICATION.md + TRACEABILITY_MATRIX.md | MERGE |
| FEATURES_AND_MODULES.md | backend/FEATURE_STATUS.md (rewrite) + integration/TIKNP_FRONTEND_BACKEND_INTEGRATION_MATRIX.md + backend/API_INVENTORY.md | MERGE/REWRITE |
| ROADMAP.md | architecture BLUEPRINT + live-mediamtx/13_IMPLEMENTATION_ROADMAP.md + live-infrastructure/IMPLEMENTATION_ROADMAP.md + deployment-cost/COST_OPTIMIZATION_REPORT.md + design/UPGRADE_PLAN.md | MERGE |

### architecture/
| Destination | Sources | Action |
|---|---|---|
| SYSTEM_ARCHITECTURE.md | BLUEPRINT + INDEPENDENT_APPLICATION_ARCHITECTURE + USER/ADMIN/SHARED/LOCAL (merge) | MERGE |
| FRONTEND_ARCHITECTURE.md | FRONTEND_USER_ADMIN_ARCHITECTURE + FRONTEND_ROUTE_MAP + DASHBOARD_ROUTE_MIGRATION + DASHBOARD_DIRECTORY_STRUCTURE + separation audits + USER/ADMIN_APPLICATION | MERGE |
| BACKEND_ARCHITECTURE.md | backend/BACKEND_ARCHITECTURE.md + NESTJS_SETUP.md (+ fix version claims) | MERGE/REWRITE |
| DATABASE_ARCHITECTURE.md | docs/database/* (ER, schema reconciliation, model relationships→TypeORM, migration plan→TypeORM, indexing, integrity, financial) | MERGE/REWRITE |
| API_ARCHITECTURE.md | backend/API_INVENTORY.md (rewrite) + index of all backend API docs + live-mediamtx/08_API_SPECIFICATION.md | REWRITE |
| SECURITY_ARCHITECTURE.md | USER_ADMIN_SECURITY_BOUNDARIES + messaging/MESSAGING_SECURITY + payment/PAYMENT_SECURITY + live-infrastructure/LIVE_SECURITY_ARCHITECTURE + INFRASTRUCTURE_SECURITY | MERGE |

### development/
| Destination | Sources | Action |
|---|---|---|
| DEVELOPMENT_SETUP.md | LOCAL_DEVELOPMENT_GUIDE + backend/DOCKER_SETUP + NESTJS_SETUP + INDEPENDENT_DEPLOYMENT_GUIDE (dev parts) | MERGE |
| ENVIRONMENT_CONFIGURATION.md | live-infrastructure/ENVIRONMENT_CONFIGURATION + env tables from backend docs | MERGE |
| TESTING_GUIDE.md | backend/TESTING_AUDIT.md (rewrite) + pages/FOLLOWING_PAGE_TEST_REPORT + stage test reports (index) + tools harness README | REWRITE/MERGE |
| TROUBLESHOOTING.md | backend/DOCKER_SETUP (troubleshooting) + live-mediamtx/LIVE_RUNTIME_ERRORS_* + STAGE_3_LOCAL_ENVIRONMENT_DIAGNOSIS | MERGE |

### features/
| Destination | Sources | Action |
|---|---|---|
| AUTHENTICATION.md | backend/AUTH_API.md + frontend/AUTHENTICATION_DESIGN_UPGRADE_REPORT + design/PAGES/auth.md | MERGE |
| USER_PROFILES.md | backend/USER_PROFILE_API + PROFILE_PRIVACY + profile/* + frontend/PROFILE_* | MERGE |
| VIDEO_POSTS_AND_FEED.md | CREATE_POST_API + POST_DETAIL_API + POST_ENGAGEMENT(merge) + POST_PUBLISHING_WORKFLOW + FEED_API + TRENDING_ALGORITHM + RECOMMENDATION_ENGINE(merge) + HASHTAG_* + COMMENT_SYSTEM + MEDIA_PROCESSING + frontend/UPLOAD + POST_INTERACTION | MERGE |
| FOLLOWING_AND_DISCOVERY.md | FOLLOW_SYSTEM + pages/FOLLOWING_PAGE_* + FOLLOWING_FEED_API(remove) + following/* + EXPLORE_API + EXPLORE_CACHE_STRATEGY | MERGE |
| MESSAGING_AND_NOTIFICATIONS.md | MESSAGING_API/ARCHITECTURE/SECURITY + chat/CHAT_BACKEND_AUDIT(+stubs merge) + NOTIFICATION_EVENTS/API + REALTIME_NOTIFICATIONS + WEBSOCKET_EVENTS + sidebar/* + messages/* + MESSAGE_MEDIA_UPLOAD | MERGE |
| WALLET_AND_PAYMENTS.md | WALLET_API/ARCHITECTURE + COIN_PURCHASE_RULES + ESEWA + KHALTI + PAYMENT_SECURITY + FINANCIAL_LEDGER + wallet/* + design/PAGES/wallet + WALLET_PAGE_DESIGN_GUIDE + COIN_RECHARGE_PAGE_V3 | MERGE |
| GIFTS_AND_CREATOR_EARNINGS.md | CREATOR_EARNINGS_ARCHITECTURE + EARNINGS_API + WITHDRAWAL_API/ARCHITECTURE + PAYOUT_PROVIDER_STATUS + UNRESOLVED_BUSINESS_DECISIONS + stage-6 implementation/gift docs | MERGE |
| ADMIN_AND_MODERATION.md | design/APPS_ADMIN + PAGES/admin-centres + stage-6 RBAC reports + live-removal (admin non-LIVE) | MERGE |

### live/ (preserve full history + current status; do NOT claim Stage 4 approved)
| Destination | Sources | Action |
|---|---|---|
| LIVE_OVERVIEW.md | live/TIKNP_LIVE_COMPLETE_DESIGN_AUDIT + live-mediamtx/01/03 + PHASE_0_SYSTEM_AUDIT + MASTER_TRACKER | MERGE |
| LIVE_ARCHITECTURE.md | 04_INTEGRATION_ARCHITECTURE + live-infrastructure/SYSTEM/STREAMING/CONTROL_PLANE + PHASE_0_MEDIA_ARCHITECTURE_COMPARISON + PHASE_1_MEDIA_ARCHITECTURE_DECISION | MERGE |
| LIVE_BACKEND.md | 06_BACKEND_PLAN + 15_NESTJS_ADAPTER + PHASE_1_BACKEND_AND_REALTIME_DESIGN + TIKNP_LIVE_INTEGRATION_GAP_REPORT + 07_DATABASE_DESIGN + live-infrastructure/LIVE_DATABASE_ARCHITECTURE | MERGE |
| LIVE_FRONTEND.md | 05_FRONTEND_PLAN + PHASE_1_FRONTEND_AND_MEDIA_FLOW + CREATOR_STUDIO + LIVE_DISCOVERY + frontend live notes | MERGE |
| LIVE_WEBRTC_AND_MEDIAMTX.md | 02/08/09/14/16/17/18/19 + MEDIAMTX_CONTAINER_CONFIGURATION + HYBRID_STREAMING + STAGE_3_PHASE_1 | MERGE |
| LIVE_RECOVERY_AND_RELIABILITY.md | 12_FAILURE_RECOVERY + STAGE_2_SESSION_MGMT + STAGE_3_PHASE_2 + STAGE_4_1_* + STAGE_4_2_* + LIVE_AUTOSCALING | MERGE |
| LIVE_SECURITY.md | 10_SECURITY_DESIGN + 17_STREAMING_SECURITY + STAGE_2_5 + live-infrastructure/LIVE_SECURITY_ARCHITECTURE | MERGE |
| LIVE_TESTING_AND_VERIFICATION.md | all STAGE_1..4 + PROMPT_* + runtime errors + harness README + evidence filenames/dates (historical, dated) | MERGE (historical evidence) |
| LIVE_REMAINING_GAPS.md | STAGE_4_READINESS_GATE (canonical NOT APPROVED) + STAGE_4_1/4_2_REMAINING_GAPS + PROMPT_8_GAP_CHECKLIST + PHASE_0 gap | MERGE (current blockers) |

### infrastructure/
| Destination | Sources | Action |
|---|---|---|
| DOCKER_AND_LOCAL_INFRASTRUCTURE.md | live-infrastructure/DOCKER_* + DOCKER_COMPOSE_GUIDE + KUBERNETES_* + INFRASTRUCTURE_PLANE + PROMPT_1/2 | MERGE |
| STORAGE_AND_MEDIA_PROCESSING.md | backend/MEDIA_UPLOAD_ARCHITECTURE + MEDIA_PROCESSING + MESSAGE_MEDIA_UPLOAD | MERGE |
| DEPLOYMENT_GUIDE.md | KUBERNETES_DEPLOYMENT_GUIDE + INDEPENDENT_DEPLOYMENT_GUIDE + terraform README + CLOUD_PROVISIONING_READINESS + CLOUD_PROVIDER_ABSTRACTION | MERGE |
| MONITORING_AND_OBSERVABILITY.md | live-infrastructure/OBSERVABILITY_ARCHITECTURE + MONITORING_FOUNDATION + PROMPT_8_MONITORING | MERGE |
| SCALABILITY_AND_CAPACITY.md | 11_SCALABILITY + LIVE_AUTOSCALING + deployment-cost/* (summary + bill corrected) | MERGE |

### business/
| Destination | Sources | Action |
|---|---|---|
| MONETIZATION_POLICY.md | COIN_PURCHASE_RULES + stage-6/CREATOR_REVENUE_POLICY_DECISION + UNRESOLVED_BUSINESS_DECISIONS | MERGE |
| COIN_AND_WALLET_POLICY.md | WALLET_ARCHITECTURE + FINANCIAL_LEDGER + COIN_PURCHASE_RULES (policy view) | MERGE |
| CREATOR_REVENUE_POLICY.md | CREATOR_EARNINGS_ARCHITECTURE + WITHDRAWAL_ARCHITECTURE + PAYOUT_PROVIDER_STATUS + stage-6 revenue policy | MERGE |

### quality/
| Destination | Sources | Action |
|---|---|---|
| SECURITY_AUDIT.md | backend/SECURITY_AUDIT(rewrite) + PAYMENT_SECURITY + MESSAGING_SECURITY + USER_ADMIN_SECURITY_BOUNDARIES + live security + PROMPT_8 checklist | MERGE/REWRITE |
| QUALITY_STATUS.md | FEATURE_STATUS(rewrite) + TESTING_AUDIT(rewrite) + integration matrix + stage-6 readiness (current) | REWRITE/MERGE |
| KNOWN_ISSUES.md | UNRESOLVED_BUSINESS_DECISIONS + UNRESOLVED_DECISIONS(remove) + STAGE_4_*_REMAINING_GAPS + chat remaining fixes + PHASE_1_OPEN_DECISIONS | MERGE |

### design/
| Destination | Sources | Action |
|---|---|---|
| DESIGN_SYSTEM.md | TIKNP_GLOBAL_THEME_SYSTEM + TOKENS(rewrite accent/type) + GLOBAL_TYPOGRAPHY + COMPONENT_DESIGN_SPEC(+COMPONENTS merge) + ICON_SYSTEM_FOUNDATION + ELEMENT_COLOR + PAGE_DESIGN_SYSTEM + THEME_UPGRADE_GUIDE | MERGE/REWRITE |
| DESIGN_AUDIT.md | root DESIGN_AUDIT.md | MOVE |
| PAGE_DESIGN_SPECS.md | design/PAGES/* + WALLET_PAGE_DESIGN_GUIDE + COIN_RECHARGE_V3 + design-system responsive/layout | MERGE |
| DESIGN_HISTORY.md | ICON_AUDIT/PROGRESS + THEME/ ELEMENT audits + DESKTOP/TIKTOK redesign + HOME_PAGE_SIDEBAR + frontend/profile redesign + _archive pointer (extract USER_JOURNEYS/SCREEN_SPECIFICATIONS) | MERGE (index) |

### history/
| Destination | Sources | Action |
|---|---|---|
| ARCHITECTURE_DECISIONS.md | TIKNP_ARCHITECTURE_DECISION_REGISTER + TIKNP_OPEN_DECISIONS_AND_ASSUMPTIONS + DATABASE_OPEN_DECISIONS | MERGE |
| IMPLEMENTATION_HISTORY.md | FRONTEND_MIGRATION_REPORT + DASHBOARD_MIGRATION_REPORT + PROMPT_1/2/3/8 + STAGE_* reports (narrative) + live-removal | MERGE |
| HISTORICAL_VERIFICATION_RECORDS.md | all evidence filenames + dates + actual outcomes (Stage 2.2/3/4.1/4.2, following 12/12, gift 3, element-color 77, etc.) | MERGE (verbatim evidence) |

---

## C. Files to REWRITE (keep path, replace content) — 12
`backend/README.md`; `docs/backend/{API_INVENTORY,FEATURE_STATUS,SECURITY_AUDIT,TESTING_AUDIT}.md` (fold into new quality/architecture, then remove originals); `docs/database/{DATABASE_AUDIT,MODEL_RELATIONSHIPS,MIGRATION_PLAN}.md` (→TypeORM, then merge); `docs/design/TOKENS.md`, `UPGRADE_PLAN.md`; `docs/design-system/{TIKTOK_REDESIGN_PROGRESS,HOME_PAGE_SIDEBAR_STYLE_AUDIT}.md`; `docs/deployment-cost/{MONTHLY_DEPLOYMENT_BILL_20K,FEATURE_COST_AUDIT}.md`; `docs/live-mediamtx/{STAGE_2_RUNTIME_VERIFICATION,STAGE_4_BASELINE_AUDIT,STAGE_4_RECOVERY_BROWSER_HARNESS_REPORT,STAGE_4_RECOVERY_BROWSER_HARNESS_USAGE}.md` (correct status); `docs/frontend/PAGE_IMPLEMENTATION_TRACKER.md`.

## D. Files to REMOVE after unique content is preserved — ~30
- 15 empty backend placeholders (5a list in inventory).
- 8 empty `docs/chat/PHASE_1_*` stubs + 8 `CHAT_*` cross-ref stubs (merge into CHAT_BACKEND_AUDIT).
- `docs/backend/FOLLOWING_FEED_API.md`, `RECOMMENDATION_ENGINE.md` (merge/redirect).
- `docs/backend/UNRESOLVED_DECISIONS.md` (dup of UNRESOLVED_BUSINESS_DECISIONS).
- `docs/database/DATABASE_AUDIT.md` backend duplicate (keep docs/database copy).
- `docs/live-mediamtx/TIKNP_LIVE_INTEGRATION_FINAL_REPORT.md` (merge).
- `docs/design/COMPONENTS.md` (merge into COMPONENT_DESIGN_SPEC).

## E. Files KEPT as historical records (unchanged path, in `history/` or `live/` or `_archive/`)
All STAGE_*/PROMPT_*/runtime-error reports, migration reports, redesign progress reports, and the entire `_archive/design-2026-10/` (201 files). Evidence filenames and dates preserved verbatim.

---

## F. Expected outcome (counts, approximate)
- New consolidated docs created: ~45.
- Source files merged/rewritten into them: ~250.
- Files removed: ~30 (placeholders/stubs/redundant) — **only after** confirming unique content preserved.
- Files kept as historical: ~190 (incl. 201-file archive counted as kept-as-archive).
- Net: a navigable `docs/` tree + root `README.md` + `docs/README.md` index; archive untouched.

---

## G. Accuracy guarantees for Phase 4
- LIVE: Stage 4 = **NOT APPROVED / NOT production-ready** (per `STAGE_4_READINESS_GATE_REPORT` 2026-11-27); historical "COMPLETE" reports kept but clearly dated and marked superseded.
- Stage 6 = **NOT production-ready** (sandbox not executed, revenue % undecided, payouts not implemented).
- MediaMTX = **1.21.3**; DB = **NestJS/TypeORM** (Laravel docs rewritten); accent color flagged NOT VERIFIED pending `tokens.css` inspection.
- No status upgrades; unknowns marked UNKNOWN/NOT VERIFIED/NOT TESTED/PENDING.

**STOP — awaiting approval before Phase 4.**