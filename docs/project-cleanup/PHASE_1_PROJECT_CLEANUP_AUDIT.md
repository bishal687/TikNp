# TIKNP — Phase 1 Project Cleanup Audit

**Project:** TikNP  
**Repository:** `C:\Users\Bishal\OneDrive\Desktop\Projects\TikNP`  
**Mode:** STRICT READ-ONLY (audit only — no files deleted, renamed, moved, or modified)  
**Date:** 2026-11-28  
**Auditor:** Kilo (software engineer)  
**Status:** AUDIT COMPLETE — SAFE CANDIDATES IDENTIFIED

---

## 1. Project Baseline

### 1.1 Repository Identity
- **Project root:** `C:\Users\Bishal\OneDrive\Desktop\Projects\TikNP`
- **Git root:** `C:/Users/Bishal` (the TikNP directory is NOT its own git repository root; there is no `.git/` inside TikNP)
- **Git branch:** `feature-branch`
- **Git commits:** 4 commits (3x "Initial commit", 1x "Add feature file")
- **Package manager:** npm workspaces at root (`workspaces: ["apps/*", "packages/*"]`), with `package-lock.json`
- **Note:** Mixed package managers detected — `apps/user/` has `pnpm-lock.yaml` + `pnpm-workspace.yaml`, while root and `backend/` use `package-lock.json`. This needs investigation but is not a deletion candidate.

### 1.2 File/Directory Counts (excluding `node_modules/` and `dist/`)
- **Total files:** ~115,000 (dominated by `tools/stage2-2-harness/evidence/` browser provenance files and lockfile metadata)
- **Total directories:** several hundred
- **Approximate project size:** not precisely measurable within timeout; `node_modules/` and harness evidence dominate size
- **Files by extension (top):** `.json` (35,155), `.log` (2,839), `.js` (2,004), `.md` (481), `.ts` (368), `.tsx` (171), `.png` (115), `.css` (10), `.ps1` (6), `.tsbuildinfo` (5), `.yml`/`.yaml` (29), `.tf` (18), `.cjs` (1), `.csv` (1), `.xlsx` (1)

> The `.log`, `.binarypb`, `.db`, `.hyb`, `.ort`, `.0-0`, `.32_*` extension counts are largely from Playwright browser evidence under `tools/stage2-2-harness/evidence/`, not project source.

### 1.3 Largest Files
The largest files are browser provenance artifacts under `tools/stage2-2-harness/evidence/_edge_pub_TEST_*/ProvenanceData/2025.10.7.5/vti-b-p32-visual.quant.ort` (multiple copies, same filename across test sessions). These are LIVE test harness evidence files (category E — protected historical evidence).

### 1.4 Build/Test Status (from documentation, not executed)
- Frontend build: documented as passing (Vite, 12.10s, 2,328 modules)
- Frontend tests: 349/349 passing (per PHASE5_VALIDATION_REPORT.md)
- Backend tests: mocha + vitest; `npm test` runs unit + explore tests; `test:e2e` runs vitest e2e
- No build or test commands were executed during this audit (read-only mode).

---

## 2. Directory Structure Summary

