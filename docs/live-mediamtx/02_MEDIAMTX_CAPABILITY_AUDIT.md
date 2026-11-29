# 02_MEDIAMTX_CAPABILITY_AUDIT.md

**Date:** 2026-11-14  
**MediaMTX source inspected locally:** **NO** (upstream repo not present in workspace).  
**Pinned deployment reference (TikNP infra):** `v1.15.0` (`infrastructure/docker/mediamtx/Dockerfile`, `docs/live-infrastructure/MEDIAMTX_CONTAINER_CONFIGURATION.md`).  
**Official source:** https://github.com/bluenviron/mediamtx (must be cloned/checked out at pinned version for source-level verification).

> **Verification note:** Capabilities below reflect **expected/commonly documented MediaMTX functionality** but are **NOT verified against the local upstream source or a running v1.15.0 instance in this audit**. Do not mark as implemented. Confirm against official docs/config/API for the exact version before integration.

## 1. Capability matrix

| Capability | MediaMTX support | TikNP integration | Status |
|---|---|---|---|
| Live publishing | Typically supports ingest protocols (e.g. WebRTC/WHIP paths, RTMP, RTSP, SRT depending on config/version) | **Required** (creator ingest; protocol choice per verified support) | **Verify (BLOCKED for source-level)** |
| WebRTC playback | Typically supports WebRTC read/WHEP-style playback when enabled | **Required** (low-latency viewers) | **Verify** |
| HLS playback | Typically supports HLS/LL-HLS output when enabled | **Required** (scalable viewers/CDN) | **Verify** |
| Authentication | Supports configurable auth mechanisms (internal/users, HTTP/external auth hooks/actions depending on version) | **NestJS integration required** (publish/read authorization, token/key validation) | **Verify** |
| Stream authorization | Path/user/action-level controls typically possible; exact external-auth contract version-specific | **Required** (publisher/viewer/session-scoped) | **Verify** |
| Multiple streaming nodes | Can run multiple instances; clustering/replication/federation behavior is **not assumed** and is topology/config dependent | **Required** (distributed nodes, assignment, future regions) | **Verify / PARTIAL by design risk** |
| Monitoring | Typically exposes metrics and/or API for paths/readers; names/endpoints version-specific | **Required** (health, capacity signals, Prometheus integration) | **Verify** |
| Recording | Supported in many setups via config; format/retention/per-path behavior version-specific | **Optional** | **Verify** |
| CDN delivery | External to MediaMTX (HTTP caching/distribution of HLS/assets) | **Required for large audiences** | **External (N/A in MediaMTX)** |
| RTMP publishing | Commonly supported (server ingest) | **Evaluate/optional** (fallback/tooling) | **Verify** |
| RTSP support | Commonly supported | **Optional** (tooling/cameras) | **Verify** |
| Control/HTTP API | Documented API typically available when enabled (paths, config, stats vary) | **Required for ops/health/integration (private)** | **Verify** |
| Hooks/callbacks | Run-on-demand/auth/publish/read hooks or external auth patterns vary by version | **Required for NestJS authorization decisions** | **Verify** |
| TURN integration | WebRTC ICE servers configurable; TURN server is external (coturn) | **Required for NAT traversal** | **Verify config + external TURN** |

## 2. TikNP infra baseline (configured, not runtime-verified)

From `infrastructure/docker/mediamtx/mediamtx.yml` (foundation, dev-oriented):
- `api: yes` (`:9997`, internal), `metrics: yes` (`:9998`, internal)
- `webrtc: yes` (`:8889` HTTP, `:8189` UDP local), `hls: yes` (`:8888`, LL-HLS variant), `rtsp: yes` (`:8554`), `rtmp: no`
- `paths` template `~^live/.+$` with placeholder auth (publish auth integration pending)
- No `webrtcIPs`/ICE/TURN production values hardcoded

**Runtime verification:** **NOT TESTED** (no running MediaMTX instance validated in this audit).

## 3. Suitability assessment for TikNP (conditional)

| Area | Assessment | Conditions / risks |
|---|---|---|
| Ingest + low-latency playback | Potentially suitable via WebRTC features if verified | Version-specific WHIP/WHEP behavior, NAT/TURN, auth hook contract, and node capacity must be validated |
| Large-audience playback | Suitable as HLS origin/packager component if verified | CDN, cache control, auth/signed access, and origin shielding required; not MediaMTX-only |
| Control-plane integration | Feasible if external auth/API/hooks meet needs | NestJS must remain authority for permissions/business rules; secure private networking required |
| Multi-node scaling | Instance-per-node feasible; cross-node stream distribution not assumed | Requires assignment, health, and possibly protocol-specific replication strategy validated against v1.15.0 |
| Operations | Prometheus/API integration likely possible | Exact metric names/endpoints and auth for API must be confirmed |

## 4. Network and protocol requirements (to confirm)

- **TCP:** API/metrics (internal), WebRTC HTTP signaling, HLS, optional RTSP/RTMP.
- **UDP:** WebRTC ICE media, TURN relay allocations (external coturn).
- **TLS:** termination/encryption per environment for public endpoints and hooks.
- **TURN:** required for restrictive NATs; credential issuance and coturn deployment external to MediaMTX.

## 5. Required verification actions (before implementation)

1. Clone and checkout `bluenviron/mediamtx` at **v1.15.0** (or chosen pinned tag/commit).
2. Confirm supported publish/read protocols, path/auth model, and **external authentication hook/API contract** for that version.
3. Confirm **Control API** endpoints and **Prometheus metrics** names/labels.
4. Validate WebRTC (WHIP/WHEP) and LL-HLS behavior in Docker with TikNP-like path/auth constraints.
5. Validate multi-instance behavior (independent nodes, no assumed clustering) and failure semantics.
6. Document any unsupported/changed features and adjust `04/08/09/10/11/12` designs accordingly.

## 6. Audit conclusion

MediaMTX is an appropriate **candidate streaming engine** for TikNP’s WebRTC+HLS hybrid design, but **all capabilities listed as required are pending verification** against the official v1.15.0 source/docs/runtime in this environment. Upstream repository access is a **blocking dependency** for source-level integration.
