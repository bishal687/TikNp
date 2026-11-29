# TikNP Architecture Blueprint

## Document Control

| Field | Value |
|---|---|
| Document | TikNP Architecture Blueprint |
| Path | `docs/architecture/TIKNP_ARCHITECTURE_BLUEPRINT.md` |
| Version | 0.1 (draft baseline for review) |
| Status | Draft — pending review and approval |
| Last updated | 2026-10-29 |
| Document owner role | Principal Software Architect |
| Related documents | `docs/requirements/TIKNP_REQUIREMENTS_SPECIFICATION.md`; `docs/architecture/TIKNP_ARCHITECTURE_DECISION_REGISTER.md`; `docs/architecture/TIKNP_OPEN_DECISIONS_AND_ASSUMPTIONS.md`; `docs/requirements/TIKNP_REQUIREMENTS_TRACEABILITY_MATRIX.md` |
| Source baseline | Approved Architecture Revision 0.3, dated 2026-10-29 |

### Revision History

| Version | Date | Author role | Change |
|---|---|---|---|
| 0.1 | 2026-10-29 | Principal Software Architect | Initial canonical architecture baseline. |

## Table of Contents

1. Architecture Status
2. Architecture Goals and Principles
3. Business Context and System Boundaries
4. Architectural Drivers and Constraints
5. Approved Decisions, Assumptions, and Unresolved Decisions
6. High-Level Architecture (Mermaid)
7. Component and Module Architecture
8. Layered Architecture and Dependency Rules
9. Client Architecture (Flutter/Dart)
10. Backend Architecture (NestJS/TypeScript)
11. PostgreSQL Data Architecture
12. Redis Responsibilities and Data-Lifetime Rules
13. Media Upload, Storage, Processing, and Delivery
14. LIVE Broadcasting and Real-Time Communication
15. Authentication and Authorization
16. Coin, Gift, Payment, Ledger, and Payout Architecture
17. Recommendation-System Architecture
18. Messaging and End-to-End Encryption Boundaries
19. API and Event Communication Patterns
20. Error Handling, Logging, Metrics, and Tracing
21. Security and Privacy Architecture
22. Configuration and Secrets Management
23. Local Development and Docker Compose
24. Staging and Production Deployment Direction
25. Availability, Scaling, Backups, and Disaster Recovery
26. Testing and Quality Gates
27. Architecture Risks and Mitigations
28. Future Extension Points
29. Architecture Validation Checklist
30. Revision History

---

## 1. Architecture Status

Status: **Draft baseline for review.** Approved direction is captured; implementation has not started. No code exists in the repository (verified by audit).

## 2. Architecture Goals and Principles

- Serve a Nepal-first social video platform.
- Keep the backend a modular NestJS monolith; avoid premature microservices.
- Preserve financial correctness (idempotency, atomic ledger updates, reconciliation).
- Enforce security by default (TLS, RBAC, input validation, rate limiting, audit logging).
- Support replaceable infrastructure components (media, LIVE, payment, notification providers) behind interfaces.
- Enable independent AI coding sessions via clear module boundaries and traceable requirements.
- Prefer managed/simple infrastructure initially; introduce Kafka/Kubernetes/service mesh only when justified.

## 3. Business Context and System Boundaries

TikNP consists of:
- Client applications (Flutter/Dart: web, Android, iOS, desktop).
- Backend API (NestJS/TypeScript).
- PostgreSQL primary database.
- Redis cache/ephemeral state.
- Media infrastructure (storage, transcoding, CDN, LIVE) — provider TBD.
- Payment providers (eSewa, Khalti) — subject to approval.
- Notification providers (email, push) — TBD.

System boundary: clients communicate with the backend over HTTPS. The backend integrates with external providers. Media may be served directly from storage/CDN with authorized access.

## 4. Architectural Drivers and Constraints

Drivers:
- Personalized vertical feed performance.
- Financial correctness of coins/gifts/payouts.
- E2EE messaging privacy.
- Trust and safety (moderation, reporting).
- Nepal-first payments and language.

Constraints:
- No implementation exists yet.
- Provider selections unresolved (D-04, D-14).
- Financial and legal verification pending (D-01, D-02, D-03, D-09).
- Cost and scale targets undefined (D-06, D-11, D-13).

## 5. Approved Decisions, Assumptions, and Unresolved Decisions

Approved (see decision register):
- Flutter/Dart clients.
- NestJS/TypeScript modular backend.
- PostgreSQL primary database.
- Redis cache/ephemeral state.
- Docker Compose for local development.
- eSewa and Khalti (subject to approval).
- Initial hybrid rule-based recommendation.
- 10% coin-purchase fee; separate 20% eligible-gift commission.
- Modular monolith (not microservices).
- Nepal-first scope.

