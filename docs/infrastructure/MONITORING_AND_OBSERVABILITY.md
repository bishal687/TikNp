# Monitoring and Observability

**Consolidated from:** `docs/live-infrastructure/OBSERVABILITY_ARCHITECTURE.md`, `MONITORING_FOUNDATION.md`, plus infra compose monitoring overlay.  
**Date:** consolidated 2026-11-27.  
**Status:** Foundation scaffolding. Prometheus/Grafana/Alertmanager/Loki described; backup scripts NOT TESTED.

## Table of Contents

1. [Stack](#stack)
2. [Endpoints](#endpoints)
3. [Metric domains](#metric-domains)
4. [Dashboards](#dashboards)
5. [Alert rules](#alert-rules)
6. [Loki logging](#loki)
7. [Backup scripts](#backups)
8. [Gaps](#gaps)
9. [Current status vs planned](#current-status-vs-planned)

## Stack

Prometheus v2.55.1, Grafana 11.3.0, Alertmanager, Loki. Optional overlay `infrastructure/docker-compose.monitoring.yml` (external network `tiknp-live-infra`). Persistent volumes `tiknp_prometheus_data`, `tiknp_grafana_data`. Prometheus scrapes backend `/api/v1/metrics` (placeholder) and MediaMTX `:9998/metrics`. Grafana provisioned with Prometheus datasource + foundation dashboard (`infrastructure/docker/monitoring/grafana/**`).

## Endpoints

- Backend: `/api/v1/metrics`, `/health/live`, `/health/ready`, `/health/streaming`.
- MediaMTX: API `:9997` (internal), metrics `:9998` (internal, never public).
- Prometheus: `:9090` (restrict access). Grafana: `3002→3000` (restrict; change admin creds).
- Backend health endpoints exposed via ClusterIP 3001; probes on `/api/v1/health`.

## Metric domains

- HTTP/API: request rate, latency, error rate, status codes.
- Backend runtime: Node.js memory, event loop, DB/Redis connection health.
- Streaming/MediaMTX: stream count, viewer count, WebRTC sessions, HLS, RTSP, ICE failures, bitrate.
- Infrastructure: CPU, memory, network, disk, pod restarts.
- Business: signups, uploads, live sessions, messages (where instrumented).

## Dashboards

Foundation dashboard provisioned via Grafana provider. Additional dashboards (streaming SLO, backend API, infra capacity) planned. Dashboard JSON under `infrastructure/docker/monitoring/grafana/`. Access restrict to admin/VPN.

## Alert rules

Baseline alert rules planned: backend down, high error rate, high latency, MediaMTX down, stream failures, resource saturation, disk pressure. Alertmanager routing to be configured per environment. Exact thresholds TBD pending measurements.

## Loki

Loki for centralized logs (application + infra). Log shipping from backend containers and MediaMTX. Retention and storage backend (S3/MinIO) to be configured. Not yet provisioned in compose overlay (planned).

## Backup scripts

Backup scripts for Prometheus/Grafana/volumes documented but NOT TESTED. Includes volume snapshot and config export. Restore procedures not validated. Do not rely on untested backups for production.

## Gaps

- Metric names must be verified against pinned MediaMTX version.
- No ServiceMonitor/PodMonitor CRDs in K8s base.
- No in-cluster Prometheus/Grafana manifests (Stateful PVCs, retention, backup/restore) — not deployed.
- Alertmanager routing and on-call integration not configured.
- No distributed tracing (OpenTelemetry) yet.
- Health endpoint `/health/streaming` semantics to be validated against live sessions.

## Current status vs planned

- Prometheus/Grafana compose overlay: config PASS; runtime NOT TESTED.
- Provisioned datasource + foundation dashboard: created.
- Alertmanager/Loki: planned, not wired.
- Backup scripts: NOT TESTED.
- In-cluster observability: not implemented.

## Cross-links

Siblings: `DOCKER_AND_LOCAL_INFRASTRUCTURE.md`, `STORAGE_AND_MEDIA_PROCESSING.md`, `DEPLOYMENT_GUIDE.md`, `SCALABILITY_AND_CAPACITY.md`. Related: `../live/LIVE_WEBRTC_AND_MEDIAMTX.md`, `../development/ENVIRONMENT_CONFIGURATION.md`.
