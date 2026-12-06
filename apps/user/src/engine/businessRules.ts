/**
 * Centralized, pure, deterministic business rules & policy helpers for AVYRA.
 * Never invents unapproved fees, taxes, or payout deductions.
 */

import { PK_RULES } from './AVYRAAlgorithms';

export const COIN_PURCHASE_PLATFORM_FEE_RATIO = 0.1;
export const SHORT_FEED_DEFAULT_MAX_COINS = 99; // Strictly under 100 coins (< 100) for all creators
export const SHORT_FEED_MAX_COINS_EXCLUSIVE_BOUND = 100;
export const SHORT_FEED_EXTENDED_FOLLOWER_THRESHOLD = 100_000;
export const SHORT_FEED_EXTENDED_MAX_COINS = 99;
export const LIVE_ACCESS_FOLLOWER_THRESHOLD = 1_000; // Must strictly exceed (> 1,000)
export const CREATOR_MIN_WITHDRAWAL_COINS = 2_000;

export interface CoinPurchaseBreakdown {
  isValid: boolean;
  error?: string;
  grossAmountNpr: number;
  platformFeeRatio: number;
  platformFeePct: number;
  platformFeeNpr: number;
  remainingCoinValueNpr: number;
  providerFeeNpr: number | null;
  providerFeeNote: string;
  taxNpr: number | null;
  taxNote: string;
  baseCoins: number;
  bonusCoins: number;
  totalCoinsCredited: number;
}

