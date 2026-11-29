# TIKNP_LIVE_PHASE_1_DEPLOYMENT_AND_TESTING_DESIGN.md

**TikNP LIVE — Phase 1: Deployment and Testing Design**
**Status:** Design only — no deployment config, infra, Docker, test files, or CI changes.
**Scope:** Dev/prod deployment targets, ports, TLS, secrets, health checks, scaling, benchmarking plan for the 16-person interactive room + large-audience broadcast.
**Phase 1 boundary:** Specification only. No installation, no Docker changes, no env changes, no test creation. Implementation in later phases.

---

## 1. Design principles

| Principle | Statement |
|-----------|-----------|
| Additive infra only | New services (LiveKit SFU, egress, TURN) additive; existing MediaMTX/backend compose preserved |
| One media plane at a time | MediaMTX for broadcast/HLS retained; LiveKit SFU for interactive room behind feature flag |
| Secrets via env only | JWT/hook/TURN secrets never committed; `.env.example` placeholders must be rotated before prod |
| Simulated vs real separated | Simulated (HTTP/Socket.IO only) vs real WebRTC test evidence never mixed in capacity claims |
| Backend is source of truth | Session/capacity/participant state in PostgreSQL; SFU state ephemeral, reconciled on start/end |

---

## 2. Source references

- Phase 0 System Audit section 1.4: `docs/live-mediamtx/TIKNP_LIVE_PHASE_0_SYSTEM_AUDIT.md` (deployment/infra config)
- Phase 0 Media Architecture Comparison section 3-4: `docs/live-mediamtx/TIKNP_LIVE_PHASE_0_MEDIA_ARCHITECTURE_COMPARISON.md`
- Phase 0 Implementation Roadmap section 5: `docs/live-mediamtx/TIKNP_LIVE_PHASE_0_IMPLEMENTATION_ROADMAP.md` (testing strategy)
- Root compose: `docker-compose.yml`
- MediaMTX config: `infrastructure/docker/mediamtx/mediamtx.yml`
- MediaMTX Dockerfile: `infrastructure/docker/mediamtx/Dockerfile` (pins 1.21.3)
- Backend build: `backend/` (NestJS 12)
- Frontend build: `apps/user/` (React 19 + Vite)
- LiveKit deployment docs: https://docs.livekit.io/deploy/self-hosting
- LiveKit egress docs: https://docs.livekit.io/egress/overview
- LiveKit ports: 7880/7881 (HTTP/HTTPS), 50000-60000 (RTC/UDP), 3478 (STUN), 5349/443 (TURN/TLS)

---

## 3. Port and service matrix

| Service | Port(s) | Protocol | Exposure | Notes |
|---------|---------|----------|----------|-------|
| Backend (NestJS) | 3001 | HTTP | Internal + external | `/api/v1/live`, Socket.IO `/live` |
| PostgreSQL 16 | 5432 | TCP | Internal only | Source of truth |
| Redis 7 | 6379 | TCP | Internal only | Presence, rate limits, chat |
| MinIO | 9000/9001 | HTTP | Internal | Object storage (recordings, gifts) |
| MediaMTX | 8889 | HTTP | Internal | WebRTC signaling (WHIP/WHEP) |
| MediaMTX | 8189 | UDP | Internal | WebRTC ICE |
| MediaMTX | 8888 | HTTP | Internal + CDN | LL-HLS output |
| MediaMTX | 8554 | TCP | Internal | RTSP |
| MediaMTX | 9997 | TCP | Internal | API (auth hook target) |
| MediaMTX | 9998 | TCP | Internal | Metrics |
| LiveKit SFU | 7880 | HTTP | External | Client SDK connection |
| LiveKit SFU | 7881 | HTTPS | External | TLS client connection |
| LiveKit SFU | 50000-60000 | UDP | External | RTC media |
| LiveKit TURN | 3478 | UDP | External | STUN |
| LiveKit TURN | 5349/443 | TCP/TLS | External | TURN over TLS |
| LiveKit egress | (separate) | — | Internal | Redis queues, S3 output |
| coturn (optional) | 3478/5349 | UDP/TCP | External | Not configured; placeholder creds |

