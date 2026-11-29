# TikNP — DATABASE_SCHEMA_RECONCILIATION.md

**Stage 3A — Schema Reconciliation**  
**Project:** TikNP  
**Status:** Analysis complete — no existing database to reconcile against  
**Decision strategy:** All proposed tables are CREATE (no existing tables)

## 1. Reconciliation Basis

The existing workspace contains no backend database, no migrations, and no models (see DATABASE_AUDIT.md). Every table in the revised TikNP schema proposal therefore maps to **CREATE**. There are no REUSE, MODIFY, MERGE, or DEFER candidates derived from existing objects, because none exist.

DEFER tables below reflect design decision deferral, not existing-object reuse.

## 2. Reconciliation Table

| # | Proposed table | Existing table | Action | Required changes | Dependencies |
|---|---|---|---|---|---|
| 1 | users | none | CREATE | — | — |
| 2 | user_profiles | none | CREATE | — | users |
| 3 | user_settings | none | CREATE | — | users |
| 4 | user_privacy_settings | none | CREATE | — | users |
| 5 | user_social_accounts | none | CREATE | — | users |
| 6 | user_sessions | none | CREATE | — | users |
| 7 | email_verifications | none | CREATE | — | users |
| 8 | phone_verifications | none | CREATE | — | users |
| 9 | password_reset_tokens | none | DEFER | Use Laravel existing infra; no duplicate table | users |
| 10 | follows | none | CREATE | — | users |
| 11 | follow_requests | none | CREATE | — | users |
| 12 | user_blocks | none | CREATE | — | users |
| 13 | user_mutes | none | CREATE | — | users |
| 14 | posts | none | CREATE | — | users |
| 15 | post_media | none | CREATE | — | posts |
| 16 | hashtags | none | CREATE | — | — |
| 17 | post_hashtags | none | CREATE | — | posts, hashtags |
| 18 | post_mentions | none | CREATE | — | posts, users |
| 19 | post_likes | none | CREATE | — | posts, users |
| 20 | comments | none | CREATE | — | posts, users, comments |
| 21 | comment_likes | none | CREATE | — | comments, users |
| 22 | post_bookmarks | none | CREATE | — | posts, users |
| 23 | post_views | none | CREATE | — | posts, users |
| 24 | post_shares | none | CREATE | — | posts, users |
| 25 | sounds | none | CREATE | — | users |
| 26 | post_sounds | none | CREATE | — | posts, sounds |
| 27 | notifications | none | CREATE | — | users |
| 28 | push_devices | none | CREATE | — | users |
| 29 | conversations | none | CREATE | — | users |
| 30 | conversation_participants | none | CREATE | — | conversations, users |
| 31 | messages | none | CREATE | — | conversations, users, messages |
| 32 | message_attachments | none | CREATE | — | messages |
| 33 | message_reads | none | CREATE | — | messages, users |
| 34 | live_streams | none | CREATE | — | users |
| 35 | live_viewer_sessions | none | CREATE | — | live_streams, users |
| 36 | live_chat_messages | none | CREATE | — | live_streams, users |
| 37 | live_moderation_actions | none | CREATE | — | live_streams, users |
| 38 | wallets | none | CREATE | — | users |
| 39 | wallet_ledgers | none | CREATE | — | wallets |
| 40 | coin_packages | none | CREATE | — | — |
| 41 | payment_orders | none | CREATE | — | users, coin_packages |
| 42 | payment_transactions | none | CREATE | — | payment_orders |
| 43 | payment_provider_events | none | CREATE | — | payment_orders |
| 44 | payment_refunds | none | CREATE | — | payment_orders |
| 45 | gifts | none | CREATE | — | — |
| 46 | live_gift_transactions | none | CREATE | — | live_streams, gifts, users, wallet_ledgers |
| 47 | creator_earnings | none | CREATE | — | users, live_gift_transactions |
| 48 | creator_earnings_ledgers | none | CREATE | — | users, creator_earnings, withdrawal_requests |
| 49 | withdrawal_requests | none | CREATE | — | users, creator_payout_accounts, withdrawal_policy_versions |
| 50 | creator_payout_accounts | none | CREATE | — | users |
| 51 | withdrawal_transactions | none | CREATE | — | withdrawal_requests |
| 52 | withdrawal_policy_versions | none | CREATE | — | — |
| 53 | reports | none | CREATE | — | users |
| 54 | moderation_actions | none | CREATE | — | users |
| 55 | appeals | none | CREATE | — | users, moderation_actions |
| 56 | audit_logs | none | CREATE | — | users |
| 57 | support_tickets | none | CREATE | — | users |

## 3. Special Attention Domains

| Domain | Existing? | Action |
|---|---|---|
| Wallet / WalletLedger | Not present | CREATE wallets, wallet_ledgers |
| CoinPackage | Not present | CREATE coin_packages |
| PaymentOrder | Not present | CREATE payment_orders |
| Gift | Not present | CREATE gifts |
| LiveGiftTransaction | Not present | CREATE live_gift_transactions |
| Payment transaction tables | Not present | CREATE payment_transactions |
| Chat tables | Not present | CREATE conversations, messages, message_reads, message_attachments |
| User tables | Not present | CREATE users |

## 4. Duplicate Prevention

No duplicate tables or duplicate models exist or are proposed. Each table appears once. No existing models to conflict with.

## 5. Conclusion

All 57 proposed tables are CREATE. No existing migrations, models, or tables need to be preserved, reconciled, or merged. The migration plan may proceed in dependency order with no risk of duplicating existing objects.
