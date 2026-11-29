# TikNP Documentation Cleanup Plan

## Document Control

| Field | Value |
|---|---|
| Document | TikNP Documentation Cleanup Plan |
| Path | `docs/audit/TIKNP_DOCUMENTATION_CLEANUP_PLAN.md` |
| Date | 2026-11-27 |
| Status | Proposed non-destructive reorganization; no files moved, renamed, edited, or deleted |
| Inventory | [Repository Documentation Inventory](TIKNP_REPOSITORY_DOCUMENTATION_INVENTORY.md) |
| Current-state evidence | [Implementation Audit](TIKNP_IMPLEMENTATION_AUDIT.md) |
| Feature status | [TikTok vs TikNP Feature Matrix](TIKTOK_VS_TIKNP_FEATURE_MATRIX.md) |

## 1. Objective

Create a documentation system in which a reader can distinguish:

1. Current product scope and implementation truth.
2. Requirements and proposed future scope.
3. Architecture decisions and their current validity.
4. Historical implementation/verification evidence.
5. Audit findings and remediation plans.
6. Operational runbooks and production-readiness gates.

The plan is intentionally non-destructive. Existing files remain in place during the audit. Any future move requires a reviewed migration, redirects/stub notices, link validation, and preservation of historical evidence.

## 2. Observed Documentation Problems

### 2.1 Obsolete implementation baselines

- `docs/architecture/TIKNP_ARCHITECTURE_BLUEPRINT.md:57-59` states that implementation has not started and no code exists, while the repository contains substantial React/NestJS code and migrations.
- The same blueprint specifies Flutter/Dart clients, while current clients are React 19/Vite.
- `docs/requirements/TIKNP_REQUIREMENTS_SPECIFICATION.md:35-61` reflects a pre-implementation baseline and can be mistaken for verified capability.

### 2.2 Overstated or stale readiness claims

- `README.md:74-82,180` presents broad feature areas as working/implemented without consistent end-to-end qualification.
- `docs/quality/QUALITY_STATUS.md:12,43-45` records build PASS claims that are contradicted by the current user frontend typecheck failure.
- `docs/live-multiguest/PHASE_2C_6_IMPLEMENTATION_REPORT.md` and `docs/live-multiguest/PHASE_2C_FINAL_APPROVAL_GATE.md:13,68` claim zero new TypeScript errors; the 277-test result is confirmed, but current typecheck fails on LIVE role-change imports/types.
- Phase 2C.7 Browser Verification says Docker/services are unavailable, while Environment Audit/Recovery says four core services are healthy. All agree browser scenarios were not executed.
- `README.md:186-198` lists important limitations but incorrectly says there is no Socket.IO Redis adapter; adapter support exists in current source.
- Historical verification reports remain valuable but do not automatically describe the current tree.

### 2.3 Contradictory LIVE multiguest design

- Earlier Stage 2C.3 preflight/checklist documents describe `connectionGenerationRef` as stale-snapshot protection.
- `docs/live-multiguest/PHASE_2C_3_ARCHITECTURE_CORRECTION_REPORT.md` retracts that claim because snapshots contain no provenance and Socket.IO reconnects the same object.
- The correction also removes `participant:snapshot.request` from scope because room join already emits a snapshot.
- The older documents still contain unchecked implementation steps based on the retracted design.

### 2.4 Fragmentation and duplicated subject matter

Large groups of documents exist under `docs/live-mediamtx`, `docs/live-multiguest`, `docs/live-infrastructure`, `docs/backend`, `docs/architecture`, `docs/stage-6`, `docs/design`, and `docs/design-system`. Some are current architecture, some are phase reports, and some are historical verification. Their directory location alone does not communicate evidence class or authority.

### 2.5 Inconsistent status vocabulary

Documents variously use “complete,” “implemented,” “verified,” “production-ready,” “approved,” and “working.” These terms are not interchangeable. A unit test PASS, sandbox result, browser E2E, and production launch approval must be separate evidence levels.

