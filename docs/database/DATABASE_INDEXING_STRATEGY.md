# TikNP — DATABASE_INDEXING_STRATEGY.md

**Stage 3A — Index and Performance Plan**  
**Project:** TikNP  
**Database:** PostgreSQL  
**Status:** Proposed — no indexes created yet  
**Existing indexes:** 0 (no backend present)

## 1. Principle

Indexes are documented with their expected query benefit. No indexes are added without justification. Primary keys and unique constraints automatically create indexes; those are listed separately where relevant for query planning.

## 2. Index Table

| Table | Index columns | Type | Expected query benefit |
|---|---|---|---|
| users | username | B-tree (lower(username)) | Case-insensitive username lookup for login/profile |
| users | email | B-tree partial (WHERE email IS NOT NULL) | Unique email lookup when present |
| users | phone_number | B-tree partial (WHERE phone_number IS NOT NULL) | Unique phone lookup when present |
| users | account_status | B-tree | Filter suspended/disabled users during auth |
| user_profiles | user_id | B-tree (UK via FK) | Profile fetch by user |
| user_settings | user_id | B-tree (UK via FK) | Settings fetch by user |
| user_privacy_settings | user_id | B-tree (UK via FK) | Privacy rules fetch by user |
| follows | follower_id | B-tree | Following list for a user |
| follows | following_id | B-tree | Follower list for a user |
| follows | (follower_id, following_id) | B-tree (UK) | Duplicate follow prevention + lookup |
| follow_requests | requested_user_id | B-tree | Incoming requests for a user |
| follow_requests | requester_id | B-tree | Outgoing requests for a user |
| user_blocks | blocker_id | B-tree | Blocked list for a user |
| user_blocks | blocked_user_id | B-tree | Who blocked a user |
| user_mutes | user_id | B-tree | Muted list for a user |
| posts | user_id | B-tree | User's posts feed |
| posts | (user_id, published_at DESC) | B-tree | User's posts ordered by recency |
| posts | (status, visibility, published_at DESC) | B-tree | Public feed filtering |
| posts | published_at DESC | B-tree | Global feed pagination |
| post_media | post_id | B-tree | Media items for a post |
| post_media | (post_id, display_order) | B-tree (UK) | Media ordering within a post |
| hashtags | name | B-tree (UK) | Hashtag lookup by name |
| post_hashtags | hashtag_id | B-tree | Posts using a hashtag |
| post_hashtags | post_id | B-tree | Hashtags on a post |
| post_mentions | post_id | B-tree | Mentions in a post |
| post_mentions | mentioned_user_id | B-tree | Mentions of a user |
| post_likes | post_id | B-tree | Likes on a post + count |
| post_likes | (post_id, user_id) | B-tree (UK) | Duplicate like prevention |
| post_likes | user_id | B-tree | Posts liked by a user |
| comments | post_id | B-tree | Comments on a post |
| comments | (post_id, created_at) | B-tree | Comment thread ordering |
| comments | parent_id | B-tree | Replies to a top-level comment |
| comments | user_id | B-tree | Comments by a user |
| comment_likes | comment_id | B-tree | Likes on a comment |
| comment_likes | (comment_id, user_id) | B-tree (UK) | Duplicate comment like prevention |
| post_bookmarks | post_id | B-tree | Bookmarks on a post |
| post_bookmarks | (post_id, user_id) | B-tree (UK) | Duplicate bookmark prevention |
| post_bookmarks | user_id | B-tree | User's bookmarks |
| post_views | post_id | B-tree | Views on a post |
| post_views | (post_id, viewed_at) | B-tree | View analytics over time |
| post_shares | post_id | B-tree | Shares on a post |
| sounds | creator_id | B-tree | Sounds by a creator |
| sounds | status | B-tree | Approved sounds discovery |
| post_sounds | sound_id | B-tree | Posts using a sound |
| post_sounds | post_id | B-tree | Sounds on a post |
| notifications | (notifiable_type, notifiable_id, read_at) | B-tree | User's unread notifications |
| notifications | notifiable_id | B-tree | Notifications for a user |
| notifications | created_at DESC | B-tree | Recent notifications feed |
| push_devices | user_id | B-tree | Devices for a user |
| push_devices | device_token | B-tree | Push targeting by token |
| conversations | created_by | B-tree | Conversations started by a user |
| conversation_participants | (conversation_id, user_id) | B-tree (UK) | Participant lookup + duplicate prevention |
| conversation_participants | user_id | B-tree | Conversations for a user |
| messages | conversation_id | B-tree | Message history in a conversation |
| messages | (conversation_id, created_at) | B-tree | Ordered message history |
| messages | sender_id | B-tree | Messages sent by a user |
| message_attachments | message_id | B-tree | Attachments on a message |
| message_reads | (message_id, user_id) | B-tree (UK) | Duplicate read receipt prevention |
| message_reads | user_id | B-tree | Messages read by a user |
| live_streams | stream_status | B-tree | Active/live stream discovery |
| live_streams | (stream_status, started_at DESC) | B-tree | Live stream list ordered |
| live_streams | creator_id | B-tree | Streams by a creator |
| live_streams | mediamtx_path | B-tree (UK) | Stream lookup by MediaMTX path |
| live_viewer_sessions | live_stream_id | B-tree | Viewers in a stream |
| live_viewer_sessions | (live_stream_id, last_heartbeat_at) | B-tree | Active viewer heartbeat expiry |
| live_viewer_sessions | session_id | B-tree (UK) | Session lookup |
| live_chat_messages | live_stream_id | B-tree | Chat in a stream |
| live_chat_messages | (live_stream_id, created_at) | B-tree | Chat history ordering |
| wallets | user_id | B-tree (UK) | Wallet lookup by user |
| wallet_ledgers | wallet_id | B-tree | Wallet transaction history |
| wallet_ledgers | (wallet_id, created_at) | B-tree | Chronological ledger |
| wallet_ledgers | idempotency_key | B-tree (UK nullable) | Idempotent ledger entry lookup |
| coin_packages | is_active | B-tree | Active packages for purchase |
| coin_packages | display_order | B-tree | Package ordering |
| payment_orders | user_id | B-tree | User's payment orders |
| payment_orders | (user_id, created_at DESC) | B-tree | Payment history |
| payment_orders | order_number | B-tree (UK) | Order lookup |
| payment_orders | payment_status | B-tree | Orders by status |
| payment_transactions | payment_order_id | B-tree | Transactions for an order |
| payment_transactions | provider_transaction_id | B-tree (UK nullable) | Provider transaction dedup |
| payment_provider_events | (provider, event_reference) | B-tree (UK) | Provider event dedup |
| payment_provider_events | payment_order_id | B-tree | Events for an order |
| payment_provider_events | processing_status | B-tree | Unprocessed events |
| payment_refunds | payment_order_id | B-tree | Refunds for an order |
| gifts | is_active | B-tree | Active gift catalog |
| gifts | display_order | B-tree | Gift ordering |
| live_gift_transactions | live_stream_id | B-tree | Gifts in a stream |
| live_gift_transactions | (live_stream_id, created_at) | B-tree | Gift history in a stream |
| live_gift_transactions | sender_id | B-tree | Gifts sent by a user |
| live_gift_transactions | recipient_id | B-tree | Gifts received by a user |
| live_gift_transactions | stream_creator_id | B-tree | Gifts to a creator's stream |
| live_gift_transactions | wallet_ledger_id | B-tree (UK) | Ledger entry for a gift |
| creator_earnings | creator_id | B-tree | Earnings for a creator |
| creator_earnings | (creator_id, earning_status) | B-tree | Earnings by status |
| creator_earnings | live_gift_transaction_id | B-tree (UK) | Earning per gift |
| creator_earnings_ledgers | creator_id | B-tree | Creator ledger history |
| creator_earnings_ledgers | (creator_id, created_at) | B-tree | Chronological ledger |
| creator_earnings_ledgers | idempotency_key | B-tree (UK nullable) | Idempotent ledger lookup |
| withdrawal_requests | creator_id | B-tree | Creator's withdrawal requests |
| withdrawal_requests | (creator_id, status) | B-tree | Creator's requests by status |
| withdrawal_requests | status | B-tree | Requests by status (finance queue) |
| withdrawal_requests | request_number | B-tree (UK) | Request lookup |
| withdrawal_requests | idempotency_key | B-tree (UK) | Duplicate request prevention |
| creator_payout_accounts | creator_id | B-tree | Creator's payout accounts |
| creator_payout_accounts | (creator_id, is_default) | B-tree | Default payout account |
| withdrawal_transactions | withdrawal_request_id | B-tree | Transactions for a request |
| withdrawal_transactions | provider_transaction_reference | B-tree (UK nullable) | Provider payout dedup |
| withdrawal_policy_versions | version | B-tree (UK) | Policy lookup |
| withdrawal_policy_versions | is_active | B-tree | Active policy |
| reports | target_type | B-tree | Reports by target type |
| reports | (target_type, target_id) | B-tree | Reports on a target |
| reports | reporter_id | B-tree | Reports by a user |
| reports | status | B-tree | Reports by status |
| moderation_actions | target_type | B-tree | Actions by target type |
| moderation_actions | (target_type, target_id) | B-tree | Actions on a target |
| moderation_actions | moderator_id | B-tree | Actions by a moderator |
| appeals | moderation_action_id | B-tree | Appeals on an action |
| appeals | user_id | B-tree | Appeals by a user |
| appeals | status | B-tree | Appeals by status |
| audit_logs | actor_user_id | B-tree | Audit by actor |
| audit_logs | created_at | B-tree | Audit timeline |
| audit_logs | target_type | B-tree | Audit by target type |
| support_tickets | user_id | B-tree | Tickets by user |
| support_tickets | status | B-tree | Tickets by status |
| support_tickets | assigned_to | B-tree | Tickets assigned to a user |

