/**
 * Centralized, pure, deterministic business rules & policy helpers for AVYRA.
 * Never invents unapproved fees, taxes, or payout deductions.
 */

import { PK_RULES } from './AVYRAAlgorithms';

export const COIN_PURCHASE_PLATFORM_FEE_RATIO = 0.1;
export const SHORT_FEED_DEFAULT_MAX_COINS = 99;
export const SHORT_FEED_EXTENDED_FOLLOWER_THRESHOLD = 100_000; // Must strictly exceed (> 100,000)
export const SHORT_FEED_EXTENDED_MAX_COINS = 500;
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
 * Approved Short Feed Gift Rule:
 * - Default Short Feed gift range: 1 to 99 coins.
 * - Creators with MORE than 100,000 followers (> 100,000, i.e., >= 100,001) unlock up to 500 coins on Short Feed.
 * - Gifts > 500 coins remain LIVE-exclusive.
 */
export function getShortFeedGiftEligibility(
  recipientFollowersCount: number
): ShortFeedGiftEligibility {
  const safeFollowers =
    Number.isFinite(recipientFollowersCount) && recipientFollowersCount > 0
      ? Math.floor(recipientFollowersCount)
      : 0;
  const extendedUnlocked = safeFollowers > SHORT_FEED_EXTENDED_FOLLOWER_THRESHOLD;
  const maxAllowedCoins = extendedUnlocked
    ? SHORT_FEED_EXTENDED_MAX_COINS
    : SHORT_FEED_DEFAULT_MAX_COINS;

  return {
    recipientFollowersCount: safeFollowers,
    defaultMaxCoins: SHORT_FEED_DEFAULT_MAX_COINS,
    extendedUnlocked,
    maxAllowedCoins,
    liveExclusiveMinCoins: SHORT_FEED_EXTENDED_MAX_COINS + 1,
    requiredFollowersForExtended: SHORT_FEED_EXTENDED_FOLLOWER_THRESHOLD + 1,
    followersRemaining: extendedUnlocked
      ? 0
      : SHORT_FEED_EXTENDED_FOLLOWER_THRESHOLD + 1 - safeFollowers,
  };
}

export interface GiftSurfaceCheckResult {
  allowed: boolean;
  reason?: string;
  badgeText?: string;
}

/**
 * Evaluates whether a specific gift coin value can be sent on Short Feed vs LIVE.
 * - LIVE: all enabled gifts (>= 1 coin) allowed without Short Feed 500-coin cap.
 * - Short Feed: 1â€“99 always allowed; 100â€“500 allowed ONLY if recipientFollowersCount > 100,000; > 500 never allowed.
 */
export function isGiftEligibleForSurface(
  giftCoinCost: number,
  surface: 'short_feed' | 'live',
  recipientFollowersCount: number
): GiftSurfaceCheckResult {
  if (!Number.isFinite(giftCoinCost) || giftCoinCost < 1) {
    return { allowed: false, reason: 'Invalid gift cost.' };
  }

  if (surface === 'live') {
    return { allowed: true };
  }

  const eligibility = getShortFeedGiftEligibility(recipientFollowersCount);

  if (giftCoinCost > SHORT_FEED_EXTENDED_MAX_COINS) {
    return {
      allowed: false,
      badgeText: 'LIVE Only',
      reason: `Gifts above ${SHORT_FEED_EXTENDED_MAX_COINS} coins are exclusive to LIVE rooms.`,
    };
  }

  if (giftCoinCost > eligibility.maxAllowedCoins) {
    return {
      allowed: false,
      badgeText: '>100K Unlock',
      reason: `Gifts between 100â€“500 coins unlock on Short Feed when creator exceeds 100,000 followers.`,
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
    rangeLabel: '0 â€“ 999',
    min: 0,
    max: 999,
    accentHex: '#94A3B8',
    perksSummary: 'Short Feed publishing, AI Studio tools & 1â€“99 coin gifts',
  },
  {
    id: 'rising_creator',
    name: 'Rising Creator',
    rangeLabel: '1,000 â€“ 9,999',
    min: 1_000,
    max: 9_999,
    accentHex: '#25F4EE',
    perksSummary: 'LIVE Streaming eligibility unlocks above 1,000 (>1,000) followers',
  },
  {
    id: 'rising_star',
    name: 'Rising Star',
    rangeLabel: '10,000 â€“ 49,999',
    min: 10_000,
    max: 49_999,
    accentHex: '#B388FF',
    perksSummary: 'Creator Studio analytics, Memberships & PK Battle hosting',
  },
  {
    id: 'elite_creator',
    name: 'Elite Creator',
    rangeLabel: '50,000 â€“ 100,000',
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
    perksSummary: 'Unlocks Short Feed extended gifts up to 500 coins (>100K followers)',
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
  twentyPercentRuleStatus: 'UNRESOLVED â€” PRODUCT DECISION REQUIRED';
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
    twentyPercentRuleStatus: 'UNRESOLVED â€” PRODUCT DECISION REQUIRED',
    twentyPercentRuleNote:
      'No 20% withdrawal commission, fee, or tax rule is active or approved in this build. Only approved rates are applied; payout request submission remains gated until final finance confirmation.',
  };
}

