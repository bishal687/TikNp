# MEDIAMTX_CONTAINER_CONFIGURATION.md

**Component:** MediaMTX streaming node (foundation)  
**Pinned version:** `v1.15.0` (`bluenviron/mediamtx:v1.15.0`)  
**Date:** 2026-11-14

## 1. Artifacts

- `infrastructure/docker/mediamtx/Dockerfile` — copies pinned MediaMTX binary into minimal Alpine base, non-root user, runtime config at `/config/mediamtx.yml`.
- `infrastructure/docker/mediamtx/mediamtx.yml` — mounted config (dev/foundation). **No secrets committed; no hardcoded public IPs/domains.**
- Compose service: `mediamtx` in `infrastructure/docker-compose.yml` (recordings volume, healthcheck, controlled port mappings).

## 2. Enabled protocols and key settings (foundation)

| Area | Setting | Notes |
|---|---|---|
| API | `api: yes`, `:9997` | Internal control/health/metrics-adjacent API; **must not be public** |
| Metrics | `metrics: yes`, `:9998` | Prometheus scrape endpoint; verify metric names vs v1.15.0 |
| WebRTC | `webrtc: yes`, HTTP `:8889`, local UDP `:8189`, LL-HLS/HLS also enabled | `webrtcIPs` and ICE/TURN servers **env-specific**; configure per deployment |
| HLS | `hls: yes`, `:8888`, `hlsVariant: lowLatency`, short segments/parts | Tune from load tests; CDN/cache headers in future stage |
| RTSP | enabled `:8554` | Optional for tooling; disable in hardened prod if unused |
| RTMP | disabled | Enable only if explicitly required and secured |
| Paths | `~^live/.+$` publisher source | **Auth integration with control plane required** before real publishing; no anonymous publish in production |

## 3. Security posture

- **Publishing/auth:** placeholder path defaults; production must enforce token/webhook-based auth (control plane, Prompt 3+). **Do not enable insecure anonymous publishing in production.**
- **Management plane:** API/metrics bound internally; not exposed by compose; K8s separates internal service (`tiknp-mediamtx-internal`).
- **TLS/encryption:** `apiEncryption/webrtcEncryption/hlsEncryption` off in local foundation; terminate TLS at ingress/proxy/CDN or enable per-environment with cert management.
- **Network exposure:** separate public delivery ports from internal management; UDP media requires explicit firewall/LB planning.

## 4. Ports and protocols

| Port | Proto | Purpose |
|---|---|---|
| 8889 | TCP | WebRTC HTTP (signaling/WHIP/WHEP endpoints as provided by MediaMTX) |
| 8189 | UDP | WebRTC ICE/UDP media |
| 8888 | TCP | HLS playlists/segments |
| 8554 | TCP | RTSP (optional) |
| 1935 | TCP | RTMP (disabled by default config; port exposed in image for completeness) |
| 9997 | TCP | Internal API (health/config) |
| 9998 | TCP | Internal Prometheus metrics |

## 5. Multi-node and regional readiness

- Config is file-mounted/template-friendly for per-node/per-region overrides (`webrtcIPs`, path auth, ICE servers, origins/replicas as validated).
- Kubernetes base deploy is single-replica foundation; scaling/StatefulSet/origin-edge separation defined as future work per `STREAMING_PLANE_ARCHITECTURE.md`.
- **Do not claim a single node supports 100,000 concurrent viewers.** Capacity is topology-, protocol-, and network-dependent and requires load testing.

## 6. Observability and gaps

- Healthcheck uses API endpoint; Prometheus scrape configured for `:9998/metrics`.
- **Metric names/endpoints must be verified against MediaMTX v1.15.0** at deploy time; if unavailable, document and use supported alternatives (logs, sidecar exporters, control-plane telemetry).
- Advanced stream-level metrics, recording, and replication behaviors require validation in later stages.

## 7. Operational notes

- Graceful shutdown period increased in compose/K8s (streaming workloads); active-session drain/termination safety enforced in future control-plane logic.
- Persistent volume mounted for `/var/lib/mediamtx` in compose; K8s base uses `emptyDir` (replace with PVC/object storage strategy per environment when needed).
