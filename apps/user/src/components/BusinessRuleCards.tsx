import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Coins,
  Gift,
  Info,
  Lock,
  Radio,
  Receipt,
  ShieldCheck,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import {
  computeCoinPurchaseBreakdown,
  CREATOR_MIN_WITHDRAWAL_COINS,
  getCommissionAndWithdrawalPolicyDisclosure,
  getCreatorMilestoneTier,
  getLiveAccessEligibility,
  getShortFeedGiftEligibility,
} from '../engine/businessRules';
import { Coin3DBadge } from './CommonComponents';
import { AVYRAButton } from './DesignSystem';

/**
 * 1. FeeBreakdownCard â€” Expandable pre-payment 10% platform fee disclosure
 *    Separates platform service fee (10%) from payment provider fees & taxes.
 */
export const FeeBreakdownCard: React.FC<{
  amountNpr: number;
  baseCoins?: number;
  bonusCoins?: number;
  providerName?: string;
  defaultExpanded?: boolean;
  className?: string;
}> = ({
  amountNpr,
  baseCoins = 0,
  bonusCoins = 0,
  providerName = 'Khalti / eSewa',
  defaultExpanded = false,
  className = '',
}) => {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const breakdown = computeCoinPurchaseBreakdown(amountNpr, {
    baseCoins,
    bonusCoins,
    providerName,
  });

  if (!breakdown.isValid) {
    return (
      <div
        className={`rounded-2xl lg-frosted border border-[#EF4444]/45 p-3.5 text-xs text-[#EF4444] flex items-center gap-2 ${className}`}
      >
        <AlertCircle size={15} className="shrink-0" />
        <span>{breakdown.error}</span>
      </div>
    );
  }

  return (
    <div className={`rounded-2xl lg-frosted p-4 space-y-3 ${className}`}>
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
        aria-expanded={expanded}
      >
        <div className="min-w-0">
          <div className="text-xs font-extrabold text-[var(--text-primary)] flex items-center gap-1.5">
            <Receipt size={14} className="text-[#FFD166] shrink-0" />
            <span>Coin Purchase Fee Breakdown (10% Platform Fee)</span>
          </div>
          <div className="text-[11px] text-[var(--text-secondary)] font-mono-num mt-0.5">
            NPR {breakdown.grossAmountNpr.toLocaleString()} gross Â· NPR{' '}
            {breakdown.platformFeeNpr.toLocaleString()} fee (10%) Â· NPR{' '}
            {breakdown.remainingCoinValueNpr.toLocaleString()} coin value
          </div>
        </div>
        <span className="w-7 h-7 rounded-full lg-floating flex items-center justify-center shrink-0">
          {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </span>
      </button>

      {expanded && (
        <div className="pt-2.5 border-t border-[var(--border-color)]/70 space-y-2 text-xs">
          <div className="flex justify-between gap-2">
            <span className="text-[var(--text-secondary)]">Total Payment Amount</span>
            <span className="font-mono-num font-bold text-[var(--text-primary)]">
              NPR {breakdown.grossAmountNpr.toLocaleString()}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[var(--text-secondary)]">
              Platform Service Fee ({breakdown.platformFeePct}%)
            </span>
            <span className="font-mono-num font-bold text-[#F59E0B]">
              - NPR {breakdown.platformFeeNpr.toLocaleString()}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-[var(--text-secondary)]">Net Coin Value Remaining</span>
            <span className="font-mono-num font-extrabold text-[#22C55E]">
              NPR {breakdown.remainingCoinValueNpr.toLocaleString()}
            </span>
          </div>
          {breakdown.totalCoinsCredited > 0 && (
            <div className="flex justify-between gap-2">
              <span className="text-[var(--text-secondary)]">Coins Credited (incl. bonus)</span>
              <span className="font-mono-num font-extrabold text-[#FFD166]">
                {breakdown.totalCoinsCredited.toLocaleString()} Coins
              </span>
            </div>
          )}
          <div className="pt-2 border-t border-[var(--border-color)]/50 space-y-1 text-[11px] text-[var(--text-secondary)]">
            <div className="flex justify-between gap-2">
              <span>Payment Provider Fee ({providerName})</span>
              <span className="font-medium text-right">Separated at gateway</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Applicable Local Tax</span>
              <span className="font-medium text-right">Handled separately if applicable</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * 2. PurchaseSummary & TransactionStatusCard â€” Post-purchase itemized receipt
 */
export interface PurchaseReceiptData {
  txId: string;
  packageName: string;
  providerName: string;
  amountNpr: number;
  baseCoins: number;
  bonusCoins: number;
  status: 'Completed' | 'Pending' | 'Failed';
  timestampLabel: string;
}

export const PurchaseSummary: React.FC<{
  receipt: PurchaseReceiptData;
  onDismiss?: () => void;
}> = ({ receipt, onDismiss }) => {
  const breakdown = computeCoinPurchaseBreakdown(receipt.amountNpr, {
    baseCoins: receipt.baseCoins,
    bonusCoins: receipt.bonusCoins,
    providerName: receipt.providerName,
  });

  return (
    <div className="rounded-3xl lg-crystal p-4 sm:p-5 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 rounded-full bg-[#22C55E]/15 text-[#22C55E] flex items-center justify-center shrink-0">
            <CheckCircle2 size={18} />
          </span>
          <div className="min-w-0">
            <div className="font-display text-sm font-extrabold text-[var(--text-primary)] truncate">
              Itemized Purchase Receipt
            </div>
            <div className="text-[11px] font-mono-num text-[var(--text-secondary)] truncate">
              ID: {receipt.txId} Â· {receipt.timestampLabel}
            </div>
          </div>
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss receipt"
            className="w-7 h-7 rounded-full lg-floating flex items-center justify-center cursor-pointer"
          >
            <X size={13} />
          </button>
        )}
      </div>

      <div className="p-3.5 rounded-2xl bg-[var(--bg-primary)]/55 border border-[var(--border-color)]/60 space-y-1.5 text-xs">
        <div className="flex justify-between gap-2">
          <span className="text-[var(--text-secondary)]">Package</span>
          <span className="font-bold text-[var(--text-primary)]">{receipt.packageName}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-[var(--text-secondary)]">Payment Gateway</span>
          <span className="font-bold text-[var(--text-primary)]">{receipt.providerName}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-[var(--text-secondary)]">Gross Charged</span>
          <span className="font-mono-num font-bold text-[var(--text-primary)]">
            NPR {breakdown.grossAmountNpr.toLocaleString()}
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-[var(--text-secondary)]">Platform Service Fee (10%)</span>
          <span className="font-mono-num font-bold text-[#F59E0B]">
            NPR {breakdown.platformFeeNpr.toLocaleString()}
          </span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="text-[var(--text-secondary)]">Remaining Coin Value</span>
          <span className="font-mono-num font-bold text-[#22C55E]">
            NPR {breakdown.remainingCoinValueNpr.toLocaleString()}
          </span>
        </div>
        <div className="flex justify-between gap-2 pt-1.5 border-t border-[var(--border-color)]/60">
          <span className="font-bold text-[var(--text-primary)]">Credited to Wallet</span>
          <span className="font-mono-num font-extrabold text-[#FFD166]">
            +{breakdown.totalCoinsCredited.toLocaleString()} Coins
          </span>
        </div>
      </div>
    </div>
  );
};

export const TransactionStatusCard: React.FC<{
  title: string;
  subtitle: string;
  amountLabel: string;
  status: 'Completed' | 'Pending Policy' | 'Pending' | 'Failed';
  feeDetail?: string | null;
}> = ({ title, subtitle, amountLabel, status, feeDetail }) => {
  const toneColor =
    status === 'Completed'
      ? 'text-[#22C55E]'
      : status === 'Failed'
        ? 'text-[#EF4444]'
        : 'text-[#F59E0B]';

  return (
    <div className="rounded-2xl lg-primary p-3.5 flex items-center justify-between gap-3">
      <div className="min-w-0">
        <div className="text-sm font-bold text-[var(--text-primary)] truncate">{title}</div>
        <div className="text-xs text-[var(--text-secondary)] truncate">{subtitle}</div>
        {feeDetail && (
          <div className="text-[11px] font-mono-num text-[var(--text-secondary)] mt-0.5">
            {feeDetail}
          </div>
        )}
      </div>
      <div className="text-right shrink-0">
        <div className="font-mono-num text-sm font-extrabold text-[var(--text-primary)]">
          {amountLabel}
        </div>
        <div className={`text-[11px] font-bold ${toneColor}`}>{status}</div>
      </div>
    </div>
  );
};

/**
 * 3. CoinBalanceCard â€” Crystal Glass Wallet Hero Balance
 */
export const CoinBalanceCard: React.FC<{
  balance: number;
  purchasedCoins?: number;
  spentCoins?: number;
  earnedCoins?: number;
  hideBalance?: boolean;
  onRecharge?: () => void;
  onViewEarnings?: () => void;
  actions?: React.ReactNode;
}> = ({
  balance,
  purchasedCoins = 0,
  spentCoins = 0,
  earnedCoins = 0,
  hideBalance = false,
  onRecharge,
  onViewEarnings,
  actions,
}) => (
  <div className="rounded-3xl lg-crystal p-5 sm:p-6 space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3.5 min-w-0">
        <Coin3DBadge size={48} spin />
        <div className="min-w-0">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            AVYRA Coin Balance
          </div>
          <div className="font-display font-mono-num text-2xl sm:text-3xl font-extrabold text-[var(--text-primary)] mt-0.5">
            {hideBalance ? 'â€¢â€¢â€¢â€¢â€¢â€¢' : balance.toLocaleString()}{' '}
            <span className="text-base text-[#FFD166]">Coins</span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {onRecharge && (
          <AVYRAButton variant="primary" size="sm" onClick={onRecharge}>
            <Coins size={14} /> Recharge
          </AVYRAButton>
        )}
        {onViewEarnings && (
          <AVYRAButton variant="secondary" size="sm" onClick={onViewEarnings}>
            Earnings
          </AVYRAButton>
        )}
        {actions}
      </div>
    </div>

    <div className="grid grid-cols-3 gap-2.5 pt-3 border-t border-[var(--border-color)]/60 text-center">
      <div>
        <div className="text-[10px] text-[var(--text-secondary)]">Purchased</div>
        <div className="font-mono-num text-sm font-extrabold text-[var(--text-primary)] mt-0.5">
          {hideBalance ? 'â€¢â€¢â€¢' : purchasedCoins.toLocaleString()}
        </div>
      </div>
      <div>
        <div className="text-[10px] text-[var(--text-secondary)]">Gifted</div>
        <div className="font-mono-num text-sm font-extrabold text-[#F23868] mt-0.5">
          {hideBalance ? 'â€¢â€¢â€¢' : spentCoins.toLocaleString()}
        </div>
      </div>
      <div>
        <div className="text-[10px] text-[var(--text-secondary)]">Creator Earned</div>
        <div className="font-mono-num text-sm font-extrabold text-[#25F4EE] mt-0.5">
          {hideBalance ? 'â€¢â€¢â€¢' : earnedCoins.toLocaleString()}
        </div>
      </div>
    </div>
  </div>
);

/**
 * 4. MilestoneProgressCard â€” Creator Follower Milestones (distinct from Verified badge)
 */
export const MilestoneProgressCard: React.FC<{
  followersCount: number;
  verified?: boolean;
  compact?: boolean;
  className?: string;
}> = ({ followersCount, verified = false, compact = false, className = '' }) => {
  const tier = getCreatorMilestoneTier(followersCount);

  if (compact) {
    return (
      <div
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl lg-floating text-[11px] font-bold ${className}`}
      >
        <Trophy size={12} style={{ color: tier.accentHex }} className="shrink-0" />
        <span style={{ color: tier.accentHex }}>{tier.name}</span>
        <span className="text-[var(--text-secondary)] font-mono-num">({tier.rangeLabel})</span>
      </div>
    );
  }

  return (
    <div className={`rounded-3xl lg-crystal p-4 sm:p-5 space-y-3 ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-9 h-9 rounded-2xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: `${tier.accentHex}22`, color: tier.accentHex }}
          >
            <Trophy size={18} />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-display text-sm font-extrabold text-[var(--text-primary)]">
                {tier.name}
              </span>
              <span
                className="text-[11px] font-mono-num font-bold"
                style={{ color: tier.accentHex }}
              >
                {tier.rangeLabel} followers
              </span>
            </div>
            <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
              {tier.perksSummary}
            </div>
          </div>
        </div>

        {verified && (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#25F4EE]/15 border border-[#25F4EE]/40 text-[11px] font-bold text-[#25F4EE]">
            <ShieldCheck size={12} /> Verified Identity
          </span>
        )}
      </div>

      <div className="space-y-1.5">
        <div className="flex justify-between text-[11px] font-mono-num">
          <span className="text-[var(--text-secondary)]">
            {followersCount.toLocaleString()} followers
          </span>
          <span className="font-bold text-[var(--text-primary)]">
            {tier.nextTierName
              ? `${tier.followersToNext.toLocaleString()} to ${tier.nextTierName}`
              : 'Top Tier Unlocked'}
          </span>
        </div>
        <div className="h-2 rounded-full bg-black/25 overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${tier.progressPct}%`,
              background: `linear-gradient(90deg, ${tier.accentHex}, #FFD166)`,
            }}
          />
        </div>
      </div>

      <p className="text-[11px] text-[var(--text-secondary)]">
        Follower milestones reflect community size and unlock gifting & stage capabilities separately from Verified identity checks.
      </p>
    </div>
  );
};