```
TikNP/
├── .env                                  # Root env (has placeholders + MEDIAMTX_HOOK_SECRET)
├── .env.example
├── .gitignore
├── .kilo/                                # Kilo agent config
├── .screenshots/.tmp/                    # EMPTY directory
├── .vscode/
├── apps/
│   ├── admin/                            # tiknp-admin (React 19 + Vite)
│   │   ├── dist/                         # BUILD OUTPUT (gitignored)
│   │   ├── public/
│   │   ├── src/
│   │   ├── test/admin-authorization.test.ts
│   │   ├── tsconfig.*.tsbuildinfo        # BUILD INFO (gitignored)
│   │   ├── vite.config.ts
│   │   └── package.json
│   └── user/                             # tiknp-user (React 19 + Vite)
│       ├── dist/                         # BUILD OUTPUT (gitignored)
│       ├── public/
│       ├── src/                          # app/, components/, features/, hooks/, pages/, services/, etc.
│       ├── test/                         # 21 test files (vitest/node --test)
│       ├── tsconfig.*.tsbuildinfo        # BUILD INFO (gitignored)
│       ├── vite.config.ts
│       ├── pnpm-lock.yaml                # PNPM lock (mixed PM)
│       ├── pnpm-workspace.yaml           # PNPM workspace (mixed PM)
│       └── package.json
├── backend/                              # NestJS API
│   ├── dist/                             # BUILD OUTPUT (gitignored)
│   ├── .tsbuildinfo                      # BUILD INFO (gitignored)
│   ├── backend-err.log, backend-out.log  # LOG FILES
│   ├── check-sessions.js                 # DEBUG SCRIPT (unreferenced)
│   ├── check-sessions-258.js             # DEBUG SCRIPT (unreferenced)
│   ├── hash_password.ts                  # ONE-OFF SCRIPT (unreferenced)
│   ├── update_passwords.js               # ONE-OFF SCRIPT (unreferenced)
│   ├── .env                              # CONTAINS SECRETS (protected)
│   ├── .env.example
│   ├── Dockerfile
│   ├── nest-cli.json
│   ├── package-lock.json
│   ├── package.json
│   ├── src/                              # 25 module directories + main.ts, app.module.ts, data-source.ts
│   ├── test/                             # 22 verify/spec files + unit/ (16 files)
│   ├── tsconfig.json, tsconfig.build.json
│   ├── vitest.config.ts, vitest.config.e2e.ts
│   └── oxlint.json
├── packages/
│   └── shared/                           # @tiknp/shared
│       ├── package.json
│       └── src/                          # api/ (api.ts), types/ (EMPTY), utils/ (EMPTY),
│       │                                 # components/ (EMPTY), hooks/ (EMPTY), index.ts
├── infrastructure/                       # Docker, K8s, Terraform, MediaMTX
│   ├── docker-compose.yml                # ROOT COMPOSE (required)
│   ├── docker-compose.live.yml           # LIVE overlay (includes root compose)
│   ├── docker-compose.logging.yml        # Loki overlay
│   ├── docker-compose.monitoring.yml     # Prometheus/Grafana overlay
│   ├── .env.example
│   ├── docker/                           # backend/, mediamtx/, monitoring/, scripts/
│   ├── kubernetes/                       # base/, overlays/
│   ├── mediamtx/                         # Dockerfile, mediamtx.yml, README.md
│   ├── scripts/                          # backup-postgres.ps1, restore-postgres.ps1
│   └── terraform/                        # envs/, modules/, providers/, README.md
├── tools/
│   └── stage2-2-harness/                 # LIVE WHIP/WHEP browser verification harness
│       ├── run.mjs, run-stage3.mjs, run-*.mjs, run-*.js
│       ├── setup-*.ps1
│       ├── publisher.html, viewer.html, publisher-stage3.html, viewer-stage3.html
│       ├── lib/, tests/, evidence/       # evidence/ contains browser provenance files
│       └── README.md
├── docs/                                 # 37 subdirectories, ~500+ markdown files
│   ├── overview/, architecture/, live/, features/, history/, quality/
│   ├── live-mediamtx/ (78 files), live-multiguest/ (63 files), feed-recommendation/ (32 files)
│   ├── stage-6/ (18 files), live-infrastructure/ (26 files), design-system/ (14 files)
│   ├── documentation-audit/ (3 files), database/, business/, infrastructure/, etc.
├── MOBILE_DESIGN_AUDIT.md                # CONTRADICTORY: says 2/28 pages done
├── MOBILE_DESIGN_CHECKLIST.md
├── MOBILE_DESIGN_PATTERNS.md
├── MOBILE_REDESIGN_COMPLETE.md           # CONTRADICTORY: says 40/40 pages COMPLETE
├── MOBILE_STATUS_SUMMARY.txt
├── PHASE2_UPDATE_SUMMARY.md
├── PHASE5_VALIDATION_REPORT.md           # CONTRADICTORY: says all complete
├── QUICKSTART_MOBILE_REDESIGN.md
├── README_MOBILE_AUDIT.md
├── README_MOBILE_UPGRADE_SUMMARY.md      # CONTRADICTORY: says all complete
├── README.md
├── vibe_images/                          # 10 PNG images (NOT referenced anywhere)
└── package.json, package-lock.json
```

---

## 3. Git Status Summary

- Git root is `C:/Users/Bishal`, **not** the TikNP directory. TikNP has no `.git/` of its own.
- `git status` from within TikNP reports the entire home directory as untracked/modified (OneDrive, AppData, etc.) — this is noise from the parent repo, not TikNP-specific.
- TikNP working tree changes (within TikNP): none reported as modified (the `deleted:` entries are temp files outside TikNP).
- No staged changes.
- This means **TikNP is not independently version-controlled**; cleanup candidates cannot be verified via `git diff`/`git log` within the project boundary.

---

## 4. Required Files and Directories (Category A — KEEP)

These are required by runtime, build, deployment, tests, or configuration. Do not delete.

### 4.1 Root
| Path | Reason |
|------|--------|
| `package.json` | npm workspace root, defines `dev`, `build`, `backend:dev` scripts |
| `package-lock.json` | Root lockfile (npm) |
| `.gitignore` | Ignore rules |
| `.env` | Root env (placeholders; do not modify/expose) |
| `README.md` | Project entry point |
| `docker-compose.yml` | Core stack compose (backend, postgres, redis, minio, mediamtx, auth-proxy) |
| `apps/` | Workspace member apps |
| `packages/` | Workspace member packages |
| `backend/` | Backend service |
| `infrastructure/` | Docker/K8s/Terraform/MediaMTX |
| `tools/stage2-2-harness/` | LIVE test harness (referenced in README testing section: `node tools/stage2-2-harness/run.mjs`) |
| `docs/` | Documentation (historical/audit evidence protected) |

