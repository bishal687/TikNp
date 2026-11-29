# SYSTEM_ARCHITECTURE.md

**Project:** TikNP Dynamic LIVE Streaming Platform  
**Date:** 2026-11-14  
**Status:** Target architecture design (Prompt 1). Not an assertion of current implementation.

## 1. Design goals

- Support multiple simultaneous broadcasters and geographically distributed streaming nodes.
- Hybrid delivery: **WebRTC** for low-latency/interactive sessions; **HLS** for large-audience/CDN-scaled playback.
- Dynamic, policy-driven scaling with cost controls and safe scale-down.
- Strong separation of concerns: control, streaming, infrastructure, observability.
- Provider-independent abstractions where practical; evidence-based capacity claims (100k concurrent viewers is a long-term verified target only).

## 2. Four-layer architecture

```mermaid
flowchart TB
  subgraph Clients[Clients]
    FE[React/TS Frontend\nExisting TikNP Design System]
    PUB[Publisher Client\nWebRTC/approved ingest]
    VIEW[Viewer Client\nWebRTC or HLS.js]
  end

  subgraph Control[CONTROL PLANE\nNestJS + PostgreSQL + Redis]
    API[LIVE Control APIs\nSession/Authz/Assignment/Capacity/Cost/Monitoring]
    AUTH[Stream Token Service\npublish/view tokens, expiry]
    REG[Node Registry & Health]
    SCHED[Assignment & Capacity Engine]
    SCALE[Autoscaling & Infra Controller\npolicy + spend checks]
  end

  subgraph Stream[STREAMING PLANE\nMediaMTX + coturn]
    ORI[Origin MediaMTX Nodes\nIngest + authoritative stream state]
    WR[WebRTC Playback/Relay Nodes\n(as validated)]
    HLSR[HLS Packaging/Delivery Nodes\nor origin+cache path]
    TURN[coturn\nTURN relay]
  end

  subgraph Infra[INFRASTRUCTURE PLANE\nKubernetes + Terraform + Autoscaler]
    K8S[Kubernetes Clusters/Namespaces]
    TF[Terraform Modules\nprovider abstraction]
    AS[HPA + Karpenter/Cluster Autoscaler]
    LB[Load Balancers / Ingress / Anycast-DNS as applicable]
  end

  subgraph Obs[OBSERVABILITY PLANE\nPrometheus + Grafana + Alertmanager]
    PROM[Prometheus\nmetrics/scrape/custom metrics]
    GRAF[Grafana Dashboards]
    AM[Alertmanager]
    LOG[Centralized Logging]
  end

  subgraph Data[DATA PLANE (shared services)]
    PG[(PostgreSQL\npersistent source of truth)]
    R[(Redis\ntransient coordination/presence/capacity)]
    CDN[CDN\nHLS edge delivery]
  end

  FE --> API
  PUB -->|publish token + endpoint| ORI
  VIEW -->|playback token + endpoint| WR
  VIEW -->|HLS manifest/segments| CDN
  CDN --> HLSR
  WR <--> TURN
  ORI --> WR
  ORI --> HLSR

  API --> PG
  API --> R
  REG --> PG
  REG --> R
  SCHED --> R
  SCALE --> TF
  SCALE --> AS
  SCALE --> K8S
  AS --> K8S
  K8S --> ORI
  K8S --> WR
  K8S --> HLSR
  K8S --> TURN

  ORI --> PROM
  WR --> PROM
  HLSR --> PROM
  K8S --> PROM
  API --> PROM
  PROM --> GRAF
  PROM --> AM
  API --> LOG
  ORI --> LOG
```

## 3. Layer responsibilities and communication

| From | To | Purpose | Security/notes |
|---|---|---|---|
| Client (publisher/viewer/admin) | Control plane APIs (NestJS) | Auth, create/join/end sessions, request publish/playback endpoints, admin ops | HTTPS, JWT/app auth + scoped stream tokens; admin RBAC |
| Control plane | PostgreSQL | Persist sessions, nodes, assignments, regions, endpoints, scaling/budget/audit records | Private network, least privilege, migrations additive |
| Control plane | Redis | Transient presence, heartbeats, capacity counters, locks, routing hints, rate/coordination state | TTLs, namespacing, no secrets as plain values where avoidable |
| Control plane | Streaming plane (control APIs/webhooks, as designed) | Node registration, config signals, auth hooks/callback validation, drain commands | mTLS/private network/service tokens; never expose mgmt APIs publicly |
| Control plane | Infrastructure plane | Provision/scale requests, workload intents, capacity reconciliation | Provider creds isolated in infra plane/secrets; spend-limit gates |
| Streaming nodes | Observability | Metrics/logs/health signals | Authenticated scrape/push as appropriate; private endpoints |
| Viewers | CDN / streaming edges | HLS playback at scale | Signed/authorized URLs or tokenized access as designed |
| Publishers/Viewers | coturn | NAT traversal/relay | Time-limited TURN credentials; rate limits |

## 4. Environment separation

- **Development:** local Docker Compose (existing Postgres/Redis/MinIO baseline) plus local MediaMTX/coturn for integration; no paid cloud provisioning.
- **Staging:** production-like Kubernetes + IaC in isolated project/account with reduced quotas/budgets; full observability; synthetic/load tests allowed.
- **Production:** hardened multi-AZ/region-capable deployment (as provider supports), strict secrets/network policies, change control, real metrics only.

## 5. Hybrid protocol strategy (high level)

- **WebRTC:** preferred for interactive/low-latency publish and low-latency viewing where connection capacity and topology allow (direct and TURN-relayed paths tested).
- **HLS:** preferred for large public audiences and CDN fan-out; origin bandwidth protected by caching and capacity-aware routing.
- **Control-plane playback decision:** API returns available protocols, endpoints, expiry/auth requirements, and recommended mode based on session type, health, and capacity.

## 6. Key architectural constraints

- MediaMTX is the primary streaming engine; protocol replication/distribution behavior must be validated against actual MediaMTX capabilities (do not assume parity across WebRTC/HLS).
- Never terminate active origin nodes without protecting active broadcasts (drain/migrate via explicitly supported workflows).
- Cloud provisioning disabled by default until credentials, spending limits, and approval are configured.
- Existing TikNP domains (auth, profiles, social graph, messaging, posts/feed, wallet/payments/earnings/withdrawals) remain functional and isolated from unsafe LIVE coupling.

## 7. Mapping to current repository

- **Control plane implementation target:** `backend/` NestJS modules (future approved stages), reusing existing config/auth/validation/DB/Redis patterns.
- **Frontend target:** `apps/user` (and admin surfaces) using existing design system/components and API client patterns; add WebRTC/HLS players when approved.
- **Current state:** only data/app baseline services exist in compose; streaming/infra/observability planes are design-only in Prompt 1.
