import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AuthUiState,
  AutonomousGiftLogRecord,
  AutonomousGiftRule,
  AutonomousGiftSendSuccessEvent,
  BackendHealthReport,
  ChatMessage,
  CoinPackage,
  Conversation,
  CreatorCoinAccount,
  CreatorGender,
  CreatorProfile,
  ExpenseGiftPackage,
  GiftCelebrationEvent,
  GiftHistoryRecord,
  GiftItem,
  GiftRarity,
  LiveChatMessage,
  LivePkBattle,
  LivePoll,
  LiveSession,
  LiveStageParticipant,
  LiveStageRules,
  NotificationCategory,
  NotificationItem,
  PaymentProvider,
  PkBattleHistoryRecord,
  PortHealthStatus,
  PostComment,
  SupporterEntry,
  AVYRAThemeMode,
  UserPreferencesState,
  VideoPost,
  WalletTransaction,
} from '../types/AVYRA';
import { platformApi, type ServerLiveRoomDto } from '../services/platformClient';
import { coreApi, clearCoreAuth, getCoreToken, hasCoreToken, setCoreToken, setCoreRefreshToken, ApiError, type CorePost } from '../services/coreApi';
import { getSocialAccessToken } from '../services/socialAuth';
import { io as socketIo } from 'socket.io-client';
import {
  COIN_PACKAGES,
  createSeedChatMessages,
  createSeedComments,
  createSeedConversations,
  createSeedCreatorCoinAccounts,
  createSeedGiftHistory,
  createSeedNotifications,
  createSeedPosts,
  createSeedWalletTransactions,
  DEFAULT_GENRE_AFFINITY,
  DEFAULT_USER_PREFERENCES,
  EXPENSE_GIFT_PACKAGES,
  GIFT_CATALOG,
  GIFT_CATEGORIES,
  INITIAL_LIVE_CHAT,
  INITIAL_SUPPORTERS,
  MY_USER_ID,
  resolveCreatorGender,
  resolveGiftCategory,
  SEED_CREATORS,
  SEED_LIVE_SESSIONS,
} from '../data/seedData';
import {
  computeGiftCoinSplit,
  computePkPoints,
  DEFAULT_STAGE_RULES,
  evaluateStageJoinEligibility,
  MAX_STAGE_SEATS,
  PK_RULES,
  RankedLiveMeta,
  RankedPostMeta,
  rankFollowingPosts,
  rankForYouPosts,
  rankLiveSessions,
} from '../engine/AVYRAAlgorithms';
import { giftAnimationEngine, useGiftAnimationQueue } from '../engine/GiftAnimationEngine';
import { festivalGiftEngine } from '../engine/FestivalGiftEngine';
import { festivalRitualEngine, festiveThemeEngine } from '../engine/FestivalRitualEngine';
import { liveBattleFeed } from '../engine/liveBattleFeed';
import {
  buildFestivalAutoRuleInput,
  computeDailyAutoSpentCoins,
  createDefaultSeedAutoGiftRules,
  createSeedAutonomousGiftLogs,
  evaluateAutonomousRuleForDate,
  findNextAdDateForBsDay,
  parseIsoDateLocal,
  resolveNextTriggerDateIso,
  syncAutonomousRulesToServer,
  toIsoDateKey,
} from '../services/autonomousGiftEngine';
import { giftScheduler } from '../services/giftScheduler';
import { triggerHaptic } from '../services/AVYRAEffects';
import { UpcomingNepaliFestival } from '../utils/nepaliCalendar';

const STORAGE_KEY = 'AVYRA_web_state_v1';

const serverSyncedRoomIds = new Set<string>();
const serverSyncedPostIds = new Set<string>();
const serverSyncedNotificationIds = new Set<string>();
const serverSyncedConversationIds = new Set<string>();
const serverSyncedCreatorIds = new Set<string>();

let cachedServerUserId: string | null = null;

const SERVER_PUBLIC_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isServerPublicId(id: string): boolean {
  return SERVER_PUBLIC_ID_RE.test(id);
}

function mapCoreUserToCreator(u: {  id: string;
  username: string;
  displayName: string;
  bio: string;
  followersCount: number;
  followingCount: number;
  isVerified: boolean;
  createdAt: string;
  avatarUrl?: string | null;
}): CreatorProfile {
  return {
    id: u.id,
    username: u.username,
    displayName: u.displayName,
    bio: u.bio || '',
    location: '',
    verified: u.isVerified,
    followersCount: u.followersCount,
    followingCount: u.followingCount,
    likesCount: 0,
    isFollowing: false,
    isBlocked: false,
    genreKey: 'lifestyle',
    gender: 'male',
    isLiveNow: false,
    joinedAt: u.createdAt,
    avatarUrl: u.avatarUrl ?? null,
  };
}

function chatTimeLabel(epoch: number): string {
  return new Date(epoch).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function chatDayGroup(epoch: number): string {
  const d = new Date(epoch);
  const today = new Date();
  const dayMs = 86400_000;
  const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  if (epoch >= startOfToday) return 'Today';
  if (epoch >= startOfToday - dayMs) return 'Yesterday';
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function mapCoreConversationToItem(c: {
  id: string;
  otherUser: { id: string; username: string; displayName: string } | null;
  lastMessage: string | null;
  lastMessageAt: string;
  unreadCount: number;
  status?: 'pending' | 'accepted';
  requestedBy?: string | null;
}): Conversation {
  const updatedAt = Date.parse(c.lastMessageAt) || Date.now();
  return {
    id: `srv_conv_${c.id}`,
    peerId: c.otherUser?.id ?? '',
    peerName: c.otherUser?.displayName ?? 'AVYRA User',
    peerUsername: c.otherUser?.username ?? '',
    lastMessage: c.lastMessage ?? '',
    lastTimestampLabel: chatTimeLabel(updatedAt),
    unreadCount: c.unreadCount ?? 0,
    isMuted: false,
    isOnline: false,
    updatedAt,
    status: c.status ?? 'accepted',
    requestedBy: c.requestedBy ?? null,
  };
}

function mapCoreCommentToPostComment(
  c: { id: string; text: string; createdAt: string; author: { username: string; displayName: string } | null },
  postId: string
): PostComment {
  const createdAtEpoch = Date.parse(c.createdAt) || Date.now();
  return {
    id: `srv_cmt_${c.id}`,
    postId,
    authorName: c.author?.displayName ?? 'AVYRA User',
    authorUsername: c.author?.username ?? '',
    text: c.text,
    likesCount: 0,
    isLiked: false,
    createdAtLabel: chatTimeLabel(createdAtEpoch),
    parentCommentId: null,
    createdAtEpoch,
  };
}

function mapCoreMessageToChat(m: {
  id: string;
  conversationId: string;
  senderId: string;
  text: string;
  createdAt: string;
}): ChatMessage {
  const createdAt = Date.parse(m.createdAt) || Date.now();
  return {
    id: `srv_msg_${m.id}`,
    conversationId: `srv_conv_${m.conversationId}`,
    senderIsMe: cachedServerUserId !== null && m.senderId === cachedServerUserId,
    text: m.text,
    timestampLabel: chatTimeLabel(createdAt),
    dayGroup: chatDayGroup(createdAt),
    createdAt,
  };
}

function coreNotificationCategory(type: string): NotificationCategory {
  switch (type) {
    case 'like':
      return NotificationCategory.LIKES;
    case 'comment':
      return NotificationCategory.COMMENTS;
    case 'follow':
      return NotificationCategory.FOLLOWERS;
    case 'live':
      return NotificationCategory.LIVE;
    default:
      return NotificationCategory.ALL;
  }
}

function mapCoreNotificationToItem(n: {
  id: string;
  type: string;
  text: string;
  read: boolean;
  createdAt: string;
  actor: { id: string; username: string; displayName: string } | null;
}): NotificationItem {
  const createdAtEpoch = Date.parse(n.createdAt) || Date.now();
  const diffMs = Date.now() - createdAtEpoch;
  const timeLabel =
    diffMs < 60_000 ? 'Just now' : diffMs < 3600_000 ? `${Math.floor(diffMs / 60_000)}m` : diffMs < 86400_000 ? `${Math.floor(diffMs / 3600_000)}h` : `${Math.floor(diffMs / 86400_000)}d`;
  return {
    id: `srv_ntf_${n.id}`,
    category: coreNotificationCategory(n.type),
    actorId: n.actor?.id ?? '',
    actorName: n.actor?.displayName ?? 'AVYRA',
    actorUsername: n.actor?.username ?? '',
    message: n.text,
    previewText: null,
    timeLabel,
    isRead: n.read,
    createdAt: createdAtEpoch,
  };
}

function timeLabelFromEpoch(epoch: number): string {
  const diffMs = Math.max(0, Date.now() - epoch);
  if (diffMs < 60_000) return 'Just now';
  if (diffMs < 3600_000) return `${Math.floor(diffMs / 60_000)}m`;
  if (diffMs < 86400_000) return `${Math.floor(diffMs / 3600_000)}h`;
  return `${Math.floor(diffMs / 86400_000)}d`;
}

function mapServerWalletTransaction(raw: any): WalletTransaction {
  const createdAt = raw?.createdAt ?? raw?.created_at ?? '';
  const epoch = Date.parse(createdAt) || Date.now();
  const direction = String(raw?.direction ?? 'credit').toLowerCase();
  const coins = Math.abs(Number(raw?.coins ?? raw?.coin_amount ?? 0));
  const type = String(raw?.type ?? raw?.transaction_type ?? 'transaction');
  const status = String(raw?.status ?? 'completed').toLowerCase();
  const gross = raw?.grossNpr ?? raw?.gross_amount_npr;
  return {
    id: `srv_tx_${raw?.id ?? epoch}`,
    title: String(raw?.description ?? type.replace(/_/g, ' ')),
    subtitle: type.replace(/_/g, ' '),
    coinDelta: direction === 'debit' ? -coins : coins,
    amountNpr: gross != null ? Number(gross) : null,
    provider: type === 'purchase' ? 'Khalti / eSewa' : null,
    txType: direction === 'debit' ? 'debit' : 'credit',
    status: status === 'completed' ? 'Completed' : 'Pending Policy',
    createdAtLabel: timeLabelFromEpoch(epoch),
    timestamp: epoch,
  };
}

function mapServerGift(raw: any, direction: 'sent' | 'received'): GiftHistoryRecord {
  const giftName = String(raw?.giftName ?? raw?.gift_name ?? 'Gift');
  const coinCost = Number(raw?.coinAmount ?? raw?.coin_amount ?? 0);
  const catalog = GIFT_CATALOG.find((g) => g.name.toLowerCase() === giftName.toLowerCase());
  const epoch = Date.parse(raw?.createdAt ?? raw?.created_at ?? '') || Date.now();
  return {
    id: `srv_gift_${direction}_${raw?.id ?? epoch}`,
    giftName,
    giftEmoji: catalog?.emoji ?? 'ðŸŽ',
    giftCategory: catalog ? resolveGiftCategory(giftName, coinCost) : undefined,
    coinCost,
    peerUsername: String(raw?.counterparty?.username ?? ''),
    direction,
    createdAtLabel: timeLabelFromEpoch(epoch),
    timestamp: epoch,
  };
}

function mapCoreDraftToVideoPost(
  d: { postId?: string; caption?: string | null; updatedAt?: string; media?: Array<{ url?: string | null; durationSeconds?: number | null }> },
  prefs: { serverUserId?: string | number | null; myUsername: string; myDisplayName: string }
): VideoPost {
  const media = Array.isArray(d.media) ? d.media : [];
  const first = media[0];
  const created = Date.parse(String(d.updatedAt ?? '')) || Date.now();
  return {
    id: `srv_post_${d.postId ?? ''}`,
    creatorId: prefs.serverUserId != null ? String(prefs.serverUserId) : MY_USER_ID,
    creatorUsername: prefs.myUsername,
    creatorDisplayName: prefs.myDisplayName,
    creatorVerified: false,
    caption: String(d.caption ?? ''),
    hashtags: [],
    soundTitle: 'Original sound',
    soundArtist: prefs.myDisplayName,
    durationSec: Number(first?.durationSeconds ?? 0) || 0,
    likesCount: 0,
    commentsCount: 0,
    sharesCount: 0,
    savesCount: 0,
    viewsCount: 0,
    isLiked: false,
    isSaved: false,
    genreKey: 'lifestyle',
    videoUri: first?.url ?? null,
    isDraft: true,
    visibility: 'Private',
    isTemporary: false,
    expiresAtEpoch: null,
    createdAtLabel: 'Draft',
    createdAtEpoch: created,
  };
}

function mapCorePostToVideoPost(p: CorePost): VideoPost {  return {
    id: `srv_post_${p.id}`,
    creatorId: p.author?.id ?? 'srv',
    creatorUsername: p.author?.username ?? 'unknown',
    creatorDisplayName: p.author?.displayName ?? 'Creator',
    creatorVerified: p.author?.isVerified ?? false,
    caption: p.caption,
    hashtags: p.hashtags,
    soundTitle: 'Original sound',
    soundArtist: p.author?.displayName ?? 'Creator',
    durationSec: p.durationSec,
    likesCount: p.likesCount,
    commentsCount: p.commentsCount,
    sharesCount: p.sharesCount,
    savesCount: 0,
    viewsCount: p.viewsCount,
    isLiked: p.liked,
    isSaved: p.saved,
    genreKey: p.genreKey,
    videoUri: p.videoUrl,
    filterPreset: p.filterPreset,
    textOverlay: p.textOverlay ?? undefined,
    speed: p.speed ?? undefined,
    trimStartSec: p.trimStartSec ?? undefined,
    trimEndSec: p.trimEndSec ?? undefined,
    isDraft: false,
    visibility: p.visibility,
    isTemporary: false,
    expiresAtEpoch: null,
    createdAtLabel: new Date(p.createdAt).toLocaleDateString(),
    createdAtEpoch: Date.parse(p.createdAt) || Date.now(),
  };
}

function mapServerRoomToLiveSession(room: ServerLiveRoomDto): LiveSession {
  const isLive = room.state === 'LIVE';
  return {
    id: room.id,
    hostId: room.hostId || room.hostUsername,
    hostName: room.hostDisplayName || room.hostUsername,
    hostUsername: room.hostUsername,
    hostVerified: true,
    title: room.title,
    category: room.category,
    viewerCount: room.viewerCount ?? 0,
    giftGoalCurrent: room.giftGoalCurrent ?? 0,
    giftGoalTarget: room.giftGoalTarget ?? 0,
    isScheduled: room.state === 'SCHEDULED' || room.state === 'CREATED',
    genreKey: (room.category || 'gaming').toLowerCase(),
    streamKey: room.streamKeyMasked || '',
    whipUrl: null,
    whepUrl: room.whepPlaybackUrl || null,
    hlsUrl: room.hlsPlaybackUrl || null,
    isBackendLive: isLive,
    serverRoomId: room.id,
    maxParticipants: room.maxParticipants ?? 16,
    participants: [
      {
        userId: room.hostId || room.hostUsername,
        username: room.hostUsername,
        displayName: room.hostDisplayName || room.hostUsername,
        role: 'HOST',
        micMuted: false,
        cameraOff: false,
        seatIndex: 0,
        isLocal: false,
      },
    ],
    publishReady: isLive || room.state === 'READY' || room.state === 'STARTING',
    pinnedNotice: null,
    pkBattle: null,
    serverBattleId: room.activeBattleId ?? null,
  };
}

interface PersistedAVYRAState {
  preferences: UserPreferencesState;
  creators: CreatorProfile[];
  creatorCoinAccounts: Record<string, CreatorCoinAccount>;
  genreAffinity: Record<string, number>;
  creatorAffinity: Record<string, number>;
  posts: VideoPost[];
  comments: PostComment[];
  liveSessions: LiveSession[];
  liveChats: Record<string, LiveChatMessage[]>;
  supportersByRoom: Record<string, SupporterEntry[]>;
  pkBattleHistory: PkBattleHistoryRecord[];
  walletTransactions: WalletTransaction[];
  giftHistory: GiftHistoryRecord[];
  autonomousGiftRules: AutonomousGiftRule[];
  autonomousGiftLogs: AutonomousGiftLogRecord[];
  conversations: Conversation[];
  chatMessages: ChatMessage[];
  notifications: NotificationItem[];
  registeredAccounts: Record<string, { email: string; displayName: string; username: string; passwordHash: string }>;
}

function buildInitialState(): PersistedAVYRAState {
  const now = Date.now();
  // Demo seed data only for signed-out dev previews â€” authenticated sessions
  // are backed exclusively by the server (see purgeDemoContent).
  const DEMO_SEED = import.meta.env.DEV && !hasCoreToken();
  const liveChats: Record<string, LiveChatMessage[]> = {};
  const supportersByRoom: Record<string, SupporterEntry[]> = {};
  for (const s of DEMO_SEED ? SEED_LIVE_SESSIONS : []) {
    liveChats[s.id] = [...INITIAL_LIVE_CHAT];
    supportersByRoom[s.id] = [...INITIAL_SUPPORTERS];
  }
  return {
    preferences: DEFAULT_USER_PREFERENCES,
    creators: DEMO_SEED ? SEED_CREATORS : [],
    creatorCoinAccounts: DEMO_SEED ? createSeedCreatorCoinAccounts(now) : {},
    genreAffinity: { ...DEFAULT_GENRE_AFFINITY },
    creatorAffinity: { c1: 3, c2: 3, c3: 2 },
    posts: DEMO_SEED ? createSeedPosts(now) : [],
    comments: DEMO_SEED ? createSeedComments(now) : [],
    liveSessions: (DEMO_SEED ? SEED_LIVE_SESSIONS : []).map((s) => ({
      ...s,
      stageRules: s.stageRules ?? { ...DEFAULT_STAGE_RULES },
      pendingRequests: s.pendingRequests ?? [],
    })),
    liveChats,
    supportersByRoom,
    pkBattleHistory: DEMO_SEED ? [
      {
        id: 'pk_hist_1',
        sessionId: 'live_1',
        hostName: 'Sita Gurung',
        hostUsername: 'sita_pokhara',
        opponentName: 'Prakash Gandharba',
        opponentUsername: 'sarangi_sessions',
        hostScore: 1840,
        opponentScore: 1520,
        winnerSide: 'host',
        durationSec: 180,
        totalCoins: 3360,
        topContributor: 'aarav_ktm',
        endedAt: now - 3600_000 * 5,
      },
      {
        id: 'pk_hist_2',
        sessionId: 'live_2',
        hostName: 'Prakash Gandharba',
        hostUsername: 'sarangi_sessions',
        opponentName: 'Roshni & Niraj',
        opponentUsername: 'ktm_comedy_club',
        hostScore: 1290,
        opponentScore: 1610,
        winnerSide: 'opponent',
        durationSec: 180,
        totalCoins: 2900,
        topContributor: 'momo_dai',
        endedAt: now - 3600_000 * 18,
      },
    ] : [],
    walletTransactions: DEMO_SEED ? createSeedWalletTransactions(now) : [],
    giftHistory: DEMO_SEED ? createSeedGiftHistory(now) : [],
    autonomousGiftRules: DEMO_SEED ? createDefaultSeedAutoGiftRules(new Date(now)) : [],
    autonomousGiftLogs: DEMO_SEED ? createSeedAutonomousGiftLogs(new Date(now)) : [],
    conversations: DEMO_SEED ? createSeedConversations(now) : [],
    chatMessages: DEMO_SEED ? createSeedChatMessages(now) : [],
    notifications: DEMO_SEED ? createSeedNotifications(now) : [],
    registeredAccounts: DEMO_SEED ? {
      'aarav@avyra.np': {
        email: 'aarav@avyra.np',
        displayName: 'Aarav Shrestha',
        username: 'aarav_ktm',
        passwordHash: 'avyra123',
      },
    } : {},
  };
}

const SEED_ITEM_ID = /^(c\d+|p\d+|p_me_1|p_draft_1|cm\d+|conv\d+|msg\d+|lc\d+|tx\d+|gh\d+|pk_hist_\d+|live\d+|n\d+)$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Drops bundled demo rows so signed-in screens only render server data. */
function purgeDemoContent(state: PersistedAVYRAState): PersistedAVYRAState {
  const seedPostIds = new Set(state.posts.filter((p) => SEED_ITEM_ID.test(p.id)).map((p) => p.id));
  return {
    ...state,
    creators: state.creators.filter((c) => !/^c\d+$/.test(c.id)),
    creatorCoinAccounts: Object.fromEntries(
      Object.entries(state.creatorCoinAccounts).filter(([id]) => !/^c\d+$/.test(id))
    ) as PersistedAVYRAState['creatorCoinAccounts'],
    creatorAffinity: {},
    posts: state.posts.filter((p) => !SEED_ITEM_ID.test(p.id)),
    comments: state.comments.filter((c) => !seedPostIds.has(c.postId)),
    liveSessions: state.liveSessions.filter((s) => !/^live\d+$/.test(s.id)),
    liveChats: Object.fromEntries(
      Object.entries(state.liveChats).filter(([id]) => !/^live\d+$/.test(id))
    ) as PersistedAVYRAState['liveChats'],
    supportersByRoom: Object.fromEntries(
      Object.entries(state.supportersByRoom).filter(([id]) => !/^live\d+$/.test(id))
    ) as PersistedAVYRAState['supportersByRoom'],
    pkBattleHistory: state.pkBattleHistory.filter((pk) => !pk.id.startsWith('pk_hist_')),
    walletTransactions: state.walletTransactions.filter((t) => !/^tx\d+$/.test(t.id)),
    giftHistory: state.giftHistory.filter((g) => !/^gh\d+$/.test(g.id)),
    autonomousGiftRules: [],
    autonomousGiftLogs: [],
    conversations: state.conversations.filter((c) => !/^conv\d+$/.test(c.id)),
    chatMessages: state.chatMessages.filter((m) => !/^msg\d+$/.test(m.id)),
    notifications: state.notifications.filter((n) => !/^n\d+$/.test(n.id)),
  };
}

function loadPersistedState(): PersistedAVYRAState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return buildInitialState();
    const parsed = JSON.parse(raw) as Partial<PersistedAVYRAState>;
    const fallback = buildInitialState();
    if (hasCoreToken()) {
      const merged: PersistedAVYRAState = {
        ...fallback,
        ...parsed,
        preferences: { ...fallback.preferences, ...(parsed.preferences ?? {}) },
      };
      return purgeDemoContent(merged);
    }
    const hydratedLiveSessions =
      Array.isArray(parsed.liveSessions) && parsed.liveSessions.length > 0
        ? parsed.liveSessions.map((s) => {
            const seedMatch = fallback.liveSessions.find((fs) => fs.id === s.id);
            if (!seedMatch) {
              return {
                ...s,
                stageRules: s.stageRules ?? { ...DEFAULT_STAGE_RULES },
                pendingRequests: s.pendingRequests ?? [],
              };
            }
            return {
              ...seedMatch,
              ...s,
              templateId: s.templateId ?? seedMatch.templateId,
              filterPreset: s.filterPreset ?? seedMatch.filterPreset,
              pinnedNotice: s.pinnedNotice !== undefined ? s.pinnedNotice : seedMatch.pinnedNotice,
              pkBattle: s.pkBattle !== undefined ? s.pkBattle : seedMatch.pkBattle,
              activePoll: s.activePoll !== undefined ? s.activePoll : seedMatch.activePoll,
              stageRules: s.stageRules ?? seedMatch.stageRules ?? { ...DEFAULT_STAGE_RULES },
              pendingRequests: s.pendingRequests ?? [],
            };
          })
        : fallback.liveSessions;

    const hydratedCreators =
      Array.isArray(parsed.creators) && parsed.creators.length > 0
        ? [
            ...parsed.creators.map((c) => {
              const seedMatch = fallback.creators.find((fc) => fc.id === c.id);
              return {
                ...c,
                gender: c.gender ?? seedMatch?.gender ?? resolveCreatorGender(c.username, fallback.creators),
              };
            }),
            ...fallback.creators.filter(
              (fc) => !parsed.creators!.some((pc) => pc.id === fc.id)
            ),
          ]
        : fallback.creators;

    const hydratedGiftHistory = Array.isArray(parsed.giftHistory)
      ? parsed.giftHistory.map((gh) => ({
          ...gh,
          giftCategory: gh.giftCategory ?? resolveGiftCategory(gh.giftName, gh.coinCost),
          recipientGender:
            gh.recipientGender ?? resolveCreatorGender(gh.peerUsername, hydratedCreators),
        }))
      : fallback.giftHistory;

    return {
      preferences: { ...fallback.preferences, ...(parsed.preferences ?? {}) },
      creators: hydratedCreators,
      creatorCoinAccounts: {
        ...fallback.creatorCoinAccounts,
        ...(parsed.creatorCoinAccounts ?? {}),
      },
      genreAffinity: { ...fallback.genreAffinity, ...(parsed.genreAffinity ?? {}) },
      creatorAffinity: { ...fallback.creatorAffinity, ...(parsed.creatorAffinity ?? {}) },
      posts: Array.isArray(parsed.posts) && parsed.posts.length > 0 ? parsed.posts : fallback.posts,
      comments: Array.isArray(parsed.comments) ? parsed.comments : fallback.comments,
      liveSessions: hydratedLiveSessions,
      liveChats: parsed.liveChats ?? fallback.liveChats,
      supportersByRoom: parsed.supportersByRoom ?? fallback.supportersByRoom,
      pkBattleHistory: Array.isArray(parsed.pkBattleHistory)
        ? parsed.pkBattleHistory
        : fallback.pkBattleHistory,
      walletTransactions: Array.isArray(parsed.walletTransactions) ? parsed.walletTransactions : fallback.walletTransactions,
      giftHistory: hydratedGiftHistory,
      autonomousGiftRules:
        Array.isArray(parsed.autonomousGiftRules) && parsed.autonomousGiftRules.length > 0
          ? [
              ...parsed.autonomousGiftRules,
              ...fallback.autonomousGiftRules.filter(
                (fr) =>
                  (Boolean(fr.batchId) &&
                    !parsed.autonomousGiftRules!.some((pr) => pr.id === fr.id || pr.batchId === fr.batchId)) ||
                  (fr.triggerMode === 'bs_festival' &&
                    !parsed.autonomousGiftRules!.some(
                      (pr) => pr.id === fr.id || (pr.festivalId && pr.festivalId === fr.festivalId && pr.giftId === fr.giftId)
                    ))
              ),
            ]
          : fallback.autonomousGiftRules,
      autonomousGiftLogs:
        Array.isArray(parsed.autonomousGiftLogs) && parsed.autonomousGiftLogs.length > 0
          ? [
              ...parsed.autonomousGiftLogs,
              ...fallback.autonomousGiftLogs.filter(
                (fl) => !parsed.autonomousGiftLogs!.some((pl) => pl.id === fl.id)
              ),
            ]
          : fallback.autonomousGiftLogs,
      conversations: Array.isArray(parsed.conversations) ? parsed.conversations : fallback.conversations,
      chatMessages: Array.isArray(parsed.chatMessages) ? parsed.chatMessages : fallback.chatMessages,
      notifications: Array.isArray(parsed.notifications) ? parsed.notifications : fallback.notifications,
      registeredAccounts: parsed.registeredAccounts ?? fallback.registeredAccounts,
    };
  } catch {
    return buildInitialState();
  }
}

