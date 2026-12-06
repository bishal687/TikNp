# AVYRA Backend Implementation & Page Audit Specification

> Engineering blueprint covering every frontend route/page in `apps/user`, previously unimplemented routes/features now completed on the frontend, database schema extensions, REST & Socket.IO API contracts, Nepal payment gateway verification, and security/legal compliance requirements.

---

## 1. Full Frontend Page & Route Audit (42 Routes)

| Route (`AppRoute`) | Screen / Component | Frontend Status | Backend Requirements & Notes |
| --- | --- | --- | --- |
| `Splash` | `SplashGateScreen` | Complete | Token hydration check via `GET /api/v1/auth/me` when Bearer token exists. |
| `Auth` | `AuthScreen` | Complete + Legal links | Email/password login, signup, email OTP verification, password reset, social OAuth token exchange (`Google`, `Facebook`), plus Legal Consent capture (`termsVersion`, `privacyVersion`). |
| `Onboarding` | `OnboardingWizardScreen` | Complete | Persist preferred locale, selected topics, and initial creator follows (`PATCH /api/v1/users/me/preferences`). |
| `Home` | `FeedScreen` | Complete + Watch tracking | Personalized `For You` and `Following` feed cursors, view/watch telemetry, like/save/repost/comment mutations, and live PK interstitials. |
| `Discover` | `DiscoverScreen` | Complete | Full-text search across videos, creators, sounds, hashtags, and live rooms + local/server search history. |
| `Create` | `CreateScreen` | Complete | Pre-signed or multipart media upload (`POST /api/v1/media/upload`), video/carousel/duet publishing, sound attachment, draft persistence. |
| `AiStudio` | `AiStudioScreen` | Complete (key-free local fallback) | Optional server AI proxy endpoints (`/api/ai/*`) for captioning, auto-edit metadata, and live-to-short highlight extraction; runs cleanly offline/without keys on frontend. |
| `Inbox` | `InboxScreen` | Complete | Unified notification bell counts, DM thread list, Stories ring bar (`GET /api/v1/inbox`, `GET /api/v1/stories`). |
| `ChatThread` | `ChatThreadScreen` | Complete | Real-time DM thread + WebSocket `/chat` typing, read receipts, and gift-in-chat attachments. |
| `Notifications` | `NotificationsScreen` | Complete | Paginated notifications (`likes`, `comments`, `follows`, `gifts`, `system`, `appeals`), mark-read mutations. |
| `Profile` | `ProfileScreen` | Complete + QR Pass modal | Profile header, stats, Videos/Drafts/Saved/Liked/Reposts/Playlists/Live History/Badges tabs, Edit Profile, Avatar Upload, QR Profile Card. |
| `UserProfile` | `UserProfileScreen` | Complete | Creator public profile, follow/block/report actions, social links, Creator Playlists, Gift packages, Membership shortcut. |
| `Dashboard` | `DashboardScreen` | Complete (graceful local fallback) | Creator + user overview KPIs (`GET /api/v1/dashboard/summary` or local ledger metrics when signed out). |
| `LiveDiscovery` | `LiveDiscoveryScreen` | Complete | Active & scheduled LIVE room discovery by category/genre (`GET /api/v1/live/rooms`). |
| `GamingDiscovery` | `GamingDiscoveryScreen` | Complete | Gaming LIVE channels, server-managed gaming rooms, OBS/browser capture launchers, gaming clips. |
| `LiveFeed` | `LiveFeedScreen` | Complete | Vertical swipeable LIVE stream preview feed (`GET /api/v1/live/feed`). |
| `LiveRoom` | `LiveRoomScreen` | Complete | HLS/WHEP stream playback, Socket.IO `/live` chat & moderator controls, 3D gifts, PK Battle Option B score sync. |
| `GoLivePreview` | `GoLivePreviewScreen` | Complete | Pre-flight camera/mic/screen-capture/OBS setup, ingest key generation (`POST /api/v1/live/rooms`), PK invite setup. |
| `Recordings` | `RecordingsScreen` | Complete | Local IndexedDB recording blobs + server metadata (`GET /api/v1/recordings`, trim markers, highlight notes). |
| `Wallet` | `WalletScreen` | Complete + Policy & Catalog links | Coin balance hero, Gift History tab, Daily/Monthly Expense Analytics, Gift Packages, Creator Ledgers, Transaction Ledger, Virtual Economy Policy links. |
| `CoinRecharge` | `CoinRechargeScreen` | Complete | NPR Coin packages, Khalti & eSewa initiation, fee breakdown, verified receipt state. |
| **`GiftCatalog`** | `GiftCatalogScreen` (**Previously Unmounted -> Now Implemented**) | Complete | Filterable Short Feed / LIVE Premium / Festival gift catalog, 3D stage preview, direct creator gift send & schedule trigger. |
| **`AutonomousGifts`** | `AutonomousGiftsScreen` (**Previously Unmounted -> Now Implemented**) | Complete | BS Festival & Weekly/Monthly/Yearly gift rule builder, active rule pause/resume/dispatch, Daily Gift Quota cap & execution history timeline. |
| `Earnings` | `EarningsScreen` | Complete | Creator diamond/coin revenue breakdown, payout method selection (`eSewa`, `Khalti`, `Nepal Bank / ConnectIPS`), eligibility check & withdrawal submission. |
| `Studio` | `CreatorStudioScreen` | Complete | 7d/30d/90d reach analytics, retention curve, per-video breakdown, CSV/JSON export, monetization hub links. |
| `Settings` | `SettingsScreen` | Complete + Safety/Legal/Activity Hubs | Account summary, screen time card, 4 themes, EN/NE locale, PWA offline cache controls, power efficiency, privacy toggles, device session revocation, lifecycle actions, plus links to Safety/Wellbeing/History/Legal/Support screens. |
| `HashtagDetail` | `HashtagDetailScreen` | Complete | Hashtag video grid + "Join Challenge" launcher into `Create`. |
| `SoundDetail` | `SoundDetailScreen` | Complete | Sound metadata, usage count, audio preview, clip grid, "Use this sound" launcher. |
| `VideoDetail` | `VideoDetailScreen` | Complete + Watch tracking | Full player, creator card, like/comment/save/share/duet/playlist actions, gift sheet. |
| `PlaylistDetail` | `PlaylistDetailScreen` | Complete | Ordered creator playlist view, reorder/remove/play flow. |
| `DigitalWellbeing` | `DigitalWellbeingScreen` (Now linked from Settings) | Complete | Daily usage progress, configurable screen-time limit, break reminders, Quiet Mode schedule. |
| `CreatorSafety` | `CreatorSafetyCenterScreen` (Now linked from Settings) | Complete | Comment filtering rules, blocked keyword list, channel moderator assignments, slow-mode & muted viewers. |
| `ContentAppeals` | `ContentAppealsScreen` (Now linked from Settings) | Complete | Content warning preference toggle, appeal submission form, moderation appeal status tracker. |
| `CreatorMemberships` | `CreatorMembershipsScreen` | Complete | Creator fan subscription tiers, perks list, subscribe/cancel actions. |
| `CreatorMarketplace` | `CreatorMarketplaceScreen` | Complete | Creator brand campaign board, budget bands, deliverable specs, pitch note & application status. |
| **`LegalDocuments`** | `LegalDocumentsScreen` (**New**) | Complete | Full multi-tab Terms of Service, Privacy Policy, Community Guidelines & Coins/Gift Policy readable pre-auth and post-auth with versioned acknowledgement. |
| **`BlockedAccounts`** | `BlockedAccountsScreen` (**New**) | Complete | Manage blocked creators and one-tap unblock from Settings & Help Center. |
| **`WatchHistory`** | `WatchHistoryScreen` (**New**) | Complete | Searchable watch history logged from Feed & VideoDetail with per-item deletion and Clear All. |
| **`HelpSupport`** | `HelpSupportScreen` (**New**) | Complete | Help Center FAQs, "Report a Problem" ticket submission & tracker, and quick escalation links. |
| `BackendCenter` | `BackendCenterScreen` | Complete | Diagnostics/status panel isolated from primary consumer navigation. |

