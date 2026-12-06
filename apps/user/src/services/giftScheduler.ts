import { useSyncExternalStore } from 'react';
import { GIFT_CATALOG } from '../data/seedData';
import {
  FestiveAnimationTriggerProfile,
  giftAnimationEngine,
  resolveFestiveTriggerProfile,
  resolveGiftAnimationSpec,
} from '../engine/GiftAnimationEngine';
import {
  AutonomousGiftLogRecord,
  AutonomousGiftLogStatus,
  AutonomousGiftRecurrence,
  AutonomousGiftRule,
  AutonomousGiftTriggerMode,
  Conversation,
  CreatorProfile,
  GiftHistoryRecord,
  GiftItem,
} from '../types/AVYRA';
import {
  BikramSambatDate,
  convertAdToBs,
  getUpcomingNepaliFestivals,
  toNepaliDigits,
  UpcomingNepaliFestival,
} from '../utils/nepaliCalendar';
import {
  DEFAULT_AUTONOMOUS_GUARDRAILS,
  findNextAdDateForBsDay,
  parseIsoDateLocal,
  resolveNextTriggerDateIso,
} from './autonomousGiftEngine';

export interface FestivalGiftCuration {
  festivalId: string;
  giftIds: string[];
  badgeEn: string;
  badgeNe: string;
  cronExpression: string;
  dispatchWindowLabelEn: string;
  dispatchWindowLabelNe: string;
}

export interface BsSeasonProfile {
  id: string;
  nameEn: string;
  nameNe: string;
  months: [number, number]; // Bikram Sambat month indices 0..11
  giftIds: string[];
  accentHex: string;
}

export interface SeasonalGiftItemEntry {
  gift: GiftItem;
  matchReasonEn: string;
  matchReasonNe: string;
  isSignaturePick: boolean;
  festiveAnimationLabel: string;
  festiveProfile: FestiveAnimationTriggerProfile | null;
}

export interface SeasonalCollectionResult {
  evaluatedDateIso: string;
  bsDate: BikramSambatDate;
  activeSeasonNameEn: string;
  activeSeasonNameNe: string;
  activeSeasonAccentHex: string;
  activeFestival: UpcomingNepaliFestival;
  isExactFestivalDay: boolean;
  isFestiveWindow: boolean;
  isFestivalPreviewOverride: boolean;
  cronScheduleSummary: string;
  gifts: SeasonalGiftItemEntry[];
}

export interface UpcomingEventGiftPreview {
  event: UpcomingNepaliFestival;
  nextAdDateIso: string;
  cronExpression: string;
  cronTimezone: 'Asia/Kathmandu';
  isExactToday: boolean;
  isActiveWindow: boolean;
  primaryGift: GiftItem;
  curatedGifts: GiftItem[];
  festiveProfile: FestiveAnimationTriggerProfile | null;
  animationEffectLabel: string;
}

export const DEFAULT_DAILY_GIFT_QUOTA_COINS = 1500;
export const MIN_DAILY_GIFT_QUOTA_COINS = 100;
export const MAX_DAILY_GIFT_QUOTA_COINS = 50000;
const DAILY_QUOTA_STORAGE_KEY = 'AVYRA_daily_gift_quota_v1';

interface StoredDailyUserQuota {
  dailyLimitCoins: number;
  dateKey: string;
  usedCoins: number;
  giftsCountToday: number;
  limitReachedNotifiedToday: boolean;
  lastUpdatedAt: number | null;
}

export interface DailyQuotaStatus {
  userId: string;
  dateKey: string;
  dailyLimitCoins: number;
  usedCoins: number;
  remainingCoins: number;
  giftsCountToday: number;
  utilizationPct: number;
  isNearLimit: boolean;
  isLimitReached: boolean;
  limitReachedNotifiedToday: boolean;
  lastUpdatedAt: number | null;
}

export interface DailyQuotaCheckResult {
  allowed: boolean;
  wouldReachLimit: boolean;
  wouldExceedLimit: boolean;
  reasonEn: string;
  reasonNe: string;
  status: DailyQuotaStatus;
}

export interface DailyQuotaRecordResult {
  recorded: boolean;
  justReachedLimit: boolean;
  shouldNotifyLimitReached: boolean;
  status: DailyQuotaStatus;
}

export interface DailyQuotaNotificationEvent {
  userId: string;
  type: 'limit_reached' | 'limit_blocked';
  attemptedCoins: number;
  status: DailyQuotaStatus;
}

export type QuotaNotificationListener = (event: DailyQuotaNotificationEvent) => void;

export interface BatchGiftPreset {
  id: string;
  titleEn: string;
  titleNe: string;
  subtitleEn: string;
  subtitleNe: string;
  giftId: string;
  quantity: number;
  recurrence: 'weekly' | 'monthly' | 'yearly';
  defaultTimeLocal: string;
  accentHex: string;
}

export interface CreateBatchGiftInput {
  title: string;
  creators: CreatorProfile[];
  gift: GiftItem;
  quantity: number;
  recurrence: 'weekly' | 'monthly' | 'yearly';
  startDateIso: string;
  sendTimeLocal: string;
  myUsername: string;
  note?: string;
  minReserveCoins?: number;
  triggerMode?: AutonomousGiftRule['triggerMode'];
}

export interface BatchGiftPlanResult {
  batchId: string;
  batchLabel: string;
  rules: AutonomousGiftRule[];
  totalCoinsPerCycle: number;
  weeklyCoinsEstimate: number;
  monthlyCoinsEstimate: number;
  creatorCount: number;
}

export interface BatchGroupSummary {
  batchId: string;
  title: string;
  giftEmoji: string;
  giftName: string;
  recurrence: AutonomousGiftRecurrence;
  creatorIds: string[];
  creatorUsernames: string[];
  creatorNames: string[];
  ruleIds: string[];
  coinsPerCycle: number;
  monthlyEquivalentCoins: number;
  activeCount: number;
  pausedCount: number;
  nextTriggerDateIso: string;
  sendTimeLocal: string;
}

export interface BatchCadenceSummary {
  cadence: AutonomousGiftRecurrence;
  ruleCount: number;
  coinsPerCycle: number;
  monthlyEquivalentCoins: number;
}

export interface BatchGiftVisualSummary {
  totalBatches: number;
  totalScheduledRules: number;
  totalActiveRules: number;
  uniqueCreatorsCovered: number;
  weeklyCoinCommitment: number;
  monthlyCoinCommitment: number;
  cadenceBreakdown: BatchCadenceSummary[];
  batches: BatchGroupSummary[];
  nextUpcomingDispatch: AutonomousGiftRule | null;
}

export type SmartScheduleOccasionType = 'creator_birthday' | 'creator_anniversary';

export interface SmartGiftSuggestion {
  id: string;
  creator: CreatorProfile;
  occasionType: SmartScheduleOccasionType;
  occasionLabelEn: string;
  occasionLabelNe: string;
  milestoneDetailEn: string;
  milestoneDetailNe: string;
  suggestedDateIso: string;
  bsDateLabelEn: string;
  bsDateLabelNe: string;
  daysUntil: number;
  recommendedTimeLocal: string;
  interactionScore: number;
  interactionSignalsEn: string[];
  interactionSignalsNe: string[];
  pastGiftsCount: number;
  pastCoinsGifted: number;
  recommendedGift: GiftItem;
  recommendedQuantity: number;
  recommendedRecurrence: AutonomousGiftRecurrence;
  alreadyScheduled: boolean;
  quotaFriendly: boolean;
}

export interface SmartScheduleAnalysisReport {
  analyzedGiftsCount: number;
  analyzedConversationsCount: number;
  topAffinityGenre: string;
  suggestions: SmartGiftSuggestion[];
}

export interface AutonomousDeliverySeriesPoint {
  dateKey: string;
  shortLabelEn: string;
  shortLabelNe: string;
  bsShortEn: string;
  bsShortNe: string;
  attemptedCount: number;
  processedCount: number;
  skippedCount: number;
  failedCount: number;
  pendingCount: number;
  successRatePct: number | null;
  cumulativeSuccessRatePct: number;
  coinsSettled: number;
}

export interface AutonomousStatusSlice {
  status: AutonomousGiftLogStatus;
  count: number;
  pct: number;
  color: string;
}

export interface AutonomousTriggerBreakdown {
  triggerMode: AutonomousGiftTriggerMode;
  totalAttempts: number;
  processedCount: number;
  successRatePct: number;
  coinsSettled: number;
  engagedCreatorsCount: number;
}

export interface AutonomousCreatorEngagementRow {
  username: string;
  displayName: string;
  genreKey?: string;
  totalLogs: number;
  deliveredCount: number;
  successRatePct: number;
  totalCoins: number;
  creatorCreditedCoins: number;
  reciprocalGiftsCount: number;
  hasActiveChat: boolean;
  isFollowing: boolean;
}

export interface AutonomousGiftAnalyticsReport {
  timeframeDays: 14 | 30 | 'all';
  directionFilter: 'all' | 'dispatched' | 'received';
  totalRules: number;
  activeRulesCount: number;
  pausedRulesCount: number;
  totalLogsCount: number;
  totalAttempts: number;
  deliveredCount: number;
  pendingCount: number;
  skippedCount: number;
  failedCount: number;
  deliverySuccessRatePct: number;
  totalCoinsSettled: number;
  dispatchedCoinsSettled: number;
  receivedCoinsSettled: number;
  totalCreatorCredits: number;
  reciprocalEngagementRatePct: number;
  engagedRecipientsCount: number;
  totalRecipientsCount: number;
  activeChatRecipientsCount: number;
  guardrailsSavedCount: number;
  deliverySeries: AutonomousDeliverySeriesPoint[];
  statusDistribution: AutonomousStatusSlice[];
  triggerBreakdown: AutonomousTriggerBreakdown[];
  creatorLeaderboard: AutonomousCreatorEngagementRow[];
}

