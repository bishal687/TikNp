import React from 'react';
import {
  AlertCircle,
  CalendarDays,
  Check,
  ExternalLink,
  Flame,
  Globe2,
  Loader2,
  Mic,
  Newspaper,
  RefreshCw,
  Search,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import { NepalSearchCategory, NepalSearchGroundingResult } from '../types/aiStudio';
import { VoiceLanguageMode, VoiceSearchStatus } from '../hooks/useVoiceSearch';
import { useAVYRAI18n } from '../i18n/translations';
import { AVYRAButton, AVYRACard } from './DesignSystem';

function renderInlineBold(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((segment, index) => {
    if (segment.startsWith('**') && segment.endsWith('**') && segment.length > 4) {
      return (
        <strong key={index} className="font-bold text-[var(--text-primary)]">
          {segment.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={index}>{segment}</React.Fragment>;
  });
}

function FormattedGroundingText({ text }: { text: string }) {
  const lines = text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  return (
    <div className="space-y-2 text-xs sm:text-sm leading-relaxed text-[var(--text-primary)]/90">
      {lines.map((line, idx) => {
        if (line.startsWith('### ') || line.startsWith('## ') || line.startsWith('# ')) {
          const cleanHeading = line.replace(/^#{1,3}\s+/, '');
          return (
            <h4 key={idx} className="font-display text-sm font-extrabold text-[var(--text-primary)] pt-1">
              {renderInlineBold(cleanHeading)}
            </h4>
          );
        }

        if (line.startsWith('- ') || line.startsWith('* ') || line.startsWith('â€¢ ')) {
          const content = line.replace(/^[-*â€¢]\s+/, '');
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#25F4EE] shrink-0" />
              <span>{renderInlineBold(content)}</span>
            </div>
          );
        }

        const numberedMatch = line.match(/^(\d+)\.\s+(.*)$/);
        if (numberedMatch) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="font-mono-num text-[11px] font-extrabold text-[#FFD166] mt-0.5 shrink-0">
                {numberedMatch[1]}.
              </span>
              <span>{renderInlineBold(numberedMatch[2])}</span>
            </div>
          );
        }

        return <p key={idx}>{renderInlineBold(line)}</p>;
      })}
    </div>
  );
}

function extractDomain(uri: string): string {
  try {
    return new URL(uri).hostname.replace(/^www\./, '');
  } catch {
    return uri;
  }
}

export const VoiceSearchListeningBar: React.FC<{
  status: VoiceSearchStatus;
  languageMode: VoiceLanguageMode;
  onChangeLanguageMode: (mode: VoiceLanguageMode) => void;
  micLevel: number;
  elapsedSec: number;
  interimText: string;
  errorMessage: string | null;
  autoWebSearch: boolean;
  onToggleAutoWebSearch: () => void;
  onStopAndSearch: () => void;
  onCancel: () => void;
  onRetry: () => void;
}> = ({
  status,
  languageMode,
  onChangeLanguageMode,
  micLevel,
  elapsedSec,
  interimText,
  errorMessage,
  autoWebSearch,
  onToggleAutoWebSearch,
  onStopAndSearch,
  onCancel,
  onRetry,
}) => {
  const { t } = useAVYRAI18n();

  if (status === 'idle' && !errorMessage) {
    return null;
  }

  const barMultipliers = [0.45, 0.72, 1, 0.85, 1.05, 0.68, 0.48];

  return (
    <AVYRACard
      level={2}
      className="p-3.5 sm:p-4 border-[#25F4EE]/45 bg-gradient-to-r from-[#25F4EE]/10 via-[var(--bg-secondary)] to-[#F23868]/10 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
              status === 'listening'
                ? 'bg-[#F23868] text-white shadow-[0_0_16px_rgba(242,56,104,0.55)] animate-pulse'
                : status === 'transcribing'
                  ? 'bg-[#25F4EE]/20 text-[#25F4EE] border border-[#25F4EE]/40'
                  : 'bg-[#EF4444]/15 text-[#EF4444] border border-[#EF4444]/40'
            }`}
          >
            {status === 'transcribing' ? (
              <Loader2 size={18} className="animate-spin" />
            ) : status === 'error' ? (
              <AlertCircle size={18} />
            ) : (
              <Mic size={18} />
            )}
          </div>

          <div className="min-w-0">
            <div className="font-display text-sm font-extrabold text-[var(--text-primary)] flex items-center gap-2">
              {status === 'listening'
                ? t.discoverVoiceListening
                : status === 'transcribing'
                  ? t.discoverVoiceTranscribing
                  : t.discoverVoiceErrorTitle}
              {status === 'listening' && (
                <span className="font-mono-num text-[11px] px-2 py-0.5 rounded-full bg-black/30 text-[#25F4EE]">
                  0:{String(elapsedSec).padStart(2, '0')}
                </span>
              )}
            </div>
            <p className="text-xs text-[var(--text-secondary)] truncate">
              {status === 'listening'
                ? interimText || t.discoverVoiceHint
                : status === 'transcribing'
                  ? t.discoverVoiceTranscribingHint
                  : errorMessage}
            </p>
          </div>
        </div>

        {/* Live Waveform Bars */}
        {status === 'listening' && (
          <div className="flex items-center gap-1 h-8 px-2" aria-hidden="true">
            {barMultipliers.map((mult, idx) => {
              const heightPct = Math.max(18, Math.min(100, Math.round(micLevel * mult) + 18));
              return (
                <span
                  key={idx}
                  className="w-1 rounded-full bg-gradient-to-t from-[#F23868] to-[#25F4EE] transition-all duration-100"
                  style={{ height: `${heightPct}%` }}
                />
              );
            })}
          </div>
        )}

        <div className="flex items-center gap-2 ml-auto">
          {status === 'listening' && (
            <AVYRAButton size="sm" variant="primary" onClick={onStopAndSearch}>
              <Square size={12} fill="currentColor" /> {t.discoverVoiceDoneBtn}
            </AVYRAButton>
          )}
          {status === 'error' && (
            <AVYRAButton size="sm" variant="primary" onClick={onRetry}>
              <RefreshCw size={13} /> {t.discoverVoiceRetryBtn}
            </AVYRAButton>
          )}
          <AVYRAButton size="sm" variant="secondary" onClick={onCancel}>
            <X size={13} /> {t.cancel}
          </AVYRAButton>
        </div>
      </div>

      {/* Voice Language Mode + Auto Nepal Live Search Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[var(--border-color)]/70">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
            {t.discoverVoiceLangLabel}:
          </span>
          {(
            [
              { id: 'auto', label: t.discoverVoiceLangAuto },
              { id: 'ne-NP', label: 'à¤¨à¥‡à¤ªà¤¾à¤²à¥€' },
              { id: 'en-NP', label: 'English' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              disabled={status === 'transcribing'}
              onClick={() => onChangeLanguageMode(opt.id)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer transition-colors ${
                languageMode === opt.id
                  ? 'bg-[#25F4EE] text-[#090612]'
                  : 'bg-[var(--bg-primary)] border border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onToggleAutoWebSearch}
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border cursor-pointer transition-colors ${
            autoWebSearch
              ? 'bg-[#F23868]/15 border-[#F23868]/45 text-[var(--text-primary)]'
              : 'bg-[var(--bg-primary)] border-[var(--border-color)] text-[var(--text-secondary)]'
          }`}
        >
          <span
            className={`w-3.5 h-3.5 rounded-full flex items-center justify-center ${
              autoWebSearch ? 'bg-[#F23868] text-white' : 'bg-[var(--bg-tertiary)]'
            }`}
          >
            {autoWebSearch && <Check size={9} />}
          </span>
          {t.discoverVoiceAutoWeb}
        </button>
      </div>
    </AVYRACard>
  );
};

