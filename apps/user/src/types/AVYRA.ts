export enum AVYRAThemeMode {
  DARK = 'dark',
  LIGHT = 'light',
  SYSTEM = 'system',
  PINK = 'pink',
  NEPALI_FESTIVE = 'nepali-festive',
}

export enum GiftRarity {
  COMMON = 'Common',
  RARE = 'Rare',
  EPIC = 'Epic',
  LEGENDARY = 'Legendary',
  EXCLUSIVE = 'Exclusive',
}

export enum PaymentProvider {
  KHALTI = 'Khalti',
  ESEWA = 'eSewa',
}

export enum NotificationCategory {
  ALL = 'All',
  LIKES = 'Likes',
  COMMENTS = 'Comments',
  FOLLOWERS = 'Followers',
  LIVE = 'LIVE',
  MENTIONS = 'Mentions',
}

export type CreatorGender = 'female' | 'male' | 'duo';

export type GiftCategory =
  | 'Love'
  | 'Nepali Snacks'
  | 'Floral & Love'
  | 'Culture & Music'
  | 'Luxury & Rides'
  | 'Himalayan VIP';

export interface CreatorProfile {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  location: string;
  verified: boolean;
  followersCount: number;
  followingCount: number;
  likesCount: number;
  isFollowing: boolean;
  isBlocked: boolean;
  genreKey: string;
  gender: CreatorGender;
  isLiveNow: boolean;
  facebookUrl?: string;
  youtubeUrl?: string;
  websiteUrl?: string;
  joinedAt?: string;
  avatarUrl?: string | null;
}

export interface VideoPost {
  id: string;
  creatorId: string;
  creatorUsername: string;
  creatorDisplayName: string;
  creatorVerified: boolean;
  caption: string;
  hashtags: string[];
  soundTitle: string;
  soundArtist: string;
  durationSec: number;
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  savesCount: number;
  viewsCount: number;
  isLiked: boolean;
  isSaved: boolean;
  genreKey: string;
  videoUri: string | null;
  filterPreset?: string;
  textOverlay?: string;
  speed?: number;
  trimStartSec?: number;
  trimEndSec?: number;
  isDraft: boolean;
  visibility: string;
  isTemporary?: boolean;
  expiresAtEpoch?: number | null;
  createdAtLabel: string;
  createdAtEpoch: number;
}

export interface PostComment {
  id: string;
  postId: string;
  authorName: string;
  authorUsername: string;
  text: string;
  likesCount: number;
  isLiked: boolean;
  createdAtLabel: string;
  parentCommentId: string | null;
  createdAtEpoch: number;
}

export interface LiveChatMessage {
  id: string;
  senderName: string;
  message: string;
  isGift?: boolean;
  giftEmoji?: string | null;
}

export interface LiveStageParticipant {
  userId: string;
  username: string;
  displayName: string;
  role: string;
  streamKey?: string | null;
  whepUrl?: string | null;
  micMuted: boolean;
  cameraOff: boolean;
  seatIndex: number;
  isLocal: boolean;
}

export interface LiveTemplate {
  id: string;
  name: string;
  tagline: string;
  category: string;
  genreKey: string;
  filterPreset: string;
  suggestedTitle: string;
  suggestedGoal: number;
  accentColor: string;
  badgeLabel: string;
  layoutStyle: 'spotlight' | 'podcast' | 'pk_arena' | 'travel_hud' | 'food_board' | 'esports_hud';
  stageMode: 'Solo' | 'Multi-Guest' | 'PK Battle';
  bannerText: string;
}

export interface LivePkBattle {
  isActive: boolean;
  status: 'active' | 'ended';
  opponentId: string;
  opponentName: string;
  opponentUsername: string;
  opponentVerified: boolean;
  opponentGenreKey: string;
  hostScore: number;
  opponentScore: number;
  remainingSec: number;
  durationSec: number;
  roundNumber: number;
  winnerSide?: 'host' | 'opponent' | 'draw' | null;
  surgeWindowSec?: number;
  surgeMultiplier?: number;
  hostWinStreak?: number;
  serverState?: string;
  serverRole?: 'A' | 'B';
}

export interface PkBattleHistoryRecord {
  id: string;
  sessionId: string;
  hostName: string;
  hostUsername: string;
  opponentName: string;
  opponentUsername: string;
  hostScore: number;
  opponentScore: number;
  winnerSide: 'host' | 'opponent' | 'draw';
  durationSec: number;
  totalCoins: number;
  topContributor: string;
  endedAt: number;
}

export interface LiveStageRules {
  allowGuestJoin: boolean;
  requireHostApproval: boolean;
  pkLockedSeats: boolean;
  muteOnEntry: boolean;
}

export interface LiveStageRequest {
  userId: string;
  username: string;
  displayName: string;
  requestedAt: number;
}