const FESTIVAL_GIFT_CURATIONS: Record<string, FestivalGiftCuration> = {
  dashain: {
    festivalId: 'dashain',
    giftIds: ['g_tika_jamara', 'g_dhaka', 'g_marigold', 'g_khukuri', 'g_palace'],
    badgeEn: 'Dashain Tika & Jamara',
    badgeNe: 'à¤¦à¤¶à¥ˆà¤ à¤Ÿà¥€à¤•à¤¾ à¤° à¤œà¤®à¤°à¤¾ à¤µà¤¿à¤¶à¥‡à¤·',
    cronExpression: '15 8 * * *',
    dispatchWindowLabelEn: '08:15 NPT Â· Tika Morning Cron',
    dispatchWindowLabelNe: 'à¥¦à¥®:à¥§à¥« NPT Â· à¤Ÿà¥€à¤•à¤¾ à¤¬à¤¿à¤¹à¤¾à¤¨à¥€ à¤¤à¤¾à¤²à¤¿à¤•à¤¾',
  },
  tihar: {
    festivalId: 'tihar',
    giftIds: ['g_tihar_diyo', 'g_marigold', 'g_lantern', 'g_selroti', 'g_sarangi'],
    badgeEn: 'Tihar Diyo & Rangoli Lights',
    badgeNe: 'à¤¤à¤¿à¤¹à¤¾à¤° à¤¦à¤¿à¤¯à¥‹ à¤° à¤°à¤™à¥à¤—à¥‹à¤²à¥€ à¤¸à¤‚à¤•à¤²à¤¨',
    cronExpression: '30 18 * * *',
    dispatchWindowLabelEn: '18:30 NPT Â· Evening Diyo Cron',
    dispatchWindowLabelNe: 'à¥§à¥®:à¥©à¥¦ NPT Â· à¤¸à¤¾à¤à¤ à¤¦à¤¿à¤¯à¥‹ à¤¤à¤¾à¤²à¤¿à¤•à¤¾',
  },
  maghe_sankranti: {
    festivalId: 'maghe_sankranti',
    giftIds: ['g_yomari', 'g_selroti', 'g_chiya', 'g_momo'],
    badgeEn: 'Maghi Harvest Warmth',
    badgeNe: 'à¤®à¤¾à¤˜à¥€ à¤¨à¥à¤¯à¤¾à¤¨à¥‹ à¤¸à¤‚à¤•à¤²à¤¨',
    cronExpression: '0 7 * * *',
    dispatchWindowLabelEn: '07:00 NPT Â· Maghi Dawn Cron',
    dispatchWindowLabelNe: 'à¥¦à¥­:à¥¦à¥¦ NPT Â· à¤®à¤¾à¤˜à¥€ à¤¬à¤¿à¤¹à¤¾à¤¨à¥€ à¤¤à¤¾à¤²à¤¿à¤•à¤¾',
  },
  maha_shivaratri: {
    festivalId: 'maha_shivaratri',
    giftIds: ['g_damaru_trishul', 'g_lantern', 'g_sarangi', 'g_everest'],
    badgeEn: 'Shivaratri Aarti & Damaru',
    badgeNe: 'à¤¶à¤¿à¤µà¤°à¤¾à¤¤à¥à¤°à¤¿ à¤¡à¤®à¤°à¥ à¤° à¤†à¤°à¤¤à¥€ à¤¸à¤‚à¤•à¤²à¤¨',
    cronExpression: '0 19 * * *',
    dispatchWindowLabelEn: '19:00 NPT Â· Bagmati Aarti Cron',
    dispatchWindowLabelNe: 'à¥§à¥¯:à¥¦à¥¦ NPT Â· à¤¸à¤¨à¥à¤§à¥à¤¯à¤¾ à¤†à¤°à¤¤à¥€ à¤¤à¤¾à¤²à¤¿à¤•à¤¾',
  },
  fagu_purnima: {
    festivalId: 'fagu_purnima',
    giftIds: ['g_holi_abir', 'g_rose', 'g_laphing', 'g_dhaka', 'g_galaxy'],
    badgeEn: 'Holi Pichkari & Abir Burst',
    badgeNe: 'à¤«à¤¾à¤—à¥ à¤ªà¤¿à¤šà¤•à¤¾à¤°à¥€ à¤° à¤…à¤¬à¤¿à¤° à¤‰à¤¤à¥à¤¸à¤µ',
    cronExpression: '0 10 * * *',
    dispatchWindowLabelEn: '10:00 NPT Â· Basantapur Color Cron',
    dispatchWindowLabelNe: 'à¥§à¥¦:à¥¦à¥¦ NPT Â· à¤¹à¥‹à¤²à¥€ à¤‰à¤¤à¥à¤¸à¤µ à¤¤à¤¾à¤²à¤¿à¤•à¤¾',
  },
  nepali_new_year: {
    festivalId: 'nepali_new_year',
    giftIds: ['g_palace', 'g_everest', 'g_dhaka', 'g_galaxy', 'g_yacht'],
    badgeEn: 'Naya Barsha Royal Drop',
    badgeNe: 'à¤¨à¤¯à¤¾à¤ à¤µà¤°à¥à¤· à¤µà¤¿à¤¶à¥‡à¤· à¤¸à¤‚à¤—à¥à¤°à¤¹',
    cronExpression: '0 0 * * *',
    dispatchWindowLabelEn: '00:00 NPT Â· New Year Midnight Cron',
    dispatchWindowLabelNe: 'à¥¦à¥¦:à¥¦à¥¦ NPT Â· à¤®à¤§à¥à¤¯à¤°à¤¾à¤¤ à¤¨à¤µà¤µà¤°à¥à¤· à¤¤à¤¾à¤²à¤¿à¤•à¤¾',
  },
  teej: {
    festivalId: 'teej',
    giftIds: ['g_teej_madal', 'g_marigold', 'g_rose', 'g_dhaka', 'g_sarangi'],
    badgeEn: 'Teej Crimson Madal',
    badgeNe: 'à¤¤à¥€à¤œ à¤°à¤¾à¤¤à¥‹ à¤®à¤¾à¤¦à¤² à¤¸à¤‚à¤•à¤²à¤¨',
    cronExpression: '30 9 * * *',
    dispatchWindowLabelEn: '09:30 NPT Â· Teej Dar Cron',
    dispatchWindowLabelNe: 'à¥¦à¥¯:à¥©à¥¦ NPT Â· à¤¤à¥€à¤œ à¤µà¤¿à¤¶à¥‡à¤· à¤¤à¤¾à¤²à¤¿à¤•à¤¾',
  },
  chhath: {
    festivalId: 'chhath',
    giftIds: ['g_chhath_arghya', 'g_selroti', 'g_lantern', 'g_marigold'],
    badgeEn: 'Chhath Surya Arghya',
    badgeNe: 'à¤›à¤  à¤¸à¥‚à¤°à¥à¤¯ à¤…à¤°à¥à¤˜à¥à¤¯ à¤¸à¤‚à¤•à¤²à¤¨',
    cronExpression: '45 17 * * *',
    dispatchWindowLabelEn: '17:45 NPT Â· Sunset Arghya Cron',
    dispatchWindowLabelNe: 'à¥§à¥­:à¥ªà¥« NPT Â· à¤¸à¥‚à¤°à¥à¤¯à¤¾à¤¸à¥à¤¤ à¤…à¤°à¥à¤˜à¥à¤¯ à¤¤à¤¾à¤²à¤¿à¤•à¤¾',
  },
  yomari_punhi: {
    festivalId: 'yomari_punhi',
    giftIds: ['g_yomari', 'g_momo', 'g_chiya', 'g_selroti', 'g_dhaka'],
    badgeEn: 'Yomari & Sakela Harvest',
    badgeNe: 'à¤¯à¥‹à¤®à¤°à¥€ à¤° à¤¸à¤¾à¤•à¥‡à¤²à¤¾ à¤µà¤¿à¤¶à¥‡à¤·',
    cronExpression: '0 12 * * *',
    dispatchWindowLabelEn: '12:00 NPT Â· Harvest Feast Cron',
    dispatchWindowLabelNe: 'à¥§à¥¨:à¥¦à¥¦ NPT Â· à¤¯à¥‹à¤®à¤°à¥€ à¤­à¥‹à¤œ à¤¤à¤¾à¤²à¤¿à¤•à¤¾',
  },
};