### 4.2 Backend (required source)
| Path | Reason |
|------|--------|
| `backend/src/main.ts` | Application bootstrap |
| `backend/src/app.module.ts` | Root NestJS module (registers all modules) |
| `backend/src/data-source.ts` | TypeORM DataSource |
| `backend/src/database/migrations/*.ts` | 40 migrations (protected — TypeORM migration discovery) |
| `backend/src/auth/`, `users/`, `posts/`, `feed/`, `wallet/`, `gifts/`, `earnings/`, `withdrawals/`, `live/`, `mediamtx/`, `messaging/`, `notifications/`, `storage/`, `media-processing/`, `explore/`, `hashtags/`, `follows/`, `search/`, `sidebar/`, `music/`, `observability/`, `health/`, `admin/`, `common/` | All registered in `app.module.ts` imports |
| `backend/src/config/index.ts` | Config factories loaded by `ConfigModule` |
| `backend/test/*.verify.ts`, `backend/test/unit/*.ts` | Test files |
| `backend/nest-cli.json`, `backend/tsconfig.json`, `backend/tsconfig.build.json` | Build config |
| `backend/vitest.config.ts`, `backend/vitest.config.e2e.ts` | Test config |
| `backend/package.json`, `backend/package-lock.json` | Backend manifest + lock |
| `backend/Dockerfile` | Backend container image |
| `backend/.env.example` | Env example (protected) |

### 4.3 Frontend (required source)
| Path | Reason |
|------|--------|
| `apps/user/src/app/App.tsx` | User app route registration (all routes) |
| `apps/user/src/main.tsx` | User app entry |
| `apps/user/src/pages/*.tsx` | 41 pages, all routed in `App.tsx` |
| `apps/user/src/features/live/pages/*.tsx` | LIVE pages routed in `App.tsx` |
| `apps/user/src/components/Shell.tsx` | Root shell layout |
| `apps/user/src/components/ProtectedRoute.tsx` | Auth guard |
| `apps/user/vite.config.ts`, `apps/user/tsconfig.*.json` | Build config |
| `apps/user/package.json` | User app manifest |
| `apps/admin/src/App.tsx`, `apps/admin/src/pages/*.tsx`, `apps/admin/vite.config.ts`, `apps/admin/package.json` | Admin app |

### 4.4 Shared package
| Path | Reason |
|------|--------|
| `packages/shared/package.json` | `@tiknp/shared` manifest |
| `packages/shared/src/index.ts` | Package entry (`export * from './api/api'`) |
| `packages/shared/src/api/api.ts` | Shared API client |

> Note: `packages/shared/src/types/`, `utils/`, `components/`, `hooks/` are empty directories (no files). They are placeholders, not required for runtime but harmless.

### 4.5 Infrastructure (required)
| Path | Reason |
|------|--------|
| `infrastructure/docker-compose.yml` | Core stack |
| `infrastructure/docker-compose.live.yml` | LIVE stack overlay |
| `infrastructure/docker-compose.monitoring.yml` | Monitoring overlay |
| `infrastructure/docker-compose.logging.yml` | Logging overlay |
| `infrastructure/docker/backend/Dockerfile` | Backend image |
| `infrastructure/docker/mediamtx/Dockerfile` | MediaMTX image |
| `infrastructure/mediamtx/mediamtx.yml` | MediaMTX config (mounted in compose) |
| `infrastructure/mediamtx/README.md` | Config documentation |
| `infrastructure/.env.example` | Env example |
| `infrastructure/scripts/backup-postgres.ps1`, `restore-postgres.ps1` | DB backup/restore scripts |
| `infrastructure/kubernetes/`, `infrastructure/terraform/` | K8s/Terraform scaffolding |

---

## 5. Potentially Unused Files (Category D — Candidates)

These source files/scripts have no discovered static or dynamic references anywhere in the repository.

### 5.1 Backend one-off/debug scripts (unreferenced)

| Path | Type | Reason | Reference-search results | Dynamic/runtime analysis | Risk | Action |
|------|------|--------|-------------------------|-------------------------|------|--------|
| `backend/check-sessions.js` | Node script | Debugging script to query live_sessions for creator 259 | Zero references found across repo (grep for `check-sessions` returned no matches) | Not imported by any module; not in `package.json` scripts; standalone pg Client script | LOW | INVESTIGATE |
| `backend/check-sessions-258.js` | Node script | Debugging script to query live_sessions for creator 258 | Zero references found across repo | Same as above | LOW | INVESTIGATE |
| `backend/hash_password.ts` | TypeScript script | One-off bcrypt hash demo (`bcrypt.hash('password123', 12)`) | Zero references found across repo | Not imported; not in scripts; standalone | LOW | INVESTIGATE |
| `backend/update_passwords.js` | Node script | One-off script to update test user passwords in DB | Zero references found across repo | Not imported; not in scripts; contains hardcoded DB credentials | MEDIUM | INVESTIGATE (contains credentials) |

### 5.2 Unused static assets

