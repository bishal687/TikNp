# 03_TIKNP_CURRENT_SYSTEM_AUDIT.md

**Date:** 2026-11-14  
**Basis:** Direct inspection of `apps/user`, `backend`, root/infra configs, migrations/entities, and prior audit docs (`docs/live-removal/*`, `docs/live-infrastructure/*`).

## 1. Frontend (TikNP React + TypeScript + Vite)

| Area | Findings | Status |
|---|---|---|
| Stack & tooling | React 19, TS 5.6, Vite 6, Tailwind 4, react-router v7, lucide-react, socket.io-client | IMPLEMENTED |
| App bootstrap | `main.tsx` providers: Auth, AuthModal, SidebarData, Guest; BrowserRouter | IMPLEMENTED |
| Routing | `App.tsx` and `app/App.tsx` both define routes (duplication); currently no `/live` streaming routes | PARTIAL (drift risk) |
| Shell/navigation | `components/Shell.tsx`, sidebar styles; LIVE nav removed from source | IMPLEMENTED |
| API layer | `services/api.ts` REST client with JWT, timeout, 401 handling; wallet service present | IMPLEMENTED |
| Auth UX/guards | `AuthContext`, `ProtectedRoute`, `AuthModal`, guest flows | IMPLEMENTED |
| Realtime client | Socket.IO to `/chat` via `SidebarDataContext` | IMPLEMENTED (chat) |
| Media/posts | Upload, video detail, feed/post interactions, storage-backed flows | IMPLEMENTED (VOD) |
| LIVE UI | Pages/components for discovery/room/broadcast/creator/moderation removed from source; `Studio.tsx` and other surfaces may need LIVE entry points in future | NOT IMPLEMENTED (current) |
| WebRTC/HLS playback | No `RTCPeerConnection`/WHIP/WHEP/HLS.js integration for LIVE in source scan | NOT IMPLEMENTED |

## 2. Backend (NestJS)

| Area | Findings | Status |
|---|---|---|
| Framework/config | NestJS 12, global prefix `api/v1`, CORS, validation pipe, ConfigModule namespaces | IMPLEMENTED |
| Auth | JWT access/refresh, Passport/JWT strategy, guards, refresh tokens | IMPLEMENTED |
| Database | TypeORM + Postgres, `synchronize:false`, `migrationsRun:true` | IMPLEMENTED |
| Redis | ioredis used (messaging presence/coordination, media-processing jobs) | PARTIAL (no shared adapter/module abstraction) |
| WebSockets | `MessagingGateway` `/chat` only (JWT handshake, rooms, presence, typing/read/send) | PARTIAL (messaging only) |
| Domain modules | auth, users, follows, posts/feed/explore/search/hashtags, notifications, messaging, wallet, gifts (catalog), earnings, withdrawals, sidebar, storage, media-processing, health | IMPLEMENTED (varying depth) |
| LIVE domain | No live/streaming modules, controllers, gateways, or entities registered in source | NOT IMPLEMENTED |
| Gifts/economy integration | `GiftService/Controller` catalog-only; wallet ledger/earnings/withdrawals exist; historical live-coupled fields remain in entities/migrations | PARTIAL (LIVE send flow absent) |
| Health/ops | Basic DB health check; no streaming node health, no Prometheus metrics endpoint verified | PARTIAL |

## 3. Database (PostgreSQL, TypeORM)

