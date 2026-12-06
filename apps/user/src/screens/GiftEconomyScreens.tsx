import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CalendarClock,
  Coins,
  Pause,
  Play,
  Plus,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  AppRoute,
  CreatorProfile,
  GiftCategory,
  GiftItem,
} from '../types/AVYRA';
import { GIFT_CATALOG, GIFT_CATEGORIES } from '../data/seedData';
import { useAVYRA } from '../context/AVYRAContext';
import { giftAnimationEngine } from '../engine/GiftAnimationEngine';
import { getUpcomingNepaliFestivals } from '../utils/nepaliCalendar';
import { formatT, translateCategory, useAVYRAI18n } from '../i18n/translations';
import {
  estimateGiftNpr,
  getAnimationTierMeta,
  getGiftAnimationTier,
  getGiftPriceDesignSpec,
} from '../engine/businessRules';
import {
  AVYRAButton,
  AVYRAPageHeader,
  AVYRATabs,
} from '../components/DesignSystem';
import { AVYRAEmptyState, CreatorAvatar, VerifiedBadge } from '../components/CommonComponents';
import { AutonomousGiftHistory } from '../components/AutonomousGiftHistory';
import { GiftVectorEmblem, getGiftAnimationMeta } from '../components/GiftVisualDesigns';

export const GiftCatalogScreen: React.FC<{
  onBack: () => void;
  onNavigate: (route: AppRoute) => void;
}> = ({ onBack, onNavigate }) => {
  const { state, preferences, sendGift } = useAVYRA();
  const { t } = useAVYRAI18n();

  const [tierFilter, setTierFilter] = useState<'all' | 'short_feed' | 'live_premium' | 'seasonal'>('all');
  const [animTierFilter, setAnimTierFilter] = useState<'all' | 1 | 2 | 3 | 4>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | GiftCategory>('all');
  const [query, setQuery] = useState('');
  const [sendTargetGift, setSendTargetGift] = useState<GiftItem | null>(null);

  const filteredGifts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GIFT_CATALOG.filter((gift) => {
      if (tierFilter === 'short_feed' && gift.coinCost >= 100) return false;
      if (tierFilter === 'live_premium' && gift.coinCost < 100) return false;
      if (tierFilter === 'seasonal' && !gift.seasonalExclusive && !(gift.festivalIds && gift.festivalIds.length > 0)) {
        return false;
      }
      const gTier = gift.animationTier ?? getGiftAnimationTier(gift.coinCost);
      if (animTierFilter !== 'all' && gTier !== animTierFilter) return false;
      if (categoryFilter !== 'all' && gift.category !== categoryFilter) return false;
      if (q) {
        const meta = getGiftAnimationMeta(gift.id);
        return `${gift.name} ${gift.category} ${gift.badgeLabel ?? ''} ${gift.description ?? ''} ${meta.choreographyTitle}`.toLowerCase().includes(q);
      }
      return true;
    });
  }, [animTierFilter, categoryFilter, query, tierFilter]);

  const preview3D = (gift: GiftItem) => {
    giftAnimationEngine.enqueue({
      id: Date.now() + Math.floor(Math.random() * 1000),
      giftId: gift.id,
      category: gift.category,
      animationTier: gift.animationTier,
      giftName: gift.name,
      giftEmoji: gift.emoji,
      quantity: 1,
      totalCoins: gift.coinCost,
      senderUsername: preferences.myUsername,
      recipientName: preferences.myDisplayName,
      isPremium: gift.coinCost >= 100,
      rarity: gift.rarity,
      isPreview: true,
    });
  };

  const eligibleCreators = useMemo(
    () => state.creators.filter((c) => !c.isBlocked),
    [state.creators]
  );

  return (
    <div className="AVYRA-page-container space-y-5">
      <AVYRAPageHeader
        onBack={onBack}
        title={t.walletGiftCatalogBtn || 'Virtual Gift Catalog'}
        subtitle={`${GIFT_CATALOG.length} Nepal + TikTok 4-tier gifts (1 to 44,999 Coins) · <100 Coins on Short Feed · All unlocked in LIVE`}
        actions={
          <>
            <AVYRAButton
              size="sm"
              variant="secondary"
              onClick={() => onNavigate({ name: 'AutonomousGifts' })}
            >
              <CalendarClock size={14} className="text-[#25F4EE]" /> Auto-Gifts
            </AVYRAButton>
            <AVYRAButton
              size="sm"
              variant="gold"
              onClick={() => onNavigate({ name: 'CoinRecharge' })}
            >
              <Coins size={14} /> Recharge
            </AVYRAButton>
          </>
        }
      />

      <AVYRATabs
        activeId={tierFilter}
        onChange={(id) => setTierFilter(id as typeof tierFilter)}
        tabs={[
          { id: 'all', label: 'All (LIVE)', count: GIFT_CATALOG.length },
          {
            id: 'short_feed',
            label: 'Short Feed (<100)',
            count: GIFT_CATALOG.filter((g) => g.coinCost < 100).length,
          },
          {
            id: 'live_premium',
            label: 'LIVE Exclusive (100+)',
            count: GIFT_CATALOG.filter((g) => g.coinCost >= 100).length,
          },
          {
            id: 'seasonal',
            label: 'Festival Picks',
            count: GIFT_CATALOG.filter((g) => g.seasonalExclusive || (g.festivalIds?.length ?? 0) > 0).length,
          },
        ]}
      />

      {/* 4-Tier Animation Filter Chips */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
        {(
          [
            { id: 'all', label: 'All 4 Tiers' },
            { id: 1, label: 'T1 Combo Stickers (1–20)' },
            { id: 2, label: 'T2 Interactive & AR (21–199)' },
            { id: 3, label: 'T3 Mid-Screen 3D (200–999)' },
            { id: 4, label: 'T4 Full-Screen VIP (1K–45K)' },
          ] as const
        ).map((tChip) => (
          <button
            key={String(tChip.id)}
            type="button"
            onClick={() => setAnimTierFilter(tChip.id)}
            className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
              animTierFilter === tChip.id
                ? 'border-[#FFD166] bg-[#FFD166]/20 text-[#FFD166]'
                : 'border-[var(--border-color)] bg-[var(--surface-2)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {tChip.label}
          </button>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search gifts or animations (e.g. Rose, Money Gun, Lion, Universe)..."
          className="flex-1 min-h-[44px] px-4 py-2 rounded-2xl bg-[var(--surface-2)] border border-[var(--border-color)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[#25F4EE]"
        />
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as 'all' | GiftCategory)}
          aria-label="Filter gift category"
          className="min-h-[44px] px-3.5 py-2 rounded-2xl bg-[var(--surface-2)] border border-[var(--border-color)] text-xs font-bold text-[var(--text-primary)] cursor-pointer"
        >
          <option value="all">All Categories</option>
          {GIFT_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {translateCategory(cat, t)}
            </option>
          ))}
        </select>
      </div>

      {filteredGifts.length === 0 ? (
        <AVYRAEmptyState
          title="No matching gifts"
          subtitle="Try clearing your search or choosing another gift tier."
          actionLabel="Reset filters"
          onAction={() => {
            setTierFilter('all');
            setAnimTierFilter('all');
            setCategoryFilter('all');
            setQuery('');
          }}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredGifts.map((gift) => {
            const meta = getGiftAnimationMeta(gift.id);
            const isShortEligible = gift.coinCost < 100;
            const gTier = gift.animationTier ?? getGiftAnimationTier(gift.coinCost);
            const tierMeta = getAnimationTierMeta(gTier);
            const priceSpec = getGiftPriceDesignSpec(gift.coinCost);
            const nprVal = gift.nprApprox ?? estimateGiftNpr(gift.coinCost);

            return (
              <div
                key={gift.id}
                style={{
                  background: priceSpec.cardBgCss,
                  borderColor: priceSpec.borderHex,
                  boxShadow:
                    priceSpec.band >= 4 ? `0 10px 26px ${priceSpec.glowRgba}` : undefined,
                }}
                className={`gift-card-prestige ${
                  priceSpec.hasFoilSheen ? 'gift-card-foil' : ''
                } rounded-3xl border p-4 flex flex-col justify-between gap-3`}
              >
                <div className="space-y-2.5 relative z-[1]">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-13 h-13 rounded-2xl border flex items-center justify-center shrink-0"
                        style={{
                          background: priceSpec.selectedBgCss,
                          borderColor: priceSpec.accentHex,
                          boxShadow: `0 0 16px ${priceSpec.glowRgba}`,
                        }}
                      >
                        <GiftVectorEmblem
                          giftId={gift.id}
                          emoji={gift.emoji}
                          size={38}
                          coinCost={gift.coinCost}
                          showPrestigeHalo={priceSpec.band >= 4}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-display text-sm font-extrabold text-white truncate">
                            {gift.name}
                          </span>
                          <span
                            className="px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase"
                            style={{
                              backgroundColor: `${priceSpec.accentHex}28`,
                              color: priceSpec.accentHex,
                            }}
                          >
                            {gift.badgeLabel ?? priceSpec.shortTag} · T{gTier}
                          </span>
                        </div>
                        <div className="text-[11px] text-white/75 truncate">
                          {translateCategory(gift.category, t)} ·{' '}
                          <span className={isShortEligible ? 'text-[#25F4EE]' : 'text-[#FFD166]'}>
                            {isShortEligible ? 'Short & LIVE' : 'LIVE Only'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-mono-num tabular-nums text-xs font-extrabold text-[#FFD166]">
                        {gift.coinCost.toLocaleString()} 🪙
                      </div>
                      <div className="font-mono-num tabular-nums text-[10px] text-white/70">
                        ≈ NPR {nprVal.toLocaleString()}
                      </div>
                    </div>
                  </div>

                  {/* Per-Gift Screen Animation Choreography Spec */}
                  <div
                    className="px-3 py-2 rounded-2xl bg-black/35 border space-y-1.5"
                    style={{ borderColor: `${priceSpec.borderHex}` }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-[11px] font-bold truncate"
                        style={{ color: priceSpec.accentHex }}
                      >
                        🎬 {meta.choreographyTitle}
                      </span>
                      <span className="text-[10px] font-semibold text-white/70 shrink-0 font-mono-num tabular-nums">
                        {tierMeta.coinRangeLabel}
                      </span>
                    </div>
                    <p className="text-[11px] text-white/75 leading-snug line-clamp-1">
                      {meta.screenPathLabel}
                    </p>
                    {meta.fxTags.length > 0 && (
                      <div className="flex items-center gap-1 flex-wrap">
                        {meta.fxTags.slice(0, 2).map((tag) => (
                          <span
                            key={tag}
                            className="px-1.5 py-0.5 rounded bg-white/10 text-[9px] font-semibold text-white/85"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {gift.description && (
                    <p className="text-xs text-white/75 leading-relaxed line-clamp-2">
                      {gift.description}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10 relative z-[1]">
                  <button
                    type="button"
                    onClick={() => preview3D(gift)}
                    className="min-h-[44px] rounded-xl bg-black/40 hover:border-[#25F4EE] border border-white/15 text-[#25F4EE] text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Play size={11} /> Screen FX
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate({ name: 'AutonomousGifts', prefillGiftId: gift.id })}
                    className="min-h-[44px] rounded-xl bg-black/40 hover:border-[#9B5DE5] border border-white/15 text-white text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <CalendarClock size={11} /> Schedule
                  </button>
                  <button
                    type="button"
                    onClick={() => setSendTargetGift(gift)}
                    style={{
                      background: priceSpec.ctaGradientCss,
                      color: priceSpec.ctaTextHex,
                      boxShadow: `0 4px 14px ${priceSpec.glowRgba}`,
                    }}
                    className="min-h-[44px] rounded-xl text-[11px] font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Send size={11} /> Send
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Creator Picker Modal for Gift Dispatch */}
      {sendTargetGift &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[var(--z-modal-base)] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-0 sm:p-4"
            onClick={() => setSendTargetGift(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-md max-h-[82vh] flex flex-col rounded-t-3xl sm:rounded-3xl lg-frosted overflow-hidden shadow-2xl"
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-color)]">
                <div className="min-w-0">
                  <h3 className="font-display text-base font-extrabold text-[var(--text-primary)] truncate">
                    {formatT(t.walletSendItemTitle, {
                      name: `${sendTargetGift.emoji} ${sendTargetGift.name}`,
                    })}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] font-mono-num">
                    {sendTargetGift.coinCost.toLocaleString()} Coins · Balance{' '}
                    {preferences.coinBalance.toLocaleString()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSendTargetGift(null)}
                  aria-label={t.close}
                  className="w-9 h-9 rounded-full lg-floating flex items-center justify-center cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="overflow-y-auto p-4 space-y-2">
                {eligibleCreators.map((creator: CreatorProfile) => {
                  const canAfford = preferences.coinBalance >= sendTargetGift.coinCost;
                  const liveSession = state.liveSessions.find(
                    (s) =>
                      !s.isScheduled &&
                      s.hostUsername.toLowerCase() === creator.username.toLowerCase()
                  );
                  const surfaceAllowed = sendTargetGift.coinCost < 100 || Boolean(liveSession);
                  return (
                    <button
                      key={creator.id}
                      type="button"
                      disabled={!canAfford || !surfaceAllowed}
                      onClick={() => {
                        void sendGift({
                          gift: sendTargetGift,
                          recipientName: creator.displayName,
                          recipientUsername: creator.username,
                          recipientGender: creator.gender,
                          liveSessionId: liveSession?.id,
                        }).then((ok) => {
                          if (ok) setSendTargetGift(null);
                        });
                      }}
                      className="w-full min-h-[56px] p-3 rounded-2xl lg-primary hover:border-[#F23868] disabled:opacity-50 flex items-center justify-between gap-2 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <CreatorAvatar
                          displayName={creator.displayName}
                          avatarUrl={creator.avatarUrl}
                          size={40}
                          isLive={Boolean(liveSession) || creator.isLiveNow}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1 text-sm font-bold text-[var(--text-primary)] truncate">
                            <span>{creator.displayName}</span>
                            {creator.verified && <VerifiedBadge size={12} />}
                          </div>
                          <div className="text-[11px] text-[var(--text-secondary)] truncate">
                            @{creator.username} · {liveSession ? 'LIVE Now' : creator.genreKey}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 px-3 py-1.5 rounded-full text-[11px] font-extrabold ${
                          surfaceAllowed
                            ? 'bg-[#F23868] text-white'
                            : 'bg-[var(--surface-2)] text-[var(--text-secondary)] border border-[var(--border-color)]'
                        }`}
                      >
                        {surfaceAllowed ? `Send ${sendTargetGift.coinCost}🪙` : 'LIVE Only'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export const AutonomousGiftsScreen: React.FC<{
  prefillCreatorId?: string;
  prefillGiftId?: string;
  prefillFestivalId?: string;
  onBack: () => void;
  onNavigate: (route: AppRoute) => void;
}> = ({ prefillCreatorId, prefillGiftId, prefillFestivalId, onBack, onNavigate }) => {
  const {
    state,
    armFestivalAutoGift,
    scheduleBatchGifts,
    toggleAutonomousRuleStatus,
    triggerAutonomousGiftDispatchNow,
    showMessage,
  } = useAVYRA();

  const festivals = useMemo(() => getUpcomingNepaliFestivals(new Date()), []);
  const eligibleCreators = useMemo(
    () => state.creators.filter((c) => !c.isBlocked),
    [state.creators]
  );

  const [mode, setMode] = useState<'festival' | 'recurring'>(
    prefillFestivalId || festivals.length > 0 ? 'festival' : 'recurring'
  );
  const [selectedCreatorId, setSelectedCreatorId] = useState<string>(
    () => prefillCreatorId || eligibleCreators[0]?.id || ''
  );
  const [selectedGiftId, setSelectedGiftId] = useState<string>(
    () => prefillGiftId || GIFT_CATALOG[0]?.id || ''
  );
  const [selectedFestivalId, setSelectedFestivalId] = useState<string>(
    () => prefillFestivalId || festivals[0]?.id || ''
  );
  const [recurrence, setRecurrence] = useState<'weekly' | 'monthly' | 'yearly'>('monthly');
  const [quantity, setQuantity] = useState(1);
  const [sendTimeLocal, setSendTimeLocal] = useState('09:00');

  const selectedCreator = eligibleCreators.find((c) => c.id === selectedCreatorId) ?? eligibleCreators[0];
  const selectedGift = GIFT_CATALOG.find((g) => g.id === selectedGiftId) ?? GIFT_CATALOG[0];
  const selectedFestival = festivals.find((f) => f.id === selectedFestivalId) ?? festivals[0];

  const handleCreateRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCreator || !selectedGift) {
      showMessage('Please choose a creator and gift first.');
      return;
    }

    if (mode === 'festival' && selectedFestival) {
      armFestivalAutoGift(selectedFestival, selectedCreator, selectedGift, sendTimeLocal);
      return;
    }

    const todayIso = new Date().toISOString().slice(0, 10);
    const res = scheduleBatchGifts({
      title: `${selectedGift.name} (${recurrence})`,
      creatorIds: [selectedCreator.id],
      gift: selectedGift,
      quantity,
      recurrence,
      startDateIso: todayIso,
      sendTimeLocal,
    });
    if (res.ok) {
      showMessage(`Scheduled recurring ${selectedGift.emoji} ${selectedGift.name} for @${selectedCreator.username}`);
    }
  };

  return (
    <div className="AVYRA-page-container space-y-6">
      <AVYRAPageHeader
        onBack={onBack}
        title="Autonomous Gift Scheduler"
        subtitle="Schedule Nepali Bikram Sambat festival drops or recurring creator appreciation with daily spend limits"
        actions={
          <AVYRAButton
            size="sm"
            variant="secondary"
            onClick={() => onNavigate({ name: 'GiftCatalog' })}
          >
            <Sparkles size={14} className="text-[#FFD166]" /> Gift Catalog
          </AVYRAButton>
        }
      />

      {/* Rule Builder */}
      <form onSubmit={handleCreateRule} className="rounded-3xl lg-primary p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CalendarClock size={17} className="text-[#25F4EE]" />
            <h2 className="font-display text-sm font-extrabold text-[var(--text-primary)]">
              Create Scheduled Gift Rule
            </h2>
          </div>

          <div className="flex gap-1 p-1 rounded-xl lg-frosted">
            <button
              type="button"
              onClick={() => setMode('festival')}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                mode === 'festival' ? 'bg-[var(--accent)] text-white' : 'text-[var(--text-secondary)]'
              }`}
            >
              BS Festival
            </button>
            <button
              type="button"
              onClick={() => setMode('recurring')}
              className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                mode === 'recurring' ? 'bg-[var(--accent)] text-white' : 'text-[var(--text-secondary)]'
              }`}
            >
              Recurring
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
              Creator
            </label>
            <select
              value={selectedCreator?.id ?? ''}
              onChange={(e) => setSelectedCreatorId(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs font-semibold text-[var(--text-primary)]"
            >
              {eligibleCreators.map((c) => (
                <option key={c.id} value={c.id}>
                  @{c.username} ({c.displayName})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
              Gift
            </label>
            <select
              value={selectedGift?.id ?? ''}
              onChange={(e) => setSelectedGiftId(e.target.value)}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs font-semibold text-[var(--text-primary)]"
            >
              {GIFT_CATALOG.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.emoji} {g.name} ({g.coinCost} 🪙)
                </option>
              ))}
            </select>
          </div>

          {mode === 'festival' ? (
            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                Nepali BS Festival
              </label>
              <select
                value={selectedFestival?.id ?? ''}
                onChange={(e) => setSelectedFestivalId(e.target.value)}
                className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs font-semibold text-[var(--text-primary)]"
              >
                {festivals.map((fest) => (
                  <option key={fest.id} value={fest.id}>
                    {fest.nameEn.split(' (')[0]} · {fest.bsDateFormattedEn}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="space-y-1">
              <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                Recurrence &amp; Qty
              </label>
              <div className="flex gap-2">
                <select
                  value={recurrence}
                  onChange={(e) => setRecurrence(e.target.value as typeof recurrence)}
                  className="flex-1 min-h-[42px] px-2.5 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs font-semibold text-[var(--text-primary)]"
                >
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly</option>
                </select>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(1, Math.min(10, Number(e.target.value) || 1)))}
                  aria-label="Gift quantity"
                  className="w-16 min-h-[42px] px-2.5 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs font-mono-num text-[var(--text-primary)]"
                />
              </div>
            </div>
          )}

          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-[var(--text-secondary)]">
              Dispatch Time (NST)
            </label>
            <div className="flex gap-2">
              <input
                type="time"
                value={sendTimeLocal}
                onChange={(e) => setSendTimeLocal(e.target.value)}
                className="flex-1 min-h-[42px] px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs font-mono-num text-[var(--text-primary)]"
              />
              <AVYRAButton type="submit" size="sm">
                <Plus size={14} /> Arm
              </AVYRAButton>
            </div>
          </div>
        </div>
      </form>

      {/* Active Rules List */}
      {state.autonomousGiftRules.length > 0 && (
        <section className="rounded-3xl lg-primary divide-y divide-[var(--border-color)]/60 overflow-hidden">
          <div className="px-5 py-3.5 flex items-center justify-between">
            <h2 className="font-display text-sm font-extrabold text-[var(--text-primary)]">
              Active &amp; Paused Rules ({state.autonomousGiftRules.length})
            </h2>
          </div>
          {state.autonomousGiftRules.map((rule) => (
            <div
              key={rule.id}
              className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="text-2xl shrink-0">{rule.giftEmoji}</span>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-[var(--text-primary)] truncate">
                    {rule.title} · → @{rule.recipientUsername}
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)] font-mono-num">
                    Next: {rule.nextTriggerDateIso} {rule.sendTimeLocal} NST ·{' '}
                    {(rule.unitCoinCost * rule.quantity).toLocaleString()} 🪙 ·{' '}
                    <span className={rule.status === 'active' ? 'text-[#22C55E]' : 'text-[#FFD166]'}>
                      {rule.status}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <AVYRAButton
                  size="sm"
                  variant="secondary"
                  onClick={() => toggleAutonomousRuleStatus(rule.id)}
                >
                  {rule.status === 'active' ? <Pause size={12} /> : <Play size={12} />}
                  <span>{rule.status === 'active' ? 'Pause' : 'Resume'}</span>
                </AVYRAButton>
                <AVYRAButton
                  size="sm"
                  variant="primary"
                  onClick={() => triggerAutonomousGiftDispatchNow(rule.id)}
                >
                  <Send size={12} /> Send now
                </AVYRAButton>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Full Quota Banner + Chronological Execution Timeline */}
      <AutonomousGiftHistory onNavigate={onNavigate} />
    </div>
  );
};