---

## 2. Database Schema Extensions (PostgreSQL / Prisma)

Add the following models alongside core `User`, `Post`, `Comment`, `Follow`, `Conversation`, `Message`, `Notification`, `LiveRoom`, `PkBattle`, `WalletTransaction`, and `GiftTransaction` tables:

```prisma
model LegalConsent {
  id             String   @id @default(cuid())
  userId         String
  termsVersion   String
  privacyVersion String
  ipHash         String?
  userAgent      String?
  acceptedAt     DateTime @default(now())

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId, acceptedAt])
}

model WatchHistoryEntry {
  id        String   @id @default(cuid())
  userId    String
  postId    String
  watchedAt DateTime @default(now())

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)
  post Post @relation(fields: [postId], references: [id], onDelete: Cascade)

  @@unique([userId, postId])
  @@index([userId, watchedAt(sort: Desc)])
}

model UserBlock {
  id        String   @id @default(cuid())
  blockerId String
  blockedId String
  createdAt DateTime @default(now())

  blocker User @relation("BlocksInitiated", fields: [blockerId], references: [id], onDelete: Cascade)
  blocked User @relation("BlocksReceived", fields: [blockedId], references: [id], onDelete: Cascade)

  @@unique([blockerId, blockedId])
}

model SupportTicket {
  id        String   @id @default(cuid())
  userId    String
  category  String   // account | payments | safety | creator | privacy | bug
  subject   String
  details   String
  status    String   @default("Submitted") // Submitted | Under Review | Resolved
  adminNote String?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId, createdAt(sort: Desc)])
}

model ContentAppeal {
  id          String   @id @default(cuid())
  userId      String
  targetType  String   // Short Video | LIVE Stream | Comment
  targetRefId String?
  targetTitle String
  policyArea  String
  statement   String
  status      String   @default("Pending Review") // Pending Review | Approved | Rejected
  createdAt   DateTime @default(now())
  reviewedAt  DateTime?

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)
}

model CommentModerationConfig {
  userId          String   @id
  commentFilter   String   @default("all") // all | hold_keywords | followers_only
  blockedKeywords String[]
  mutedUserIds    String[]
  moderatorIds    String[]
  liveSlowModeSec Int      @default(0)
  updatedAt       DateTime @updatedAt

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)
}

model AutonomousGiftRule {
  id                 String   @id @default(cuid())
  senderId           String
  recipientId        String
  giftId             String
  quantity           Int      @default(1)
  title              String
  triggerMode        String   // bs_festival | recurring
  festivalId         String?
  recurrence         String?  // weekly | monthly | yearly
  nextTriggerDateIso String
  sendTimeLocal      String   // HH:mm Asia/Kathmandu
  status             String   @default("active") // active | paused
  lastExecutedKey    String?
  createdAt          DateTime @default(now())
  updatedAt          DateTime @updatedAt

  sender User @relation(fields: [senderId], references: [id], onDelete: Cascade)
  logs   AutonomousGiftExecutionLog[]
}

model AutonomousGiftExecutionLog {
  id                   String   @id @default(cuid())
  ruleId               String
  scheduledDateKey     String
  status               String   // processed | skipped_guardrail | failed
  coinCost             Int
  creatorCreditedCoins Int
  platformFeeCoins     Int
  reason               String?
  executedAt           DateTime @default(now())

  rule AutonomousGiftRule @relation(fields: [ruleId], references: [id], onDelete: Cascade)

  @@unique([ruleId, scheduledDateKey])
}

model UserDailyGiftQuota {
  userId          String @id
  dailyLimitCoins Int    @default(1500)
  dateKey         String // YYYY-MM-DD in Asia/Kathmandu
  usedCoins       Int    @default(0)
  updatedAt       DateTime @updatedAt

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)
}
```

