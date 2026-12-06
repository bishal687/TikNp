import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Flame, Globe2, MapPin, Sparkles, Trophy, Video, X } from 'lucide-react';
import {
  NEPAL_FESTIVALS,
  NEPAL_PROVINCES,
  NEPAL_PROVINCE_DISTRICTS,
  PREVIEW_PROVINCE_TRENDS,
  REGIONAL_LANGUAGES,
} from '../data/previewFixtures';
import { formatCompactCount } from '../data/seedData';
import {
  ChallengeCampaign,
  NepalProvince,
  RegionalLanguageTag,
  TrendingTimeWindow,
} from '../types/frontendGaps';
import { AppRoute } from '../types/AVYRA';
import { useAVYRAI18n } from '../i18n/translations';
import { AVYRAButton, AVYRACard, AVYRAStatusBanner } from './DesignSystem';

export const TrendingRadarPanel: React.FC<{
  onNavigate: (route: AppRoute) => void;
}> = ({ onNavigate }) => {
  const { t } = useAVYRAI18n();
  const [province, setProvince] = useState<NepalProvince>('All Nepal');
  const [language, setLanguage] = useState<RegionalLanguageTag>('All Languages');
  const [timeWindow, setTimeWindow] = useState<TrendingTimeWindow>('24h');
  const [festivalFilter, setFestivalFilter] = useState<string>('All');

  const filtered = useMemo(() => {
    return PREVIEW_PROVINCE_TRENDS.filter((item) => {
      if (province !== 'All Nepal' && item.province !== province) return false;
      if (language !== 'All Languages' && item.language !== language) return false;
      if (festivalFilter !== 'All' && item.festivalTag !== festivalFilter) return false;
      if (timeWindow === '24h' && item.window !== '24h') return false;
      if (timeWindow === '7d' && item.window === '30d') return false;
      return true;
    });
  }, [festivalFilter, language, province, timeWindow]);

  const districts =
    province === 'All Nepal' ? [] : NEPAL_PROVINCE_DISTRICTS[province] ?? [];

  return (
    <AVYRACard level={2} className="p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <div className="flex items-center gap-2">
            <Flame size={17} className="text-[#F23868]" />
            <h2 className="font-display text-base font-extrabold">{t.trendingRadarTitle}</h2>
          </div>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Curated regional & festival velocity across Nepalâ€™s 7 provinces
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)]">
          {(['24h', '7d', '30d'] as TrendingTimeWindow[]).map((win) => (
            <button
              key={win}
              type="button"
              onClick={() => setTimeWindow(win)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-mono-num font-bold cursor-pointer ${
                timeWindow === win
                  ? 'bg-[#F23868] text-white'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {win}
            </button>
          ))}
        </div>
      </div>

      {/* Province Selector */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        <button
          type="button"
          onClick={() => setProvince('All Nepal')}
          className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer ${
            province === 'All Nepal'
              ? 'bg-[#25F4EE] text-[#0B0C10]'
              : 'bg-[var(--bg-primary)] border border-[var(--border-color)] text-[var(--text-secondary)]'
          }`}
        >
          {t.trendingProvinceAll}
        </button>
        {NEPAL_PROVINCES.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setProvince(p)}
            className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer ${
              province === p
                ? 'bg-[#25F4EE] text-[#0B0C10]'
                : 'bg-[var(--bg-primary)] border border-[var(--border-color)] text-[var(--text-secondary)]'
            }`}
          >
            {p}
          </button>
        ))}
      </div>

      {districts.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap text-[11px] text-[var(--text-secondary)]">
          <MapPin size={12} className="text-[#F23868]" />
          <span>Districts:</span>
          {districts.map((d) => (
            <span key={d} className="font-semibold text-[var(--text-primary)]">
              {d}
            </span>
          ))}
        </div>
      )}

      {/* Language + Festival Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="flex items-center gap-2">
          <Globe2 size={14} className="text-[#B388FF] shrink-0" />
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value as RegionalLanguageTag)}
            className="w-full px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs font-semibold"
          >
            <option value="All Languages">All Nepal Languages</option>
            {REGIONAL_LANGUAGES.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <Sparkles size={14} className="text-[#FFD166] shrink-0" />
          <select
            value={festivalFilter}
            onChange={(e) => setFestivalFilter(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs font-semibold"
          >
            <option value="All">{t.trendingFestivalTitle}: All</option>
            {NEPAL_FESTIVALS.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="p-6 text-center text-xs text-[var(--text-secondary)] rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)]">
          No radar trends match this exact province/language filter â€” try expanding to 30d or All Nepal.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          {filtered.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate({ name: 'HashtagDetail', tag: item.hashtag })}
              className="p-3.5 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)] hover:border-[#25F4EE] text-left space-y-1.5 cursor-pointer"
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-mono-num font-extrabold text-[#F23868]">
                  #{item.rank} Â· +{item.growthPct}%
                </span>
                <span className="text-[var(--text-secondary)]">
                  {item.province} Â· {item.language}
                </span>
              </div>
              <div className="text-xs font-extrabold text-[var(--text-primary)] line-clamp-1">
                {item.title}
              </div>
              <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                <span className="font-bold text-[#25F4EE]">{item.hashtag}</span>
                <span className="font-mono-num">{formatCompactCount(item.viewsCount)} views</span>
              </div>
            </button>
          ))}
        </div>
      )}
    </AVYRACard>
  );
};

export const ChallengeDetailModal: React.FC<{
  challenge: ChallengeCampaign | null;
  onClose: () => void;
  onJoinChallenge: (challenge: ChallengeCampaign) => void;
  onOpenPost?: (postId: string) => void;
}> = ({ challenge, onClose, onJoinChallenge, onOpenPost }) => {
  const { t } = useAVYRAI18n();
  if (!challenge || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[var(--z-modal-elevated)] flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-md p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-3xl AVYRA-surface-5 overflow-hidden gift-pop-3d"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--border-color)]">
          <div className="min-w-0">
            <div className="text-[11px] font-extrabold text-[#25F4EE]">{challenge.hashtag}</div>
            <h3 className="font-display text-base font-extrabold truncate">{challenge.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.modalCloseAria}
            className="w-8 h-8 rounded-full bg-[var(--bg-tertiary)] flex items-center justify-center cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-4">
          <AVYRAStatusBanner tone="preview" message={challenge.sponsorLabel} />
          <p className="text-xs text-[var(--text-secondary)]">{challenge.subtitle}</p>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="p-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)]">
              <div className="font-mono-num text-sm font-extrabold text-[#FFD166]">
                {formatCompactCount(challenge.participantsCount)}
              </div>
              <div className="text-[10px] text-[var(--text-secondary)]">Creators</div>
            </div>
            <div className="p-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)]">
              <div className="font-mono-num text-sm font-extrabold text-[#25F4EE]">
                {formatCompactCount(challenge.entriesCount)}
              </div>
              <div className="text-[10px] text-[var(--text-secondary)]">Entries</div>
            </div>
            <div className="p-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)]">
              <div className="text-xs font-extrabold text-[#F23868]">{challenge.endsInLabel}</div>
              <div className="text-[10px] text-[var(--text-secondary)]">{challenge.provinceFocus}</div>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-bold">{t.challengesRulesTitle}</div>
            {challenge.rules.map((r) => (
              <div key={r} className="text-xs text-[var(--text-secondary)]">
                â€¢ {r}
              </div>
            ))}
          </div>

          <div className="space-y-1">
            <div className="text-xs font-bold">{t.challengesEligibilityTitle}</div>
            <div className="text-xs text-[var(--text-secondary)]">{challenge.eligibility}</div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold">
              <Trophy size={14} className="text-[#FFD166]" /> {t.challengesLeaderboardTitle}
            </div>
            {challenge.leaderboard.map((row) => (
              <button
                key={row.username}
                type="button"
                onClick={() => row.postId && onOpenPost?.(row.postId)}
                className="w-full flex items-center justify-between p-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-left cursor-pointer"
              >
                <span className="text-xs font-bold">
                  #{row.rank} @{row.username}
                </span>
                <span className="font-mono-num text-xs text-[#25F4EE]">{row.scoreLabel}</span>
              </button>
            ))}
          </div>

          <AVYRAButton className="w-full" onClick={() => onJoinChallenge(challenge)}>
            <Video size={15} /> {t.challengesJoinBtn}
          </AVYRAButton>
        </div>
      </div>
    </div>,
    document.body
  );
};