| Path | Type | Reason | Reference-search results | Dynamic/runtime analysis | Risk | Action |
|------|------|--------|-------------------------|-------------------------|------|--------|
| `vibe_images/*.png` (10 files) | PNG images | `coin-vault_*.png`, `community-orbit_*.png`, `creation-cube_*.png`, `creator-studio_*.png`, `live-portal_*.png`, `social-universe_*.png`, `wallet-balance-orb_*.png`, `wallet-coin-sculpture_*.png`, `wallet-iridescent-card_*.png`, `wallet-secure-network_*.png` | Zero references found across repo (grep for `vibe_images` returned no matches) | Not in `public/` dirs; not imported by any component; not referenced in CSS `url()` or HTML | LOW | INVESTIGATE |

### 5.3 Empty directories (no files, harmless but clutter)

| Path | Type | Reason | Action |
|------|------|--------|--------|
| `packages/shared/src/types/` | Empty dir | Placeholder, no files | KEEP (placeholder) |
| `packages/shared/src/utils/` | Empty dir | Placeholder, no files | KEEP (placeholder) |
| `packages/shared/src/components/` | Empty dir | Placeholder, no files | KEEP (placeholder) |
| `packages/shared/src/hooks/` | Empty dir | Placeholder, no files | KEEP (placeholder) |
| `apps/user/src/shared/components/` | Empty dir | Placeholder, no files | KEEP (placeholder) |
| `apps/user/src/shared/hooks/` | Empty dir | Placeholder, no files | KEEP (placeholder) |
| `apps/user/src/shared/types/` | Empty dir | Placeholder, no files | KEEP (placeholder) |
| `apps/user/src/shared/utils/` | Empty dir | Placeholder, no files | KEEP (placeholder) |
| `apps/user/src/modules/public/components/` | Empty dir | Placeholder, no files | KEEP (placeholder) |

---

## 6. Obsolete or Superseded Files (Category B — Candidates)

### 6.1 Contradictory mobile redesign documentation

The following root-level documents contain **mutually contradictory claims** about the mobile redesign completion status. They cannot all be true simultaneously. Some are superseded by others.

| Path | Type | Claim | Contradiction | Risk | Action |
|------|------|-------|---------------|------|--------|
| `MOBILE_STATUS_SUMMARY.txt` | Status summary | "2/28 pages fully updated; 26/28 need mobile wrapping" | Contradicted by `MOBILE_REDESIGN_COMPLETE.md` (claims 40/40 complete) | LOW | INVESTIGATE |
| `MOBILE_DESIGN_AUDIT.md` | Design audit | Same — 2/28 complete, 26 need work | Contradicted by completion docs | LOW | INVESTIGATE |
| `MOBILE_DESIGN_CHECKLIST.md` | Checklist | Task list for pages needing updates | Implies work NOT complete, contradicted by `MOBILE_REDESIGN_COMPLETE.md` | LOW | INVESTIGATE |
| `MOBILE_DESIGN_PATTERNS.md` | Pattern library | Reference patterns | Duplicated by `QUICKSTART_MOBILE_REDESIGN.md` patterns section | LOW | INVESTIGATE |
| `README_MOBILE_AUDIT.md` | Audit index | Indexes the above audit docs | Contradicted by completion docs | LOW | INVESTIGATE |
| `MOBILE_REDESIGN_COMPLETE.md` | Completion report | Claims "40/40 pages COMPLETE, PRODUCTION READY" | Contradicted by `MOBILE_STATUS_SUMMARY.txt` (2/28) | LOW | INVESTIGATE |
| `PHASE5_VALIDATION_REPORT.md` | Validation report | Claims "349/349 PASS", build passing | Contradicted by status docs showing incomplete work | LOW | INVESTIGATE |
| `README_MOBILE_UPGRADE_SUMMARY.md` | Executive summary | Claims all 40 pages complete | Contradicted by status docs | LOW | INVESTIGATE |
| `QUICKSTART_MOBILE_REDESIGN.md` | Quick start | Claims build passing, production ready | Contradicted by status docs | LOW | INVESTIGATE |
| `PHASE2_UPDATE_SUMMARY.md` | Phase 2 report | Claims 4 core pages updated, build passed | Duplicated by `apps/user/PHASE2_RESPONSIVE_UPDATE.md` | LOW | INVESTIGATE |
| `apps/user/PHASE2_RESPONSIVE_UPDATE.md` | Phase 2 report | Claims 4 core pages updated | Duplicates root `PHASE2_UPDATE_SUMMARY.md` | LOW | INVESTIGATE |
| `PHASE3_UPDATE_SUMMARY.md` | Phase 3 report | Claims "4 of 15 pages", "IN PROGRESS" | Contradicted by `PHASE3_4_COMPLETION_REPORT.md` (COMPLETE) | LOW | INVESTIGATE |
| `PHASE3_RESPONSIVE_UPDATES.md` | Phase 3 report | Claims "3/15 pages completed", lists 12 remaining | Contradicted by completion docs | LOW | INVESTIGATE |
| `PHASE3_UPDATES_IN_PROGRESS.md` | Phase 3 report | Claims "3 of 15 pages", "IN PROGRESS" | Contradicted by completion docs | LOW | INVESTIGATE |
| `PHASE3_4_COMPLETION_REPORT.md` | Phase 3/4 report | Claims "COMPLETE - All pages updated" | Contradicted by `PHASE3_UPDATE_SUMMARY.md` (IN PROGRESS) | LOW | INVESTIGATE |
| `apps/user/PHASE3_4_COMPLETION_REPORT.md` | Phase 3/4 report | Same as above (duplicate in apps/user/) | Contradicted by status docs | LOW | INVESTIGATE |