---

## 3. REST API Endpoint Contracts

All authenticated routes require `Authorization: Bearer <accessToken>`. Responses return JSON with ISO-8601 timestamps and deterministic error codes (`400`, `401`, `403`, `404`, `409`, `429`).

### A. Auth, Onboarding & Legal Consent
- `POST /api/v1/auth/register` — `{ email, password, displayName, username, acceptedTermsVersion, acceptedPrivacyVersion }` -> Creates user + `LegalConsent` row + issues access/refresh tokens.
- `POST /api/v1/auth/login` — `{ email, password }` -> Issues tokens + active session record.
- `POST /api/v1/auth/social` — `{ provider: 'Google' | 'Facebook', idToken | accessToken }` -> Verifies token server-side via Google/Meta JWKS/Graph API before issuing AVYRA session.
- `GET /api/v1/auth/sessions` & `DELETE /api/v1/auth/sessions/:sessionId` — List & revoke active device sessions.
- `GET /api/v1/legal/documents` — Returns current `termsVersion`, `privacyVersion`, effective dates, and structured legal copy.
- `POST /api/v1/legal/consent` — `{ termsVersion, privacyVersion }` -> Appends immutable consent audit record.
- `POST /api/v1/account/deactivate` & `DELETE /api/v1/account` — Temporary deactivation vs permanent deletion cascade.

