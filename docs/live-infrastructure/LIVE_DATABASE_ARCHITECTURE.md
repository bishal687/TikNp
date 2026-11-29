# LIVE_DATABASE_ARCHITECTURE.md

**Date:** 2026-11-14  
**Status:** Design (Prompt 1). No LIVE infrastructure schema/migrations created or executed.  
**Conventions:** Align with existing TikNP patterns (TypeORM, PostgreSQL, migrations in `backend/src/database/migrations`); prefer **BIGINT internal IDs** and **UUID public IDs** for externally referenced entities where consistent. PostgreSQL is the persistent source of truth; Redis holds transient/real-time state.

## 1. Design principles

- **Additive evolution:** new tables/columns/indexes via forward migrations only; no destructive changes to existing schema or financial records.
- **Auditability:** record lifecycle transitions and operational events (scaling, assignments, infra actions) with timestamps and actor/context.
- **Integrity:** foreign keys where relationships are required; unique constraints for natural/business keys (e.g. one active assignment role per stream where applicable).
- **Performance:** indexes for hot queries (active sessions, node status/region, viewer-facing lookups, recent events) sized and validated with load tests later.
- **Separation:** streaming telemetry time-series may be sampled/rolled up; high-volume raw metrics primarily in Prometheus/TSDB, with summarized history in PostgreSQL as needed.

## 2. Entity overview (target)

| Entity | Purpose | PostgreSQL | Redis (transient) |
|---|---|---|---|
| `LiveSession` | Broadcast/session lifecycle and ownership | Yes | active state hints, counters |
| `StreamNode` | Registered streaming/infra node inventory and status | Yes | heartbeat TTL, live capacity signals |
| `StreamAssignment` | Binding of session to node(s)/roles/endpoints over time | Yes | fast routing cache (optional) |
| `StreamRegion` | Region metadata and routing/policy grouping | Yes | — |
| `StreamEndpoint` | Concrete publish/playback endpoints and protocol metadata | Yes | short-lived resolution cache (optional) |
| `ScalingEvent` | Scale up/down/provision decisions and outcomes | Yes | — |
| `InfrastructureResource` | Provisioned cloud/k8s resources inventory | Yes | — |
| `InfrastructureBudget` | Spend limits, periods, approvals, enforcement flags | Yes | current enforcement flags/counters (derived cache) |
| `NodeHealthRecord` | Historical health/heartbeat snapshots or incidents (sampled) | Yes (retained/summarized) | latest heartbeat/state |

**Existing related data (preserve):** `users`, `wallet*`, `gifts*`, `creator_earnings*`, `withdrawals*`, posts/media, etc. Future LIVE features may reference users/sessions but must not corrupt or delete historical financial linkages (e.g. existing `live_session_id` references retained as data/history).

## 3. Proposed entities and fields (conceptual)

> Types/index names are indicative; finalize during implementation to match existing naming conventions and ORM mappings.

### 3.1 StreamRegion
- **Internal:** `id BIGINT PK`
- **Public:** `public_id UUID UNIQUE`
- **Fields:** `code VARCHAR` (e.g. region key), `name`, `provider VARCHAR NULL`, `is_active BOOLEAN`, `metadata JSONB NULL`, timestamps
- **Indexes:** `UNIQUE(code)`, `idx_region_active`

### 3.2 StreamNode
- **Internal:** `id BIGINT PK`, **Public:** `public_id UUID UNIQUE`
- **Fields:** `region_id FK`, `role ENUM/SMALLINT` (`origin`,`webrtc`,`hls`,`turn`,`mixed`), `provider VARCHAR`, `provider_resource_id VARCHAR NULL`, `k8s_node_name VARCHAR NULL`, `capacity_profile JSONB` (max viewers/publishers/bandwidth/connections as measured), `status ENUM` (`provisioning`,`registering`,`healthy`,`unhealthy`,`draining`,`offline`,`decommissioned`), `drain_started_at NULL`, `last_heartbeat_at`, `version/config_hash`, `labels JSONB`, timestamps
- **Indexes:** `idx_node_status_region_role`, `idx_node_provider_resource`, `idx_node_last_heartbeat`
- **Constraints:** unique `(provider, provider_resource_id)` where applicable