**Analysis:** These documents represent a mobile redesign effort that appears to have been completed (per completion docs) but the status/audit docs describe it as incomplete. This is a documentation consistency issue, not necessarily unused code. The actual source files (all 40+ pages exist in `apps/user/src/pages/` and `apps/user/src/features/live/pages/`) are all routed in `App.tsx` and are **required (Category A)**. The documentation files themselves are historical records but contradict each other and need manual reconciliation.

### 6.2 Duplicate/overlapping documentation clusters (within docs/)

| Directory | File count | Observation |
|-----------|-----------|-------------|
| `docs/live-mediamtx/` | 78 files | Many overlapping `PROMPT_*`, `STAGE_*`, `PHASE_*` reports covering the same LIVE implementation timeline. Some may be superseded by later reports. |
| `docs/live-multiguest/` | 63 files | Many `PHASE_2*`, `PHASE_2C_*` reports with overlapping correction/verification content. |
| `docs/feed-recommendation/` | 32 files | Many `PHASE_*` reports covering the same recommendation engine implementation. |
| `docs/stage-6/` | 18 files | Stage 6 payment/RBAC reports with overlapping readiness/gap content. |
| `docs/live-infrastructure/` | 26 files | Infrastructure reports with overlapping architecture content. |
| `docs/design-system/` | 14 files | Design system reports with overlapping token/component audit content. |
| `docs/audit/` | 8 files | Repository documentation audit reports (cleanup plan, inventory, final report). |

These are historical/audit evidence (Category E — protected per rules). Do not delete. Some may be superseded but are retained as dated evidence per the docs/README.md convention: "Historical reports are preserved as dated evidence, not current truth."

---

## 7. Generated Artifacts (Category C)

These are build outputs, caches, logs, and compiler artifacts. They are gitignored and safe to clean (but NOT during this audit).

| Path | Type | Size relevance | Gitignored? | Action |
|------|------|----------------|-------------|--------|
| `backend/dist/` | Build output (compiled JS) | Moderate | Yes (`dist/`) | DELETE (clean build) |
| `backend/.tsbuildinfo` | TypeScript incremental build info | Small | Yes (`.tsbuildinfo`) | DELETE |
| `backend/backend-err.log` | Log file | Small | Yes (`*.log`) | DELETE |
| `backend/backend-out.log` | Log file | Small | Yes (`*.log`) | DELETE |
| `apps/user/dist/` | Build output (Vite) | Moderate | Yes (`dist/`) | DELETE |
| `apps/user/tsconfig.app.tsbuildinfo` | Build info | Small | Yes (`.tsbuildinfo`) | DELETE |
| `apps/user/tsconfig.node.tsbuildinfo` | Build info | Small | Yes (`.tsbuildinfo`) | DELETE |
| `apps/user/vite-err.log` | Vite log | Small | Yes (`*.log`) | DELETE |
| `apps/user/vite-out.log` | Vite log | Small | Yes (`*.log`) | DELETE |
| `apps/admin/dist/` | Build output (Vite) | Moderate | Yes (`dist/`) | DELETE |
| `apps/admin/tsconfig.app.tsbuildinfo` | Build info | Small | Yes (`.tsbuildinfo`) | DELETE |
| `apps/admin/tsconfig.node.tsbuildinfo` | Build info | Small | Yes (`.tsbuildinfo`) | DELETE |
| `node_modules/` | Dependencies | Very large | Yes (`node_modules/`) | DELETE (reinstall) |
| `apps/user/node_modules/` | Dependencies | Large | Yes | DELETE |
| `apps/admin/node_modules/` | Dependencies | Large | Yes | DELETE |
| `backend/node_modules/` | Dependencies | Large | Yes | DELETE |
| `packages/shared/node_modules/` | Dependencies | Small | Yes | DELETE |

Estimated space savings from generated artifacts: likely several hundred MB to 1+ GB (dominated by `node_modules/`). Not precisely measurable within timeout.

---

## 8. Duplicate Files (Category B/F)

A full content-hash duplicate scan across the repository timed out (115,000+ files dominated by `node_modules` and harness evidence). No duplicate scan was completed.

**Likely duplicate candidates (by name/size, not content-verified):**
- Multiple `vti-b-p32-visual.quant.ort` files under `tools/stage2-2-harness/evidence/_edge_pub_TEST_*/ProvenanceData/2025.10.7.5/` — these appear to be identical browser provenance files across test sessions (same filename, same directory structure). These are Category E (historical test evidence) — protected.
- `PHASE2_UPDATE_SUMMARY.md` vs `apps/user/PHASE2_RESPONSIVE_UPDATE.md` — cover the same Phase 2 changes. Content not verified identical.