const BS_SEASONS: BsSeasonProfile[] = [
  {
    id: 'basanta',
    nameEn: 'Basanta (Spring Colors & New Year)',
    nameNe: 'à¤µà¤¸à¤¨à¥à¤¤ à¤‹à¤¤à¥ (à¤¹à¥‹à¤²à¥€ à¤° à¤¨à¤µà¤µà¤°à¥à¤·)',
    months: [11, 0],
    giftIds: ['g_holi_abir', 'g_palace', 'g_rose', 'g_dhaka'],
    accentHex: '#F23868',
  },
  {
    id: 'grishma',
    nameEn: 'Grishma (Himalayan Lake Season)',
    nameNe: 'à¤—à¥à¤°à¥€à¤·à¥à¤® à¤‹à¤¤à¥ (à¤«à¥‡à¤µà¤¾ à¤° à¤¯à¤¾à¤¤à¥à¤°à¤¾)',
    months: [1, 2],
    giftIds: ['g_yacht', 'g_chiya', 'g_laphing', 'g_everest'],
    accentHex: '#25F4EE',
  },
  {
    id: 'barkha',
    nameEn: 'Barkha (Monsoon & Teej Rhythm)',
    nameNe: 'à¤µà¤°à¥à¤·à¤¾ à¤‹à¤¤à¥ (à¤¤à¥€à¤œ à¤° à¤¸à¤‚à¤—à¥€à¤¤)',
    months: [3, 4],
    giftIds: ['g_teej_madal', 'g_chiya', 'g_sarangi', 'g_marigold'],
    accentHex: '#A78BFA',
  },
  {
    id: 'sharad',
    nameEn: 'Sharad (Dashain, Tihar & Chhath Peak)',
    nameNe: 'à¤¶à¤°à¤¦ à¤‹à¤¤à¥ (à¤¦à¤¶à¥ˆà¤, à¤¤à¤¿à¤¹à¤¾à¤° à¤° à¤›à¤ )',
    months: [5, 6],
    giftIds: ['g_tika_jamara', 'g_tihar_diyo', 'g_chhath_arghya', 'g_dhaka', 'g_marigold', 'g_selroti'],
    accentHex: '#FFD166',
  },
  {
    id: 'hemanta',
    nameEn: 'Hemanta (Yomari Harvest & Peaks)',
    nameNe: 'à¤¹à¥‡à¤®à¤¨à¥à¤¤ à¤‹à¤¤à¥ (à¤¯à¥‹à¤®à¤°à¥€ à¤° à¤¹à¤¿à¤®à¤¾à¤²)',
    months: [7, 8],
    giftIds: ['g_yomari', 'g_momo', 'g_selroti', 'g_dhaka', 'g_everest'],
    accentHex: '#25F4EE',
  },
  {
    id: 'shishir',
    nameEn: 'Shishir (Shivaratri & Maghi Warmth)',
    nameNe: 'à¤¶à¤¿à¤¶à¤¿à¤° à¤‹à¤¤à¥ (à¤¶à¤¿à¤µà¤°à¤¾à¤¤à¥à¤°à¤¿ à¤° à¤®à¤¾à¤˜à¥€)',
    months: [9, 10],
    giftIds: ['g_damaru_trishul', 'g_holi_abir', 'g_chiya', 'g_lantern', 'g_everest'],
    accentHex: '#38BDF8',
  },
];

function toLocalDateIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function normalizeUserKey(userId: string): string {
  const trimmed = userId.trim().toLowerCase().replace(/^@/, '');
  return trimmed || 'default_user';
}

function clampQuotaLimit(limitCoins: number): number {
  if (!Number.isFinite(limitCoins)) return DEFAULT_DAILY_GIFT_QUOTA_COINS;
  return Math.max(
    MIN_DAILY_GIFT_QUOTA_COINS,
    Math.min(MAX_DAILY_GIFT_QUOTA_COINS, Math.round(limitCoins))
  );
}

export class GiftScheduler {
  private quotaStore: Record<string, StoredDailyUserQuota> = {};
  private quotaVersion = 0;
  private storeSubscribers = new Set<() => void>();
  private quotaNotificationListeners = new Set<QuotaNotificationListener>();

  constructor() {
    this.quotaStore = this.loadQuotaStore();
  }

