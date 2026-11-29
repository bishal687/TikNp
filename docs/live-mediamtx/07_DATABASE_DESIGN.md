# 07_DATABASE_DESIGN.md

**Date:** 2026-11-14  
**Database:** PostgreSQL (existing). ORM: TypeORM. **No migrations executed in this audit.**  
**Conventions:** BIGINT internal PKs (`identity`), UUID `public_id` for external references (where applicable), `timestamptz` created/updated, FKs, indexes on hot paths, soft/explicit lifecycle states.

## 1. Existing schema considerations (must preserve)

- **Do not duplicate:** `users`, wallet tables (`wallets`, `wallet_ledger`, `payment_orders`, `coin_packages`), `gifts` (catalog), `gift_sends`, `creator_earnings`/`creator_earnings_sources`/`creator_revenue_policy`, `withdrawals*`, `notifications`, messaging tables.
- **Historical live artifacts (present):** migrations `1700000000007-add-live` (`live_sessions`, `live_viewers`, `live_comments`), `1700000000010-add-live-moderation`, `1700000000015-live-stage2-session-management` (lifecycle/token/heartbeat columns, partial unique active creator index as defined). Current source has no live entities mapped.
- **Financial linkages:** `gift_sends.session_id` and `creator_earnings_sources.live_session_id` exist; values/history must be preserved. Any new session model must define compatibility (reuse/adapt/migrate references additively).

## 2. Target entities (proposed)

> Field lists are design targets; finalize types/nullability/constraints during implementation to match verified requirements and existing conventions.

### 2.1 `live_sessions` (evolve/reconcile with historical table)
- **Purpose:** canonical LIVE session/broadcast lifecycle.
- **Key fields:** `id` BIGINT PK, `public_id` UUID UNIQUE, `host_user_id` FK→users, `title`, `description`, `visibility`, `status` (created/preparing/live/interrupted/ending/ended/failed/cancelled), `started_at`, `ended_at`, `last_heartbeat_at`, `active_stream_node_id` FK (nullable), `stream_path`/`stream_key_hash` or token metadata, `region`/`config` JSONB (bounded), `viewer_peak`, timestamps.
- **Indexes:** `(status, started_at desc)`, `(host_user_id, created_at desc)`, unique active-session-per-host policy (reconcile with existing partial index), `public_id`.
- **Retention:** keep ended/failed records for analytics/audit per policy.

### 2.2 `live_stream_nodes`
- **Purpose:** registered MediaMTX nodes/capacity units.
- **Key fields:** `id`, `public_id`, `name`, `region`, `role` (origin/edge/webrtc/hls/mixed), `base_url_internal`, `public_urls`/capabilities JSONB, `status` (provisioning/healthy/unhealthy/draining/offline), `capacity` (max viewers/publishers/bw hints), `last_heartbeat_at`, `version/config_hash`, timestamps.
- **Indexes:** `(status, region, role)`, `last_heartbeat_at`, unique node identity/endpoint as defined.
- **Security:** store internal addresses/credentials references securely; never expose raw admin creds.

### 2.3 `live_stream_assignments`
- **Purpose:** bind session to node(s)/roles over time.
- **Key fields:** `id`, `public_id`, `session_id` FK, `node_id` FK, `role` (ingest_origin/playback_webrtc/playback_hls), `status` (active/standby/draining/released/failed), `assigned_at`, `released_at`, `reason`, timestamps.
- **Indexes:** `(session_id, status)`, `(node_id, status)`, constraint for single active ingest origin per session (as designed).
- **Lifecycle:** immutable history rows preferred over destructive updates.

### 2.4 `live_viewer_sessions`
- **Purpose:** per-viewer participation/session analytics and access control state.
- **Key fields:** `id`, `public_id`, `live_session_id` FK, `user_id` FK nullable (guest policy if ever allowed, else required), `joined_at`, `left_at`, `last_seen_at`, `playback_mode` (webrtc/hls), `node_id` FK nullable, `client/session_meta` JSONB (bounded), `state` (active/left/kicked/banned), timestamps.
- **Indexes:** `(live_session_id, state, last_seen_at)`, `(user_id, live_session_id)`, unique active viewer constraint per policy.
- **Retention:** aggregate/summarize for analytics; define TTL/archival for high volume.

### 2.5 `live_stream_endpoints`
- **Purpose:** issued/resolvable playback & publish descriptors (metadata, not long-lived secrets).
- **Key fields:** `id`, `public_id`, `session_id` FK, `node_id` FK, `type` (publish_webrtc/play_webrtc/play_hls), `url_ref`/path, `protocol_details` JSONB, `expires_at`, `is_active`, timestamps.
- **Indexes:** `(session_id, type, is_active)`, `expires_at`.
- **Security:** no plaintext reusable stream keys; store hashes/identifiers only.

### 2.6 `live_session_analytics`
- **Purpose:** durable aggregated metrics per session/time bucket.
- **Key fields:** `id`, `session_id` FK, `bucket_start`, `bucket_granularity`, `concurrent_viewers`, `peak_viewers`, `joins/leaves`, `chat_count`, `gift_count`, `gift_coin_total`, `ingest_bitrate_avg` (if available), `error_counts` JSONB, timestamps.
- **Indexes:** `(session_id, bucket_start)` unique per granularity.
- **Note:** high-frequency raw telemetry stays in Prometheus/logs; DB holds aggregates.

### 2.7 `live_chat_messages` (reconcile with historical `live_comments` if retained)
- **Purpose:** persisted LIVE room chat.
- **Key fields:** `id`, `public_id`, `session_id` FK, `user_id` FK, `message`, `type` (text/system), `visibility/status` (visible/hidden/deleted), `moderation_meta` JSONB, timestamps.
- **Indexes:** `(session_id, created_at desc)`, `(user_id, created_at desc)`.
- **Policy:** rate-limit support, retention/moderation deletion semantics aligned with platform rules.