export interface ToastMessage {
  id: number;
  text: string;
}

interface AVYRAContextValue {
  state: PersistedAVYRAState;
  preferences: UserPreferencesState;
  authUiState: AuthUiState;
  toast: ToastMessage | null;
  latestGiftCelebration: GiftCelebrationEvent | null;
  pendingGiftQueueCount: number;
  clearGiftCelebration: () => void;
  latestAutonomousGiftSend: AutonomousGiftSendSuccessEvent | null;
  clearAutonomousGiftSend: () => void;
  backendHealth: BackendHealthReport;
  isProbingBackend: boolean;
  isProcessingPayment: boolean;
  publishedPosts: VideoPost[];
  followingPosts: VideoPost[];
  rankedForYouFeed: RankedPostMeta[];
  rankedFollowingFeed: RankedPostMeta[];
  rankedLiveSessions: RankedLiveMeta[];
  draftPosts: VideoPost[];
  myPublishedPosts: VideoPost[];
  savedPosts: VideoPost[];
  likedPosts: VideoPost[];
  unreadMessagesCount: number;
  unreadNotificationsCount: number;
  unreadTotalCount: number;
  getCreatorCoinAccount: (username: string) => CreatorCoinAccount | null;
  showMessage: (msg: string) => void;
  clearToast: () => void;

  // Theme & Settings
  festiveThemeOverrideId: string | null;
  setFestiveThemeOverrideId: (festivalId: string | null) => void;
  setThemeMode: (mode: AVYRAThemeMode) => void;
  toggleHideBalance: () => void;
  updateProfile: (
    displayName: string,
    username: string,
    bio: string,
    location: string,
    socialLinks?: { facebookUrl?: string; youtubeUrl?: string; websiteUrl?: string },
    avatarUrl?: string | null
  ) => void;
  updatePrivacyAndPrefs: (patch: Partial<UserPreferencesState>) => void;
  resetDemoData: () => void;
  deactivateAccountTemporarily: () => void;
  reactivateAccount: () => Promise<void>;
  permanentlyDeleteAccount: () => void;

  // Auth
  clearAuthNotice: () => void;
  authenticateUser: (params: {
    isSignUp: boolean;
    email: string;
    password: string;
    displayName?: string;
    username?: string;
  }) => Promise<boolean>;
  requestPasswordReset: (email: string) => Promise<boolean>;
  requestEmailVerification: (email: string) => Promise<boolean>;
  confirmPasswordReset: (email: string, token: string, newPassword: string) => Promise<boolean>;
  verifyEmailCode: (email: string, code: string) => Promise<boolean>;
  signInSocial: (provider: 'Google' | 'Facebook') => Promise<boolean>;
  signOut: () => void;

  // Feed & Interactions
  toggleLike: (postId: string) => void;
  toggleSave: (postId: string) => void;
  incrementShare: (postId: string) => void;
  addComment: (postId: string, text: string, parentCommentId?: string | null) => void;
  toggleCommentLike: (commentId: string) => void;
  toggleFollow: (creatorId: string) => void;
  blockCreator: (creatorId: string) => void;
  unblockCreator: (creatorId: string) => void;
  reportContent: (targetLabel: string, reason: string, postId?: string) => void;

  // Create & Studio
  publishOrSavePost: (params: {
    caption: string;
    hashtags: string[];
    soundTitle: string;
    soundArtist: string;
    genreKey: string;
    visibility: string;
    durationSec: number;
    videoUri: string | null;
    filterPreset?: string;
    textOverlay?: string;
    speed?: number;
    trimStartSec?: number;
    trimEndSec?: number;
    isDraft: boolean;
    isTemporary?: boolean;
    existingPostId?: string;
  }) => VideoPost;
  deletePost: (postId: string) => void;

  // Wallet & Gifts
  purchaseCoins: (pkg: CoinPackage, provider: PaymentProvider) => Promise<boolean>;
  sendGift: (params: {
    gift: GiftItem;
    recipientName: string;
    recipientUsername: string;
    recipientGender?: CreatorGender;
    liveSessionId?: string;
    pkSide?: 'host' | 'opponent';
    quantity?: number;
  }) => Promise<boolean>;
  sendGiftPackage: (params: {
    pkg: ExpenseGiftPackage;
    recipientName: string;
    recipientUsername: string;
    recipientGender?: CreatorGender;
    liveSessionId?: string;
    pkSide?: 'host' | 'opponent';
  }) => Promise<boolean>;
  triggerAutonomousGiftDispatchNow: (ruleId: string) => boolean;
  toggleAutonomousRuleStatus: (ruleId: string) => void;
  scheduleBatchGifts: (params: {
    title: string;
    creatorIds: string[];
    gift: GiftItem;
    quantity: number;
    recurrence: 'weekly' | 'monthly' | 'yearly';
    startDateIso: string;
    sendTimeLocal: string;
    note?: string;
    triggerMode?: AutonomousGiftRule['triggerMode'];
  }) => { ok: boolean; count: number; totalCoinsPerCycle: number };
  toggleBatchGroupStatus: (batchId: string) => void;
  dispatchBatchGroupNow: (batchId: string) => number;
  armFestivalAutoGift: (
    festival: UpcomingNepaliFestival,
    creator?: CreatorProfile,
    customGift?: GiftItem,
    sendTimeLocal?: string
  ) => { ok: boolean; alreadyArmed: boolean; ruleId: string; ruleTitle: string };
  scheduleFestiveBundleStaggered: (
    bundleId: string,
    creator?: CreatorProfile
  ) => { ok: boolean; stepsCount: number; totalCoins: number; bundleName: string };
  evaluateDueAutonomousRulesForDate: (
    evalDate?: Date,
    options?: { ignoreTimeWindow?: boolean; festivalIdFilter?: string }
  ) => number;
  simulateFestivalDateDispatch: (festival: UpcomingNepaliFestival) => number;

  // LIVE & Studio
  getLiveChat: (sessionId: string) => LiveChatMessage[];
  getSupporters: (sessionId: string) => SupporterEntry[];
  sendLiveChat: (sessionId: string, text: string) => void;
  startLiveBroadcast: (params: {
    title: string;
    category: string;
    giftGoalTarget: number;
    genreKey?: string;
    templateId?: string;
    filterPreset?: string;
    maxParticipants?: number;
    pinnedNotice?: string | null;
    startWithPk?: boolean;
  }) => LiveSession;
  endLiveBroadcast: (sessionId: string) => void;
  syncServerLiveRooms: () => Promise<number>;
  syncPostsFromServer: () => Promise<number>;
  loadPostById: (postId: string) => Promise<boolean>;
  syncNotifications: () => Promise<number>;
  syncWallet: () => Promise<boolean>;
  syncInbox: () => Promise<number>;
  syncCreators: () => Promise<number>;
  syncBattles: () => Promise<number>;
  syncLiveChats: () => Promise<number>;
  respondServerBattle: (sessionId: string, accept: boolean) => Promise<boolean>;
  updateLiveRoomSettings: (
    sessionId: string,
    patch: Partial<
      Pick<
        LiveSession,
        'title' | 'giftGoalTarget' | 'templateId' | 'filterPreset' | 'pinnedNotice' | 'hostMicMuted' | 'slowChatMode' | 'category'
      >
    >
  ) => void;
  startPkBattle: (sessionId: string, opponent: CreatorProfile, durationSec?: number) => void;
  boostPkScore: (sessionId: string, side: 'host' | 'opponent', points: number) => void;
  endPkBattle: (sessionId: string) => void;
  launchLivePoll: (sessionId: string, question: string, options: string[]) => void;
  voteLivePoll: (sessionId: string, optionIndex: number) => void;
  closeLivePoll: (sessionId: string) => void;
  triggerStudioSfx: (sessionId: string, label: string, emoji: string) => void;
  updateStageRules: (sessionId: string, patch: Partial<LiveStageRules>) => void;
  approveStageRequest: (sessionId: string, userId: string) => void;
  declineStageRequest: (sessionId: string, userId: string) => void;
  inviteCreatorToStage: (sessionId: string, creator: CreatorProfile) => void;
  removeStageParticipant: (sessionId: string, userId: string) => void;
  toggleParticipantMic: (sessionId: string, userId: string) => void;
  joinLiveStageAsGuest: (sessionId: string) => void;
  leaveLiveStage: (sessionId: string) => void;

  // Inbox & Notifications
  openOrCreateConversation: (creator: CreatorProfile) => Conversation;
  markConversationRead: (conversationId: string) => void;
  sendChatMessage: (conversationId: string, text: string) => void;
  sendDirectMediaShare: (targetCreator: CreatorProfile, shareText: string) => Conversation;
  toggleMuteConversation: (conversationId: string) => void;
  deleteConversation: (conversationId: string) => void;
  markAllNotificationsRead: () => void;
  markNotificationRead: (id: string) => void;

  // Backend Center
  updateBackendConfig: (patch: Partial<UserPreferencesState>) => void;
  applyBackendPreset: (preset: 'local' | 'lan' | 'staging' | 'prod', lanHost?: string) => void;
  probeBackendHealth: () => Promise<void>;
}

const AVYRAContext = createContext<AVYRAContextValue | null>(null);

function buildDefaultHealthReport(prefs: UserPreferencesState): BackendHealthReport {
  const scheme = prefs.backendUseTls ? 'https' : 'http';
  const wsScheme = prefs.backendUseTls ? 'wss' : 'ws';
  const host = prefs.backendHost || 'localhost';
  const ports: PortHealthStatus[] = [
    { service: 'NestJS REST API', port: prefs.apiPort, protocol: scheme.toUpperCase(), url: `${scheme}://${host}:${prefs.apiPort}/api/v1`, reachable: false, detail: 'Local preview mode active (run probe to test live host)' },
    { service: 'Socket.IO Realtime', port: prefs.wsPort, protocol: wsScheme.toUpperCase(), url: `${wsScheme}://${host}:${prefs.wsPort}`, reachable: false, detail: 'Live chat & stage events fallback to local state' },
    { service: 'MediaMTX WebRTC (WHIP/WHEP)', port: prefs.webrtcPort, protocol: scheme.toUpperCase(), url: `${scheme}://${host}:${prefs.webrtcPort}`, reachable: false, detail: 'Browser WebRTC/camera stage ready' },
    { service: 'MediaMTX HLS Playback', port: prefs.hlsPort, protocol: scheme.toUpperCase(), url: `${scheme}://${host}:${prefs.hlsPort}`, reachable: false, detail: 'HLS segment playback endpoint' },
    { service: 'MediaMTX RTSP Ingest', port: prefs.rtspPort, protocol: 'RTSP', url: `rtsp://${host}:${prefs.rtspPort}`, reachable: false, detail: 'Encoder ingest endpoint' },
    { service: 'MediaMTX RTMP Ingest', port: prefs.rtmpPort, protocol: 'RTMP', url: `rtmp://${host}:${prefs.rtmpPort}`, reachable: false, detail: 'OBS / Studio RTMP ingest' },
    { service: 'MediaMTX Control API', port: prefs.mediamtxApiPort, protocol: 'HTTP', url: `http://${host}:${prefs.mediamtxApiPort}/v3/paths/list`, reachable: false, detail: 'Stream path health control API' },
    { service: 'MinIO Object Storage', port: prefs.minioPort, protocol: scheme.toUpperCase(), url: `${scheme}://${host}:${prefs.minioPort}/minio/health/live`, reachable: false, detail: 'Short video & cover media bucket' },
  ];
  return {
    checkedAtEpochMs: Date.now(),
    apiReachable: false,
    socketConnected: false,
    socketStatusLabel: 'Local Preview Mode',
    webrtcReachable: false,
    hlsReachable: false,
    minioReachable: false,
    activePresetLabel: prefs.backendUseTls ? (host.includes('staging') ? 'Staging' : 'Production') : host === 'localhost' ? 'Localhost Dev' : 'Dev LAN',
    ports,
    summary: 'Running with local persistent seed & browser media preview. Configure a live AVYRA backend host to probe or sync.',
  };
}