export const NepalSearchGroundingPanel: React.FC<{
  query: string;
  category: NepalSearchCategory;
  onChangeCategory: (category: NepalSearchCategory) => void;
  result: NepalSearchGroundingResult | null;
  isLoading: boolean;
  error: string | null;
  isOnline: boolean;
  onSearchLive: (searchQuery: string, cat?: NepalSearchCategory) => void;
  onApplyQueryToDiscover: (text: string) => void;
  onClearResult: () => void;
}> = ({
  query,
  category,
  onChangeCategory,
  result,
  isLoading,
  error,
  isOnline,
  onSearchLive,
  onApplyQueryToDiscover,
  onClearResult,
}) => {
  const { t } = useAVYRAI18n();

  const categories: Array<{
    id: NepalSearchCategory;
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: 'all', label: t.discoverLiveCatAll, icon: <Globe2 size={12} /> },
    { id: 'news', label: t.discoverLiveCatNews, icon: <Newspaper size={12} /> },
    { id: 'trending', label: t.discoverLiveCatTrending, icon: <Flame size={12} /> },
    { id: 'events', label: t.discoverLiveCatEvents, icon: <CalendarDays size={12} /> },
  ];

  const quickPrompts = [
    { label: t.discoverLivePromptNews, query: t.discoverLivePromptNewsQuery, cat: 'news' as const },
    { label: t.discoverLivePromptTrending, query: t.discoverLivePromptTrendingQuery, cat: 'trending' as const },
    { label: t.discoverLivePromptEvents, query: t.discoverLivePromptEventsQuery, cat: 'events' as const },
    { label: t.discoverLivePromptSports, query: t.discoverLivePromptSportsQuery, cat: 'all' as const },
  ];

  return (
    <AVYRACard
      level={2}
      className="p-4 sm:p-5 space-y-3.5 border-[var(--border-color)] bg-gradient-to-br from-[#25F4EE]/8 via-[var(--bg-secondary)] to-[#F23868]/8"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Globe2 size={17} className="text-[#25F4EE] shrink-0" />
            <h2 className="font-display text-sm sm:text-base font-extrabold text-[var(--text-primary)]">
              {t.discoverLiveSearchTitle}
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#25F4EE]/15 text-[#25F4EE] border border-[#25F4EE]/30">
              {t.discoverLiveGroundedBadge}
            </span>
          </div>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            {t.discoverLiveSearchSubtitle}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {query.trim() && (
            <AVYRAButton
              size="sm"
              variant="primary"
              disabled={isLoading || !isOnline}
              onClick={() => onSearchLive(query.trim(), category)}
            >
              {isLoading ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <Sparkles size={13} />
              )}
              {t.discoverLiveSearchAction}
            </AVYRAButton>
          )}
          {(result || error) && (
            <button
              type="button"
              onClick={onClearResult}
              aria-label={t.close}
              className="w-8 h-8 rounded-full bg-[var(--bg-primary)] border border-[var(--border-color)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Category Filter Pills + Quick Real-Time Nepal Topics */}
      <div className="flex flex-wrap items-center gap-1.5">
        {categories.map((cat) => {
          const active = category === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => {
                onChangeCategory(cat.id);
                if (query.trim() && result) {
                  onSearchLive(query.trim(), cat.id);
                }
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer transition-all ${
                active
                  ? 'bg-[#25F4EE] text-[#090612] shadow-[0_0_12px_rgba(37,244,238,0.35)]'
                  : 'bg-[var(--bg-primary)] border border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {cat.icon}
              {cat.label}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-bold text-[var(--text-secondary)]">
          {t.discoverLiveQuickLabel}:
        </span>
        {quickPrompts.map((item) => (
          <button
            key={item.label}
            type="button"
            disabled={isLoading || !isOnline}
            onClick={() => {
              onChangeCategory(item.cat);
              onApplyQueryToDiscover(item.query);
              onSearchLive(item.query, item.cat);
            }}
            className="px-3 py-1.5 rounded-full bg-[var(--bg-primary)]/90 border border-[var(--border-color)] hover:border-[#25F4EE] text-xs font-semibold text-[var(--text-primary)] transition-colors cursor-pointer disabled:opacity-50"
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="p-4 rounded-2xl bg-[var(--bg-primary)]/85 border border-[#25F4EE]/30 flex items-center gap-3">
          <Loader2 size={18} className="text-[#25F4EE] animate-spin shrink-0" />
          <div className="text-xs text-[var(--text-secondary)]">
            <span className="font-bold text-[var(--text-primary)]">
              {t.discoverLiveSearching}
            </span>{' '}
            {query.trim() ? `"${query.trim()}"` : ''}
          </div>
        </div>
      )}

      {/* Error State */}
      {error && !isLoading && (
        <div className="p-3.5 rounded-2xl bg-[#EF4444]/10 border border-[#EF4444]/35 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="flex items-center gap-2 text-[#FCA5A5] font-semibold">
            <AlertCircle size={15} className="shrink-0" />
            {error}
          </span>
          {query.trim() && isOnline && (
            <AVYRAButton
              size="sm"
              variant="secondary"
              onClick={() => onSearchLive(query.trim(), category)}
            >
              <RefreshCw size={12} /> {t.discoverVoiceRetryBtn}
            </AVYRAButton>
          )}
        </div>
      )}

      {/* Grounded Result Content */}
      {result && !isLoading && (
        <div className="p-4 rounded-2xl bg-[var(--bg-primary)]/90 border border-[var(--border-color)] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border-color)]/70">
            <div className="flex items-center gap-2 min-w-0">
              <Search size={14} className="text-[#F23868] shrink-0" />
              <span className="text-xs font-extrabold text-[var(--text-primary)] truncate">
                {result.query}
              </span>
            </div>
            <span className="text-[10px] font-mono-num text-[var(--text-secondary)]">
              {new Date(result.generatedAt).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </span>
          </div>

          {result.answer ? (
            <FormattedGroundingText text={result.answer} />
          ) : (
            <p className="text-xs text-[var(--text-secondary)]">
              {t.discoverLiveNoSummary}
            </p>
          )}

          {/* Grounding Web Search Queries */}
          {Array.isArray(result.searchQueries) && result.searchQueries.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                {t.discoverLiveRelatedQueries}:
              </span>
              {result.searchQueries.map((sq) => (
                <button
                  key={sq}
                  type="button"
                  onClick={() => {
                    onApplyQueryToDiscover(sq);
                    onSearchLive(sq, category);
                  }}
                  className="px-2.5 py-1 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-color)] hover:border-[#25F4EE] text-[11px] font-semibold text-[#25F4EE] cursor-pointer"
                >
                  {sq}
                </button>
              ))}
            </div>
          )}

          {/* Grounding Sources (Google Search groundingChunks) */}
          {Array.isArray(result.sources) && result.sources.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-[var(--border-color)]/70">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)] flex items-center gap-1.5">
                <Globe2 size={12} className="text-[#25F4EE]" />
                {t.discoverLiveSourcesTitle} ({result.sources.length})
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {result.sources.map((src) => (
                  <a
                    key={src.uri}
                    href={src.uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-2.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-color)] hover:border-[#25F4EE] flex items-center justify-between gap-2 group transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[var(--text-primary)] truncate group-hover:text-[#25F4EE]">
                        {src.title}
                      </div>
                      <div className="text-[10px] font-mono-num text-[var(--text-secondary)] truncate">
                        {extractDomain(src.uri)}
                      </div>
                    </div>
                    <ExternalLink
                      size={13}
                      className="text-[var(--text-secondary)] group-hover:text-[#25F4EE] shrink-0"
                    />
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </AVYRACard>
  );
};