**No confirmed duplicate source files** were identified during this audit. A content-hash scan excluding `node_modules/` and `tools/stage2-2-harness/evidence/` is recommended before any deletion.

---

## 9. Unused Dependency Candidates (Category D)

Dependency usage analysis was not performed (requires running `npm ls`/`depcheck` which may modify state). Notable observations:

| Observation | Detail |
|-------------|--------|
| Mixed package managers | Root + backend use `package-lock.json` (npm). `apps/user` uses `pnpm-lock.yaml` + `pnpm-workspace.yaml` (pnpm). This is inconsistent and may cause install issues. |
| Root `package.json` | Only devDependency: `concurrently`. Workspaces: `apps/*`, `packages/*`. Note: `backend/` is NOT in the workspace array — it's a standalone package. |
| Backend `@socket.io/redis-adapter` | Installed but README notes "No Socket.IO Redis adapter (single-instance realtime)". May be unused in runtime code. |
| Backend `@nestjs/mau` | DevDependency; NestJS MAU (analytics) — may be unused. |
| Frontend `hls.js` | User app dependency; used for HLS playback (LIVE). Referenced? Needs verification. |
| `apps/user` pnpm vs root npm | `apps/user` has its own `pnpm-workspace.yaml` but root uses npm workspaces. Conflicting workspace definitions. |

**No dependency can be recommended for removal without running a dependency-analysis tool.** This is a Category F (uncertain) item requiring manual confirmation.

---

## 10. Protected Files and Directories (Category E)

Per safety rules, these are protected until dependencies are fully understood. Do not delete.

| Path | Reason |
|------|--------|
| `backend/src/database/migrations/*.ts` (40 files) | TypeORM migration history. `migrationsRun: true`, `synchronize: false`. Deleting any migration breaks schema evolution. |
| `backend/.env` | Contains JWT secrets, DB credentials, MediaMTX hook secret. Do not modify or expose. |
| `backend/.env.example` | Env example (protected) |
| `.env` (root) | Contains placeholders + `MEDIAMTX_HOOK_SECRET`. Protected. |
| `apps/user/.env.development`, `apps/admin/.env.development` | App env files. Protected. |
| `infrastructure/.env.example` | Env example. Protected. |
| `infrastructure/docker-compose.yml` and overlays | Infrastructure configuration. Protected. |
| `infrastructure/docker/mediamtx/Dockerfile`, `infrastructure/mediamtx/mediamtx.yml` | MediaMTX configuration. Protected. |
| `tools/stage2-2-harness/` | LIVE test harness. Referenced in README. Contains `evidence/` (historical verification records). Protected. |
| `backend/src/wallet/`, `backend/src/earnings/`, `backend/src/withdrawals/` | Wallet and earnings ledger code. Protected. |
| `backend/src/auth/` | Authentication and authorization. Protected. |
| `backend/src/feed/`, `backend/src/explore/` | Recommendation feed event tracking. Protected. |
| `docs/history/` | Architecture decisions, implementation history, historical verification records. Protected. |
| `docs/audit/` | Audit reports (documentation cleanup plan, inventory, final report). Protected. |
| `docs/quality/SECURITY_AUDIT.md` | Security report. Protected. |
| `docs/live/LIVE_RECOVERY_AND_RELIABILITY.md` | LIVE recovery documentation. Protected. |
| `docs/live-removal/` | LIVE dependency map and full audit. Protected. |
| `package-lock.json`, `pnpm-lock.yaml` | Lockfiles. Do not delete without proving package manager. |
| `backend/package-lock.json` | Backend lockfile. Protected. |

---

## 11. Uncertain Candidates Requiring Manual Review (Category F)

| Path | Reason for uncertainty |
|------|-----------------------|
| `vibe_images/*.png` (10 files) | Not referenced by any static import, CSS, or HTML. Could be referenced dynamically at runtime or by external tooling. Needs manual confirmation before deletion. |
| `backend/check-sessions.js`, `backend/check-sessions-258.js` | Not referenced anywhere. Could be run manually by developers for debugging. Needs manual confirmation. |
| `backend/hash_password.ts`, `backend/update_passwords.js` | One-off scripts. `update_passwords.js` contains hardcoded DB credentials — needs careful handling. |
| Root-level contradictory mobile docs (14 files) | Cannot determine which are superseded without understanding the intended documentation state. Some may be historical evidence. |
| `docs/live-mediamtx/` (78 files), `docs/live-multiguest/` (63 files), `docs/feed-recommendation/` (32 files), `docs/stage-6/` (18 files) | Large clusters of potentially overlapping reports. Some may be superseded, but all are historical evidence. Requires careful review. |
| Dependency usage (all packages) | No dependency analysis performed. `depcheck` or `npm ls` needed. |
| Empty placeholder directories | Harmless but may indicate incomplete refactoring. |

---

## 12. Exact Evidence and References for Each Candidate

