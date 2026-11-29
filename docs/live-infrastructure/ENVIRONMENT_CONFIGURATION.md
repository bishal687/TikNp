# ENVIRONMENT_CONFIGURATION.md

**Date:** 2026-11-14

## 1. Environment matrix

| Aspect | Local development | Staging | Production |
|---|---|---|---|
| Runtime | Root `docker-compose.yml` (existing) and/or `infrastructure/docker-compose.yml` | Kubernetes overlay `staging` (test cluster) | Kubernetes overlay `production` (hardened) |
| Data services | Existing Postgres/Redis/MinIO in root compose; no duplication | Managed/existing services per env | Managed HA services, backups, restricted access |
| Secrets | `.env`/`.env.example` placeholders locally; never commit real secrets | External secrets manager / sealed secrets / K8s secrets (secure pipeline) | External secrets + rotation, least privilege, audited access |
| Domains/endpoints | `localhost` ports | Staging domains/TLS, non-public admin where possible | Production domains, TLS everywhere, CDN for HLS as designed |
| CORS | Dev origins (5173/3000/etc.) | Explicit staging origins | Explicit production origins only |
| Resource limits | Low (dev overlay/compose) | Sized from tests, moderate | Sized from load tests/capacity model, enforced quotas |
| Storage | Named Docker volumes / emptyDir (dev) | PVCs with retention/backup plan | Durable storage + backup/restore drills |
| Logging/monitoring | Optional local Prometheus/Grafana | Full observability stack, alerts | Full stack, SLO alerts, on-call/runbooks |
| Network exposure | Limited host ports for dev | Controlled ingress/LB, restricted admin endpoints | Strict segmentation, WAF/rate limits as applicable, UDP LB for WebRTC/TURN |
| Credentials policy | Dev placeholders only | No dev creds; separate principals | No dev creds; break-glass procedures audited |

## 2. Configuration sources

- **Docker:** `infrastructure/.env.example`, `infrastructure/docker-compose*.yml`, mounted `mediamtx.yml`.
- **Kubernetes:** `base` ConfigMaps for non-secrets, `Secret` `tiknp-backend-secrets` (per env), overlay patches for replicas/resources/CORS.
- **Application env (existing):** `backend/.env.example`, root `.env.example` — keep aligned where services integrate; remove/harden dev defaults for non-dev.

## 3. Production requirements (not yet satisfied)

- Replace all placeholder domains/CORS/`webrtcIPs`/ICE servers with environment-specific values.
- Enable TLS (API, HLS, signaling) and secure MediaMTX auth integration (no anonymous publish).
- Disable/unpublish unnecessary ports (e.g. RTSP) and block public access to 9997/9998, DB, Redis, dashboards.
- Implement PDBs, HPA/custom metrics, node pool isolation, and safe drain/rollout for streaming nodes.
- Configure backups, disaster recovery, and monitoring/alerting with real metrics.

## 4. Separation guarantees

- **Production must not use development credentials or dev-only security settings.**
- No real credentials added in Prompt 2; all templates use placeholders.