### 2.8 `live_gift_transactions` (integration layer)
- **Purpose:** LIVE-context linkage/idempotency for gifts if separate from `gift_sends` (preferred: **extend/link** rather than duplicate financial truth).
- **Design choice:** reuse `gift_sends` + `wallet_ledger`/earnings as source of truth; add nullable `live_session_id`/context fields or a mapping table with FKs and unique idempotency keys. **No duplicate monetary ledgers.**
- **Indexes:** `(session_id, created_at)`, unique `(idempotency_key)`/source reference as applicable.

### 2.9 `live_moderation_actions`
- **Purpose:** auditable moderation events (reconcile with historical `live_moderation_actions`).
- **Key fields:** `id`, `public_id`, `session_id` FK, `actor_user_id` FK, `target_user_id` FK nullable, `action` (mute/kick/ban/unban/end/report_resolve/warn), `reason`, `duration/expires_at`, `metadata` JSONB, timestamps.
- **Indexes:** `(session_id, created_at desc)`, `(target_user_id, created_at desc)`.

### 2.10 `live_scaling_events`
- **Purpose:** auditable autoscaling/provisioning decisions and outcomes (future stages).
- **Key fields:** `id`, `public_id`, `trigger` (auto/manual), `direction` (up/down/none), `pool/region`, `from/to`, `status`, `reason`, `metrics_snapshot` JSONB (bounded), `budget_check`, `actor`, timestamps.
- **Indexes:** `(status, created_at desc)`, `(region, pool, created_at desc)`.

## 3. Relationships (conceptual)

- `users 1—N live_sessions` (host)
- `live_sessions 1—N live_stream_assignments`, `1—N live_viewer_sessions`, `1—N live_stream_endpoints`, `1—N live_session_analytics`, `1—N live_chat_messages`, `1—N live_moderation_actions`
- `live_stream_nodes 1—N live_stream_assignments` and heartbeats/health records (separate table optional)
- Gifts/earnings: linked by session/reference to existing `gift_sends`/`wallet_ledger`/`creator_earnings_sources` (no duplication)

## 4. Redis structures (planned, transient)

- `live:session:{id}:state` (hash), `live:session:{id}:viewers` (count/set), `live:node:{id}:heartbeat` (TTL), `live:assign:lock:{sessionId}` (lock), rate-limit keys for chat/gifts/join, short-lived playback token caches — all **reconstructable/non-authoritative for money/audit**.

## 5. Migration strategy (future, approved)

1. Inspect existing live tables/constraints in target DB; choose **additive** path (alter/extend/create new tables, backfill where safe).
2. Preserve `gift_sends.session_id` and `creator_earnings_sources.live_session_id` data/semantics; map to canonical session IDs if model changes.
3. Add indexes/constraints concurrently-safe where possible in production (separate ops plan).
4. No drops, no destructive rewrites of applied migrations, no financial data modification.

## 6. Data integrity and performance notes

- Transactions for session state transitions that affect uniqueness (e.g. single active ingest) and for all monetary flows.
- Idempotency keys/unique references for external retries (gifts, webhooks/hooks if used).
- Partition/archive strategy for high-volume chat/viewer/analytics tables as scale requires (later).

## 7. Implementation status (Prompt 3 / Stage 1 foundation — 2026-11-14)

| Requirement | Frontend | Backend | Database | Tests | Status |
|---|---|---|---|---|---|
| Reconcile `live_sessions` (additive `visibility`, `config`) preserving 0007/0010/0015 & token/hash columns | N/A | `backend/src/live/entities/live-session.entity.ts` | `backend/src/database/migrations/20261115014033264-live-streaming-infra.ts` (add columns if missing) | `tsc/build` PASS; migration execution NOT TESTED | **PARTIALLY IMPLEMENTED** |
| `live_stream_nodes` | N/A | `backend/src/live/entities/live-stream-node.entity.ts` | migration creates table/indexes | `tsc/build` PASS | **PARTIALLY IMPLEMENTED** (schema/entity; runtime NOT TESTED) |
| `live_stream_assignments` | N/A | `backend/src/live/entities/live-stream-assignment.entity.ts` | migration creates table/FKs/indexes | `tsc/build` PASS | **PARTIALLY IMPLEMENTED** |
| `live_stream_endpoints` | N/A | `backend/src/live/entities/live-stream-endpoint.entity.ts` | migration creates table/FKs/indexes | `tsc/build` PASS | **PARTIALLY IMPLEMENTED** |
| `live_viewer_sessions` (new control-plane table) | N/A | `backend/src/live/entities/live-viewer-session.entity.ts` | migration creates table/FKs/indexes | `tsc/build` PASS | **PARTIALLY IMPLEMENTED** |
| `live_session_analytics` | N/A | — | migration creates table/FKs/unique bucket index | `tsc/build` PASS (migration file) | **PARTIALLY IMPLEMENTED** (DB schema only) |
| `live_scaling_events` | N/A | — | migration creates table | `tsc/build` PASS | **PARTIALLY IMPLEMENTED** (DB schema only) |
| Historical tables preserved: `live_viewers`, `live_comments`, `live_reports`, moderation tables, `gift_sends.session_id`, `creator_earnings_sources.live_session_id` | N/A | N/A | No drops/rewrites; additive only | Inspected migration/entity code | **IMPLEMENTED** (no destructive changes introduced) |

**Evidence:** migration file `backend/src/database/migrations/20261115014033264-live-streaming-infra.ts`; entities under `backend/src/live/entities/`. **Migrations not executed**; DB persistence/runtime verification **NOT TESTED**. No financial records modified.
