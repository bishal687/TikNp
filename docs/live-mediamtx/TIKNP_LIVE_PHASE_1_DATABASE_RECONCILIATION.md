# TIKNP LIVE Phase 1 — Database Environment Reconciliation

**Date:** 2026-11-27
**Environment:** Staging
**Status:** RECONCILED — migration applied, schema verified

## Database Connection

Staging PostgreSQL is running via Docker Compose and accessible from the host:

| Property | Value |
|----------|-------|
| Host | `localhost` |
| Port | `5432` |
| Database | `tiknp` |
| User | `tiknp` |
| Password | `tiknp_password` |
| Connection string | `postgresql://tiknp:tiknp_password@localhost:5432/tiknp` |

### Docker Containers (all healthy)

| Container | Image | Ports | Status |
|-----------|-------|-------|--------|
| `tiknp-postgres` | `postgres:16-alpine` | 5432 | healthy |
| `tiknp-backend` | `tiknp-backend` | 3001 | healthy |
| `tiknp-mediamtx` | `tiknp-mediamtx:1.21.3-foundation` | 8554, 8888–8889, 8189, 9997–9998 | healthy |
| `tiknp-redis` | `redis:7-alpine` | 6379 | healthy |

### `.env` File

Located at `C:\Users\Bishal\OneDrive\Desktop\Projects\TikNP\.env`. Contains `DATABASE_URL=postgresql://tiknp:tiknp_password@postgres:5432/tiknp` (Docker Compose service name `postgres`). From the host machine, `localhost:5432` is used instead.

## Schema Reconciliation

### Before migration

`live_sessions` table existed with 25 columns but was **missing**:
- `max_video_participants`
- `sfu_room_id`

`live_participants` table did **not exist**.

Migration `20261127083000000-add-live-participants` was **not applied** (not in `migrations` table).

### After migration

`live_sessions` now has 27 columns including `max_video_participants` (int, NOT NULL, DEFAULT 16) and `sfu_room_id` (varchar(128), nullable).

`live_participants` table created with 15 columns, 2 foreign keys, 2 indexes, and a CHECK constraint on `max_video_participants` (1–16).

Migration recorded in `migrations` table.

### Tables in staging database (30 total)

blocks, coin_packages, comments, conversation_outbox_events, conversation_reads, conversation_user_settings, conversations, creator_earnings, creator_earnings_sources, creator_revenue_policies, follows, gift_sends, gifts, hashtags, likes, live_chat_messages, live_comments, live_moderation_actions, live_moderator_assignments, live_reports, live_scaling_events, **live_session_analytics**, **live_sessions**, live_stream_assignments, live_stream_endpoints, live_stream_nodes, live_viewer_restrictions, live_viewer_sessions, live_viewers, mentions, message_attachments, message_reactions, message_requests, messages, migrations, notifications, payment_orders, payout_methods, post_hashtags, post_media, post_views, posts, refresh_tokens, reports, saves, shares, user_chat_settings, user_privacy_settings, users, wallet_ledger, wallets, withdrawal_requests, withdrawal_status_history

## Migration History (staging)

25 migrations previously applied (ids 1–25). Migration 26 (`AddLiveParticipants20261127083000000`) now applied as the latest.

## Backend Entity Consistency

| Entity | DB Column | Entity Property | Type Match |
|--------|-----------|-----------------|------------|
| `LiveSession` | `max_video_participants` (int) | `maxVideoParticipants` | number |
| `LiveSession` | `sfu_room_id` (varchar, nullable) | `sfuRoomId` | string \| null |
| `LiveParticipant` | `id` (bigint identity) | `id` | bigint |
| `LiveParticipant` | `live_session_id` (bigint) | `liveSessionId` | bigint |
| `LiveParticipant` | `user_id` (bigint) | `userId` | bigint |

Note: `LiveSession.creator_id` is `bigint` in the database. The `LiveParticipantService` uses string user IDs in tests but bigint in production. FK types match (`bigint` → `bigint`).

## Remaining Items (deferred to Phase 2)

- MediaMTX version conflict (1.21.3 root compose vs v1.15.0 docs) — unresolved, not Phase 1 scope
- TURN deployment — unresolved, not Phase 1 scope
- Real WebRTC media path — not Phase 1 scope
- Socket.IO Redis adapter — not Phase 1 scope

## Verification Commands

```bash
# Connect and inspect
node -e "const { Pool } = require('pg'); const pool = new Pool({ connectionString: 'postgresql://tiknp:tiknp_password@localhost:5432/tiknp' }); pool.query('SELECT * FROM live_participants LIMIT 5').then(r => console.log(r.rows)).finally(() => pool.end());"

# Verify migration recorded
node -e "const { Pool } = require('pg'); const pool = new Pool({ connectionString: 'postgresql://tiknp:tiknp_password@localhost:5432/tiknp' }); pool.query(\"SELECT * FROM migrations WHERE name LIKE '%LiveParticipants%'\").then(r => console.log(r.rows)).finally(() => pool.end());"
```