### 2.6 Credential exposure in documentation

`docs/live-multiguest/PHASE_2C_7_BROWSER_ENVIRONMENT_AUDIT.md:141` contains a literal local Redis credential, `docs/live-multiguest/PHASE_2C_7_THREE_BROWSER_HARNESS_REPORT.md:74` repeats hardcoded test-credential information, and `docs/live-multiguest/PHASE_2C_7_ACCOUNT_SETUP_PREFLIGHT_REPORT.md:130` includes a literal excluded-harness credential reference. The preserved `tools/stage2-2-harness/setup-test-accounts.ps1:34-40,57-60,81-86,156-165` also prints passwords/access tokens and shell-compatible assignments; older harness scripts retain literal credentials. Values are intentionally not reproduced in audit reports. Any still-valid credential must be rotated before redaction; documentation and harness source must use placeholders/environment-only inputs and pass secret scanning.

### 2.7 Account setup correction is documented but not completed

- `docs/live-multiguest/PHASE_2C_7_ACCOUNT_SETUP_PREFLIGHT_REPORT.md` describes the original credential-output setup approach.
- `docs/live-multiguest/PHASE_2C_7_ACCOUNT_SETUP_SECURITY_CORRECTION_REPORT.md` retracts unsafe output and duplicate-login fallback and records creation of `tools/stage2-2-harness/setup-test-accounts-secure.ps1`.
- The unsafe original remains executable; the safer script is syntax-only. No accounts, browser launch, harness run, or scenarios A–F occurred. Preserve both reports as dated evidence, label the correction incomplete, and require secure-script execution tests before updating status.

## 3. Documentation Classification Rules

Every project-authored Markdown file should have a visible document-control block or equivalent metadata:

| Field | Purpose |
|---|---|
| Status | Draft, current, superseded, historical, archived, proposed, or audit |
| Owner | Role/team responsible for accuracy |
| Last verified | Date of source/runtime verification, not merely file edit date |
| Evidence class | Requirement, design, source inspection, unit test, integration test, E2E, operational evidence |
| Related source | Canonical code paths, ADR, matrix IDs, or runbook |
| Supersedes / Superseded by | Explicit relationship where applicable |

Recommended status meanings:

- **Current:** authoritative for its stated subject and verified against current source.
- **Draft:** direction under review; not an implementation claim.
- **Proposed:** future plan only; not approved scope.
- **Historical:** accurate record of a past run or phase; retained without implying current status.
- **Superseded:** replaced by a named newer document; retained for traceability.
- **Archived:** no longer operationally relevant but preserved.
- **Audit:** point-in-time evidence and findings; does not modify source truth.

## 4. Source-of-Truth Hierarchy

When documents conflict, use this order:

1. Current source, migrations, configuration, and reproducible runtime/test evidence.
2. Current approved architecture decisions and product policy.
3. Current feature matrix and consolidated quality/readiness dashboard.
4. Current feature specifications and operational runbooks.
5. Historical phase reports and verification records.
6. Early requirements/architecture baselines and superseded plans.

A higher item does not erase history. It means the lower item must be labeled with its evidence date and limitations.

## 5. Proposed Future Structure

This is a target taxonomy, not an instruction to create every file or move anything now.