**Network:** All services on `tiknp-network` bridge (existing). LiveKit SFU and MediaMTX on same network; backend bridges both.

**TLS:** Terminate at ingress/load balancer (443 → 7881 for LiveKit, 443 → 3001 for backend). MediaMTX API (9997) internal-only; not exposed publicly.

---

## 4. Deployment topology (Mermaid)

### 4.1 Development (single host, docker compose)

```mermaid
flowchart TB
    subgraph Host["Dev host (docker compose)"]
        subgraph AppNet["tiknp-network"]
            BE[backend:3001]
            PG[postgres:16:5432]
            RD[redis:7:6379]
            MM[mediamtx:8889/8189/8888/8554/9997/9998]
            MINIO[minio:9000/9001]
            LK[livekit-server:7880/7881/50000-60000/3478/5349]
            LKE[livekit-egress]
            CT[coturn:3478/5349 - optional, placeholder creds]
        end
    end

    BE <--> PG
    BE <--> RD
    BE --> MM
    BE --> LK
    MM --> BE
    LK <--> RD
    LKE --> RD
    LKE --> MINIO

    style LK fill:#f3e5f5,stroke:#7b1fa2
    style MM fill:#fff3e0,stroke:#ef6c00
    style CT fill:#ffebee,stroke:#c62828
```

### 4.2 Production (multi-region, behind ingress)

```mermaid
flowchart TB
    subgraph Ingress["Ingress / TLS termination (443)"]
        LB[Load Balancer]
    end

    subgraph RegionA["Region A"]
        subgraph BackendTier["Backend tier (NestJS xN)"]
            BE1[backend-1:3001]
            BE2[backend-2:3001]
        end
        subgraph SFUTier["LiveKit SFU tier (xN)"]
            LK1[livekit-1]
            LK2[livekit-2]
        end
        RD[(Redis - shared)]
        PG[(PostgreSQL - primary/read replicas)]
    end

    subgraph RegionB["Region B (optional)"]
        LKB[livekit-B]
    end

    LB --> BE1
    LB --> BE2
    LB --> LK1
    LB --> LK2
    BE1 --> PG
    BE2 --> PG
    BE1 --> RD
    BE2 --> RD
    LK1 --> RD
    LK2 --> RD
    LKB --> RD

    style PG fill:#e8f5e9,stroke:#2e7d32
    style RD fill:#e3f2fd,stroke:#1565c0
```

---

## 5. Secrets management

| Secret | Env variable | Default (dev) | Prod requirement |
|--------|--------------|---------------|------------------|
| JWT access secret | `JWT_ACCESS_SECRET` | `change-in-production` | **Must rotate**; never commit |
| JWT refresh secret | `JWT_REFRESH_SECRET` | `change-in-production` | **Must rotate**; never commit |
| MediaMTX hook secret | `MEDIAMTX_HOOK_SECRET` | placeholder | **Must rotate**; never commit |
| LiveKit API key | `LIVEKIT_API_KEY` | — | Required for SFU tokens |
| LiveKit API secret | `LIVEKIT_API_SECRET` | — | Required for SFU tokens |
| TURN credentials | `LIVEKIT_TURN_*` | empty | Required for restrictive NAT |
| Egress storage creds | `EGRESS_S3_*` | — | Required for recordings |

**Rules:**
- No secrets in git; `.env.example` contains placeholders only.
- `.env` not committed; provided per environment.
- Secrets never logged or printed.
- Rotation plan required before production (unknown process — see open unknowns).

---

## 6. Health checks

| Service | Endpoint | Method | Criteria |
|---------|----------|--------|----------|
| Backend | `/health` | GET | 200 + DB/Redis connectivity |
| MediaMTX | `http://127.0.0.1:9997/v3/config/global/get` | GET | 200 (existing compose healthcheck) |
| LiveKit SFU | `/` or metrics | GET | 200 + node ready |
| LiveKit egress | health endpoint | GET | 200 + Redis connectivity |
| Redis | `PING` | RESP | `PONG` |
| PostgreSQL | `SELECT 1` | SQL | row returned |

