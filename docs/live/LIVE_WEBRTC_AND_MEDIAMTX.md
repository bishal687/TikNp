# TikNP LIVE — WebRTC and MediaMTX

## Table of Contents
- [MediaMTX version](#mediamtx-version)
- [Config (ports, path, auth)](#config-ports-path-auth)
- [WHIP publish](#whip-publish)
- [WHEP playback](#whep-playback)
- [ICE restart](#ice-restart)
- [Track replacement](#track-replacement)
- [Health](#health)
- [Docker networking](#docker-networking)
- [Local setup commands](#local-setup-commands)
- [Hybrid fallback](#hybrid-fallback)
- [Current status vs planned](#current-status-vs-planned)
- [Cross-links](#cross-links)

## MediaMTX version

Pinned: `bluenviron/mediamtx:1.21.3`. Correct any references to v1.15.0 to 1.21.3. Docs dated 2026-11-14 referenced v1.15.0 for upstream verification; superseded.

## Config (ports, path, auth)

- WHIP/WHEP HTTP server: `:8889`.
- ICE/UDP: `:8189`.
- HLS: `:8888`.
- RTSP: `:8554`.
- API: `:9997` (internal).
- Metrics: `:9998` (internal).
- Path regex: `~^live/.+$`.
- External HTTP auth hook to backend: `authHTTPAddress backend:3001`.
- Token passed as query `?token=` and/or hook fields; endpoints built from `MEDIAMTX_PUBLIC_WEBRTC_BASE_URL`.
- ICE servers supplied via env: `MEDIAMTX_STUN_URLS`, `MEDIAMTX_TURN_URLS`, `MEDIAMTX_TURN_USERNAME`, `MEDIAMTX_TURN_CREDENTIAL`, `MEDIAMTX_WEBRTC_ICE_SERVERS_JSON`; returned in publish/playback descriptors.

## WHIP publish

- Endpoint: `POST /{streamPath}/whip` (SDP offer/answer) on :8889.
- Publish URL built from `MEDIAMTX_PUBLIC_WEBRTC_BASE_URL`.
- Backend issues short-lived publish token (hash stored in `live_stream_endpoints`), returned once to client for signaling.
- MediaMTX external auth hook validates publish per `POST /internal/live/mediamtx/auth` (publish action, path, ip, user/token/query).
- Session becomes `live` only after backend publisher verification (probe `isPathPublishing`), not on publish click.

## WHEP playback

- Endpoint: `POST /{streamPath}/whep` (SDP offer/answer) on :8889.
- Playback descriptor from `GET/POST /live/sessions/:id/playback` returns options[] (webrtc/hls) + recommended; join via `POST .../join` returns WHEP/HLS options + ICE servers.
- Read authorization via internal auth hook (read eligibility).
- HLS fallback on :8888 for large audiences / non-WebRTC clients.

## ICE restart

- `PATCH trickle-ice-sdpfrag` for ICE restart (trickle ICE).
- Frontend `webrtc-publisher.ts`/`webrtc-player.ts` handle connection state, recovery, retry.

## Track replacement

- Supported on device switch during live (creator studio track replace).
- MediaMTX endpoints allow track replacement without full republish.

## Health

- `/health/streaming` endpoint for streaming health.
- Node health via `/internal/live/nodes/:nodeId/heartbeat` and register.
- Metrics on :9998 (internal), Prometheus/Grafana in infra plane.

## Docker networking

- `authHTTPAddress backend:3001` (MediaMTX → backend internal hook).
- Ports mapped: 8889, 8189 (UDP), 8888, 8554.
- API/metrics 9997/9998 internal (not publicly exposed).
- Dev: Docker Compose (existing services + infra MediaMTX foundation).
- Staging/Prod: Kubernetes + CDN + TURN + observability; multi-node pools future.

## Local setup commands

See `19_LOCAL_STREAMING_SETUP.md`. Typical:
- Start MediaMTX container: `docker run --rm -p 8889:8889 -p 8189:8189/udp -p 8888:8888 -p 8554:8554 bluenviron/mediamtx:1.21.3`.
- Backend: `npm run build` / `npx tsc -p tsconfig.build.json --noEmit`; run NestJS.
- Frontend: Vite dev server; routes `/live`, `/live/studio`, `/live/:id`.
- Env: set `MEDIAMTX_PUBLIC_WEBRTC_BASE_URL`, ICE server envs, `authHTTPAddress`.

## Hybrid fallback

WebRTC primary (WHIP publish, WHEP playback) on :8889; HLS on :8888 as fallback for large audiences/non-WebRTC. Backend selects endpoints per policy, authz, health/capacity; playback descriptor returns both options + recommended mode.

## Current status vs planned

- Implemented (code+config): WHIP/WHEP endpoints usage, ICE config, track replace, health route, Docker config docs.
- Runtime-verified: Stage 2.2 harness 2026-11-22 (WHIP publish + WHEP playback).
- Not runtime-verified: external auth contract against pinned 1.21.3; full Docker+DB+Redis+MediaMTX E2E in all paths; TURN/CDN vendor finals.
- Design-only: LiveKit-primary SFU migration (not implemented).
- Stage 4 NOT APPROVED — see `LIVE_REMAINING_GAPS.md`.

## Cross-links

`LIVE_OVERVIEW.md`, `LIVE_ARCHITECTURE.md`, `LIVE_BACKEND.md`, `LIVE_FRONTEND.md`, `LIVE_RECOVERY_AND_RELIABILITY.md`, `LIVE_SECURITY.md`, `LIVE_TESTING_AND_VERIFICATION.md`, `LIVE_REMAINING_GAPS.md`, `../architecture/SYSTEM_ARCHITECTURE.md`.

## Unknowns / open questions

- Exact MediaMTX external auth payload fields not runtime-verified against 1.21.3.
- TURN vendor/config final decision pending.
- CDN vendor/config final decision pending.
- Node registry/assignment at scale not implemented.

