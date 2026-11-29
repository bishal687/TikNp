# TikNP — DATABASE_MIGRATION_PLAN.md

**Stage 3A — Migration Dependency Plan**  
**Project:** TikNP  
**Database:** PostgreSQL  
**Backend:** Laravel 12 (per task instructions)  
**Status:** Proposed — no migrations generated yet  
**Existing migrations:** 0 (no backend present — see DATABASE_AUDIT.md)

## 1. Migration Naming Convention

`YYYY_MM_DD_HHMMSS_create_TABLENAME_table.php`

Laravel convention. Tables created in dependency order. No existing migrations to reconcile against.

## 2. Migration Dependency Table

| Order | Migration filename | Tables | Dependencies | Action |
|---|---|---|---|---|
| 1 | 2026_01_01_000000_create_users_table.php | users | — | CREATE |
| 2 | 2026_01_01_000001_create_user_profiles_table.php | user_profiles | users | CREATE |
| 3 | 2026_01_01_000002_create_user_settings_table.php | user_settings | users | CREATE |
| 4 | 2026_01_01_000003_create_user_privacy_settings_table.php | user_privacy_settings | users | CREATE |
| 5 | 2026_01_01_000004_create_user_social_accounts_table.php | user_social_accounts | users | CREATE |
| 6 | 2026_01_01_000005_create_user_sessions_table.php | user_sessions | users | CREATE |
| 7 | 2026_01_01_000006_create_email_verifications_table.php | email_verifications | users | CREATE |
| 8 | 2026_01_01_000007_create_phone_verifications_table.php | phone_verifications | users | CREATE |
| 9 | 2026_01_01_000008_create_follows_table.php | follows | users | CREATE |
| 10 | 2026_01_01_000009_create_follow_requests_table.php | follow_requests | users | CREATE |
| 11 | 2026_01_01_000010_create_user_blocks_table.php | user_blocks | users | CREATE |
| 12 | 2026_01_01_000011_create_user_mutes_table.php | user_mutes | users | CREATE |
| 13 | 2026_01_01_000012_create_posts_table.php | posts | users | CREATE |
| 14 | 2026_01_01_000013_create_post_media_table.php | post_media | posts | CREATE |
| 15 | 2026_01_01_000014_create_hashtags_table.php | hashtags | — | CREATE |
| 16 | 2026_01_01_000015_create_post_hashtags_table.php | post_hashtags | posts, hashtags | CREATE |
| 17 | 2026_01_01_000016_create_post_mentions_table.php | post_mentions | posts, users | CREATE |
| 18 | 2026_01_01_000017_create_post_likes_table.php | post_likes | posts, users | CREATE |
| 19 | 2026_01_01_000018_create_comments_table.php | comments | posts, users, comments | CREATE |
| 20 | 2026_01_01_000019_create_comment_likes_table.php | comment_likes | comments, users | CREATE |
| 21 | 2026_01_01_000020_create_post_bookmarks_table.php | post_bookmarks | posts, users | CREATE |
| 22 | 2026_01_01_000021_create_post_views_table.php | post_views | posts, users | CREATE |
| 23 | 2026_01_01_000022_create_post_shares_table.php | post_shares | posts, users | CREATE |
| 24 | 2026_01_01_000023_create_sounds_table.php | sounds | users | CREATE |
| 25 | 2026_01_01_000024_create_post_sounds_table.php | post_sounds | posts, sounds | CREATE |
| 26 | 2026_01_01_000025_create_notifications_table.php | notifications | users | CREATE |
| 27 | 2026_01_01_000026_create_push_devices_table.php | push_devices | users | CREATE |
| 28 | 2026_01_01_000027_create_conversations_table.php | conversations | users | CREATE |
| 29 | 2026_01_01_000028_create_conversation_participants_table.php | conversation_participants | conversations, users | CREATE |
| 30 | 2026_01_01_000029_create_messages_table.php | messages | conversations, users, messages | CREATE |
| 31 | 2026_01_01_000030_create_message_attachments_table.php | message_attachments | messages | CREATE |
| 32 | 2026_01_01_000031_create_message_reads_table.php | message_reads | messages, users | CREATE |
| 33 | 2026_01_01_000032_create_live_streams_table.php | live_streams | users | CREATE |
| 34 | 2026_01_01_000033_create_live_viewer_sessions_table.php | live_viewer_sessions | live_streams, users | CREATE |
| 35 | 2026_01_01_000034_create_live_chat_messages_table.php | live_chat_messages | live_streams, users | CREATE |
| 36 | 2026_01_01_000035_create_live_moderation_actions_table.php | live_moderation_actions | live_streams, users | CREATE |
| 37 | 2026_01_01_000036_create_wallets_table.php | wallets | users | CREATE |
| 38 | 2026_01_01_000037_create_wallet_ledgers_table.php | wallet_ledgers | wallets | CREATE |
| 39 | 2026_01_01_000038_create_coin_packages_table.php | coin_packages | — | CREATE |
| 40 | 2026_01_01_000039_create_payment_orders_table.php | payment_orders | users, coin_packages | CREATE |
| 41 | 2026_01_01_000040_create_payment_transactions_table.php | payment_transactions | payment_orders | CREATE |
| 42 | 2026_01_01_000041_create_payment_provider_events_table.php | payment_provider_events | payment_orders | CREATE |
| 43 | 2026_01_01_000042_create_payment_refunds_table.php | payment_refunds | payment_orders | CREATE |
| 44 | 2026_01_01_000043_create_gifts_table.php | gifts | — | CREATE |
| 45 | 2026_01_01_000044_create_live_gift_transactions_table.php | live_gift_transactions | live_streams, gifts, users, wallet_ledgers | CREATE |
| 46 | 2026_01_01_000045_create_creator_earnings_table.php | creator_earnings | users, live_gift_transactions | CREATE |
| 47 | 2026_01_01_000046_create_creator_earnings_ledgers_table.php | creator_earnings_ledgers | users, creator_earnings, withdrawal_requests | CREATE* |
| 48 | 2026_01_01_000047_create_withdrawal_policy_versions_table.php | withdrawal_policy_versions | — | CREATE |
| 49 | 2026_01_01_000048_create_creator_payout_accounts_table.php | creator_payout_accounts | users | CREATE |
| 50 | 2026_01_01_000049_create_withdrawal_requests_table.php | withdrawal_requests | users, creator_payout_accounts, withdrawal_policy_versions | CREATE |
| 51 | 2026_01_01_000050_create_withdrawal_transactions_table.php | withdrawal_transactions | withdrawal_requests | CREATE |
| 52 | 2026_01_01_000051_create_reports_table.php | reports | users | CREATE |
| 53 | 2026_01_01_000052_create_moderation_actions_table.php | moderation_actions | users | CREATE |
| 54 | 2026_01_01_000053_create_appeals_table.php | appeals | users, moderation_actions | CREATE |
| 55 | 2026_01_01_000054_create_audit_logs_table.php | audit_logs | users | CREATE |
| 56 | 2026_01_01_000055_create_support_tickets_table.php | support_tickets | users | CREATE |

