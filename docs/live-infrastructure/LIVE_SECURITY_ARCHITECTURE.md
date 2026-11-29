# LIVE_SECURITY_ARCHITECTURE.md

**Date:** 2026-11-14  
**Status:** Design (Prompt 1). No LIVE security components implemented in repository.

## 1. Security objectives

- Protect broadcasters, viewers, platform infrastructure, and financial systems.
- Ensure only authorized publishers can ingest streams and only authorized viewers can access playback where required.
- Isolate control, streaming, and infrastructure planes; prevent credential leakage and unauthorized administrative actions.
- Maintain auditability for security-relevant and cost-impacting operations.

## 2. Trust boundaries

```mermaid
flowchart LR
  subgraph Untrusted[Untrusted / Semi-trusted]
    B[Browser/App Clients]
    PUB[Publisher Devices]
    NET[Public Internet]
  end
  subgraph Edge[Edge / Controlled Exposure]
    CDN[CDN]
    LB[Load Balancers / Ingress]
  end
  subgraph Control[Control Plane - Private]
    API[NestJS LIVE APIs]
    DB[(PostgreSQL)]
    R[(Redis)]
  end
  subgraph Stream[Streaming Plane - Private/Restricted]
    MTX[MediaMTX Nodes]
    TURN[coturn]
  end
  subgraph Infra[Infra/Admin - Highly Restricted]
    K8[Kubernetes API]
    TF[Terraform/Provisioner]
    CLOUD[Cloud Provider APIs]
  end

  B -->|HTTPS/JWT + stream tokens| LB --> API
  PUB -->|HTTPS token exchange| LB
  PUB -->|authenticated ingest| MTX
  B -->|authorized playback| CDN
  B -->|WebRTC| MTX
  MTX <--> TURN
  API --> DB
  API --> R
  API -. private auth hooks .-> MTX
  API -. gated requests .-> TF
  TF --> CLOUD
  TF --> K8
```

**Rules:** MediaMTX management APIs, Kubernetes APIs, Terraform runners, and cloud credentials are never reachable from public clients.

## 3. Authentication and authorization

### 3.1 Application users/admins (existing foundation)
- Reuse TikNP JWT access/refresh patterns and guards for API access (`backend/src/auth/**`).
- Enforce RBAC/permissions for LIVE admin actions (node drain, scaling/budget config, provisioning enablement, emergency suspension).
- All admin mutations audited with actor, timestamp, request ID, and before/after context (where safe).

### 3.2 Stream publishing tokens
- **Issuance:** control plane issues short-lived tokens bound to `sessionPublicId`, `hostUserId`, `role=publisher`, allowed protocol/ingest type, and target origin/region constraints as applicable.
- **Claims/properties:** `exp`, `nbf`, `jti` (for replay tracking if needed), audience/scope; signed with dedicated secret/key (rotatable).
- **Delivery:** returned over authenticated HTTPS only; never logged; never embedded in URLs shared beyond client need.
- **Validation:** MediaMTX/origin validates token via secure mechanism (external auth callback or supported auth integration) over private network with request authentication.
- **Revocation:** end session, ban, or security event invalidates/rotates active publish capability (token blacklist/cache in Redis with TTL or versioned session secrets).

### 3.3 Viewer authorization
- **WebRTC playback:** token/session authorization checked by control plane when issuing playback endpoints; optional additional edge/node validation depending on topology.
- **HLS:** prefer signed/tokenized manifests/segments (short TTL) enforced at CDN/origin; prevent enumeration of stream paths.
- **Access policies:** respect session visibility (public/private/followers/paid if applicable in future) without exposing internal IDs/secrets.

### 3.4 Node-to-control-plane authentication
- Mutual trust via **mTLS**, workload identity, or signed service tokens/keys provisioned through secrets management.
- Nodes authenticate on registration and every heartbeat/report; control plane rejects unknown or stale identities.
- Authorize per-node capabilities (which sessions/regions/actions it may report or serve).