### Candidate 1: `backend/check-sessions.js`
- **Reference search:** `grep` for `check-sessions` across repo → **0 matches**
- **Dynamic analysis:** Standalone Node script using `pg` Client. Not imported by any TS/JS module. Not in `backend/package.json` scripts. Not referenced in Docker Compose or any script.
- **Risk:** LOW
- **Action:** INVESTIGATE (confirm not used by developers for ad-hoc debugging)

### Candidate 2: `backend/check-sessions-258.js`
- **Reference search:** `grep` for `check-sessions-258` → **0 matches**
- **Dynamic analysis:** Same as above, queries creator 258.
- **Risk:** LOW
- **Action:** INVESTIGATE

### Candidate 3: `backend/hash_password.ts`
- **Reference search:** `grep` for `hash_password` → **0 matches**
- **Dynamic analysis:** Standalone TS script (`await bcrypt.hash('password123', 12)`). Not imported, not in scripts.
- **Risk:** LOW
- **Action:** INVESTIGATE

### Candidate 4: `backend/update_passwords.js`
- **Reference search:** `grep` for `update_passwords` → **0 matches**
- **Dynamic analysis:** Standalone script with hardcoded DB credentials (`host: 'postgres'`, `user: 'tiknp'`, `password: 'tiknp_password'`). Updates `stage22creator1`, `stage22viewer1` users. Not imported, not in scripts.
- **Risk:** MEDIUM (contains credentials)
- **Action:** INVESTIGATE (do not expose credentials; remove only after confirming not used)

### Candidate 5: `vibe_images/*.png` (10 files)
- **Reference search:** `grep` for `vibe_images` → **0 matches**
- **Dynamic analysis:** Not in any `public/` directory. Not imported by any component. Not referenced in CSS `url()` or HTML. Could be referenced by external design tooling.
- **Risk:** LOW
- **Action:** INVESTIGATE

### Candidate 6: Root-level contradictory mobile docs (14 files)
List: `MOBILE_STATUS_SUMMARY.txt`, `MOBILE_DESIGN_AUDIT.md`, `MOBILE_DESIGN_CHECKLIST.md`, `MOBILE_DESIGN_PATTERNS.md`, `README_MOBILE_AUDIT.md`, `MOBILE_REDESIGN_COMPLETE.md`, `PHASE5_VALIDATION_REPORT.md`, `README_MOBILE_UPGRADE_SUMMARY.md`, `QUICKSTART_MOBILE_REDESIGN.md`, `PHASE2_UPDATE_SUMMARY.md`, `apps/user/PHASE2_RESPONSIVE_UPDATE.md`, `PHASE3_UPDATE_SUMMARY.md`, `PHASE3_RESPONSIVE_UPDATES.md`, `PHASE3_UPDATES_IN_PROGRESS.md`, `PHASE3_4_COMPLETION_REPORT.md`, `apps/user/PHASE3_4_COMPLETION_REPORT.md`
- **Evidence:** `MOBILE_STATUS_SUMMARY.txt` says "2/28 pages fully updated; 26/28 need mobile wrapping". `MOBILE_REDESIGN_COMPLETE.md` says "All 40 user-facing pages... COMPLETE... PRODUCTION READY". `PHASE3_UPDATE_SUMMARY.md` says "4 of 15... IN PROGRESS". `PHASE3_4_COMPLETION_REPORT.md` says "COMPLETE - All pages updated".
- **Risk:** LOW
- **Action:** INVESTIGATE (documentation reconciliation, not code deletion)

### Candidate 7: `backend/backend-err.log`, `backend/backend-out.log`
- **Type:** Log files (generated)
- **Gitignored:** Yes (`*.log`)
- **Risk:** LOW
- **Action:** DELETE (after audit approval)

### Candidate 8: `apps/user/vite-err.log`, `apps/user/vite-out.log`
- **Type:** Log files (generated)
- **Gitignored:** Yes
- **Risk:** LOW
- **Action:** DELETE

### Candidate 9: `.tsbuildinfo` files (5 total)
- `backend/.tsbuildinfo`, `apps/user/tsconfig.app.tsbuildinfo`, `apps/user/tsconfig.node.tsbuildinfo`, `apps/admin/tsconfig.app.tsbuildinfo`, `apps/admin/tsconfig.node.tsbuildinfo`
- **Type:** TypeScript incremental build info (generated)
- **Gitignored:** Yes
- **Risk:** LOW
- **Action:** DELETE

### Candidate 10: `dist/` directories (3 total)
- `backend/dist/`, `apps/user/dist/`, `apps/admin/dist/`
- **Type:** Build output (generated)
- **Gitignored:** Yes (`dist/`)
- **Risk:** LOW
- **Action:** DELETE (clean build)

---

## 13. Estimated Space Savings (where measurable)

| Category | Items | Estimated savings |
|----------|-------|-------------------|
| Build output (`dist/`) | 3 directories | ~10-50 MB |
| TypeScript build info (`.tsbuildinfo`) | 5 files | <1 MB |
| Log files (`*.log`) | 4 files | <1 MB |
| One-off scripts | 4 files | <100 KB |
| Unused images (`vibe_images/`) | 10 PNGs | ~1-5 MB |
| `node_modules/` | 4 directories | Several hundred MB to 1+ GB (not measured) |
| Harness evidence | `tools/stage2-2-harness/evidence/` | Large (not measured, PROTECTED) |