export interface LivePollOption {
  label: string;
  votes: number;
}

export interface LivePoll {
  id: string;
  question: string;
  options: LivePollOption[];
  votedOptionIndex?: number | null;
}

export interface LiveSession {
  id: string;
  hostId: string;
  hostName: string;
  hostUsername: string;
  hostVerified: boolean;
  title: string;
  category: string;
  viewerCount: number;
  giftGoalCurrent: number;
  giftGoalTarget: number;
  isScheduled: boolean;
  scheduledTimeLabel?: string | null;
  genreKey: string;
  streamKey: string;
  whipUrl?: string | null;
  whepUrl?: string | null;
  hlsUrl?: string | null;
  isBackendLive: boolean;
  /** Backend live session public id (UUID) used for gift/live API calls. */
  serverRoomId?: string | null;
  maxParticipants: number;
  participants: LiveStageParticipant[];
  publishReady: boolean;
  templateId?: string;
  filterPreset?: string;
  pinnedNotice?: string | null;
  hostMicMuted?: boolean;
  slowChatMode?: boolean;
  stageRules?: LiveStageRules;
  pendingRequests?: LiveStageRequest[];
  pkBattle?: LivePkBattle | null;
  serverBattleId?: string | null;
  activePoll?: LivePoll | null;
}

export interface SupporterEntry {
  username: string;
  displayName: string;
  coinsContributed: number;
  topGiftEmoji: string;
}

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  durationSec: number;
  usesCount: number;
  genreKey: string;
}

export interface CoinPackage {
  id: string;
  name?: string;
  coins: number;
  bonusCoins: number;
  priceNpr: number;
  badge?: string | null;
  isPopular?: boolean;
}

export type GiftPanelGroup = 'classic' | 'interactive' | 'team' | 'festival';
export type GiftAnimationTier = 1 | 2 | 3 | 4;
export type GiftBadgeLabel =
  | 'Combo'
  | 'Interactive'
  | 'AR FX'
  | 'Team'
  | 'Festival'
  | '3D Stage'
  | 'VIP'
  | 'Universe';

export interface GiftItem {
  id: string;
  name: string;
  emoji: string;
  coinCost: number;
  category: GiftCategory;
  tier: 'short_feed' | 'live_premium';
  panelGroup?: GiftPanelGroup;
  animationTier?: GiftAnimationTier;
  badgeLabel?: GiftBadgeLabel;
  comboEligible?: boolean;
  nprApprox?: number;
  recommendedFor?: 'female' | 'male' | 'all';
  animated?: boolean;
  rarity: GiftRarity;
  description: string;
  festivalIds?: string[];
  availableBsMonths?: number[];
  seasonalExclusive?: boolean;
}

export interface ExpenseGiftPackage {
  id: string;
  name: string;
  tagline: string;
  targetGender: 'female' | 'male';
  expenseBand: 'Daily Micro' | 'Weekly Social' | 'Monthly VIP';
  giftIds: string[];
  totalCoins: number;
  priceNprEst: number;
  dominantCategory: GiftCategory;
  badge: string;
  accentColor: string;
  reason: string;
}

export interface GiftCelebrationEvent {
  id: number;
  giftId?: string;
  category?: GiftCategory;
  rarity?: GiftRarity;
  animationTier?: GiftAnimationTier;
  isPackage?: boolean;
  packageEmojis?: string[];
  senderUsername: string;
  recipientName: string;
  recipientUsername?: string;
  recipientGender?: CreatorGender;
  liveSessionId?: string;
  pkSide?: 'host' | 'opponent';
  giftName: string;
  giftEmoji: string;
  quantity: number;
  totalCoins: number;
  receiverCreditedCoins?: number;
  platformFeeCoins?: number;
  pkMultiplierApplied?: number;
  isPremium: boolean;
  isPreview?: boolean;
  comboCount?: number;
  comboIntensity?: number;
  festiveEventId?: string;
  festiveEventName?: string;
  festiveHashtag?: string;
  festiveBeatId?: 'madal_jhyaure' | 'madal_khyali' | 'dhime_newari' | 'damphu_tamang' | 'panche_baja';
  festiveAccentHex?: string;
}

export interface CreatorCoinAccount {
  username: string;
  displayName: string;
  grossGiftedCoins: number;
  netEarnedCoins: number;
  giftsReceivedCount: number;
  lastGiftEmoji?: string;
  lastUpdatedAt: number;
}

export interface WalletTransaction {
  id: string;
  title: string;
  subtitle: string;
  coinDelta: number;
  amountNpr?: number | null;
  provider?: string | null;
  txType: 'credit' | 'debit';
  status: 'Completed' | 'Pending Policy';
  createdAtLabel: string;
  timestamp: number;
  senderUsername?: string;
  receiverUsername?: string;
  receiverCreditedCoins?: number;
  platformFeeCoins?: number;
  senderBalanceAfter?: number;
  platformFeeNpr?: number | null;
  netCoinValueNpr?: number | null;
}