### 3.3 LiveSession
- **Internal:** `id BIGINT PK`, **Public:** `public_id UUID UNIQUE`
- **Fields:** `host_user_id FK users(id)` (BIGINT), `title/metadata JSONB`, `status ENUM` (`created`,`starting`,`live`,`ending`,`ended`,`failed`,`cancelled`), `visibility/policy`, `started_at/ended_at`, `origin_assignment_id FK NULL`, `region_preference_id FK NULL`, `recording_flags/config JSONB`, timestamps
- **Indexes:** `idx_session_status_started`, `idx_session_host_status`, `idx_session_public_id`
- **Notes:** integrate with existing user/auth models; do not replace historical live tables in-place destructively.

### 3.4 StreamEndpoint
- **Internal:** `id BIGINT PK`, **Public:** `public_id UUID UNIQUE`
- **Fields:** `session_id FK`, `node_id FK NULL`, `protocol ENUM` (`webrtc_publish`,`webrtc_play`,`hls`), `direction ENUM` (`ingest`,`playback`), `url_or_path_ref` (store reference/identifier; avoid embedding long-lived secrets), `cdn_enabled BOOLEAN`, `expires_at NULL`, `is_active BOOLEAN`, `priority INT`, timestamps
- **Indexes:** `idx_endpoint_session_active`, `idx_endpoint_node_protocol`
- **Constraints:** uniqueness per session/protocol/direction/active window as defined by assignment rules

### 3.5 StreamAssignment
- **Internal:** `id BIGINT PK`, **Public:** `public_id UUID UNIQUE`
- **Fields:** `session_id FK`, `node_id FK`, `role ENUM` (`origin`,`webrtc_playback`,`hls_packager`), `status ENUM` (`active`,`standby`,`draining`,`released`,`failed`), `assigned_at`, `released_at NULL`, `reason/code`, `metadata JSONB`, timestamps
- **Indexes:** `idx_assignment_session_status`, `idx_assignment_node_status`, `idx_assignment_active_node_role`
- **Constraints:** enforce single active origin per session (partial unique index or application-enforced invariant with DB support)

### 3.6 ScalingEvent
- **Internal:** `id BIGINT PK`, **Public:** `public_id UUID UNIQUE`
- **Fields:** `trigger ENUM` (`auto`,`manual`,`emergency`), `direction ENUM` (`up`,`down`,`none`), `reason`, `from_count/to_count`, `pool_role/region_id`, `requested_at/completed_at`, `status ENUM` (`requested`,`approved`,`in_progress`,`succeeded`,`failed`,`rolled_back`), `budget_check_result`, `metrics_snapshot JSONB` (bounded), `error_code/message`, `actor_user_id FK NULL`, timestamps
- **Indexes:** `idx_scaling_status_requested`, `idx_scaling_region_pool_time`

### 3.7 InfrastructureResource
- **Internal:** `id BIGINT PK`, **Public:** `public_id UUID UNIQUE`
- **Fields:** `provider VARCHAR`, `provider_resource_id VARCHAR`, `resource_type ENUM` (`vm`,`node_pool`,`lb`,`dns`,`other`), `region_id FK NULL`, `stream_node_id FK NULL`, `status ENUM` (`provisioning`,`active`,`draining`,`terminating`,`terminated`,`failed`), `hourly_cost_estimate DECIMAL NULL`, `currency`, `tags/labels JSONB`, `created_by_event_id FK NULL`, timestamps
- **Indexes:** `UNIQUE(provider, provider_resource_id)`, `idx_infra_status_type_region`