/**
 * 5. EligibilityCard & LiveEligibilityNotice â€” >1,000 followers gate for LIVE
 */
export const EligibilityCard: React.FC<{
  title: string;
  eligible: boolean;
  summary: string;
  requirementLabel: string;
  currentLabel: string;
  action?: React.ReactNode;
}> = ({ title, eligible, summary, requirementLabel, currentLabel, action }) => (
  <div
    className={`rounded-3xl lg-frosted p-4 space-y-2.5 border ${
      eligible ? 'border-[#22C55E]/45' : 'border-[#F59E0B]/50'
    }`}
  >
    <div className="flex items-start justify-between gap-2">
      <div className="flex items-center gap-2 min-w-0">
        {eligible ? (
          <CheckCircle2 size={17} className="text-[#22C55E] shrink-0" />
        ) : (
          <Lock size={17} className="text-[#F59E0B] shrink-0" />
        )}
        <h3 className="font-display text-sm font-extrabold text-[var(--text-primary)] truncate">
          {title}
        </h3>
      </div>
      <span
        className={`text-[11px] font-mono-num font-extrabold shrink-0 ${
          eligible ? 'text-[#22C55E]' : 'text-[#F59E0B]'
        }`}
      >
        {eligible ? 'Eligible' : 'Locked'}
      </span>
    </div>

    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{summary}</p>

    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border-color)]/60 text-[11px] font-mono-num">
      <span className="text-[var(--text-secondary)]">Required: {requirementLabel}</span>
      <span className="font-bold text-[var(--text-primary)]">Current: {currentLabel}</span>
    </div>
    {action}
  </div>
);