export interface GiftHistoryRecord {
  id: string;
  giftName: string;
  giftEmoji: string;
  giftCategory?: GiftCategory;
  coinCost: number;
  receiverCreditedCoins?: number;
  peerUsername: string;
  recipientGender?: CreatorGender;
  direction: 'sent' | 'received';
  createdAtLabel: string;
  timestamp: number;
}

export type AutonomousGiftTriggerMode =
  | 'gregorian_date'
  | 'bs_festival'
  | 'creator_anniversary'
  | 'recurring_day';

export type AutonomousGiftRecurrence =
  | 'once'
  | 'weekly'
  | 'monthly'
  | 'yearly'
  | 'festival_yearly';

export type AutonomousGiftRuleStatus =
  | 'active'
  | 'paused'
  | 'completed'
  | 'insufficient_balance';

export interface AutonomousGiftGuardrails {
  minReserveCoins: number;
  maxDailySpendCoins: number;
  pauseOnInsufficientCoins: boolean;
  skipIfBlocked: boolean;
}

export interface AutonomousGiftRule {
  id: string;
  batchId?: string;
  batchLabel?: string;
  title: string;
  recipientCreatorId: string;
  recipientName: string;
  recipientUsername: string;
  recipientGender: CreatorGender;
  giftId: string;
  giftName: string;
  giftEmoji: string;
  giftCategory: GiftCategory;
  unitCoinCost: number;
  quantity: number;
  triggerMode: AutonomousGiftTriggerMode;
  recurrence: AutonomousGiftRecurrence;
  targetDateIso: string; // YYYY-MM-DD
  bsMonthIndex?: number;
  bsDay?: number;
  festivalId?: string;
  sendTimeLocal: string; // HH:mm
  timezone: string; // 'Asia/Kathmandu'
  note: string;
  guardrails: AutonomousGiftGuardrails;
  status: AutonomousGiftRuleStatus;
  nextTriggerDateIso: string;
  lastExecutedDateKey?: string | null;
  lastExecutedAt?: number | null;
  executionCount: number;
  totalCoinsSpent: number;
  createdAt: number;
  updatedAt: number;
}

export interface AutonomousGiftExecutionLog {
  id: string;
  ruleId: string;
  ruleTitle: string;
  idempotencyKey: string;
  scheduledDateKey: string;
  executedAt: number;
  status: 'executed' | 'skipped_guardrail' | 'failed';
  reason: string;
  recipientUsername: string;
  giftEmoji: string;
  giftName: string;
  quantity: number;
  coinsDebited: number;
  creatorCreditedCoins: number;
  platformFeeCoins: number;
  txId?: string;
}

export type AutonomousGiftLogStatus =
  | 'pending'
  | 'processed'
  | 'skipped_guardrail'
  | 'failed';

export interface AutonomousGiftLogRecord {
  id: string;
  ruleId?: string;
  ruleTitle: string;
  direction: 'dispatched' | 'received';
  status: AutonomousGiftLogStatus;
  giftName: string;
  giftEmoji: string;
  giftCategory: GiftCategory;
  coinCost: number;
  creatorCreditedCoins: number;
  platformFeeCoins: number;
  quantity: number;
  peerUsername: string;
  peerDisplayName: string;
  triggerMode: AutonomousGiftTriggerMode;
  scheduledDateKey: string;
  scheduledTimeLocal: string;
  timestamp: number;
  reason?: string;
  festivalId?: string;
}

export interface AutonomousGiftSendSuccessEvent {
  id: number;
  giftId?: string;
  giftName: string;
  giftEmoji: string;
  quantity: number;
  totalCoins: number;
  recipientUsername: string;
  recipientName: string;
  ruleTitle: string;
  rarity?: GiftRarity;
  festivalId?: string;
}

export interface Conversation {
  id: string;
  peerId: string;
  peerName: string;
  peerUsername: string;
  lastMessage: string;
  lastTimestampLabel: string;
  unreadCount: number;
  isMuted: boolean;
  isOnline: boolean;
  updatedAt: number;
  status?: 'pending' | 'accepted';
  requestedBy?: string | null;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderIsMe: boolean;
  text: string;
  timestampLabel: string;
  dayGroup: string;
  createdAt: number;
}

export interface NotificationItem {
  id: string;
  category: NotificationCategory;
  actorId: string;
  actorName: string;
  actorUsername: string;
  message: string;
  previewText?: string | null;
  timeLabel: string;
  isRead: boolean;
  createdAt: number;
}