```text
docs/
  overview/
    PRODUCT_VISION.md
    PRODUCT_SCOPE.md
    FEATURE_CATALOG.md
    TIKTOK_FEATURE_REFERENCE.md

  comparison/
    TIKTOK_VS_TIKNP_MASTER_MATRIX.md
    TIKNP_FEATURE_GAP_ANALYSIS.md
    REGIONAL_FEATURE_AVAILABILITY.md

  architecture/
    SYSTEM_ARCHITECTURE.md
    FRONTEND_ARCHITECTURE.md
    BACKEND_ARCHITECTURE.md
    DATABASE_ARCHITECTURE.md
    REALTIME_ARCHITECTURE.md
    MEDIA_ARCHITECTURE.md
    SCALABILITY_ARCHITECTURE.md
    decisions/

  features/
    authentication/
    accounts/
    profiles/
    social-graph/
    video-creation/
    video-editing/
    video-feed/
    recommendations/
    interactions/
    search-discovery/
    sounds/
    live/
    live-multiguest/
    live-games/
    messaging/
    notifications/
    creator-studio/
    monetization/
    wallet/
    gifts/
    commerce/
    advertising/
    moderation/
    privacy/
    accessibility/

  implementation/
    IMPLEMENTATION_ROADMAP.md
    PHASE_DEPENDENCIES.md
    API_CATALOG.md
    DATABASE_SCHEMA.md
    INTEGRATION_PLAN.md

  testing/
    TEST_STRATEGY.md
    FEATURE_VERIFICATION_MATRIX.md
    PERFORMANCE_REQUIREMENTS.md
    SECURITY_TEST_PLAN.md

  operations/
    DEPLOYMENT.md
    MONITORING.md
    BACKUP_AND_RECOVERY.md
    PRODUCTION_READINESS.md

  history/
    implementation-reports/
    verification-records/
    superseded-decisions/

  audit/
    [point-in-time audit deliverables]
```

Avoid creating empty files merely to match the tree. Create a document only when it has a clear owner, audience, and source-of-truth role.

## 6. Non-Destructive Migration Strategy

### Step 1 — Inventory and classify

- Record every `.md`/`.mdx` path, title, subject, related module, date, status, evidence class, duplicates, and contradictions.
- Mark project-authored documentation separately from dependency/generated documentation.
- Keep exact original paths in the inventory.

### Step 2 — Add authority notices without moving files

For superseded documents, add a short notice at the top:

```md
> **Superseded:** This document records the 2026-10-29 pre-implementation baseline.
> Current architecture and implementation evidence are maintained in
> [current document](../architecture/SYSTEM_ARCHITECTURE.md).
> Retained for historical traceability.
```

For historical verification:

```md
> **Historical evidence:** This report describes a specific dated run.
> It does not establish current production readiness.
```

### Step 3 — Consolidate current truth

- Update the README to link to the current matrix, quality dashboard, known issues, and production-readiness gate.
- Designate one current document per subject; other documents link to it instead of restating status.
- Keep architecture decisions in an ADR register with explicit accepted/superseded status.
- Keep the TikTok reference separate from TikNP requirements and implementation claims.

### Step 4 — Reorganize only after link-safe migration

- Move in small reviewed batches.
- Preserve git history; do not rewrite history.
- Add stub/redirect notices at old paths when external links may exist.
- Update all relative links and anchors.
- Validate links and document references in CI.
- Do not combine historical evidence into a summary that loses dates, commands, or limitations.

### Step 5 — Establish governance

- Require document-control metadata for new current/historical documents.
- Require an evidence link for any “complete,” “verified,” or “production-ready” claim.
- Require a matrix ID for feature status changes.
- Require an ADR for architecture/technology changes.
- Periodically review stale dates, broken links, duplicate titles, and unsupported claims.

## 7. Known Duplicate/Contradiction Clusters to Resolve