### 3.8 InfrastructureBudget
- **Internal:** `id BIGINT PK`, **Public:** `public_id UUID UNIQUE`
- **Fields:** `scope ENUM` (`global`,`environment`,`provider`,`region`), `period ENUM` (`monthly`,`daily`,`rolling`), `limit_amount DECIMAL`, `currency`, `soft_threshold_pct`, `hard_threshold_pct`, `current_estimated_spend DECIMAL` (materialized/updated), `provisioning_enabled BOOLEAN`, `approval_required BOOLEAN`, `last_evaluated_at`, `updated_by_admin_id FK NULL`, timestamps
- **Indexes:** `idx_budget_scope_active`

### 3.9 NodeHealthRecord
- **Internal:** `id BIGINT PK`
- **Fields:** `node_id FK`, `observed_at TIMESTAMP`, `status ENUM`, `cpu_pct`, `mem_pct`, `net_in_bps`, `net_out_bps`, `active_publishers`, `active_viewers`, `active_streams`, `connection_errors`, `source ENUM` (`heartbeat`,`probe`,`metrics`), `details JSONB` (bounded)
- **Indexes:** `idx_health_node_observed`, optional partitioning/retention policy for high volume
- **Retention:** keep summarized history; raw high-frequency samples primarily in observability TSDB.

## 4. Relationships (summary)

- `StreamRegion 1—N StreamNode`
- `User (host) 1—N LiveSession`
- `LiveSession 1—N StreamAssignment`, `1—N StreamEndpoint`
- `StreamNode 1—N StreamAssignment`, `1—N StreamEndpoint (optional)`, `1—N NodeHealthRecord`, `1—0..1 InfrastructureResource (logical link)`
- `ScalingEvent 1—N InfrastructureResource (created/affected)` (optional linkage)

## 5. Redis data structures (transient, target)

| Key pattern (illustrative) | Type | Purpose | TTL/eviction |
|---|---|---|---|
| `live:node:{nodePublicId}:heartbeat` | string/hash | last heartbeat + status snapshot | short TTL (e.g. 2–3x interval) |
| `live:node:{nodePublicId}:capacity` | hash | current viewers/publishers/streams/bandwidth headroom | short TTL, refreshed on report |
| `live:session:{sessionPublicId}:state` | hash | active viewer count, protocol hints, assigned nodes | session-scoped/TTL |
| `live:session:{sessionPublicId}:viewers` | set/zset/counter | presence/counting (implementation choice) | bounded/TTL |
| `live:assign:{sessionPublicId}` | string/json | cached endpoint/routing decision | very short TTL |
| `live:locks:assign:{sessionPublicId}` | string (lock) | prevent double assignment | lock TTL |
| `live:ratelimit:*` | counter | token issuance/API/node reporting limits | window TTL |

Redis must not be the sole store for financial, audit-critical, or irreversible lifecycle records.

## 6. Data retention and lifecycle

- **Sessions/assignments/events/resources:** retain for audit/analytics per policy (configurable); support archival/export.
- **NodeHealthRecord:** downsample/expire raw rows; retain aggregates for capacity planning.
- **Tokens/secrets:** never stored in plaintext DB fields; store hashes/metadata only if needed.
- **Compliance/privacy:** minimize PII in streaming telemetry; align with existing user data policies.

## 7. Migration strategy (future, approved stages)

- Create new tables/indexes in dedicated migrations; backfill defaults safely.
- Add references to existing `users` via bigint FKs consistent with current schema.
- Coordinate any optional linkage to historical `live_sessions`/gift/earnings records only via non-destructive, validated steps (no drops/rewrites of applied migrations).
- Validate query plans and locking behavior under load before production rollout.

## 8. Current repository status

- LIVE infrastructure entities above do **not** exist in current schema. Existing live-era migrations/tables relate to prior implementation and preserved financial references; they must be handled per approved cleanup/rebuild plan without data loss.