### B. Feed, Discover, Watch History & Playlists
- `GET /api/v1/feed?tab=forYou|following&cursor=<id>&limit=15` — Cursor-paginated feed respecting muted keywords, blocked creators, and expired temporary clips (`expiresAt <= now()`).
- `POST /api/v1/posts/:postId/view` — `{ watchDurationMs, completed: boolean }` -> Increments `viewsCount` atomically and upserts `WatchHistoryEntry`.
- `GET /api/v1/watch-history?q=<query>&limit=50` — Returns user's watch history sorted by `watchedAt DESC`.
- `DELETE /api/v1/watch-history/:postId` & `DELETE /api/v1/watch-history` — Delete single watch history entry or clear all history.
- `POST /api/v1/posts/:postId/like | save | repost` — Idempotent engagement toggles.
- `GET /api/v1/search?q=<query>&tab=all|videos|creators|music|hashtags|live` — Unified search endpoint.
- `GET/POST/PATCH/DELETE /api/v1/playlists` — Create, rename, reorder, and add/remove playlist items.

### C. Wallet, Coin Recharges, Gift Catalog & Autonomous Scheduler
- `GET /api/v1/wallet/summary` — Balance, total purchased/spent/earned coins, active `UserDailyGiftQuota`, recent transactions, and withdrawal eligibility status.
- `GET /api/v1/wallet/packages` & `GET /api/v1/gifts/catalog` — Active coin packages (NPR pricing) & virtual gift catalog (`short_feed`, `live_premium`, seasonal Nepali BS festival picks).
- `POST /api/v1/payments/initiate` — `{ packageId, provider: 'KHALTI' | 'ESEWA', idempotencyKey }` -> Calls Khalti ePayment v2 or signs eSewa ePay v2 form payload and stores `PENDING` transaction.
- `POST /api/v1/payments/verify` — `{ provider, pidx | transactionUuid, signature }` -> Performs **server-to-server verification** with Khalti/eSewa before crediting `coinBalance` atomically inside a DB transaction. Never trust client-supplied coin amounts or NPR totals.
- `POST /api/v1/gifts/send` — `{ giftId, recipientUserId, quantity, liveRoomId?, pkBattleId?, postId?, idempotencyKey }` -> Enforces `UserDailyGiftQuota`, debits sender wallet, credits creator share (`90%` net / `10%` platform fee or policy table), writes ledger entries inside a single ACID transaction, and emits Socket.IO event if in LIVE/PK.
- `GET /api/v1/autonomous-gifts/rules` / `POST /api/v1/autonomous-gifts/rules` / `PATCH /api/v1/autonomous-gifts/rules/:id/status` / `POST /api/v1/autonomous-gifts/rules/:id/dispatch-now` — Persist and trigger Bikram Sambat festival or recurring rules using `Asia/Kathmandu` (`NST`, UTC+05:45) cron workers with `UNIQUE(ruleId, scheduledDateKey)` idempotency.
- `PUT /api/v1/autonomous-gifts/quota` — `{ dailyLimitCoins }` (`100..50000`).
- `GET /api/v1/withdrawals/eligibility` & `POST /api/v1/withdrawals` — Validates KYC verification status, minimum withdrawal balance, fraud holds, and creates payout request for Admin review.