| Cluster | Problem | Canonical future authority | Preservation action |
|---|---|---|---|
| Architecture baseline vs current system | Flutter/no-code baseline conflicts with React/NestJS implementation | Current System Architecture + ADR register | Label blueprint historical/superseded |
| Requirements vs implementation | Required E2EE/moderation/payout/etc. can be mistaken for current capability | Product scope + feature matrix | Label requirements as target, not status |
| README vs quality status | Broad “working” claims conflict with current defects | Quality dashboard + matrix + known issues | Qualify README status and link evidence |
| Build PASS history vs current typecheck | Stale PASS claim, including Phase 2C.6 “zero new errors” despite current LIVE type failures | Current CI verification matrix | Mark old PASS as dated historical evidence; link current failed check |
| Phase 2C.7 environment verdicts | Browser Verification says stopped/unreachable; Environment Audit/Recovery says healthy | Current environment/readiness record | Preserve both as point-in-time observations; do not infer browser execution |
| Phase 2C.7 browser/capacity evidence | Prepared three-browser harness can be overread as multiguest proof; join/gates/snapshot fields, initial leave/end throws, and CDP false-result handling were corrected, but bearer authentication, viewer privilege, startup order, snapshot-ID comparison, required track/byte proof, and post-cleanup persisted PASS evidence remain defective | Current LIVE verification matrix | State one publisher plus two viewers, zero executed scenarios, no 16-person proof, and the exact remaining source defects |
| Final correction/re-audit/two-findings/approval chain | Later reports correctly identify several targeted corrections and declare every finding PASS, but current source still sends a placeholder bearer, redacts snapshot IDs before comparison, starts viewers early, does not require received media, evaluates cleanup before assignment, and writes evidence before cleanup | Current source and verification matrix, with all reports retained as dated history | Mark aggregate approval and cleanup-persistence claims contradicted; retain accurate targeted findings; require corrected golden-path/negative tests with persisted post-cleanup PASS evidence |
| Account setup preflight vs security correction | Original script behavior is retracted, but unsafe script remains and safe replacement is syntax-only; comments/report also describe the wrong success-field location although code checks the correct top-level field | Current harness security and verification record | Preserve both reports; correct the contract wording; label correction incomplete; retire unsafe executable after secure tests pass |
| Credential exposure in Phase 2C.7 reports and harness | Literal local/test credential information appears in documentation and scripts; setup prints passwords/tokens; current guest configs receive the host publish token | Secret-management and documentation-hygiene policy | Rotate still-valid values, redact without reproducing them, enforce least-privilege configs, remove secret output/hardcoding after replacement tests, preserve non-sensitive history |
| Socket.IO adapter claim | README says absent; source contains adapter | Current realtime architecture | Correct current summary; preserve old limitation history |
| Stage 2C.3 preflight vs correction | Retracted generation/provenance design | Correction report, then future reviewed design | Mark preflight/checklist superseded |
| LIVE phase/readiness reports | Many phase reports with different gates | Current LIVE readiness dashboard | Retain reports as dated evidence |
| Stage 6 gift/admin reports | Gift PASS/RBAC placeholder can be overread | Current matrix + quality status | Label runtime/concurrency limitations |
| Design system vs design audits/history | Mixed current tokens and historical audits | Current design system + audit index | Keep audits/history separate |
| Backend/infrastructure guides | Potential overlap on config/deployment | Current backend/operations docs | De-duplicate only after link review |

## 8. Documentation Cleanup Phases

### Phase A — Correct authority labels

**Scope:** add status/evidence/supersession notices to known obsolete or contradictory documents; rotate any still-valid credential exposed in Phase 2C.7 reports or harness scripts, then redact without copying values into cleanup discussions; mark the unsafe setup script deprecated only after the secure replacement passes no-secret-output, duplicate-abort, local-endpoint, and registration tests.

**Risk:** LOW for labels; MEDIUM for credential handling because rotation can affect local/shared services and must be verified.

**Acceptance:** a reader can identify the current authority without deleting history, no current report reproduces a live credential, and executable harness paths cannot silently fall back to the unsafe setup behavior.

### Phase B — Reconcile consolidated status

**Scope:** align README, quality dashboard, known issues, LIVE readiness, Phase 2C.6/2C.7 status reports, audit-findings correction claims, final PASS/cleanup gate findings, final findings correction, independent re-audit, two-findings correction, final approval claims, account-setup correction status, and feature matrix with current source/test/environment evidence. Record the corrected registration contract as top-level `success`; distinguish targeted source corrections from executed room-join/snapshot/media/cleanup proof; explicitly retract unsupported aggregate approval claims while preserving the reports as history.

**Risk:** MEDIUM because status wording affects stakeholder decisions.

