import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Coins,
  CreditCard,
  Eye,
  EyeOff,
  Gift,
  Play,
  Send,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import {
  AppRoute,
  CoinPackage,
  CreatorProfile,
  ExpenseGiftPackage,
  GiftCategory,
  GiftItem,
  PaymentProvider,
} from '../types/AVYRA';
import {
  COIN_PACKAGES,
  EXPENSE_GIFT_PACKAGES,
  GIFT_CATALOG,
  GIFT_CATEGORIES,
  resolveGiftCategory,
} from '../data/seedData';
import { useAVYRA } from '../context/AVYRAContext';
import { coreApi } from '../services/coreApi';
import { Coin3DBadge, CreatorAvatar, AVYRAEmptyState, VerifiedBadge } from '../components/CommonComponents';
import { AVYRAButton, AVYRAPageHeader, AVYRATabs } from '../components/DesignSystem';
import { giftAnimationEngine } from '../engine/GiftAnimationEngine';
import { formatT, translateCategory, useAVYRAI18n } from '../i18n/translations';
import { DailyGiftQuotaBanner } from '../components/AutonomousGiftHistory';
import {
  CoinBalanceCard,
  EarningsBreakdown,
  FeeBreakdownCard,
  PaymentConfirmationSheet,
  PolicyDisclosure,
  PurchaseReceiptData,
  PurchaseSummary,
  TransactionStatusCard,
  WithdrawalBreakdown,
} from '../components/BusinessRuleCards';

