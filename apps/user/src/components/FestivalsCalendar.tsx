import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellRing,
  Calendar,
  Check,
  Palette,
  Send,
  Sparkles,
  Volume2,
  Zap,
} from 'lucide-react';
import { useAVYRA } from '../context/AVYRAContext';
import {
  Festival24hAlertPayload,
  FestivalCalendarEntry,
  festivalGiftEngine,
} from '../engine/FestivalGiftEngine';
import { festivalRitualEngine } from '../engine/FestivalRitualEngine';
import { CreatorProfile } from '../types/AVYRA';
import { formatT, useAVYRAI18n } from '../i18n/translations';
import { CreatorAvatar } from './CommonComponents';

export const FestivalsCalendar: React.FC<{
  onScheduleBundle?: (bundleId: string) => void;
}> = ({ onScheduleBundle }) => {
  const {
    state,
    preferences,
    armFestivalAutoGift,
    simulateFestivalDateDispatch,
    festiveThemeOverrideId,
    setFestiveThemeOverrideId,
    showMessage,
  } = useAVYRA();
  const { t, isNe } = useAVYRAI18n();

  const entries = useMemo<FestivalCalendarEntry[]>(
    () => festivalGiftEngine.getFestivalsWithGiftDefinitions(new Date()),
    []
  );

  const [selectedFestivalId, setSelectedFestivalId] = useState<string>(
    () => entries[0]?.festival.id ?? 'dashain'
  );
  const [pushEnabled, setPushEnabled] = useState<boolean>(() =>
    festivalGiftEngine.getPushAlertsEnabled()
  );
  const [pushPermission, setPushPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );
  const [activeAlert, setActiveAlert] = useState<Festival24hAlertPayload | null>(() => {
    const due24h = festivalGiftEngine.getUpcoming24HourAlerts(new Date());
    return due24h[0] ?? null;
  });

  const eligibleCreators = useMemo<CreatorProfile[]>(
    () => state.creators.filter((c) => !c.isBlocked),
    [state.creators]
  );
  const [selectedCreatorId, setSelectedCreatorId] = useState<string>(
    () => eligibleCreators.find((c) => c.isFollowing)?.id ?? eligibleCreators[0]?.id ?? ''
  );

  const selectedCreator = useMemo(
    () =>
      eligibleCreators.find((c) => c.id === selectedCreatorId) ?? eligibleCreators[0],
    [eligibleCreators, selectedCreatorId]
  );

  const selectedEntry = useMemo(
    () =>
      entries.find((e) => e.festival.id === selectedFestivalId) ?? entries[0],
    [entries, selectedFestivalId]
  );

  // Autonomous 24-hour festival push notification check on mount
  useEffect(() => {
    if (!pushEnabled) return;
    const dueAlerts = festivalGiftEngine.getUpcoming24HourAlerts(new Date());
    if (dueAlerts.length > 0) {
      const first = dueAlerts[0];
      setActiveAlert(first);
      festivalGiftEngine.dispatch24hPushAlertIfNeeded(first.festival, {
        isNe,
      });
    }
  }, [pushEnabled, isNe]);

  const handleTogglePushAlerts = async () => {
    const next = !pushEnabled;
    festivalGiftEngine.setPushAlertsEnabled(next);
    setPushEnabled(next);

    if (next) {
      const perm = await festivalGiftEngine.requestBrowserPushPermission();
      setPushPermission(perm);
      showMessage(
        perm === 'granted'
          ? t.festCalPushEnabledGrantedToast
          : t.festCalPushEnabledInAppToast
      );
    } else {
      showMessage(t.festCalPushDisabledToast);
    }
  };

  const handleTrigger24hPreview = () => {
    if (!selectedEntry) return;
    const res = festivalGiftEngine.dispatch24hPushAlertIfNeeded(
      selectedEntry.festival,
      {
        forcePreview: true,
        isNe,
      }
    );
    setActiveAlert(res.payload);
    showMessage(isNe ? res.payload.titleNe : res.payload.titleEn);
  };

  const isFestivalArmed = (festivalId: string): boolean =>
    state.autonomousGiftRules.some(
      (r) =>
        r.status === 'active' &&
        r.triggerMode === 'bs_festival' &&
        r.festivalId === festivalId
    );

  return (
    <div className="space-y-5">
      {/* 24-Hour Push Notification Service Control + Active Alert Prompt */}
      <section className="rounded-3xl bg-[var(--bg-secondary)] border border-[var(--border-color)] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 text-xs font-bold text-[#FFD166]">
              <BellRing size={15} />
              <span>{t.festCalPushEyebrow}</span>
            </div>
            <h2 className="font-display text-base sm:text-lg font-extrabold text-[var(--text-primary)]">
              {t.festCalTitle}
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              {t.festCalSub}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleTogglePushAlerts}
              className={`inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                pushEnabled
                  ? 'bg-[#22C55E]/15 border-[#22C55E]/50 text-[#22C55E]'
                  : 'bg-[var(--bg-primary)] border-[var(--border-color)] text-[var(--text-secondary)]'
              }`}
            >
              <Bell size={14} />
              <span>
                {pushEnabled ? t.festCalPushOnBtn : t.festCalPushOffBtn}
              </span>
            </button>

            <button
              type="button"
              onClick={handleTrigger24hPreview}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] hover:border-[#25F4EE] text-xs font-bold text-[#25F4EE] cursor-pointer transition-colors"
            >
              <Sparkles size={14} />
              <span>{t.festCalTest24hBtn}</span>
            </button>
          </div>
        </div>

        {/* Target Creator Strip for 1-Tap Autonomous Festival Gifting */}
        {eligibleCreators.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1">
            <span className="text-[11px] font-semibold text-[var(--text-secondary)] whitespace-nowrap shrink-0">
              {t.festCalFavoriteCreatorLabel}:
            </span>
            {eligibleCreators.slice(0, 8).map((c) => {
              const active = selectedCreator?.id === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedCreatorId(c.id)}
                  className={`inline-flex items-center gap-1.5 min-h-[38px] px-2.5 py-1 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#F23868]/15 border-[#F23868] text-[var(--text-primary)]'
                      : 'bg-[var(--bg-primary)] border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <CreatorAvatar displayName={c.displayName} size={20} genreKey={c.genreKey} />
                  <span>@{c.username}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Active 24-Hour Reminder Banner */}
        {activeAlert && (
          <div
            className="p-3.5 sm:p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            style={{
              borderColor: `${activeAlert.definition.auraColorHex}66`,
              backgroundColor: `${activeAlert.definition.auraColorHex}14`,
            }}
          >
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] flex items-center justify-center text-2xl shrink-0">
                {activeAlert.gift.emoji}
              </div>
              <div className="min-w-0 space-y-0.5">
                <div className="text-xs font-extrabold text-[var(--text-primary)]">
                  {isNe ? activeAlert.titleNe : activeAlert.titleEn}
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {isNe ? activeAlert.bodyNe : activeAlert.bodyEn}
                </p>
                <div className="text-[11px] font-mono-num text-[var(--text-secondary)]">
                  {activeAlert.adDateIso} Â·{' '}
                  {pushPermission === 'granted'
                    ? t.festCalBrowserPushReady
                    : t.festCalInAppAlertReady}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  armFestivalAutoGift(
                    activeAlert.festival,
                    selectedCreator,
                    activeAlert.gift,
                    activeAlert.definition.defaultSendTimeLocal
                  )
                }
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#F23868] to-[#9B5DE5] text-white text-xs font-extrabold whitespace-nowrap cursor-pointer"
              >
                <Send size={13} />
                <span>{t.festCalAlertSendAutoBtn}</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Upcoming Nepali Festivals Grid Linked to FestivalGiftEngine */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {entries.map((entry) => {
          const { festival, definition, primaryGift, featuredGifts } = entry;
          const armed = isFestivalArmed(festival.id);
          const isSelected = selectedEntry?.festival.id === festival.id;
          const isThemePreviewed = festiveThemeOverrideId === festival.id;
          const shortName = isNe
            ? festival.nameNe.split(' (')[0]
            : festival.nameEn.split(' (')[0];
          const bsLabel = isNe
            ? festival.bsDateFormattedNe
            : festival.bsDateFormattedEn;

          return (
            <article
              key={festival.id}
              onClick={() => setSelectedFestivalId(festival.id)}
              className={`rounded-3xl bg-[var(--bg-secondary)] border p-4 space-y-3.5 transition-colors cursor-pointer ${
                isSelected
                  ? 'border-[#FFD166]/80'
                  : 'border-[var(--border-color)] hover:border-[var(--text-secondary)]/50'
              }`}
            >
              {/* Top Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shrink-0 border ${
                      definition.cssAnimationClass
                    }`}
                    style={{
                      backgroundColor: `${definition.auraColorHex}1A`,
                      borderColor: `${definition.auraColorHex}55`,
                    }}
                  >
                    {primaryGift.emoji}
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-display text-base font-extrabold text-[var(--text-primary)] truncate">
                      {shortName}
                    </h3>
                    <div className="text-[11px] text-[var(--text-secondary)] font-mono-num tabular-nums truncate">
                      {bsLabel} Â· {entry.nextAdDateIso}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div
                    className="font-mono-num tabular-nums text-xs font-extrabold"
                    style={{ color: definition.auraColorHex }}
                  >
                    {entry.isExactToday
                      ? t.festiveTodayBadge
                      : formatT(t.festCalDaysLeft, { count: festival.daysUntil })}
                  </div>
                  <div className="text-[10px] text-[var(--text-secondary)]">
                    {formatT(t.festCalDurationDays, { count: definition.durationDays })}
                  </div>
                </div>
              </div>

              {/* Clean unboxed metadata line */}
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[var(--text-secondary)]">
                <span className="inline-flex items-center gap-1 font-semibold text-[var(--text-primary)]">
                  <Volume2 size={12} style={{ color: definition.auraColorHex }} />
                  {isNe ? entry.soundscapeTitleNe : entry.soundscapeTitleEn}
                </span>
                <span>Â·</span>
                <span className="font-mono-num tabular-nums">
                  {definition.defaultSendTimeLocal} NST
                </span>
                <span>Â·</span>
                <span>
                  {primaryGift.name} ({primaryGift.coinCost} ðŸª™)
                </span>
              </div>

              {/* Featured Gifts Row */}
              <div className="flex flex-wrap items-center gap-1.5">
                {featuredGifts.slice(0, 3).map((fg) => (
                  <button
                    key={fg.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      festivalGiftEngine.triggerFestivalGiftAnimationAndSound({
                        festival,
                        gift: fg,
                        senderUsername: preferences.myUsername,
                        recipientName:
                          selectedCreator?.displayName ?? preferences.myDisplayName,
                        recipientUsername:
                          selectedCreator?.username ?? preferences.myUsername,
                        soundEnabled: preferences.soundEffectsEnabled,
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] hover:border-[#FFD166]/70 text-[11px] font-semibold text-[var(--text-primary)] cursor-pointer"
                  >
                    <span>{fg.emoji}</span>
                    <span>{fg.name}</span>
                    <span className="font-mono-num tabular-nums text-[#FFD166]">
                      {fg.coinCost}
                    </span>
                  </button>
                ))}
              </div>

              {/* Direct Engine Trigger Actions */}
              <div
                className="pt-2.5 border-t border-[var(--border-color)] flex flex-wrap items-center gap-2"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() =>
                    armFestivalAutoGift(
                      festival,
                      selectedCreator,
                      primaryGift,
                      definition.defaultSendTimeLocal
                    )
                  }
                  className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                    armed
                      ? 'bg-[#22C55E]/15 border-[#22C55E]/45 text-[#22C55E]'
                      : 'bg-[var(--bg-primary)] border-[#FFD166]/45 text-[#FFD166] hover:bg-[#FFD166]/10'
                  }`}
                >
                  {armed ? <Check size={13} /> : <Calendar size={13} />}
                  <span>
                    {armed ? t.catalogFestivalArmedBtn : t.catalogAutoArmFestivalBtn}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    festivalRitualEngine.triggerDeliverySoundscape(
                      festival.id,
                      preferences.soundEffectsEnabled
                    );
                    simulateFestivalDateDispatch(festival);
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#F23868] to-[#9B5DE5] text-white text-xs font-bold cursor-pointer"
                >
                  <Zap size={13} />
                  <span>{t.catalogTestDateDispatchBtn}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setFestiveThemeOverrideId(isThemePreviewed ? null : festival.id)
                  }
                  className={`inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                    isThemePreviewed
                      ? 'bg-[#25F4EE]/15 border-[#25F4EE] text-[#25F4EE]'
                      : 'bg-[var(--bg-primary)] border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Palette size={13} />
                  <span>
                    {isThemePreviewed
                      ? t.festCalResetThemeBtn
                      : t.festCalPreviewThemeBtn}
                  </span>
                </button>

                {entry.bundles[0] && onScheduleBundle && (
                  <button
                    type="button"
                    onClick={() => onScheduleBundle(entry.bundles[0].id)}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] hover:border-[#F23868]/60 text-xs font-bold text-[var(--text-primary)] cursor-pointer"
                  >
                    <Sparkles size={13} className="text-[#F23868]" />
                    <span>{t.festCalOpenPackBtn}</span>
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};