export function roundCurrency(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

/**
 * Approved Coin Purchase Rule:
 * - Deducts / accounts 10% platform fee on the purchase amount.
 *   Example: NPR 1,000 -> 10% platform fee = NPR 100 -> Remaining coin value = NPR 900.
 * - Payment provider processing fees & statutory taxes are tracked separately and never fabricated.
 */
export function computeCoinPurchaseBreakdown(
  grossAmountNpr: number,
  options?: {
    baseCoins?: number;
    bonusCoins?: number;
    providerName?: string;
    providerFeeNpr?: number | null;
    taxNpr?: number | null;
  }
): CoinPurchaseBreakdown {
  const validAmount = Number.isFinite(grossAmountNpr) && grossAmountNpr > 0;
  const baseCoins = Math.max(0, Math.round(options?.baseCoins ?? 0));
  const bonusCoins = Math.max(0, Math.round(options?.bonusCoins ?? 0));

  if (!validAmount) {
    return {
      isValid: false,
      error: 'Purchase amount must be a positive number greater than 0.',
      grossAmountNpr: 0,
      platformFeeRatio: COIN_PURCHASE_PLATFORM_FEE_RATIO,
      platformFeePct: 10,
      platformFeeNpr: 0,
      remainingCoinValueNpr: 0,
      providerFeeNpr: null,
      providerFeeNote: 'Displayed separately at gateway checkout if applicable',
      taxNpr: null,
      taxNote: 'Calculated by gateway / jurisdiction if applicable',
      baseCoins,
      bonusCoins,
      totalCoinsCredited: baseCoins + bonusCoins,
    };
  }

  const normalizedGross = roundCurrency(grossAmountNpr);
  const platformFeeNpr = roundCurrency(normalizedGross * COIN_PURCHASE_PLATFORM_FEE_RATIO);
  const remainingCoinValueNpr = roundCurrency(normalizedGross - platformFeeNpr);

  return {
    isValid: true,
    grossAmountNpr: normalizedGross,
    platformFeeRatio: COIN_PURCHASE_PLATFORM_FEE_RATIO,
    platformFeePct: 10,
    platformFeeNpr,
    remainingCoinValueNpr,
    providerFeeNpr:
      typeof options?.providerFeeNpr === 'number' && Number.isFinite(options.providerFeeNpr)
        ? roundCurrency(Math.max(0, options.providerFeeNpr))
        : null,
    providerFeeNote: options?.providerName
      ? `${options.providerName} gateway fee (if charged by provider) is shown separately`
      : 'Gateway processing fee shown separately at payment confirmation',
    taxNpr:
      typeof options?.taxNpr === 'number' && Number.isFinite(options.taxNpr)
        ? roundCurrency(Math.max(0, options.taxNpr))
        : null,
    taxNote: 'Applicable local taxes handled separately by payment processor',
    baseCoins,
    bonusCoins,
    totalCoinsCredited: baseCoins + bonusCoins,
  };
}

export interface ShortFeedGiftEligibility {
  recipientFollowersCount: number;
  defaultMaxCoins: number;
  extendedUnlocked: boolean;
  maxAllowedCoins: number;
  liveExclusiveMinCoins: number;
  requiredFollowersForExtended: number;
  followersRemaining: number;
}

/**
 * Short Feed Gift Rule:
 * - Short Feed allows ONLY gifts strictly under 100 coins (1–99 coins) for ALL creators.
 * - All gifts 100 coins and above are unlocked exclusively in LIVE rooms (where ALL gifts are available).
 */
export function getShortFeedGiftEligibility(
  recipientFollowersCount: number
): ShortFeedGiftEligibility {
  const safeFollowers =
    Number.isFinite(recipientFollowersCount) && recipientFollowersCount > 0
      ? Math.floor(recipientFollowersCount)
      : 0;

  return {
    recipientFollowersCount: safeFollowers,
    defaultMaxCoins: SHORT_FEED_DEFAULT_MAX_COINS,
    extendedUnlocked: false,
    maxAllowedCoins: SHORT_FEED_DEFAULT_MAX_COINS,
    liveExclusiveMinCoins: SHORT_FEED_MAX_COINS_EXCLUSIVE_BOUND,
    requiredFollowersForExtended: 0,
    followersRemaining: 0,
  };
}

export interface GiftSurfaceCheckResult {
  allowed: boolean;
  reason?: string;
  badgeText?: string;
}

/**
 * Evaluates whether a specific gift coin value can be sent on Short Feed vs LIVE.
 * - LIVE: ALL enabled gifts (>= 1 coin, both <100 and 100+ luxury animations) are unlocked.
 * - Short Feed: ONLY gifts strictly under 100 coins (1–99 coins) are allowed for all creators.
 */
export function isGiftEligibleForSurface(
  giftCoinCost: number,
  surface: 'short_feed' | 'live',
  _recipientFollowersCount = 0
): GiftSurfaceCheckResult {
  if (!Number.isFinite(giftCoinCost) || giftCoinCost < 1) {
    return { allowed: false, reason: 'Invalid gift cost.' };
  }

  if (surface === 'live') {
    return { allowed: true };
  }

  if (giftCoinCost >= SHORT_FEED_MAX_COINS_EXCLUSIVE_BOUND) {
    return {
      allowed: false,
      badgeText: 'LIVE Only',
      reason: 'Short Feed only shows gifts under 100 coins. Send 100+ coin stage gifts inside LIVE rooms!',
    };
  }

  return { allowed: true };
}

export interface LiveAccessEligibility {
  eligible: boolean;
  followersCount: number;
  requiredFollowers: number;
  followersNeeded: number;
  accountInGoodStanding: boolean;
  reason: string;
}

/**
 * Approved LIVE Access Rule:
 * - Strictly requires MORE than 1,000 followers (> 1,000, i.e., >= 1,001) + good account standing.
 * - 999 and 1,000 followers are INELIGIBLE.
 */
export function getLiveAccessEligibility(
  followersCount: number,
  accountStatus: 'active' | 'deactivated_temp' = 'active'
): LiveAccessEligibility {
  const safeFollowers =
    Number.isFinite(followersCount) && followersCount > 0 ? Math.floor(followersCount) : 0;
  const meetsFollowerGate = safeFollowers > LIVE_ACCESS_FOLLOWER_THRESHOLD;
  const accountInGoodStanding = accountStatus === 'active';
  const eligible = meetsFollowerGate && accountInGoodStanding;
  const requiredFollowers = LIVE_ACCESS_FOLLOWER_THRESHOLD + 1;
  const followersNeeded = meetsFollowerGate ? 0 : requiredFollowers - safeFollowers;

  let reason = 'Your account meets the >1,000 followers threshold and is eligible to go LIVE.';
  if (!accountInGoodStanding) {
    reason = 'Account is currently paused or restricted. Reactivate your account before going LIVE.';
  } else if (!meetsFollowerGate) {
    reason = `LIVE streaming requires more than 1,000 followers (at least 1,001). You need ${followersNeeded.toLocaleString()} more follower${followersNeeded === 1 ? '' : 's'}.`;
  }

  return {
    eligible,
    followersCount: safeFollowers,
    requiredFollowers,
    followersNeeded,
    accountInGoodStanding,
    reason,
  };
}

export type CreatorMilestoneId =
  | 'new_creator'
  | 'rising_creator'
  | 'rising_star'
  | 'elite_creator'
  | 'icon_creator';

export interface CreatorMilestoneTier {
  id: CreatorMilestoneId;
  name: string;
  rangeLabel: string;
  minFollowers: number;
  maxFollowers: number | null;
  nextTierName: string | null;
  nextTierThreshold: number | null;
  followersToNext: number;
  progressPct: number;
  accentHex: string;
  perksSummary: string;
}

const MILESTONE_BANDS: Array<{
  id: CreatorMilestoneId;
  name: string;
  rangeLabel: string;
  min: number;
  max: number | null;
  accentHex: string;
  perksSummary: string;
}> = [
  {
    id: 'new_creator',
    name: 'New Creator',
    rangeLabel: '0 – 999',
    min: 0,
    max: 999,
    accentHex: '#94A3B8',
    perksSummary: 'Short Feed publishing, AI Studio tools & 1–99 coin gifts',
  },
  {
    id: 'rising_creator',
    name: 'Rising Creator',
    rangeLabel: '1,000 – 9,999',
    min: 1_000,
    max: 9_999,
    accentHex: '#25F4EE',
    perksSummary: 'LIVE Streaming eligibility unlocks above 1,000 (>1,000) followers',
  },
  {
    id: 'rising_star',
    name: 'Rising Star',
    rangeLabel: '10,000 – 49,999',
    min: 10_000,
    max: 49_999,
    accentHex: '#B388FF',
    perksSummary: 'Creator Studio analytics, Memberships & PK Battle hosting',
  },
  {
    id: 'elite_creator',
    name: 'Elite Creator',
    rangeLabel: '50,000 – 100,000',
    min: 50_000,
    max: 100_000,
    accentHex: '#FFD166',
    perksSummary: 'Brand Marketplace access & festival spotlight boosts',
  },
  {
    id: 'icon_creator',
    name: 'Icon Creator',
    rangeLabel: '100,001+',
    min: 100_001,
    max: null,
    accentHex: '#F23868',
    perksSummary: 'Priority LIVE discovery, brand partnerships & custom PK arena showcase',
  },
];

/**
 * Approved Creator Follower Milestone Tiers (strictly separate from Verified checkmarks).
 */
export function getCreatorMilestoneTier(followersCount: number): CreatorMilestoneTier {
  const safeFollowers =
    Number.isFinite(followersCount) && followersCount > 0 ? Math.floor(followersCount) : 0;

  let bandIdx = MILESTONE_BANDS.findIndex(
    (b) => safeFollowers >= b.min && (b.max === null || safeFollowers <= b.max)
  );
  if (bandIdx === -1) bandIdx = 0;

  const band = MILESTONE_BANDS[bandIdx];
  const nextBand = MILESTONE_BANDS[bandIdx + 1] ?? null;
  const span = nextBand ? Math.max(1, nextBand.min - band.min) : 1;
  const progressPct = nextBand
    ? Math.max(2, Math.min(99, Math.round(((safeFollowers - band.min) / span) * 100)))
    : 100;

  return {
    id: band.id,
    name: band.name,
    rangeLabel: band.rangeLabel,
    minFollowers: band.min,
    maxFollowers: band.max,
    nextTierName: nextBand ? nextBand.name : null,
    nextTierThreshold: nextBand ? nextBand.min : null,
    followersToNext: nextBand ? Math.max(0, nextBand.min - safeFollowers) : 0,
    progressPct,
    accentHex: band.accentHex,
    perksSummary: band.perksSummary,
  };
}

export interface PolicyDisclosureSummary {
  coinPurchaseFeeRule: string;
  giftSplitBackendRule: string;
  withdrawalThresholdCoins: number;
  twentyPercentRuleStatus: 'UNRESOLVED — PRODUCT DECISION REQUIRED';
  twentyPercentRuleNote: string;
}

/**
 * Transparent disclosure of approved rules vs existing engine rules vs unresolved 20% question.
 * Never activates or applies an unapproved 20% commission or payout deduction.
 */
export function getCommissionAndWithdrawalPolicyDisclosure(): PolicyDisclosureSummary {
  const creatorPct = Math.round(PK_RULES.CREATOR_SHARE_RATIO * 100);
  const platformPct = 100 - creatorPct;
  return {
    coinPurchaseFeeRule:
      'Coin purchases apply a transparent 10% platform service fee (e.g., NPR 1,000 = NPR 100 fee + NPR 900 coin value). Payment processor fees and taxes are shown separately.',
    giftSplitBackendRule: `Implemented backend gift settlement credits ${creatorPct}% to creators (${platformPct}% platform split for gifts >1 coin; 1-coin gifts credit 1 coin).`,
    withdrawalThresholdCoins: CREATOR_MIN_WITHDRAWAL_COINS,
    twentyPercentRuleStatus: 'UNRESOLVED — PRODUCT DECISION REQUIRED',
    twentyPercentRuleNote:
      'No 20% withdrawal commission, fee, or tax rule is active or approved in this build. Only approved rates are applied; payout request submission remains gated until final finance confirmation.',
  };
}

export type GiftAnimTierNumber = 1 | 2 | 3 | 4;

export interface GiftAnimationTierMeta {
  tier: GiftAnimTierNumber;
  label: string;
  shortLabel: string;
  coinRangeLabel: string;
  surfaceNote: string;
  accentHex: string;
}

export function getGiftAnimationTier(coinCost: number): GiftAnimTierNumber {
  if (coinCost <= 20) return 1;
  if (coinCost <= 199) return 2;
  if (coinCost <= 799) return 3;
  return 4;
}

export function getAnimationTierMeta(tier: GiftAnimTierNumber): GiftAnimationTierMeta {
  switch (tier) {
    case 1:
      return {
        tier: 1,
        label: 'Tier 1 · Micro Combo Sticker',
        shortLabel: 'T1 Combo (1–20)',
        coinRangeLabel: '1–20 Coins',
        surfaceNote: 'Lower-left slide banner + 3s tap combo',
        accentHex: '#25F4EE',
      };
    case 2:
      return {
        tier: 2,
        label: 'Tier 2 · Interactive & AR FX',
        shortLabel: 'T2 AR/FX (21–199)',
        coinRangeLabel: '21–199 Coins',
        surfaceNote: 'Screen & AR burst (<100 Short & LIVE; 100+ LIVE)',
        accentHex: '#FF7B54',
      };
    case 3:
      return {
        tier: 3,
        label: 'Tier 3 · Mid-Screen 3D Overlay',
        shortLabel: 'T3 Stage (200–799)',
        coinRangeLabel: '200–799 Coins',
        surfaceNote: '3–5s transparent 3D choreography (LIVE)',
        accentHex: '#B388FF',
      };
    case 4:
      return {
        tier: 4,
        label: 'Tier 4 · Full-Screen Cinematic',
        shortLabel: 'T4 VIP (800–2K)',
        coinRangeLabel: '800–2,000 Coins',
        surfaceNote: 'Priority queue takeover + gold announcement (LIVE)',
        accentHex: '#FFD166',
      };
  }
}

export const NEPAL_BLENDED_NPR_PER_COIN = 0.85;

export function estimateGiftNpr(coinCost: number): number {
  if (!Number.isFinite(coinCost) || coinCost <= 0) return 0;
  return Math.max(1, Math.round(coinCost * NEPAL_BLENDED_NPR_PER_COIN));
}

export interface GifterLevelInfo {
  level: number;
  title: string;
  currentCoins: number;
  nextLevelCoins: number;
  coinsRemaining: number;
  progressPct: number;
  badgeHex: string;
}

const GIFTER_LEVEL_BANDS: Array<{
  level: number;
  title: string;
  minCoins: number;
  badgeHex: string;
}> = [
  { level: 1, title: 'Chiya Supporter', minCoins: 0, badgeHex: '#25F4EE' },
  { level: 3, title: 'Kathmandu Fan', minCoins: 50, badgeHex: '#38BDF8' },
  { level: 5, title: 'Pokhara Patron', minCoins: 200, badgeHex: '#A78BFA' },
  { level: 10, title: 'Himalayan Ace', minCoins: 500, badgeHex: '#F59E0B' },
  { level: 15, title: 'Patan Royalty', minCoins: 1_000, badgeHex: '#F23868' },
  { level: 25, title: 'Everest Sovereign', minCoins: 2_000, badgeHex: '#FFD166' },
  { level: 35, title: 'Universe Legend', minCoins: 5_000, badgeHex: '#E879F9' },
];

export function getGifterLevelInfo(totalSpentCoins: number): GifterLevelInfo {
  const spent = Number.isFinite(totalSpentCoins) && totalSpentCoins > 0 ? Math.floor(totalSpentCoins) : 0;
  let idx = 0;
  for (let i = 0; i < GIFTER_LEVEL_BANDS.length; i += 1) {
    if (spent >= GIFTER_LEVEL_BANDS[i].minCoins) idx = i;
  }
  const current = GIFTER_LEVEL_BANDS[idx];
  const next = GIFTER_LEVEL_BANDS[idx + 1];
  const span = next ? Math.max(1, next.minCoins - current.minCoins) : 1;
  const progressPct = next
    ? Math.max(4, Math.min(99, Math.round(((spent - current.minCoins) / span) * 100)))
    : 100;

  return {
    level: current.level,
    title: current.title,
    currentCoins: spent,
    nextLevelCoins: next ? next.minCoins : current.minCoins,
    coinsRemaining: next ? Math.max(0, next.minCoins - spent) : 0,
    progressPct,
    badgeHex: current.badgeHex,
  };
}

export type GiftPriceTierName = 'Bronze' | 'Silver' | 'Gold' | 'Platinum';
export type GiftTierRarityLabel = 'Common' | 'Rare' | 'Epic' | 'Legendary';

export interface GiftCardThemeSpec {
  tierName: GiftPriceTierName;
  rarityLabel: GiftTierRarityLabel;
  tierRangeLabel: string;
  borderColor: string;
  selectedBorderColor: string;
  backgroundGradient: string;
  selectedBackgroundGradient: string;
  iconPlateBg: string;
  iconPlateBorder: string;
  badgeBg: string;
  badgeText: string;
  rarityPillBg: string;
  rarityPillBorder: string;
  rarityPillText: string;
  accentTextHex: string;
  shadowCss: string;
  selectedShadowCss: string;
  hasMetallicSheen: boolean;
  hasDiamondHalo: boolean;
}

/**
 * Resolves Bronze / Silver / Gold / Platinum metallic card border and background
 * gradient themes from gift coin cost (calibrated for Nepal 1–2,000 Coin catalog).
 */
export function getGiftMetalTierTheme(coinCost: number): GiftCardThemeSpec {
  const cost = Number.isFinite(coinCost) && coinCost > 0 ? coinCost : 1;

  if (cost >= 800) {
    return {
      tierName: 'Platinum',
      rarityLabel: 'Legendary',
      tierRangeLabel: '800–2,000',
      borderColor: 'rgba(186, 230, 253, 0.72)',
      selectedBorderColor: '#7DD3FC',
      backgroundGradient:
        'linear-gradient(145deg, rgba(56, 189, 248, 0.34) 0%, rgba(124, 58, 237, 0.34) 48%, rgba(226, 232, 240, 0.22) 78%, rgba(15, 23, 42, 0.92) 100%)',
      selectedBackgroundGradient:
        'linear-gradient(135deg, rgba(125, 211, 252, 0.42) 0%, rgba(167, 139, 250, 0.38) 52%, rgba(240, 249, 255, 0.26) 100%)',
      iconPlateBg:
        'linear-gradient(145deg, rgba(186, 230, 253, 0.26) 0%, rgba(139, 92, 246, 0.28) 100%)',
      iconPlateBorder: 'rgba(186, 230, 253, 0.78)',
      badgeBg: 'rgba(186, 230, 253, 0.22)',
      badgeText: '#E0F2FE',
      rarityPillBg: 'rgba(125, 211, 252, 0.16)',
      rarityPillBorder: 'rgba(186, 230, 253, 0.42)',
      rarityPillText: '#E0F2FE',
      accentTextHex: '#BAE6FD',
      shadowCss: '0 10px 26px rgba(56, 189, 248, 0.28), inset 0 1px 0 rgba(255, 255, 255, 0.35)',
      selectedShadowCss:
        '0 0 26px rgba(125, 211, 252, 0.56), inset 0 0 0 1px rgba(224, 242, 254, 0.85)',
      hasMetallicSheen: true,
      hasDiamondHalo: true,
    };
  }

  if (cost >= 200) {
    return {
      tierName: 'Gold',
      rarityLabel: 'Epic',
      tierRangeLabel: '200–799',
      borderColor: 'rgba(255, 209, 102, 0.68)',
      selectedBorderColor: '#FFD166',
      backgroundGradient:
        'linear-gradient(145deg, rgba(217, 119, 6, 0.48) 0%, rgba(120, 53, 15, 0.72) 52%, rgba(36, 18, 8, 0.90) 100%)',
      selectedBackgroundGradient:
        'linear-gradient(135deg, rgba(255, 209, 102, 0.36) 0%, rgba(245, 158, 11, 0.32) 55%, rgba(146, 64, 14, 0.55) 100%)',
      iconPlateBg:
        'linear-gradient(145deg, rgba(255, 209, 102, 0.26) 0%, rgba(180, 83, 9, 0.32) 100%)',
      iconPlateBorder: 'rgba(255, 209, 102, 0.75)',
      badgeBg: 'rgba(255, 209, 102, 0.22)',
      badgeText: '#FEF08A',
      rarityPillBg: 'rgba(255, 209, 102, 0.16)',
      rarityPillBorder: 'rgba(255, 209, 102, 0.38)',
      rarityPillText: '#FEF08A',
      accentTextHex: '#FFD166',
      shadowCss: '0 8px 22px rgba(245, 158, 11, 0.24), inset 0 1px 0 rgba(254, 240, 138, 0.25)',
      selectedShadowCss:
        '0 0 24px rgba(255, 209, 102, 0.5), inset 0 0 0 1px rgba(255, 209, 102, 0.85)',
      hasMetallicSheen: true,
      hasDiamondHalo: false,
    };
  }

  if (cost >= 50) {
    return {
      tierName: 'Silver',
      rarityLabel: 'Rare',
      tierRangeLabel: '50–199',
      borderColor: 'rgba(203, 213, 225, 0.54)',
      selectedBorderColor: '#E2E8F0',
      backgroundGradient:
        'linear-gradient(145deg, rgba(148, 163, 184, 0.34) 0%, rgba(51, 65, 85, 0.72) 54%, rgba(15, 23, 42, 0.88) 100%)',
      selectedBackgroundGradient:
        'linear-gradient(135deg, rgba(226, 232, 240, 0.3) 0%, rgba(100, 116, 139, 0.42) 58%, rgba(30, 41, 59, 0.84) 100%)',
      iconPlateBg:
        'linear-gradient(145deg, rgba(226, 232, 240, 0.2) 0%, rgba(71, 85, 105, 0.34) 100%)',
      iconPlateBorder: 'rgba(226, 232, 240, 0.58)',
      badgeBg: 'rgba(148, 163, 184, 0.24)',
      badgeText: '#F1F5F9',
      rarityPillBg: 'rgba(226, 232, 240, 0.14)',
      rarityPillBorder: 'rgba(226, 232, 240, 0.34)',
      rarityPillText: '#F1F5F9',
      accentTextHex: '#E2E8F0',
      shadowCss: '0 6px 16px rgba(148, 163, 184, 0.16), inset 0 1px 0 rgba(241, 245, 249, 0.2)',
      selectedShadowCss:
        '0 0 20px rgba(226, 232, 240, 0.38), inset 0 0 0 1px rgba(241, 245, 249, 0.78)',
      hasMetallicSheen: false,
      hasDiamondHalo: false,
    };
  }

  return {
    tierName: 'Bronze',
    rarityLabel: 'Common',
    tierRangeLabel: '1–49',
    borderColor: 'rgba(217, 138, 78, 0.52)',
    selectedBorderColor: '#F4A261',
    backgroundGradient:
      'linear-gradient(145deg, rgba(154, 78, 34, 0.52) 0%, rgba(69, 34, 18, 0.78) 56%, rgba(28, 14, 12, 0.90) 100%)',
    selectedBackgroundGradient:
      'linear-gradient(135deg, rgba(217, 119, 6, 0.34) 0%, rgba(140, 74, 31, 0.48) 58%, rgba(45, 22, 14, 0.88) 100%)',
    iconPlateBg:
      'linear-gradient(145deg, rgba(217, 138, 78, 0.24) 0%, rgba(124, 58, 24, 0.34) 100%)',
    iconPlateBorder: 'rgba(244, 162, 97, 0.58)',
    badgeBg: 'rgba(205, 127, 50, 0.24)',
    badgeText: '#FDBA74',
    rarityPillBg: 'rgba(244, 162, 97, 0.14)',
    rarityPillBorder: 'rgba(244, 162, 97, 0.34)',
    rarityPillText: '#FED7AA',
    accentTextHex: '#F4A261',
    shadowCss: '0 4px 12px rgba(154, 78, 34, 0.2), inset 0 1px 0 rgba(253, 186, 116, 0.16)',
    selectedShadowCss:
      '0 0 18px rgba(244, 162, 97, 0.42), inset 0 0 0 1px rgba(253, 186, 116, 0.75)',
    hasMetallicSheen: false,
    hasDiamondHalo: false,
  };
}

export type GiftPriceBand = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface GiftPriceDesignSpec {
  band: GiftPriceBand;
  tierNumber: GiftAnimTierNumber;
  prestigeName: string;
  shortTag: string;
  accentHex: string;
  secondaryHex: string;
  borderHex: string;
  glowRgba: string;
  cardBgCss: string;
  selectedBgCss: string;
  ctaGradientCss: string;
  ctaTextHex: string;
  particleCount: number;
  shockwaveCount: number;
  ambientMotifCount: number;
  stageIntensity: number;
  durationBonusMs: number;
  hasFoilSheen: boolean;
  hasHaloFrame: boolean;
  hasFullTakeoverBeams: boolean;
}

/**
 * Maps any gift coin cost (1 to 2,000+) to a calibrated 7-band visual & animation
 * prestige specification so card framing, emblem aura, particle density, lighting,
 * and motion choreography scale noticeably with gift price.
 */
export function getGiftPriceDesignSpec(coinCost: number): GiftPriceDesignSpec {
  const cost = Number.isFinite(coinCost) && coinCost > 0 ? coinCost : 1;

  if (cost >= 1_650) {
    return {
      band: 7,
      tierNumber: 4,
      prestigeName: 'Celestial Supreme',
      shortTag: 'SUPREME',
      accentHex: '#E879F9',
      secondaryHex: '#FFD166',
      borderHex: 'rgba(232, 121, 249, 0.72)',
      glowRgba: 'rgba(232, 121, 249, 0.56)',
      cardBgCss:
        'linear-gradient(145deg, rgba(88, 28, 135, 0.58) 0%, rgba(30, 14, 68, 0.78) 52%, rgba(120, 53, 15, 0.42) 100%)',
      selectedBgCss:
        'linear-gradient(135deg, rgba(232, 121, 249, 0.28) 0%, rgba(255, 209, 102, 0.22) 50%, rgba(37, 244, 238, 0.24) 100%)',
      ctaGradientCss: 'linear-gradient(90deg, #E879F9 0%, #FFD166 52%, #25F4EE 100%)',
      ctaTextHex: '#090612',
      particleCount: 34,
      shockwaveCount: 5,
      ambientMotifCount: 44,
      stageIntensity: 1.55,
      durationBonusMs: 950,
      hasFoilSheen: true,
      hasHaloFrame: true,
      hasFullTakeoverBeams: true,
    };
  }

  if (cost >= 1_200) {
    return {
      band: 6,
      tierNumber: 4,
      prestigeName: 'Mythic Sovereign',
      shortTag: 'MYTHIC',
      accentHex: '#38BDF8',
      secondaryHex: '#FFD166',
      borderHex: 'rgba(56, 189, 248, 0.65)',
      glowRgba: 'rgba(56, 189, 248, 0.48)',
      cardBgCss:
        'linear-gradient(145deg, rgba(12, 74, 110, 0.52) 0%, rgba(23, 18, 59, 0.78) 55%, rgba(146, 64, 14, 0.34) 100%)',
      selectedBgCss:
        'linear-gradient(135deg, rgba(56, 189, 248, 0.26) 0%, rgba(168, 85, 247, 0.22) 55%, rgba(255, 209, 102, 0.24) 100%)',
      ctaGradientCss: 'linear-gradient(90deg, #38BDF8 0%, #A855F7 52%, #FFD166 100%)',
      ctaTextHex: '#FFFFFF',
      particleCount: 26,
      shockwaveCount: 4,
      ambientMotifCount: 34,
      stageIntensity: 1.4,
      durationBonusMs: 700,
      hasFoilSheen: true,
      hasHaloFrame: true,
      hasFullTakeoverBeams: true,
    };
  }

  if (cost >= 800) {
    return {
      band: 5,
      tierNumber: 4,
      prestigeName: 'Royal VIP',
      shortTag: 'ROYAL VIP',
      accentHex: '#FFD166',
      secondaryHex: '#F23868',
      borderHex: 'rgba(255, 209, 102, 0.62)',
      glowRgba: 'rgba(255, 209, 102, 0.45)',
      cardBgCss:
        'linear-gradient(145deg, rgba(120, 53, 15, 0.46) 0%, rgba(45, 16, 28, 0.76) 55%, rgba(20, 12, 34, 0.84) 100%)',
      selectedBgCss:
        'linear-gradient(135deg, rgba(255, 209, 102, 0.28) 0%, rgba(245, 158, 11, 0.22) 55%, rgba(242, 56, 104, 0.22) 100%)',
      ctaGradientCss: 'linear-gradient(90deg, #FFD166 0%, #F59E0B 55%, #F23868 100%)',
      ctaTextHex: '#090612',
      particleCount: 20,
      shockwaveCount: 3,
      ambientMotifCount: 26,
      stageIntensity: 1.25,
      durationBonusMs: 450,
      hasFoilSheen: true,
      hasHaloFrame: true,
      hasFullTakeoverBeams: true,
    };
  }

  if (cost >= 200) {
    return {
      band: 4,
      tierNumber: 3,
      prestigeName: '3D Showpiece',
      shortTag: '3D STAGE',
      accentHex: '#B388FF',
      secondaryHex: '#25F4EE',
      borderHex: 'rgba(179, 136, 255, 0.52)',
      glowRgba: 'rgba(179, 136, 255, 0.36)',
      cardBgCss:
        'linear-gradient(145deg, rgba(76, 29, 149, 0.38) 0%, rgba(20, 16, 46, 0.74) 60%, rgba(14, 116, 144, 0.24) 100%)',
      selectedBgCss:
        'linear-gradient(135deg, rgba(179, 136, 255, 0.24) 0%, rgba(37, 244, 238, 0.2) 100%)',
      ctaGradientCss: 'linear-gradient(90deg, #9B5DE5 0%, #F23868 55%, #25F4EE 100%)',
      ctaTextHex: '#FFFFFF',
      particleCount: 14,
      shockwaveCount: 2,
      ambientMotifCount: 16,
      stageIntensity: 1.12,
      durationBonusMs: 250,
      hasFoilSheen: true,
      hasHaloFrame: false,
      hasFullTakeoverBeams: false,
    };
  }

  if (cost >= 50) {
    return {
      band: 3,
      tierNumber: 2,
      prestigeName: 'AR Stagecraft',
      shortTag: 'AR FX',
      accentHex: '#FF7B54',
      secondaryHex: '#FFD166',
      borderHex: 'rgba(255, 123, 84, 0.45)',
      glowRgba: 'rgba(255, 123, 84, 0.3)',
      cardBgCss:
        'linear-gradient(145deg, rgba(124, 45, 18, 0.3) 0%, rgba(24, 16, 42, 0.72) 100%)',
      selectedBgCss:
        'linear-gradient(135deg, rgba(255, 123, 84, 0.24) 0%, rgba(255, 209, 102, 0.18) 100%)',
      ctaGradientCss: 'linear-gradient(90deg, #FF7B54 0%, #F23868 100%)',
      ctaTextHex: '#FFFFFF',
      particleCount: 10,
      shockwaveCount: 2,
      ambientMotifCount: 10,
      stageIntensity: 1.0,
      durationBonusMs: 120,
      hasFoilSheen: false,
      hasHaloFrame: false,
      hasFullTakeoverBeams: false,
    };
  }

  if (cost >= 10) {
    return {
      band: 2,
      tierNumber: cost > 20 ? 2 : 1,
      prestigeName: 'Neon Charm',
      shortTag: 'NEON',
      accentHex: '#38BDF8',
      secondaryHex: '#F23868',
      borderHex: 'rgba(56, 189, 248, 0.38)',
      glowRgba: 'rgba(56, 189, 248, 0.22)',
      cardBgCss:
        'linear-gradient(145deg, rgba(14, 116, 144, 0.22) 0%, rgba(22, 16, 40, 0.7) 100%)',
      selectedBgCss:
        'linear-gradient(135deg, rgba(56, 189, 248, 0.2) 0%, rgba(242, 56, 104, 0.18) 100%)',
      ctaGradientCss: 'linear-gradient(90deg, #F23868 0%, #FF3B7F 100%)',
      ctaTextHex: '#FFFFFF',
      particleCount: 7,
      shockwaveCount: 1,
      ambientMotifCount: 6,
      stageIntensity: 0.92,
      durationBonusMs: 0,
      hasFoilSheen: false,
      hasHaloFrame: false,
      hasFullTakeoverBeams: false,
    };
  }

  return {
    band: 1,
    tierNumber: 1,
    prestigeName: 'Spark Combo',
    shortTag: 'SPARK',
    accentHex: '#25F4EE',
    secondaryHex: '#FF8FB1',
    borderHex: 'rgba(37, 244, 238, 0.26)',
    glowRgba: 'rgba(37, 244, 238, 0.16)',
    cardBgCss:
      'linear-gradient(145deg, rgba(30, 22, 54, 0.68) 0%, rgba(16, 11, 32, 0.62) 100%)',
    selectedBgCss:
      'linear-gradient(135deg, rgba(242, 56, 104, 0.22) 0%, rgba(37, 244, 238, 0.16) 100%)',
    ctaGradientCss: 'linear-gradient(90deg, #F23868 0%, #FF3B7F 100%)',
    ctaTextHex: '#FFFFFF',
    particleCount: 4,
    shockwaveCount: 1,
    ambientMotifCount: 0,
    stageIntensity: 0.85,
    durationBonusMs: 0,
    hasFoilSheen: false,
    hasHaloFrame: false,
    hasFullTakeoverBeams: false,
  };
}




