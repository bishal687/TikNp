# TikNP — DATABASE_MODEL_RELATIONSHIPS.md

**Stage 3A — Model Relationship Plan**  
**Project:** TikNP  
**Database:** PostgreSQL  
**Status:** Proposed — no models created yet  
**Existing models:** 0 (no backend present)

## 1. Model Relationship Table

| Model | Table | Relationships | Casts | Soft deletes |
|---|---|---|---|---|
| User | users | hasOne Profile; hasOne Settings; hasOne PrivacySettings; hasMany SocialAccounts; hasMany Sessions; hasMany EmailVerifications; hasMany PhoneVerifications; hasMany Posts; hasMany Follows(follower); hasMany Follows(following); hasMany FollowRequests(requester); hasMany FollowRequests(requested); hasMany Blocks(blocker); hasMany Blocks(blocked); hasMany Mutes(user); hasMany Mutes(muted); hasOne Wallet; hasMany PaymentOrders; hasMany LiveGiftTransactions(sender); hasMany LiveGiftTransactions(recipient); hasMany LiveGiftTransactions(stream_creator); hasMany CreatorEarnings; hasMany CreatorEarningsLedgers; hasMany WithdrawalRequests; hasMany PayoutAccounts; hasMany Reports(reporter); hasMany ModerationActions(moderator); hasMany ModerationActions(target); hasMany Appeals(user); hasMany Appeals(reviewer); hasMany AuditLogs; hasMany SupportTickets; hasMany SupportTickets(assignee); hasMany Messages(sender); hasMany MessageReads; hasMany PostLikes; hasMany CommentLikes; hasMany PostBookmarks; hasMany PostViews; hasMany PostShares; hasMany Sounds; hasMany LiveStreams; hasMany LiveViewerSessions; hasMany LiveChatMessages; hasMany LiveModerationActions; hasMany ConversationParticipants; hasMany Conversations(created_by) | password hashed; public_id uuid; dates as datetime; account_status string | Yes |
| UserProfile | user_profiles | belongsTo User | dates as datetime | No |
| UserSetting | user_settings | belongsTo User | booleans; dates as datetime | No |
| UserPrivacySetting | user_privacy_settings | belongsTo User | booleans; dates as datetime | No |
| UserSocialAccount | user_social_accounts | belongsTo User | dates as datetime | No |
| UserSession | user_sessions | belongsTo User | dates as datetime | No |
| EmailVerification | email_verifications | belongsTo User | dates as datetime | No |
| PhoneVerification | phone_verifications | belongsTo User | dates as datetime | No |
| Follow | follows | belongsTo User(follower); belongsTo User(following) | dates as datetime | No |
| FollowRequest | follow_requests | belongsTo User(requester); belongsTo User(requested_user) | status string; dates as datetime | No |
| UserBlock | user_blocks | belongsTo User(blocker); belongsTo User(blocked_user) | dates as datetime | No |
| UserMute | user_mutes | belongsTo User(user); belongsTo User(muted_user) | dates as datetime | No |
| Post | posts | belongsTo User; hasMany PostMedia; hasMany PostHashtags; hasMany PostMentions; hasMany PostLikes; hasMany Comments; hasMany PostBookmarks; hasMany PostViews; hasMany PostShares; belongsToMany Sounds | dates as datetime; ints casts; booleans | Yes |
| PostMedia | post_media | belongsTo Post | dates as datetime; ints | No |
| Hashtag | hashtags | belongsToMany Posts | int usage_count | No |
| PostHashtag | post_hashtags | belongsTo Post; belongsTo Hashtag | dates as datetime | No |
| PostMention | post_mentions | belongsTo Post; belongsTo User | dates as datetime | No |
| PostLike | post_likes | belongsTo Post; belongsTo User | dates as datetime | No |
| Comment | comments | belongsTo Post; belongsTo User; belongsTo Comment(parent, nullable); hasMany Comment(replies, one-level only) | public_id uuid; dates as datetime | Yes |
| CommentLike | comment_likes | belongsTo Comment; belongsTo User | dates as datetime | No |
| PostBookmark | post_bookmarks | belongsTo Post; belongsTo User | dates as datetime | No |
| PostView | post_views | belongsTo Post; belongsTo User(nullable) | int watch_duration_ms; boolean completed; dates as datetime | No |
| PostShare | post_shares | belongsTo Post; belongsTo User(nullable) | dates as datetime | No |
| Sound | sounds | belongsTo User(creator); belongsToMany Posts | public_id uuid; numeric duration; dates as datetime | Yes |
| PostSound | post_sounds | belongsTo Post; belongsTo Sound | dates as datetime | No |
| Notification | notifications | morphTo Notifiable | jsonb data; dates as datetime | No |
| PushDevice | push_devices | belongsTo User | dates as datetime | No |
| Conversation | conversations | belongsTo User(created_by); hasMany ConversationParticipants; hasMany Messages; belongsTo Message(last_message, nullable) | public_id uuid; dates as datetime | No |
| ConversationParticipant | conversation_participants | belongsTo Conversation; belongsTo User | dates as datetime | No |
| Message | messages | belongsTo Conversation; belongsTo User(sender); belongsTo Message(reply_to, nullable); hasMany MessageAttachments; hasMany MessageReads | public_id uuid; dates as datetime | Yes |
| MessageAttachment | message_attachments | belongsTo Message | dates as datetime | No |
| MessageRead | message_reads | belongsTo Message; belongsTo User | dates as datetime | No |
| LiveStream | live_streams | belongsTo User(creator); hasMany LiveViewerSessions; hasMany LiveChatMessages; hasMany LiveModerationActions; hasMany LiveGiftTransactions | public_id uuid; dates as datetime | No |
| LiveViewerSession | live_viewer_sessions | belongsTo LiveStream; belongsTo User(nullable) | uuid session_id; dates as datetime | No |
| LiveChatMessage | live_chat_messages | belongsTo LiveStream; belongsTo User | dates as datetime | No |
| LiveModerationAction | live_moderation_actions | belongsTo LiveStream; belongsTo User(moderator); belongsTo User(target_user) | dates as datetime | No |
| Wallet | wallets | belongsTo User; hasMany WalletLedgers | int coin_balance; dates as datetime | No |
| WalletLedger | wallet_ledgers | belongsTo Wallet | uuid public_id; int amounts; dates as datetime | No |
| CoinPackage | coin_packages | hasMany PaymentOrders | uuid public_id; numeric price; int coin_amount/bonus_coins; boolean is_active; dates as datetime | No |
| PaymentOrder | payment_orders | belongsTo User; belongsTo CoinPackage; hasMany PaymentTransactions; hasMany PaymentProviderEvents; hasMany PaymentRefunds | uuid public_id; numeric amounts; int coin_amount; dates as datetime | No |
| PaymentTransaction | payment_transactions | belongsTo PaymentOrder | numeric amount; jsonb provider_response; dates as datetime | No |
| PaymentProviderEvent | payment_provider_events | belongsTo PaymentOrder(nullable) | dates as datetime | No |
| PaymentRefund | payment_refunds | belongsTo PaymentOrder | numeric amount; dates as datetime | No |
| Gift | gifts | hasMany LiveGiftTransactions | uuid public_id; int coin_cost; boolean is_active; dates as datetime | No |
| LiveGiftTransaction | live_gift_transactions | belongsTo LiveStream; belongsTo Gift; belongsTo User(sender); belongsTo User(recipient); belongsTo User(stream_creator); hasOne WalletLedger | uuid public_id; int coin_amount; dates as datetime | No |
| CreatorEarning | creator_earnings | belongsTo User(creator); belongsTo LiveGiftTransaction; hasMany CreatorEarningsLedgers | numeric amounts; numeric conversion_rate; dates as datetime | No |
| CreatorEarningsLedger | creator_earnings_ledgers | belongsTo User(creator); belongsTo CreatorEarning(nullable); belongsTo WithdrawalRequest(nullable) | numeric amounts; dates as datetime | No |
| WithdrawalRequest | withdrawal_requests | belongsTo User(creator); belongsTo PayoutAccount(nullable); belongsTo WithdrawalPolicyVersion; hasMany WithdrawalTransactions | uuid public_id; numeric amounts; dates as datetime | No |
| CreatorPayoutAccount | creator_payout_accounts | belongsTo User(creator); hasMany WithdrawalRequests | uuid public_id; boolean is_verified/is_default; dates as datetime | No |
| WithdrawalTransaction | withdrawal_transactions | belongsTo WithdrawalRequest | numeric amount; dates as datetime | No |
| WithdrawalPolicyVersion | withdrawal_policy_versions | hasMany WithdrawalRequests | numeric amounts; boolean is_active; dates as datetime | No |
| Report | reports | belongsTo User(reporter) | uuid public_id; dates as datetime | No |
| ModerationAction | moderation_actions | belongsTo User(moderator); belongsTo User(target); hasMany Appeals | dates as datetime | No |
| Appeal | appeals | belongsTo User; belongsTo ModerationAction; belongsTo User(reviewer, nullable) | uuid public_id; dates as datetime | No |
| AuditLog | audit_logs | belongsTo User(actor, nullable) | jsonb metadata; inet ip_address; dates as datetime | No |
| SupportTicket | support_tickets | belongsTo User; belongsTo User(assignee, nullable) | uuid public_id; dates as datetime | No |

