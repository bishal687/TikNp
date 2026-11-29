# MONITORING_FOUNDATION.md

**Date:** 2026-11-14  
**Stack (foundation):** Prometheus + Grafana (Docker overlay); Kubernetes in-cluster stack deferred.

## 1. Components provided

| Component | Location | Purpose |
|---|---|---|
| Prometheus config | `infrastructure/docker/monitoring/prometheus.yml` | Scrape Prometheus self, MediaMTX `:9998/metrics`, backend placeholder `/api/v1/metrics` |
| Compose overlay | `infrastructure/docker-compose.monitoring.yml` | Prometheus v2.55.1, Grafana 11.3.0, persistent volumes, healthchecks |
| Grafana provisioning | `infrastructure/docker/monitoring/grafana/provisioning/**` | Prometheus datasource, dashboard provider |
| Dashboard | `infrastructure/docker/monitoring/grafana/dashboards/tiknp-foundation.json` | Basic placeholder/status panel |

## 2. Intended metrics (track when available)

- **Backend:** availability/latency/errors, process/runtime metrics, LIVE control-plane metrics (future).
- **MediaMTX:** node/service availability, connection/stream/viewer/publisher/bandwidth metrics **as exposed by pinned v1.15.0** (names must be verified; do not invent).
- **Containers/K8s (future):** cAdvisor/kube-state-metrics/node-exporter for CPU/memory/network/restarts/pod health.
- **Streaming capacity:** active sessions, ingress/egress bitrate, packet/RTT indicators where supported, HLS request/origin metrics, TURN allocations (future exporters/integrations).

## 3. Gaps and verification

- Backend `/api/v1/metrics` endpoint may not exist yet; scrape will show target down until implemented/exposed appropriately.
- MediaMTX metric names/labels differ by version and config; **verify actual `/metrics` output** in target environment and update Prometheus jobs/dashboards accordingly.
- No Alertmanager, no log aggregation, no SLO dashboards, no custom-metrics adapter for HPA in this stage.

## 4. Security and operations

- Grafana admin credentials are env-driven placeholders in overlay; restrict network access, rotate secrets, and disable anonymous access in shared envs.
- Prometheus/Grafana UIs should not be publicly exposed without authentication and network controls.
- Retention set to 15d in local overlay; adjust per environment and storage capacity.

## 5. Next steps (later prompts)

- Instrument NestJS and streaming components, add exporters, deploy in-cluster monitoring, define alerts/runbooks, and feed real metrics to admin infrastructure dashboard (no mock production metrics).