export const LiveEligibilityNotice: React.FC<{
  followersCount: number;
  accountStatus?: 'active' | 'deactivated_temp';
  compact?: boolean;
  className?: string;
}> = ({ followersCount, accountStatus = 'active', compact = false, className = '' }) => {
  const status = getLiveAccessEligibility(followersCount, accountStatus);

  if (compact) {
    return (
      <div
        className={`rounded-2xl lg-frosted px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs border ${
          status.eligible ? 'border-[#22C55E]/40' : 'border-[#F59E0B]/50'
        } ${className}`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Radio
            size={14}
            className={status.eligible ? 'text-[#22C55E] shrink-0' : 'text-[#F59E0B] shrink-0'}
          />
          <span className="truncate font-semibold text-[var(--text-primary)]">
            {status.eligible
              ? `LIVE Eligible (${status.followersCount.toLocaleString()} followers)`
              : `Requires >1,000 followers (${status.followersCount.toLocaleString()} / 1,001)`}
          </span>
        </div>
      </div>
    );
  }

  return (
    <EligibilityCard
      title="LIVE Streaming Access"
      eligible={status.eligible}
      summary={status.reason}
      requirementLabel="More than 1,000 followers (> 1,000)"
      currentLabel={`${status.followersCount.toLocaleString()} followers`}
    />
  );
};

/**
 * 6. GiftEligibilityNotice â€” Short Feed (1â€“99, or 1â€“500 if >100K followers) vs LIVE (All)
 */
export const GiftEligibilityNotice: React.FC<{
  surface: 'short_feed' | 'live';
  recipientName: string;
  recipientFollowersCount: number;
  className?: string;
}> = ({ surface, recipientName, recipientFollowersCount, className = '' }) => {
  if (surface === 'live') {
    return (
      <div
        className={`rounded-2xl lg-frosted px-3.5 py-2.5 flex items-center gap-2 text-xs border border-[#25F4EE]/35 ${className}`}
      >
        <Sparkles size={14} className="text-[#25F4EE] shrink-0" />
        <span className="text-[var(--text-secondary)] leading-snug">
          <strong className="text-[var(--text-primary)]">LIVE Stage Gifts:</strong> All enabled
          gifts including 500+ VIP animations are unlocked for {recipientName}.
        </span>
      </div>
    );
  }

  const info = getShortFeedGiftEligibility(recipientFollowersCount);
  return (
    <div
      className={`rounded-2xl lg-frosted px-3.5 py-2.5 flex items-start gap-2 text-xs border ${
        info.extendedUnlocked ? 'border-[#FFD166]/45' : 'border-[var(--border-color)]'
      } ${className}`}
    >
      <Gift
        size={14}
        className={info.extendedUnlocked ? 'text-[#FFD166] shrink-0 mt-0.5' : 'text-[#25F4EE] shrink-0 mt-0.5'}
      />
      <div className="text-[var(--text-secondary)] leading-snug">
        {info.extendedUnlocked ? (
          <span>
            <strong className="text-[#FFD166]">Extended Short Feed Unlocked:</strong>{' '}
            {recipientName} has {info.recipientFollowersCount.toLocaleString()} followers (&gt;100K),
            unlocking Short Feed gifts up to <strong>500 coins</strong>. Gifts above 500 coins stay LIVE-only.
          </span>
        ) : (
          <span>
            <strong className="text-[var(--text-primary)]">Short Feed Tier (1â€“99 Coins):</strong>{' '}
            {recipientName} has {info.recipientFollowersCount.toLocaleString()} followers. Gifts
            from 100â€“500 coins unlock above 100,000 followers; 500+ luxury gifts are LIVE-only.
          </span>
        )}
      </div>
    </div>
  );
};

/**
 * 7. EarningsBreakdown, WithdrawalBreakdown & PolicyDisclosure
 */
export const EarningsBreakdown: React.FC<{
  earnedCoins: number;
  grossEstimateCoins?: number;
}> = ({ earnedCoins }) => {
  const disclosure = getCommissionAndWithdrawalPolicyDisclosure();
  const estNpr = Math.round(earnedCoins * 0.9);
  return (
    <div className="rounded-3xl lg-crystal p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
            Net Creator Earnings
          </div>
          <div className="font-display font-mono-num text-2xl sm:text-3xl font-extrabold text-[#25F4EE] mt-0.5">
            {earnedCoins.toLocaleString()} Coins
          </div>
          <div className="text-xs text-[var(--text-secondary)] font-mono-num mt-0.5">
            Approx. settlement display: NPR {estNpr.toLocaleString()}
          </div>
        </div>
        <Coin3DBadge size={44} spin />
      </div>
      <p className="text-xs text-[var(--text-secondary)] leading-relaxed pt-2 border-t border-[var(--border-color)]/60">
        {disclosure.giftSplitBackendRule}
      </p>
    </div>
  );
};

export const WithdrawalBreakdown: React.FC<{
  earnedCoins: number;
  payoutMethod: 'esewa' | 'khalti' | 'bank';
}> = ({ earnedCoins, payoutMethod }) => {
  const pct = Math.min(100, Math.round((earnedCoins / CREATOR_MIN_WITHDRAWAL_COINS) * 100));
  const meetsThreshold = earnedCoins >= CREATOR_MIN_WITHDRAWAL_COINS;

  return (
    <div className="rounded-3xl lg-frosted p-4 sm:p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display text-sm font-extrabold text-[var(--text-primary)]">
          Withdrawal Eligibility & Threshold
        </h3>
        <span className="font-mono-num text-xs font-bold text-[#22C55E]">
          {earnedCoins.toLocaleString()} / {CREATOR_MIN_WITHDRAWAL_COINS.toLocaleString()} ({pct}%)
        </span>
      </div>
      <div className="h-2.5 rounded-full bg-black/25 overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#25F4EE] to-[#22C55E]"
          style={{ width: `${pct}%` }}
        />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
        <div className="p-3 rounded-2xl bg-[var(--bg-primary)]/50 border border-[var(--border-color)]/60">
          <div className="text-[11px] text-[var(--text-secondary)]">Selected Payout Rail</div>
          <div className="font-bold text-[var(--text-primary)] uppercase mt-0.5">{payoutMethod}</div>
        </div>
        <div className="p-3 rounded-2xl bg-[var(--bg-primary)]/50 border border-[var(--border-color)]/60">
          <div className="text-[11px] text-[var(--text-secondary)]">Threshold Status</div>
          <div className="font-bold text-[#22C55E] mt-0.5">
            {meetsThreshold ? 'Threshold Met (2,000+)' : 'Below 2,000 Minimum'}
          </div>
        </div>
      </div>
    </div>
  );
};

export const PolicyDisclosure: React.FC<{
  showTwentyPercentStatus?: boolean;
  className?: string;
}> = ({ showTwentyPercentStatus = true, className = '' }) => {
  const disclosure = getCommissionAndWithdrawalPolicyDisclosure();
  return (
    <div className={`rounded-3xl lg-frosted p-4 space-y-2.5 text-xs ${className}`}>
      <div className="flex items-center gap-2 font-display text-sm font-extrabold text-[var(--text-primary)]">
        <Info size={16} className="text-[#25F4EE] shrink-0" />
        <span>Transparent Fee & Policy Notice</span>
      </div>
      <p className="text-[var(--text-secondary)] leading-relaxed">
        {disclosure.coinPurchaseFeeRule}
      </p>
      <p className="text-[var(--text-secondary)] leading-relaxed">
        {disclosure.giftSplitBackendRule}
      </p>
      {showTwentyPercentStatus && (
        <div className="p-3 rounded-2xl bg-[#F59E0B]/10 border border-[#F59E0B]/35 text-[11px] text-[var(--text-secondary)] space-y-1">
          <div className="font-extrabold text-[#F59E0B]">
            Commission Policy Status: {disclosure.twentyPercentRuleStatus}
          </div>
          <p className="leading-relaxed">{disclosure.twentyPercentRuleNote}</p>
        </div>
      )}
    </div>
  );
};

/**
 * 8. PaymentConfirmationSheet â€” Liquid Glass Checkout Confirmation
 */
export const PaymentConfirmationSheet: React.FC<{
  open: boolean;
  providerName: string;
  packageName: string;
  baseCoins: number;
  bonusCoins: number;
  amountNpr: number;
  isProcessing: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({
  open,
  providerName,
  packageName,
  baseCoins,
  bonusCoins,
  amountNpr,
  isProcessing,
  onConfirm,
  onCancel,
}) => {
  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[var(--z-modal-base)] flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-md p-0 sm:p-4"
      onClick={() => !isProcessing && onCancel()}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl lg-frosted p-5 sm:p-6 space-y-4 gift-pop-3d"
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-display text-lg font-extrabold text-[var(--text-primary)]">
            Confirm {providerName} Payment
          </h3>
          <button
            type="button"
            disabled={isProcessing}
            onClick={onCancel}
            aria-label="Close confirmation"
            className="w-8 h-8 rounded-full lg-floating flex items-center justify-center cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        <div className="text-xs text-[var(--text-secondary)]">
          Package: <strong className="text-[var(--text-primary)]">{packageName}</strong> (
          {(baseCoins + bonusCoins).toLocaleString()} coins)
        </div>

        <FeeBreakdownCard
          amountNpr={amountNpr}
          baseCoins={baseCoins}
          bonusCoins={bonusCoins}
          providerName={providerName}
          defaultExpanded
        />

        <div className="flex items-center gap-2.5 pt-1">
          <AVYRAButton
            variant="secondary"
            className="flex-1"
            disabled={isProcessing}
            onClick={onCancel}
          >
            Cancel
          </AVYRAButton>
          <AVYRAButton
            variant="primary"
            className="flex-1"
            disabled={isProcessing}
            onClick={onConfirm}
          >
            {isProcessing ? 'Processing...' : `Pay NPR ${amountNpr.toLocaleString()}`}
          </AVYRAButton>
        </div>
      </div>
    </div>,
    document.body
  );
};

/**
 * 9. UsageLimitCard â€” Digital Wellbeing / Autonomous Spend Guardrails
 */
export const UsageLimitCard: React.FC<{
  title: string;
  subtitle: string;
  limitLabel: string;
  currentValueLabel: string;
  progressPct?: number;
  action?: React.ReactNode;
}> = ({ title, subtitle, limitLabel, currentValueLabel, progressPct, action }) => (
  <div className="rounded-3xl lg-frosted p-4 space-y-2.5">
    <div className="flex items-start justify-between gap-2">
      <div className="flex items-center gap-2 min-w-0">
        <Clock size={16} className="text-[#25F4EE] shrink-0" />
        <div className="min-w-0">
          <h3 className="font-display text-sm font-extrabold text-[var(--text-primary)] truncate">
            {title}
          </h3>
          <p className="text-[11px] text-[var(--text-secondary)] truncate">{subtitle}</p>
        </div>
      </div>
      <span className="font-mono-num text-xs font-bold text-[#FFD166] shrink-0">
        {limitLabel}
      </span>
    </div>
    {typeof progressPct === 'number' && (
      <div className="h-2 rounded-full bg-black/25 overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#25F4EE] to-[#B388FF]"
          style={{ width: `${Math.max(0, Math.min(100, progressPct))}%` }}
        />
      </div>
    )}
    <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
      <span className="font-mono-num">{currentValueLabel}</span>
      {action}
    </div>
  </div>
);