## 2. Relationship Inventory

### belongsTo (many-to-one)
- UserProfile.user → users.id
- UserSetting.user → users.id
- UserPrivacySetting.user → users.id
- UserSocialAccount.user → users.id
- UserSession.user → users.id
- EmailVerification.user → users.id
- PhoneVerification.user → users.id
- Follow.follower → users.id
- Follow.following → users.id
- FollowRequest.requester → users.id
- FollowRequest.requested_user → users.id
- UserBlock.blocker → users.id
- UserBlock.blocked_user → users.id
- UserMute.user → users.id
- UserMute.muted_user → users.id
- Post.user → users.id
- PostMedia.post → posts.id
- PostHashtag.post → posts.id
- PostHashtag.hashtag → hashtags.id
- PostMention.post → posts.id
- PostMention.mentioned_user → users.id
- PostLike.post → posts.id
- PostLike.user → users.id
- Comment.post → posts.id
- Comment.user → users.id
- Comment.parent → comments.id (nullable)
- CommentLike.comment → comments.id
- CommentLike.user → users.id
- PostBookmark.post → posts.id
- PostBookmark.user → users.id
- PostView.post → posts.id
- PostView.user → users.id (nullable)
- PostShare.post → posts.id
- PostShare.user → users.id (nullable)
- Sound.creator → users.id
- PostSound.post → posts.id
- PostSound.sound → sounds.id
- PushDevice.user → users.id
- Conversation.created_by → users.id
- Conversation.last_message → messages.id (nullable)
- ConversationParticipant.conversation → conversations.id
- ConversationParticipant.user → users.id
- Message.conversation → conversations.id
- Message.sender → users.id
- Message.reply_to → messages.id (nullable)
- MessageAttachment.message → messages.id
- MessageRead.message → messages.id
- MessageRead.user → users.id
- LiveStream.creator → users.id
- LiveViewerSession.live_stream → live_streams.id
- LiveViewerSession.user → users.id (nullable)
- LiveChatMessage.live_stream → live_streams.id
- LiveChatMessage.user → users.id
- LiveModerationAction.live_stream → live_streams.id
- LiveModerationAction.moderator → users.id
- LiveModerationAction.target_user → users.id
- Wallet.user → users.id
- WalletLedger.wallet → wallets.id
- PaymentOrder.user → users.id
- PaymentOrder.coin_package → coin_packages.id
- PaymentTransaction.payment_order → payment_orders.id
- PaymentProviderEvent.payment_order → payment_orders.id (nullable)
- PaymentRefund.payment_order → payment_orders.id
- LiveGiftTransaction.live_stream → live_streams.id
- LiveGiftTransaction.gift → gifts.id
- LiveGiftTransaction.sender → users.id
- LiveGiftTransaction.recipient → users.id
- LiveGiftTransaction.stream_creator → users.id
- LiveGiftTransaction.wallet_ledger → wallet_ledgers.id
- CreatorEarning.creator → users.id
- CreatorEarning.live_gift_transaction → live_gift_transactions.id
- CreatorEarningsLedger.creator → users.id
- CreatorEarningsLedger.creator_earning → creator_earnings.id (nullable)
- CreatorEarningsLedger.withdrawal_request → withdrawal_requests.id (nullable)
- WithdrawalRequest.creator → users.id
- WithdrawalRequest.payout_account → creator_payout_accounts.id (nullable)
- WithdrawalRequest.reviewed_by → users.id (nullable)
- CreatorPayoutAccount.creator → users.id
- WithdrawalTransaction.withdrawal_request → withdrawal_requests.id
- WithdrawalRequest.withdrawal_policy_version → withdrawal_policy_versions.id
- Report.reporter → users.id
- ModerationAction.moderator → users.id
- Appeal.user → users.id
- Appeal.moderation_action → moderation_actions.id
- Appeal.reviewed_by → users.id (nullable)
- AuditLog.actor_user → users.id (nullable)
- SupportTicket.user → users.id
- SupportTicket.assigned_to → users.id (nullable)