**Acceptance:** no current document claims a failing build passes, a retracted design is valid, an untested feature is production-ready, or a harness PASS is valid while authenticated requests, least-privilege viewer configs, per-role gates, snapshot comparison, strict session-status checks, received-media proof, or persisted post-cleanup PASS evidence are defective.

### Phase C — Create missing canonical indexes

**Scope:** only create indexes/catalogs that have clear value: API catalog, database schema overview, testing verification matrix, operations readiness index.

**Risk:** LOW–MEDIUM.

**Acceptance:** each index links to evidence and avoids duplicating detailed architecture or historical reports.

### Phase D — Link-safe directory migration

**Scope:** move current documents into the target taxonomy in reviewed batches; add old-path notices.

**Risk:** MEDIUM due to links, external references, and automation.

**Acceptance:** zero broken internal links; old paths remain informative; history preserved.

### Phase E — Automated documentation governance

**Scope:** CI checks for metadata, broken links, duplicate IDs, stale status claims, missing evidence references, and secrets in Markdown/MDX, executable harness scripts, or generated evidence. Secret-scan output must report locations/rules, never matched values.

**Risk:** LOW.

**Acceptance:** new documentation cannot silently introduce contradictory current status or credential material.

## 9. Naming and Writing Conventions

- Use `UPPER_SNAKE_CASE.md` for canonical documents.
- Use dated names for historical reports, for example `STAGE_4_2_RUNTIME_VERIFICATION_REPORT_2026-11-23.md` when a new historical record is created.
- Use stable matrix IDs in feature documentation.
- Distinguish “implemented,” “tested,” “verified,” and “production-ready.”
- Record exact command, environment, date, and limitations for verification claims.
- Do not store secrets or sensitive personal data in reports; use named placeholders and rotate still-valid values before redaction.
- Secret-scanning output must identify file/rule/line only, never print the matched credential.
- Prefer links to canonical evidence over copied status tables.
- Avoid multi-page documents that merely repeat the same roadmap or architecture.
- Keep superseded documents intact and clearly labeled.

## 10. Validation Checklist for Future Cleanup

- [ ] Every Markdown/MDX file is in the inventory.
- [ ] Every document has a status/evidence classification.
- [ ] Every current feature claim links to matrix/evidence.
- [ ] Every superseded document names its replacement.
- [ ] Historical reports retain date, environment, and limitations.
- [ ] No broken internal links or anchors.
- [ ] README, quality dashboard, matrix, and roadmap use consistent statuses.
- [ ] LIVE correction report is authoritative over retracted Stage 2C.3 design.
- [ ] Phase 2C.6 test/typecheck claims and Phase 2C.7 environment/browser/final-correction claims are reconciled with current evidence.
- [ ] Credential rotation/redaction is complete; host publish tokens are never supplied to viewer configs; documentation/harness/generated-evidence secret scans pass without printing values.
- [ ] The harness uses real bearer tokens only in memory, provides read-only viewer configs and restricted config retrieval, preserves comparison evidence before redaction, starts viewers only after host verification/guest REST join, asserts every role's join/snapshot/track/increasing-media-byte evidence plus mandatory lifecycle/state checks, selects the correct CDP page target, verifies explicit cleanup completion, and persists post-cleanup evidence as a mandatory PASS condition on success and failure. MediaMTX/Redis are either asserted or explicitly classified `NOT_TESTED`, never implied verified.
- [ ] The safe account-setup script has executed no-secret-output, duplicate-abort, local-endpoint, and registration tests; the unsafe original cannot be mistaken for the current path; registration-response wording matches the top-level `success` contract.
- [ ] No document claims untested sandbox/local behavior is production proof.
- [ ] No source, schema, environment, or infrastructure change is hidden inside a documentation cleanup.

## 11. Audit Boundary

This cleanup plan does not move, rename, edit, or delete existing documentation. The eight audit reports are new point-in-time deliverables. Their final counts, exact inventory, and cross-link validation are recorded in the inventory and executive summary. Concurrent multiguest source/report changes were observed and disclosed; no pre-existing document outside `docs/audit/` was changed by this audit.