### D. Safety, Blocking, Creator Care, Appeals & Help Center
- `GET /api/v1/users/blocked` / `POST /api/v1/users/:userId/block` / `DELETE /api/v1/users/:userId/block` — Block/unblock creator & immediately purge from feed, search, and DM visibility.
- `GET /api/v1/safety/config` & `PUT /api/v1/safety/config` — Sync blocked comment keywords, comment filter mode, muted users, LIVE channel moderators, and slow-mode seconds.
- `GET /api/v1/wellbeing` & `PUT /api/v1/wellbeing` — Daily screen-time limit, break reminder cadence, and quiet hours.
- `GET /api/v1/appeals` & `POST /api/v1/appeals` — Submit moderation/audio/spam appeal and poll review status.
- `GET /api/v1/support/tickets` & `POST /api/v1/support/tickets` — Submit "Report a Problem" ticket and fetch ticket status updates.
- `POST /api/v1/reports` — Report abusive video, user, comment, or LIVE room to moderation queue.

### E. Creator Memberships & Brand Marketplace
- `GET /api/v1/memberships/tiers` & `POST /api/v1/memberships/:tierId/subscribe` & `DELETE /api/v1/memberships/:tierId` — Monthly coin-backed creator fan subscriptions.
- `GET /api/v1/marketplace/campaigns` & `POST /api/v1/marketplace/campaigns/:campaignId/apply` — Creator campaign directory & pitch submission.

---

## 4. Real-Time Socket.IO & MediaMTX Pipelines

### `/live` Namespace
- **Client -> Server**: `room:join`, `room:leave`, `chat:send` (rate-limited by `liveSlowModeSec` + filtered against host `blockedKeywords` and `mutedUserIds`), `mod:mute_user`, `pk:invite`, `pk:accept`.
- **Server -> Client**: `room:state` (viewer count, gift goal progress, host online heartbeat), `chat:message`, `gift:celebration` (renders 3D animation queue on all connected viewers), `pk:score_update` (server-authoritative host/opponent coin totals and remaining seconds).

### `/chat` Namespace
- **Client -> Server**: `thread:join`, `message:send`, `message:read`, `typing:state`.
- **Server -> Client**: `message:new`, `message:ack`, `thread:read_receipt`.

### MediaMTX Live Ingest & Recording Webhooks
- `POST /api/live/webhooks/mediamtx/on-publish` — Validates single-use stream key (`streamPath` + signed token), transitions `LiveRoom.state` from `IDLE` -> `LIVE`, and stamps `verifiedPublisherConnected = true`.
- `POST /api/live/webhooks/mediamtx/on-unpublish` — Marks stream ended and triggers final VOD/recording manifest indexing.

---

## 5. Phased Backend Rollout Checklist

1. **Phase 1 — Auth, Legal Consent & Feed Core**: Set up PostgreSQL + Prisma migrations (`User`, `LegalConsent`, `Post`, `WatchHistoryEntry`, `Follow`, `UserBlock`), JWT + refresh rotation, `/api/v1/legal/*`, `/api/v1/feed`, `/api/v1/watch-history`, and `/api/v1/users/blocked`.
2. **Phase 2 — Wallet, Khalti/eSewa & Autonomous Gifts**: Implement idempotent ACID coin/gift ledgers, server-side Khalti/eSewa verification webhooks, `UserDailyGiftQuota` checks, `Asia/Kathmandu` festival cron worker, and KYC payout workflow.
3. **Phase 3 — Real-Time LIVE, PK Option B & MediaMTX**: Deploy Redis adapter for Socket.IO `/live` & `/chat`, MediaMTX ingest webhook validation, slow-mode/keyword moderation middleware, and synchronized PK battle timers.
4. **Phase 4 — Trust, Support & Creator Economy**: Wire `/api/v1/support/tickets`, `/api/v1/appeals`, `/api/v1/safety/config`, Creator Memberships recurring billing, Brand Marketplace applications, and Admin Console moderation review queues (`apps/admin`).