export const AVYRAProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PersistedAVYRAState>(() => loadPersistedState());
  const stateRef = useRef(state);
  stateRef.current = state;
  const [authUiState, setAuthUiState] = useState<AuthUiState>({
    isSubmitting: false,
    errorMessage: null,
    infoMessage: null,
    pendingVerificationEmail: null,
    resetRequestedEmail: null,
  });
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const giftQueueState = useGiftAnimationQueue();
  const latestGiftCelebration = giftQueueState.active;
  const pendingGiftQueueCount = giftQueueState.pendingCount;
  const [latestAutonomousGiftSend, setLatestAutonomousGiftSend] =
    useState<AutonomousGiftSendSuccessEvent | null>(null);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [isProbingBackend, setIsProbingBackend] = useState(false);
  const [backendHealth, setBackendHealth] = useState<BackendHealthReport>(() =>
    buildDefaultHealthReport(loadPersistedState().preferences)
  );
  const [festiveThemeOverrideId, setFestiveThemeOverrideId] = useState<string | null>(null);
  const autoDispatchedKeysRef = useRef<Set<string>>(new Set());

  const clearGiftCelebration = useCallback(() => {
    giftAnimationEngine.dismissCurrent();
  }, []);

  const clearAutonomousGiftSend = useCallback(() => {
    setLatestAutonomousGiftSend(null);
  }, []);

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }, [state]);

  // Apply user theme + Festive Theme Engine + watch system color scheme when themeKey is SYSTEM
  useEffect(() => {
    const apply = () =>
      festiveThemeEngine.applyThemeToDocument(state.preferences.themeKey, {
        date: new Date(),
        festivalOverrideId: festiveThemeOverrideId,
        autoFestiveThemeEnabled: true,
      });
    apply();

    if (
      state.preferences.themeKey === AVYRAThemeMode.SYSTEM &&
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function'
    ) {
      const mq = window.matchMedia('(prefers-color-scheme: light)');
      const onChange = () => apply();
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    return undefined;
  }, [state.preferences.themeKey, festiveThemeOverrideId]);

  // 1-second PK Battle live countdown & light ambient battle momentum
  const hasActivePk = useMemo(
    () => state.liveSessions.some((s) => s.pkBattle?.isActive && s.pkBattle.status === 'active'),
    [state.liveSessions]
  );

  useEffect(() => {
    if (!hasActivePk) return;
    const interval = window.setInterval(() => {
      setState((prev) => {
        const newHistoryRecords: PkBattleHistoryRecord[] = [];
        const updatedSessions = prev.liveSessions.map((s) => {
          const pk = s.pkBattle;
          if (!pk || !pk.isActive || pk.status !== 'active') return s;
          const nextRem = Math.max(0, pk.remainingSec - 1);
          const inSurge = nextRem > 0 && nextRem <= (pk.surgeWindowSec ?? PK_RULES.SURGE_WINDOW_SEC);
          const surgeMult = inSurge ? pk.surgeMultiplier ?? PK_RULES.SURGE_MULTIPLIER : 1;
          const rivalBurst = nextRem > 0 && nextRem % 11 === 0 ? 45 * surgeMult : 0;
          const nextOppScore = pk.opponentScore + rivalBurst;
          if (nextRem === 0) {
            const winnerSide: 'host' | 'opponent' | 'draw' =
              pk.hostScore > nextOppScore ? 'host' : nextOppScore > pk.hostScore ? 'opponent' : 'draw';
            const nextStreak =
              winnerSide === 'host'
                ? (pk.hostWinStreak ?? 0) + 1
                : winnerSide === 'opponent'
                  ? 0
                  : pk.hostWinStreak ?? 0;
            const topSup = prev.supportersByRoom[s.id]?.[0]?.username ?? prev.preferences.myUsername;
            newHistoryRecords.push({
              id: `pk_hist_${Date.now()}_${s.id}`,
              sessionId: s.id,
              hostName: s.hostName,
              hostUsername: s.hostUsername,
              opponentName: pk.opponentName,
              opponentUsername: pk.opponentUsername,
              hostScore: pk.hostScore,
              opponentScore: nextOppScore,
              winnerSide,
              durationSec: pk.durationSec,
              totalCoins: pk.hostScore + nextOppScore,
              topContributor: topSup,
              endedAt: Date.now(),
            });
            return {
              ...s,
              pkBattle: {
                ...pk,
                opponentScore: nextOppScore,
                remainingSec: 0,
                status: 'ended' as const,
                winnerSide,
                hostWinStreak: nextStreak,
              },
            };
          }
          return {
            ...s,
            pkBattle: {
              ...pk,
              opponentScore: nextOppScore,
              remainingSec: nextRem,
            },
          };
        });
        return {
          ...prev,
          liveSessions: updatedSessions,
          pkBattleHistory:
            newHistoryRecords.length > 0
              ? [...newHistoryRecords, ...prev.pkBattleHistory].slice(0, 30)
              : prev.pkBattleHistory,
        };
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [hasActivePk]);

  // Ambient real-time viewer likes & rival gift streaks broadcast to LiveInteractionLayer subscribers
  const liveRoomsSnapshotRef = useRef(state.liveSessions);
  const supportersSnapshotRef = useRef(state.supportersByRoom);
  useEffect(() => {
    liveRoomsSnapshotRef.current = state.liveSessions;
    supportersSnapshotRef.current = state.supportersByRoom;
  }, [state.liveSessions, state.supportersByRoom]);

  useEffect(() => {
    if (!hasActivePk) return;
    let tick = 0;
    const ambientTimer = window.setInterval(() => {
      tick += 1;
      const activePkRooms = liveRoomsSnapshotRef.current.filter(
        (s) => s.pkBattle?.isActive && s.pkBattle.status === 'active'
      );
      if (activePkRooms.length === 0) return;

      for (const room of activePkRooms) {
        const roomSupporters = supportersSnapshotRef.current[room.id] ?? INITIAL_SUPPORTERS;
        const pickedSupporter =
          roomSupporters[tick % Math.max(1, roomSupporters.length)] ?? {
            username: 'pokhara_fan',
            topGiftEmoji: 'ðŸŒ¹',
          };
        if (tick % 2 === 1) {
          liveBattleFeed.publishLike({
            sessionId: room.id,
            senderUsername: pickedSupporter.username,
            side: tick % 4 === 1 ? 'host' : 'opponent',
            emoji: 'â¤ï¸',
            countDelta: 1 + (tick % 3),
          });
        }
        if (tick % 4 === 0 && room.pkBattle) {
          const inSurgeNow =
            room.pkBattle.remainingSec > 0 &&
            room.pkBattle.remainingSec <= (room.pkBattle.surgeWindowSec ?? PK_RULES.SURGE_WINDOW_SEC);
          const mult = inSurgeNow
            ? room.pkBattle.surgeMultiplier ?? PK_RULES.SURGE_MULTIPLIER
            : 1;
          liveBattleFeed.publishGiftStreak({
            sessionId: room.id,
            senderUsername: pickedSupporter.username,
            giftEmoji: pickedSupporter.topGiftEmoji || 'ðŸŒ¹',
            giftName: 'Laligurans Rose',
            coins: 45,
            pointsDelta: 45 * mult,
            side: tick % 8 === 0 ? 'opponent' : 'host',
            pkMultiplier: mult,
          });
        }
      }
    }, 2800);
    return () => window.clearInterval(ambientTimer);
  }, [hasActivePk]);

  const showMessage = useCallback((text: string) => {
    setToast({ id: Date.now(), text });
  }, []);

  // Toast + navigate to the Auth screen (App listens for 'AVYRA:navigate').
  const promptSignIn = useCallback(
    (reason: string) => {
      showMessage(reason);
      window.dispatchEvent(new CustomEvent('AVYRA:navigate', { detail: { name: 'Auth' } }));
    },
    [showMessage]
  );

  const clearToast = useCallback(() => {
    setToast(null);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast(null);
    }, 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Listen to GiftScheduler daily quota limit events and emit user-friendly responsible gifting alerts
  useEffect(() => {
    return giftScheduler.onQuotaLimitReached((event) => {
      const { type, status } = event;
      const isNepali = (state.preferences.language || '').toLowerCase().startsWith('ne');
      const limitStr = status.dailyLimitCoins.toLocaleString();
      const usedStr = status.usedCoins.toLocaleString();
      const notifId = `quota_limit_${status.userId}_${status.dateKey}`;

      const toastMsg = isNepali
        ? type === 'limit_blocked'
          ? `à¤¦à¥ˆà¤¨à¤¿à¤• à¤‰à¤ªà¤¹à¤¾à¤° à¤¸à¥€à¤®à¤¾ (${limitStr} ðŸª™) à¤ªà¥‚à¤°à¤¾ à¤­à¤¯à¥‹ â€” à¤œà¤¿à¤®à¥à¤®à¥‡à¤µà¤¾à¤° à¤ªà¥à¤°à¤¯à¥‹à¤—à¤•à¤¾ à¤²à¤¾à¤—à¤¿ à¤†à¤œà¤•à¤¾ à¤¥à¤ª à¤‰à¤ªà¤¹à¤¾à¤° à¤°à¥‹à¤•à¤¿à¤à¤•à¤¾ à¤›à¤¨à¥à¥¤`
          : `à¤†à¤œà¤•à¥‹ à¤¦à¥ˆà¤¨à¤¿à¤• à¤‰à¤ªà¤¹à¤¾à¤° à¤¸à¥€à¤®à¤¾ (${usedStr}/${limitStr} ðŸª™) à¤ªà¥‚à¤°à¤¾ à¤­à¤¯à¥‹à¥¤ à¤œà¤¿à¤®à¥à¤®à¥‡à¤µà¤¾à¤° à¤‰à¤ªà¤¹à¤¾à¤° à¤ªà¥à¤°à¤¯à¥‹à¤—à¤•à¤¾ à¤²à¤¾à¤—à¤¿ à¤§à¤¨à¥à¤¯à¤µà¤¾à¤¦!`
        : type === 'limit_blocked'
          ? `Daily gifting quota (${limitStr} ðŸª™) reached for today â€” further gifts paused to encourage responsible usage.`
          : `You've reached today's responsible gifting limit (${usedStr}/${limitStr} ðŸª™). Come back tomorrow or manage your quota in Wallet.`;

      triggerHaptic('tap', state.preferences.hapticsEnabled);
      showMessage(toastMsg);

      setState((prev) => {
        const alreadyHasTodayNotif = prev.notifications.some((n) => n.id === notifId);
        if (alreadyHasTodayNotif && type === 'limit_reached') {
          return prev;
        }
        const entry: NotificationItem = {
          id: alreadyHasTodayNotif ? `${notifId}_${Date.now()}` : notifId,
          category: NotificationCategory.MENTIONS,
          actorId: 'system_quota',
          actorName: 'AVYRA Gift Guard',
          actorUsername: prev.preferences.myUsername,
          message: isNepali
            ? `à¤¦à¥ˆà¤¨à¤¿à¤• à¤‰à¤ªà¤¹à¤¾à¤° à¤¸à¥€à¤®à¤¾ (${limitStr} ðŸª™) à¤ªà¥‚à¤°à¤¾ à¤­à¤¯à¥‹`
            : `Daily gifting quota reached (${usedStr}/${limitStr} ðŸª™)`,
          previewText: isNepali
            ? 'à¤œà¤¿à¤®à¥à¤®à¥‡à¤µà¤¾à¤° à¤–à¤°à¥à¤šà¤•à¤¾ à¤²à¤¾à¤—à¤¿ à¤†à¤œà¤•à¥‹ à¤‰à¤ªà¤¹à¤¾à¤° à¤¸à¥€à¤®à¤¾ à¤ªà¥‚à¤°à¤¾ à¤­à¤à¤•à¥‹ à¤›à¥¤ à¤­à¥‹à¤²à¤¿ à¤ªà¥à¤¨à¤ƒ à¤ªà¥à¤°à¤¯à¤¾à¤¸ à¤—à¤°à¥à¤¨à¥à¤¹à¥‹à¤¸à¥ à¤µà¤¾ à¤µà¤¾à¤²à¥‡à¤Ÿà¤®à¤¾ à¤¸à¥€à¤®à¤¾ à¤¹à¥‡à¤°à¥à¤¨à¥à¤¹à¥‹à¤¸à¥à¥¤'
            : 'Responsible gifting limit active for today. Manage or review your quota anytime in Wallet.',
          timeLabel: 'Just now',
          isRead: false,
          createdAt: Date.now(),
        };
        return {
          ...prev,
          notifications: [entry, ...prev.notifications].slice(0, 40),
        };
      });
    });
  }, [showMessage, state.preferences.hapticsEnabled, state.preferences.language]);

  const preferences = state.preferences;

  const blockedCreatorIds = useMemo(
    () => new Set(state.creators.filter((c) => c.isBlocked).map((c) => c.id)),
    [state.creators]
  );

  const rankedForYouFeed = useMemo(
    () =>
      rankForYouPosts({
        posts: state.posts,
        creators: state.creators,
        genreAffinity: state.genreAffinity,
        creatorAffinity: state.creatorAffinity,
        blockedCreatorIds,
        myUserId: MY_USER_ID,
      }),
    [state.posts, state.creators, state.genreAffinity, state.creatorAffinity, blockedCreatorIds]
  );

  const publishedPosts = useMemo(
    () => rankedForYouFeed.map((r) => r.post),
    [rankedForYouFeed]
  );

  const rankedFollowingFeed = useMemo(
    () =>
      rankFollowingPosts({
        posts: state.posts,
        creators: state.creators,
        creatorAffinity: state.creatorAffinity,
        blockedCreatorIds,
        myUserId: MY_USER_ID,
      }),
    [state.posts, state.creators, state.creatorAffinity, blockedCreatorIds]
  );

  const followingPosts = useMemo(
    () => rankedFollowingFeed.map((r) => r.post),
    [rankedFollowingFeed]
  );

  const rankedLiveSessions = useMemo(() => {
    // Live surfaces show only real backend rooms that are actually streaming,
    // plus the current user's own in-progress broadcast.
    const sessions = state.liveSessions.filter(
      (s) => s.isBackendLive && (serverSyncedRoomIds.has(s.id) || s.hostId === MY_USER_ID)
    );
    return rankLiveSessions({
      sessions,
      creators: state.creators,
      genreAffinity: state.genreAffinity,
      myUserId: MY_USER_ID,
    });
  }, [state.liveSessions, state.creators, state.genreAffinity]);

  const getCreatorCoinAccount = useCallback(
    (username: string): CreatorCoinAccount | null => {
      const clean = username.trim().toLowerCase().replace(/^@/, '');
      if (!clean) return null;
      if (clean === state.preferences.myUsername.toLowerCase()) {
        return {
          username: state.preferences.myUsername,
          displayName: state.preferences.myDisplayName,
          grossGiftedCoins: Math.round(state.preferences.creatorEarnedCoins / 0.7),
          netEarnedCoins: state.preferences.creatorEarnedCoins,
          giftsReceivedCount: state.giftHistory.filter((g) => g.direction === 'received').length,
          lastGiftEmoji: 'ðŸ‘‘',
          lastUpdatedAt: Date.now(),
        };
      }
      return state.creatorCoinAccounts[clean] ?? null;
    },
    [
      state.creatorCoinAccounts,
      state.giftHistory,
      state.preferences.creatorEarnedCoins,
      state.preferences.myDisplayName,
      state.preferences.myUsername,
    ]
  );

  const draftPosts = useMemo(() => {
    const sid = state.preferences.serverUserId;
    return state.posts.filter(
      (p) =>
        p.isDraft &&
        (p.creatorId === MY_USER_ID ||
          (sid != null && p.creatorId === String(sid)) ||
          p.creatorUsername === state.preferences.myUsername)
    );
  }, [state.posts, state.preferences.serverUserId, state.preferences.myUsername]);

  const myPublishedPosts = useMemo(() => {
    const sid = state.preferences.serverUserId;
    return publishedPosts.filter((p) => p.creatorId === MY_USER_ID || (sid && p.creatorId === sid));
  }, [publishedPosts, state.preferences.serverUserId]);

  const savedPosts = useMemo(
    () => publishedPosts.filter((p) => p.isSaved),
    [publishedPosts]
  );

  const likedPosts = useMemo(
    () => publishedPosts.filter((p) => p.isLiked),
    [publishedPosts]
  );

  const unreadMessagesCount = useMemo(
    () => state.conversations.reduce((sum, c) => sum + c.unreadCount, 0),
    [state.conversations]
  );

  const unreadNotificationsCount = useMemo(
    () => state.notifications.filter((n) => !n.isRead).length,
    [state.notifications]
  );

  const unreadTotalCount = unreadMessagesCount + unreadNotificationsCount;

  const setThemeMode = useCallback((mode: AVYRAThemeMode) => {
    setState((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, themeKey: mode },
    }));
  }, []);

  const toggleHideBalance = useCallback(() => {
    setState((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, hideBalance: !prev.preferences.hideBalance },
    }));
  }, []);

  const updateProfile = useCallback(
    (
      displayName: string,
      username: string,
      bio: string,
      location: string,
      socialLinks?: { facebookUrl?: string; youtubeUrl?: string; websiteUrl?: string },
      avatarUrl?: string | null
    ) => {
      const cleanName = displayName.trim() || 'Aarav Shrestha';
      void coreApi.updateMe({
        displayName: cleanName,
        bio,
        avatarUrl: avatarUrl ?? undefined,
        username: username?.trim().toLowerCase().replace(/^@/, '') || undefined,
        location: location?.trim() || undefined,
        facebookUrl: socialLinks?.facebookUrl?.trim() || undefined,
        youtubeUrl: socialLinks?.youtubeUrl?.trim() || undefined,
        websiteUrl: socialLinks?.websiteUrl?.trim() || undefined,
      }).catch((err) => {
        showMessage(err instanceof Error ? err.message : 'Could not save profile changes.');
      });
      const cleanUser = username.trim().toLowerCase().replace(/^@/, '') || 'aarav_ktm';
      setState((prev) => ({
        ...prev,
        preferences: {
          ...prev.preferences,
          myDisplayName: cleanName,
          myUsername: cleanUser,
          myBio: bio.trim(),
          myLocation: location.trim() || 'Nepal',
          myFacebookUrl:
            socialLinks?.facebookUrl !== undefined
              ? socialLinks.facebookUrl.trim()
              : prev.preferences.myFacebookUrl,
          myYoutubeUrl:
            socialLinks?.youtubeUrl !== undefined
              ? socialLinks.youtubeUrl.trim()
              : prev.preferences.myYoutubeUrl,
          myWebsiteUrl:
            socialLinks?.websiteUrl !== undefined
              ? socialLinks.websiteUrl.trim()
              : prev.preferences.myWebsiteUrl,
          myAvatarUrl: avatarUrl !== undefined ? avatarUrl : prev.preferences.myAvatarUrl,
        },
        posts: prev.posts.map((p) =>
          p.creatorId === MY_USER_ID
            ? { ...p, creatorDisplayName: cleanName, creatorUsername: cleanUser }
            : p
        ),
      }));
      showMessage('Profile updated');
    },
    [showMessage]
  );

  const updatePrivacyAndPrefs = useCallback((patch: Partial<UserPreferencesState>) => {
    const serverPatch: {
      is_private?: boolean;
      who_can_comment?: string;
      show_activity_status?: boolean;
    } = {};
    if (patch.privateAccount !== undefined) serverPatch.is_private = patch.privateAccount;
    if (patch.allowComments !== undefined) serverPatch.who_can_comment = patch.allowComments ? 'everyone' : 'no_one';
    if (patch.showActivityStatus !== undefined) serverPatch.show_activity_status = patch.showActivityStatus;
    if (Object.keys(serverPatch).length && hasCoreToken()) {
      void coreApi.updatePrivacySettings(serverPatch).catch((err) => {
        showMessage(err instanceof Error ? err.message : 'Could not save privacy settings.');
      });
    }
    setState((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, ...patch },
    }));
  }, [showMessage]);

  const resetDemoData = useCallback(() => {
    giftAnimationEngine.clearAll();
    const fresh = buildInitialState();
    setState(fresh);
    showMessage('Demo data restored');
  }, [showMessage]);

  const deactivateAccountTemporarily = useCallback(async () => {
    try {
      await coreApi.deactivateAccount();
    } catch (err) {
      showMessage(err instanceof Error ? err.message : 'Could not deactivate the account.');
      return;
    }
    setState((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        accountStatus: 'deactivated_temp',
        isLoggedIn: false,
        isGuest: true,
      },
    }));
    showMessage('Account temporarily deactivated â€” sign back in anytime within 30 days to restore.');
  }, [showMessage]);

  const reactivateAccount = useCallback(async () => {
    if (!hasCoreToken()) {
      promptSignIn('Sign in to reactivate your account.');
      return;
    }
    try {
      await coreApi.reactivateAccount();
      setState((prev) => ({
        ...prev,
        preferences: { ...prev.preferences, accountStatus: 'active' },
      }));
      showMessage('Account reactivated');
    } catch (err) {
      showMessage(err instanceof Error ? err.message : 'Could not reactivate the account.');
    }
  }, [showMessage]);

  const permanentlyDeleteAccount = useCallback(async () => {
    try {
      await coreApi.deleteAccount();
    } catch (err) {
      showMessage(err instanceof Error ? err.message : 'Could not delete the account.');
      return;
    }
    clearCoreAuth();
    giftAnimationEngine.clearAll();
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    const fresh = buildInitialState();
    setState({
      ...fresh,
      preferences: {
        ...fresh.preferences,
        isLoggedIn: false,
        isGuest: true,
        authEmail: '',
        accountStatus: 'active',
      },
      posts: fresh.posts.filter((p) => p.creatorId !== MY_USER_ID),
    });
    showMessage('Account & personal data permanently deleted');
  }, [showMessage]);

  const clearAuthNotice = useCallback(() => {
    setAuthUiState((prev) => ({ ...prev, errorMessage: null, infoMessage: null }));
  }, []);

  const authenticateUser = useCallback(
    async ({
      isSignUp,
      email,
      password,
      displayName,
      username,
    }: {
      isSignUp: boolean;
      email: string;
      password: string;
      displayName?: string;
      username?: string;
    }): Promise<boolean> => {
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        setAuthUiState((prev) => ({
          ...prev,
          isSubmitting: false,
          errorMessage: 'Enter a valid email address.',
        }));
        return false;
      }
      if (isSignUp && !displayName?.trim()) {
        setAuthUiState((prev) => ({
          ...prev,
          isSubmitting: false,
          errorMessage: 'Enter a display name.',
        }));
        return false;
      }
      const cleanUsername = username?.trim().toLowerCase().replace(/^@/, '') || '';
      if (isSignUp && cleanUsername && !/^[a-z0-9_]{3,24}$/.test(cleanUsername)) {
        setAuthUiState((prev) => ({
          ...prev,
          isSubmitting: false,
          errorMessage: 'Username must be 3â€“24 characters using lowercase letters, numbers, or _.',
        }));
        return false;
      }
      if (password.length < 6) {
        setAuthUiState((prev) => ({
          ...prev,
          isSubmitting: false,
          errorMessage: 'Password must be at least 6 characters.',
        }));
        return false;
      }

      setAuthUiState({
        isSubmitting: true,
        errorMessage: null,
        infoMessage: null,
        pendingVerificationEmail: null,
        resetRequestedEmail: null,
      });

      let authUser: { id: string; username: string; displayName: string; avatarUrl?: string | null; followersCount?: number; followingCount?: number; accountStatus?: string } | null = null;
      try {
        const res = isSignUp
          ? await coreApi.register({
              email: cleanEmail,
              password,
              displayName: displayName?.trim() || undefined,
              username: cleanUsername || undefined,
            })
          : await coreApi.login({ email: cleanEmail, password });
        setCoreToken(res.token);
        setCoreRefreshToken(res.refreshToken || null);
        authUser = res.user;
      } catch (err) {
        clearCoreAuth();
        const serverMessage = err instanceof Error ? err.message : '';
        const friendlyMessage = isSignUp
          ? serverMessage || 'Could not create account. Try again.'
          : !serverMessage || serverMessage === 'Invalid credentials'
            ? 'Invalid email or password.'
            : serverMessage;
        setAuthUiState((prev) => ({
          ...prev,
          isSubmitting: false,
          errorMessage: friendlyMessage,
        }));
        return false;
      }

      await new Promise((r) => setTimeout(r, 320));

      const resolvedUsername = authUser?.username || cleanUsername || cleanEmail.split('@')[0] || 'AVYRA_user';
      const resolvedDisplayName = authUser?.displayName || displayName?.trim() || resolvedUsername;

      setState((prev) => ({
        ...prev,
        preferences: {
          ...prev.preferences,
          isLoggedIn: true,
          isGuest: false,
          authEmail: cleanEmail,
          myDisplayName: resolvedDisplayName,
          myUsername: resolvedUsername,
          myAvatarUrl: authUser?.avatarUrl ?? prev.preferences.myAvatarUrl ?? null,
          serverUserId: authUser?.id ?? null,
          serverFollowersCount: authUser?.followersCount,
          serverFollowingCount: authUser?.followingCount,
          accountStatus: authUser?.accountStatus === 'deactivated' ? 'deactivated_temp' : 'active',
        },
      }));

      setAuthUiState({
        isSubmitting: false,
        errorMessage: null,
        infoMessage: null,
        pendingVerificationEmail: null,
        resetRequestedEmail: null,
      });
      showMessage(isSignUp ? 'Account created & signed in!' : 'Signed in to AVYRA');
      return true;
    },
    [showMessage, state.registeredAccounts]
  );

  const requestPasswordReset = useCallback(async (email: string): Promise<boolean> => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setAuthUiState((prev) => ({ ...prev, errorMessage: 'Enter a valid email address.' }));
      return false;
    }
    setAuthUiState((prev) => ({ ...prev, isSubmitting: true, errorMessage: null, infoMessage: null }));
    try {
      const res = await coreApi.forgotPassword(cleanEmail);
      setAuthUiState((prev) => ({
        ...prev,
        isSubmitting: false,
        infoMessage: res.resetToken
          ? `Use this reset token to continue: ${res.resetToken}`
          : res.message || 'If the account exists, a reset link has been sent.',
      }));
      return true;
    } catch (err) {
      setAuthUiState((prev) => ({
        ...prev,
        isSubmitting: false,
        errorMessage: err instanceof Error ? err.message : 'Could not start password reset.',
      }));
      return false;
    }
  }, []);

  const requestEmailVerification = useCallback(async (email: string): Promise<boolean> => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setAuthUiState((prev) => ({ ...prev, errorMessage: 'Enter a valid email address.' }));
      return false;
    }
    setAuthUiState((prev) => ({ ...prev, isSubmitting: true, errorMessage: null, infoMessage: null }));
    try {
      const res = await coreApi.requestEmailVerification(cleanEmail);
      setAuthUiState((prev) => ({
        ...prev,
        isSubmitting: false,
        infoMessage: res.code
          ? `Verification code: ${res.code}`
          : res.message || 'If the account exists, a verification code was sent.',
      }));
      return true;
    } catch (err) {
      setAuthUiState((prev) => ({
        ...prev,
        isSubmitting: false,
        errorMessage: err instanceof Error ? err.message : 'Could not send a verification code.',
      }));
      return false;
    }
  }, []);

  const confirmPasswordReset = useCallback(
    async (_email: string, token: string, newPassword: string): Promise<boolean> => {
      if (!token.trim() || newPassword.length < 6) {
        setAuthUiState((prev) => ({
          ...prev,
          errorMessage: 'Enter the reset token and a password of at least 6 characters.',
        }));
        return false;
      }
      setAuthUiState((prev) => ({ ...prev, isSubmitting: true, errorMessage: null, infoMessage: null }));
      try {
        await coreApi.resetPassword(token.trim(), newPassword);
        setAuthUiState({
          isSubmitting: false,
          errorMessage: null,
          infoMessage: 'Password updated. Sign in with your new password.',
          pendingVerificationEmail: null,
          resetRequestedEmail: null,
        });
        return true;
      } catch (err) {
        setAuthUiState((prev) => ({
          ...prev,
          isSubmitting: false,
          errorMessage: err instanceof Error ? err.message : 'Could not reset the password.',
        }));
        return false;
      }
    },
    []
  );

  const verifyEmailCode = useCallback(
    async (email: string, code: string): Promise<boolean> => {
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || !/^\d{6}$/.test(code.trim())) {
        setAuthUiState((prev) => ({
          ...prev,
          errorMessage: 'Enter a valid email and the 6-digit verification code.',
        }));
        return false;
      }
      setAuthUiState((prev) => ({ ...prev, isSubmitting: true, errorMessage: null, infoMessage: null }));
      try {
        await coreApi.verifyEmail(cleanEmail, code.trim());
        setAuthUiState((prev) => ({
          ...prev,
          isSubmitting: false,
          infoMessage: 'Email verified. You can sign in now.',
        }));
        return true;
      } catch (err) {
        setAuthUiState((prev) => ({
          ...prev,
          isSubmitting: false,
          errorMessage: err instanceof Error ? err.message : 'Could not verify the email.',
        }));
        return false;
      }
    },
    []
  );

  const signInSocial = useCallback(
    async (provider: 'Google' | 'Facebook'): Promise<boolean> => {
      setAuthUiState({
        isSubmitting: true,
        errorMessage: null,
        infoMessage: null,
        pendingVerificationEmail: null,
        resetRequestedEmail: null,
      });
      try {
        const token = await getSocialAccessToken(provider);
        const res = await coreApi.oauthLogin(provider.toLowerCase() as 'google' | 'facebook', token);
        if (!res.token) throw new Error('The server did not return a session.');
        setCoreToken(res.token);
        setCoreRefreshToken(res.refreshToken || null);
        const resolvedUsername = res.user.username || res.user.email.split('@')[0] || 'AVYRA_user';
        setState((prev) => ({
          ...prev,
          preferences: {
            ...prev.preferences,
            isLoggedIn: true,
            isGuest: false,
            authEmail: res.user.email || prev.preferences.authEmail,
            myDisplayName: res.user.displayName || resolvedUsername,
            myUsername: resolvedUsername,
            myAvatarUrl: res.user.avatarUrl ?? prev.preferences.myAvatarUrl ?? null,
            serverUserId: res.user.id || null,
            serverFollowersCount: res.user.followersCount,
            serverFollowingCount: res.user.followingCount,
            accountStatus: res.user.accountStatus === 'deactivated' ? 'deactivated_temp' : 'active',
          },
        }));
        setAuthUiState({
          isSubmitting: false,
          errorMessage: null,
          infoMessage: null,
          pendingVerificationEmail: null,
          resetRequestedEmail: null,
        });
        showMessage(`Signed in with ${provider}`);
        return true;
      } catch (err) {
        clearCoreAuth();
        setAuthUiState((prev) => ({
          ...prev,
          isSubmitting: false,
          errorMessage: err instanceof Error ? err.message : `${provider} sign-in failed.`,
        }));
        return false;
      }
    },
    [showMessage]
  );

  const signOut = useCallback(() => {
    void coreApi.logout().catch(() => {});
    clearCoreAuth();
    giftAnimationEngine.clearAll();
    setState((prev) => ({
      ...prev,
      preferences: {
        ...prev.preferences,
        isLoggedIn: false,
        isGuest: true,
      },
    }));
    setAuthUiState({
      isSubmitting: false,
      errorMessage: null,
      infoMessage: null,
      pendingVerificationEmail: null,
      resetRequestedEmail: null,
    });
    showMessage('Signed out');
  }, [showMessage]);

  const toggleLike = useCallback((postId: string) => {
    if (!hasCoreToken()) {
      promptSignIn('Please sign in to like posts.');
      return;
    }
    const current = stateRef.current.posts.find((p) => p.id === postId);
    const nextLiked = current ? !current.isLiked : true;
    if (postId.startsWith('srv_post_')) {
      void (nextLiked ? coreApi.likePost(postId.slice(9)) : coreApi.unlikePost(postId.slice(9))).catch(() => {});
    }
    setState((prev) => {
      const targetPost = prev.posts.find((p) => p.id === postId);
      const gKey = targetPost?.genreKey.toLowerCase();
      return {
        ...prev,
        posts: prev.posts.map((p) => {
          if (p.id !== postId) return p;
          return {
            ...p,
            isLiked: nextLiked,
            likesCount: Math.max(0, p.likesCount + (nextLiked ? 1 : -1)),
          };
        }),
        genreAffinity:
          targetPost && gKey
            ? {
                ...prev.genreAffinity,
                [gKey]: Math.max(0, (prev.genreAffinity[gKey] ?? 0) + (nextLiked ? 1.5 : -0.5)),
              }
            : prev.genreAffinity,
        creatorAffinity: targetPost
          ? {
              ...prev.creatorAffinity,
              [targetPost.creatorId]: Math.max(
                0,
                (prev.creatorAffinity[targetPost.creatorId] ?? 0) + (nextLiked ? 1.5 : -0.5)
              ),
            }
          : prev.creatorAffinity,
      };
    });
  }, []);

  const toggleSave = useCallback(
    (postId: string) => {
      if (!hasCoreToken()) {
        promptSignIn('Please sign in to save posts.');
        return;
      }
      const current = stateRef.current.posts.find((p) => p.id === postId);
      const nextSaved = current ? !current.isSaved : true;
      if (postId.startsWith('srv_post_')) {
        void (nextSaved ? coreApi.savePost(postId.slice(9)) : coreApi.unsavePost(postId.slice(9))).catch(() => {});
      }
      setState((prev) => {
        const gKey = current?.genreKey.toLowerCase();
        return {
          ...prev,
          posts: prev.posts.map((p) => {
            if (p.id !== postId) return p;
            return {
              ...p,
              isSaved: nextSaved,
              savesCount: Math.max(0, p.savesCount + (nextSaved ? 1 : -1)),
            };
          }),
          genreAffinity:
            current && gKey && nextSaved
              ? { ...prev.genreAffinity, [gKey]: (prev.genreAffinity[gKey] ?? 0) + 2 }
              : prev.genreAffinity,
          creatorAffinity:
            current && nextSaved
              ? {
                  ...prev.creatorAffinity,
                  [current.creatorId]: (prev.creatorAffinity[current.creatorId] ?? 0) + 2,
                }
              : prev.creatorAffinity,
        };
      });
      showMessage(nextSaved ? 'Saved to Favorites' : 'Removed from Favorites');
    },
    [showMessage]
  );

  const incrementShare = useCallback(
    (postId: string) => {
      if (postId.startsWith('srv_post_')) {
        void coreApi.sharePost(postId.slice(9)).catch(() => {});
      }
      setState((prev) => {
        const targetPost = prev.posts.find((p) => p.id === postId);
        const gKey = targetPost?.genreKey.toLowerCase();
        return {
          ...prev,
          posts: prev.posts.map((p) => (p.id === postId ? { ...p, sharesCount: p.sharesCount + 1 } : p)),
          genreAffinity:
            targetPost && gKey
              ? { ...prev.genreAffinity, [gKey]: (prev.genreAffinity[gKey] ?? 0) + 2.5 }
              : prev.genreAffinity,
          creatorAffinity: targetPost
            ? {
                ...prev.creatorAffinity,
                [targetPost.creatorId]: (prev.creatorAffinity[targetPost.creatorId] ?? 0) + 2,
              }
            : prev.creatorAffinity,
        };
      });
      showMessage('Link copied & shared!');
    },
    [showMessage]
  );

  const addComment = useCallback(
    (postId: string, text: string, parentCommentId: string | null = null) => {
      if (!hasCoreToken()) {
        promptSignIn('Please sign in to comment.');
        return;
      }
      const clean = text.trim();
      if (!clean) return;
      if (postId.startsWith('srv_post_')) {
        void coreApi.addComment(postId.slice(9), clean, parentCommentId).catch(() => {});
      }
      const now = Date.now();
      setState((prev) => {
        const targetPost = prev.posts.find((p) => p.id === postId);
        const gKey = targetPost?.genreKey.toLowerCase();
        const newComment: PostComment = {
          id: `cm_${now}`,
          postId,
          authorName: prev.preferences.myDisplayName,
          authorUsername: prev.preferences.myUsername,
          text: clean,
          likesCount: 0,
          isLiked: false,
          createdAtLabel: 'Just now',
          parentCommentId,
          createdAtEpoch: now,
        };
        return {
          ...prev,
          comments: [...prev.comments, newComment],
          posts: prev.posts.map((p) =>
            p.id === postId ? { ...p, commentsCount: p.commentsCount + 1 } : p
          ),
          genreAffinity:
            targetPost && gKey
              ? { ...prev.genreAffinity, [gKey]: (prev.genreAffinity[gKey] ?? 0) + 1.5 }
              : prev.genreAffinity,
          creatorAffinity: targetPost
            ? {
                ...prev.creatorAffinity,
                [targetPost.creatorId]: (prev.creatorAffinity[targetPost.creatorId] ?? 0) + 2,
              }
            : prev.creatorAffinity,
        };
      });
      showMessage('Comment posted');
    },
    [showMessage]
  );

  const toggleCommentLike = useCallback((commentId: string) => {
    setState((prev) => ({
      ...prev,
      comments: prev.comments.map((c) => {
        if (c.id !== commentId) return c;
        const nextLiked = !c.isLiked;
        return {
          ...c,
          isLiked: nextLiked,
          likesCount: Math.max(0, c.likesCount + (nextLiked ? 1 : -1)),
        };
      }),
    }));
  }, []);

  const toggleFollow = useCallback(
    (creatorId: string) => {
      if (!hasCoreToken()) {
        promptSignIn('Please sign in to follow creators.');
        return;
      }
      if (isServerPublicId(creatorId)) {
        void coreApi.follow(creatorId).catch((err) => {
          showMessage(err instanceof Error ? err.message : 'Could not update follow status.');
        });
      }
      let targetName = '';
      let nowFollowing = false;
      setState((prev) => {
        const targetCreator = prev.creators.find((c) => c.id === creatorId);
        const gKey = targetCreator?.genreKey.toLowerCase();
        return {
          ...prev,
          creators: prev.creators.map((c) => {
            if (c.id !== creatorId) return c;
            nowFollowing = !c.isFollowing;
            targetName = c.displayName;
            return {
              ...c,
              isFollowing: nowFollowing,
              followersCount: Math.max(0, c.followersCount + (nowFollowing ? 1 : -1)),
            };
          }),
          creatorAffinity: targetCreator
            ? {
                ...prev.creatorAffinity,
                [creatorId]: Math.max(
                  0,
                  (prev.creatorAffinity[creatorId] ?? 0) + (nowFollowing ? 4 : -2)
                ),
              }
            : prev.creatorAffinity,
          genreAffinity:
            targetCreator && gKey && nowFollowing
              ? { ...prev.genreAffinity, [gKey]: (prev.genreAffinity[gKey] ?? 0) + 2 }
              : prev.genreAffinity,
        };
      });
      if (targetName) {
        showMessage(nowFollowing ? `Following ${targetName}` : `Unfollowed ${targetName}`);
      }
    },
    [showMessage]
  );

  const blockCreator = useCallback(
    (creatorId: string) => {
      if (!hasCoreToken()) {
        promptSignIn('Please sign in to manage blocks.');
        return;
      }
      if (isServerPublicId(creatorId)) {
        void coreApi.blockUser(creatorId).catch((err) => {
          showMessage(err instanceof Error ? err.message : 'Could not block this creator.');
        });
      }
      setState((prev) => ({
        ...prev,
        creators: prev.creators.map((c) =>
          c.id === creatorId ? { ...c, isBlocked: true, isFollowing: false } : c
        ),
      }));
      showMessage('Creator blocked');
    },
    [showMessage]
  );

  const unblockCreator = useCallback(
    (creatorId: string) => {
      if (!hasCoreToken()) {
        promptSignIn('Please sign in to manage blocks.');
        return;
      }
      if (isServerPublicId(creatorId)) {
        void coreApi.unblockUser(creatorId).catch((err) => {
          showMessage(err instanceof Error ? err.message : 'Could not unblock this creator.');
        });
      }
      setState((prev) => ({
        ...prev,
        creators: prev.creators.map((c) => (c.id === creatorId ? { ...c, isBlocked: false } : c)),
      }));
      showMessage('Creator unblocked');
    },
    [showMessage]
  );

  const reportContent = useCallback(
    (targetLabel: string, reason: string, postId?: string) => {
      if (postId?.startsWith('srv_post_')) {
        const serverPostId = postId.slice('srv_post_'.length);
        void coreApi
          .reportPost(serverPostId, reason)
          .then((res) => {
            showMessage(
              res?.reported === false
                ? 'You already reported this post. Our safety team is reviewing it.'
                : `Reported ${targetLabel} (${reason}). Our safety team will review.`
            );
          })
          .catch((err) => {
            showMessage(err instanceof Error ? err.message : 'Could not submit report. Please try again.');
          });
        return;
      }
      showMessage(`Reported ${targetLabel} (${reason}). Our safety team will review.`);
    },
    [showMessage]
  );

  const publishOrSavePost = useCallback(
    ({
      caption,
      hashtags,
      soundTitle,
      soundArtist,
      genreKey,
      visibility,
      durationSec,
      videoUri,
      filterPreset,
      textOverlay,
      speed,
      trimStartSec,
      trimEndSec,
      isDraft,
      isTemporary = false,
      existingPostId,
    }: {
      caption: string;
      hashtags: string[];
      soundTitle: string;
      soundArtist: string;
      genreKey: string;
      visibility: string;
      durationSec: number;
      videoUri: string | null;
      filterPreset?: string;
      textOverlay?: string;
      speed?: number;
      trimStartSec?: number;
      trimEndSec?: number;
      isDraft: boolean;
      isTemporary?: boolean;
      existingPostId?: string;
    }): VideoPost => {
      const now = Date.now();
      const previousPost = existingPostId
        ? state.posts.find((p) => p.id === existingPostId)
        : undefined;
      const publishingServerDraft = Boolean(
        existingPostId?.startsWith('srv_post_') && previousPost?.isDraft && !isDraft
      );
      let updatedPost: VideoPost | null = null;
      setState((prev) => {
        const prevPost = existingPostId ? prev.posts.find((p) => p.id === existingPostId) : undefined;
        const post: VideoPost = {
          id: existingPostId ?? `p_user_${now}`,
          creatorId: prevPost?.creatorId ?? MY_USER_ID,
          creatorUsername: prevPost?.creatorUsername ?? prev.preferences.myUsername,
          creatorDisplayName: prevPost?.creatorDisplayName ?? prev.preferences.myDisplayName,
          creatorVerified: prevPost?.creatorVerified ?? false,
          caption: caption.trim() || 'Fresh clip from Kathmandu âœ¨',
          hashtags: hashtags.length > 0 ? hashtags : ['#AVYRA', '#Nepal'],
          soundTitle: soundTitle || 'Original Sound',
          soundArtist: soundArtist || prev.preferences.myDisplayName,
          durationSec: durationSec || 18,
          likesCount: prevPost?.likesCount ?? 0,
          commentsCount: prevPost?.commentsCount ?? 0,
          sharesCount: prevPost?.sharesCount ?? 0,
          savesCount: prevPost?.savesCount ?? 0,
          viewsCount: prevPost ? (isDraft ? prevPost.viewsCount : Math.max(1, prevPost.viewsCount)) : isDraft ? 0 : 1,
          isLiked: prevPost?.isLiked ?? false,
          isSaved: prevPost?.isSaved ?? false,
          genreKey: genreKey || 'lifestyle',
          videoUri: videoUri ?? prevPost?.videoUri ?? null,
          filterPreset,
          textOverlay,
          speed: speed ?? prevPost?.speed,
          trimStartSec: trimStartSec ?? prevPost?.trimStartSec,
          trimEndSec: trimEndSec ?? prevPost?.trimEndSec,
          isDraft: publishingServerDraft ? true : isDraft,
          visibility: publishingServerDraft || isDraft ? 'Private' : visibility,
          isTemporary: !isDraft && isTemporary,
          expiresAtEpoch: !isDraft && isTemporary ? now + 24 * 60 * 60 * 1000 : null,
          createdAtLabel: isDraft
            ? 'Draft'
            : prevPost && !prevPost.isDraft
              ? 'Edited'
              : isTemporary
                ? '24h Story'
                : 'Just now',
          createdAtEpoch: prevPost?.createdAtEpoch ?? now,
        };
        updatedPost = post;
        return {
          ...prev,
          posts: existingPostId && prevPost
            ? prev.posts.map((p) => (p.id === existingPostId ? post : p))
            : [post, ...prev.posts],
        };
      });
      showMessage(
        publishingServerDraft
          ? 'Publishing draftâ€¦'
          : isDraft
            ? 'Saved to Drafts'
            : existingPostId
              ? 'Short video edits saved!'
              : isTemporary
                ? '24h Temporary Reel published!'
                : 'Video published permanently to your feed!'
      );
      // Upload local video (blob:/data:) to RustFS, then publish the post to the
      // server so it lands in the shared DB feed â€” not just local state.
      const serverPostId = existingPostId ?? `p_user_${now}`;
      const serverEditingId = existingPostId?.startsWith('srv_post_')
        ? existingPostId.slice('srv_post_'.length)
        : null;
      const visibilityKey = String(visibility ?? '').toLowerCase();
      const publishVisibility =
        visibilityKey === 'private'
          ? 'private'
          : visibilityKey === 'friends' || visibilityKey === 'followers' || visibilityKey === 'followers-only'
            ? 'followers_only'
            : 'public';
      const editPayload = {
        caption: caption.trim(),
        hashtags,
        genreKey,
        filterPreset,
        textOverlay: textOverlay ?? null,
        speed: speed ?? null,
        trimStartSec: trimStartSec ?? null,
        trimEndSec: trimEndSec ?? null,
        durationSec,
        visibility,
      };
      const replaceLocalId = (postPublicId: string, videoUrl?: string | null) => {
        setState((prev) => ({
          ...prev,
          posts: prev.posts.map((p) =>
            p.id === serverPostId
              ? { ...p, id: `srv_post_${postPublicId}`, videoUri: videoUrl ?? p.videoUri }
              : p
          ),
        }));
      };
      const publishToServer = (finalVideoUrl: string | null) => {
        if (serverEditingId) {
          void coreApi
            .updatePost(serverEditingId, editPayload)
            .then(() => {
              if (!publishingServerDraft) return;
              return coreApi.publishDraft(serverEditingId, {
                caption: editPayload.caption,
                visibility: publishVisibility,
              });
            })
            .then(() => {
              if (!publishingServerDraft) return;
              setState((prev) => ({
                ...prev,
                posts: prev.posts.map((p) =>
                  p.id === serverPostId
                    ? { ...p, isDraft: false, visibility, createdAtLabel: 'Just now' }
                    : p
                ),
              }));
              showMessage('Draft published!');
            })
            .catch(() =>
              showMessage(
                publishingServerDraft
                  ? 'Could not publish this draft. Please try again.'
                  : 'Could not save changes to the server.'
              )
            );
          return;
        }
        void coreApi
          .createPost({ ...editPayload, videoUrl: finalVideoUrl })
          .then((res) => {
            const mapped = mapCorePostToVideoPost(res.post);
            setState((prev) => ({
              ...prev,
              posts: prev.posts.map((p) => (p.id === serverPostId ? mapped : p)),
            }));
          })
          .catch(() => showMessage('Could not publish to the server. Please try again.'));
      };
      const uploadLocalVideo = async (): Promise<string | null> => {
        if (!videoUri) return null;
        if (!(videoUri.startsWith('blob:') || videoUri.startsWith('data:'))) return videoUri;
        const blob = await (await fetch(videoUri)).blob();
        if (blob.size > 120 * 1024 * 1024) {
          showMessage('Video is larger than the 120MB upload limit.');
          return null;
        }
        const dataBase64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(blob);
        });
        const res = await coreApi.uploadMedia({
          filename: `post_${serverPostId}.webm`,
          contentType: blob.type || 'video/webm',
          dataBase64,
        });
        return res.url || null;
      };

      if (isDraft) {
        if (serverEditingId) {
          void coreApi
            .updatePost(serverEditingId, editPayload)
            .catch(() => showMessage('Could not update draft on the server.'));
        } else if (videoUri) {
          void (async () => {
            try {
              const finalUrl = await uploadLocalVideo();
              if (!finalUrl) return;
              const res = await coreApi.createDraft({ ...editPayload, videoUrl: finalUrl });
              if (res.postId) replaceLocalId(res.postId, finalUrl);
            } catch {
              showMessage('Could not upload draft video. It stays on this device only.');
            }
          })();
        }
      } else if (serverEditingId) {
        publishToServer(null);
      } else if (videoUri) {
        void (async () => {
          try {
            const finalUrl = await uploadLocalVideo();
            if (!finalUrl) return;
            publishToServer(finalUrl);
          } catch {
            showMessage('Video upload failed. The post was not published.');
          }
        })();
      }
      return (
        updatedPost ?? {
          id: existingPostId ?? `p_user_${now}`,
          creatorId: MY_USER_ID,
          creatorUsername: state.preferences.myUsername,
          creatorDisplayName: state.preferences.myDisplayName,
          creatorVerified: false,
          caption: caption.trim() || 'Fresh clip from Kathmandu âœ¨',
          hashtags: hashtags.length > 0 ? hashtags : ['#AVYRA', '#Nepal'],
          soundTitle: soundTitle || 'Original Sound',
          soundArtist: soundArtist || state.preferences.myDisplayName,
          durationSec: durationSec || 18,
          likesCount: 0,
          commentsCount: 0,
          sharesCount: 0,
          savesCount: 0,
          viewsCount: isDraft ? 0 : 1,
          isLiked: false,
          isSaved: false,
          genreKey: genreKey || 'lifestyle',
          videoUri: videoUri ?? null,
          filterPreset,
          textOverlay,
          speed,
          trimStartSec,
          trimEndSec,
          isDraft,
          visibility: isDraft ? 'Private' : visibility,
          isTemporary: !isDraft && isTemporary,
          expiresAtEpoch: !isDraft && isTemporary ? now + 24 * 60 * 60 * 1000 : null,
          createdAtLabel: isDraft ? 'Draft' : isTemporary ? '24h Story' : 'Just now',
          createdAtEpoch: now,
        }
      );
    },
    [showMessage, state.posts, state.preferences.myDisplayName, state.preferences.myUsername]
  );

  const deletePost = useCallback(
    (postId: string) => {
      const target = state.posts.find((p) => p.id === postId);
      setState((prev) => ({
        ...prev,
        posts: prev.posts.filter((p) => p.id !== postId),
      }));
      if (target?.isDraft && postId.startsWith('srv_post_')) {
        void coreApi.deleteDraft(postId.slice('srv_post_'.length)).catch(() => {});
      }
      showMessage('Video removed');
    },
    [showMessage, state.posts]
  );

  const syncWallet = useCallback(async (): Promise<boolean> => {
    if (!hasCoreToken()) return false;
    try {
      const [walletRes, txRes, sentRes, receivedRes] = await Promise.all([
        coreApi.wallet(),
        coreApi.transactions(),
        coreApi.giftHistory('sent'),
        coreApi.giftHistory('received'),
      ]);
      const wallet = walletRes.wallet;
      const transactions = txRes.transactions.map(mapServerWalletTransaction);
      const purchasedTotal = transactions
        .filter((t) => t.txType === 'credit' && t.provider)
        .reduce((sum, t) => sum + Math.max(0, t.coinDelta), 0);
      const gifts = [
        ...sentRes.items.map((g) => mapServerGift(g, 'sent')),
        ...receivedRes.items.map((g) => mapServerGift(g, 'received')),
      ]
        .sort((a, b) => b.timestamp - a.timestamp)
        .slice(0, 120);
      setState((prev) => ({
        ...prev,
        walletTransactions: transactions,
        giftHistory: gifts,
        preferences: {
          ...prev.preferences,
          coinBalance: wallet.coinBalance,
          totalPurchasedCoins: purchasedTotal,
          totalSpentCoins: wallet.lifetimeSpent,
          creatorEarnedCoins: wallet.lifetimeEarned,
        },
      }));
      return true;
    } catch {
      return false;
    }
  }, []);

  const purchaseCoins = useCallback(
    async (pkg: CoinPackage, provider: PaymentProvider): Promise<boolean> => {
      if (!hasCoreToken()) {
        promptSignIn('Please sign in to purchase coins.');
        return false;
      }
      setIsProcessingPayment(true);
      let serverCredited = false;
      try {
        const res = await coreApi.purchase(pkg.id, provider);
        if (res.purchase?.id) {
          // Provider verification in dev falls back to the backend's dev
          // completion, which still writes a real wallet ledger entry.
          await coreApi.verifyPurchase(res.purchase.id, provider);
          serverCredited = true;
        }
      } catch {
        serverCredited = false;
      }
      if (serverCredited) {
        await syncWallet();
        setIsProcessingPayment(false);
        const credited = pkg.coins + pkg.bonusCoins;
        showMessage(`+${credited.toLocaleString()} coins added via ${provider}!`);
        return true;
      }
      setIsProcessingPayment(false);
      showMessage('Purchase could not be completed. Please try again.');
      return false;
    },
    [showMessage, syncWallet]
  );

  const sendGift = useCallback(
    async ({
      gift,
      recipientName,
      recipientUsername,
      recipientGender,
      liveSessionId,
      pkSide,
      quantity = 1,
    }: {
      gift: GiftItem;
      recipientName: string;
      recipientUsername: string;
      recipientGender?: CreatorGender;
      liveSessionId?: string;
      pkSide?: 'host' | 'opponent';
      quantity?: number;
    }): Promise<boolean> => {
      const qty = Math.max(1, Math.min(99, Math.round(quantity)));
      const totalCost = gift.coinCost * qty;
      const quotaCheck = giftScheduler.canSendGiftWithinQuota(
        state.preferences.myUsername,
        totalCost
      );
      if (!quotaCheck.allowed) {
        giftScheduler.notifyQuotaBlocked(state.preferences.myUsername, totalCost);
        return false;
      }
      if (state.preferences.coinBalance < totalCost) {
        showMessage(`Need ${totalCost} coins â€” recharge in Wallet`);
        return false;
      }
      if (!hasCoreToken()) {
        promptSignIn('Please sign in to send gifts.');
        return false;
      }
      const now = Date.now();
      const qtySuffix = qty > 1 ? ` Ã—${qty}` : '';
      const resolvedGender =
        recipientGender ?? resolveCreatorGender(recipientUsername, state.creators);
      const genderLabel =
        resolvedGender === 'female' ? 'Female' : resolvedGender === 'male' ? 'Male' : 'Duo';
      const split = computeGiftCoinSplit(totalCost);
      const targetSession = liveSessionId
        ? state.liveSessions.find((s) => s.id === liveSessionId)
        : undefined;
      const pkCalc = computePkPoints(totalCost, targetSession);
      const senderBalanceAfter = state.preferences.coinBalance - split.senderDebitCoins;
      const cleanRecipientKey = recipientUsername.trim().toLowerCase().replace(/^@/, '');

      // Server-authoritative send: resolve the catalog gift, debit the wallet and
      // record the gift before reflecting it in the UI.
      const serverGiftId = await coreApi.resolveGiftIdByCode(gift.id).catch(() => null);
      if (!serverGiftId) {
        showMessage('This gift is unavailable right now. Please try another.');
        return false;
      }
      const serverRoomId =
        targetSession?.serverRoomId ??
        (targetSession?.isBackendLive && UUID_RE.test(targetSession.id) ? targetSession.id : null);
      try {
        for (let i = 0; i < qty; i += 1) {
          const idempotencyKey =
            typeof crypto !== 'undefined' && 'randomUUID' in crypto
              ? crypto.randomUUID()
              : `gift-${now}-${i}-${Math.random().toString(36).slice(2, 8)}`;
          if (serverRoomId) {
            await coreApi.sendLiveGift(serverRoomId, {
              giftId: serverGiftId,
              idempotencyKey,
              battleId: targetSession?.serverBattleId ?? undefined,
              battleSide: pkSide,
            });
          } else {
            await coreApi.sendGift({ recipientId: cleanRecipientKey, giftId: serverGiftId, idempotencyKey });
          }
        }
      } catch (error) {
        showMessage(
          error instanceof Error ? error.message : 'Gift could not be sent. Please try again.'
        );
        return false;
      }
      const isSelfRecipient =
        cleanRecipientKey === state.preferences.myUsername.trim().toLowerCase();

      const tx: WalletTransaction = {
        id: `tx_${now}`,
        title: `Sent ${gift.name}${qtySuffix} ${gift.emoji}`,
        subtitle: `-${split.senderDebitCoins} ðŸª™ â†’ @${cleanRecipientKey} (+${split.receiverCreditCoins} ðŸª™ â€¢ ${genderLabel} â€¢ ${gift.category})${liveSessionId ? ' in LIVE Room' : ' on Short Feed'}`,
        coinDelta: -split.senderDebitCoins,
        amountNpr: null,
        provider: null,
        txType: 'debit',
        status: 'Completed',
        createdAtLabel: 'Just now',
        timestamp: now,
        senderUsername: state.preferences.myUsername,
        receiverUsername: cleanRecipientKey,
        receiverCreditedCoins: split.receiverCreditCoins,
        platformFeeCoins: split.platformFeeCoins,
        senderBalanceAfter,
      };
      const gh: GiftHistoryRecord = {
        id: `gh_${now}`,
        giftName: `${gift.name}${qtySuffix}`,
        giftEmoji: gift.emoji,
        giftCategory: gift.category,
        coinCost: split.senderDebitCoins,
        receiverCreditedCoins: split.receiverCreditCoins,
        peerUsername: cleanRecipientKey,
        recipientGender: resolvedGender,
        direction: 'sent',
        createdAtLabel: 'Just now',
        timestamp: now,
      };
      const receivedGh: GiftHistoryRecord | null = isSelfRecipient
        ? {
            id: `gh_rx_${now}`,
            giftName: `${gift.name}${qtySuffix}`,
            giftEmoji: gift.emoji,
            giftCategory: gift.category,
            coinCost: split.senderDebitCoins,
            receiverCreditedCoins: split.receiverCreditCoins,
            peerUsername: state.preferences.myUsername,
            recipientGender: resolvedGender,
            direction: 'received',
            createdAtLabel: 'Just now',
            timestamp: now,
          }
        : null;

      setState((prev) => {
        const nextLiveChats = { ...prev.liveChats };
        const nextSupporters = { ...prev.supportersByRoom };
        const nextSessions = prev.liveSessions.map((s) => {
          if (s.id !== liveSessionId) return s;
          const sessionPkCalc = computePkPoints(totalCost, s);
          const updatedPk =
            s.pkBattle && s.pkBattle.isActive && s.pkBattle.status === 'active'
              ? {
                  ...s.pkBattle,
                  hostScore:
                    (pkSide ?? 'host') === 'host'
                      ? s.pkBattle.hostScore + sessionPkCalc.points
                      : s.pkBattle.hostScore,
                  opponentScore:
                    pkSide === 'opponent'
                      ? s.pkBattle.opponentScore + sessionPkCalc.points
                      : s.pkBattle.opponentScore,
                }
              : s.pkBattle;
          return {
            ...s,
            giftGoalCurrent: s.giftGoalCurrent + totalCost,
            pkBattle: updatedPk,
          };
        });

        if (liveSessionId) {
          const multBadge = pkCalc.multiplier > 1 ? ` âš¡${pkCalc.multiplier}Ã— SURGE` : '';
          const pkNote = pkSide
            ? pkSide === 'opponent'
              ? ` [PK Team Cyan${multBadge}]`
              : ` [PK Team Red${multBadge}]`
            : '';
          const chatEntry: LiveChatMessage = {
            id: `lc_${now}`,
            senderName: prev.preferences.myUsername,
            message: `sent ${gift.name}${qtySuffix} (-${split.senderDebitCoins} ðŸª™ â†’ +${split.receiverCreditCoins} ðŸª™)${pkNote}`,
            isGift: true,
            giftEmoji: gift.emoji,
          };
          nextLiveChats[liveSessionId] = [...(nextLiveChats[liveSessionId] ?? []), chatEntry];

          const existingList = nextSupporters[liveSessionId] ?? [];
          const idx = existingList.findIndex((s) => s.username === prev.preferences.myUsername);
          if (idx >= 0) {
            nextSupporters[liveSessionId] = existingList
              .map((s, i) =>
                i === idx
                  ? { ...s, coinsContributed: s.coinsContributed + totalCost, topGiftEmoji: gift.emoji }
                  : s
              )
              .sort((a, b) => b.coinsContributed - a.coinsContributed);
          } else {
            nextSupporters[liveSessionId] = [
              ...existingList,
              {
                username: prev.preferences.myUsername,
                displayName: prev.preferences.myDisplayName,
                coinsContributed: totalCost,
                topGiftEmoji: gift.emoji,
              },
            ].sort((a, b) => b.coinsContributed - a.coinsContributed);
          }
        }

        const existingReceiverAcc = prev.creatorCoinAccounts[cleanRecipientKey];
        const matchedCreator = prev.creators.find(
          (c) => c.username.toLowerCase() === cleanRecipientKey
        );
        const nextCreatorCoinAccounts: Record<string, CreatorCoinAccount> = {
          ...prev.creatorCoinAccounts,
          [cleanRecipientKey]: {
            username: cleanRecipientKey,
            displayName: existingReceiverAcc?.displayName ?? recipientName,
            grossGiftedCoins: (existingReceiverAcc?.grossGiftedCoins ?? 0) + split.senderDebitCoins,
            netEarnedCoins: (existingReceiverAcc?.netEarnedCoins ?? 0) + split.receiverCreditCoins,
            giftsReceivedCount: (existingReceiverAcc?.giftsReceivedCount ?? 0) + qty,
            lastGiftEmoji: gift.emoji,
            lastUpdatedAt: now,
          },
        };

        const gKey = matchedCreator?.genreKey.toLowerCase();

        return {
          ...prev,
          preferences: {
            ...prev.preferences,
            coinBalance: Math.max(0, prev.preferences.coinBalance - split.senderDebitCoins),
            totalSpentCoins: prev.preferences.totalSpentCoins + split.senderDebitCoins,
            creatorEarnedCoins: isSelfRecipient
              ? prev.preferences.creatorEarnedCoins + split.receiverCreditCoins
              : prev.preferences.creatorEarnedCoins,
          },
          creatorCoinAccounts: nextCreatorCoinAccounts,
          creatorAffinity: matchedCreator
            ? {
                ...prev.creatorAffinity,
                [matchedCreator.id]: (prev.creatorAffinity[matchedCreator.id] ?? 0) + 3,
              }
            : prev.creatorAffinity,
          genreAffinity: gKey
            ? { ...prev.genreAffinity, [gKey]: (prev.genreAffinity[gKey] ?? 0) + 1.5 }
            : prev.genreAffinity,
          walletTransactions: [tx, ...prev.walletTransactions],
          giftHistory: receivedGh ? [gh, receivedGh, ...prev.giftHistory] : [gh, ...prev.giftHistory],
          liveSessions: nextSessions,
          liveChats: nextLiveChats,
          supportersByRoom: nextSupporters,
        };
      });
      giftAnimationEngine.enqueue({
        id: now,
        giftId: gift.id,
        category: gift.category,
        rarity: gift.rarity,
        senderUsername: state.preferences.myUsername,
        recipientName,
        recipientUsername: cleanRecipientKey,
        giftName: gift.name,
        giftEmoji: gift.emoji,
        quantity: qty,
        totalCoins: split.senderDebitCoins,
        receiverCreditedCoins: split.receiverCreditCoins,
        platformFeeCoins: split.platformFeeCoins,
        pkMultiplierApplied: liveSessionId && targetSession?.pkBattle?.status === 'active' ? pkCalc.multiplier : undefined,
        isPremium: gift.tier === 'live_premium',
      });
      if (liveSessionId) {
        liveBattleFeed.publishGiftStreak({
          sessionId: liveSessionId,
          senderUsername: state.preferences.myUsername,
          giftEmoji: gift.emoji,
          giftName: gift.name,
          coins: split.senderDebitCoins,
          pointsDelta: pkCalc.points,
          side: pkSide ?? 'host',
          pkMultiplier: pkCalc.multiplier,
          quantity: qty,
        });
      }
      const quotaResult = giftScheduler.recordGiftUsage(
        state.preferences.myUsername,
        split.senderDebitCoins
      );
      if (!quotaResult.shouldNotifyLimitReached) {
        showMessage(
          `-${split.senderDebitCoins} ðŸª™ from your wallet â€¢ +${split.receiverCreditCoins} ðŸª™ to @${cleanRecipientKey}!`
        );
      }
      void syncWallet();
      return true;
    },
    [
      showMessage,
      syncWallet,
      state.creators,
      state.liveSessions,
      state.preferences.coinBalance,
      state.preferences.myUsername,
    ]
  );

  const sendGiftPackage = useCallback(
    async ({
      pkg,
      recipientName,
      recipientUsername,
      recipientGender,
      liveSessionId,
      pkSide,
    }: {
      pkg: ExpenseGiftPackage;
      recipientName: string;
      recipientUsername: string;
      recipientGender?: CreatorGender;
      liveSessionId?: string;
      pkSide?: 'host' | 'opponent';
    }): Promise<boolean> => {
      const quotaCheck = giftScheduler.canSendGiftWithinQuota(
        state.preferences.myUsername,
        pkg.totalCoins
      );
      if (!quotaCheck.allowed) {
        giftScheduler.notifyQuotaBlocked(state.preferences.myUsername, pkg.totalCoins);
        return false;
      }
      if (state.preferences.coinBalance < pkg.totalCoins) {
        showMessage(`Need ${pkg.totalCoins} coins for ${pkg.name} â€” recharge in Wallet`);
        return false;
      }
      const items = pkg.giftIds
        .map((id) => GIFT_CATALOG.find((g) => g.id === id))
        .filter((g): g is GiftItem => Boolean(g));
      if (items.length === 0) return false;
      if (!hasCoreToken()) {
        promptSignIn('Please sign in to send gifts.');
        return false;
      }

      const now = Date.now();
      const resolvedGender =
        recipientGender ?? resolveCreatorGender(recipientUsername, state.creators);
      const genderLabel =
        resolvedGender === 'female' ? 'Female' : resolvedGender === 'male' ? 'Male' : 'Duo';
      const leadEmoji = items[0].emoji;
      const split = computeGiftCoinSplit(pkg.totalCoins);
      const targetSession = liveSessionId
        ? state.liveSessions.find((s) => s.id === liveSessionId)
        : undefined;
      const pkCalc = computePkPoints(pkg.totalCoins, targetSession);
      const cleanRecipientKey = recipientUsername.trim().toLowerCase().replace(/^@/, '');
      const isSelfRecipient =
        cleanRecipientKey === state.preferences.myUsername.trim().toLowerCase();
      const senderBalanceAfter = state.preferences.coinBalance - split.senderDebitCoins;

      const serverRoomId =
        targetSession?.serverRoomId ??
        (targetSession?.isBackendLive && UUID_RE.test(targetSession.id) ? targetSession.id : null);
      try {
        for (const item of items) {
          const serverGiftId = await coreApi.resolveGiftIdByCode(item.id).catch(() => null);
          if (!serverGiftId) throw new Error(`${item.name} is unavailable right now.`);
          const idempotencyKey =
            typeof crypto !== 'undefined' && 'randomUUID' in crypto
              ? crypto.randomUUID()
              : `pkg-${now}-${Math.random().toString(36).slice(2, 10)}`;
          if (serverRoomId) {
            await coreApi.sendLiveGift(serverRoomId, {
              giftId: serverGiftId,
              idempotencyKey,
              battleId: targetSession?.serverBattleId ?? undefined,
              battleSide: pkSide,
            });
          } else {
            await coreApi.sendGift({ recipientId: cleanRecipientKey, giftId: serverGiftId, idempotencyKey });
          }
        }
      } catch (error) {
        showMessage(
          error instanceof Error ? error.message : 'Gift pack could not be sent. Please try again.'
        );
        return false;
      }

      const tx: WalletTransaction = {
        id: `tx_${now}`,
        title: `Sent ${pkg.name} Pack ${leadEmoji}`,
        subtitle: `-${split.senderDebitCoins} ðŸª™ â†’ @${cleanRecipientKey} (+${split.receiverCreditCoins} ðŸª™ â€¢ ${genderLabel} â€¢ ${pkg.expenseBand})`,
        coinDelta: -split.senderDebitCoins,
        amountNpr: null,
        provider: null,
        txType: 'debit',
        status: 'Completed',
        createdAtLabel: 'Just now',
        timestamp: now,
        senderUsername: state.preferences.myUsername,
        receiverUsername: cleanRecipientKey,
        receiverCreditedCoins: split.receiverCreditCoins,
        platformFeeCoins: split.platformFeeCoins,
        senderBalanceAfter,
      };

      const historyEntries: GiftHistoryRecord[] = items.map((item, idx) => {
        const itemSplit = computeGiftCoinSplit(item.coinCost);
        return {
          id: `gh_${now}_${idx}`,
          giftName: item.name,
          giftEmoji: item.emoji,
          giftCategory: item.category,
          coinCost: item.coinCost,
          receiverCreditedCoins: itemSplit.receiverCreditCoins,
          peerUsername: cleanRecipientKey,
          recipientGender: resolvedGender,
          direction: 'sent',
          createdAtLabel: 'Just now',
          timestamp: now + idx,
        };
      });

      setState((prev) => {
        const nextLiveChats = { ...prev.liveChats };
        const nextSupporters = { ...prev.supportersByRoom };
        const nextSessions = prev.liveSessions.map((s) => {
          if (s.id !== liveSessionId) return s;
          const sessionPkCalc = computePkPoints(pkg.totalCoins, s);
          const updatedPk =
            s.pkBattle && s.pkBattle.isActive && s.pkBattle.status === 'active'
              ? {
                  ...s.pkBattle,
                  hostScore:
                    (pkSide ?? 'host') === 'host'
                      ? s.pkBattle.hostScore + sessionPkCalc.points
                      : s.pkBattle.hostScore,
                  opponentScore:
                    pkSide === 'opponent'
                      ? s.pkBattle.opponentScore + sessionPkCalc.points
                      : s.pkBattle.opponentScore,
                }
              : s.pkBattle;
          return {
            ...s,
            giftGoalCurrent: s.giftGoalCurrent + pkg.totalCoins,
            pkBattle: updatedPk,
          };
        });

        if (liveSessionId) {
          const multBadge = pkCalc.multiplier > 1 ? ` âš¡${pkCalc.multiplier}Ã— SURGE` : '';
          const chatEntry: LiveChatMessage = {
            id: `lc_${now}`,
            senderName: prev.preferences.myUsername,
            message: `sent ${pkg.name} Pack (-${split.senderDebitCoins} ðŸª™ â†’ +${split.receiverCreditCoins} ðŸª™)${multBadge}`,
            isGift: true,
            giftEmoji: leadEmoji,
          };
          nextLiveChats[liveSessionId] = [...(nextLiveChats[liveSessionId] ?? []), chatEntry];

          const existingList = nextSupporters[liveSessionId] ?? [];
          const idx = existingList.findIndex((s) => s.username === prev.preferences.myUsername);
          if (idx >= 0) {
            nextSupporters[liveSessionId] = existingList
              .map((s, i) =>
                i === idx
                  ? {
                      ...s,
                      coinsContributed: s.coinsContributed + pkg.totalCoins,
                      topGiftEmoji: leadEmoji,
                    }
                  : s
              )
              .sort((a, b) => b.coinsContributed - a.coinsContributed);
          } else {
            nextSupporters[liveSessionId] = [
              ...existingList,
              {
                username: prev.preferences.myUsername,
                displayName: prev.preferences.myDisplayName,
                coinsContributed: pkg.totalCoins,
                topGiftEmoji: leadEmoji,
              },
            ].sort((a, b) => b.coinsContributed - a.coinsContributed);
          }
        }

        const existingReceiverAcc = prev.creatorCoinAccounts[cleanRecipientKey];
        const matchedCreator = prev.creators.find(
          (c) => c.username.toLowerCase() === cleanRecipientKey
        );
        const nextCreatorCoinAccounts: Record<string, CreatorCoinAccount> = {
          ...prev.creatorCoinAccounts,
          [cleanRecipientKey]: {
            username: cleanRecipientKey,
            displayName: existingReceiverAcc?.displayName ?? recipientName,
            grossGiftedCoins: (existingReceiverAcc?.grossGiftedCoins ?? 0) + split.senderDebitCoins,
            netEarnedCoins: (existingReceiverAcc?.netEarnedCoins ?? 0) + split.receiverCreditCoins,
            giftsReceivedCount: (existingReceiverAcc?.giftsReceivedCount ?? 0) + items.length,
            lastGiftEmoji: leadEmoji,
            lastUpdatedAt: now,
          },
        };
        const gKey = matchedCreator?.genreKey.toLowerCase();

        return {
          ...prev,
          preferences: {
            ...prev.preferences,
            coinBalance: Math.max(0, prev.preferences.coinBalance - split.senderDebitCoins),
            totalSpentCoins: prev.preferences.totalSpentCoins + split.senderDebitCoins,
            creatorEarnedCoins: isSelfRecipient
              ? prev.preferences.creatorEarnedCoins + split.receiverCreditCoins
              : prev.preferences.creatorEarnedCoins,
          },
          creatorCoinAccounts: nextCreatorCoinAccounts,
          creatorAffinity: matchedCreator
            ? {
                ...prev.creatorAffinity,
                [matchedCreator.id]: (prev.creatorAffinity[matchedCreator.id] ?? 0) + 4,
              }
            : prev.creatorAffinity,
          genreAffinity: gKey
            ? { ...prev.genreAffinity, [gKey]: (prev.genreAffinity[gKey] ?? 0) + 2 }
            : prev.genreAffinity,
          walletTransactions: [tx, ...prev.walletTransactions],
          giftHistory: [...historyEntries, ...prev.giftHistory],
          liveSessions: nextSessions,
          liveChats: nextLiveChats,
          supportersByRoom: nextSupporters,
        };
      });

      giftAnimationEngine.enqueue({
        id: now,
        giftId: pkg.id,
        category: pkg.dominantCategory,
        rarity:
          pkg.expenseBand === 'Monthly VIP'
            ? GiftRarity.LEGENDARY
            : pkg.expenseBand === 'Weekly Social'
              ? GiftRarity.EPIC
              : GiftRarity.RARE,
        isPackage: true,
        packageEmojis: items.map((i) => i.emoji),
        senderUsername: state.preferences.myUsername,
        recipientName,
        recipientUsername: cleanRecipientKey,
        giftName: `${pkg.name} (${items.length})`,
        giftEmoji: leadEmoji,
        quantity: 1,
        totalCoins: split.senderDebitCoins,
        receiverCreditedCoins: split.receiverCreditCoins,
        platformFeeCoins: split.platformFeeCoins,
        pkMultiplierApplied: liveSessionId && targetSession?.pkBattle?.status === 'active' ? pkCalc.multiplier : undefined,
        isPremium: pkg.expenseBand !== 'Daily Micro',
      });
      if (liveSessionId) {
        liveBattleFeed.publishGiftStreak({
          sessionId: liveSessionId,
          senderUsername: state.preferences.myUsername,
          giftEmoji: leadEmoji,
          giftName: pkg.name,
          coins: split.senderDebitCoins,
          pointsDelta: pkCalc.points,
          side: pkSide ?? 'host',
          pkMultiplier: pkCalc.multiplier,
          quantity: items.length,
        });
      }
      const quotaResult = giftScheduler.recordGiftUsage(
        state.preferences.myUsername,
        split.senderDebitCoins
      );
      if (!quotaResult.shouldNotifyLimitReached) {
        showMessage(
          `-${split.senderDebitCoins} ðŸª™ from wallet â€¢ +${split.receiverCreditCoins} ðŸª™ to @${cleanRecipientKey}!`
        );
      }
      void syncWallet();
      return true;
    },
    [
      showMessage,
      syncWallet,
      state.creators,
      state.liveSessions,
      state.preferences.coinBalance,
      state.preferences.myUsername,
    ]
  );

  const triggerAutonomousGiftDispatchNow = useCallback(
    (ruleId: string): boolean => {
      const rule = state.autonomousGiftRules.find((r) => r.id === ruleId);
      if (!rule) return false;

      const gift =
        GIFT_CATALOG.find((g) => g.id === rule.giftId) ?? GIFT_CATALOG[0];
      const qty = Math.max(1, Math.min(99, Math.round(rule.quantity)));
      const totalCost = (gift?.coinCost ?? rule.unitCoinCost) * qty;
      const split = computeGiftCoinSplit(totalCost);
      const now = Date.now();
      const todayIso = toIsoDateKey(new Date(now));
      const cleanRecipientKey = rule.recipientUsername
        .trim()
        .toLowerCase()
        .replace(/^@/, '');

      const quotaCheck = giftScheduler.canSendGiftWithinQuota(
        state.preferences.myUsername,
        split.senderDebitCoins
      );
      if (!quotaCheck.allowed) {
        giftScheduler.notifyQuotaBlocked(
          state.preferences.myUsername,
          split.senderDebitCoins
        );
        return false;
      }

      if (
        state.preferences.coinBalance < split.senderDebitCoins ||
        state.preferences.coinBalance - split.senderDebitCoins <
          rule.guardrails.minReserveCoins
      ) {
        const reason =
          state.preferences.coinBalance < split.senderDebitCoins
            ? `Insufficient coins (${state.preferences.coinBalance}/${split.senderDebitCoins})`
            : `Skipped to protect reserve floor (${rule.guardrails.minReserveCoins} ðŸª™)`;
        const skippedLog: AutonomousGiftLogRecord = {
          id: `auto_log_skip_${now}`,
          ruleId: rule.id,
          ruleTitle: rule.title,
          direction: 'dispatched',
          status: 'skipped_guardrail',
          giftName: qty > 1 ? `${rule.giftName} Ã—${qty}` : rule.giftName,
          giftEmoji: rule.giftEmoji,
          giftCategory: rule.giftCategory,
          coinCost: split.senderDebitCoins,
          creatorCreditedCoins: split.receiverCreditCoins,
          platformFeeCoins: split.platformFeeCoins,
          quantity: qty,
          peerUsername: cleanRecipientKey,
          peerDisplayName: rule.recipientName,
          triggerMode: rule.triggerMode,
          scheduledDateKey: todayIso,
          scheduledTimeLocal: rule.sendTimeLocal,
          timestamp: now,
          reason,
          festivalId: rule.festivalId,
        };
        setState((prev) => ({
          ...prev,
          autonomousGiftLogs: [skippedLog, ...prev.autonomousGiftLogs],
        }));
        showMessage(reason);
        return false;
      }

      const qtySuffix = qty > 1 ? ` Ã—${qty}` : '';
      const tx: WalletTransaction = {
        id: `tx_auto_${now}`,
        title: `Auto Gift: ${rule.giftName}${qtySuffix} ${rule.giftEmoji}`,
        subtitle: `${rule.title} â€¢ -${split.senderDebitCoins} ðŸª™ â†’ @${cleanRecipientKey} (+${split.receiverCreditCoins} ðŸª™)`,
        coinDelta: -split.senderDebitCoins,
        amountNpr: null,
        provider: null,
        txType: 'debit',
        status: 'Completed',
        createdAtLabel: 'Just now',
        timestamp: now,
        senderUsername: state.preferences.myUsername,
        receiverUsername: cleanRecipientKey,
        receiverCreditedCoins: split.receiverCreditCoins,
        platformFeeCoins: split.platformFeeCoins,
        senderBalanceAfter: state.preferences.coinBalance - split.senderDebitCoins,
      };
      const gh: GiftHistoryRecord = {
        id: `gh_auto_${now}`,
        giftName: `${rule.giftName}${qtySuffix}`,
        giftEmoji: rule.giftEmoji,
        giftCategory: rule.giftCategory,
        coinCost: split.senderDebitCoins,
        receiverCreditedCoins: split.receiverCreditCoins,
        peerUsername: cleanRecipientKey,
        recipientGender: rule.recipientGender,
        direction: 'sent',
        createdAtLabel: 'Autonomous',
        timestamp: now,
      };
      const logEntry: AutonomousGiftLogRecord = {
        id: `auto_log_${now}`,
        ruleId: rule.id,
        ruleTitle: rule.title,
        direction: 'dispatched',
        status: 'processed',
        giftName: `${rule.giftName}${qtySuffix}`,
        giftEmoji: rule.giftEmoji,
        giftCategory: rule.giftCategory,
        coinCost: split.senderDebitCoins,
        creatorCreditedCoins: split.receiverCreditCoins,
        platformFeeCoins: split.platformFeeCoins,
        quantity: qty,
        peerUsername: cleanRecipientKey,
        peerDisplayName: rule.recipientName,
        triggerMode: rule.triggerMode,
        scheduledDateKey: todayIso,
        scheduledTimeLocal: rule.sendTimeLocal,
        timestamp: now,
        reason: 'Autonomous gift rule processed and delivered.',
        festivalId: rule.festivalId,
      };

      setState((prev) => {
        const existingReceiverAcc = prev.creatorCoinAccounts[cleanRecipientKey];
        const nextCreatorCoinAccounts: Record<string, CreatorCoinAccount> = {
          ...prev.creatorCoinAccounts,
          [cleanRecipientKey]: {
            username: cleanRecipientKey,
            displayName: existingReceiverAcc?.displayName ?? rule.recipientName,
            grossGiftedCoins:
              (existingReceiverAcc?.grossGiftedCoins ?? 0) + split.senderDebitCoins,
            netEarnedCoins:
              (existingReceiverAcc?.netEarnedCoins ?? 0) + split.receiverCreditCoins,
            giftsReceivedCount: (existingReceiverAcc?.giftsReceivedCount ?? 0) + qty,
            lastGiftEmoji: rule.giftEmoji,
            lastUpdatedAt: now,
          },
        };

        const nextRules = prev.autonomousGiftRules.map((r) => {
          if (r.id !== rule.id) return r;
          const nextStatus = r.recurrence === 'once' ? ('completed' as const) : r.status;
          const nextDate =
            r.recurrence === 'once'
              ? r.nextTriggerDateIso
              : resolveNextTriggerDateIso(
                  {
                    triggerMode: r.triggerMode,
                    recurrence: r.recurrence,
                    targetDateIso: r.targetDateIso,
                    bsMonthIndex: r.bsMonthIndex,
                    bsDay: r.bsDay,
                    festivalId: r.festivalId,
                    lastExecutedDateKey: todayIso,
                  },
                  new Date(now)
                );
          return {
            ...r,
            status: nextStatus,
            nextTriggerDateIso: nextDate,
            lastExecutedDateKey: todayIso,
            lastExecutedAt: now,
            executionCount: r.executionCount + 1,
            totalCoinsSpent: r.totalCoinsSpent + split.senderDebitCoins,
            updatedAt: now,
          };
        });

        return {
          ...prev,
          preferences: {
            ...prev.preferences,
            coinBalance: Math.max(
              0,
              prev.preferences.coinBalance - split.senderDebitCoins
            ),
            totalSpentCoins:
              prev.preferences.totalSpentCoins + split.senderDebitCoins,
          },
          creatorCoinAccounts: nextCreatorCoinAccounts,
          walletTransactions: [tx, ...prev.walletTransactions],
          giftHistory: [gh, ...prev.giftHistory],
          autonomousGiftRules: nextRules,
          autonomousGiftLogs: [logEntry, ...prev.autonomousGiftLogs],
        };
      });

      if (gift) {
        if (rule.festivalId) {
          giftAnimationEngine.enqueueFestiveGift({
            id: now,
            giftId: gift.id,
            category: gift.category,
            rarity: gift.rarity,
            senderUsername: state.preferences.myUsername,
            recipientName: rule.recipientName,
            recipientUsername: cleanRecipientKey,
            giftName: gift.name,
            giftEmoji: gift.emoji,
            quantity: qty,
            totalCoins: split.senderDebitCoins,
            receiverCreditedCoins: split.receiverCreditCoins,
            platformFeeCoins: split.platformFeeCoins,
            isPremium: gift.tier === 'live_premium',
            festiveEventId: rule.festivalId,
            festiveEventName: rule.title,
          });
        } else {
          giftAnimationEngine.enqueue({
            id: now,
            giftId: gift.id,
            category: gift.category,
            rarity: gift.rarity,
            senderUsername: state.preferences.myUsername,
            recipientName: rule.recipientName,
            recipientUsername: cleanRecipientKey,
            giftName: gift.name,
            giftEmoji: gift.emoji,
            quantity: qty,
            totalCoins: split.senderDebitCoins,
            receiverCreditedCoins: split.receiverCreditCoins,
            platformFeeCoins: split.platformFeeCoins,
            isPremium: gift.tier === 'live_premium',
          });
        }
      }

      if (rule.festivalId) {
        festivalRitualEngine.triggerDeliverySoundscape(
          rule.festivalId,
          state.preferences.soundEffectsEnabled
        );
      }

      setLatestAutonomousGiftSend({
        id: now + Math.floor(Math.random() * 1000) + 1,
        giftId: rule.giftId,
        giftName: rule.giftName,
        giftEmoji: rule.giftEmoji,
        quantity: qty,
        totalCoins: split.senderDebitCoins,
        recipientUsername: cleanRecipientKey,
        recipientName: rule.recipientName,
        ruleTitle: rule.title,
        festivalId: rule.festivalId,
      });

      const quotaResult = giftScheduler.recordGiftUsage(
        state.preferences.myUsername,
        split.senderDebitCoins
      );
      if (!quotaResult.shouldNotifyLimitReached) {
        showMessage(
          `Autonomous gift ${rule.giftEmoji} ${rule.giftName}${qtySuffix} dispatched to @${cleanRecipientKey}!`
        );
      }
      return true;
    },
    [
      showMessage,
      state.autonomousGiftRules,
      state.preferences.coinBalance,
      state.preferences.myUsername,
    ]
  );

  const toggleAutonomousRuleStatus = useCallback(
    (ruleId: string) => {
      setState((prev) => ({
        ...prev,
        autonomousGiftRules: prev.autonomousGiftRules.map((r) => {
          if (r.id !== ruleId || r.status === 'completed') return r;
          const nextStatus = r.status === 'active' ? ('paused' as const) : ('active' as const);
          return { ...r, status: nextStatus, updatedAt: Date.now() };
        }),
      }));
      showMessage('Autonomous gift schedule updated');
    },
    [showMessage]
  );

  const scheduleBatchGifts = useCallback(
    (params: {
      title: string;
      creatorIds: string[];
      gift: GiftItem;
      quantity: number;
      recurrence: 'weekly' | 'monthly' | 'yearly';
      startDateIso: string;
      sendTimeLocal: string;
      note?: string;
      triggerMode?: AutonomousGiftRule['triggerMode'];
    }): { ok: boolean; count: number; totalCoinsPerCycle: number } => {
      const selectedCreators = state.creators.filter((c) =>
        params.creatorIds.includes(c.id)
      );
      if (selectedCreators.length === 0) {
        showMessage('Select at least one creator to schedule gifts');
        return { ok: false, count: 0, totalCoinsPerCycle: 0 };
      }

      const plan = giftScheduler.buildBatchGiftRules({
        title: params.title,
        creators: selectedCreators,
        gift: params.gift,
        quantity: params.quantity,
        recurrence: params.recurrence,
        startDateIso: params.startDateIso,
        sendTimeLocal: params.sendTimeLocal,
        myUsername: state.preferences.myUsername,
        note: params.note,
        triggerMode: params.triggerMode,
      });

      if (plan.rules.length === 0) {
        showMessage('No eligible recipients in selection');
        return { ok: false, count: 0, totalCoinsPerCycle: 0 };
      }

      setState((prev) => ({
        ...prev,
        autonomousGiftRules: [...plan.rules, ...prev.autonomousGiftRules],
      }));

      const quotaStatus = giftScheduler.getDailyQuotaStatus(state.preferences.myUsername);
      const quotaWarn =
        plan.totalCoinsPerCycle > quotaStatus.dailyLimitCoins
          ? ` (heads up: ${plan.totalCoinsPerCycle} ðŸª™/cycle exceeds daily quota ${quotaStatus.dailyLimitCoins} ðŸª™)`
          : '';
      showMessage(
        `Scheduled ${plan.batchLabel} for ${plan.creatorCount} creator${plan.creatorCount > 1 ? 's' : ''} (${plan.totalCoinsPerCycle.toLocaleString()} ðŸª™/cycle)${quotaWarn}`
      );
      return {
        ok: true,
        count: plan.creatorCount,
        totalCoinsPerCycle: plan.totalCoinsPerCycle,
      };
    },
    [showMessage, state.creators, state.preferences.myUsername]
  );

  const toggleBatchGroupStatus = useCallback(
    (batchId: string) => {
      setState((prev) => {
        const matching = prev.autonomousGiftRules.filter(
          (r) => (r.batchId || `single_${r.id}`) === batchId
        );
        const anyActive = matching.some((r) => r.status === 'active');
        const nextStatus = anyActive ? ('paused' as const) : ('active' as const);
        return {
          ...prev,
          autonomousGiftRules: prev.autonomousGiftRules.map((r) =>
            (r.batchId || `single_${r.id}`) === batchId && r.status !== 'completed'
              ? { ...r, status: nextStatus, updatedAt: Date.now() }
              : r
          ),
        };
      });
      showMessage('Batch gifting schedule updated');
    },
    [showMessage]
  );

  const dispatchBatchGroupNow = useCallback(
    (batchId: string): number => {
      const groupRules = state.autonomousGiftRules.filter(
        (r) =>
          (r.batchId || `single_${r.id}`) === batchId && r.status === 'active'
      );
      let dispatchedCount = 0;
      for (const r of groupRules) {
        const ok = triggerAutonomousGiftDispatchNow(r.id);
        if (!ok) break;
        dispatchedCount += 1;
      }
      if (dispatchedCount > 1) {
        showMessage(`Batch dispatched ${dispatchedCount} autonomous gifts!`);
      }
      return dispatchedCount;
    },
    [showMessage, state.autonomousGiftRules, triggerAutonomousGiftDispatchNow]
  );

  const armFestivalAutoGift = useCallback(
    (
      festival: UpcomingNepaliFestival,
      creator?: CreatorProfile,
      customGift?: GiftItem,
      sendTimeLocal?: string
    ): { ok: boolean; alreadyArmed: boolean; ruleId: string; ruleTitle: string } => {
      const targetGift =
        customGift ??
        GIFT_CATALOG.find((g) => g.id === festival.recommendedGiftId) ??
        GIFT_CATALOG[0];
      const targetCreator =
        creator ??
        state.creators.find((c) => !c.isBlocked && c.isFollowing) ??
        state.creators[0];

      if (!targetCreator || !targetGift) {
        return { ok: false, alreadyArmed: false, ruleId: '', ruleTitle: '' };
      }

      const existing = state.autonomousGiftRules.find(
        (r) =>
          r.status === 'active' &&
          r.triggerMode === 'bs_festival' &&
          r.festivalId === festival.id &&
          r.giftId === targetGift.id &&
          r.recipientUsername.toLowerCase() === targetCreator.username.toLowerCase()
      );
      if (existing) {
        showMessage(
          `Already armed: ${targetGift.emoji} ${targetGift.name} for ${festival.nameEn.split(' (')[0]} (${existing.nextTriggerDateIso})`
        );
        return {
          ok: true,
          alreadyArmed: true,
          ruleId: existing.id,
          ruleTitle: existing.title,
        };
      }

      const curation = giftScheduler.getCurationForFestival(festival.id);
      const cronParts = (curation?.cronExpression ?? '30 8 * * *').split(' ');
      const defaultTime = `${String(Number(cronParts[1] ?? 8)).padStart(2, '0')}:${String(Number(cronParts[0] ?? 30)).padStart(2, '0')}`;
      const baseInput = buildFestivalAutoRuleInput(
        festival,
        targetGift,
        targetCreator,
        sendTimeLocal ?? defaultTime
      );
      const now = Date.now();
      const newRule: AutonomousGiftRule = {
        ...baseInput,
        id: `auto_rule_fest_${festival.id}_${now}`,
        nextTriggerDateIso: baseInput.targetDateIso,
        lastExecutedDateKey: null,
        lastExecutedAt: null,
        executionCount: 0,
        totalCoinsSpent: 0,
        createdAt: now,
        updatedAt: now,
      };

      setState((prev) => {
        const nextRules = [newRule, ...prev.autonomousGiftRules];
        syncAutonomousRulesToServer(nextRules).catch(() => {});
        return {
          ...prev,
          autonomousGiftRules: nextRules,
        };
      });

      const shortFest = festival.nameEn.split(' (')[0];
      showMessage(
        `Armed ${targetGift.emoji} ${targetGift.name} for ${shortFest} (${newRule.nextTriggerDateIso}) â†’ @${targetCreator.username}`
      );
      return {
        ok: true,
        alreadyArmed: false,
        ruleId: newRule.id,
        ruleTitle: newRule.title,
      };
    },
    [showMessage, state.autonomousGiftRules, state.creators]
  );

  const scheduleFestiveBundleStaggered = useCallback(
    (
      bundleId: string,
      creator?: CreatorProfile
    ): { ok: boolean; stepsCount: number; totalCoins: number; bundleName: string } => {
      const targetCreator =
        creator ??
        state.creators.find((c) => !c.isBlocked && c.isFollowing) ??
        state.creators[0];
      if (!targetCreator) {
        return { ok: false, stepsCount: 0, totalCoins: 0, bundleName: '' };
      }

      const built = festivalGiftEngine.buildStaggeredBundleRuleInputs(
        bundleId,
        targetCreator,
        new Date()
      );
      if (!built || built.rules.length === 0) {
        return { ok: false, stepsCount: 0, totalCoins: 0, bundleName: '' };
      }

      const now = Date.now();
      const newRules: AutonomousGiftRule[] = built.rules.map((input, idx) => ({
        ...input,
        id: `auto_rule_pack_${built.bundle.id}_${now}_${idx}`,
        nextTriggerDateIso: input.targetDateIso,
        lastExecutedDateKey: null,
        lastExecutedAt: null,
        executionCount: 0,
        totalCoinsSpent: 0,
        createdAt: now + idx,
        updatedAt: now + idx,
      }));

      setState((prev) => {
        const nextRules = [...newRules, ...prev.autonomousGiftRules];
        syncAutonomousRulesToServer(nextRules).catch(() => {});
        return {
          ...prev,
          autonomousGiftRules: nextRules,
        };
      });

      showMessage(
        `Scheduled ${built.bundle.nameEn} (${newRules.length} staggered gifts) â†’ @${targetCreator.username}`
      );
      return {
        ok: true,
        stepsCount: newRules.length,
        totalCoins: built.totalCoins,
        bundleName: built.bundle.nameEn,
      };
    },
    [showMessage, state.creators]
  );

  const evaluateDueAutonomousRulesForDate = useCallback(
    (
      evalDate: Date = new Date(),
      options?: { ignoreTimeWindow?: boolean; festivalIdFilter?: string }
    ): number => {
      const dateKey = toIsoDateKey(evalDate);
      const blockedSet = new Set(
        state.creators
          .filter((c) => c.isBlocked)
          .map((c) => c.username.trim().toLowerCase())
      );
      const executedKeys = new Set<string>(autoDispatchedKeysRef.current);
      for (const log of state.autonomousGiftLogs) {
        if (log.ruleId && log.status === 'processed') {
          executedKeys.add(`${log.ruleId}:${log.scheduledDateKey}`);
        }
      }
      for (const r of state.autonomousGiftRules) {
        if (r.lastExecutedDateKey) {
          executedKeys.add(`${r.id}:${r.lastExecutedDateKey}`);
        }
      }

      const todayAutoSpentCoins = computeDailyAutoSpentCoins(
        state.autonomousGiftLogs.map((l) => ({
          id: l.id,
          ruleId: l.ruleId ?? l.id,
          ruleTitle: l.ruleTitle,
          giftId: '',
          giftName: l.giftName,
          giftEmoji: l.giftEmoji,
          quantity: l.quantity,
          coinsDebited: l.coinCost,
          creatorCreditedCoins: l.creatorCreditedCoins,
          platformFeeCoins: l.platformFeeCoins,
          recipientUsername: l.peerUsername,
          scheduledDateKey: l.scheduledDateKey,
          executedAt: l.timestamp,
          status:
            l.status === 'processed'
              ? 'executed'
              : l.status === 'failed'
                ? 'failed'
                : 'skipped_guardrail',
          reason: l.reason ?? '',
          idempotencyKey: `${l.ruleId ?? l.id}:${l.scheduledDateKey}`,
        })),
        dateKey
      );

      let runningBalance = state.preferences.coinBalance;
      let runningSpent = todayAutoSpentCoins;
      let dispatched = 0;

      for (const rule of state.autonomousGiftRules) {
        if (options?.festivalIdFilter && rule.festivalId !== options.festivalIdFilter) {
          continue;
        }
        const evaluation = evaluateAutonomousRuleForDate(rule, {
          now: evalDate,
          coinBalance: runningBalance,
          todayAutoSpentCoins: runningSpent,
          myUsername: state.preferences.myUsername,
          blockedCreatorUsernames: blockedSet,
          executedIdempotencyKeys: executedKeys,
          ignoreTimeWindow: options?.ignoreTimeWindow ?? false,
        });

        if (evaluation.shouldExecute) {
          if (autoDispatchedKeysRef.current.has(evaluation.idempotencyKey)) {
            continue;
          }
          autoDispatchedKeysRef.current.add(evaluation.idempotencyKey);
          const ok = triggerAutonomousGiftDispatchNow(rule.id);
          if (ok) {
            runningBalance = Math.max(0, runningBalance - evaluation.grossCoins);
            runningSpent += evaluation.grossCoins;
            dispatched += 1;
          }
        }
      }

      return dispatched;
    },
    [
      state.autonomousGiftLogs,
      state.autonomousGiftRules,
      state.creators,
      state.preferences.coinBalance,
      state.preferences.myUsername,
      triggerAutonomousGiftDispatchNow,
    ]
  );

  const simulateFestivalDateDispatch = useCallback(
    (festival: UpcomingNepaliFestival): number => {
      const targetIso = findNextAdDateForBsDay(
        festival.bsMonthIndex,
        festival.bsDay,
        new Date(),
        true
      );
      const simDate = parseIsoDateLocal(targetIso);

      // Check if an active rule for this festival already exists; if not, arm one cleanly
      const hasRule = state.autonomousGiftRules.some(
        (r) => r.status === 'active' && r.festivalId === festival.id
      );
      if (!hasRule) {
        const armed = armFestivalAutoGift(festival);
        if (armed.ok && armed.ruleId) {
          // Dispatch immediately on next tick or fall through with direct trigger for instant preview
          return triggerAutonomousGiftDispatchNow(armed.ruleId) ? 1 : 0;
        }
      }

      const count = evaluateDueAutonomousRulesForDate(simDate, {
        ignoreTimeWindow: true,
        festivalIdFilter: festival.id,
      });

      if (count === 0) {
        // Re-trigger the matching active festival rule for visual date-test demonstration
        const matchingRule = state.autonomousGiftRules.find(
          (r) => r.status === 'active' && r.festivalId === festival.id
        );
        if (matchingRule && triggerAutonomousGiftDispatchNow(matchingRule.id)) {
          return 1;
        }
      }
      return count;
    },
    [
      armFestivalAutoGift,
      evaluateDueAutonomousRulesForDate,
      state.autonomousGiftRules,
      triggerAutonomousGiftDispatchNow,
    ]
  );

  // Automatic Date-Based Autonomous Gift Scheduler (runs on mount + every 60s)
  useEffect(() => {
    const initialTimer = window.setTimeout(() => {
      evaluateDueAutonomousRulesForDate(new Date());
    }, 1200);
    const intervalId = window.setInterval(() => {
      evaluateDueAutonomousRulesForDate(new Date());
    }, 60_000);
    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalId);
    };
  }, [evaluateDueAutonomousRulesForDate]);

  const getLiveChat = useCallback(
    (sessionId: string): LiveChatMessage[] => state.liveChats[sessionId] ?? INITIAL_LIVE_CHAT,
    [state.liveChats]
  );

  const getSupporters = useCallback(
    (sessionId: string): SupporterEntry[] => state.supportersByRoom[sessionId] ?? INITIAL_SUPPORTERS,
    [state.supportersByRoom]
  );

  const sendLiveChat = useCallback((sessionId: string, text: string) => {
    if (!hasCoreToken()) {
      promptSignIn('Please sign in to chat in live rooms.');
      return;
    }
    const clean = text.trim();
    if (!clean) return;
    if (sessionId.startsWith('room_')) {
      // Server-backed room: post to the live-chat endpoint; the message comes
      // back through syncLiveChats (socket 'livechat' or 20s poll).
      void platformApi
        .sendLiveChatMessage(sessionId, {
          senderName: state.preferences.myDisplayName,
          senderUsername: state.preferences.myUsername,
          text: clean,
        })
        .catch(() => {});
      return;
    }
    setState((prev) => {
      const msg: LiveChatMessage = {
        id: `lc_${Date.now()}`,
        senderName: prev.preferences.myUsername,
        message: clean,
      };
      return {
        ...prev,
        liveChats: {
          ...prev.liveChats,
          [sessionId]: [...(prev.liveChats[sessionId] ?? INITIAL_LIVE_CHAT), msg],
        },
      };
    });
  }, [state.preferences.myDisplayName, state.preferences.myUsername]);

  const startLiveBroadcast = useCallback(
    ({
      title,
      category,
      giftGoalTarget,
      genreKey,
      templateId,
      filterPreset,
      maxParticipants,
      pinnedNotice,
      startWithPk,
    }: {
      title: string;
      category: string;
      giftGoalTarget: number;
      genreKey?: string;
      templateId?: string;
      filterPreset?: string;
      maxParticipants?: number;
      pinnedNotice?: string | null;
      startWithPk?: boolean;
    }): LiveSession => {
      const now = Date.now();
      const id = `live_host_${now}`;
      const defaultOpponent = state.creators.find((c) => !c.isBlocked) ?? SEED_CREATORS[0];
      const initialPk: LivePkBattle | null = startWithPk
        ? {
            isActive: true,
            status: 'active',
            opponentId: defaultOpponent.id,
            opponentName: defaultOpponent.displayName,
            opponentUsername: defaultOpponent.username,
            opponentVerified: defaultOpponent.verified,
            opponentGenreKey: defaultOpponent.genreKey,
            hostScore: 0,
            opponentScore: 0,
            remainingSec: PK_RULES.DEFAULT_DURATION_SEC,
            durationSec: PK_RULES.DEFAULT_DURATION_SEC,
            roundNumber: 1,
            winnerSide: null,
            surgeWindowSec: PK_RULES.SURGE_WINDOW_SEC,
            surgeMultiplier: PK_RULES.SURGE_MULTIPLIER,
            hostWinStreak: 0,
          }
        : null;

      const resolvedMaxSeats = Math.min(MAX_STAGE_SEATS, Math.max(2, maxParticipants ?? MAX_STAGE_SEATS));

      const newSession: LiveSession = {
        id,
        hostId: MY_USER_ID,
        hostName: state.preferences.myDisplayName,
        hostUsername: state.preferences.myUsername,
        hostVerified: false,
        title: title.trim() || `${state.preferences.myDisplayName}'s LIVE Studio`,
        category,
        viewerCount: 24,
        giftGoalCurrent: 0,
        giftGoalTarget: giftGoalTarget || 2000,
        isScheduled: false,
        genreKey: genreKey || category.toLowerCase(),
        streamKey: id,
        isBackendLive: true,
        maxParticipants: resolvedMaxSeats,
        participants: [
          {
            userId: MY_USER_ID,
            username: state.preferences.myUsername,
            displayName: state.preferences.myDisplayName,
            role: 'HOST',
            micMuted: false,
            cameraOff: false,
            seatIndex: 0,
            isLocal: true,
          },
        ],
        publishReady: true,
        templateId: templateId ?? 'tpl_acoustic',
        filterPreset: filterPreset ?? 'Original',
        pinnedNotice: pinnedNotice ?? null,
        hostMicMuted: false,
        slowChatMode: false,
        stageRules: { ...DEFAULT_STAGE_RULES, pkLockedSeats: Boolean(startWithPk) },
        pendingRequests: [],
        pkBattle: initialPk,
        activePoll: null,
      };
      setState((prev) => ({
        ...prev,
        liveSessions: [newSession, ...prev.liveSessions],
        liveChats: {
          ...prev.liveChats,
          [id]: [
            {
              id: `lc_${now}`,
              senderName: 'AVYRA_studio',
              message: startWithPk
                ? `Studio Room LIVE + PK Battle vs @${defaultOpponent.username} started! âš¡`
                : `Studio Room is LIVE with ${resolvedMaxSeats}-seat stage! Say namaste ðŸ‘‹`,
            },
          ],
        },
        supportersByRoom: {
          ...prev.supportersByRoom,
          [id]: [],
        },
      }));
      showMessage(startWithPk ? 'You are LIVE in PK Battle Arena!' : 'Studio Room is LIVE now!');

      // Register a server-side live room so the broadcast can be published via
      // WHIP/WHEP/HLS through MediaMTX. Fire-and-forget: local live still works
      // if the API is unreachable.
      void platformApi
        .createLiveRoom({
          hostId: MY_USER_ID,
          hostUsername: state.preferences.myUsername,
          hostDisplayName: state.preferences.myDisplayName,
          followersCount: 0,
          accountStatus: 'active',
          title: newSession.title,
          category,
          captureProvider: 'browser_camera',
          giftGoalTarget,
          maxParticipants: resolvedMaxSeats as 1 | 2 | 4 | 6 | 9 | 16,
        })
        .then((res) => {
          setState((prev) => ({
            ...prev,
            liveSessions: prev.liveSessions.map((s) =>
              s.id === id
                ? { ...s, whipUrl: res.ingestCredentials.whipPublishUrl, serverRoomId: res.room?.id ?? null }
                : s
            ),
          }));
        })
        .catch(() => {});

      return newSession;
    },
    [showMessage, state.creators, state.preferences.myDisplayName, state.preferences.myUsername]
  );

  const syncServerLiveRooms = useCallback(async (): Promise<number> => {
    try {
      const res = await platformApi.listLiveRooms();
      const mapped = (res.rooms ?? [])
        .filter((r) => r.state === 'LIVE' || r.state === 'SCHEDULED' || r.state === 'CREATED')
        .map(mapServerRoomToLiveSession);
      setState((prev) => ({
        ...prev,
        liveSessions: [
          ...prev.liveSessions.filter((s) => !s.id.startsWith('room_')),
          ...mapped,
        ],
      }));
      serverSyncedRoomIds.clear();
      mapped.forEach((s) => serverSyncedRoomIds.add(s.id));
      return mapped.length;
    } catch {
      return 0;
    }
  }, []);

  const syncPostsFromServer = useCallback(async (): Promise<number> => {
    try {
      const res = await coreApi.posts({ limit: 50 });
      const mapped = (res.posts ?? []).map(mapCorePostToVideoPost);

      const srvPostIds = mapped.map((p) => p.id).filter((id) => id.startsWith('srv_post_')).slice(0, 20);
      const commentResults = await Promise.all(
        srvPostIds.map(async (pid) => {
          try {
            const r = await coreApi.comments(pid.slice(9));
            return { postId: pid, comments: r.comments ?? [] };
          } catch {
            return { postId: pid, comments: [] };
          }
        })
      );
      const mappedComments = commentResults.flatMap(({ postId, comments }) =>
        comments.map((c) => mapCoreCommentToPostComment(c, postId))
      );

      setState((prev) => ({
        ...prev,
        posts: [...prev.posts.filter((p) => !(p.id.startsWith('srv_post_') && !p.isDraft)), ...mapped],
        comments: [
          ...prev.comments.filter((c) => !c.postId.startsWith('srv_post_')),
          ...mappedComments,
        ],
      }));
      serverSyncedPostIds.clear();
      mapped.forEach((p) => serverSyncedPostIds.add(p.id));
      return mapped.length;
    } catch {
      return 0;
    }
  }, []);

  const loadPostById = useCallback(
    async (postId: string): Promise<boolean> => {
      const normalized = String(postId ?? '').replace(/^srv_post_/, '');
      if (!SERVER_PUBLIC_ID_RE.test(normalized)) return false;
      const targetId = `srv_post_${normalized}`;
      if (state.posts.some((p) => p.id === targetId)) return true;
      try {
        const { post } = await coreApi.getPost(normalized);
        const mapped = mapCorePostToVideoPost(post);
        setState((prev) =>
          prev.posts.some((p) => p.id === mapped.id)
            ? prev
            : { ...prev, posts: [mapped, ...prev.posts] }
        );
        return true;
      } catch {
        return false;
      }
    },
    [state.posts]
  );

  const syncDraftsFromServer = useCallback(async (): Promise<number> => {    try {
      const res = await coreApi.drafts();
      const prefs = state.preferences;
      const mapped = res.drafts.map((d) =>
        mapCoreDraftToVideoPost(d, {
          serverUserId: prefs.serverUserId,
          myUsername: prefs.myUsername,
          myDisplayName: prefs.myDisplayName,
        })
      );
      setState((prev) => ({
        ...prev,
        posts: [...prev.posts.filter((p) => !(p.isDraft && p.id.startsWith('srv_post_'))), ...mapped],
      }));
      return mapped.length;
    } catch {
      return 0;
    }
  }, [state.preferences]);

  const syncNotifications = useCallback(async (): Promise<number> => {
    try {
      const res = await coreApi.notifications();
      const mapped = (res.notifications ?? []).map(mapCoreNotificationToItem);
      // Signed-in users see only real server notifications; seeded demo rows
      // must never mix into the live alerts list.
      setState((prev) => ({
        ...prev,
        notifications: mapped.sort((a, b) => b.createdAt - a.createdAt).slice(0, 60),
      }));
      serverSyncedNotificationIds.clear();
      mapped.forEach((n) => serverSyncedNotificationIds.add(n.id));
      return mapped.length;
    } catch {
      return 0;
    }
  }, []);

  const restoreSession = useCallback(async () => {
    try {
      const res = await coreApi.me();
      const u = res.user;
      const w = res.wallet as { coinBalance?: number; lifetimeSpent?: number; lifetimeEarned?: number } | undefined;
      const privacy = res.privacy;
      cachedServerUserId = u.id;
      setState((prev) => {
        const cleaned = purgeDemoContent(prev);
        return {
          ...cleaned,
          preferences: {
            ...cleaned.preferences,
          isLoggedIn: true,
          isGuest: false,
          authEmail: u.email,
          myDisplayName: u.displayName || prev.preferences.myDisplayName,
          myUsername: u.username || prev.preferences.myUsername,
          myBio: u.bio || prev.preferences.myBio,
          myLocation: u.location || prev.preferences.myLocation,
          myFacebookUrl: u.facebookUrl || prev.preferences.myFacebookUrl,
          myYoutubeUrl: u.youtubeUrl || prev.preferences.myYoutubeUrl,
          myWebsiteUrl: u.websiteUrl || prev.preferences.myWebsiteUrl,
          myAvatarUrl: u.avatarUrl ?? prev.preferences.myAvatarUrl ?? null,
          serverUserId: u.id,
          serverFollowersCount: u.followersCount,
          serverFollowingCount: u.followingCount,
          coinBalance: w?.coinBalance ?? prev.preferences.coinBalance,
          totalSpentCoins: w?.lifetimeSpent ?? prev.preferences.totalSpentCoins,
          creatorEarnedCoins: w?.lifetimeEarned ?? prev.preferences.creatorEarnedCoins,
          privateAccount: privacy?.privateAccount ?? prev.preferences.privateAccount,
          allowComments: privacy?.allowComments ?? prev.preferences.allowComments,
          showActivityStatus: privacy?.showActivityStatus ?? prev.preferences.showActivityStatus,
          accountStatus: u.accountStatus === 'deactivated' ? 'deactivated_temp' : 'active',
          },
        };
      });
    } catch (err) {
      // Only a confirmed 401 (after refresh) ends the session; a transient
      // network failure must not silently wipe the token mid-session.
      if (err instanceof ApiError && err.status === 401) {
        clearCoreAuth();
        setState((prev) => ({
          ...prev,
          preferences: { ...prev.preferences, isLoggedIn: false, isGuest: true },
        }));
      }
    }
  }, []);

  const syncInbox = useCallback(async (): Promise<number> => {
    try {
      if (!cachedServerUserId) {
        const me = await coreApi.me().catch(() => null);
        cachedServerUserId = me?.user.id ?? null;
      }
      const res = await coreApi.conversations();
      const convs = res.conversations ?? [];
      const mappedConvs = convs.map(mapCoreConversationToItem);

      const messageLists = await Promise.all(
        convs.map((c) => coreApi.messages(c.id).catch(() => ({ messages: [] })))
      );
      const mappedMessages = messageLists.flatMap((r) =>
        (r.messages ?? []).slice(-50).map(mapCoreMessageToChat)
      );

      setState((prev) => ({
        ...prev,
        conversations: [
          ...prev.conversations.filter((c) => !c.id.startsWith('srv_conv_')),
          ...mappedConvs,
        ].sort((a, b) => b.updatedAt - a.updatedAt),
        chatMessages: [
          ...prev.chatMessages.filter((m) => !m.conversationId.startsWith('srv_conv_')),
          ...mappedMessages,
        ],
      }));
      serverSyncedConversationIds.clear();
      mappedConvs.forEach((c) => serverSyncedConversationIds.add(c.id));
      return mappedConvs.length;
    } catch {
      return 0;
    }
  }, []);

  const syncCreators = useCallback(async (): Promise<number> => {
    try {
      const res = await coreApi.directory();
      const mapped = (res.users ?? []).map(mapCoreUserToCreator);
      setState((prev) => ({
        ...prev,
        creators: [...prev.creators.filter((c) => !c.id.startsWith('usr_')), ...mapped],
      }));
      serverSyncedCreatorIds.clear();
      mapped.forEach((c) => serverSyncedCreatorIds.add(c.id));
      return mapped.length;
    } catch {
      return 0;
    }
  }, []);

  const syncBattles = useCallback(async (): Promise<number> => {
    try {
      const res = await platformApi.listBattles();
      const battles = (res.battles ?? []).filter(
        (b) => b.state === 'ACTIVE' || b.state === 'COMPLETED' || b.state === 'INVITATION_PENDING'
      );
      if (!battles.length) return 0;
      setState((prev) => ({
        ...prev,
        liveSessions: prev.liveSessions.map((s) => {
          const battle = battles.find(
            (b) => b.challenger.roomId === s.id || b.defender.roomId === s.id
          );
          if (!battle) {
            return s.serverBattleId ? { ...s, serverBattleId: null } : s;
          }
          const isChallenger = battle.challenger.roomId === s.id;
          const meSide = isChallenger ? battle.challenger : battle.defender;
          const oppSide = isChallenger ? battle.defender : battle.challenger;
          const active = battle.state === 'ACTIVE' || battle.state === 'INVITATION_PENDING';
          const endsAt =
            battle.endsAtMs ??
            (battle.startedAtMs ? battle.startedAtMs + battle.durationSec * 1000 : null);
          const remainingSec = endsAt
            ? Math.max(0, Math.ceil((endsAt - Date.now()) / 1000))
            : battle.durationSec;
          const winnerSide =
            battle.winnerSide === 'DRAW'
              ? ('draw' as const)
              : battle.winnerSide === 'A'
                ? (isChallenger ? ('host' as const) : ('opponent' as const))
                : battle.winnerSide === 'B'
                  ? (isChallenger ? ('opponent' as const) : ('host' as const))
                  : null;
          return {
            ...s,
            serverBattleId: battle.id,
            pkBattle: {
              isActive: active,
              status: active ? ('active' as const) : ('ended' as const),
              opponentId: oppSide.hostUsername,
              opponentName: oppSide.hostDisplayName,
              opponentUsername: oppSide.hostUsername,
              opponentVerified: true,
              opponentGenreKey: s.genreKey,
              hostScore: meSide.score,
              opponentScore: oppSide.score,
              remainingSec,
              durationSec: battle.durationSec,
              roundNumber: battle.roundNumber,
              winnerSide,
              surgeWindowSec: 30,
              surgeMultiplier: 2,
              serverState: battle.state,
              serverRole: isChallenger ? ('A' as const) : ('B' as const),
            },
          };
        }),
      }));
      return battles.length;
    } catch {
      return 0;
    }
  }, []);

  const syncLiveChats = useCallback(async (): Promise<number> => {
    try {
      const rooms = state.liveSessions
        .filter((s) => s.id.startsWith('room_'))
        .slice(0, 10);
      const results = await Promise.all(
        rooms.map(async (r) => {
          try {
            const res = await platformApi.getLiveChat(r.id);
            return { roomId: r.id, messages: res.messages ?? [] };
          } catch {
            return { roomId: r.id, messages: [] };
          }
        })
      );
      setState((prev) => {
        const next = { ...prev.liveChats };
        for (const { roomId, messages } of results) {
          const mapped: LiveChatMessage[] = messages.map((m) => ({
            id: `srv_lc_${m.id}`,
            senderName: m.senderName,
            message: m.text,
          }));
          const existing = (next[roomId] ?? []).filter((m) => !m.id.startsWith('srv_lc_'));
          next[roomId] = [...existing, ...mapped].slice(-100);
        }
        return { ...prev, liveChats: next };
      });
      return results.length;
    } catch {
      return 0;
    }
  }, [state.liveSessions]);

  const respondServerBattle = useCallback(
    async (sessionId: string, accept: boolean): Promise<boolean> => {
      try {
        const res = await platformApi.listBattles();
        const pending = (res.battles ?? []).find(
          (b) =>
            b.state === 'INVITATION_PENDING' &&
            (b.defender.roomId === sessionId || b.challenger.roomId === sessionId)
        );
        if (!pending) return false;
        await platformApi.respondToBattle(pending.id, {
          actorUsername: state.preferences.myUsername,
          accept,
        });
        void syncBattles();
        return true;
      } catch {
        return false;
      }
    },
    [state.preferences.myUsername, syncBattles]
  );

  const endLiveBroadcast = useCallback(
    (sessionId: string) => {
      const session = stateRef.current.liveSessions.find((s) => s.id === sessionId);
      const serverRoomId = session?.serverRoomId;
      if (serverRoomId) {
        const actorUsername = stateRef.current.preferences.myUsername;
        void platformApi
          .transitionRoom(serverRoomId, { nextState: 'ENDING', actorUsername })
          .then(() => platformApi.transitionRoom(serverRoomId, { nextState: 'ENDED', actorUsername }))
          .catch(() =>
            platformApi
              .transitionRoom(serverRoomId, { nextState: 'CANCELLED', actorUsername })
              .catch(() => {})
          );
      }
      setState((prev) => ({
        ...prev,
        liveSessions: prev.liveSessions.filter((s) => s.id !== sessionId),
      }));
      showMessage('LIVE broadcast ended');
    },
    [showMessage]
  );

  const updateStageRules = useCallback(
    (sessionId: string, patch: Partial<LiveStageRules>) => {
      setState((prev) => ({
        ...prev,
        liveSessions: prev.liveSessions.map((s) =>
          s.id === sessionId
            ? {
                ...s,
                stageRules: {
                  ...DEFAULT_STAGE_RULES,
                  ...(s.stageRules ?? {}),
                  ...patch,
                },
              }
            : s
        ),
      }));
      showMessage('16-seat stage rules updated');
    },
    [showMessage]
  );

  const inviteCreatorToStage = useCallback(
    (sessionId: string, creator: CreatorProfile) => {
      const targetSession = state.liveSessions.find((s) => s.id === sessionId);
      if (!targetSession) return;
      const decision = evaluateStageJoinEligibility({
        session: targetSession,
        userId: creator.id,
        isBlocked: creator.isBlocked,
        bypassApproval: true,
      });
      if (!decision.allowed) {
        showMessage(decision.reason);
        return;
      }
      const rules = { ...DEFAULT_STAGE_RULES, ...(targetSession.stageRules ?? {}) };
      setState((prev) => ({
        ...prev,
        liveSessions: prev.liveSessions.map((s) => {
          if (s.id !== sessionId) return s;
          if (s.participants.some((p) => p.userId === creator.id)) return s;
          const nextParticipant: LiveStageParticipant = {
            userId: creator.id,
            username: creator.username,
            displayName: creator.displayName,
            role: 'GUEST',
            micMuted: rules.muteOnEntry,
            cameraOff: false,
            seatIndex: decision.seatIndex,
            isLocal: false,
          };
          return {
            ...s,
            participants: [...s.participants, nextParticipant],
            pendingRequests: (s.pendingRequests ?? []).filter((r) => r.userId !== creator.id),
          };
        }),
      }));
      showMessage(`Seated @${creator.username} at Seat #${decision.seatIndex + 1}`);
    },
    [showMessage, state.liveSessions]
  );

  const approveStageRequest = useCallback(
    (sessionId: string, userId: string) => {
      const session = state.liveSessions.find((s) => s.id === sessionId);
      const req = session?.pendingRequests?.find((r) => r.userId === userId);
      if (!session || !req) return;
      const decision = evaluateStageJoinEligibility({
        session,
        userId,
        bypassApproval: true,
      });
      if (!decision.allowed) {
        showMessage(decision.reason);
        return;
      }
      const rules = { ...DEFAULT_STAGE_RULES, ...(session.stageRules ?? {}) };
      setState((prev) => ({
        ...prev,
        liveSessions: prev.liveSessions.map((s) => {
          if (s.id !== sessionId) return s;
          return {
            ...s,
            participants: [
              ...s.participants,
              {
                userId: req.userId,
                username: req.username,
                displayName: req.displayName,
                role: 'GUEST',
                micMuted: rules.muteOnEntry,
                cameraOff: false,
                seatIndex: decision.seatIndex,
                isLocal: req.userId === MY_USER_ID,
              },
            ],
            pendingRequests: (s.pendingRequests ?? []).filter((r) => r.userId !== userId),
          };
        }),
      }));
      showMessage(`Approved @${req.username} for Seat #${decision.seatIndex + 1}`);
    },
    [showMessage, state.liveSessions]
  );

  const declineStageRequest = useCallback(
    (sessionId: string, userId: string) => {
      setState((prev) => ({
        ...prev,
        liveSessions: prev.liveSessions.map((s) =>
          s.id === sessionId
            ? {
                ...s,
                pendingRequests: (s.pendingRequests ?? []).filter((r) => r.userId !== userId),
              }
            : s
        ),
      }));
      showMessage('Stage join request declined');
    },
    [showMessage]
  );

  const removeStageParticipant = useCallback(
    (sessionId: string, userId: string) => {
      setState((prev) => ({
        ...prev,
        liveSessions: prev.liveSessions.map((s) =>
          s.id === sessionId
            ? { ...s, participants: s.participants.filter((p) => p.userId !== userId) }
            : s
        ),
      }));
      showMessage('Updated LIVE stage roster');
    },
    [showMessage]
  );

  const toggleParticipantMic = useCallback((sessionId: string, userId: string) => {
    setState((prev) => ({
      ...prev,
      liveSessions: prev.liveSessions.map((s) =>
        s.id === sessionId
          ? {
              ...s,
              participants: s.participants.map((p) =>
                p.userId === userId ? { ...p, micMuted: !p.micMuted } : p
              ),
            }
          : s
      ),
    }));
  }, []);

  const joinLiveStageAsGuest = useCallback(
    (sessionId: string) => {
      const targetSession = state.liveSessions.find((s) => s.id === sessionId);
      if (!targetSession) return;
      const decision = evaluateStageJoinEligibility({
        session: targetSession,
        userId: MY_USER_ID,
        bypassApproval: targetSession.hostId === MY_USER_ID,
      });
      if (!decision.allowed) {
        showMessage(decision.reason);
        return;
      }
      const rules = { ...DEFAULT_STAGE_RULES, ...(targetSession.stageRules ?? {}) };
      setState((prev) => ({
        ...prev,
        liveSessions: prev.liveSessions.map((s) => {
          if (s.id !== sessionId) return s;
          if (decision.mode === 'queue_request') {
            const existingQueue = s.pendingRequests ?? [];
            if (existingQueue.some((r) => r.userId === MY_USER_ID)) return s;
            return {
              ...s,
              pendingRequests: [
                ...existingQueue,
                {
                  userId: MY_USER_ID,
                  username: prev.preferences.myUsername,
                  displayName: prev.preferences.myDisplayName,
                  requestedAt: Date.now(),
                },
              ],
            };
          }
          if (s.participants.some((p) => p.userId === MY_USER_ID)) return s;
          return {
            ...s,
            participants: [
              ...s.participants,
              {
                userId: MY_USER_ID,
                username: prev.preferences.myUsername,
                displayName: prev.preferences.myDisplayName,
                role: 'GUEST',
                micMuted: rules.muteOnEntry,
                cameraOff: false,
                seatIndex: decision.seatIndex,
                isLocal: true,
              },
            ],
          };
        }),
      }));
      showMessage(decision.reason);
    },
    [showMessage, state.liveSessions]
  );

  const leaveLiveStage = useCallback(
    (sessionId: string) => {
      removeStageParticipant(sessionId, MY_USER_ID);
    },
    [removeStageParticipant]
  );

  const updateLiveRoomSettings = useCallback(
    (
      sessionId: string,
      patch: Partial<
        Pick<
          LiveSession,
          'title' | 'giftGoalTarget' | 'templateId' | 'filterPreset' | 'pinnedNotice' | 'hostMicMuted' | 'slowChatMode' | 'category'
        >
      >
    ) => {
      setState((prev) => ({
        ...prev,
        liveSessions: prev.liveSessions.map((s) => (s.id === sessionId ? { ...s, ...patch } : s)),
      }));
    },
    []
  );

  const startPkBattle = useCallback(
    (sessionId: string, opponent: CreatorProfile, durationSec = PK_RULES.DEFAULT_DURATION_SEC) => {
      const challengerRoom = state.liveSessions.find((s) => s.id === sessionId);
      const defenderRoom = state.liveSessions.find(
        (s) => s.hostUsername === opponent.username || s.hostId === opponent.id
      );
      if (
        challengerRoom &&
        defenderRoom &&
        challengerRoom.id !== defenderRoom.id &&
        serverSyncedRoomIds.has(challengerRoom.id) &&
        serverSyncedRoomIds.has(defenderRoom.id)
      ) {
        void platformApi
          .createCrossRoomChallenge({
            challengerRoomId: challengerRoom.id,
            defenderRoomId: defenderRoom.id,
            actorUsername: state.preferences.myUsername,
            mode: '1v1_standard',
            durationSec,
          })
          .catch(() => {});
      }
      const now = Date.now();
      setState((prev) => ({
        ...prev,
        liveSessions: prev.liveSessions.map((s) => {
          if (s.id !== sessionId) return s;
          const nextRound = (s.pkBattle?.roundNumber ?? 0) + 1;
          return {
            ...s,
            templateId: 'tpl_pk',
            pkBattle: {
              isActive: true,
              status: 'active',
              opponentId: opponent.id,
              opponentName: opponent.displayName,
              opponentUsername: opponent.username,
              opponentVerified: opponent.verified,
              opponentGenreKey: opponent.genreKey,
              hostScore: 0,
              opponentScore: 0,
              remainingSec: durationSec,
              durationSec,
              roundNumber: nextRound,
              winnerSide: null,
              surgeWindowSec: PK_RULES.SURGE_WINDOW_SEC,
              surgeMultiplier: PK_RULES.SURGE_MULTIPLIER,
              hostWinStreak: s.pkBattle?.hostWinStreak ?? 0,
            },
          };
        }),
        liveChats: {
          ...prev.liveChats,
          [sessionId]: [
            ...(prev.liveChats[sessionId] ?? INITIAL_LIVE_CHAT),
            {
              id: `lc_pk_${now}`,
              senderName: 'pk_arena',
              message: `PK Battle Round started vs @${opponent.username} (${Math.round(durationSec / 60)}m â€¢ Final 30s 2Ã— Surge)! âš¡`,
              isGift: true,
              giftEmoji: 'âš¡',
            },
          ],
        },
      }));
      showMessage(`PK Battle started vs @${opponent.username}!`);
    },
    [showMessage]
  );

  const boostPkScore = useCallback(
    (sessionId: string, side: 'host' | 'opponent', points: number) => {
      setState((prev) => ({
        ...prev,
        liveSessions: prev.liveSessions.map((s) => {
          if (s.id !== sessionId || !s.pkBattle || s.pkBattle.status !== 'active') return s;
          return {
            ...s,
            pkBattle: {
              ...s.pkBattle,
              hostScore: side === 'host' ? s.pkBattle.hostScore + points : s.pkBattle.hostScore,
              opponentScore:
                side === 'opponent' ? s.pkBattle.opponentScore + points : s.pkBattle.opponentScore,
            },
          };
        }),
      }));
      liveBattleFeed.publishScoreImpact({
        sessionId,
        side,
        pointsDelta: points,
        contributorUsername: state.preferences.myUsername,
        giftEmoji: 'âš¡',
        multiplier: points >= 2 ? 2 : 1,
      });
    },
    [state.preferences.myUsername]
  );

  const endPkBattle = useCallback(
    (sessionId: string) => {
      const targetSession = state.liveSessions.find((s) => s.id === sessionId);
      if (targetSession?.serverBattleId) {
        void platformApi
          .completeBattle(targetSession.serverBattleId, state.preferences.myUsername)
          .catch(() => {});
      }
      setState((prev) => {
        const target = prev.liveSessions.find((s) => s.id === sessionId);
        const pk = target?.pkBattle;
        const nextHist =
          target && pk && pk.isActive
            ? [
                {
                  id: `pk_hist_${Date.now()}_${sessionId}`,
                  sessionId,
                  hostName: target.hostName,
                  hostUsername: target.hostUsername,
                  opponentName: pk.opponentName,
                  opponentUsername: pk.opponentUsername,
                  hostScore: pk.hostScore,
                  opponentScore: pk.opponentScore,
                  winnerSide:
                    pk.hostScore > pk.opponentScore
                      ? ('host' as const)
                      : pk.opponentScore > pk.hostScore
                        ? ('opponent' as const)
                        : ('draw' as const),
                  durationSec: pk.durationSec,
                  totalCoins: pk.hostScore + pk.opponentScore,
                  topContributor: prev.supportersByRoom[sessionId]?.[0]?.username ?? prev.preferences.myUsername,
                  endedAt: Date.now(),
                },
                ...prev.pkBattleHistory,
              ].slice(0, 30)
            : prev.pkBattleHistory;
        return {
          ...prev,
          pkBattleHistory: nextHist,
          liveSessions: prev.liveSessions.map((s) =>
            s.id === sessionId ? { ...s, pkBattle: null } : s
          ),
        };
      });
      showMessage('PK Battle closed & archived to Battle History');
    },
    [showMessage]
  );

  const launchLivePoll = useCallback(
    (sessionId: string, question: string, options: string[]) => {
      const cleanOpts = options.map((o) => o.trim()).filter(Boolean);
      if (!question.trim() || cleanOpts.length < 2) return;
      const poll: LivePoll = {
        id: `poll_${Date.now()}`,
        question: question.trim(),
        options: cleanOpts.slice(0, 3).map((label) => ({ label, votes: 0 })),
        votedOptionIndex: null,
      };
      setState((prev) => ({
        ...prev,
        liveSessions: prev.liveSessions.map((s) =>
          s.id === sessionId ? { ...s, activePoll: poll } : s
        ),
      }));
      showMessage('LIVE Poll launched!');
    },
    [showMessage]
  );

  const voteLivePoll = useCallback(
    (sessionId: string, optionIndex: number) => {
      setState((prev) => ({
        ...prev,
        liveSessions: prev.liveSessions.map((s) => {
          if (s.id !== sessionId || !s.activePoll) return s;
          const prevVote = s.activePoll.votedOptionIndex;
          if (prevVote === optionIndex) return s;
          return {
            ...s,
            activePoll: {
              ...s.activePoll,
              votedOptionIndex: optionIndex,
              options: s.activePoll.options.map((opt, idx) => {
                if (idx === optionIndex) return { ...opt, votes: opt.votes + 1 };
                if (idx === prevVote) return { ...opt, votes: Math.max(0, opt.votes - 1) };
                return opt;
              }),
            },
          };
        }),
      }));
      showMessage('Vote recorded');
    },
    [showMessage]
  );

  const closeLivePoll = useCallback(
    (sessionId: string) => {
      setState((prev) => ({
        ...prev,
        liveSessions: prev.liveSessions.map((s) =>
          s.id === sessionId ? { ...s, activePoll: null } : s
        ),
      }));
      showMessage('LIVE Poll closed');
    },
    [showMessage]
  );

  const triggerStudioSfx = useCallback(
    (sessionId: string, label: string, emoji: string) => {
      const now = Date.now();
      setState((prev) => ({
        ...prev,
        liveChats: {
          ...prev.liveChats,
          [sessionId]: [
            ...(prev.liveChats[sessionId] ?? INITIAL_LIVE_CHAT),
            {
              id: `lc_sfx_${now}`,
              senderName: 'studio_sfx',
              message: `played ${label} soundboard effect`,
              isGift: true,
              giftEmoji: emoji,
            },
          ],
        },
      }));
      showMessage(`${emoji} ${label} played on stage`);
    },
    [showMessage]
  );

  const openOrCreateConversation = useCallback(
    (creator: CreatorProfile): Conversation => {
      const existing = state.conversations.find((c) => c.peerId === creator.id);
      if (existing) return existing;
      const now = Date.now();
      const conv: Conversation = {
        id: `conv_${creator.id}_${now}`,
        peerId: creator.id,
        peerName: creator.displayName,
        peerUsername: creator.username,
        lastMessage: 'Say Namaste to start chatting ðŸ‘‹',
        lastTimestampLabel: 'Just now',
        unreadCount: 0,
        isMuted: false,
        isOnline: creator.isLiveNow,
        updatedAt: now,
      };
      setState((prev) => ({
        ...prev,
        conversations: [conv, ...prev.conversations],
      }));
      if (isServerPublicId(creator.id) && hasCoreToken()) {
        void coreApi.createConversation(creator.id).then(({ conversation }) => {
          const mapped = mapCoreConversationToItem(conversation);
          setState((prev) => ({
            ...prev,
            conversations: [
              { ...mapped, isMuted: prev.conversations.find((c) => c.id === conv.id)?.isMuted ?? false },
              ...prev.conversations.filter((c) => c.id !== conv.id && c.id !== mapped.id),
            ],
            chatMessages: prev.chatMessages.map((m) =>
              m.conversationId === conv.id ? { ...m, conversationId: mapped.id } : m
            ),
          }));
        }).catch((err) => {
          showMessage(err instanceof Error ? err.message : 'Could not start the conversation.');
        });
      }
      return conv;
    },
    [showMessage, state.conversations]
  );

  const markConversationRead = useCallback((conversationId: string) => {
    if (conversationId.startsWith('srv_conv_')) {
      void coreApi.markConversationRead(conversationId.slice('srv_conv_'.length)).catch(() => {});
    }
    setState((prev) => ({
      ...prev,
      conversations: prev.conversations.map((c) =>
        c.id === conversationId ? { ...c, unreadCount: 0 } : c
      ),
    }));
  }, []);

  const sendChatMessage = useCallback((conversationId: string, text: string) => {
    if (!hasCoreToken()) {
      promptSignIn('Please sign in to send messages.');
      return;
    }
    const clean = text.trim();
    if (!clean) return;
    if (conversationId.startsWith('srv_conv_')) {
      void coreApi.sendMessage(conversationId.slice(9), clean).catch(() => {});
    }
    const now = Date.now();
    const timeStr = new Date(now).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const msg: ChatMessage = {
      id: `msg_${now}`,
      conversationId,
      senderIsMe: true,
      text: clean,
      timestampLabel: timeStr,
      dayGroup: 'Today',
      createdAt: now,
    };
    setState((prev) => ({
      ...prev,
      chatMessages: [...prev.chatMessages, msg],
      conversations: prev.conversations
        .map((c) =>
          c.id === conversationId
            ? { ...c, lastMessage: clean, lastTimestampLabel: 'Just now', unreadCount: 0, updatedAt: now }
            : c
        )
        .sort((a, b) => b.updatedAt - a.updatedAt),
    }));
  }, []);

  const sendDirectMediaShare = useCallback(
    (targetCreator: CreatorProfile, shareText: string): Conversation => {
      const now = Date.now();
      const timeStr = new Date(now).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
      const existing = state.conversations.find((c) => c.peerId === targetCreator.id);
      const convId = existing?.id ?? `conv_${targetCreator.id}_${now}`;
      const convObj: Conversation = existing
        ? { ...existing, lastMessage: shareText, lastTimestampLabel: 'Just now', updatedAt: now }
        : {
            id: convId,
            peerId: targetCreator.id,
            peerName: targetCreator.displayName,
            peerUsername: targetCreator.username,
            lastMessage: shareText,
            lastTimestampLabel: 'Just now',
            unreadCount: 0,
            isMuted: false,
            isOnline: targetCreator.isLiveNow,
            updatedAt: now,
          };
      const msg: ChatMessage = {
        id: `msg_share_${now}`,
        conversationId: convId,
        senderIsMe: true,
        text: shareText,
        timestampLabel: timeStr,
        dayGroup: 'Today',
        createdAt: now,
      };
      setState((prev) => ({
        ...prev,
        chatMessages: [...prev.chatMessages, msg],
        conversations: [
          convObj,
          ...prev.conversations.filter((c) => c.id !== convId),
        ].sort((a, b) => b.updatedAt - a.updatedAt),
      }));
      showMessage(`Sent to @${targetCreator.username} in Inbox!`);
      return convObj;
    },
    [showMessage, state.conversations]
  );

  const toggleMuteConversation = useCallback(
    (conversationId: string) => {
      let mutedNow = false;
      setState((prev) => ({
        ...prev,
        conversations: prev.conversations.map((c) => {
          if (c.id !== conversationId) return c;
          mutedNow = !c.isMuted;
          return { ...c, isMuted: mutedNow };
        }),
      }));
      showMessage(mutedNow ? 'Conversation muted' : 'Conversation unmuted');
      if (conversationId.startsWith('srv_conv_')) {
        void coreApi.muteConversation(conversationId.slice('srv_conv_'.length), mutedNow).catch((err) => {
          showMessage(err instanceof Error ? err.message : 'Could not update mute settings.');
        });
      }
    },
    [showMessage]
  );

  const deleteConversation = useCallback(
    (conversationId: string) => {
      if (conversationId.startsWith('srv_conv_')) {
        void coreApi.deleteConversation(conversationId.slice('srv_conv_'.length)).catch((err) => {
          showMessage(err instanceof Error ? err.message : 'Could not delete the conversation.');
        });
      }
      setState((prev) => ({
        ...prev,
        conversations: prev.conversations.filter((c) => c.id !== conversationId),
        chatMessages: prev.chatMessages.filter((m) => m.conversationId !== conversationId),
      }));
      showMessage('Conversation deleted');
    },
    [showMessage]
  );

  const markAllNotificationsRead = useCallback(() => {
    void coreApi.readAllNotifications().catch(() => {});
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, isRead: true })),
    }));
    showMessage('All notifications marked read');
  }, [showMessage]);

  const markNotificationRead = useCallback((id: string) => {
    if (id.startsWith('srv_ntf_')) {
      void coreApi.readNotification(id.slice(8)).catch(() => {});
    }
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
    }));
  }, []);

  const updateBackendConfig = useCallback((patch: Partial<UserPreferencesState>) => {
    setState((prev) => {
      const nextPrefs = { ...prev.preferences, ...patch };
      setBackendHealth(buildDefaultHealthReport(nextPrefs));
      return { ...prev, preferences: nextPrefs };
    });
  }, []);

  const applyBackendPreset = useCallback(
    (preset: 'local' | 'lan' | 'staging' | 'prod', lanHost = '192.168.1.100') => {
      const patch: Partial<UserPreferencesState> =
        preset === 'local'
          ? { backendHost: 'localhost', backendUseTls: false, apiPort: 3001, wsPort: 3001, webrtcPort: 8889, hlsPort: 8888 }
          : preset === 'lan'
            ? { backendHost: lanHost.trim() || '192.168.1.100', backendUseTls: false, apiPort: 3001, wsPort: 3001, webrtcPort: 8889, hlsPort: 8888 }
            : preset === 'staging'
              ? { backendHost: 'staging-api.avyra.np', backendUseTls: true, apiPort: 443, wsPort: 443, webrtcPort: 443, hlsPort: 443 }
              : { backendHost: 'api.avyra.np', backendUseTls: true, apiPort: 443, wsPort: 443, webrtcPort: 443, hlsPort: 443 };
      updateBackendConfig(patch);
      showMessage(`Applied ${preset.toUpperCase()} backend preset`);
    },
    [showMessage, updateBackendConfig]
  );

  const probeBackendHealth = useCallback(async () => {
    setIsProbingBackend(true);
    const prefsSnap = state.preferences;
    const baseReport = buildDefaultHealthReport(prefsSnap);
    const httpPortsToProbe = [0, 2, 3, 6, 7];

    const updatedPorts = await Promise.all(
      baseReport.ports.map(async (p, idx) => {
        if (!httpPortsToProbe.includes(idx)) {
          return { ...p, detail: 'TCP/Stream port (browser HTTP probe skipped)' };
        }
        const started = performance.now();
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 1800);
        try {
          const target = idx === 0 ? `${p.url}/health` : p.url;
          const res = await fetch(target, { method: 'GET', mode: 'cors', signal: controller.signal });
          window.clearTimeout(timer);
          const ms = Math.round(performance.now() - started);
          return {
            ...p,
            reachable: res.ok || res.status < 500,
            httpCode: res.status,
            latencyMs: ms,
            detail: `HTTP ${res.status} in ${ms}ms`,
          };
        } catch {
          window.clearTimeout(timer);
          return {
            ...p,
            reachable: false,
            httpCode: null,
            latencyMs: null,
            detail: 'Unreachable from browser (using local preview state)',
          };
        }
      })
    );

    const apiOk = updatedPorts[0].reachable;
    const webrtcOk = updatedPorts[2].reachable;
    const hlsOk = updatedPorts[3].reachable;
    const minioOk = updatedPorts[7].reachable;

    setBackendHealth({
      ...baseReport,
      checkedAtEpochMs: Date.now(),
      apiReachable: apiOk,
      socketConnected: apiOk,
      socketStatusLabel: apiOk ? 'Connected' : 'Local Preview Mode',
      webrtcReachable: webrtcOk,
      hlsReachable: hlsOk,
      minioReachable: minioOk,
      ports: updatedPorts,
      summary: apiOk
        ? `Connected to ${prefsSnap.backendHost}:${prefsSnap.apiPort}`
        : `Offline / Local Preview Mode (${prefsSnap.backendHost}:${prefsSnap.apiPort} not reachable from browser)`,
    });
    setIsProbingBackend(false);
    showMessage(apiOk ? 'Backend services online' : 'Offline â€” local AVYRA preview active');
  }, [showMessage, state.preferences]);

  // Stable ref to the latest sync callbacks â€” prevents the polling effect
  // from re-firing on every state change (callback identity churn).
  const syncAllRef = useRef<() => void>(() => {});
  syncAllRef.current = () => {
    void syncServerLiveRooms();
    void restoreSession();
    void syncPostsFromServer();
    void syncDraftsFromServer();
    void syncNotifications();
    void syncWallet();
    void syncInbox();
    void syncCreators();
    void syncBattles();
    void syncLiveChats();
  };

  useEffect(() => {
    syncAllRef.current();
    const timer = window.setInterval(() => syncAllRef.current(), 20_000);
    return () => window.clearInterval(timer);
  }, []);

  // Realtime: socket.io pushes trigger instant re-syncs (falls back to the
  // 20s polling above when the socket is unavailable). The backend exposes
  // authenticated namespaces: /chat for messaging and /live for streams.
  const isLoggedIn = state.preferences.isLoggedIn;
  useEffect(() => {
    const token = getCoreToken();
    if (!token || !isLoggedIn) return;
    const socket = socketIo('/chat', {
      transports: ['websocket', 'polling'],
      auth: { token },
      query: { token },
    });
    const onInbox = () => void syncInbox();
    const onSidebar = () => {
      void syncInbox();
      void syncNotifications();
    };
    socket.on('message:new', onInbox);
    socket.on('message:read', onInbox);
    socket.on('presence:update', onInbox);
    socket.on('sidebar:messages', onSidebar);
    return () => {
      socket.off('message:new', onInbox);
      socket.off('message:read', onInbox);
      socket.off('presence:update', onInbox);
      socket.off('sidebar:messages', onSidebar);
      socket.disconnect();
    };
  }, [isLoggedIn, syncInbox, syncNotifications]);

  useEffect(() => {
    const token = getCoreToken();
    if (!token || !isLoggedIn) return;
    const socket = socketIo('/live', {
      transports: ['websocket', 'polling'],
      auth: { token },
      query: { token },
    });
    const onLive = () => {
      void syncServerLiveRooms();
      void syncBattles();
    };
    const onLiveChat = () => void syncLiveChats();
    socket.on('live.session.updated', onLive);
    socket.on('live.viewer.count.updated', onLive);
    socket.on('live.battle.updated', onLive);
    socket.on('live.gift.received', onLive);
    socket.on('live.chat.message', onLiveChat);
    return () => {
      socket.off('live.session.updated', onLive);
      socket.off('live.viewer.count.updated', onLive);
      socket.off('live.battle.updated', onLive);
      socket.off('live.gift.received', onLive);
      socket.off('live.chat.message', onLiveChat);
      socket.disconnect();
    };
  }, [isLoggedIn, syncServerLiveRooms, syncBattles, syncLiveChats]);

  const value = useMemo<AVYRAContextValue>(
    () => ({
      state,
      preferences,
      authUiState,
      toast,
      latestGiftCelebration,
      pendingGiftQueueCount,
      clearGiftCelebration,
      latestAutonomousGiftSend,
      clearAutonomousGiftSend,
      backendHealth,
      isProbingBackend,
      isProcessingPayment,
      publishedPosts,
      followingPosts,
      rankedForYouFeed,
      rankedFollowingFeed,
      rankedLiveSessions,
      draftPosts,
      myPublishedPosts,
      savedPosts,
      likedPosts,
      unreadMessagesCount,
      unreadNotificationsCount,
      unreadTotalCount,
      getCreatorCoinAccount,
      showMessage,
      clearToast,
      festiveThemeOverrideId,
      setFestiveThemeOverrideId,
      setThemeMode,
      toggleHideBalance,
      updateProfile,
      updatePrivacyAndPrefs,
      resetDemoData,
      deactivateAccountTemporarily,
      reactivateAccount,
      permanentlyDeleteAccount,
      clearAuthNotice,
      authenticateUser,
      requestPasswordReset,
      requestEmailVerification,
      confirmPasswordReset,
      verifyEmailCode,
      signInSocial,
      signOut,
      toggleLike,
      toggleSave,
      incrementShare,
      addComment,
      toggleCommentLike,
      toggleFollow,
      blockCreator,
      unblockCreator,
      reportContent,
      publishOrSavePost,
      deletePost,
      purchaseCoins,
      sendGift,
      sendGiftPackage,
      triggerAutonomousGiftDispatchNow,
      toggleAutonomousRuleStatus,
      scheduleBatchGifts,
      toggleBatchGroupStatus,
      dispatchBatchGroupNow,
      armFestivalAutoGift,
      scheduleFestiveBundleStaggered,
      evaluateDueAutonomousRulesForDate,
      simulateFestivalDateDispatch,
      getLiveChat,
      getSupporters,
      sendLiveChat,
      startLiveBroadcast,
      endLiveBroadcast,
      updateLiveRoomSettings,
      syncServerLiveRooms,
      syncPostsFromServer,
      loadPostById,
      syncNotifications,
      syncWallet,
      syncInbox,
      syncCreators,
      syncBattles,
      syncLiveChats,
      respondServerBattle,
      startPkBattle,
      boostPkScore,
      endPkBattle,
      launchLivePoll,
      voteLivePoll,
      closeLivePoll,
      triggerStudioSfx,
      updateStageRules,
      approveStageRequest,
      declineStageRequest,
      inviteCreatorToStage,
      removeStageParticipant,
      toggleParticipantMic,
      joinLiveStageAsGuest,
      leaveLiveStage,
      openOrCreateConversation,
      markConversationRead,
      sendChatMessage,
      sendDirectMediaShare,
      toggleMuteConversation,
      deleteConversation,
      markAllNotificationsRead,
      markNotificationRead,
      updateBackendConfig,
      applyBackendPreset,
      probeBackendHealth,
    }),
    [
      state,
      preferences,
      authUiState,
      toast,
      latestGiftCelebration,
      pendingGiftQueueCount,
      clearGiftCelebration,
      latestAutonomousGiftSend,
      clearAutonomousGiftSend,
      backendHealth,
      isProbingBackend,
      isProcessingPayment,
      publishedPosts,
      followingPosts,
      rankedForYouFeed,
      rankedFollowingFeed,
      rankedLiveSessions,
      draftPosts,
      myPublishedPosts,
      savedPosts,
      likedPosts,
      unreadMessagesCount,
      unreadNotificationsCount,
      unreadTotalCount,
      getCreatorCoinAccount,
      showMessage,
      clearToast,
      festiveThemeOverrideId,
      setFestiveThemeOverrideId,
      setThemeMode,
      toggleHideBalance,
      updateProfile,
      updatePrivacyAndPrefs,
      resetDemoData,
      deactivateAccountTemporarily,
      reactivateAccount,
      permanentlyDeleteAccount,
      clearAuthNotice,
      authenticateUser,
      requestPasswordReset,
      requestEmailVerification,
      confirmPasswordReset,
      verifyEmailCode,
      signInSocial,
      signOut,
      toggleLike,
      toggleSave,
      incrementShare,
      addComment,
      toggleCommentLike,
      toggleFollow,
      blockCreator,
      unblockCreator,
      reportContent,
      publishOrSavePost,
      deletePost,
      purchaseCoins,
      sendGift,
      sendGiftPackage,
      triggerAutonomousGiftDispatchNow,
      toggleAutonomousRuleStatus,
      scheduleBatchGifts,
      toggleBatchGroupStatus,
      dispatchBatchGroupNow,
      armFestivalAutoGift,
      scheduleFestiveBundleStaggered,
      evaluateDueAutonomousRulesForDate,
      simulateFestivalDateDispatch,
      getLiveChat,
      getSupporters,
      sendLiveChat,
      startLiveBroadcast,
      endLiveBroadcast,
      updateLiveRoomSettings,
      syncServerLiveRooms,
      syncPostsFromServer,
      loadPostById,
      syncNotifications,
      syncWallet,
      syncInbox,
      syncCreators,
      syncBattles,
      syncLiveChats,
      respondServerBattle,
      startPkBattle,
      boostPkScore,
      endPkBattle,
      launchLivePoll,
      voteLivePoll,
      closeLivePoll,
      triggerStudioSfx,
      updateStageRules,
      approveStageRequest,
      declineStageRequest,
      inviteCreatorToStage,
      removeStageParticipant,
      toggleParticipantMic,
      joinLiveStageAsGuest,
      leaveLiveStage,
      openOrCreateConversation,
      markConversationRead,
      sendChatMessage,
      sendDirectMediaShare,
      toggleMuteConversation,
      deleteConversation,
      markAllNotificationsRead,
      markNotificationRead,
      updateBackendConfig,
      applyBackendPreset,
      probeBackendHealth,
    ]
  );

  return <AVYRAContext.Provider value={value}>{children}</AVYRAContext.Provider>;
};

export function useAVYRA(): AVYRAContextValue {
  const ctx = useContext(AVYRAContext);
  if (!ctx) throw new Error('useAVYRA must be used inside AVYRAProvider');
  return ctx;
}

export { COIN_PACKAGES, EXPENSE_GIFT_PACKAGES, GIFT_CATALOG, GIFT_CATEGORIES, NotificationCategory };