Unresolved: see `docs/architecture/TIKNP_OPEN_DECISIONS_AND_ASSUMPTIONS.md` (D-01..D-15).

## 6. High-Level Architecture

### System Context

```mermaid
flowchart LR
    Guest[Guest / User] -->|HTTPS| Client[Flutter/Dart Client]
    Client -->|HTTPS REST/WS| API[NestJS Modular Backend]
    API --> PG[(PostgreSQL)]
    API --> Redis[(Redis)]
    API --> Media[Media Infra TBD]
    API --> Pay[Payment Providers eSewa/Khalti]
    API --> Notif[Notification Providers TBD]
    Media --> CDN[CDN TBD]
    CDN --> Client
```

### Major Components

```mermaid
flowchart TB
    subgraph Client[Flutter/Dart Client]
        UI[UI Layer]
        State[State Management]
        Net[Network/WS Client]
        Crypto[E2EE Crypto Module]
    end
    subgraph Backend[NestJS Modular Backend]
        Auth[Auth Module]
        Users[Users/Profiles Module]
        Content[Content/Publishing Module]
        Feed[Feed/Recommendation Module]
        Social[Social Module]
        Live[Live Module]
        Wallet[Wallet/Coins Module]
        Gift[Gifts Module]
        Pay[Payments Module]
        Payout[Payouts Module]
        Msg[Messaging Module]
        Notif[Notifications Module]
        Mod[Moderation Module]
        Admin[Admin Module]
        Audit[Audit Module]
    end
    subgraph Data[Persistence]
        PG[(PostgreSQL)]
        Redis[(Redis)]
    end
    Client --> Backend
    Backend --> Data
```

### Representative Request Flow (Feed)

```mermaid
sequenceDiagram
    participant C as Client
    participant API as NestJS API
    participant Feed as Feed Module
    participant Rec as Recommendation
    participant PG as PostgreSQL
    participant Redis as Redis
    C->>API: GET /feed
    API->>Feed: getFeed(userId, cursor)
    Feed->>Redis: read cached candidates
    alt cache miss
        Feed->>PG: fetch candidates
        Feed->>Rec: rank candidates
        Rec-->>Feed: ordered ids
        Feed->>Redis: cache result
    end
    Feed-->>API: paginated posts
    API-->>C: 200 OK
```

### Authentication Flow

```mermaid
sequenceDiagram
    participant C as Client
    participant API as Auth Module
    participant PG as PostgreSQL
    participant Redis as Redis
    C->>API: POST /auth/login
    API->>PG: verify credentials
    API->>Redis: store session/token metadata
    API-->>C: tokens/session
    C->>API: GET /me (Bearer)
    API->>Redis: validate session
    API-->>C: profile
```

### Media Upload and Processing Flow

```mermaid
flowchart LR
    C[Client] -->|request upload| API[NestJS]
    API -->|signed URL| C
    C -->|upload bytes| Storage[Object Storage TBD]
    Storage --> Proc[Transcoding/Processing TBD]
    Proc --> CDN[CDN TBD]
    API -->|metadata| PG[(PostgreSQL)]
    API -->|status| C
```

### Coin Purchase and Gift Transaction Flow

```mermaid
flowchart LR
    U[User] -->|purchase coins| API[NestJS Payments]
    API -->|redirect/checkout| Provider[Payment Provider TBD]
    Provider -->|callback| API
    API -->|verify server-side| Provider
    API -->|credit coins + 10% fee record| PG[(PostgreSQL Ledger)]
    U2[User] -->|send gift<|channel|> API2[NestJS Gifts]
    API2 -->|debit sender coins| PG
    API2 -->|record creator earnings minus 20% commission| PG
```

### LIVE Streaming Flow

```mermaid
flowchart LR
    Broadcaster[Flutter Client] -->|publish| LiveProvider[LIVE Provider TBD]
    Viewer[Flutter Client] -->|subscribe| LiveProvider
    LiveProvider -->|events/webhooks| API[NestJS Live Module]
    API --> PG[(PostgreSQL)]
    API --> Redis[(Redis ephemeral state)]
    Viewer -->|gifts via API| API
```

### Deployment Topology (Direction)

```mermaid
flowchart TB
    subgraph Local[Local Dev - Docker Compose]
        API[Backend]
        PG[(PostgreSQL)]
        Redis[(Redis)]
    end
    subgraph Cloud[Staging/Prod - TBD]
        LB[Load Balancer/Ingress TBD]
        API2[Backend instances]
        PG2[(PostgreSQL managed TBD)]
        Redis2[(Redis managed TBD)]
        Media2[Media/LIVE/CDN TBD]
    end
```

