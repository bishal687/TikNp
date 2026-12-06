import React, { useMemo, useState } from 'react';
import { Calendar, Check, ExternalLink, Music2, Palette, Play, Sparkles, Zap } from 'lucide-react';
import { AppRoute, AVYRAThemeMode } from '../types/AVYRA';
import { useAVYRA } from '../context/AVYRAContext';
import { GIFT_CATALOG } from '../data/seedData';
import { giftScheduler } from '../services/giftScheduler';
import { formatT, useAVYRAI18n } from '../i18n/translations';
import {
  NEPALI_FOLK_BEATS,
  playGiftCelebrationSfx,
  triggerHaptic,
  triggerNepaliFolkHaptic,
} from '../services/AVYRAEffects';
import {
  getUpcomingNepaliFestivals,
  toNepaliDigits,
  UpcomingNepaliFestival,
} from '../utils/nepaliCalendar';

export const NepaliFestiveEventsModule: React.FC<{
  onNavigate: (route: AppRoute) => void;
  compact?: boolean;
}> = ({ onNavigate, compact = false }) => {
  const {
    state,
    preferences,
    setThemeMode,
    showMessage,
    armFestivalAutoGift,
    simulateFestivalDateDispatch,
  } = useAVYRA();
  const { t, isNe } = useAVYRAI18n();

  const [filterMode, setFilterMode] = useState<'all' | 'major'>('major');
  const [selectedId, setSelectedId] = useState<string>('dashain');

  const allFestivals = useMemo(() => getUpcomingNepaliFestivals(), []);

  const visibleFestivals = useMemo(() => {
    const base =
      filterMode === 'major' ? allFestivals.filter((f) => f.isMajor) : allFestivals;
    return base.length > 0 ? base : allFestivals;
  }, [allFestivals, filterMode]);

  const activeFestival: UpcomingNepaliFestival =
    visibleFestivals.find((f) => f.id === selectedId) ?? visibleFestivals[0];

  const isFestiveThemeActive = preferences.themeKey === AVYRAThemeMode.NEPALI_FESTIVE;
  const beatSpec = NEPALI_FOLK_BEATS[activeFestival.folkBeatId];

  const signatureGift = useMemo(
    () =>
      GIFT_CATALOG.find((g) => g.id === activeFestival.recommendedGiftId) ??
      GIFT_CATALOG[0],
    [activeFestival.recommendedGiftId]
  );

  const isFestivalArmed = useMemo(
    () =>
      state.autonomousGiftRules.some(
        (r) =>
          r.status === 'active' &&
          r.triggerMode === 'bs_festival' &&
          r.festivalId === activeFestival.id
      ),
    [state.autonomousGiftRules, activeFestival.id]
  );

  const formatCountdown = (daysUntil: number) => {
    if (daysUntil === 0) return t.festiveTodayBadge;
    if (daysUntil === 1) return t.festiveTomorrowBadge;
    const countLabel = isNe ? toNepaliDigits(daysUntil) : String(daysUntil);
    return formatT(t.festiveInDays, { days: countLabel });
  };

  const handleToggleFestiveTheme = () => {
    if (isFestiveThemeActive) {
      triggerHaptic('tap', preferences.hapticsEnabled);
      setThemeMode(AVYRAThemeMode.DARK);
      showMessage(t.festiveThemeRevertedToast);
    } else {
      triggerNepaliFolkHaptic('festive_celebrate', preferences.hapticsEnabled);
      playGiftCelebrationSfx(
        activeFestival.recommendedGiftId,
        'Rare',
        preferences.soundEffectsEnabled
      );
      setThemeMode(AVYRAThemeMode.NEPALI_FESTIVE);
      showMessage(
        formatT(t.festiveThemeAppliedToast, {
          festival: isNe ? activeFestival.nameNe : activeFestival.nameEn,
        })
      );
    }
  };

  const handlePlayFolkBeat = () => {
    triggerNepaliFolkHaptic(activeFestival.folkBeatId, preferences.hapticsEnabled);
    playGiftCelebrationSfx(
      activeFestival.recommendedGiftId,
      'Rare',
      preferences.soundEffectsEnabled
    );
    showMessage(
      formatT(t.festiveBeatPlayedToast, {
        beat: isNe ? beatSpec.nameNe : beatSpec.nameEn,
        instrument: isNe ? beatSpec.instrumentNe : beatSpec.instrumentEn,
      })
    );
  };

  return (
    <section
      aria-label={t.festiveModuleTitle}
      className={`rounded-2xl border overflow-hidden transition-colors ${
        compact ? 'p-3.5 space-y-3' : 'p-4 space-y-3.5'
      }`}
      style={{
        background: `linear-gradient(155deg, ${activeFestival.palette.maroon}52 0%, rgba(27, 7, 14, 0.92) 56%, rgba(24, 140, 72, 0.14) 100%)`,
        borderColor: isFestiveThemeActive
          ? activeFestival.palette.mustard
          : 'rgba(234, 179, 8, 0.34)',
      }}
    >
      {/* Header + Segmented Filter */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-display text-sm font-extrabold text-[#FEF6E4] truncate">
            {t.festiveModuleTitle}
          </h2>
          <p className="text-[11px] text-[#DEC3A8] truncate mt-0.5">
            {t.festiveModuleSubtitle}
          </p>
        </div>

        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-black/35 border border-[#5C2234] shrink-0">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap', preferences.hapticsEnabled);
              setFilterMode('major');
            }}
            className={`min-h-[30px] px-2 py-1 rounded-md text-[10px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
              filterMode === 'major'
                ? 'bg-[#EAB308] text-[#1B070E]'
                : 'text-[#DEC3A8] hover:text-[#FEF6E4]'
            }`}
          >
            {t.festiveFilterMajor}
          </button>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap', preferences.hapticsEnabled);
              setFilterMode('all');
            }}
            className={`min-h-[30px] px-2 py-1 rounded-md text-[10px] font-bold whitespace-nowrap cursor-pointer transition-colors ${
              filterMode === 'all'
                ? 'bg-[#EAB308] text-[#1B070E]'
                : 'text-[#DEC3A8] hover:text-[#FEF6E4]'
            }`}
          >
            {t.festiveFilterAll}
          </button>
        </div>
      </div>

      {/* Holiday Selector Strip (Interactive Buttons) */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {visibleFestivals.map((fest) => {
          const isSelected = fest.id === activeFestival.id;
          return (
            <button
              key={fest.id}
              type="button"
              onClick={() => {
                triggerNepaliFolkHaptic(fest.folkBeatId, preferences.hapticsEnabled, 0.8);
                setSelectedId(fest.id);
              }}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-left whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                isSelected
                  ? 'border-[#EAB308] bg-[#5E1328]/85 text-[#FEF6E4] shadow-[0_6px_16px_-6px_rgba(234,179,8,0.45)]'
                  : 'border-[#5C2234] bg-[#240A13]/75 text-[#DEC3A8] hover:text-[#FEF6E4] hover:border-[#EAB308]/55'
              }`}
            >
              <span className="text-xs font-bold block leading-tight">
                {isNe ? fest.nameNe.split(' (')[0] : fest.nameEn.split(' (')[0]}
              </span>
              <span className="text-[10px] font-mono-num opacity-85 block leading-tight mt-0.5">
                {formatCountdown(fest.daysUntil)}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Cultural Holiday Showcase */}
      <div className="space-y-2.5 pt-1 border-t border-[#EAB308]/20">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="font-display text-base font-extrabold text-[#FEF6E4] leading-snug">
              {isNe ? activeFestival.nameNe : activeFestival.nameEn}
            </h3>
            <div className="mt-1 flex items-center flex-wrap gap-x-1.5 gap-y-0.5 text-[11px] text-[#DEC3A8]">
              <Calendar size={11} className="text-[#EAB308] shrink-0" />
              <span className="font-mono-num text-[#FEF6E4]">
                {isNe ? activeFestival.bsDateFormattedNe : activeFestival.bsDateFormattedEn}
              </span>
              <span aria-hidden="true">Â·</span>
              <span className="font-semibold text-[#EAB308]">
                {formatCountdown(activeFestival.daysUntil)}
              </span>
              <span aria-hidden="true">Â·</span>
              <span>
                {isNe ? beatSpec.nameNe : beatSpec.nameEn} ({beatSpec.meter})
              </span>
            </div>
          </div>

          {/* Traditional Dhaka tri-color swatch */}
          <span
            aria-hidden="true"
            className="w-6 h-6 rounded-full border border-[#EAB308]/70 shrink-0 mt-0.5 shadow"
            style={{
              background: `conic-gradient(${activeFestival.palette.maroon} 0deg 140deg, ${activeFestival.palette.mustard} 140deg 250deg, ${activeFestival.palette.green} 250deg 360deg)`,
            }}
          />
        </div>

        <div className="text-xs font-semibold text-[#EAB308]">
          {isNe ? activeFestival.greetingNe : activeFestival.greetingEn}
        </div>

        <p className="text-xs text-[#DEC3A8] leading-relaxed">
          {isNe ? activeFestival.traditionNe : activeFestival.traditionEn}
        </p>

        {/* Signature Festival Gift & Date-Based Autonomous Controls */}
        <div className="p-2.5 rounded-xl bg-[#240A13]/85 border border-[#EAB308]/30 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#5E1328]/80 border border-[#EAB308]/40 flex items-center justify-center text-xl shrink-0">
              {signatureGift.emoji}
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#EAB308]">
                {t.festiveSignatureGiftLabel}
              </div>
              <div className="text-xs font-extrabold text-[#FEF6E4] truncate">
                {signatureGift.name}{' '}
                <span className="font-mono-num text-[#FFD166]">
                  Â· ðŸª™ {signatureGift.coinCost}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap', preferences.hapticsEnabled);
                giftScheduler.triggerFestiveGiftPreview({
                  gift: signatureGift,
                  event: activeFestival,
                  senderUsername: preferences.myUsername,
                  recipientName: preferences.myDisplayName,
                  recipientUsername: preferences.myUsername,
                });
              }}
              className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-full bg-[#1B070E] border border-[#EAB308]/45 text-[11px] font-bold text-[#FFD166] hover:bg-[#EAB308]/15 cursor-pointer"
            >
              <Play size={10} fill="currentColor" />
              <span>{t.festiveGiftPreviewBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap', preferences.hapticsEnabled);
                armFestivalAutoGift(activeFestival);
              }}
              className={`inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-full border text-[11px] font-bold cursor-pointer transition-colors ${
                isFestivalArmed
                  ? 'bg-[#188C48]/25 border-[#22C55E]/55 text-[#86EFAC]'
                  : 'bg-[#1B070E] border-[#EAB308]/45 text-[#FEF6E4] hover:border-[#EAB308]'
              }`}
            >
              {isFestivalArmed ? <Check size={11} /> : <Sparkles size={11} className="text-[#EAB308]" />}
              <span>{isFestivalArmed ? t.catalogFestivalArmedBtn : t.festiveGiftAutoArmBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerNepaliFolkHaptic(activeFestival.folkBeatId, preferences.hapticsEnabled);
                simulateFestivalDateDispatch(activeFestival);
              }}
              className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-full bg-gradient-to-r from-[#F23868] to-[#9B5DE5] text-white text-[11px] font-bold cursor-pointer"
            >
              <Zap size={10} />
              <span>{t.festiveGiftTestDispatchBtn}</span>
            </button>
          </div>
        </div>

        {/* Action Row: Apply 'nepali-festive' Theme + Folk Beat Haptic + Explore Hashtag */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={handleToggleFestiveTheme}
            className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer transition-all btn-3d ${
              isFestiveThemeActive
                ? 'bg-[#EAB308] text-[#1B070E]'
                : 'bg-[#188C48] hover:bg-[#1ca354] text-white'
            }`}
          >
            {isFestiveThemeActive ? <Check size={13} strokeWidth={2.8} /> : <Palette size={13} />}
            <span>{isFestiveThemeActive ? t.festiveThemeActive : t.festiveApplyTheme}</span>
          </button>

          <button
            type="button"
            onClick={handlePlayFolkBeat}
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-full bg-[#240A13] border border-[#EAB308]/45 hover:border-[#EAB308] text-xs font-bold text-[#FEF6E4] whitespace-nowrap cursor-pointer transition-colors"
          >
            <Music2 size={13} className="text-[#EAB308]" />
            <span>{t.festivePlayBeat}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap', preferences.hapticsEnabled);
              onNavigate({ name: 'HashtagDetail', tag: activeFestival.hashtag });
            }}
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-full bg-[#240A13] border border-[#5C2234] hover:border-[#188C48] text-xs font-bold text-[#DEC3A8] hover:text-[#FEF6E4] whitespace-nowrap cursor-pointer transition-colors"
          >
            <ExternalLink size={12} className="text-[#22C55E]" />
            <span>{formatT(t.festiveExploreReels, { tag: activeFestival.hashtag })}</span>
          </button>
        </div>
      </div>
    </section>
  );
};

