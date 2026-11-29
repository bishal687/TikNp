# STAGE 2.5 SECURITY AND ACCESS CONTROL REPORT

**Date:** 2026-11-21 (local)
**Scope:** LIVE security/access-control audit and targeted hardening in existing TikNP LIVE stack. **No Stage 3 work implemented.**

## Outcome

STAGE 2.5 PARTIALLY VERIFIED

Rationale: targeted code-level security controls were added/fixed and unit/build checks pass, but required runtime security/E2E verification and full abuse/load validation were not executed in this pass. Existing Stage 2 media runtime blocker remains unresolved.

## Security Architecture Inspected

- Auth: ackend/src/auth/guards/jwt-auth.guard.ts, optional-jwt-auth.guard.ts, strategies/jwt.strategy.ts, uth.controller.ts, uth.service.ts.
- LIVE HTTP: ackend/src/live/controllers/live.controller.ts, controllers/live-internal.controller.ts, services/live-sessions.service.ts, DTOs in ackend/src/live/dto/*, enums/entities.
- LIVE Socket: ackend/src/live/live.gateway.ts, pps/user/src/features/live/hooks/useLiveSocket.ts.
- MediaMTX integration: ackend/src/mediamtx/*, infrastructure/docker/mediamtx/mediamtx.yml, infrastructure/mediamtx/mediamtx.yml, infrastructure/docker-compose.yml.
- Rate limiting/observability: ackend/src/common/guards/simple-rate-limit.guard.ts, ll-exceptions.filter.ts, observability/*, main.ts.
- Existing reports: Stage 2 runtime/2.2/2.3, Stage 3 gate, master tracker. **Missing:** STAGE_2_4_PRODUCTION_RELIABILITY_AND_RECOVERY_REPORT.md.

## Threats Identified / Findings

| Severity | Finding | Evidence | Status |
|---|---|---|---|
| High | Public LIVE session detail/playback/chat/count endpoints did not enforce visibility/access rules (followers/private/blocked/suspended). | Prior getSession/playback/viewerCount/listChat had no requester access checks. | Fixed in code (unit-tested). |
| High | Malformed session UUIDs could surface as 500 in LIVE routes. | Stage 2 reports noted malformed non-UUID 500; controller used raw :id. | Mitigated in controller with ParseUUIDPipe({version:'4'}) on LIVE session params. Runtime not re-verified. |
| Medium | LIVE endpoints lacked explicit per-route rate limits for create/mutate/join/heartbeat/chat/read. | No SimpleRateLimitGuard on LIVE controller before this pass. | Fixed in code with scoped in-memory guards. Distributed/runtime limits not verified. |
| Medium | Followers-only visibility was documented as not fully enforceable in LIVE service. | Prior Stage 2 report limitation. | Implemented in service using Follow accepted status; unit-tested for follower/non-follower. |
| Medium | Blocked/suspended user checks missing from LIVE view/join/chat paths. | No Block/user status checks in live service. | Implemented in service; unit-tested for blocked join and suspended chat. |
| Medium | Socket.IO gateway trusts JWT but has limited event payload validation and no socket-level rate limiting/spam controls beyond service chat throttle. | live.gateway.ts validates presence of IDs but not DTO schema/size/rate per socket event. | **Open**. |
| Medium | SimpleRateLimitGuard is process-local in-memory and keyed by IP; not distributed, no Redis/shared state, no Retry-After header. | ackend/src/common/guards/simple-rate-limit.guard.ts. | **Open/partial** for production-scale abuse prevention. |
| Low | Public getSession endpoint currently still public by route (OptionalJwtAuthGuard added) — correct for public sessions but requires careful visibility enforcement; now enforced in service. | Controller/service updated. | Fixed in code. |
| Info | LIVE gifting not implemented as end-to-end LIVE gift send flow; gift catalog/entities exist but no live gift send controller/service/wallet debit path inspected. | ackend/src/gifts/* has catalog only. | **Dependency / not implemented**. |
| Info | Stage 2 media runtime E2E remains blocked by MediaMTX WHIP auth callback timeout from prior Stage 2.2. | Prior reports. | **Open blocker**. |

## Controls Implemented (this pass)

- Added ParseUUIDPipe({version:'4'}) to LIVE session path params in ackend/src/live/controllers/live.controller.ts.
- Added SimpleRateLimitGuard scopes on LIVE routes (read/create/mutate/join/leave/heartbeat/chat/status). **Note:** in-memory, per-process, IP-keyed only.
- Added OptionalJwtAuthGuard for public-read LIVE endpoints to allow visibility enforcement with optional requester identity.
- Added service-level access checks in LiveSessionsService: ssertCanViewSession enforces private owner-only, followers-only accepted follow, blocked-user denial, suspended/deleted account denial. Applied to getSession, playback, iewerCount, listChat, join, sendChat.
- Added Follow/Block/User repository dependencies to LiveModule and LiveSessionsService.
- Extended unit tests in ackend/test/unit/live-sessions-tests.ts for visibility/access cases and adapted constructor mocks.

## Controls Still Missing / Not Verified

- Distributed/Redis-backed HTTP rate limiting with standard 429/Retry-After semantics across instances.
- Socket.IO event DTO validation, per-event/socket rate limits, message size enforcement beyond basic checks, and abuse telemetry.
- Full runtime verification for expired/revoked JWT behavior on LIVE endpoints, logout/refresh consistency during live sessions, and cross-session socket room isolation under real connections.
- Publisher token runtime verification against real MediaMTX (blocked by prior WHIP auth timeout). No claim of production publish security E2E.
- Followers-only access requires real follow graph runtime verification; current evidence is unit test only.
- LIVE gift financial flow security (idempotent debit/ledger/catalog/session attribution) — **not implemented**.
- Moderation actions (ban/mute/kick) are not verified as implemented end-to-end; schema-only capabilities must not be claimed.
- Security tests for invalid/expired JWT, cross-session socket authz, chat spam over socket, duplicate joins under concurrency, rate-limit enforcement, malformed IDs at runtime, private session access at runtime, gift idempotency.

## Files Modified

- ackend/src/live/controllers/live.controller.ts
- ackend/src/live/services/live-sessions.service.ts
- ackend/src/live/live.module.ts
- ackend/test/unit/live-sessions-tests.ts
- docs/live-mediamtx/STAGE_2_5_SECURITY_AND_ACCESS_CONTROL_REPORT.md (this report)
- docs/live-mediamtx/STAGE_2_RUNTIME_VERIFICATION_AND_COMPLETION_REPORT.md (status addendum)
- docs/live-mediamtx/STAGE_3_PREREQUISITE_GATE_REPORT.md (gate note)
- docs/live-mediamtx/TIKNP_LIVE_MASTER_IMPLEMENTATION_TRACKER.md (tracker note)

## Test Commands and Results

| Command | Result | Classification |
|---|---|---|
| cd backend; npx tsx test/unit/live-sessions-tests.ts | PASS (after adapting mocks; includes visibility/access assertions) | Unit test |
| cd backend; npx tsx test/unit/mediamtx-tests.ts | PASS (5/5) | Unit test |
| cd backend; npm run build | PASS | Build check |

## Runtime Verification Evidence

- Not executed in this pass. No live Postgres/Redis/MediaMTX/browser/socket runtime security E2E performed.
- Prior Stage 2.2 blocker remains: MediaMTX WHIP publish auth callback timeout; therefore publisher-path runtime security cannot be fully end-to-end verified.

## Known Limitations

- SimpleRateLimitGuard is in-memory per process; not suitable as sole production distributed rate limiter.
- No new DB migrations; visibility enforcement relies on existing tables/entities.
- Socket gateway security hardening incomplete (DTO validation/rate limits).
- LIVE gift flow not implemented; no financial security claims made.

## Remaining Stage 2 Blockers

- Prior Stage 2.2/2.3 blocker: real MediaMTX publish->LIVE->viewer E2E evidence missing due WHIP auth callback timeout/runtime issue.
- Stage 2.5 runtime security verification not executed.
- Explicit user approval for Stage 2 not recorded.

**Stop condition:** Stage 2.5 is not fully verified; Stage 2 not complete; Stage 3 not approved.
