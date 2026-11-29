# INFRASTRUCTURE_SECURITY.md

**Date:** 2026-11-14  
**Prompt 2 status:** Foundational controls applied in scaffolding; **not production-hardened**.

## 1. Controls implemented in foundation

| Control | Implementation |
|---|---|
| No hardcoded credentials | Dockerfiles/configs use env/mounted config; `.env.example` placeholders only |
| Non-root containers (app images) | Backend runtime user `app`; MediaMTX user `mediamtx` |
| Least-privilege K8s pods | `runAsNonRoot`, `seccomp RuntimeDefault`, drop ALL capabilities, `automountServiceAccountToken: false` |
| No privileged containers | Not used |
| Internal management not exposed | MediaMTX API/metrics ports not host-published in compose; separate internal K8s service |
| Network segmentation (baseline) | Dedicated Docker/K8s namespaces/networks and NetworkPolicy manifests (CNI-dependent) |
| Restart/health | Healthchecks/probes configured; graceful stop periods set |
| Secrets separation | K8s `secrets.example.yaml` provided as template only; real secrets must be external/secure |

## 2. Explicit prohibitions satisfied

- No public PostgreSQL/Redis/Kubernetes dashboard exposure created.
- No anonymous MediaMTX publishing enabled for production intent (auth integration pending).
- No real credentials added; no secrets committed.
- No unnecessary management endpoints exposed publicly by default configs.

## 3. Remaining risks / required hardening

- **Root compose and existing env examples** include dev credentials/host port mappings (unchanged legacy dev stack) — restrict in non-dev usage.
- **TLS/mTLS:** not terminated/configured in foundation manifests; required for APIs, signaling, HLS, and service-to-service where applicable.
- **MediaMTX auth:** must integrate with control-plane tokens/webhooks before enabling publishing in shared/staging/prod.
- **TURN:** static user/pass in compose profile is placeholder; production requires time-limited credentials and hardened coturn config/certs.
- **Image supply chain:** pinning applied; add scanning, SBOMs, and signed images in CI/CD later.
- **RBAC/PSA/OPA:** cluster-level policies beyond manifests not configured.
- **Rate limiting/WAF/audit logging:** application/edge controls to be implemented in later stages.
- **Grafana/Prometheus:** default/admin handling must be hardened (SSO, restricted networks, secret rotation).

## 4. Safe operations

- Do not apply `secrets.example.yaml` with placeholder values to shared environments.
- Do not publish ports 9997/9998, 5432, 6379 to the public internet.
- Validate NetworkPolicy enforcement in target clusters (some CNIs ignore policies).