**Total measurable (non-protected, non-node_modules):** ~15-60 MB  
**Total including node_modules:** several hundred MB to 1+ GB (not precisely measurable)

> Precise sizes could not be measured within command timeouts due to the 115,000+ file count dominated by harness evidence and lockfile metadata.

---

## 14. Recommended Cleanup Order

**Phase 1a (Safe, LOW risk — generated artifacts only):**
1. Delete `backend/backend-err.log`, `backend/backend-out.log`
2. Delete `apps/user/vite-err.log`, `apps/user/vite-out.log`
3. Delete all `.tsbuildinfo` files (5 files)
4. Delete `dist/` directories (3 directories) — requires rebuild after

**Phase 1b (LOW risk — unreferenced scripts, needs confirmation):**
5. Investigate `backend/check-sessions.js`, `backend/check-sessions-258.js`, `backend/hash_password.ts` — delete if confirmed unused
6. Investigate `backend/update_passwords.js` — delete if confirmed unused (handle credentials carefully)
7. Investigate `vibe_images/*.png` — delete if confirmed unused

**Phase 1c (Documentation — MEDIUM risk, manual review):**
8. Reconcile contradictory mobile redesign documentation (14 files) — determine which are superseded vs historical evidence
9. Review `docs/live-mediamtx/`, `docs/live-multiguest/`, `docs/feed-recommendation/`, `docs/stage-6/` for superseded reports (do not delete historical evidence)

**Phase 2 (Dependencies — requires tooling):**
10. Run `depcheck` or equivalent on all workspaces
11. Resolve mixed package manager (npm vs pnpm) inconsistency

**Do NOT delete:** migrations, entities, `.env` files, Docker Compose, Dockerfiles, MediaMTX config, test fixtures, docs/history/, docs/audit/, docs/quality/SECURITY_AUDIT.md, lockfiles, `tools/stage2-2-harness/evidence/`.

---

## 15. Risks and Verification Requirements

### Risks
1. **Git root is at `C:/Users/Bishal`, not TikNP.** TikNP is not independently version-controlled. `git clean`/`git reset` would affect the entire home directory. **Never run destructive git commands.**
2. **`backend/update_passwords.js` contains hardcoded database credentials.** Do not expose in output; handle with care if deleted.
3. **`backend/.env` contains real secrets** (JWT secrets, DB password, MediaMTX hook secret). Never commit or expose.
4. **Mixed package managers** (npm workspaces + pnpm in `apps/user`) — removing lockfiles without determining the active package manager could break installs.
5. **TypeORM migrations** — `migrationsRun: true` with `synchronize: false`. Deleting any migration file breaks production schema deployment.
6. **`vibe_images/` and scripts** may be referenced dynamically or by external tooling not detectable via static search.
7. **Contradictory documentation** — deleting the wrong mobile design docs could remove the only record of intended design state.

### Verification Requirements (before any deletion)
1. Confirm TikNP has no independent `.git/` (verified: none exists).
2. Run dependency analysis (`depcheck`, `npm ls`, `pnpm list`) on each workspace before removing any dependency.
3. For each script candidate, search for references in shell history, CI workflows, and developer documentation.
4. For `vibe_images/`, check if any external design/build process references them.
5. For documentation, determine which reports are superseded vs. required historical evidence.
6. After deleting `dist/`, verify `npm run build` succeeds.
7. After deleting `.tsbuildinfo`, verify `tsc -b` / `nest build` succeeds.
8. Do not delete `node_modules/` without a reinstall plan.

---

## Final Verdict

**AUDIT COMPLETE — SAFE CANDIDATES IDENTIFIED**

Safe candidates identified (LOW risk, generated artifacts + clearly unreferenced scripts):
- `backend/backend-err.log`, `backend/backend-out.log`
- `apps/user/vite-err.log`, `apps/user/vite-out.log`
- `backend/.tsbuildinfo`, `apps/user/tsconfig.app.tsbuildinfo`, `apps/user/tsconfig.node.tsbuildinfo`, `apps/admin/tsconfig.app.tsbuildinfo`, `apps/admin/tsconfig.node.tsbuildinfo`
- `backend/dist/`, `apps/user/dist/`, `apps/admin/dist/`
- `backend/check-sessions.js`, `backend/check-sessions-258.js`, `backend/hash_password.ts` (INVESTIGATE first)
- `backend/update_passwords.js` (INVESTIGATE first — contains credentials)
- `vibe_images/*.png` (10 files) (INVESTIGATE first)

Items requiring more investigation before any action:
- Contradictory mobile redesign documentation (14 files)
- Dependency usage across workspaces (mixed npm/pnpm)
- Large documentation clusters in `docs/live-mediamtx/`, `docs/live-multiguest/`, `docs/feed-recommendation/`, `docs/stage-6/`

**No files were deleted, renamed, moved, or modified during this audit.** Stop and wait for approval before any cleanup operation.
