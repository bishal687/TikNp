# TikNP Chat — Backend Architecture Audit

## 1. Existing chat architecture
Backend is NestJS 12 + TypeORM + PostgreSQL + Socket.io + Redis (ioredis), not Laravel. Messaging module at `backend/src/messaging/`. Uses REST controllers + WebSocket gateway on namespace `/chat`. Auth via JWT guard. Storage via S3-compatible service. Notifications service integrated.

## 2. Existing database tables (from migration 005)
- conversations (bigint PK, public_id uuid, participant_one_id, participant_two_id, last_message_id, last_message_at, status, archived_by_one/two, timestamps)
- messages (bigint PK, public_id uuid, conversation_id, sender_id, type, content, shared_post_id, delivery_status, delivered_at, read_at, timestamps, deleted_at)
- message_attachments (bigint PK, public_id uuid, message_id, media_type, storage_key, mime_type, file_size_bytes, width/height, duration_seconds, thumbnail_key, display_order, processing_status, created_at)
- conversation_reads (bigint PK, conversation_id, user_id, last_read_message_id, last_read_at, timestamps)

Indexes: unique participants pair, sender, conv+created_at. FKs to users/posts with cascade/set null.

## 3. Existing API endpoints (messaging.controller.ts)
GET /conversations, POST /conversations, GET /conversations/:id, GET /conversations/:id/messages, POST /conversations/:id/messages, POST /conversations/:id/read, DELETE /conversations/:id, PATCH /messages/:id, DELETE /messages/:id, GET /messages/unread-count. (Mounted under /api/v1 presumably.)

## 4. Reusable components
JWT auth guard, CurrentUser decorator, User entity, Block/Follow entities, Post entity, StorageService, NotificationsService, Redis presence, Socket.io gateway, TypeORM DataSource.

## 5. Missing functionality
Message requests, privacy settings (who_can_message etc.), unsend (10 min), edit history, reactions, receipts separate from message, blocking UI preserving history, adaptive anti-spam/risk, moderation cases/reports/appeals, retention policies, attachment policies, outbox, typing expiry, group prep.

## 6. Duplicate functionality
archived_by_one/two on conversations duplicates conversation_user_settings concept; should consolidate. delivery_status+read_at on messages duplicates message_receipts; keep for compat but plan migration. deleted_at soft delete vs per-user deletion.

## 7. Critical security issues
- Gateway `conversation:join` does not verify participant membership before joining room (IDOR via guessed conversationId).
- No message request/privacy enforcement; createOrGetConversation only checks blocks.
- Edit window 15 min (should be policy-defined); unsend not implemented.
- Attachment processing_status default pending; no server-side MIME/size validation in service (client-supplied).
- No rate limiting/anti-spam.
- Presence broadcast to all clients on disconnect (server.emit).
- CORS origin '*' on gateway.
- deleted_at soft delete nulls content but attachments cascade deleted (data loss).
- No idempotency key (client_message_id missing).

## 8. Database migration requirements
Add: message_requests, user_chat_settings, conversation_user_settings, user_blocks (exists?), user_restrictions, user_chat_restrictions, user_chat_risk_profiles, chat_risk_events, chat_policy_versions, chat_attachment_policies, chat_retention_policies, chat_legal_holds, message_reports, moderation_cases, moderation_actions, chat_appeals, conversation_outbox_events, message_edits, message_reactions, message_receipts. Add client_message_id to messages, edited_at, unsent_at, status. Migrate archived flags. Add indexes.

## 9. Realtime gaps
No membership verification on join; no outbox; events emitted synchronously after save (partial); no dedup event IDs; typing not expiring; presence broadcast global; no read receipt privacy handling.

## 10. Test coverage gaps
No tests for unsend, requests, privacy, blocking preserve history, attachments validation, rate limits, WS authz, idempotency, retention.

## 11. Recommended order
Phase 1: schema audit + migrations for missing tables; Phase 2: direct messaging hardening; Phase 3: requests/privacy; Phase 4: anti-spam; Phase 5: media; Phase 6: moderation; Phase 7: search/notifications; Phase 8: optimization.

## 12. Risks
NestJS not Laravel (docs assumed Laravel) - adjust architecture guidance. Existing data migration for archived flags. Backward compat for delivery_status.

Readiness: READY WITH REQUIRED CHANGES