\* Order 47 (`creator_earnings_ledgers`) references `withdrawal_requests` (order 50). This is a forward/circular dependency. Resolve with a deferred foreign key: create the column nullable or add the FK in a follow-up migration after order 50.

## 3. Circular Dependency Resolution

| Circular pair | Resolution |
|---|---|
| `creator_earnings_ledgers.withdrawal_request_id` → `withdrawal_requests` | Deferred FK. Column created nullable in order 47; FK constraint added in a follow-up migration after order 50, or use `onDelete(nullable)` with deferred constraint. |
| `comments.parent_id` → `comments` | Self-reference; no circular migration issue (same table). FK added within same migration. |

No other circular dependencies exist.

## 4. Migration Groups

- **Group A (orders 1–12):** Users, profiles, settings, privacy, social accounts, sessions, verifications, follows, blocks, mutes.
- **Group B (orders 13–24):** Posts, media, hashtags, mentions, likes, bookmarks, views, shares, sounds, post_sounds.
- **Group C (orders 25–32):** Notifications, push devices, conversations, participants, messages, attachments, reads.
- **Group D (orders 33–36):** LIVE streams, viewer sessions, chat messages, moderation actions.
- **Group E (orders 37–38):** Wallets, wallet ledgers.
- **Group F (orders 39–43):** Coin packages, payment orders, transactions, provider events, refunds.
- **Group G (orders 44–51):** Gifts, live gift transactions, creator earnings, earnings ledgers, payout accounts, withdrawal policy versions, withdrawal requests, withdrawal transactions.
- **Group H (orders 52–56):** Reports, moderation actions, appeals, audit logs, support tickets.

## 5. No Existing Migrations to Preserve

No `database/migrations/` directory exists. No migration history table state to reconcile. All migrations are net-new CREATE operations.