### 3.5 TURN credentials
- Use time-limited TURN credentials (e.g. ephemeral username/password via REST/shared-secret scheme) issued by control plane; never static long-lived creds in clients.
- Scope credentials to session/user/time window; rate-limit issuance.
- Restrict TURN ports/protocols per deployment policy; monitor abuse.

## 4. Secrets and credential management

- **Cloud/provider credentials:** stored in secret manager/Kubernetes secrets/external secrets; accessed only by provisioning components in infra plane; never sent to frontend or general APIs.
- **MediaMTX credentials/API tokens:** stored as secrets; rotated; management endpoints bound to private interfaces.
- **JWT/signing keys:** separate keys for app auth vs stream tokens where appropriate; support rotation and key IDs (`kid`).
- **Database/Redis credentials:** environment-specific, least privilege, rotated; no hardcoded prod secrets in repo.
- **Frontend:** may receive only short-lived, scoped stream/playback tokens and public config; no infrastructure or provider secrets.

## 5. Network security

- **Segmentation:** separate namespaces/VPC subnets/security groups for control, streaming, data, and observability where feasible.
- **Ingress controls:** public exposure limited to required API/CDN/HLS/WebRTC/TURN endpoints; admin surfaces IP/VPN/restricted access in prod.
- **East-west controls:** Kubernetes NetworkPolicies / firewall rules to limit node-to-node and service-to-service communication.
- **Private APIs:** MediaMTX control/metrics endpoints, Prometheus scrapes, and admin infra endpoints not publicly routable.
- **TLS:** HTTPS/TLS for external APIs and token exchanges; secure WebSocket where used; certificate automation in staging/prod.

## 6. Rate limiting and abuse prevention

- Rate limits on: login/auth flows (existing domain), stream token issuance, session create/start, playback endpoint requests, node heartbeat/report endpoints, and admin actions.
- Connection/request quotas per IP/user/session where applicable; bot/abuse detection hooks as available.
- TURN allocation limits and bandwidth policing per allocation/user/session to reduce relay abuse.
- Idempotency and replay protection for webhooks and provisioning callbacks.

## 7. Data protection and privacy

- Minimize sensitive data in logs/metrics (no tokens, passwords, TURN secrets, provider keys).
- Encrypt in transit (TLS) and at rest per platform/provider capabilities (DB volumes, backups, secrets stores).
- Retention policies for health/operational records; avoid storing unnecessary viewer PII in streaming telemetry.
- Preserve integrity of wallet/earnings/financial records; LIVE features must not weaken existing financial audit trails.

## 8. Audit logging

Record (append-only/event-sourced where practical) for:
- Admin actions: scaling/budget changes, provisioning enable/disable, node drain/terminate requests, policy updates.
- Security events: token issuance/denial anomalies, auth failures spikes, webhook signature failures, unauthorized access attempts.
- Infrastructure events: provision/deprovision requests/results, scaling decisions/outcomes (linked to `ScalingEvent`).
- Session lifecycle: create/start/end/fail with actor and reason codes.

Logs/events must be tamper-evident in storage/handling as feasible and accessible for incident review.

## 9. Kubernetes and workload security (target)

- RBAC least privilege for service accounts; separate identities for control plane vs provisioning workers.
- Pod security standards, read-only filesystems where possible, non-root containers, image scanning in CI (future).
- Secrets mounted/injected securely; no secrets in ConfigMaps for sensitive values.
- Admission controls/policies as environment matures.

## 10. Incident response considerations

- Kill-switches: disable provisioning, disable new session creation, force drain mode, revoke stream tokens/sessions.
- Runbooks for: compromised node, token leak suspicion, TURN abuse, CDN/origin overload, budget breach, provider API failure.
- Forensic data: preserve relevant logs/metrics/audit records per retention and legal/policy requirements.

## 11. Current repository status

- **Implemented:** baseline app auth/JWT, CORS, validation, messaging socket JWT checks. No LIVE stream auth, no TURN, no infra secret management, no audit logging for infra, no network segmentation/IaC security controls.
- **Risk:** dev compose contains default credentials and exposed ports; must not be treated as production-secure.