### hasOne
- User → Wallet (wallets.user_id unique)

### hasMany
All User→* collections listed above; Post→PostMedia/PostHashtags/PostMentions/PostLikes/Comments/PostBookmarks/PostViews/PostShares; Comment→Comment(replies); Conversation→ConversationParticipants/Messages; Message→MessageAttachments/MessageReads; LiveStream→LiveViewerSessions/LiveChatMessages/LiveModerationActions/LiveGiftTransactions; Wallet→WalletLedgers; CoinPackage→PaymentOrders; PaymentOrder→PaymentTransactions/PaymentProviderEvents/PaymentRefunds; Gift→LiveGiftTransactions; CreatorEarning→CreatorEarningsLedgers; WithdrawalRequest→WithdrawalTransactions; WithdrawalPolicyVersion→WithdrawalRequests; ModerationAction→Appeals.

### belongsToMany
- Post ↔ Sound (through post_sounds)
- User ↔ User (follows, blocks, mutes — modeled as separate join tables with explicit models, not belongsToMany, to preserve semantics)

### Polymorphic
- Notification.notifiable (morphTo) — justified: notifications can relate to users, posts, comments, etc. This is the only polymorphic relationship and matches Laravel's native notification infrastructure.

### No polymorphic financial references
Wallets, wallet_ledgers, payment_orders, creator_earnings, withdrawals all use concrete foreign keys for integrity.

## 3. Soft Deletes

Soft deletes applied where restoration/retention makes sense: users, posts, comments, messages, sounds. Not applied to financial/audit ledger tables (append-only): wallet_ledgers, payment_transactions, payment_provider_events, payment_refunds, creator_earnings_ledgers, withdrawal_transactions, audit_logs.

## 4. Notes

- No existing models to conflict with. All models are CREATE.
- User model is the central aggregate root referenced by 50+ tables.
- Financial tables avoid polymorphic references for stronger FK integrity.
- Self-referencing tables (follows, blocks, mutes, comments) prevent self-relationship via check constraints/application validation.
