# TikNP LIVE — Remaining Gaps & Blockers

> **Status banner: Stage 4 NOT APPROVED — not production-ready.** This file lists the **current** (2026-11-27) blockers and gaps from `STAGE_4_READINESS_GATE_REPORT.md` (HEAD `d22f455`). It supersedes earlier "PASS" claims where the gate downgraded them. Failed ≠ passed; untested ≠ passed. For the dated history behind each item, see `LIVE_TESTING_AND_VERIFICATION.md`.

## Table of Contents
- [How to read this](#how-to-read-this)
- [Current blockers (2026-11-27)](#current-blockers-2026-11-27)
  - [1. Stage 3 harness broken](#1-stage-3-harness-broken)
  - [2. Stage 4.1 Test C FAIL](#2-stage-41-test-c-fail)
  - [3. Scenario A NOT TESTED](#3-scenario-a-not-tested)
  - [4. Scenario I NOT TESTED](#4-scenario-i-not-tested)
  - [5. Evidence integrity gap](#5-evidence-integrity-gap)
  - [6. Recovery browser harness stub/nonexistent](#6-recovery-browser-harness-stubnonexistent)
  - [7. Credential hygiene FAIL](#7-credential-hygiene-fail)
  - [8. live-sessions-tests exit anomaly](#8-live-sessions-tests-exit-anomaly)
- [Unverified runtime behaviors](#unverified-runtime-behaviors)
- [Missing features (product gaps)](#missing-features-product-gaps)
- [Load / scale not tested](#load--scale-not-tested)
- [Current status vs planned](#current-status-vs-planned)
- [Cross-links](#cross-links)

## How to read this

Every item below is a **current** gap as of the **2026-11-27** readiness gate. None has been closed. Where a historical report claimed PASS, the gate's reclassification is authoritative and is reflected here. Severity reflects impact on production readiness, not effort.

## Current blockers (2026-11-27)

### 1. Stage 3 harness broken

- **What:** `tools/stage2-2-harness/run-stage3.mjs` fails `node --check` with `SyntaxError: Unexpected token '}'` at `run-stage3.mjs:5`. Module integration was not completed; orphaned code remains. Extracted helpers `lib/browser-manager.mjs` and `lib/live-api-client.mjs` pass syntax but are **not integrated** into `run-stage3.mjs`.
- **Impact:** Stage 3 browser E2E **cannot be rerun**. Historical 2026-11-22 evidence (`stage3-phase1-evidence-2026-11-22T19-31-47-614Z.json`) remains valid only as *historical*; the harness is currently non-executable.
- **Severity:** **High** (blocks fresh Stage 3 runtime proof).
- **Evidence:** `node --check tools/stage2-2-harness/run-stage3.mjs` → FAIL; `node --check` on the two lib modules → PASS.

### 2. Stage 4.1 Test C FAIL

- **What:** Test C (ten concurrent END requests against one genuine LIVE session with an active WHIP publisher) is **FAIL / not valid runtime proof**. The prior run (`stage4-phase1-evidence-2026-11-22T23-59-48-697Z.json`) never reached genuine LIVE — publisher verification timed out (`verified=false`, `verification.known=true`, `verification.publishing=false`); the session (`c9ae351d-0600-4caa-a230-17b533a79786`) was stuck PUBLISHING/PREPARING. The harness used `Promise.all()` (line ~314), **not** the required `Promise.allSettled()`, and did not capture the required fields (all ten statuses/bodies, start/end timestamps/durations, final PG state/version, Redis lifecycle/viewer state, MediaMTX publisher sessions/paths, token revocation, cleanup).
- **Impact:** Concurrency safety under 10 concurrent END is a critical requirement and is **not proven**.
- **Severity:** **High**.
- **Note:** Tests A, B, D–J passed with runtime evidence; only Test C is open.

### 3. Scenario A NOT TESTED

- **What:** Stage 4.2 Scenario A (real publisher behavior across a backend restart) is **NOT TESTED**. The Stage 4.2 harness sets LIVE via a direct DB update (`createAndStartSession` does `UPDATE … SET status='LIVE'`), so **no real WHIP publisher** is involved. `run-stage4-recovery-browser.mjs` exists only as a stub that marks A NOT TESTED.
- **Impact:** Recovery path for an active publisher is code-verified but **not runtime-verified**.
- **Severity:** **Medium–High**.

### 4. Scenario I NOT TESTED

- **What:** Stage 4.2 Scenario I (real viewer presence and count reconciliation) is **NOT TESTED**. `viewer_count` was `null` in Redis; no real WHEP viewer presence was established. Requires a real browser WHEP viewer joining a LIVE session.
- **Impact:** Viewer-count reconciliation is code-verified but **not runtime-verified**.
- **Severity:** **Medium–High**.

### 5. Evidence integrity gap

- **What:** The A–I evidence file cited across Stage 4.2 docs — `tools/stage2-2-harness/evidence/stage4-phase2-evidence-2026-11-23T15-56-49-993Z.json` — was **not found** in the evidence directory. Consequently Scenarios C–H cannot be independently confirmed and are **PARTIAL / code-verified only**. Nearby files exist (`…15-29-05-404Z.json`, `…15-30-38-156Z.json`, `…16-07-53-775Z.json`) but do not cover C–H as claimed.
- **Additional integrity issues:** `STAGE_4_2_RECOVERY_AUDIT.md` reports 43 findings but lists 45 unique IDs; reconciliation docs contain self-contradictions (e.g., C4/G3 marked PASS in a table but NOT TESTED/PARTIAL later; F3 marked NOT TESTED but described as PASS in text). Treat those summaries as **PARTIAL / unreliable**, not runtime proof.
- **Impact:** Cannot mark C–H as PASS; documentation does not match on-disk evidence.
- **Severity:** **Medium** (traceability) but blocks any "all scenarios pass" claim.

### 6. Recovery browser harness stub/nonexistent

- **What:** `tools/stage2-2-harness/run-stage4-recovery-browser.mjs` is a **stub** (records NOT TESTED for A/I and exits) and is reported as **not implemented** in `STAGE_4_RECOVERY_BROWSER_HARNESS_CODE_AUDIT.md`. It provides no real browser WHIP publishing, no WHEP viewer context, and no concurrent-END implementation.
- **Missing assertions:** publisher RTP increase after recovery; viewer count vs MediaMTX readers; exactly one terminal transition under 10 concurrent END; revoked-token reuse rejection.
- **Impact:** Scenarios A, I, and Test C cannot be closed without this harness.
- **Severity:** **High** (it is the vehicle to close blockers 2–4).

### 7. Credential hygiene FAIL

- **What:** Hardcoded dev/test credentials `stage22creator1` / `TestPass123!` appear in **four harnesses** — `run-stage3.mjs`, `run-stage4-phase1.mjs`, `run-stage4-phase2.mjs`, and `run-stage4-recovery-browser.mjs` (default viewer password fallback) — and in **multiple docs** (e.g., `STAGE_4_RECOVERY_BROWSER_HARNESS_USAGE.md` and older Stage 2/3/4 reports). **Rotation has not been confirmed.** Additionally, `docker-compose.yml` publishes MediaMTX API/metrics `9997:9997` and `9998:9998` to the host (0.0.0.0/[::] bindings) — dev exposure that is risky if reused beyond trusted local dev.
- **Impact:** Exposed credentials + exposed control/metrics ports; rotation unconfirmed.
- **Severity:** **High** (security).
- **Partial mitigations already in place (code-verified only):** `live-internal.controller.ts` rejects missing hook secret in secure env; `force-terminate` guarded by `JwtAuthGuard, AdminGuard, SimpleRateLimitGuard`; sampled key evidence JSONs show no secret patterns and `live-api-client.mjs` redacts tokens. Full corpus not exhaustively proven secret-free; no production deployment config verified.

### 8. live-sessions-tests exit anomaly

- **What:** `cd backend; npx tsx test/unit/live-sessions-tests.ts` prints `live-sessions-tests: PASS` but the process **exits code 1** with a `ForbiddenException: Not session owner` stack (reported at `backend/src/live/services/live-sessions.service.ts:351`) after the PASS line. Not a clean pass; unresolved.
- **Impact:** Test signal is unreliable; CI would treat this as failure despite the PASS line.
- **Severity:** **Medium** (signal integrity).

## Unverified runtime behaviors

| Behavior | Status | Notes |
|---|---|---|
| WHEP ICE restart | **UNVERIFIED** | `checkWhepRestartSupport()` returns `false`; viewer falls back to full reconnect. MediaMTX v1.21.3 WHEP PATCH support unconfirmed. |
| Safari `replaceTrack` | **UNTESTED** | May need fallback to full publisher restart on Safari; browser-specific behavior not exercised. |
| Concurrent END + force-terminate on same session | **NOT TESTED** | Would need a race-condition harness (Stage 4.1 Test C is the closest, still open). |
| Publisher reconnect after force-terminate/kick | **NOT VERIFIED** | Token revoked; new publish would require a new token — not exercised. |
| Network partition during ICE restart | **PARTIAL** | Grace timer + retry observed in harness; not a hard gate. |
| Socket.IO `/live` realtime in browser | **NOT VERIFIED** | Handshake/events not confirmed with valid auth in a fresh run. |
| Redis viewer count multi-instance | **NOT VERIFIED** | No distributed-correctness validation. |

## Missing features (product gaps)

From `PHASE_0_COMPLETE_IMPLEMENTATION_AUDIT.md` §12 (product requirements gap) — **not implemented**:

| Feature | Status | Notes |
|---|---|---|
| HLS player (frontend) | **MISSING** | No HLS.js integration; WebRTC only. Descriptors returned by backend; no player. |
| Gifts / wallet integration in LIVE | **MISSING** | Entities exist (`total_gifts`, `gift_count`); no UI, no settlement flow. |
| Moderation controls (mute/kick/ban/report) | **MISSING** | Entities have `is_muted`/`is_banned`/state enums; no UI, no gateway events. |
| Viewer list | **MISSING** | Backend has viewer sessions; no frontend component. |
| Analytics dashboard | **MISSING** | `live_session_analytics` table exists; no UI. |
| Follow / like / share in LIVE room | **MISSING** | UI shows viewer count only. |
| Stream health / bitrate for viewers | **MISSING** | Only creator studio shows stats. |
| Recording / replay | **MISSING** | MediaMTX `record: no`; no infrastructure. |
| Multi-node / load balancing | **PLACEHOLDER** | Entities exist; no provisioning/autoscaling logic. |
| CDN / HLS scale delivery | **MISSING** | No CDN config, no HLS auth. |
| TURN / TLS (production) | **MISSING / NOT CONFIGURED** | coturn placeholder credentials; only Google STUN; no TLS. |
| Follower live notifications | **PARTIAL** | Notification module exists; no LIVE integration. |
| Private / followers-only UI indicators | **PARTIAL** | Backend enforces; frontend shows category only. |

## Load / scale not tested

| Check | Status |
|---|---|
| 100,000 concurrent viewers | **NOT TESTED** |
| 10 concurrent sessions × 5 viewers | **NOT TESTED** (planned Stage 3/10 load test) |
| Multi-viewer + publisher flap | **NOT TESTED** |
| Node autoscaling / capacity evidence | **NOT IMPLEMENTED** |

## Current status vs planned

**Status banner: Stage 4 NOT APPROVED — NOT production-ready.**

- **Runtime-verified historically (still valid as history):** Stage 2.2 (2026-11-22), Stage 3 Phase 2/3 (2026-11-22), Stage 4.1 A/B/D–J (2026-11-22).
- **Currently broken / not reproducible:** Stage 3 harness (`run-stage3.mjs`), Stage 4 recovery browser harness (stub).
- **Open blockers:** Test C; Scenario A; Scenario I; evidence integrity; credential hygiene; test-signal anomaly.
- **Unverified:** WHEP ICE restart, Safari `replaceTrack`, socket realtime, multi-instance Redis.
- **Not tested at scale:** 100k viewers.
- **Planned (design only):** HLS player, gifts/moderation/analytics/viewer-list UI, CDN, multi-node, TURN/TLS.

## Cross-links

`LIVE_OVERVIEW.md`, `LIVE_RECOVERY_AND_RELIABILITY.md`, `LIVE_SECURITY.md`, `LIVE_TESTING_AND_VERIFICATION.md`, `LIVE_REMAINING_GAPS.md` (this file), `../quality/KNOWN_ISSUES.md`.

---

**Stage 4 NOT APPROVED — NOT production-ready.**