Provider and hosting choices are unresolved (D-04, D-11). Diagrams use TBD/replaceable components.

## 7. Component and Module Architecture

Backend modules (NestJS):
- Auth, Users/Profiles, Content/Publishing, Feed/Recommendation, Social, Live, Wallet/Coins, Gifts, Payments, Payouts, Messaging, Notifications, Moderation, Admin, Audit, Search/Discovery.

Each module owns its domain logic, DTOs, and persistence access via repositories. Cross-module calls go through exported services, not direct DB access.

## 8. Layered Architecture and Dependency Rules

Layers (outer to inner):
1. Transport (controllers, gateways, DTO validation).
2. Application (use cases / service orchestration).
3. Domain (entities, value objects, domain rules).
4. Infrastructure (repositories, external clients, caching).

Dependency rule: outer depends on inner; domain has no framework dependencies. Modules depend on shared kernel (common types, errors, logging) only.

## 9. Client Architecture (Flutter/Dart)

- Feature-first module structure: auth, feed, publish, profile, live, wallet, messages, notifications, search, moderation (admin separate).
- State management: TBD but must support reactive streams for feed and LIVE; choice to be recorded as decision.
- Networking: HTTPS REST + WebSocket for real-time.
- E2EE crypto module isolated, with key storage in secure storage.
- Media playback via platform-appropriate players; caching for thumbnails.
- Offline tolerance: graceful, no hard dependency on full offline mode initially.

## 10. Backend Architecture (NestJS/TypeScript)

- Modular monolith with one deployable application.
- Global concerns: validation pipes, auth guards, RBAC guards, rate limiting, exception filters, logging interceptors.
- Configuration via environment variables validated at startup.
- Database access via ORM/query builder (choice TBD, record as decision).
- Background jobs/queues for media processing callbacks, notifications, reconciliation (provider/queue technology TBD; Redis may back queues).
- No Kafka or service mesh initially.

## 11. PostgreSQL Data Architecture

- Primary system of record for users, profiles, content metadata, social graph, transactions, earnings, payouts, moderation cases, audit logs.
- Use relational modeling with foreign keys and constraints.
- Financial tables must be append-only/auditable where applicable.
- Migrations managed via versioned migration tool (TBD).
- No exact schema is defined yet; conceptual entities only (see traceability matrix).

## 12. Redis Responsibilities and Data-Lifetime Rules

- Session/token metadata and revocation.
- Rate-limit counters.
- Feed candidate caches and short-lived ranking results.
- Ephemeral LIVE state (viewer counts, presence, chat buffers).
- Job queue backing (if selected).
- TTLs must be defined per key class; Redis is not the system of record.
- Financial balances are never sourced solely from Redis.

## 13. Media Upload, Storage, Processing, and Delivery

- Upload via signed URLs to object storage (provider TBD).
- Backend records metadata and orchestrates processing.
- Transcoding to streamable formats (provider TBD).
- Thumbnails/previews generated.
- Delivery via CDN (provider TBD) with authorized access (signed URLs).
- Upload limits unresolved (D-05).

## 14. LIVE Broadcasting and Real-Time Communication

- Use a third-party LIVE provider (TBD) for ingestion and delivery.
- Backend manages session lifecycle, eligibility, gifting, chat persistence (if any), and moderation hooks.
- Co-hosting supported by provider capabilities.
- Real-time client updates via WebSocket or provider SDK.
- Scalability targets unresolved (D-06).

## 15. Authentication and Authorization

- Authentication: credential-based login issuing session/token; password hashing with strong algorithm.
- Authorization: RBAC with roles (user, creator, moderator, admin, finance operator).
- Guards enforce permissions at controller/route level.
- Session revocation supported.
- Rate limiting on auth endpoints.

## 16. Coin, Gift, Payment, Ledger, and Payout Architecture

Financial correctness requirements:
- Server-side verification of payment-provider callbacks.
- Idempotent payment and gift processing (idempotency keys).
- Immutable/auditable financial transaction records.
- Atomic balance and ledger updates within DB transactions.
- Reconciliation against provider transactions.
- Refund, chargeback, failed-transaction handling.
- Separation of coin purchases, coin spending, platform commissions, creator earnings.
- Authorization and audit trails for payout operations.

Structure (conceptual):
- Wallet module: balances and ledger entries.
- Payments module: purchase intents, provider callbacks, verification.
- Gifts module: gift catalog, send-gift transaction.
- Payouts module: earnings, payout requests, approvals.
- 10% coin-purchase fee recorded at purchase time.
- 20% eligible-gift commission recorded at gift time.
- Exact fee calculation/accounting treatment unresolved (D-01, D-02).