## 3. High-Volume Tables Requiring Partitioning / Retention

| Table | Reason | Recommendation |
|---|---|---|
| post_views | Very high write volume (every view) | Partition by month on viewed_at; retention policy (e.g., 90 days raw, aggregate after) |
| messages | High volume over time | Partition by month on created_at; archive old conversations |
| notifications | High write volume | Partition by month on created_at; TTL-based cleanup for read notifications |
| wallet_ledgers | Append-only financial history | No deletion; archive to cold storage annually |
| live_chat_messages | Burst writes during LIVE | Retain only during stream + short window; purge after stream ends |
| creator_earnings_ledgers | Append-only financial history | No deletion; indefinite retention |
| audit_logs | Append-only | Indefinite retention; archive annually |

## 4. Feed Query Indexes

Primary feed query: `SELECT ... FROM posts WHERE status='published' AND visibility='public' ORDER BY published_at DESC LIMIT N OFFSET M`

Index: `posts (status, visibility, published_at DESC)` covers filtering + ordering + pagination.

Secondary feed: user-specific feed filtering by followed users. Index: `follows (follower_id, following_id)` for followee ID set, then `posts (user_id, published_at DESC)` for each followee.

## 5. Messaging Inbox Indexes

Inbox query: conversations for a user ordered by last message. Indexes: `conversation_participants (user_id)`, `conversations (updated_at DESC)`, `messages (conversation_id, created_at DESC)`.

Message history: `messages (conversation_id, created_at)` for pagination within a conversation.

## 6. Notes

- All FK columns without an explicit unique constraint should still receive a B-tree index for join performance (listed above).
- Partial unique indexes on nullable email/phone satisfy uniqueness only when present while allowing multiple NULLs.
- Indexes on high-write tables (post_views, messages, notifications) increase write overhead; justify via measured query plans before production.