export interface UserPreferencesState {
  themeKey: AVYRAThemeMode;
  isLoggedIn: boolean;
  isGuest: boolean;
  authEmail: string;
  myDisplayName: string;
  myUsername: string;
  myBio: string;
  myLocation: string;
  myFacebookUrl?: string;
  myYoutubeUrl?: string;
  myWebsiteUrl?: string;
  myAvatarUrl?: string | null;
  serverUserId?: string | null;
  serverFollowersCount?: number;
  serverFollowingCount?: number;
  myFollowersCount?: number;
  coinBalance: number;
  totalPurchasedCoins: number;
  totalSpentCoins: number;
  creatorEarnedCoins: number;
  hideBalance: boolean;
  privateAccount: boolean;
  allowComments: boolean;
  allowDuets: boolean;
  allowDownloads: boolean;
  showActivityStatus: boolean;
  pushLikes: boolean;
  pushComments: boolean;
  pushFollowers: boolean;
  pushLive: boolean;
  language: string;
  powerEfficiencyAuto: boolean;
  powerEfficiencyForced: boolean;
  hapticsEnabled: boolean;
  soundEffectsEnabled: boolean;
  screenTimeLimitMin: number;
  accountStatus: 'active' | 'deactivated_temp';
  backendHost: string;
  backendUseTls: boolean;
  apiPort: number;
  wsPort: number;
  webrtcPort: number;
  hlsPort: number;
  rtspPort: number;
  rtmpPort: number;
  mediamtxApiPort: number;
  minioPort: number;
}

export interface HashtagSummary {
  tag: string;
  postsCount: number;
  viewsCount: number;
  genreKey: string;
}

export interface PortHealthStatus {
  service: string;
  port: number;
  protocol: string;
  url: string;
  reachable: boolean;
  httpCode?: number | null;
  latencyMs?: number | null;
  detail: string;
}

export interface BackendHealthReport {
  checkedAtEpochMs: number;
  apiReachable: boolean;
  socketConnected: boolean;
  socketStatusLabel: string;
  webrtcReachable: boolean;
  hlsReachable: boolean;
  minioReachable: boolean;
  activePresetLabel: string;
  ports: PortHealthStatus[];
  summary: string;
}

export interface AuthUiState {
  isSubmitting: boolean;
  errorMessage: string | null;
  infoMessage: string | null;
  pendingVerificationEmail: string | null;
  resetRequestedEmail: string | null;
}

import type { AiShortEditorDraft } from './aiStudio';

export type LegalDocTab = 'terms' | 'privacy' | 'guidelines' | 'coins';

export type AppRoute =
  | { name: 'Splash' }
  | { name: 'Auth' }
  | { name: 'Onboarding' }
  | { name: 'Home' }
  | { name: 'Discover' }
  | {
      name: 'Create';
      initialSoundId?: string;
      editPostId?: string;
      aiDraft?: AiShortEditorDraft;
      initialMode?: 'short' | 'duet' | 'carousel';
      duetSourcePostId?: string;
      initialChallengeTag?: string;
    }
  | { name: 'AiStudio'; initialTab?: 'auto-edit' | 'designs' | 'captions' | 'assistant' | 'live-to-short'; prefillSessionId?: string; prefillPostId?: string }
  | { name: 'Inbox' }
  | { name: 'Profile' }
  | { name: 'Dashboard' }
  | { name: 'LiveDiscovery' }
  | { name: 'GamingDiscovery'; initialGame?: string }
  | { name: 'LiveFeed'; initialSessionId?: string }
  | { name: 'LiveRoom'; sessionId: string }
  | { name: 'GoLivePreview'; initialMode?: 'studio' | 'gaming' | 'obs' }
  | { name: 'Recordings' }
  | { name: 'Notifications' }
  | { name: 'ChatThread'; conversationId: string }
  | { name: 'Wallet' }
  | { name: 'CoinRecharge' }
  | { name: 'GiftCatalog' }
  | {
      name: 'AutonomousGifts';
      prefillCreatorId?: string;
      prefillGiftId?: string;
      prefillFestivalId?: string;
    }
  | { name: 'Earnings' }
  | { name: 'Studio' }
  | { name: 'Settings' }
  | { name: 'UserProfile'; creatorId: string }
  | { name: 'HashtagDetail'; tag: string }
  | { name: 'SoundDetail'; soundId: string }
  | { name: 'VideoDetail'; postId: string }
  | { name: 'PlaylistDetail'; playlistId: string }
  | { name: 'DigitalWellbeing' }
  | { name: 'CreatorSafety' }
  | { name: 'ContentAppeals' }
  | { name: 'CreatorMemberships' }
  | { name: 'CreatorMarketplace' }
  | { name: 'LegalDocuments'; initialTab?: LegalDocTab }
  | { name: 'BlockedAccounts' }
  | { name: 'WatchHistory' }
  | { name: 'HelpSupport' }
  | { name: 'BackendCenter' };