## 17. Recommendation-System Architecture

Initial: hybrid rule-based personalized ranking.

Pipeline:
1. Candidate generation.
2. Safety and eligibility filtering.
3. Ranking.
4. Diversity and repetition controls.
5. Feed delivery and pagination.
6. Feedback event collection.
7. Evaluation and iteration.

Signals: watch duration, completion, skips, replays, likes, comments, shares, follows, profile visits, topic/hashtag relevance, freshness, new-creator exposure.

Final ranking weights unresolved (D-08). No advanced ML initially; upgrade path when sufficient data.

## 18. Messaging and End-to-End Encryption Boundaries

- One-to-one messaging; server relays/stores ciphertext only.
- E2EE design requirements: key lifecycle, recovery, multi-device, implications for moderation and account recovery.
- Server cannot read content; metadata (participants, timestamps) may be visible to server.
- Moderation of E2EE content is limited; abuse handling via reporting/metadata and account-level actions.
- E2EE protocol not yet selected (D-07). Do not claim fully designed.

## 19. API and Event Communication Patterns

- REST over HTTPS for request/response operations.
- WebSocket for real-time (LIVE, chat, notifications where needed).
- Standardized error responses and status codes.
- Versioning strategy TBD (record as decision).
- Events internally via module calls; async via queues for heavy work.
- No event bus/microservice messaging initially.

## 20. Error Handling, Logging, Metrics, and Tracing

- Global exception filter with consistent error shape.
- Structured logging (JSON) with correlation IDs.
- Metrics: request latency, error rates, queue depth, provider callback outcomes.
- Tracing: distributed traces across modules/external calls (implementation TBD).
- No PII in logs.

## 21. Security and Privacy Architecture

- TLS everywhere.
- RBAC and least privilege.
- Input validation at boundary.
- Rate limiting and abuse prevention.
- Secure media access (signed URLs).
- Secrets management.
- Audit logging.
- E2EE for messaging (D-07).
- Privacy by design; data minimization.
- Age policy and legal verification (D-09).

## 22. Configuration and Secrets Management

- Environment-based configuration validated at startup.
- Secrets in environment/secret store; never committed.
- Separate configs for local/staging/prod.
- No secrets in client bundles.

## 23. Local Development and Docker Compose

- Docker Compose runs backend, PostgreSQL, Redis for local dev.
- Migrations run on startup (dev only) or via command.
- Seed data optional.
- Media/LIVE providers may use sandbox/mock in local dev.

## 24. Staging and Production Deployment Direction

- Direction only: managed PostgreSQL and Redis, containerized backend behind load balancer, CDN for media.
- Specific cloud vendor TBD (not mandated).
- CI/CD pipeline TBD.
- No Kubernetes/service mesh mandated.

## 25. Availability, Scaling, Backups, and Disaster Recovery

- Targets undefined (D-06, D-13).
- Backups: regular DB backups with defined RPO/RTO (TBD).
- Scaling: horizontal for stateless backend; DB vertical/managed scaling initially.
- DR plan TBD.

## 26. Testing and Quality Gates

- Unit tests for domain logic.
- Integration tests for modules and DB.
- E2E tests for critical flows (auth, publish, feed, purchase, gift, payout).
- Financial tests for idempotency/atomicity.
- Security tests (authz, input validation).
- Lint/typecheck gates.

## 27. Architecture Risks and Mitigations

| Risk | Mitigation |
|---|---|
| Provider selection delays block media/LIVE | Use replaceable interfaces; mock in dev. |
| Financial ambiguity | Keep ambiguities visible; no final accounting until approved. |
| E2EE complexity | Design review gate before implementation (D-07). |
| Scale unknown | Define targets (D-06) before capacity planning. |
| Legal/compliance | Qualified verification (D-09); conservative defaults. |
| Premature microservices | Modular monolith with clear boundaries. |

## 28. Future Extension Points

- Advanced ML recommendations.
- Group messaging.
- Additional payment providers.
- Multi-region/multi-country.
- Microservices split if justified by scale.

## 29. Architecture Validation Checklist

- [ ] Architecture agrees with requirements spec.
- [ ] Accepted vs. proposed vs. unresolved separated.
- [ ] 10% fee and 20% commission separate.
- [ ] Financial ambiguities visible.
- [ ] Mermaid syntax valid.
- [ ] No unapproved technology mandated.
- [ ] No claim of implementation.

## 30. Revision History

See Document Control.
