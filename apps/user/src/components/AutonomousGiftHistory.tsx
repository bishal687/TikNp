import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowDownUp,
  ArrowUpRight,
  BellRing,
  Calendar,
  CheckCircle2,
  Clock,
  Pause,
  Play,
  Send,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import {
  AppRoute,
  AutonomousGiftLogRecord,
  AutonomousGiftLogStatus,
} from '../types/AVYRA';
import { GIFT_CATALOG } from '../data/seedData';
import { useAVYRA } from '../context/AVYRAContext';
import { giftAnimationEngine } from '../engine/GiftAnimationEngine';
import { computeGiftCoinSplit } from '../engine/AVYRAAlgorithms';
import { parseIsoDateLocal } from '../services/autonomousGiftEngine';
import {
  giftScheduler,
  MAX_DAILY_GIFT_QUOTA_COINS,
  MIN_DAILY_GIFT_QUOTA_COINS,
  useDailyGiftQuota,
} from '../services/giftScheduler';
import { formatT, translateCategory, useAVYRAI18n } from '../i18n/translations';
import { convertAdToBs, toNepaliDigits } from '../utils/nepaliCalendar';
import { AVYRAEmptyState } from './CommonComponents';

const QUOTA_PRESETS = [500, 1500, 3000, 5000] as const;