  private loadQuotaStore(): Record<string, StoredDailyUserQuota> {
    if (typeof window === 'undefined') return {};
    try {
      const raw = window.localStorage.getItem(DAILY_QUOTA_STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw) as Record<string, Partial<StoredDailyUserQuota>>;
      if (!parsed || typeof parsed !== 'object') return {};
      const out: Record<string, StoredDailyUserQuota> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (!v || typeof v !== 'object') continue;
        out[normalizeUserKey(k)] = {
          dailyLimitCoins: clampQuotaLimit(v.dailyLimitCoins ?? DEFAULT_DAILY_GIFT_QUOTA_COINS),
          dateKey: typeof v.dateKey === 'string' ? v.dateKey : toLocalDateIso(new Date()),
          usedCoins: Math.max(0, Number(v.usedCoins ?? 0)),
          giftsCountToday: Math.max(0, Number(v.giftsCountToday ?? 0)),
          limitReachedNotifiedToday: Boolean(v.limitReachedNotifiedToday),
          lastUpdatedAt: typeof v.lastUpdatedAt === 'number' ? v.lastUpdatedAt : null,
        };
      }
      return out;
    } catch {
      return {};
    }
  }

  private persistQuotaStore(): void {
    this.quotaVersion += 1;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(DAILY_QUOTA_STORAGE_KEY, JSON.stringify(this.quotaStore));
      } catch {
        // Ignore storage quota issues safely
      }
    }
    this.storeSubscribers.forEach((cb) => cb());
  }

  private getOrRollUserEntry(userId: string, date: Date = new Date()): StoredDailyUserQuota {
    const key = normalizeUserKey(userId);
    const todayKey = toLocalDateIso(date);
    const existing = this.quotaStore[key];

    if (!existing) {
      const fresh: StoredDailyUserQuota = {
        dailyLimitCoins: DEFAULT_DAILY_GIFT_QUOTA_COINS,
        dateKey: todayKey,
        usedCoins: 0,
        giftsCountToday: 0,
        limitReachedNotifiedToday: false,
        lastUpdatedAt: null,
      };
      this.quotaStore[key] = fresh;
      return fresh;
    }

    if (existing.dateKey !== todayKey) {
      // Calendar rollover: preserve user's configured limit and reset daily counters
      const rolled: StoredDailyUserQuota = {
        dailyLimitCoins: existing.dailyLimitCoins,
        dateKey: todayKey,
        usedCoins: 0,
        giftsCountToday: 0,
        limitReachedNotifiedToday: false,
        lastUpdatedAt: null,
      };
      this.quotaStore[key] = rolled;
      this.persistQuotaStore();
      return rolled;
    }

    return existing;
  }

  private toDailyQuotaStatus(userId: string, entry: StoredDailyUserQuota): DailyQuotaStatus {
    const remainingCoins = Math.max(0, entry.dailyLimitCoins - entry.usedCoins);
    const utilizationPct = Math.min(
      100,
      Math.round((entry.usedCoins / Math.max(1, entry.dailyLimitCoins)) * 100)
    );
    const isLimitReached = entry.usedCoins >= entry.dailyLimitCoins;
    const isNearLimit = !isLimitReached && utilizationPct >= 80;
    return {
      userId: normalizeUserKey(userId),
      dateKey: entry.dateKey,
      dailyLimitCoins: entry.dailyLimitCoins,
      usedCoins: entry.usedCoins,
      remainingCoins,
      giftsCountToday: entry.giftsCountToday,
      utilizationPct,
      isNearLimit,
      isLimitReached,
      limitReachedNotifiedToday: entry.limitReachedNotifiedToday,
      lastUpdatedAt: entry.lastUpdatedAt,
    };
  }

  public getQuotaSnapshotVersion = (): number => this.quotaVersion;

  public subscribeQuotaChanges = (listener: () => void): (() => void) => {
    this.storeSubscribers.add(listener);
    return () => {
      this.storeSubscribers.delete(listener);
    };
  };

  public onQuotaLimitReached(listener: QuotaNotificationListener): () => void {
    this.quotaNotificationListeners.add(listener);
    return () => {
      this.quotaNotificationListeners.delete(listener);
    };
  }

  private emitQuotaNotification(event: DailyQuotaNotificationEvent): void {
    this.quotaNotificationListeners.forEach((listener) => listener(event));
  }

  public getDailyQuotaStatus(userId: string, date: Date = new Date()): DailyQuotaStatus {
    const entry = this.getOrRollUserEntry(userId, date);
    return this.toDailyQuotaStatus(userId, entry);
  }

  public setUserDailyQuotaLimit(
    userId: string,
    limitCoins: number,
    date: Date = new Date()
  ): DailyQuotaStatus {
    const key = normalizeUserKey(userId);
    const current = this.getOrRollUserEntry(key, date);
    const nextLimit = clampQuotaLimit(limitCoins);
    const updated: StoredDailyUserQuota = {
      ...current,
      dailyLimitCoins: nextLimit,
      limitReachedNotifiedToday:
        current.usedCoins < nextLimit ? false : current.limitReachedNotifiedToday,
      lastUpdatedAt: Date.now(),
    };
    this.quotaStore[key] = updated;
    this.persistQuotaStore();
    return this.toDailyQuotaStatus(key, updated);
  }

  public canSendGiftWithinQuota(
    userId: string,
    coins: number,
    date: Date = new Date()
  ): DailyQuotaCheckResult {
    const status = this.getDailyQuotaStatus(userId, date);
    const safeCoins = Math.max(0, Math.round(coins));
    const projected = status.usedCoins + safeCoins;
    const wouldExceedLimit = projected > status.dailyLimitCoins;
    const wouldReachLimit = !wouldExceedLimit && projected === status.dailyLimitCoins;

    if (wouldExceedLimit) {
      const reasonEn = status.isLimitReached
        ? `Daily responsible gifting quota (${status.dailyLimitCoins.toLocaleString()} coins) reached for today.`
        : `This gift (${safeCoins.toLocaleString()} coins) exceeds your remaining daily quota (${status.remainingCoins.toLocaleString()} coins left of ${status.dailyLimitCoins.toLocaleString()}).`;
      const reasonNe = status.isLimitReached
        ? `à¤†à¤œà¤•à¥‹ à¤œà¤¿à¤®à¥à¤®à¥‡à¤µà¤¾à¤° à¤‰à¤ªà¤¹à¤¾à¤° à¤¸à¥€à¤®à¤¾ (${status.dailyLimitCoins.toLocaleString()} à¤¸à¤¿à¤•à¥à¤•à¤¾) à¤ªà¥‚à¤°à¤¾ à¤­à¤‡à¤¸à¤•à¥‡à¤•à¥‹ à¤›à¥¤`
        : `à¤¯à¥‹ à¤‰à¤ªà¤¹à¤¾à¤° (${safeCoins.toLocaleString()} à¤¸à¤¿à¤•à¥à¤•à¤¾) à¤†à¤œ à¤¬à¤¾à¤à¤•à¥€ à¤°à¤¹à¥‡à¤•à¥‹ à¤¸à¥€à¤®à¤¾ (${status.remainingCoins.toLocaleString()} à¤¸à¤¿à¤•à¥à¤•à¤¾) à¤­à¤¨à¥à¤¦à¤¾ à¤¬à¤¢à¥€ à¤›à¥¤`;

      return {
        allowed: false,
        wouldReachLimit: false,
        wouldExceedLimit: true,
        reasonEn,
        reasonNe,
        status,
      };
    }

    return {
      allowed: true,
      wouldReachLimit,
      wouldExceedLimit: false,
      reasonEn: 'Within daily gifting quota.',
      reasonNe: 'à¤¦à¥ˆà¤¨à¤¿à¤• à¤‰à¤ªà¤¹à¤¾à¤° à¤¸à¥€à¤®à¤¾à¤­à¤¿à¤¤à¥à¤° à¤›à¥¤',
      status,
    };
  }

  public notifyQuotaBlocked(
    userId: string,
    attemptedCoins: number,
    date: Date = new Date()
  ): DailyQuotaStatus {
    const key = normalizeUserKey(userId);
    const current = this.getOrRollUserEntry(key, date);
    const updated: StoredDailyUserQuota = {
      ...current,
      limitReachedNotifiedToday: true,
      lastUpdatedAt: Date.now(),
    };
    this.quotaStore[key] = updated;
    this.persistQuotaStore();
    const status = this.toDailyQuotaStatus(key, updated);
    this.emitQuotaNotification({
      userId: key,
      type: 'limit_blocked',
      attemptedCoins,
      status,
    });
    return status;
  }

  public recordGiftUsage(
    userId: string,
    coins: number,
    options?: { date?: Date; emitNotification?: boolean }
  ): DailyQuotaRecordResult {
    const key = normalizeUserKey(userId);
    const date = options?.date ?? new Date();
    const current = this.getOrRollUserEntry(key, date);
    const safeCoins = Math.max(0, Math.round(coins));
    const wasAtLimit = current.usedCoins >= current.dailyLimitCoins;
    const nextUsed = current.usedCoins + safeCoins;
    const nowAtLimit = nextUsed >= current.dailyLimitCoins;
    const justReachedLimit = !wasAtLimit && nowAtLimit;
    const shouldNotifyLimitReached =
      nowAtLimit && !current.limitReachedNotifiedToday;

    const updated: StoredDailyUserQuota = {
      ...current,
      usedCoins: nextUsed,
      giftsCountToday: current.giftsCountToday + 1,
      limitReachedNotifiedToday:
        current.limitReachedNotifiedToday || shouldNotifyLimitReached,
      lastUpdatedAt: Date.now(),
    };

    this.quotaStore[key] = updated;
    this.persistQuotaStore();

    const status = this.toDailyQuotaStatus(key, updated);
    if (shouldNotifyLimitReached && options?.emitNotification !== false) {
      this.emitQuotaNotification({
        userId: key,
        type: 'limit_reached',
        attemptedCoins: safeCoins,
        status,
      });
    }

    return {
      recorded: true,
      justReachedLimit,
      shouldNotifyLimitReached,
      status,
    };
  }

  public resetDailyQuotaUsage(userId: string, date: Date = new Date()): DailyQuotaStatus {
    const key = normalizeUserKey(userId);
    const current = this.getOrRollUserEntry(key, date);
    const reset: StoredDailyUserQuota = {
      ...current,
      usedCoins: 0,
      giftsCountToday: 0,
      limitReachedNotifiedToday: false,
      lastUpdatedAt: Date.now(),
    };
    this.quotaStore[key] = reset;
    this.persistQuotaStore();
    return this.toDailyQuotaStatus(key, reset);
  }

  public getSeasonForBsMonth(bsMonthIndex: number): BsSeasonProfile {
    return (
      BS_SEASONS.find((s) => s.months.includes(bsMonthIndex)) ?? BS_SEASONS[4]
    );
  }

  public getCurationForFestival(festivalId: string): FestivalGiftCuration | null {
    return FESTIVAL_GIFT_CURATIONS[festivalId] ?? null;
  }

  public resolveGiftSpecialAnimationLabel(
    gift: GiftItem,
    festiveEventId?: string
  ): string {
    const spec = resolveGiftAnimationSpec({
      id: 0,
      giftId: gift.id,
      category: gift.category,
      rarity: gift.rarity,
      senderUsername: 'scheduler',
      recipientName: 'Creator',
      giftName: gift.name,
      giftEmoji: gift.emoji,
      quantity: 1,
      totalCoins: gift.coinCost,
      isPremium: gift.tier === 'live_premium',
      isPreview: true,
      festiveEventId,
    });
    return spec.stageEffectLabel;
  }

  public getSeasonalCollectionForDate(
    date: Date = new Date(),
    options?: { festivalIdOverride?: string }
  ): SeasonalCollectionResult {
    const bsDate = convertAdToBs(date);
    const season = this.getSeasonForBsMonth(bsDate.monthIndex);
    const upcoming = getUpcomingNepaliFestivals(date);

    const overrideFestival = options?.festivalIdOverride
      ? upcoming.find((ev) => ev.id === options.festivalIdOverride)
      : undefined;
    const activeFestival = overrideFestival ?? upcoming[0];

    const isFestivalPreviewOverride = Boolean(
      overrideFestival && overrideFestival.id !== upcoming[0]?.id
    );
    const isExactFestivalDay = activeFestival.daysUntil === 0 && !isFestivalPreviewOverride;
    const isFestiveWindow = activeFestival.daysUntil <= 21 || isFestivalPreviewOverride;

    const curation = this.getCurationForFestival(activeFestival.id);
    const festiveProfile = resolveFestiveTriggerProfile(activeFestival.id);

    // Dynamically filter available gifts based on current BS date, active/upcoming festival & season
    const prioritizedIds: string[] = [];
    const pushUnique = (id: string) => {
      if (!prioritizedIds.includes(id)) prioritizedIds.push(id);
    };

    pushUnique(activeFestival.recommendedGiftId);
    if (curation) {
      curation.giftIds.forEach(pushUnique);
    }
    if (!isFestivalPreviewOverride) {
      season.giftIds.forEach(pushUnique);
    }

    const catalogMap = new Map(GIFT_CATALOG.map((g) => [g.id, g]));
    const gifts: SeasonalGiftItemEntry[] = [];

    for (const id of prioritizedIds) {
      const gift = catalogMap.get(id);
      if (!gift) continue;

      const isFestivalPick =
        id === activeFestival.recommendedGiftId ||
        Boolean(curation?.giftIds.includes(id));
      const shortFestivalEn = activeFestival.nameEn.split(' (')[0];
      const shortFestivalNe = activeFestival.nameNe.split(' (')[0];

      const matchReasonEn = isFestivalPick
        ? `${shortFestivalEn} Signature`
        : season.nameEn;
      const matchReasonNe = isFestivalPick
        ? `${shortFestivalNe} à¤µà¤¿à¤¶à¥‡à¤·`
        : season.nameNe;

      gifts.push({
        gift,
        matchReasonEn,
        matchReasonNe,
        isSignaturePick: id === activeFestival.recommendedGiftId,
        festiveAnimationLabel: this.resolveGiftSpecialAnimationLabel(
          gift,
          activeFestival.id
        ),
        festiveProfile,
      });
    }

    return {
      evaluatedDateIso: toLocalDateIso(date),
      bsDate,
      activeSeasonNameEn: isFestiveWindow
        ? curation?.badgeEn ?? season.nameEn
        : season.nameEn,
      activeSeasonNameNe: isFestiveWindow
        ? curation?.badgeNe ?? season.nameNe
        : season.nameNe,
      activeSeasonAccentHex: festiveProfile?.accentHex ?? season.accentHex,
      activeFestival,
      isExactFestivalDay,
      isFestiveWindow,
      isFestivalPreviewOverride,
      cronScheduleSummary:
        curation?.dispatchWindowLabelEn ?? '09:00 NPT Â· Daily Autonomous Cron',
      gifts: gifts.slice(0, 6),
    };
  }

  public previewUpcomingEventGifts(
    date: Date = new Date(),
    limit = 6
  ): UpcomingEventGiftPreview[] {
    const upcoming = getUpcomingNepaliFestivals(date).slice(0, Math.max(1, limit));
    const catalogMap = new Map(GIFT_CATALOG.map((g) => [g.id, g]));

    return upcoming.map((ev) => {
      const curation = this.getCurationForFestival(ev.id);
      const giftIdList = [
        ev.recommendedGiftId,
        ...(curation?.giftIds ?? []),
      ].filter((id, idx, arr) => arr.indexOf(id) === idx);

      const curatedGifts = giftIdList
        .map((id) => catalogMap.get(id))
        .filter((g): g is GiftItem => Boolean(g));

      const primaryGift = curatedGifts[0] ?? GIFT_CATALOG[0];
      const festiveProfile = resolveFestiveTriggerProfile(ev.id);
      const nextAdDateIso = findNextAdDateForBsDay(
        ev.bsMonthIndex,
        ev.bsDay,
        date
      );

      return {
        event: ev,
        nextAdDateIso,
        cronExpression: curation?.cronExpression ?? '15 9 * * *',
        cronTimezone: 'Asia/Kathmandu',
        isExactToday: ev.daysUntil === 0,
        isActiveWindow: ev.daysUntil <= 21,
        primaryGift,
        curatedGifts,
        festiveProfile,
        animationEffectLabel: this.resolveGiftSpecialAnimationLabel(
          primaryGift,
          ev.id
        ),
      };
    });
  }

  public triggerFestiveGiftPreview(params: {
    gift: GiftItem;
    event: UpcomingNepaliFestival;
    senderUsername: string;
    recipientName: string;
    recipientUsername?: string;
    quantity?: number;
  }): void {
    const {
      gift,
      event,
      senderUsername,
      recipientName,
      recipientUsername,
      quantity = 1,
    } = params;
    const festiveProfile = resolveFestiveTriggerProfile(event.id);
    giftAnimationEngine.enqueueFestiveGift({
      id: Date.now() + Math.floor(Math.random() * 1000),
      giftId: gift.id,
      category: gift.category,
      rarity: gift.rarity,
      senderUsername,
      recipientName,
      recipientUsername: recipientUsername ?? senderUsername,
      giftName: gift.name,
      giftEmoji: gift.emoji,
      quantity,
      totalCoins: gift.coinCost * quantity,
      isPremium: gift.tier === 'live_premium',
      isPreview: true,
      festiveEventId: event.id,
      festiveEventName: event.nameEn.split(' (')[0],
      festiveHashtag: event.hashtag,
      festiveBeatId: event.folkBeatId,
      festiveAccentHex: festiveProfile?.accentHex,
    });
  }

  public getGiftFestivalAvailability(
    gift: GiftItem,
    date: Date = new Date()
  ): {
    isFestivalTied: boolean;
    isActiveToday: boolean;
    isInSeasonWindow: boolean;
    matchedFestival: UpcomingNepaliFestival | null;
    nextAdDateIso: string | null;
    recommendedTimeLocal: string;
  } {
    const upcoming = getUpcomingNepaliFestivals(date);
    const linkedIds = gift.festivalIds ?? [];
    const matched =
      upcoming.find(
        (ev) => ev.recommendedGiftId === gift.id || linkedIds.includes(ev.id)
      ) ?? null;

    if (!matched) {
      return {
        isFestivalTied: false,
        isActiveToday: false,
        isInSeasonWindow: false,
        matchedFestival: null,
        nextAdDateIso: null,
        recommendedTimeLocal: '09:00',
      };
    }

    const bsDate = convertAdToBs(date);
    const isActiveToday = matched.daysUntil === 0;
    const isInSeasonWindow =
      isActiveToday ||
      matched.daysUntil <= 21 ||
      Boolean(gift.availableBsMonths?.includes(bsDate.monthIndex));
    const nextAdDateIso = findNextAdDateForBsDay(
      matched.bsMonthIndex,
      matched.bsDay,
      date,
      true
    );
    const curation = this.getCurationForFestival(matched.id);
    const cronParts = (curation?.cronExpression ?? '0 9 * * *').split(' ');
    const mm = String(Number(cronParts[0] ?? 0)).padStart(2, '0');
    const hh = String(Number(cronParts[1] ?? 9)).padStart(2, '0');

    return {
      isFestivalTied: true,
      isActiveToday,
      isInSeasonWindow,
      matchedFestival: matched,
      nextAdDateIso,
      recommendedTimeLocal: `${hh}:${mm}`,
    };
  }

  public getBatchGiftPresets(): BatchGiftPreset[] {
    return [
      {
        id: 'weekly_chiya',
        titleEn: 'Weekly Morning Chiya Circle',
        titleNe: 'à¤¸à¤¾à¤ªà¥à¤¤à¤¾à¤¹à¤¿à¤• à¤¬à¤¿à¤¹à¤¾à¤¨à¥€ à¤šà¤¿à¤¯à¤¾ à¤¸à¤®à¥‚à¤¹',
        subtitleEn: 'Send warm Hot Chiya every week to favorite creators',
        subtitleNe: 'à¤¹à¤°à¥‡à¤• à¤¹à¤ªà¥à¤¤à¤¾ à¤®à¤¨à¤ªà¤°à¥à¤¨à¥‡ à¤•à¥à¤°à¤¿à¤à¤Ÿà¤°à¤¹à¤°à¥‚à¤²à¤¾à¤ˆ à¤¤à¤¾à¤¤à¥‹ à¤šà¤¿à¤¯à¤¾ à¤ªà¤ à¤¾à¤‰à¤¨à¥à¤¹à¥‹à¤¸à¥',
        giftId: 'g_chiya',
        quantity: 3,
        recurrence: 'weekly',
        defaultTimeLocal: '08:00',
        accentHex: '#25F4EE',
      },
      {
        id: 'weekly_momo',
        titleEn: 'Friday Momo Treat Batch',
        titleNe: 'à¤¶à¥à¤•à¥à¤°à¤¬à¤¾à¤° à¤®à¥‹à¤®à¥‹ à¤µà¤¿à¤¶à¥‡à¤· à¤¬à¥à¤¯à¤¾à¤š',
        subtitleEn: 'Weekly appreciation treat across creators',
        subtitleNe: 'à¤¸à¤¾à¤ªà¥à¤¤à¤¾à¤¹à¤¿à¤• à¤®à¥‹à¤®à¥‹ à¤‰à¤ªà¤¹à¤¾à¤° à¤¤à¤¾à¤²à¤¿à¤•à¤¾',
        giftId: 'g_momo',
        quantity: 2,
        recurrence: 'weekly',
        defaultTimeLocal: '13:00',
        accentHex: '#FFD166',
      },
      {
        id: 'monthly_rose',
        titleEn: 'Monthly Laligurans Bouquet',
        titleNe: 'à¤®à¤¾à¤¸à¤¿à¤• à¤²à¤¾à¤²à¥€à¤—à¥à¤°à¤¾à¤à¤¸ à¤¸à¤®à¥à¤®à¤¾à¤¨',
        subtitleEn: 'Monthly supporter blessing for top creators',
        subtitleNe: 'à¤®à¤¾à¤¸à¤¿à¤• à¤µà¤¿à¤¶à¥‡à¤· à¤²à¤¾à¤²à¥€à¤—à¥à¤°à¤¾à¤à¤¸ à¤‰à¤ªà¤¹à¤¾à¤°',
        giftId: 'g_rose',
        quantity: 1,
        recurrence: 'monthly',
        defaultTimeLocal: '18:00',
        accentHex: '#F23868',
      },
      {
        id: 'monthly_sarangi',
        titleEn: 'Monthly Music & Heritage Patron',
        titleNe: 'à¤®à¤¾à¤¸à¤¿à¤• à¤¸à¤¾à¤°à¤™à¥à¤—à¥€ à¤¸à¤‚à¤°à¤•à¥à¤·à¤•',
        subtitleEn: 'Support cultural & acoustic creators monthly',
        subtitleNe: 'à¤¸à¤¾à¤‚à¤¸à¥à¤•à¥ƒà¤¤à¤¿à¤• à¤° à¤¸à¤‚à¤—à¥€à¤¤ à¤•à¥à¤°à¤¿à¤à¤Ÿà¤°à¤¹à¤°à¥‚à¤²à¤¾à¤ˆ à¤®à¤¾à¤¸à¤¿à¤• à¤¸à¤¹à¤¯à¥‹à¤—',
        giftId: 'g_sarangi',
        quantity: 1,
        recurrence: 'monthly',
        defaultTimeLocal: '19:30',
        accentHex: '#9B5DE5',
      },
    ];
  }

  public buildBatchGiftRules(input: CreateBatchGiftInput): BatchGiftPlanResult {
    const cleanMe = normalizeUserKey(input.myUsername);
    const eligibleCreators = input.creators.filter(
      (c) => !c.isBlocked && normalizeUserKey(c.username) !== cleanMe
    );

    const now = Date.now();
    const batchId = `batch_${now}`;
    const batchLabel = input.title.trim() || `${input.gift.name} Batch`;
    const qty = Math.max(1, Math.min(99, Math.round(input.quantity)));
    const reserve = Math.max(0, Math.round(input.minReserveCoins ?? DEFAULT_AUTONOMOUS_GUARDRAILS.minReserveCoins));
    const quotaStatus = this.getDailyQuotaStatus(input.myUsername);
    const triggerMode = input.triggerMode ?? 'recurring_day';

    const nextTriggerDateIso = resolveNextTriggerDateIso({
      triggerMode,
      recurrence: input.recurrence,
      targetDateIso: input.startDateIso,
    });

    const rules: AutonomousGiftRule[] = eligibleCreators.map((creator, idx) => ({
      id: `auto_rule_${batchId}_${idx}_${creator.id}`,
      batchId,
      batchLabel,
      title: batchLabel,
      recipientCreatorId: creator.id,
      recipientName: creator.displayName,
      recipientUsername: creator.username,
      recipientGender: creator.gender,
      giftId: input.gift.id,
      giftName: input.gift.name,
      giftEmoji: input.gift.emoji,
      giftCategory: input.gift.category,
      unitCoinCost: input.gift.coinCost,
      quantity: qty,
      triggerMode,
      recurrence: input.recurrence,
      targetDateIso: input.startDateIso,
      sendTimeLocal: input.sendTimeLocal || '08:00',
      timezone: 'Asia/Kathmandu',
      note:
        input.note?.trim() ||
        `Scheduled ${input.recurrence} batch gift (${input.gift.name} Ã—${qty})`,
      guardrails: {
        ...DEFAULT_AUTONOMOUS_GUARDRAILS,
        minReserveCoins: reserve,
        maxDailySpendCoins: Math.max(
          quotaStatus.dailyLimitCoins,
          DEFAULT_AUTONOMOUS_GUARDRAILS.maxDailySpendCoins
        ),
      },
      status: 'active',
      nextTriggerDateIso,
      lastExecutedDateKey: null,
      lastExecutedAt: null,
      executionCount: 0,
      totalCoinsSpent: 0,
      createdAt: now + idx,
      updatedAt: now + idx,
    }));

    const perRuleCoins = input.gift.coinCost * qty;
    const totalCoinsPerCycle = perRuleCoins * rules.length;
    const monthlyMultiplier =
      input.recurrence === 'weekly'
        ? 4.33
        : input.recurrence === 'monthly'
          ? 1
          : 1 / 12;
    const weeklyMultiplier =
      input.recurrence === 'weekly'
        ? 1
        : input.recurrence === 'monthly'
          ? 1 / 4.33
          : 1 / 52;

    return {
      batchId,
      batchLabel,
      rules,
      totalCoinsPerCycle,
      weeklyCoinsEstimate: Math.round(totalCoinsPerCycle * weeklyMultiplier),
      monthlyCoinsEstimate: Math.round(totalCoinsPerCycle * monthlyMultiplier),
      creatorCount: rules.length,
    };
  }

  public summarizeBatchGifting(rules: AutonomousGiftRule[]): BatchGiftVisualSummary {
    const activeRules = rules.filter((r) => r.status === 'active');
    const uniqueCreators = new Set(
      activeRules.map((r) => normalizeUserKey(r.recipientUsername))
    );

    const toMonthlyMultiplier = (recurrence: AutonomousGiftRecurrence): number => {
      switch (recurrence) {
        case 'weekly':
          return 4.33;
        case 'monthly':
          return 1;
        case 'yearly':
        case 'festival_yearly':
          return 1 / 12;
        case 'once':
        default:
          return 0;
      }
    };

    const toWeeklyMultiplier = (recurrence: AutonomousGiftRecurrence): number => {
      switch (recurrence) {
        case 'weekly':
          return 1;
        case 'monthly':
          return 1 / 4.33;
        case 'yearly':
        case 'festival_yearly':
          return 1 / 52;
        case 'once':
        default:
          return 0;
      }
    };

    let weeklyCoinCommitment = 0;
    let monthlyCoinCommitment = 0;

    const cadenceMap = new Map<AutonomousGiftRecurrence, BatchCadenceSummary>();
    for (const rule of activeRules) {
      const cycleCoins = rule.unitCoinCost * Math.max(1, rule.quantity);
      const weeklyEq = cycleCoins * toWeeklyMultiplier(rule.recurrence);
      const monthlyEq = cycleCoins * toMonthlyMultiplier(rule.recurrence);
      weeklyCoinCommitment += weeklyEq;
      monthlyCoinCommitment += monthlyEq;

      const prev = cadenceMap.get(rule.recurrence) ?? {
        cadence: rule.recurrence,
        ruleCount: 0,
        coinsPerCycle: 0,
        monthlyEquivalentCoins: 0,
      };
      cadenceMap.set(rule.recurrence, {
        cadence: rule.recurrence,
        ruleCount: prev.ruleCount + 1,
        coinsPerCycle: prev.coinsPerCycle + cycleCoins,
        monthlyEquivalentCoins: Math.round(prev.monthlyEquivalentCoins + monthlyEq),
      });
    }

    // Group rules into batches (either explicit batchId, or single/shared recurring series)
    const groupMap = new Map<string, AutonomousGiftRule[]>();
    for (const rule of rules) {
      const key = rule.batchId || `single_${rule.id}`;
      const list = groupMap.get(key) ?? [];
      list.push(rule);
      groupMap.set(key, list);
    }

    const batches: BatchGroupSummary[] = Array.from(groupMap.entries())
      .map(([batchId, grp]) => {
        const lead = grp[0];
        const activeInGroup = grp.filter((r) => r.status === 'active');
        const pausedInGroup = grp.filter((r) => r.status === 'paused');
        const coinsPerCycle = grp.reduce(
          (sum, r) => sum + r.unitCoinCost * Math.max(1, r.quantity),
          0
        );
        const monthlyEquivalentCoins = Math.round(
          grp.reduce(
            (sum, r) =>
              sum +
              r.unitCoinCost *
                Math.max(1, r.quantity) *
                toMonthlyMultiplier(r.recurrence),
            0
          )
        );
        const sortedDates = [...grp]
          .map((r) => r.nextTriggerDateIso)
          .sort((a, b) => a.localeCompare(b));

        return {
          batchId,
          title: lead.batchLabel || lead.title,
          giftEmoji: lead.giftEmoji,
          giftName: lead.giftName,
          recurrence: lead.recurrence,
          creatorIds: grp.map((r) => r.recipientCreatorId),
          creatorUsernames: grp.map((r) => r.recipientUsername),
          creatorNames: grp.map((r) => r.recipientName),
          ruleIds: grp.map((r) => r.id),
          coinsPerCycle,
          monthlyEquivalentCoins,
          activeCount: activeInGroup.length,
          pausedCount: pausedInGroup.length,
          nextTriggerDateIso: sortedDates[0] ?? lead.nextTriggerDateIso,
          sendTimeLocal: lead.sendTimeLocal,
        };
      })
      .sort((a, b) => {
        if (b.creatorIds.length !== a.creatorIds.length) {
          return b.creatorIds.length - a.creatorIds.length;
        }
        return a.nextTriggerDateIso.localeCompare(b.nextTriggerDateIso);
      });

    const nextUpcomingDispatch =
      [...activeRules].sort((a, b) =>
        `${a.nextTriggerDateIso}T${a.sendTimeLocal}`.localeCompare(
          `${b.nextTriggerDateIso}T${b.sendTimeLocal}`
        )
      )[0] ?? null;

    return {
      totalBatches: batches.filter((b) => b.creatorIds.length > 1 || b.batchId.startsWith('batch_')).length,
      totalScheduledRules: rules.length,
      totalActiveRules: activeRules.length,
      uniqueCreatorsCovered: uniqueCreators.size,
      weeklyCoinCommitment: Math.round(weeklyCoinCommitment),
      monthlyCoinCommitment: Math.round(monthlyCoinCommitment),
      cadenceBreakdown: Array.from(cadenceMap.values()).sort(
        (a, b) => b.monthlyEquivalentCoins - a.monthlyEquivalentCoins
      ),
      batches,
      nextUpcomingDispatch,
    };
  }

  public analyzeInteractionHistoryForSmartScheduling(params: {
    creators: CreatorProfile[];
    giftHistory: GiftHistoryRecord[];
    creatorAffinity: Record<string, number>;
    genreAffinity: Record<string, number>;
    conversations: Conversation[];
    existingRules: AutonomousGiftRule[];
    userId: string;
    referenceDate?: Date;
  }): SmartScheduleAnalysisReport {
    const {
      creators,
      giftHistory,
      creatorAffinity,
      genreAffinity,
      conversations,
      existingRules,
      userId,
      referenceDate = new Date(),
    } = params;

    const todayMid = new Date(
      referenceDate.getFullYear(),
      referenceDate.getMonth(),
      referenceDate.getDate(),
      12,
      0,
      0,
      0
    );
    const quota = this.getDailyQuotaStatus(userId, referenceDate);

    // Known Nepal creator birthdays (monthIndex 0..11, day 1..31) & fallback hash for custom creators
    const CREATOR_BIRTHDAY_MMDD: Record<string, { month0: number; day: number }> = {
      sita_pokhara: { month0: 11, day: 12 }, // Dec 12 (Birthday)
      momo_dai: { month0: 11, day: 19 }, // Dec 19 (Birthday)
      sarangi_sessions: { month0: 6, day: 9 }, // Jul 9 (Jan Anniversary comes first)
      mustang_rider: { month0: 1, day: 4 }, // Feb 4 (Birthday)
      ktm_comedy_club: { month0: 7, day: 27 }, // Aug 27 (Feb Anniversary comes first)
      nep_tech_lab: { month0: 0, day: 22 }, // Jan 22 (Birthday)
      everest_runner: { month0: 9, day: 14 }, // Oct 14 (Apr Anniversary comes first)
      thamel_threads: { month0: 11, day: 15 }, // Dec 15 (Birthday)
      pubg_nepal_pro: { month0: 0, day: 16 }, // Jan 16 (Birthday)
      maya_melodies: { month0: 4, day: 24 }, // May 24 (Dec Anniversary comes first)
    };

    const MONTH_NAME_TO_0: Record<string, number> = {
      jan: 0,
      feb: 1,
      mar: 2,
      apr: 3,
      may: 4,
      jun: 5,
      jul: 6,
      aug: 7,
      sep: 8,
      oct: 9,
      nov: 10,
      dec: 11,
    };

    const resolveNextOccurrence = (month0: number, day: number): { dateIso: string; daysUntil: number; dateObj: Date } => {
      const y = todayMid.getFullYear();
      const candidateThisYear = new Date(y, month0, day, 12, 0, 0, 0);
      const diffThisYear = Math.round(
        (candidateThisYear.getTime() - todayMid.getTime()) / 86_400_000
      );
      const targetDate =
        diffThisYear >= 0
          ? candidateThisYear
          : new Date(y + 1, month0, day, 12, 0, 0, 0);
      const daysUntil = Math.max(
        0,
        Math.round((targetDate.getTime() - todayMid.getTime()) / 86_400_000)
      );
      return {
        dateIso: toLocalDateIso(targetDate),
        daysUntil,
        dateObj: targetDate,
      };
    };

    const parseAnniversaryDay = (creator: CreatorProfile): { month0: number; day: number; joinedYear: number } => {
      const raw = (creator.joinedAt || '').trim();
      const match = /^([A-Za-z]{3})\s+(\d{4})$/.exec(raw);
      const month0 = match
        ? MONTH_NAME_TO_0[match[1].toLowerCase()] ?? 2
        : 2;
      const joinedYear = match ? Number(match[2]) : 2023;
      const seedNum = creator.username
        .split('')
        .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
      const day = ((seedNum % 24) + 3); // stable day 3..26
      return { month0, day, joinedYear };
    };

    const topGenreEntry = Object.entries(genreAffinity).sort((a, b) => b[1] - a[1])[0];
    const topAffinityGenre = topGenreEntry?.[0] ?? 'food';

    const cleanMe = normalizeUserKey(userId);
    const eligible = creators.filter(
      (c) => !c.isBlocked && normalizeUserKey(c.username) !== cleanMe
    );

    const suggestions: SmartGiftSuggestion[] = eligible.map((creator) => {
      const key = normalizeUserKey(creator.username);
      const creatorGifts = giftHistory.filter(
        (g) => normalizeUserKey(g.peerUsername) === key
      );
      const sentToCreator = creatorGifts.filter((g) => g.direction === 'sent');
      const pastGiftsCount = creatorGifts.length;
      const pastCoinsGifted = sentToCreator.reduce((sum, g) => sum + g.coinCost, 0);
      const affinityVal = creatorAffinity[creator.id] ?? 0;
      const genreVal = genreAffinity[creator.genreKey.toLowerCase()] ?? 0;
      const convo = conversations.find(
        (cv) => normalizeUserKey(cv.peerUsername) === key || cv.peerId === creator.id
      );

      // Compute 0-100 interaction match score from gift history, affinity, follows & DMs
      const rawScore =
        38 +
        Math.min(26, pastGiftsCount * 11) +
        Math.min(14, Math.round(pastCoinsGifted / 35)) +
        Math.min(12, affinityVal * 3) +
        (creator.isFollowing ? 8 : 0) +
        (convo ? 7 : 0) +
        Math.min(6, Math.round(genreVal * 1.5));
      const interactionScore = Math.max(42, Math.min(99, rawScore));

      // Compute both Birthday & Creator Anniversary windows, choose the nearest upcoming milestone
      const bdaySpec = CREATOR_BIRTHDAY_MMDD[key] ?? {
        month0: (creator.id.charCodeAt(0) + 5) % 12,
        day: ((creator.username.length * 3) % 25) + 2,
      };
      const nextBday = resolveNextOccurrence(bdaySpec.month0, bdaySpec.day);

      const annivSpec = parseAnniversaryDay(creator);
      const nextAnniv = resolveNextOccurrence(annivSpec.month0, annivSpec.day);

      const useBirthday = nextBday.daysUntil <= nextAnniv.daysUntil;
      const chosen = useBirthday ? nextBday : nextAnniv;
      const bsDate = convertAdToBs(chosen.dateObj);
      const yearsCount = Math.max(
        1,
        chosen.dateObj.getFullYear() - annivSpec.joinedYear
      );

      const occasionType: SmartScheduleOccasionType = useBirthday
        ? 'creator_birthday'
        : 'creator_anniversary';

      const occasionLabelEn = useBirthday
        ? 'Creator Birthday'
        : `${yearsCount}-Year Creator Anniversary`;
      const occasionLabelNe = useBirthday
        ? 'à¤•à¥à¤°à¤¿à¤à¤Ÿà¤° à¤œà¤¨à¥à¤®à¤¦à¤¿à¤¨'
        : `${toNepaliDigits(yearsCount)} à¤µà¤°à¥à¤·à¥‡ à¤•à¥à¤°à¤¿à¤à¤Ÿà¤° à¤µà¤¾à¤°à¥à¤·à¤¿à¤•à¥‹à¤¤à¥à¤¸à¤µ`;

      const milestoneDetailEn = useBirthday
        ? `Optimal birthday celebration window (${chosen.dateIso})`
        : `Joined ${creator.joinedAt || '2023'} Â· Anniversary celebration (${chosen.dateIso})`;
      const milestoneDetailNe = useBirthday
        ? `à¤¶à¥à¤­à¤•à¤¾à¤®à¤¨à¤¾ à¤‰à¤ªà¤¹à¤¾à¤°à¤•à¤¾ à¤²à¤¾à¤—à¤¿ à¤‰à¤ªà¤¯à¥à¤•à¥à¤¤ à¤œà¤¨à¥à¤®à¤¦à¤¿à¤¨ à¤®à¤¿à¤¤à¤¿ (${chosen.dateIso})`
        : `à¤†à¤¬à¤¦à¥à¤§ ${creator.joinedAt || 'à¥¨à¥¦à¥¨à¥©'} Â· à¤µà¤¾à¤°à¥à¤·à¤¿à¤•à¥‹à¤¤à¥à¤¸à¤µ à¤®à¤¿à¤¤à¤¿ (${chosen.dateIso})`;

      // Build human-readable interaction signals
      const signalsEn: string[] = [];
      const signalsNe: string[] = [];
      if (sentToCreator.length > 0) {
        signalsEn.push(
          `Sent ${sentToCreator.length} gift${sentToCreator.length > 1 ? 's' : ''} (${pastCoinsGifted.toLocaleString()} ðŸª™)`
        );
        signalsNe.push(
          `${sentToCreator.length} à¤‰à¤ªà¤¹à¤¾à¤° à¤ªà¤ à¤¾à¤‡à¤à¤•à¥‹ (${pastCoinsGifted.toLocaleString()} ðŸª™)`
        );
      }
      if (creator.isFollowing) {
        signalsEn.push('Following & feed affinity match');
        signalsNe.push('à¤«à¤²à¥‹ à¤—à¤°à¤¿à¤à¤•à¥‹ à¤° à¤«à¤¿à¤¡ à¤°à¥à¤šà¤¿ à¤®à¤¿à¤²à¥à¤¨à¥‡');
      }
      if (convo) {
        signalsEn.push('Active direct chat history');
        signalsNe.push('à¤¸à¤•à¥à¤°à¤¿à¤¯ à¤šà¥à¤¯à¤¾à¤Ÿ à¤¸à¤‚à¤µà¤¾à¤¦ à¤‡à¤¤à¤¿à¤¹à¤¾à¤¸');
      }
      if (genreVal >= 2) {
        signalsEn.push(`Matches your ${creator.genreKey} interest`);
        signalsNe.push(`à¤¤à¤ªà¤¾à¤ˆà¤‚à¤•à¥‹ ${creator.genreKey} à¤°à¥à¤šà¤¿à¤¸à¤à¤— à¤®à¤¿à¤²à¥à¤¦à¥‹`);
      }
      if (signalsEn.length === 0) {
        signalsEn.push(`Trending ${creator.genreKey} creator in ${creator.location}`);
        signalsNe.push(`${creator.location} à¤•à¤¾ à¤²à¥‹à¤•à¤ªà¥à¤°à¤¿à¤¯ ${creator.genreKey} à¤•à¥à¤°à¤¿à¤à¤Ÿà¤°`);
      }

      // Pick optimal gift based on past gifts, creator genre & daily quota headroom
      const lastSentGift = sentToCreator[0];
      const preferredByCategory = lastSentGift?.giftCategory
        ? GIFT_CATALOG.find(
            (g) =>
              g.category === lastSentGift.giftCategory &&
              g.coinCost <= Math.max(100, quota.dailyLimitCoins)
          )
        : undefined;
      const genreGiftMap: Record<string, string> = {
        music: 'g_sarangi',
        travel: 'g_marigold',
        food: 'g_momo',
        fashion: 'g_dhaka',
        comedy: 'g_chiya',
        gaming: 'g_lantern',
        sports: 'g_selroti',
        technology: 'g_chiya',
        lifestyle: 'g_rose',
      };
      const genreFallbackGift =
        GIFT_CATALOG.find(
          (g) => g.id === genreGiftMap[creator.genreKey.toLowerCase()]
        ) ??
        GIFT_CATALOG.find((g) => g.id === 'g_rose') ??
        GIFT_CATALOG[0];

      const recommendedGift = preferredByCategory ?? genreFallbackGift;
      const recommendedQuantity = recommendedGift.coinCost <= 10 ? 2 : 1;
      const totalCost = recommendedGift.coinCost * recommendedQuantity;
      const quotaFriendly = totalCost <= Math.max(quota.remainingCoins, quota.dailyLimitCoins);

      const alreadyScheduled = existingRules.some(
        (r) =>
          normalizeUserKey(r.recipientUsername) === key &&
          r.status === 'active' &&
          r.targetDateIso === chosen.dateIso
      );

      return {
        id: `smart_${creator.id}_${occasionType}_${chosen.dateIso}`,
        creator,
        occasionType,
        occasionLabelEn,
        occasionLabelNe,
        milestoneDetailEn,
        milestoneDetailNe,
        suggestedDateIso: chosen.dateIso,
        bsDateLabelEn: `${bsDate.day} ${bsDate.monthNameEn} ${bsDate.year} BS`,
        bsDateLabelNe: `${toNepaliDigits(bsDate.day)} ${bsDate.monthNameNe} ${toNepaliDigits(bsDate.year)} à¤µà¤¿.à¤¸à¤‚.`,
        daysUntil: chosen.daysUntil,
        recommendedTimeLocal: useBirthday ? '09:00' : '19:00',
        interactionScore,
        interactionSignalsEn: signalsEn.slice(0, 3),
        interactionSignalsNe: signalsNe.slice(0, 3),
        pastGiftsCount,
        pastCoinsGifted,
        recommendedGift,
        recommendedQuantity,
        recommendedRecurrence: 'yearly',
        alreadyScheduled,
        quotaFriendly,
      };
    });

    suggestions.sort((a, b) => {
      // Prioritize high interaction score + near-term upcoming milestone
      const rankA = a.interactionScore - Math.min(20, a.daysUntil * 0.12);
      const rankB = b.interactionScore - Math.min(20, b.daysUntil * 0.12);
      return rankB - rankA;
    });

    return {
      analyzedGiftsCount: giftHistory.length,
      analyzedConversationsCount: conversations.length,
      topAffinityGenre,
      suggestions,
    };
  }

  public computeAutonomousGiftAnalytics(params: {
    rules: AutonomousGiftRule[];
    logs: AutonomousGiftLogRecord[];
    creators: CreatorProfile[];
    giftHistory: GiftHistoryRecord[];
    conversations: Conversation[];
    timeframeDays?: 14 | 30 | 'all';
    directionFilter?: 'all' | 'dispatched' | 'received';
    referenceDate?: Date;
  }): AutonomousGiftAnalyticsReport {
    const {
      rules,
      logs,
      creators,
      giftHistory,
      conversations,
      timeframeDays = 14,
      directionFilter = 'all',
      referenceDate = new Date(),
    } = params;

    const nowMs = referenceDate.getTime();
    const cutoffMs =
      timeframeDays === 'all' ? 0 : nowMs - timeframeDays * 86_400_000;

    const filteredLogs = logs.filter((log) => {
      if (directionFilter !== 'all' && log.direction !== directionFilter) return false;
      if (timeframeDays !== 'all' && log.status !== 'pending' && log.timestamp < cutoffMs) {
        return false;
      }
      return true;
    });

    const deliveredLogs = filteredLogs.filter((l) => l.status === 'processed');
    const pendingLogs = filteredLogs.filter((l) => l.status === 'pending');
    const skippedLogs = filteredLogs.filter((l) => l.status === 'skipped_guardrail');
    const failedLogs = filteredLogs.filter((l) => l.status === 'failed');

    const deliveredCount = deliveredLogs.length;
    const pendingCount = pendingLogs.length;
    const skippedCount = skippedLogs.length;
    const failedCount = failedLogs.length;
    const totalAttempts = deliveredCount + skippedCount + failedCount;

    const deliverySuccessRatePct =
      totalAttempts > 0
        ? Math.round((deliveredCount / totalAttempts) * 1000) / 10
        : 100;

    const totalCoinsSettled = deliveredLogs.reduce((sum, l) => sum + l.coinCost, 0);
    const dispatchedCoinsSettled = deliveredLogs
      .filter((l) => l.direction === 'dispatched')
      .reduce((sum, l) => sum + l.coinCost, 0);
    const receivedCoinsSettled = deliveredLogs
      .filter((l) => l.direction === 'received')
      .reduce((sum, l) => sum + l.coinCost, 0);
    const totalCreatorCredits = deliveredLogs.reduce(
      (sum, l) => sum + l.creatorCreditedCoins,
      0
    );

    // Build chronological daily series for D3 (grouped by scheduledDateKey)
    const dateBucketMap = new Map<string, AutonomousGiftLogRecord[]>();
    for (const log of filteredLogs) {
      const list = dateBucketMap.get(log.scheduledDateKey) ?? [];
      list.push(log);
      dateBucketMap.set(log.scheduledDateKey, list);
    }

    const sortedDateKeys = Array.from(dateBucketMap.keys()).sort((a, b) =>
      a.localeCompare(b)
    );
    const monthShortEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    let cumulativeDelivered = 0;
    let cumulativeAttempts = 0;

    const deliverySeries: AutonomousDeliverySeriesPoint[] = sortedDateKeys.map((dateKey) => {
      const bucket = dateBucketMap.get(dateKey) ?? [];
      const pCount = bucket.filter((l) => l.status === 'processed').length;
      const sCount = bucket.filter((l) => l.status === 'skipped_guardrail').length;
      const fCount = bucket.filter((l) => l.status === 'failed').length;
      const qCount = bucket.filter((l) => l.status === 'pending').length;
      const attempts = pCount + sCount + fCount;

      cumulativeDelivered += pCount;
      cumulativeAttempts += attempts;

      const dObj = parseIsoDateLocal(dateKey);
      const bs = convertAdToBs(dObj);
      const shortLabelEn = `${monthShortEn[dObj.getMonth()]} ${dObj.getDate()}`;
      const shortLabelNe = `${toNepaliDigits(bs.day)} ${bs.monthNameNe.slice(0, 4)}`;

      return {
        dateKey,
        shortLabelEn,
        shortLabelNe,
        bsShortEn: `${bs.day} ${bs.monthNameEn}`,
        bsShortNe: `${toNepaliDigits(bs.day)} ${bs.monthNameNe}`,
        attemptedCount: attempts,
        processedCount: pCount,
        skippedCount: sCount,
        failedCount: fCount,
        pendingCount: qCount,
        successRatePct:
          attempts > 0 ? Math.round((pCount / attempts) * 1000) / 10 : null,
        cumulativeSuccessRatePct:
          cumulativeAttempts > 0
            ? Math.round((cumulativeDelivered / cumulativeAttempts) * 1000) / 10
            : 100,
        coinsSettled: bucket
          .filter((l) => l.status === 'processed')
          .reduce((sum, l) => sum + l.coinCost, 0),
      };
    });

    const totalForDist = Math.max(1, filteredLogs.length);
    const statusDistribution: AutonomousStatusSlice[] = (
      [
        { status: 'processed' as const, count: deliveredCount, color: '#22C55E' },
        { status: 'pending' as const, count: pendingCount, color: '#25F4EE' },
        { status: 'skipped_guardrail' as const, count: skippedCount, color: '#FFD166' },
        { status: 'failed' as const, count: failedCount, color: '#F23868' },
      ] as const
    ).map((item) => ({
      ...item,
      pct: Math.round((item.count / totalForDist) * 100),
    }));

    // Engagement signals per peer (reciprocal gifts + active chat + following)
    const creatorMap = new Map(
      creators.map((c) => [normalizeUserKey(c.username), c])
    );
    const chatPeers = new Set(
      conversations.map((cv) => normalizeUserKey(cv.peerUsername))
    );
    const reciprocalCountByPeer = new Map<string, number>();
    for (const gh of giftHistory) {
      if (gh.direction === 'received') {
        const k = normalizeUserKey(gh.peerUsername);
        reciprocalCountByPeer.set(k, (reciprocalCountByPeer.get(k) ?? 0) + 1);
      }
    }

    // Trigger Mode Breakdown
    const triggerModes: AutonomousGiftTriggerMode[] = [
      'recurring_day',
      'bs_festival',
      'gregorian_date',
      'creator_anniversary',
    ];
    const triggerBreakdown: AutonomousTriggerBreakdown[] = triggerModes
      .map((mode) => {
        const modeLogs = filteredLogs.filter((l) => l.triggerMode === mode);
        const proc = modeLogs.filter((l) => l.status === 'processed');
        const attempts = modeLogs.filter((l) => l.status !== 'pending').length;
        const peers = new Set(modeLogs.map((l) => normalizeUserKey(l.peerUsername)));
        return {
          triggerMode: mode,
          totalAttempts: attempts,
          processedCount: proc.length,
          successRatePct:
            attempts > 0 ? Math.round((proc.length / attempts) * 1000) / 10 : 100,
          coinsSettled: proc.reduce((sum, l) => sum + l.coinCost, 0),
          engagedCreatorsCount: peers.size,
        };
      })
      .filter((item) => item.totalAttempts > 0 || item.processedCount > 0);

    // Creator Leaderboard & Reciprocal Engagement Rate
    const logsByPeer = new Map<string, AutonomousGiftLogRecord[]>();
    for (const log of filteredLogs) {
      const k = normalizeUserKey(log.peerUsername);
      const list = logsByPeer.get(k) ?? [];
      list.push(log);
      logsByPeer.set(k, list);
    }

    let engagedRecipientsCount = 0;
    let activeChatRecipientsCount = 0;

    const creatorLeaderboard: AutonomousCreatorEngagementRow[] = Array.from(
      logsByPeer.entries()
    )
      .map(([peerKey, peerLogs]) => {
        const lead = peerLogs[0];
        const profile = creatorMap.get(peerKey);
        const delivered = peerLogs.filter((l) => l.status === 'processed');
        const attempts = peerLogs.filter((l) => l.status !== 'pending').length;
        const reciprocalGiftsCount = reciprocalCountByPeer.get(peerKey) ?? 0;
        const hasActiveChat = chatPeers.has(peerKey);
        const isFollowing = Boolean(profile?.isFollowing);

        if (reciprocalGiftsCount > 0 || hasActiveChat || isFollowing) {
          engagedRecipientsCount += 1;
        }
        if (hasActiveChat) {
          activeChatRecipientsCount += 1;
        }

        return {
          username: lead.peerUsername,
          displayName: profile?.displayName ?? lead.peerDisplayName,
          genreKey: profile?.genreKey,
          totalLogs: peerLogs.length,
          deliveredCount: delivered.length,
          successRatePct:
            attempts > 0 ? Math.round((delivered.length / attempts) * 1000) / 10 : 100,
          totalCoins: delivered.reduce((sum, l) => sum + l.coinCost, 0),
          creatorCreditedCoins: delivered.reduce(
            (sum, l) => sum + l.creatorCreditedCoins,
            0
          ),
          reciprocalGiftsCount,
          hasActiveChat,
          isFollowing,
        };
      })
      .sort((a, b) => b.totalCoins - a.totalCoins || b.deliveredCount - a.deliveredCount);

    const totalRecipientsCount = creatorLeaderboard.length;
    const reciprocalEngagementRatePct =
      totalRecipientsCount > 0
        ? Math.round((engagedRecipientsCount / totalRecipientsCount) * 100)
        : 0;

    return {
      timeframeDays,
      directionFilter,
      totalRules: rules.length,
      activeRulesCount: rules.filter((r) => r.status === 'active').length,
      pausedRulesCount: rules.filter((r) => r.status === 'paused').length,
      totalLogsCount: filteredLogs.length,
      totalAttempts,
      deliveredCount,
      pendingCount,
      skippedCount,
      failedCount,
      deliverySuccessRatePct,
      totalCoinsSettled,
      dispatchedCoinsSettled,
      receivedCoinsSettled,
      totalCreatorCredits,
      reciprocalEngagementRatePct,
      engagedRecipientsCount,
      totalRecipientsCount,
      activeChatRecipientsCount,
      guardrailsSavedCount: skippedCount + failedCount,
      deliverySeries,
      statusDistribution,
      triggerBreakdown,
      creatorLeaderboard,
    };
  }
}

export const giftScheduler = new GiftScheduler();

export function useDailyGiftQuota(userId: string): DailyQuotaStatus {
  useSyncExternalStore(
    giftScheduler.subscribeQuotaChanges,
    giftScheduler.getQuotaSnapshotVersion,
    giftScheduler.getQuotaSnapshotVersion
  );
  return giftScheduler.getDailyQuotaStatus(userId);
}