const CreatorPackagePickerModal: React.FC<{
  open: boolean;
  pkg: ExpenseGiftPackage | null;
  gift: GiftItem | null;
  creators: CreatorProfile[];
  coinBalance: number;
  onClose: () => void;
  onSelectCreator: (creator: CreatorProfile) => void;
  onGoRecharge: () => void;
}> = ({
  open,
  pkg,
  gift,
  creators,
  coinBalance,
  onClose,
  onSelectCreator,
  onGoRecharge,
}) => {
  const { t } = useAVYRAI18n();
  const [genderTab, setGenderTab] = useState<'all' | 'female' | 'male'>(
    pkg?.targetGender ??
      (gift?.recommendedFor === 'female' ? 'female' : gift?.recommendedFor === 'male' ? 'male' : 'all')
  );

  React.useEffect(() => {
    if (pkg) setGenderTab(pkg.targetGender);
    else if (gift?.recommendedFor === 'female' || gift?.recommendedFor === 'male') {
      setGenderTab(gift.recommendedFor);
    } else {
      setGenderTab('all');
    }
  }, [pkg, gift, open]);

  if (!open || (!pkg && !gift)) return null;

  const cost = pkg ? pkg.totalCoins : gift!.coinCost;
  const canAfford = coinBalance >= cost;
  const filteredCreators = creators.filter((c) => {
    if (c.isBlocked) return false;
    if (genderTab === 'all') return true;
    return c.gender === genderTab;
  });

  const pickerModalNode = (
    <div
      className="fixed inset-0 z-[var(--z-modal-base)] flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md max-h-[85vh] flex flex-col rounded-t-3xl sm:rounded-3xl lg-frosted shadow-2xl overflow-hidden"
      >
        <div className="shrink-0 flex items-center justify-between gap-3 px-5 py-4 border-b border-[var(--border-color)]/60">
          <div className="min-w-0">
            <h3 className="font-display text-base font-bold text-[var(--text-primary)] truncate">
              {formatT(t.walletSendItemTitle, {
                name: pkg ? pkg.name : `${gift!.emoji} ${gift!.name}`,
              })}
            </h3>
            <p className="text-xs text-[var(--text-secondary)] truncate">
              {cost.toLocaleString()} {t.coins} · {t.catalogChooseCreator}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="w-9 h-9 rounded-full lg-floating flex items-center justify-center cursor-pointer shrink-0"
          >
            <X size={15} />
          </button>
        </div>

        <div className="flex-1 min-h-0 p-4 space-y-3 overflow-y-auto">
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl lg-primary">
            {[
              { id: 'all' as const, label: t.catalogAllCreators },
              { id: 'female' as const, label: t.catalogFemale },
              { id: 'male' as const, label: t.catalogMale },
            ].map((tabOpt) => (
              <button
                key={tabOpt.id}
                type="button"
                onClick={() => setGenderTab(tabOpt.id)}
                className={`min-h-[36px] py-1.5 rounded-xl text-xs font-bold cursor-pointer truncate px-1 ${
                  genderTab === tabOpt.id
                    ? 'bg-gradient-to-r from-[#F23868] to-[#9B5DE5] text-white shadow-sm'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {tabOpt.label}
              </button>
            ))}
          </div>

          <div className="space-y-2">
            {filteredCreators.map((c) => (
              <button
                key={c.id}
                type="button"
                disabled={!canAfford}
                onClick={() => onSelectCreator(c)}
                className="w-full p-3 rounded-2xl lg-primary hover:border-[#F23868] disabled:opacity-50 flex items-center justify-between gap-2.5 text-left cursor-pointer transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <CreatorAvatar
                    displayName={c.displayName}
                    size={40}
                    isLive={c.isLiveNow}
                    genreKey={c.genreKey}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <span className="text-sm font-bold text-[var(--text-primary)] truncate">
                        {c.displayName}
                      </span>
                      {c.verified && <VerifiedBadge size={13} />}
                    </div>
                    <div className="text-[11px] text-[var(--text-secondary)] truncate">
                      @{c.username} ·{' '}
                      {c.gender === 'female'
                        ? t.catalogFemale
                        : c.gender === 'male'
                          ? t.catalogMale
                          : t.sendGiftGenderDuo}{' '}
                      · {c.genreKey}
                    </div>
                  </div>
                </div>
                <span className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-gradient-to-r from-[#F23868] to-[#FF3B7F] text-white text-[11px] font-extrabold whitespace-nowrap">
                  <Send size={11} /> {t.send} · {cost}🪙
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="shrink-0 border-t border-[var(--border-color)]/60 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] text-[var(--text-secondary)]">{t.sendGiftBalance}</div>
            <div className="font-mono-num text-sm font-extrabold text-[#FFD166]">
              🪙 {coinBalance.toLocaleString()} {t.coins}
            </div>
          </div>
          {!canAfford ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onGoRecharge();
              }}
              className="min-h-[44px] px-4 py-2 rounded-full bg-[#FFD166] text-[#090612] text-xs font-extrabold shadow-lg cursor-pointer shrink-0"
            >
              {formatT(t.sendGiftNeedCoins, { amount: (cost - coinBalance).toLocaleString() })}
            </button>
          ) : (
            <span className="text-[11px] font-bold text-[#25F4EE] text-right">
              {t.walletTapCreatorSub}
            </span>
          )}
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(pickerModalNode, document.body) : pickerModalNode;
};

export const WalletScreen: React.FC<{
  onBack: () => void;
  onNavigate: (route: AppRoute) => void;
}> = ({ onBack, onNavigate }) => {
  const { state, preferences, toggleHideBalance, sendGiftPackage } = useAVYRA();
  const { t } = useAVYRAI18n();
  const [walletTab, setWalletTab] = useState<'overview' | 'gift_history'>('overview');
  const [giftDirFilter, setGiftDirFilter] = useState<'all' | 'sent' | 'received'>('all');
  const [txFilter, setTxFilter] = useState<'all' | 'credit' | 'debit'>('all');
  const [txStatusFilter, setTxStatusFilter] = useState<'all' | 'completed' | 'pending' | 'failed'>('all');
  const [expensePeriod, setExpensePeriod] = useState<'daily' | 'monthly'>('monthly');
  const [packageGenderTab, setPackageGenderTab] = useState<'female' | 'male'>('female');
  const [pickerPkg, setPickerPkg] = useState<ExpenseGiftPackage | null>(null);

  const filteredTx = useMemo(() => {
    return state.walletTransactions.filter((txItem) => {
      if (txFilter !== 'all' && txItem.txType !== txFilter) return false;
      if (txStatusFilter === 'completed') return txItem.status === 'Completed';
      if (txStatusFilter === 'pending') return txItem.status.toLowerCase().includes('pending');
      if (txStatusFilter === 'failed') return txItem.status.toLowerCase().includes('failed');
      return true;
    });
  }, [state.walletTransactions, txFilter, txStatusFilter]);

  const filteredGiftHistory = useMemo(() => {
    if (giftDirFilter === 'all') return state.giftHistory;
    return state.giftHistory.filter((g) => g.direction === giftDirFilter);
  }, [state.giftHistory, giftDirFilter]);

  const giftHistoryTotals = useMemo(() => {
    let sentCoins = 0;
    let sentCount = 0;
    let receivedCoins = 0;
    let receivedCount = 0;
    for (const gh of state.giftHistory) {
      if (gh.direction === 'sent') {
        sentCoins += gh.coinCost;
        sentCount += 1;
      } else {
        receivedCoins += gh.receiverCreditedCoins ?? gh.coinCost;
        receivedCount += 1;
      }
    }
    return { sentCoins, sentCount, receivedCoins, receivedCount };
  }, [state.giftHistory]);

  const replayGift3D = (giftName: string, giftEmoji: string, coinCost: number) => {
    const cleanName = giftName.replace(/\s*×\d+$/, '').toLowerCase();
    const matched =
      GIFT_CATALOG.find((g) => g.name.toLowerCase() === cleanName) ??
      GIFT_CATALOG.find((g) => g.emoji === giftEmoji);
    const qtyMatch = giftName.match(/×(\d+)$/);
    const quantity = qtyMatch ? Number(qtyMatch[1]) || 1 : 1;

    giftAnimationEngine.enqueue({
      id: Date.now() + Math.floor(Math.random() * 1000),
      giftId: matched?.id,
      giftName: matched?.name ?? giftName.replace(/\s*×\d+$/, ''),
      giftEmoji: matched?.emoji ?? giftEmoji,
      quantity,
      totalCoins: coinCost,
      senderUsername: preferences.myUsername,
      recipientName: preferences.myUsername,
      isPremium: matched ? matched.tier === 'live_premium' : coinCost >= 50,
      rarity: matched?.rarity,
      isPreview: true,
    });
  };

  const previewGifts = useMemo(
    () => [
      ...GIFT_CATALOG.filter((g) => g.tier === 'short_feed').slice(0, 3),
      ...GIFT_CATALOG.filter((g) => g.tier === 'live_premium').slice(0, 3),
    ],
    []
  );

  const expenseAnalytics = useMemo(() => {
    const now = Date.now();
    const dayMs = 86_400_000;
    const cutoff = expensePeriod === 'daily' ? now - dayMs : now - 30 * dayMs;

    const debits = state.walletTransactions.filter(
      (txItem) => txItem.txType === 'debit' && txItem.timestamp >= cutoff
    );
    const recharges = state.walletTransactions.filter(
      (txItem) => txItem.txType === 'credit' && txItem.coinDelta > 0 && txItem.timestamp >= cutoff
    );
    const sentGifts = state.giftHistory.filter(
      (g) => g.direction === 'sent' && g.timestamp >= cutoff
    );
    const receivedGifts = state.giftHistory.filter(
      (g) => g.direction === 'received' && g.timestamp >= cutoff
    );

    const spentCoins = debits.reduce((sum, txItem) => sum + Math.abs(txItem.coinDelta), 0);
    const rechargedNpr = recharges.reduce((sum, txItem) => sum + (txItem.amountNpr ?? 0), 0);
    const rechargedCoins = recharges.reduce((sum, txItem) => sum + txItem.coinDelta, 0);
    const receivedCoins = receivedGifts.reduce((sum, g) => sum + g.coinCost, 0);

    let shortFeedCoins = 0;
    let shortFeedCount = 0;
    let livePremiumCoins = 0;
    let livePremiumCount = 0;

    const categoryMap: Record<GiftCategory, { coins: number; count: number }> = {
      Love: { coins: 0, count: 0 },
      'Nepali Snacks': { coins: 0, count: 0 },
      'Floral & Love': { coins: 0, count: 0 },
      'Culture & Music': { coins: 0, count: 0 },
      'Luxury & Rides': { coins: 0, count: 0 },
      'Himalayan VIP': { coins: 0, count: 0 },
    };

    for (const gh of sentGifts) {
      const cleanName = gh.giftName.replace(/\s*×\d+$/, '').toLowerCase();
      const catalogItem = GIFT_CATALOG.find((c) => c.name.toLowerCase() === cleanName);
      const isShortFeed = catalogItem ? catalogItem.tier === 'short_feed' : gh.coinCost <= 30;
      if (isShortFeed) {
        shortFeedCoins += gh.coinCost;
        shortFeedCount += 1;
      } else {
        livePremiumCoins += gh.coinCost;
        livePremiumCount += 1;
      }

      const category = gh.giftCategory ?? resolveGiftCategory(gh.giftName, gh.coinCost);
      categoryMap[category].coins += gh.coinCost;
      categoryMap[category].count += 1;
    }

    const categoriesSorted = GIFT_CATEGORIES.map((cat) => ({
      category: cat,
      ...categoryMap[cat],
    })).sort((a, b) => b.coins - a.coins);
    const totalCatCoins = Math.max(
      1,
      categoriesSorted.reduce((s, c) => s + c.coins, 0)
    );

    const otherDebitCoins = Math.max(0, spentCoins - (shortFeedCoins + livePremiumCoins));
    const serviceFeeNpr = Math.round(rechargedNpr * 0.1);

    const dayNames = [t.daySun, t.dayMon, t.dayTue, t.dayWed, t.dayThu, t.dayFri, t.daySat];
    const last7Days = Array.from({ length: 7 }, (_, i) => {
      const daysAgo = 6 - i;
      const start = now - (daysAgo + 1) * dayMs;
      const end = now - daysAgo * dayMs;
      const daySpend = state.walletTransactions
        .filter((txItem) => txItem.txType === 'debit' && txItem.timestamp >= start && txItem.timestamp < end)
        .reduce((sum, txItem) => sum + Math.abs(txItem.coinDelta), 0);
      const labelDate = new Date(end - 1);
      const label = daysAgo === 0 ? t.walletTodayLabel : dayNames[labelDate.getDay()];
      return { label, coins: daySpend };
    });

    const maxBar = Math.max(100, ...last7Days.map((d) => d.coins));

    return {
      spentCoins,
      spentNprEst: Math.round(spentCoins * 0.9),
      rechargedNpr,
      rechargedCoins,
      receivedCoins,
      shortFeedCoins,
      shortFeedCount,
      livePremiumCoins,
      livePremiumCount,
      otherDebitCoins,
      serviceFeeNpr,
      sentGiftCount: sentGifts.length,
      categoriesSorted,
      totalCatCoins,
      last7Days,
      maxBar,
    };
  }, [expensePeriod, state.giftHistory, state.walletTransactions, t]);

  const totalBreakdownCoins = Math.max(
    1,
    expenseAnalytics.shortFeedCoins +
      expenseAnalytics.livePremiumCoins +
      expenseAnalytics.otherDebitCoins
  );

  const visibleExpensePackages = useMemo(
    () => EXPENSE_GIFT_PACKAGES.filter((p) => p.targetGender === packageGenderTab),
    [packageGenderTab]
  );

  return (
    <div className="AVYRA-page-container space-y-6">
      <AVYRAPageHeader
        onBack={onBack}
        title={t.walletTitle}
        actions={
          <AVYRAButton
            size="sm"
            variant="secondary"
            onClick={toggleHideBalance}
            aria-label={t.walletToggleBalanceAria}
          >
            {preferences.hideBalance ? <Eye size={14} /> : <EyeOff size={14} />}
            <span>{preferences.hideBalance ? t.walletShowBalance : t.walletHideShort}</span>
          </AVYRAButton>
        }
      />

      <AVYRATabs
        activeId={walletTab}
        onChange={setWalletTab}
        tabs={[
          { id: 'overview', label: t.walletTabOverview, icon: <Wallet size={14} /> },
          {
            id: 'gift_history',
            label: t.walletTabGiftHistory,
            icon: <Gift size={14} />,
            count: state.giftHistory.length,
          },
        ]}
      />

      {walletTab === 'gift_history' ? (
        <section className="space-y-5">
          {/* Header + Filter */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                {t.walletGiftHistoryTitle}
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">{t.walletGiftHistorySub}</p>
            </div>

            <div className="flex gap-1 p-1 rounded-xl lg-frosted">
              {[
                { id: 'all' as const, label: t.all },
                { id: 'sent' as const, label: t.catalogSent },
                { id: 'received' as const, label: t.catalogReceived },
              ].map((dir) => (
                <button
                  key={dir.id}
                  type="button"
                  onClick={() => setGiftDirFilter(dir.id)}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                    giftDirFilter === dir.id
                      ? 'bg-[var(--accent)] text-white'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {dir.label}
                </button>
              ))}
            </div>
          </div>

          {/* Flat Summary KPIs */}
          <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl lg-crystal space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                <ArrowUpRight size={13} className="text-[#F23868]" />
                <span>{t.walletTotalSentLabel}</span>
              </div>
              <div className="font-display font-mono-num text-xl font-extrabold text-[#F23868]">
                {preferences.hideBalance
                  ? '••••'
                  : `${giftHistoryTotals.sentCoins.toLocaleString()} 🪙`}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)] font-mono-num">
                {formatT(t.walletGiftsCount, { count: giftHistoryTotals.sentCount })}
              </div>
            </div>

            <div className="p-4 rounded-2xl lg-crystal space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                <ArrowDownLeft size={13} className="text-[#22C55E]" />
                <span>{t.walletTotalReceivedLabel}</span>
              </div>
              <div className="font-display font-mono-num text-xl font-extrabold text-[#22C55E]">
                {preferences.hideBalance
                  ? '••••'
                  : `+${giftHistoryTotals.receivedCoins.toLocaleString()} 🪙`}
              </div>
              <div className="text-[11px] text-[var(--text-secondary)] font-mono-num">
                {formatT(t.walletGiftsCount, { count: giftHistoryTotals.receivedCount })}
              </div>
            </div>
          </div>

          {filteredGiftHistory.length === 0 ? (
            <AVYRAEmptyState
              title={formatT(t.catalogNoHistoryTitle, {
                filter:
                  giftDirFilter === 'received'
                    ? t.catalogReceived
                    : giftDirFilter === 'sent'
                      ? t.catalogSent
                      : t.all,
              })}
              subtitle={t.catalogNoHistorySub}
            />
          ) : (
            <div className="divide-y divide-[var(--border-color)]/60 rounded-2xl lg-primary overflow-hidden">
              {filteredGiftHistory.map((gh) => {
                const isSent = gh.direction === 'sent';
                const cat = gh.giftCategory ?? resolveGiftCategory(gh.giftName, gh.coinCost);
                const senderHandle = isSent ? preferences.myUsername : gh.peerUsername;
                const receiverHandle = isSent ? gh.peerUsername : preferences.myUsername;
                const formattedDate = new Date(gh.timestamp).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                });
                const matchedCreator = state.creators.find(
                  (c) => c.username.toLowerCase() === gh.peerUsername.toLowerCase()
                );

                return (
                  <div
                    key={gh.id}
                    className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="text-2xl shrink-0 mt-0.5">{gh.giftEmoji}</span>
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-bold text-[var(--text-primary)]">
                            {gh.giftName}
                          </span>
                          <span
                            className={`text-[11px] font-bold ${
                              isSent ? 'text-[#F23868]' : 'text-[#22C55E]'
                            }`}
                          >
                            · {isSent ? t.walletDirectionSent : t.walletDirectionReceived}
                          </span>
                          <span className="text-[11px] text-[var(--text-secondary)]">
                            · {translateCategory(cat, t)}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap text-xs text-[var(--text-secondary)]">
                          <span>@{senderHandle}</span>
                          <span>→</span>
                          {matchedCreator && isSent ? (
                            <button
                              type="button"
                              onClick={() =>
                                onNavigate({ name: 'UserProfile', creatorId: matchedCreator.id })
                              }
                              className="font-semibold text-[#25F4EE] hover:underline cursor-pointer"
                            >
                              @{receiverHandle}
                            </button>
                          ) : (
                            <span className="font-semibold text-[var(--text-primary)]">
                              @{receiverHandle}
                            </span>
                          )}
                          <span>· {formattedDate} ({gh.createdAtLabel})</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between sm:justify-end gap-3 shrink-0">
                      <div className="text-left sm:text-right">
                        <div
                          className={`font-mono-num text-sm font-extrabold ${
                            isSent ? 'text-[#F23868]' : 'text-[#22C55E]'
                          }`}
                        >
                          {isSent ? '-' : '+'}
                          {gh.coinCost.toLocaleString()} 🪙
                        </div>
                        {gh.receiverCreditedCoins !== undefined && (
                          <div className="text-[10px] font-mono-num text-[var(--text-secondary)]">
                            @{gh.peerUsername} +{gh.receiverCreditedCoins.toLocaleString()}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => replayGift3D(gh.giftName, gh.giftEmoji, gh.coinCost)}
                        className="inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-full lg-floating hover:border-[#25F4EE] text-xs font-bold text-[#25F4EE] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                      >
                        <Play size={12} />
                        <span>{t.walletPreviewBtn}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      ) : (
        <>
          {/* Crystal Glass Coin Balance Hero */}
          <CoinBalanceCard
            balance={preferences.coinBalance}
            purchasedCoins={preferences.totalPurchasedCoins}
            spentCoins={preferences.totalSpentCoins}
            earnedCoins={preferences.creatorEarnedCoins}
            hideBalance={preferences.hideBalance}
            onRecharge={() => onNavigate({ name: 'CoinRecharge' })}
            onViewEarnings={() => onNavigate({ name: 'Earnings' })}
          />

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                document.getElementById('wallet-ledger')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="min-h-[56px] p-2.5 rounded-2xl lg-floating hover:border-[#25F4EE]/50 flex flex-col items-center justify-center gap-1 cursor-pointer min-w-0"
            >
              <CreditCard size={17} className="text-[#25F4EE] shrink-0" />
              <span className="text-[11px] sm:text-xs font-semibold text-[var(--text-primary)] truncate max-w-full">
                {t.walletLedgerTitle}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ name: 'Earnings' })}
              className="min-h-[56px] p-2.5 rounded-2xl lg-floating hover:border-[#22C55E]/50 flex flex-col items-center justify-center gap-1 cursor-pointer min-w-0"
            >
              <TrendingUp size={17} className="text-[#22C55E] shrink-0" />
              <span className="text-[11px] sm:text-xs font-semibold text-[var(--text-primary)] truncate max-w-full">
                {t.quickEarnings}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ name: 'CoinRecharge' })}
              className="min-h-[56px] p-2.5 rounded-2xl lg-floating hover:border-[#FFD166]/50 flex flex-col items-center justify-center gap-1 cursor-pointer min-w-0"
            >
              <Coins size={17} className="text-[#FFD166] shrink-0" />
              <span className="text-[11px] sm:text-xs font-semibold text-[var(--text-primary)] truncate max-w-full">
                {t.recharge}
              </span>
            </button>
          </div>

          <DailyGiftQuotaBanner
            compact
            onOpenNotifications={() => onNavigate({ name: 'Notifications' })}
          />

          {/* Flat Gift Catalog Preview Strip (no nested boxes) */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onNavigate({ name: 'GiftCatalog' })}
                className="font-display text-sm sm:text-base font-bold text-[var(--text-primary)] hover:text-[#25F4EE] transition-colors cursor-pointer"
              >
                {t.walletGiftCatalogBtn} →
              </button>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'AutonomousGifts' })}
                  className="text-xs font-bold text-[#25F4EE] hover:underline cursor-pointer"
                >
                  Auto-Gifts
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'GiftCatalog' })}
                  className="text-xs font-mono-num font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap cursor-pointer"
                >
                  All {GIFT_CATALOG.length} gifts
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
              {previewGifts.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => onNavigate({ name: 'GiftCatalog' })}
                  className="p-2.5 rounded-2xl lg-crystal hover:border-[#25F4EE]/60 text-center cursor-pointer transition-colors"
                >
                  <div className="text-2xl">{g.emoji}</div>
                  <div className="text-[11px] font-semibold text-[var(--text-primary)] truncate mt-1">
                    {g.name}
                  </div>
                  <div className="font-mono-num text-[11px] font-extrabold text-[#FFD166]">
                    🪙 {g.coinCost}
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* Streamlined Single-Level Expense Summary */}
          <section className="rounded-2xl lg-primary p-4 sm:p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <BarChart3 size={17} className="text-[#F23868] shrink-0" />
                <h2 className="font-display text-sm sm:text-base font-bold text-[var(--text-primary)] truncate">
                  {t.walletExpenseTitle}
                </h2>
              </div>

              <div className="flex p-1 rounded-xl lg-frosted">
                <button
                  type="button"
                  onClick={() => setExpensePeriod('daily')}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                    expensePeriod === 'daily'
                      ? 'bg-[var(--accent)] text-white'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {t.walletDaily24h}
                </button>
                <button
                  type="button"
                  onClick={() => setExpensePeriod('monthly')}
                  className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                    expensePeriod === 'monthly'
                      ? 'bg-[var(--accent)] text-white'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {t.walletMonthly30d}
                </button>
              </div>
            </div>

            {/* KPI Strip separated by hairline dividers */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-[var(--border-color)]">
              <div className="space-y-0.5">
                <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
                  {expensePeriod === 'daily' ? t.walletTodayGiftSpend : t.walletMonthlyGiftSpend}
                </div>
                <div className="font-display font-mono-num text-xl font-extrabold text-[#F23868]">
                  {preferences.hideBalance
                    ? '••••'
                    : `${expenseAnalytics.spentCoins.toLocaleString()} ${t.coins}`}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)] font-mono-num">
                  ≈ NPR {preferences.hideBalance ? '••••' : expenseAnalytics.spentNprEst.toLocaleString()} ·{' '}
                  {formatT(t.walletGiftsCount, { count: expenseAnalytics.sentGiftCount })}
                </div>
              </div>

              <div className="space-y-0.5">
                <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
                  {expensePeriod === 'daily' ? t.walletTodayRecharged : t.walletMonthlyRecharged}
                </div>
                <div className="font-display font-mono-num text-xl font-extrabold text-[#FFD166]">
                  NPR {preferences.hideBalance ? '••••' : expenseAnalytics.rechargedNpr.toLocaleString()}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)] font-mono-num">
                  {formatT(t.walletFeeEst, {
                    coins: expenseAnalytics.rechargedCoins.toLocaleString(),
                    fee: expenseAnalytics.serviceFeeNpr,
                  })}
                </div>
              </div>

              <div className="space-y-0.5">
                <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
                  {expensePeriod === 'daily' ? t.walletTodayGiftsReceived : t.walletMonthlyGiftsReceived}
                </div>
                <div className="font-display font-mono-num text-xl font-extrabold text-[#25F4EE]">
                  +{preferences.hideBalance ? '••••' : expenseAnalytics.receivedCoins.toLocaleString()}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">{t.walletCreatorInflow}</div>
              </div>
            </div>

            {/* Tier Split & 7-Day Trend */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-4 border-t border-[var(--border-color)]">
              <div className="space-y-2.5">
                <div className="text-xs font-bold text-[var(--text-primary)]">{t.walletSpendByTier}</div>
                {[
                  {
                    label: t.walletTierShortLabel,
                    coins: expenseAnalytics.shortFeedCoins,
                    color: '#25F4EE',
                  },
                  {
                    label: t.walletTierLiveLabel,
                    coins: expenseAnalytics.livePremiumCoins,
                    color: '#F23868',
                  },
                  {
                    label: t.walletTierOtherLabel,
                    coins: expenseAnalytics.otherDebitCoins,
                    color: '#FFD166',
                  },
                ].map((row) => {
                  const pct = Math.round((row.coins / totalBreakdownCoins) * 100);
                  return (
                    <div key={row.label} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[var(--text-primary)] truncate">
                          {row.label}
                        </span>
                        <span className="font-mono-num font-bold shrink-0" style={{ color: row.color }}>
                          {row.coins.toLocaleString()} ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[var(--bg-primary)] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${Math.max(row.coins > 0 ? 6 : 0, pct)}%`,
                            backgroundColor: row.color,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[var(--text-primary)]">{t.wallet7DayTrend}</span>
                  <span className="text-[10px] font-mono-num text-[var(--text-secondary)]">
                    {t.walletCoinsPerDay}
                  </span>
                </div>

                <div className="grid grid-cols-7 gap-1.5 items-end h-24 pt-2">
                  {expenseAnalytics.last7Days.map((d) => {
                    const hPct =
                      d.coins === 0
                        ? 8
                        : Math.max(16, Math.round((d.coins / expenseAnalytics.maxBar) * 100));
                    return (
                      <div key={d.label} className="flex flex-col items-center justify-end gap-1 h-full">
                        <span className="font-mono-num text-[9px] text-[var(--text-secondary)]">
                          {d.coins > 0 ? d.coins : ''}
                        </span>
                        <div
                          className={`w-full max-w-[24px] rounded-t-lg transition-all ${
                            d.coins > 0
                              ? 'bg-gradient-to-t from-[#F23868] to-[#9B5DE5]'
                              : 'bg-[var(--bg-primary)]'
                          }`}
                          style={{ height: `${hPct}%` }}
                        />
                        <span className="text-[10px] font-semibold text-[var(--text-secondary)]">
                          {d.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Top Gift Categories */}
            <div className="space-y-2.5 pt-4 border-t border-[var(--border-color)]">
              <div className="text-xs font-bold text-[var(--text-primary)]">
                {t.walletCatsGiftedTitle} ({expensePeriod === 'daily' ? '24h' : '30d'})
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-2.5">
                {expenseAnalytics.categoriesSorted.slice(0, 4).map((row) => {
                  const pct = Math.round((row.coins / expenseAnalytics.totalCatCoins) * 100);
                  return (
                    <div key={row.category} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[var(--text-primary)] truncate">
                          {translateCategory(row.category, t)}
                        </span>
                        <span className="font-mono-num font-bold text-[#FFD166] shrink-0">
                          {row.coins} ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[var(--bg-primary)] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#F23868] to-[#25F4EE]"
                          style={{ width: `${Math.max(row.coins > 0 ? 5 : 0, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Gift Packages (Single-level cards, no outer wrapper box) */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-sm sm:text-base font-bold text-[var(--text-primary)]">
                {t.walletPackagesTitle}
              </h2>
              <div className="flex p-1 rounded-xl lg-frosted">
                {[
                  { id: 'female' as const, label: t.sendGiftGenderFemale },
                  { id: 'male' as const, label: t.sendGiftGenderMale },
                ].map((genderOpt) => (
                  <button
                    key={genderOpt.id}
                    type="button"
                    onClick={() => setPackageGenderTab(genderOpt.id)}
                    className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                      packageGenderTab === genderOpt.id
                        ? 'bg-gradient-to-r from-[#F23868] to-[#9B5DE5] text-white'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {genderOpt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {visibleExpensePackages.map((pkg) => {
                const packItems = pkg.giftIds
                  .map((id) => GIFT_CATALOG.find((g) => g.id === id))
                  .filter((g): g is GiftItem => Boolean(g));
                return (
                  <div
                    key={pkg.id}
                    className="p-4 rounded-2xl lg-crystal flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-extrabold" style={{ color: pkg.accentColor }}>
                          {pkg.expenseBand}
                        </span>
                        <span className="text-[var(--text-secondary)]">
                          {translateCategory(pkg.dominantCategory, t)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 text-2xl py-0.5">
                        {packItems.map((it) => (
                          <span key={it.id} title={`${it.name} (${it.coinCost} ${t.coins})`}>
                            {it.emoji}
                          </span>
                        ))}
                      </div>

                      <div>
                        <div className="font-display font-bold text-sm text-[var(--text-primary)]">
                          {pkg.name}
                        </div>
                        <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">{pkg.reason}</p>
                      </div>
                    </div>

                    <div className="pt-2.5 border-t border-[var(--border-color)] flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-mono-num text-sm font-extrabold text-[#FFD166]">
                          🪙 {pkg.totalCoins.toLocaleString()}
                        </div>
                        <div className="text-[10px] font-mono-num text-[var(--text-secondary)]">
                          ≈ NPR {pkg.priceNprEst.toLocaleString()}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPickerPkg(pkg)}
                        className="inline-flex items-center gap-1.5 min-h-[38px] px-4 py-1.5 rounded-full bg-gradient-to-r from-[#F23868] to-[#FF3B7F] text-white text-xs font-extrabold hover:opacity-95 cursor-pointer"
                      >
                        <Send size={12} /> {t.sendGiftSendPack}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Creator Coin Accounts Leaderboard (single-level list) */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-sm sm:text-base font-bold text-[var(--text-primary)]">
                {t.walletCreatorAccountsTitle}
              </h2>
              <span className="font-mono-num text-xs font-bold text-[#22C55E]">
                {Object.keys(state.creatorCoinAccounts).length} {t.walletActiveLedgers}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {Object.values(state.creatorCoinAccounts)
                .sort((a, b) => b.netEarnedCoins - a.netEarnedCoins)
                .slice(0, 6)
                .map((acc) => {
                  const matchedCreator = state.creators.find(
                    (c) => c.username.toLowerCase() === acc.username.toLowerCase()
                  );
                  return (
                    <button
                      key={acc.username}
                      type="button"
                      onClick={() =>
                        matchedCreator && onNavigate({ name: 'UserProfile', creatorId: matchedCreator.id })
                      }
                      className="p-3 rounded-2xl lg-primary hover:border-[#25F4EE]/50 flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CreatorAvatar
                          displayName={acc.displayName}
                          size={38}
                          isLive={matchedCreator?.isLiveNow}
                          genreKey={matchedCreator?.genreKey}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                            {acc.lastGiftEmoji ? `${acc.lastGiftEmoji} ` : ''}@{acc.username}
                          </div>
                          <div className="text-[10px] text-[var(--text-secondary)] font-mono-num truncate">
                            {acc.giftsReceivedCount} {t.walletGrossLabel} {acc.grossGiftedCoins.toLocaleString()} 🪙
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="font-mono-num text-xs font-extrabold text-[#22C55E]">
                          +{acc.netEarnedCoins.toLocaleString()} 🪙
                        </div>
                        <div className="font-mono-num text-[10px] text-[var(--text-secondary)]">
                          ≈ NPR {Math.round(acc.netEarnedCoins * 0.9).toLocaleString()}
                        </div>
                      </div>
                    </button>
                  );
                })}
            </div>
          </section>

          {/* Transaction Ledger */}
          <section id="wallet-ledger" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-sm sm:text-base font-bold text-[var(--text-primary)]">
                {t.walletLedgerTitle}
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex gap-1 p-1 rounded-xl lg-frosted">
                  {[
                    { id: 'all' as const, label: t.walletAll },
                    { id: 'credit' as const, label: t.walletCoinsIn },
                    { id: 'debit' as const, label: t.walletCoinsOut },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setTxFilter(f.id)}
                      className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                        txFilter === f.id
                          ? 'bg-[var(--accent)] text-white'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <div className="flex gap-1 p-1 rounded-xl lg-frosted overflow-x-auto no-scrollbar">
                  {[
                    { id: 'all' as const, label: t.walletFilterAll },
                    { id: 'completed' as const, label: t.walletFilterCompleted },
                    { id: 'pending' as const, label: t.walletFilterPending },
                    { id: 'failed' as const, label: t.walletFilterFailed },
                  ].map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setTxStatusFilter(st.id)}
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
                        txStatusFilter === st.id
                          ? 'bg-[#25F4EE] text-[#0B0C10]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {filteredTx.length === 0 ? (
              <AVYRAEmptyState title={t.walletNoTxTitle} subtitle={t.walletNoTxSub} />
            ) : (
              <div className="space-y-2.5">
                {filteredTx.map((tx) => {
                  const statusLower = tx.status.toLowerCase();
                  const cardStatus: 'Completed' | 'Pending Policy' | 'Pending' | 'Failed' =
                    tx.status === 'Completed'
                      ? 'Completed'
                      : statusLower.includes('fail')
                        ? 'Failed'
                        : statusLower.includes('policy')
                          ? 'Pending Policy'
                          : 'Pending';

                  const feeDetail =
                    typeof tx.platformFeeNpr === 'number'
                      ? `10% Platform Fee: NPR ${tx.platformFeeNpr.toLocaleString()}${
                          typeof tx.netCoinValueNpr === 'number'
                            ? ` · Net Coin Value: NPR ${tx.netCoinValueNpr.toLocaleString()}`
                            : ''
                        }`
                      : null;

                  return (
                    <TransactionStatusCard
                      key={tx.id}
                      title={tx.title}
                      subtitle={`${tx.subtitle} · ${tx.createdAtLabel}`}
                      amountLabel={formatT(t.walletCoinsDelta, {
                        delta: tx.coinDelta > 0 ? `+${tx.coinDelta}` : tx.coinDelta,
                      })}
                      status={cardStatus}
                      feeDetail={feeDetail}
                    />
                  );
                })}
              </div>
            )}
          </section>

          <PolicyDisclosure />

          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
            <button
              type="button"
              onClick={() => onNavigate({ name: 'LegalDocuments', initialTab: 'coins' })}
              className="text-[#25F4EE] font-semibold hover:underline cursor-pointer"
            >
              Read Virtual Coins &amp; Gift Policy →
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ name: 'LegalDocuments', initialTab: 'terms' })}
              className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:underline cursor-pointer"
            >
              Terms of Service
            </button>
          </div>
        </>
      )}

      <CreatorPackagePickerModal
        open={Boolean(pickerPkg)}
        pkg={pickerPkg}
        gift={null}
        creators={state.creators}
        coinBalance={preferences.coinBalance}
        onClose={() => setPickerPkg(null)}
        onGoRecharge={() => onNavigate({ name: 'CoinRecharge' })}
        onSelectCreator={(creator) => {
          if (!pickerPkg) return;
          void sendGiftPackage({
            pkg: pickerPkg,
            recipientName: creator.displayName,
            recipientUsername: creator.username,
            recipientGender: creator.gender,
          }).then((ok) => {
            if (ok) setPickerPkg(null);
          });
        }}
      />
    </div>
  );
};

export const CoinRechargeScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { preferences, isProcessingPayment, purchaseCoins } = useAVYRA();
  const { t } = useAVYRAI18n();
  const [selectedPkg, setSelectedPkg] = useState<CoinPackage>(
    () => COIN_PACKAGES.find((p) => p.isPopular) ?? COIN_PACKAGES[1] ?? COIN_PACKAGES[0]
  );
  const [packages, setPackages] = useState<CoinPackage[]>(COIN_PACKAGES);
  const [provider, setProvider] = useState<PaymentProvider>(PaymentProvider.KHALTI);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [lastReceipt, setLastReceipt] = useState<PurchaseReceiptData | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    void coreApi
      .packages()
      .then((res) => {
        if (cancelled || res.packages.length === 0) return;
        setPackages(res.packages);
        setSelectedPkg(
          res.packages.find((p) => p.isPopular) ?? res.packages[1] ?? res.packages[0]
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const handleCheckout = async () => {
    const ok = await purchaseCoins(selectedPkg, provider);
    if (ok) {
      setConfirmOpen(false);
      setLastReceipt({
        txId: `TX-${Date.now().toString().slice(-6)}`,
        packageName: selectedPkg.name ?? `${selectedPkg.coins.toLocaleString()} Coins`,
        providerName: provider,
        amountNpr: selectedPkg.priceNpr,
        baseCoins: selectedPkg.coins,
        bonusCoins: selectedPkg.bonusCoins,
        status: 'Completed',
        timestampLabel: 'Just now',
      });
    }
  };

  return (
    <div className="AVYRA-page-container space-y-5">
      <AVYRAPageHeader
        onBack={onBack}
        title={t.rechargeTitle}
        subtitle={`${t.walletBalancePrefix} ${preferences.coinBalance.toLocaleString()} ${t.coins}`}
      />

      {lastReceipt && (
        <PurchaseSummary receipt={lastReceipt} onDismiss={() => setLastReceipt(null)} />
      )}

      <div className="relative rounded-3xl overflow-hidden lg-crystal p-4 sm:p-5 flex items-center justify-between gap-4">
        <div className="space-y-0.5 min-w-0">
          <div className="font-display text-base sm:text-lg font-extrabold text-[var(--text-primary)]">
            {t.rechargePromoTitle}
          </div>
          <p className="text-xs text-[var(--text-secondary)]">{t.rechargePromoSub}</p>
        </div>
        <Coin3DBadge size={46} spin />
      </div>

      <div className="space-y-2.5">
        <label className="text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)]">
          {t.rechargePackagesLabel}
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
          {packages.map((pkg) => {
            const active = selectedPkg.id === pkg.id;
            return (
              <button
                key={pkg.id}
                type="button"
                onClick={() => setSelectedPkg(pkg)}
                className={`relative p-3.5 sm:p-4 rounded-2xl lg-crystal text-center flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                  active
                    ? '!border-[#FFD166] shadow-[0_0_20px_rgba(255,209,102,0.22)] ring-1 ring-[#FFD166]/45'
                    : 'hover:!border-[#9B5DE5]'
                }`}
              >
                {pkg.badge && (
                  <span
                    className={`absolute -top-2.5 px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase tracking-wider shadow whitespace-nowrap ${
                      pkg.isPopular
                        ? 'bg-gradient-to-r from-[#FF7B54] to-[#F23868] text-white'
                        : 'bg-[#25F4EE] text-[#090612]'
                    }`}
                  >
                    {pkg.badge}
                  </span>
                )}

                <Coins size={18} className="text-[#FFD166] mt-1" />
                <div className="font-display font-mono-num text-lg sm:text-xl font-extrabold text-[var(--text-primary)]">
                  {pkg.coins.toLocaleString()}
                </div>
                {pkg.name && (
                  <div className="text-[11px] font-semibold text-[var(--text-secondary)] truncate w-full">
                    {pkg.name}
                  </div>
                )}
                {pkg.bonusCoins > 0 && (
                  <span className="font-mono-num text-[10px] font-bold text-[#22C55E]">
                    {formatT(t.walletBonusSuffix, { bonus: pkg.bonusCoins })}
                  </span>
                )}
                <div className="mt-1 font-mono-num font-bold text-xs text-[var(--text-secondary)]">
                  NPR {pkg.priceNpr.toLocaleString()}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setProvider(PaymentProvider.KHALTI)}
          className={`min-h-[52px] p-3.5 rounded-2xl lg-primary flex items-center justify-center gap-2.5 transition-all cursor-pointer ${
            provider === PaymentProvider.KHALTI
              ? '!border-[#6C5CE7] shadow-[0_0_16px_rgba(108,92,231,0.25)]'
              : ''
          }`}
        >
          <CreditCard size={18} className="text-[#6C5CE7]" />
          <span className="font-display font-extrabold text-sm text-[var(--text-primary)]">Khalti</span>
        </button>

        <button
          type="button"
          onClick={() => setProvider(PaymentProvider.ESEWA)}
          className={`min-h-[52px] p-3.5 rounded-2xl lg-primary flex items-center justify-center gap-2.5 transition-all cursor-pointer ${
            provider === PaymentProvider.ESEWA
              ? '!border-[#1ABC9C] shadow-[0_0_16px_rgba(26,188,156,0.25)]'
              : ''
          }`}
        >
          <Wallet size={18} className="text-[#1ABC9C]" />
          <span className="font-display font-extrabold text-sm text-[var(--text-primary)]">eSewa</span>
        </button>
      </div>

      <FeeBreakdownCard
        amountNpr={selectedPkg.priceNpr}
        baseCoins={selectedPkg.coins}
        bonusCoins={selectedPkg.bonusCoins}
        providerName={provider}
      />

      <button
        type="button"
        onClick={() => setConfirmOpen(true)}
        className="w-full min-h-[48px] py-3.5 rounded-full bg-gradient-to-r from-[#F23868] to-[#FF3B7F] text-white font-display font-extrabold text-sm shadow-[0_6px_22px_rgba(242,56,104,0.45)] hover:opacity-95 cursor-pointer"
      >
        {formatT(t.rechargeContinue, { price: selectedPkg.priceNpr.toLocaleString(), provider })}
      </button>

      <PaymentConfirmationSheet
        open={confirmOpen}
        providerName={provider}
        packageName={selectedPkg.name ?? `${selectedPkg.coins.toLocaleString()} Coins`}
        baseCoins={selectedPkg.coins}
        bonusCoins={selectedPkg.bonusCoins}
        amountNpr={selectedPkg.priceNpr}
        isProcessing={isProcessingPayment}
        onConfirm={handleCheckout}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
};

export const EarningsScreen: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { preferences, showMessage } = useAVYRA();
  const { t } = useAVYRAI18n();
  const [payoutMethod, setPayoutMethod] = useState<'esewa' | 'khalti' | 'bank'>('esewa');
  const [eligibility, setEligibility] = useState<{
    eligible: boolean;
    reason?: string;
    availableMinor?: number;
    policyConfigured?: boolean;
    payoutsEnabled?: boolean;
    minWithdrawalMinor?: number;
  } | null>(null);
  const [isRequesting, setIsRequesting] = useState(false);

  const refreshEligibility = React.useCallback(async () => {
    if (!preferences.isLoggedIn) {
      setEligibility(null);
      return;
    }
    try {
      setEligibility(await coreApi.withdrawalEligibility());
    } catch (err) {
      setEligibility(null);
      showMessage(err instanceof Error ? err.message : 'Could not load payout eligibility.');
    }
  }, [preferences.isLoggedIn, showMessage]);

  useEffect(() => {
    void refreshEligibility();
  }, [refreshEligibility]);

  const handleRequestPayout = async () => {
    if (!eligibility) {
      showMessage('Payout eligibility is unavailable. Sign in and try again.');
      return;
    }
    if (eligibility.policyConfigured === false) {
      showMessage(eligibility.reason ?? 'Withdrawals are disabled until the payout policy is configured.');
      return;
    }
    if (!eligibility.eligible) {
      showMessage(eligibility.reason ?? 'No earnings are available for withdrawal yet.');
      return;
    }
    setIsRequesting(true);
    try {
      await coreApi.requestWithdrawal({
        amountMinor: eligibility.availableMinor ?? 0,
        method: payoutMethod,
      });
      showMessage('Payout request submitted for review.');
      await refreshEligibility();
    } catch (err) {
      showMessage(err instanceof Error ? err.message : 'Could not submit the payout request.');
    } finally {
      setIsRequesting(false);
    }
  };

  return (
    <div className="AVYRA-page-container space-y-5">
      <AVYRAPageHeader onBack={onBack} title={t.earningsTitle} />

      <EarningsBreakdown earnedCoins={preferences.creatorEarnedCoins} />

      <WithdrawalBreakdown
        earnedCoins={preferences.creatorEarnedCoins}
        payoutMethod={payoutMethod}
      />

      {/* Payout Method Selector */}
      <div className="p-4 sm:p-5 rounded-3xl lg-primary space-y-3">
        <h2 className="font-display text-sm font-bold text-[var(--text-primary)]">
          {t.walletPayoutMethodTitle}
        </h2>
        <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-2.5">
          {[
            { id: 'esewa' as const, label: 'eSewa Wallet', sub: 'Instant NPR' },
            { id: 'khalti' as const, label: 'Khalti Pay', sub: 'Verified ID' },
            { id: 'bank' as const, label: 'Nepal Bank', sub: 'ConnectIPS' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setPayoutMethod(opt.id)}
              className={`min-h-[54px] p-3 rounded-2xl lg-floating text-left cursor-pointer transition-colors ${
                payoutMethod === opt.id ? '!border-[#F59E0B] bg-[#F59E0B]/10' : ''
              }`}
            >
              <div className="text-xs font-extrabold text-[var(--text-primary)]">{opt.label}</div>
              <div className="text-[10px] text-[var(--text-secondary)] mt-0.5">{opt.sub}</div>
            </button>
          ))}
        </div>
      </div>

      <div className="p-4 sm:p-5 rounded-3xl lg-floating space-y-1.5">
        <h2 className="font-display text-sm font-bold text-[var(--text-primary)]">
          Payout availability
        </h2>
        {eligibility ? (
          <>
            <p className="text-xs text-[var(--text-secondary)]">
              Available for withdrawal: {Number(eligibility.availableMinor ?? 0).toLocaleString()}
              {typeof eligibility.minWithdrawalMinor === 'number' && eligibility.minWithdrawalMinor > 0
                ? ` · Minimum: ${eligibility.minWithdrawalMinor.toLocaleString()}`
                : ''}
            </p>
            <p className="text-[11px] text-[var(--text-secondary)]">
              {eligibility.policyConfigured === false
                ? eligibility.reason ?? 'Withdrawal policy is not configured.'
                : eligibility.eligible
                  ? 'You can request a payout to the selected method.'
                  : 'No payable earnings yet. Gift revenue stays pending until the revenue policy is approved.'}
            </p>
          </>
        ) : (
          <p className="text-xs text-[var(--text-secondary)]">
            {preferences.isLoggedIn ? 'Checking payout eligibility…' : 'Sign in to see payout eligibility.'}
          </p>
        )}
      </div>

      <PolicyDisclosure />

      <button
        type="button"
        onClick={() => void handleRequestPayout()}
        disabled={isRequesting || !eligibility?.eligible}
        className="w-full min-h-[44px] py-3 rounded-full lg-floating text-xs font-bold text-[var(--text-primary)] hover:!border-[#F59E0B] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <AlertCircle size={15} className="text-[#F59E0B]" />
        <span>{isRequesting ? 'Submitting…' : t.earningsRequestBtn}</span>
      </button>
    </div>
  );
};