export const DailyGiftQuotaBanner: React.FC<{
  compact?: boolean;
  onOpenNotifications?: () => void;
}> = ({ compact = false, onOpenNotifications }) => {
  const { preferences, showMessage } = useAVYRA();
  const { t, isNe } = useAVYRAI18n();
  const quota = useDailyGiftQuota(preferences.myUsername);
  const [editing, setEditing] = useState(false);
  const [customLimit, setCustomLimit] = useState(String(quota.dailyLimitCoins));

  React.useEffect(() => {
    setCustomLimit(String(quota.dailyLimitCoins));
  }, [quota.dailyLimitCoins]);

  const barColor = quota.isLimitReached
    ? '#F23868'
    : quota.isNearLimit
      ? '#FFD166'
      : '#22C55E';

  const handleApplyLimit = (value: number) => {
    const updated = giftScheduler.setUserDailyQuotaLimit(preferences.myUsername, value);
    setEditing(false);
    showMessage(
      formatT(t.autoQuotaSavedToast, {
        limit: updated.dailyLimitCoins.toLocaleString(),
      })
    );
  };

  return (
    <div
      className={`rounded-2xl border p-3.5 sm:p-4 space-y-2.5 transition-colors ${
        quota.isLimitReached
          ? 'bg-[#F23868]/10 border-[#F23868]/40'
          : quota.isNearLimit
            ? 'bg-[#FFD166]/10 border-[#FFD166]/40'
            : 'bg-[var(--bg-secondary)] border-[var(--border-color)]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {quota.isLimitReached ? (
            <ShieldAlert size={16} style={{ color: barColor }} className="shrink-0" />
          ) : (
            <ShieldCheck size={16} style={{ color: barColor }} className="shrink-0" />
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-extrabold text-[var(--text-primary)]">
                {t.autoQuotaTitle}
              </span>
              <span className="text-[11px] font-bold" style={{ color: barColor }}>
                Â·{' '}
                {quota.isLimitReached
                  ? t.autoQuotaStatusReached
                  : quota.isNearLimit
                    ? t.autoQuotaStatusNear
                    : t.autoQuotaStatusHealthy}
              </span>
            </div>
            {!compact && (
              <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                {t.autoQuotaSub}
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setEditing((v) => !v)}
          className="inline-flex items-center gap-1 min-h-[36px] px-3 py-1 rounded-full bg-[var(--bg-primary)] border border-[var(--border-color)] hover:border-[#25F4EE] text-[11px] font-bold text-[var(--text-primary)] cursor-pointer shrink-0"
        >
          <SlidersHorizontal size={11} className="text-[#25F4EE]" />
          <span>{editing ? t.close : t.autoQuotaAdjustBtn}</span>
        </button>
      </div>

      {/* Progress meter */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-mono-num font-bold text-[var(--text-primary)]">
            {quota.usedCoins.toLocaleString()} / {quota.dailyLimitCoins.toLocaleString()} ðŸª™
          </span>
          <span className="font-mono-num text-[11px] font-semibold text-[var(--text-secondary)]">
            {formatT(t.autoQuotaRemainingLabel, {
              remaining: quota.remainingCoins.toLocaleString(),
              pct: quota.utilizationPct,
            })}
          </span>
        </div>

        <div className="h-2 rounded-full bg-[var(--bg-primary)] overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${Math.max(quota.usedCoins > 0 ? 4 : 0, quota.utilizationPct)}%`,
              backgroundColor: barColor,
            }}
          />
        </div>
      </div>

      {/* Alert notice when daily limit reached */}
      {quota.isLimitReached && (
        <div className="pt-2 border-t border-[#F23868]/30 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-[#F23868] font-semibold min-w-0">
            <BellRing size={14} className="shrink-0" />
            <span>
              {isNe
                ? 'à¤†à¤œà¤•à¥‹ à¤œà¤¿à¤®à¥à¤®à¥‡à¤µà¤¾à¤° à¤‰à¤ªà¤¹à¤¾à¤° à¤¸à¥€à¤®à¤¾ à¤ªà¥‚à¤°à¤¾ à¤­à¤¯à¥‹à¥¤ à¤­à¥‹à¤²à¤¿ à¤ªà¥à¤¨à¤ƒ à¤¸à¥à¤°à¥ à¤¹à¥à¤¨à¥‡à¤› à¤µà¤¾ à¤¸à¥€à¤®à¤¾ à¤¸à¤®à¤¾à¤¯à¥‹à¤œà¤¨ à¤—à¤°à¥à¤¨à¥à¤¹à¥‹à¤¸à¥à¥¤'
                : 'Daily responsible gifting limit reached for today. Further gifting is paused until tomorrow.'}
            </span>
          </div>
          {onOpenNotifications && (
            <button
              type="button"
              onClick={onOpenNotifications}
              className="px-3 py-1 rounded-full bg-[#F23868] text-white text-[11px] font-extrabold cursor-pointer shrink-0"
            >
              {t.alerts}
            </button>
          )}
        </div>
      )}

      {/* Inline Daily Quota Limit Adjuster */}
      {editing && (
        <div className="pt-2.5 border-t border-[var(--border-color)] space-y-2.5">
          <div className="flex items-center gap-1.5 flex-wrap">
            {QUOTA_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => handleApplyLimit(preset)}
                className={`min-h-[34px] px-3 py-1 rounded-full text-[11px] font-mono-num font-bold cursor-pointer border ${
                  quota.dailyLimitCoins === preset
                    ? 'bg-[#25F4EE] text-[#090612] border-transparent'
                    : 'bg-[var(--bg-primary)] border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {preset.toLocaleString()} ðŸª™
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="number"
              min={MIN_DAILY_GIFT_QUOTA_COINS}
              max={MAX_DAILY_GIFT_QUOTA_COINS}
              step={100}
              value={customLimit}
              onChange={(e) => setCustomLimit(e.target.value)}
              aria-label={t.autoQuotaCustomLabel}
              className="w-32 min-h-[38px] px-3 py-1.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs font-mono-num text-[var(--text-primary)]"
            />
            <button
              type="button"
              onClick={() => {
                const parsed = Number(customLimit);
                if (Number.isFinite(parsed) && parsed > 0) {
                  handleApplyLimit(parsed);
                }
              }}
              className="min-h-[38px] px-4 py-1.5 rounded-full bg-[var(--accent)] text-white text-xs font-bold cursor-pointer"
            >
              {t.save}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

interface AutonomousGiftHistoryProps {
  onNavigate: (route: AppRoute) => void;
}

export const AutonomousGiftHistory: React.FC<AutonomousGiftHistoryProps> = ({
  onNavigate,
}) => {
  const {
    state,
    preferences,
    triggerAutonomousGiftDispatchNow,
    toggleAutonomousRuleStatus,
  } = useAVYRA();
  const { t, isNe } = useAVYRAI18n();

  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'processed'>('all');
  const [directionFilter, setDirectionFilter] = useState<'all' | 'dispatched' | 'received'>('all');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');

  // Combine persisted autonomous gift logs with live pending entries from active AutonomousGiftRules
  const combinedTimeline = useMemo<AutonomousGiftLogRecord[]>(() => {
    const existingKeys = new Set(
      state.autonomousGiftLogs
        .filter((l) => l.ruleId && l.scheduledDateKey)
        .map((l) => `${l.ruleId}:${l.scheduledDateKey}`)
    );

    const pendingFromRules: AutonomousGiftLogRecord[] = state.autonomousGiftRules
      .filter(
        (rule) =>
          rule.status === 'active' &&
          !existingKeys.has(`${rule.id}:${rule.nextTriggerDateIso}`) &&
          rule.lastExecutedDateKey !== rule.nextTriggerDateIso
      )
      .map((rule) => {
        const qty = Math.max(1, Math.min(99, Math.round(rule.quantity)));
        const gross = rule.unitCoinCost * qty;
        const split = computeGiftCoinSplit(gross);
        const [hh, mm] = (rule.sendTimeLocal || '09:00').split(':').map(Number);
        const d = parseIsoDateLocal(rule.nextTriggerDateIso);
        d.setHours(Number.isFinite(hh) ? hh : 9, Number.isFinite(mm) ? mm : 0, 0, 0);

        return {
          id: `pending_rule_${rule.id}_${rule.nextTriggerDateIso}`,
          ruleId: rule.id,
          ruleTitle: rule.title,
          direction: 'dispatched',
          status: 'pending',
          giftName: qty > 1 ? `${rule.giftName} Ã—${qty}` : rule.giftName,
          giftEmoji: rule.giftEmoji,
          giftCategory: rule.giftCategory,
          coinCost: split.senderDebitCoins,
          creatorCreditedCoins: split.receiverCreditCoins,
          platformFeeCoins: split.platformFeeCoins,
          quantity: qty,
          peerUsername: rule.recipientUsername,
          peerDisplayName: rule.recipientName,
          triggerMode: rule.triggerMode,
          scheduledDateKey: rule.nextTriggerDateIso,
          scheduledTimeLocal: rule.sendTimeLocal,
          timestamp: d.getTime(),
          reason:
            rule.triggerMode === 'bs_festival'
              ? 'Queued for Bikram Sambat festival Cron trigger (Asia/Kathmandu).'
              : 'Scheduled autonomous dispatch queued in GiftScheduler.',
          festivalId: rule.festivalId,
        };
      });

    const merged = [...pendingFromRules, ...state.autonomousGiftLogs];
    merged.sort((a, b) =>
      sortOrder === 'desc' ? b.timestamp - a.timestamp : a.timestamp - b.timestamp
    );
    return merged;
  }, [state.autonomousGiftLogs, state.autonomousGiftRules, sortOrder]);

  const filteredEntries = useMemo(() => {
    return combinedTimeline.filter((entry) => {
      if (statusFilter === 'pending' && entry.status !== 'pending') return false;
      if (
        statusFilter === 'processed' &&
        entry.status !== 'processed' &&
        entry.status !== 'skipped_guardrail' &&
        entry.status !== 'failed'
      ) {
        return false;
      }
      if (directionFilter !== 'all' && entry.direction !== directionFilter) {
        return false;
      }
      return true;
    });
  }, [combinedTimeline, statusFilter, directionFilter]);

  const summary = useMemo(() => {
    let pendingCount = 0;
    let processedCount = 0;
    let dispatchedCoins = 0;
    let receivedCoins = 0;

    for (const item of combinedTimeline) {
      if (item.status === 'pending') pendingCount += 1;
      else processedCount += 1;

      if (item.status === 'processed') {
        if (item.direction === 'dispatched') dispatchedCoins += item.coinCost;
        if (item.direction === 'received') {
          receivedCoins += item.creatorCreditedCoins || item.coinCost;
        }
      }
    }
    return { pendingCount, processedCount, dispatchedCoins, receivedCoins };
  }, [combinedTimeline]);

  const renderStatusBadge = (status: AutonomousGiftLogStatus) => {
    if (status === 'pending') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FFD166]/15 border border-[#FFD166]/45 text-[#FFD166] text-[10px] font-extrabold">
          <Clock size={10} />
          {t.autoGiftStatusPending}
        </span>
      );
    }
    if (status === 'processed') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#22C55E]/15 border border-[#22C55E]/40 text-[#22C55E] text-[10px] font-extrabold">
          <CheckCircle2 size={10} />
          {t.autoGiftStatusProcessed}
        </span>
      );
    }
    if (status === 'skipped_guardrail') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FF7B54]/15 border border-[#FF7B54]/40 text-[#FF7B54] text-[10px] font-extrabold">
          <ShieldAlert size={10} />
          {t.autoGiftStatusSkipped}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F23868]/15 border border-[#F23868]/40 text-[#F23868] text-[10px] font-extrabold">
        <AlertTriangle size={10} />
        {t.autoGiftStatusFailed}
      </span>
    );
  };

  const replay3D = (entry: AutonomousGiftLogRecord) => {
    const cleanName = entry.giftName.replace(/\s*Ã—\d+$/, '').toLowerCase();
    const matched =
      GIFT_CATALOG.find((g) => g.name.toLowerCase() === cleanName) ??
      GIFT_CATALOG.find((g) => g.emoji === entry.giftEmoji);

    const payload = {
      id: Date.now() + Math.floor(Math.random() * 1000),
      giftId: matched?.id,
      category: entry.giftCategory,
      rarity: matched?.rarity,
      senderUsername:
        entry.direction === 'dispatched' ? preferences.myUsername : entry.peerUsername,
      recipientName:
        entry.direction === 'dispatched'
          ? entry.peerDisplayName
          : preferences.myDisplayName,
      recipientUsername:
        entry.direction === 'dispatched' ? entry.peerUsername : preferences.myUsername,
      giftName: matched?.name ?? entry.giftName.replace(/\s*Ã—\d+$/, ''),
      giftEmoji: matched?.emoji ?? entry.giftEmoji,
      quantity: entry.quantity,
      totalCoins: entry.coinCost,
      isPremium: matched ? matched.tier === 'live_premium' : entry.coinCost >= 50,
      isPreview: true,
    };

    if (entry.festivalId) {
      giftAnimationEngine.enqueueFestiveGift({
        ...payload,
        festiveEventId: entry.festivalId,
        festiveEventName: entry.ruleTitle,
      });
    } else {
      giftAnimationEngine.enqueue(payload);
    }
  };

  const formatEntryDate = (entry: AutonomousGiftLogRecord) => {
    const d = parseIsoDateLocal(entry.scheduledDateKey);
    const bs = convertAdToBs(d);
    if (isNe) {
      return `${entry.scheduledDateKey} (${toNepaliDigits(bs.day)} ${bs.monthNameNe} ${toNepaliDigits(bs.year)}) Â· ${entry.scheduledTimeLocal} NST`;
    }
    return `${entry.scheduledDateKey} (${bs.day} ${bs.monthNameEn} ${bs.year} BS) Â· ${entry.scheduledTimeLocal} NST`;
  };

  return (
    <section
      aria-label={t.autoGiftHistoryTitle}
      className="rounded-3xl bg-[var(--bg-secondary)] border border-[var(--border-color)] p-5 space-y-4"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#9B5DE5]/15 text-[#9B5DE5] flex items-center justify-center shrink-0">
            <Sparkles size={18} />
          </div>
          <div className="min-w-0">
            <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
              {t.autoGiftHistoryTitle}
            </h2>
            <p className="text-[11px] text-[var(--text-secondary)]">
              {t.autoGiftHistorySub}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setSortOrder((s) => (s === 'desc' ? 'asc' : 'desc'))}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--bg-primary)] border border-[var(--border-color)] hover:border-[#25F4EE] text-xs font-bold text-[var(--text-primary)] cursor-pointer shrink-0"
        >
          <ArrowDownUp size={12} className="text-[#25F4EE]" />
          <span>{sortOrder === 'desc' ? t.autoGiftSortNewest : t.autoGiftSortOldest}</span>
        </button>
      </div>

      {/* Responsible Daily Gifting Quota Meter */}
      <DailyGiftQuotaBanner
        onOpenNotifications={() => onNavigate({ name: 'Notifications' })}
      />

      {/* 4 Status & Direction KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="p-3 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)] space-y-0.5">
          <div className="flex items-center gap-1 text-[11px] font-semibold text-[#FFD166]">
            <Clock size={12} />
            <span>{t.autoGiftStatusPending}</span>
          </div>
          <div className="font-display font-mono-num text-lg font-extrabold text-[var(--text-primary)]">
            {summary.pendingCount}
          </div>
        </div>

        <div className="p-3 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)] space-y-0.5">
          <div className="flex items-center gap-1 text-[11px] font-semibold text-[#22C55E]">
            <CheckCircle2 size={12} />
            <span>{t.autoGiftStatusProcessed}</span>
          </div>
          <div className="font-display font-mono-num text-lg font-extrabold text-[var(--text-primary)]">
            {summary.processedCount}
          </div>
        </div>

        <div className="p-3 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)] space-y-0.5">
          <div className="flex items-center gap-1 text-[11px] font-semibold text-[#F23868]">
            <ArrowUpRight size={12} />
            <span>{t.autoGiftDirDispatched}</span>
          </div>
          <div className="font-display font-mono-num text-lg font-extrabold text-[#F23868]">
            {preferences.hideBalance ? 'â€¢â€¢â€¢â€¢' : `${summary.dispatchedCoins.toLocaleString()} ðŸª™`}
          </div>
        </div>

        <div className="p-3 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)] space-y-0.5">
          <div className="flex items-center gap-1 text-[11px] font-semibold text-[#25F4EE]">
            <ArrowDownLeft size={12} />
            <span>{t.autoGiftDirReceived}</span>
          </div>
          <div className="font-display font-mono-num text-lg font-extrabold text-[#25F4EE]">
            {preferences.hideBalance ? 'â€¢â€¢â€¢â€¢' : `+${summary.receivedCoins.toLocaleString()} ðŸª™`}
          </div>
        </div>
      </div>

      {/* Status + Direction Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1 p-1 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)]">
          {(
            [
              { id: 'all', label: t.all },
              { id: 'pending', label: t.autoGiftStatusPending },
              { id: 'processed', label: t.autoGiftStatusProcessed },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-[#9B5DE5] text-white'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex gap-1 p-1 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)]">
          {(
            [
              { id: 'all', label: t.all },
              { id: 'dispatched', label: t.autoGiftDirDispatched },
              { id: 'received', label: t.autoGiftDirReceived },
            ] as const
          ).map((dir) => (
            <button
              key={dir.id}
              type="button"
              onClick={() => setDirectionFilter(dir.id)}
              className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                directionFilter === dir.id
                  ? 'bg-[var(--accent)] text-white'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {dir.label}
            </button>
          ))}
        </div>
      </div>

      {/* Chronological Timeline List */}
      {filteredEntries.length === 0 ? (
        <AVYRAEmptyState
          title={t.autoGiftHistoryEmptyTitle}
          subtitle={t.autoGiftHistoryEmptySub}
        />
      ) : (
        <div className="space-y-2.5">
          {filteredEntries.map((entry) => {
            const isDispatched = entry.direction === 'dispatched';
            const isPending = entry.status === 'pending';
            const matchedCreator = state.creators.find(
              (c) => c.username.toLowerCase() === entry.peerUsername.toLowerCase()
            );

            return (
              <div
                key={entry.id}
                className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                  isPending
                    ? 'bg-[#FFD166]/[0.04] border-[#FFD166]/35'
                    : 'bg-[var(--bg-primary)] border-[var(--border-color)]'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shrink-0 border ${
                      isPending
                        ? 'bg-[#FFD166]/10 border-[#FFD166]/40'
                        : isDispatched
                          ? 'bg-[#F23868]/10 border-[#F23868]/30'
                          : 'bg-[#22C55E]/10 border-[#22C55E]/30'
                    }`}
                  >
                    {entry.giftEmoji}
                  </div>

                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-extrabold text-[var(--text-primary)]">
                        {entry.giftName}
                      </span>
                      {renderStatusBadge(entry.status)}
                      <span
                        className={`inline-flex items-center gap-0.5 text-[11px] font-bold ${
                          isDispatched ? 'text-[#F23868]' : 'text-[#25F4EE]'
                        }`}
                      >
                        {isDispatched ? (
                          <ArrowUpRight size={11} />
                        ) : (
                          <ArrowDownLeft size={11} />
                        )}
                        {isDispatched ? t.autoGiftDirDispatched : t.autoGiftDirReceived}
                      </span>
                      <span className="text-[11px] text-[var(--text-secondary)]">
                        Â· {translateCategory(entry.giftCategory, t)}
                      </span>
                    </div>

                    <div className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5 flex-wrap">
                      <span>{entry.ruleTitle}</span>
                      <span className="text-[var(--text-secondary)]">â€¢</span>
                      <span className="text-[var(--text-secondary)]">
                        {isDispatched ? t.autoGiftToLabel : t.autoGiftFromLabel}:
                      </span>
                      {matchedCreator ? (
                        <button
                          type="button"
                          onClick={() =>
                            onNavigate({
                              name: 'UserProfile',
                              creatorId: matchedCreator.id,
                            })
                          }
                          className="text-[#25F4EE] hover:underline cursor-pointer"
                        >
                          @{entry.peerUsername}
                        </button>
                      ) : (
                        <span>@{entry.peerUsername}</span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                      <Calendar size={11} className="shrink-0" />
                      <span>{formatEntryDate(entry)}</span>
                    </div>

                    {entry.reason && (
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        {entry.reason}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                  <div className="text-left sm:text-right mr-1">
                    <div
                      className={`font-mono-num text-sm font-extrabold ${
                        isDispatched ? 'text-[#F23868]' : 'text-[#22C55E]'
                      }`}
                    >
                      {isDispatched ? '-' : '+'}
                      {entry.coinCost.toLocaleString()} ðŸª™
                    </div>
                    <div className="text-[10px] font-mono-num text-[var(--text-secondary)]">
                      {t.earningsCreatorLabel} +{entry.creatorCreditedCoins.toLocaleString()} ðŸª™
                    </div>
                  </div>

                  {isPending && isDispatched && entry.ruleId && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => triggerAutonomousGiftDispatchNow(entry.ruleId!)}
                        className="inline-flex items-center gap-1 min-h-[36px] px-3 py-1.5 rounded-full bg-gradient-to-r from-[#F23868] to-[#FF3B7F] text-white text-[11px] font-bold cursor-pointer"
                      >
                        <Send size={11} />
                        <span>{t.autoGiftDispatchNowBtn}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleAutonomousRuleStatus(entry.ruleId!)}
                        aria-label={t.autoGiftPauseBtn}
                        title={t.autoGiftPauseBtn}
                        className="w-9 h-9 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-color)] hover:border-[#FFD166] text-[var(--text-secondary)] hover:text-[#FFD166] flex items-center justify-center cursor-pointer"
                      >
                        <Pause size={12} />
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => replay3D(entry)}
                    className="inline-flex items-center justify-center gap-1 min-h-[36px] px-3 py-1.5 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-color)] hover:border-[#25F4EE] text-[11px] font-bold text-[#25F4EE] cursor-pointer"
                  >
                    <Play size={11} />
                    <span>{t.walletPreviewBtn}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