- `depends_on` with `service_healthy` for backend (postgres, redis).
- MediaMTX depends_on backend healthy (existing pattern preserved).
- LiveKit SFU depends_on Redis healthy.

---

## 7. Scaling design

| Component | Scaling strategy | Notes |
|-----------|-----------------|-------|
| Backend | Horizontal (xN instances) | Requires Socket.IO Redis adapter (Phase 2) for room/presence consistency |
| LiveKit SFU | Horizontal (xN nodes) | Rooms pinned to one node; Redis for cross-node state; regional deployment |
| MediaMTX | Single origin + CDN shield | LL-HLS fan-out via CDN for large audience |
| Redis | Single + read replicas / cluster | Presence TTL, rate limits, chat |
| PostgreSQL | Primary + read replicas | Session/participant source of truth |

**Capacity per SFU node:** LiveKit standard room supports 16 participants natively; load-test to determine concurrent rooms per node (Phase 9/10).

---

## 8. Testing strategy

### 8.1 Test categories

| Category | Tools | Media type | Purpose |
|----------|-------|------------|---------|
| Unit tests | Jest / NestJS testing | None | Service logic: capacity enforcement, role checks, battle state machine |
| API/contract tests | Supertest | None | New endpoints, 409 capacity reject, 403 authorization |
| Socket.IO tests | socket.io-client (simulated) | None | Participant events, duplicate handling, reconnect, count consistency |
| Simulated WebRTC clients | HTTP/Socket.IO only | Simulated (no RTCPeerConnection) | Capacity, battle, game, gift flows |
| Real WebRTC participants | Browser harness (`tools/stage2-2-harness`) | Real (RTCPeerConnection) | 16 participants, layouts, 17th reject, TURN fallback, ICE restart, reconnect |
| Recovery tests | Restart backend/Redis/SFU | None | Session/participant state reconciled; no data loss |
| Load tests | k6 / artillery + browser harness | Mixed | N concurrent 16-person rooms; M large-audience HLS viewers |
| Security tests | Custom scripts | None | JWT/hook validation, rate limits, capacity bypass, moderation bypass |

### 8.2 Simulated vs real WebRTC (must be separated)

- **Simulated:** HTTP + Socket.IO clients only; no `RTCPeerConnection`; used for API, capacity, battle, game, gift flows.
- **Real WebRTC:** Actual browser `RTCPeerConnection` publishing/subscribing media; used only for media-plane verification (Phase 3, Phase 10).
- Evidence JSONs must label each test as `simulated` or `real-webrtc`; never mix them in capacity claims.

### 8.3 Existing evidence to preserve (do not modify/delete)

- `tools/stage2-2-harness/evidence/*.json` — single-publisher WebRTC evidence
- `backend/test/unit/live-sessions-tests.ts` (33/33 PASS)
- `backend/test/unit/mediamtx-tests.ts` (5/5 PASS)
- `docs/live-mediamtx/*` stage reports — reference only

### 8.4 Benchmarking plan

| Metric | Target | Measurement |
|--------|--------|-------------|
| Concurrent 16-person rooms | N (to be load-tested) | Real WebRTC clients per SFU node |
| Large-audience HLS viewers | M (to be load-tested) | MediaMTX/CDN concurrent viewers |
| 17th participant reject latency | < 200ms | Backend 409 response time |
| Participant join-to-first-frame | < 2s | LiveKit SFU selective forwarding |
| ICE restart / reconnect | < 5s | Client reconnection + re-join |
| CPU per 16-person room | % (to be measured) | SFU node utilization |
| Bandwidth per 16-person room | Mbps (to be measured) | SFU egress/ingress |

**Baseline:** No load-test benchmarks exist yet; first benchmarks established in Phase 9/10.

---

## 9. CI / build pipeline (existing, unchanged)