| Area | Findings | Status |
|---|---|---|
| Conventions | BIGINT identity PKs, UUID `public_id` in key entities, timestamptz audit fields, FKs/indexes per migrations | IMPLEMENTED |
| Core tables/entities | users/auth/privacy/blocks, social graph, posts/media/comments/likes/saves/shares/views/reports/hashtags/mentions, messaging, notifications, wallet/ledger/payments/coin packages, gifts/gift_sends, earnings sources/earnings/revenue policy, withdrawals | IMPLEMENTED |
| Historical LIVE schema | Migrations `1700000000007-add-live.ts`, `0010-add-live-moderation.ts`, `0015-live-stage2-session-management.ts` (tables/columns/indexes as authored) | PRESENT (historical) |
| Financial linkage to live | `gift_sends.session_id` (no LiveSession entity relation in code now), `creator_earnings_sources.live_session_id` nullable; earnings service still accepts/maps `liveSessionId` | PRESENT (must preserve) |
| New LIVE infra tables | `LiveStreamNode`, `LiveStreamAssignment`, `LiveStreamEndpoint`, `LiveViewerSession`, `LiveSessionAnalytics`, `LiveScalingEvent`, etc. | NOT IMPLEMENTED |

## 4. Redis

- Connection/config via env (`REDIS_HOST/PORT/PASSWORD`); clients created in services (messaging, media-processing).
- Used for presence/coordination and job state; no documented namespacing/TTL strategy for LIVE capacity/routing yet.
- No Socket.IO Redis adapter configured (horizontal scaling limitation for gateways).

## 5. Docker and infrastructure

| Area | Findings | Status |
|---|---|---|
| Root dev stack | `docker-compose.yml`: backend, postgres, redis, minio (dev creds/ports, mounted source/dist) | IMPLEMENTED (dev) |
| Backend image | `backend/Dockerfile` dev-oriented | PARTIAL (needs prod hardening path; infra image added separately) |
| MediaMTX foundation | `infrastructure/docker/mediamtx` (v1.15.0), `infrastructure/docker-compose.yml` additive stack, K8s base/overlays, Terraform scaffolds, monitoring configs | PARTIAL (scaffolded, not integrated) |
| Kubernetes/Terraform (live) | No applied cluster/IaC; scaffolding only | NOT IMPLEMENTED |
| CDN/TURN production | Not configured | NOT IMPLEMENTED |

## 6. Existing LIVE functionality reusable/adaptable

| Asset | Reuse potential | Caveats |
|---|---|---|
| Historical migrations (`0007/0010/0015`) and DB columns | Inform schema evolution and backward compatibility | Do not drop/edit destructively; reconcile new model additively |
| Gift catalog + wallet/ledger + earnings ingestion patterns | Reuse for LIVE gifts/monetization | Must reintroduce session-bound flows safely, idempotently, and without breaking financial records |
| Auth/JWT guards, user identity, RBAC patterns (where present) | Stream authz, admin moderation controls | Add scoped short-lived stream tokens; never expose secrets |
| Messaging gateway patterns (JWT socket auth, rooms, Redis presence) | LIVE chat/realtime events architecture reference | Separate namespace/concerns; consider adapter for scale; avoid regressions to `/chat` |
| Notifications service | LIVE start/end/invite/moderation notifications | Extend types/channels without breaking existing flows |
| Storage/MinIO, media processing | Thumbnails/recordings/assets if needed | Distinct from live ingest/playback paths |
| `docs/live-removal` and `docs/live-infrastructure` | Requirements, risks, infra baseline, preserved data notes | Source of truth for what was removed/preserved; update as implementation proceeds |

## 7. Gaps relevant to real LIVE implementation

- No LIVE REST/WS APIs, no stream token issuance/validation, no node registry/assignment, no MediaMTX auth hook integration.
- No frontend LIVE routes/pages for discovery, watch, broadcast, studio, moderation, analytics with real data.
- No WebRTC publish (WHIP/browser) or playback (WHEP/WebRTC) client integration; no HLS.js player integration for LIVE.
- No hybrid endpoint selection, no CDN/TURN runtime config, no multi-node orchestration.
- Observability, load testing, and failure recovery for streaming not implemented.

## 8. Compliance with audit constraints

- No existing files deleted/rewritten; no auth/wallet/payment logic changed; no migrations run; no cloud provisioning or credentials added during this audit.