| Step | Command | Status |
|------|---------|--------|
| Backend build | `nest build` | PASS |
| Backend typecheck | `tsc --noEmit` | PASS (TS5107 deprecation warning only) |
| Backend unit tests | `npm test` (live) | 33/33 PASS |
| Frontend typecheck | `tsc -b` | PASS |
| Frontend build | `npm run build` | PASS |

No CI changes in Phase 1. New test files added in implementation phases must keep existing tests passing.

---

## 10. Failure scenarios (deployment)

| Scenario | Detection | Mitigation |
|----------|-----------|------------|
| LiveKit SFU node down | Health check fail / node absent | Feature-flag off interactive room; fall back to MediaMTX broadcast |
| Redis down | Presence TTL failures | Fall back to DB viewer count; degrade gracefully |
| PostgreSQL down | DB connection errors | Backend unhealthy; ingress stops traffic |
| MediaMTX version conflict | Cannot confirm 1.21.3 vs v1.15.0 | Mark UNKNOWN; verify before Phase 3 |
| TURN not configured | ICE failure on restricted NAT | STUN-only fallback; relay media may fail |
| Egress service failure | Egress job stuck / Redis queue backup | Recording unavailable; interactive room continues |
| Backend restart mid-session | `recoverRuntimeState()` on init | Reconcile PG state; SFU ephemeral rebuilt from DB |
| Socket.IO no Redis adapter | Multi-instance room/presence inconsistency | Single-instance only until Phase 2 adapter added |

---

## 11. Acceptance criteria (Phase 1 design)

| # | Criterion |
|---|-----------|
| AC-1 | Port/service matrix for dev and prod documented (backend, MediaMTX, LiveKit SFU, TURN, egress, Redis, Postgres, MinIO) |
| AC-2 | Deployment topology (dev single-host + prod multi-region) documented with Mermaid diagrams |
| AC-3 | Secrets matrix (JWT, hook, LiveKit, TURN, egress) documented with rotation rules |
| AC-4 | Health checks for all services documented |
| AC-5 | Scaling strategy per component documented |
| AC-6 | Testing strategy (unit, API, Socket.IO, simulated vs real WebRTC, recovery, load, security) documented |
| AC-7 | Benchmarking plan with metrics and targets documented |
| AC-8 | Existing CI/build pipeline documented; no changes |
| AC-9 | Deployment failure scenarios with detection/mitigation documented |
| AC-10 | Simulated vs real WebRTC evidence separation rule documented |
| AC-11 | No deployment config, infra, Docker, env, or test changes made in this design phase |

---

## 12. Migration / rollback strategy

- **Additive infra:** LiveKit SFU, egress, TURN added alongside existing MediaMTX/backend; nothing removed.
- **Feature flags:** Interactive room, LiveKit SFU client gated behind flags.
- **Rollback:** Disable LiveKit flag → clients fall back to MediaMTX WHEP broadcast (already working).
- **Database:** Additive migrations only; drop unused additive tables only after separate approved migration plan.
- **No rollback requires modifying Phase 0 audit documents.**

---

## 13. Open unknowns (do not assume)

1. **MediaMTX authoritative version:** 1.21.3 (root compose) vs v1.15.0 (docs) — UNKNOWN. Confirm before Phase 3.
2. **Running stack:** Whether local `docker compose up` exists for non-destructive verification — UNKNOWN.
3. **TURN deployment:** coturn or managed TURN — UNKNOWN.
4. **Socket.IO Redis adapter:** Confirm no `createAdapter`/Redis adapter before adding in Phase 2.
5. **SFU vendor final selection:** LiveKit recommended; mediasoup fallback — team expertise/pricing review pending.
6. **Secret rotation process:** JWT/hook/TURN rotation process unknown; required before production.
7. **Load-test benchmarks:** No existing benchmarks; first measurements in Phase 9/10.
8. **K8s/terraform skeletons:** `infrastructure/kubernetes` and `infrastructure/terraform` exist as skeletons; not wired into app runtime; production deployment path TBD.

---

**End of Phase 1 Document 4 — Deployment and Testing Design. Design only; no changes made.**