import React, { useEffect, useMemo, useState, useCallback } from 'react';
import {
  Bookmark,
  Check,
  Clock,
  Edit3,
  Eye,
  Flame,
  Hash,
  Heart,
  ListVideo,
  Loader2,
  MessageCircle,
  Mic,
  Music,
  Play,
  Radio,
  Search,
  Share2,
  Square,
  Trash2,
  Trophy,
  UserPlus,
  Users,
  Video,
  WifiOff,
  X,
} from 'lucide-react';
import { AppRoute, CreatorGender, CreatorProfile, HashtagSummary } from '../types/AVYRA';
import { coreApi, hasCoreToken, type CorePost, type CoreUser } from '../services/coreApi';
import { recordVideoWatch } from '../services/watchHistory';
import {
  formatCompactCount,
  getGenreCoverUrl,
  MUSIC_TRACKS,
  MY_USER_ID,
  TRENDING_HASHTAGS,
} from '../data/seedData';
import { useAVYRA } from '../context/AVYRAContext';
import { SearchTab, searchAVYRACatalog } from '../engine/AVYRAAlgorithms';
import { useOnlineStatus } from '../hooks/usePWAInstall';
import {
  cacheLatestVideos,
  clearSearchHistory,
  getCachedOfflineVideos,
  loadSearchHistory,
  removeSearchHistoryTerm,
  saveSearchHistoryTerm,
  triggerHaptic,
} from '../services/AVYRAEffects';
import { formatT, translateGenre, useAVYRAI18n } from '../i18n/translations';
import {
  CreatorAvatar,
  LivePulseBadge,
  AVYRAEmptyState,
  AVYRAVideoPlayer,
  VerifiedBadge,
} from '../components/CommonComponents';
import { CreatorCard } from '../components/creator/CreatorCard';
import { CommentsBottomSheet, SendCoinsBottomSheet } from '../components/ModalsAndSheets';
import { ShareSheetModal, ShareTargetPayload } from '../components/ShareSheetModal';
import { AddToPlaylistModal, PlaylistsGridSection } from '../components/PlaylistSuite';
import { ChallengeDetailModal } from '../components/TrendingAndChallengesSuite';
import { ChallengeCampaign } from '../types/frontendGaps';
import { useFrontendGaps } from '../context/FrontendGapsContext';
import { AVYRAButton, AVYRAPageHeader } from '../components/DesignSystem';
import { useVoiceSearch } from '../hooks/useVoiceSearch';
import { VoiceSearchListeningBar } from '../components/NepalSearchGroundingPanel';

const GENRE_CHIPS = [
  'All',
  'Travel',
  'Food',
  'Music',
  'Comedy',
  'Gaming',
  'Technology',
  'Sports',
  'Fashion',
];

function useServerHashtags(): HashtagSummary[] {
  const [tags, setTags] = useState<HashtagSummary[]>([]);
  useEffect(() => {
    let alive = true;
    coreApi
      .trendingHashtags()
      .then((r) => {
        if (!alive) return;
        setTags(
          (r.hashtags ?? []).map((h) => ({
            tag: h.tag.startsWith('#') ? h.tag : `#${h.tag}`,
            postsCount: h.count,
            viewsCount: 0,
            genreKey: '',
          }))
        );
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return tags;
}

type DiscoverTab = SearchTab | 'playlists' | 'challenges';

const SEARCH_TABS: { id: DiscoverTab; label: string }[] = [
  { id: 'top', label: 'All' },
  { id: 'videos', label: 'Videos' },
  { id: 'creators', label: 'Creators' },
  { id: 'music', label: 'Sounds' },
  { id: 'hashtags', label: 'Hashtags' },
  { id: 'live', label: 'LIVE' },
  { id: 'playlists', label: 'Playlists' },
  { id: 'challenges', label: 'Challenges' },
];

export const DiscoverScreen: React.FC<{ onNavigate: (route: AppRoute) => void }> = ({
  onNavigate,
}) => {
  const { state, preferences, publishedPosts, toggleFollow } = useAVYRA();
  const isOnline = useOnlineStatus();
  const { t, isNe } = useAVYRAI18n();

  const [query, setQuery] = useState('');
  const serverHashtags = useServerHashtags();
  const [searchHistory, setSearchHistory] = useState<string[]>(() => loadSearchHistory());
  const [activeTab, setActiveTab] = useState<DiscoverTab>('top');
  const [selectedGenre, setSelectedGenre] = useState('All');
  const [genderFilter, setGenderFilter] = useState<'all' | CreatorGender>('all');
  const [sortBy, setSortBy] = useState<'relevance' | 'popular' | 'recent'>('relevance');
  const [activeChallenge, setActiveChallenge] = useState<ChallengeCampaign | null>(null);
  const [challenges, setChallenges] = useState<ChallengeCampaign[]>([]);
  const [serverUsers, setServerUsers] = useState<CoreUser[]>([]);
  const [serverUsersLoading, setServerUsersLoading] = useState(false);
  const [followOverrides, setFollowOverrides] = useState<Record<string, boolean>>({});
  const { playlists } = useFrontendGaps();

  useEffect(() => {
    let alive = true;
    coreApi
      .challenges()
      .then((r) => {
        if (alive) setChallenges((r.challenges ?? []) as ChallengeCampaign[]);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (isOnline && publishedPosts.length > 0) {
      cacheLatestVideos(publishedPosts);
    }
  }, [isOnline, publishedPosts]);

  const offlineVideos = useMemo(() => getCachedOfflineVideos(), []);

  useEffect(() => {
    if (!hasCoreToken()) {
      setServerUsers([]);
      return;
    }
    const q = query.trim();
    let alive = true;
    setServerUsersLoading(true);
    const timer = window.setTimeout(
      () => {
        const request = q
          ? coreApi.search(q).then((r) => r.users)
          : coreApi.directory().then((r) => r.users);
        request
          .then((users) => {
            if (alive) setServerUsers(users);
          })
          .catch(() => {})
          .finally(() => {
            if (alive) setServerUsersLoading(false);
          });
      },
      q ? 320 : 0
    );
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [query]);

  const commitSearchTerm = useCallback((term: string) => {
    if (!term.trim()) return;
    setSearchHistory(saveSearchHistoryTerm(term));
  }, []);

  const voiceSearch = useVoiceSearch({
    defaultLanguageMode: isNe ? 'ne-NP' : 'auto',
    isOnline,
    onTranscriptReady: (transcript) => {
      triggerHaptic('tap', preferences.hapticsEnabled);
      setQuery(transcript);
      commitSearchTerm(transcript);
    },
  });

  const searchResults = useMemo(
    () =>
      searchAVYRACatalog({
        query,
        selectedGenre,
        genderFilter,
        sortBy,
        creators: state.creators,
        tracks: MUSIC_TRACKS,
        posts: !isOnline && offlineVideos.length > 0 ? offlineVideos : publishedPosts,
        hashtags: [...serverHashtags, ...TRENDING_HASHTAGS],
        liveSessions: state.liveSessions,
      }),
    [
      query,
      selectedGenre,
      genderFilter,
      sortBy,
      state.creators,
      isOnline,
      offlineVideos,
      publishedPosts,
      state.liveSessions,
      serverHashtags,
    ]
  );

  const serverCreatorProfiles = useMemo(() => {
    return serverUsers
      .filter((u) => u.username)
      .map((u) => {
        const local = state.creators.find((c) => c.id === u.id || c.username === u.username);
        const isLiveNow =
          local?.isLiveNow ??
          state.liveSessions.some(
            (s) => s.isBackendLive && (s.hostId === u.id || s.hostUsername === u.username)
          );
        return {
          id: u.id,
          username: u.username,
          displayName: u.displayName || u.username,
          bio: u.bio || '',
          location: local?.location ?? '',
          verified: u.isVerified,
          followersCount: u.followersCount,
          followingCount: u.followingCount,
          likesCount: local?.likesCount ?? 0,
          isFollowing: followOverrides[u.id] ?? local?.isFollowing ?? false,
          isBlocked: local?.isBlocked ?? false,
          genreKey: local?.genreKey ?? 'lifestyle',
          gender: local?.gender ?? ('male' as CreatorGender),
          isLiveNow,
          joinedAt: u.createdAt || local?.joinedAt,
          avatarUrl: u.avatarUrl ?? local?.avatarUrl ?? null,
        } satisfies CreatorProfile;
      });
  }, [serverUsers, state.creators, state.liveSessions, followOverrides]);

  const creatorResults = useMemo(() => {
    const merged = new Map<string, { item: CreatorProfile; matchReason: string }>();
    const usernames = new Set<string>();
    for (const r of searchResults.creators) {
      merged.set(r.item.id, r);
      usernames.add(r.item.username.toLowerCase());
    }
    for (const c of serverCreatorProfiles) {
      if (merged.has(c.id) || usernames.has(c.username.toLowerCase())) continue;
      merged.set(c.id, { item: c, matchReason: c.isLiveNow ? 'LIVE now' : 'On AVYRA' });
      usernames.add(c.username.toLowerCase());
    }
    return Array.from(merged.values());
  }, [searchResults.creators, serverCreatorProfiles]);

  const handleCreatorFollow = useCallback(
    (creator: CreatorProfile) => {
      triggerHaptic('tap', preferences.hapticsEnabled);
      if (!state.creators.some((c) => c.id === creator.id)) {
        setFollowOverrides((prev) => ({
          ...prev,
          [creator.id]: !(prev[creator.id] ?? creator.isFollowing),
        }));
      }
      toggleFollow(creator.id);
    },
    [preferences.hapticsEnabled, state.creators, toggleFollow]
  );

  const matchingChallenges = useMemo(() => {
    const q = query.trim().toLowerCase();
    return challenges.filter(
      (c) =>
        !q ||
        c.title.toLowerCase().includes(q) ||
        c.hashtag.toLowerCase().includes(q) ||
        c.subtitle.toLowerCase().includes(q)
    );
  }, [query, challenges]);

  const matchingPlaylistsCount = useMemo(() => {
    const q = query.trim().toLowerCase();
    return playlists.filter(
      (p) => !q || p.title.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)
    ).length;
  }, [playlists, query]);

  const totalHits =
    creatorResults.length +
    searchResults.music.length +
    searchResults.videos.length +
    searchResults.hashtags.length +
    searchResults.live.length +
    matchingChallenges.length +
    matchingPlaylistsCount;

  const showSection = (section: Exclude<DiscoverTab, 'top'>) =>
    activeTab === 'top' || activeTab === section;

  return (
    <div className="AVYRA-page-container space-y-4">
      {/* Offline Banner */}
      {!isOnline && (
        <div className="px-3.5 py-2.5 rounded-xl bg-[#F59E0B]/12 border border-[#F59E0B]/35 flex items-center justify-between gap-2 text-xs font-semibold text-[#FFD166]">
          <span className="flex items-center gap-2 min-w-0 truncate">
            <WifiOff size={14} className="shrink-0" />
            <span className="truncate">{t.offlineBanner}</span>
          </span>
          <span className="font-mono-num shrink-0">
            {offlineVideos.length} {t.discoverCachedBadge}
          </span>
        </div>
      )}

      {/* TikTok-Style Sticky Top Liquid Glass Search Bar */}
      <div className="sticky top-0 z-[var(--z-sticky)] py-2 -mx-1 px-1 flex items-center gap-2">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            commitSearchTerm(query);
          }}
          className="relative flex-1 min-w-0"
        >
          <Search
            size={17}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-secondary)] pointer-events-none z-10"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onBlur={() => {
              if (query.trim().length >= 2) commitSearchTerm(query);
            }}
            placeholder={t.discoverSearchPlaceholder}
            className="w-full min-h-[44px] pl-10 pr-20 rounded-full lg-frosted text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-[var(--accent)] transition-colors"
          />
          <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1 z-10">
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label={t.discoverClearSearchAria}
                className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <X size={15} />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap', preferences.hapticsEnabled);
                void voiceSearch.startListening();
              }}
              aria-label={
                voiceSearch.status === 'listening'
                  ? t.discoverVoiceStopAria
                  : t.discoverVoiceStartAria
              }
              className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                voiceSearch.status === 'listening'
                  ? 'bg-[#F23868] text-white ring-4 ring-[#F23868]/30'
                  : voiceSearch.status === 'transcribing'
                    ? 'bg-[#25F4EE]/20 text-[#25F4EE]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {voiceSearch.status === 'listening' ? (
                <Square size={13} fill="currentColor" />
              ) : voiceSearch.status === 'transcribing' ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Mic size={16} />
              )}
            </button>
          </div>
        </form>

        <button
          type="button"
          onClick={() => onNavigate({ name: 'LiveFeed' })}
          className="min-h-[44px] px-3.5 rounded-full lg-floating hover:border-[#F23868] inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <Radio size={14} className="text-[#F23868]" />
          <span className="hidden min-[400px]:inline">{t.discoverTabLive}</span>
        </button>
      </div>

      {/* Active Voice Search Bar (renders only when active/error) */}
      <VoiceSearchListeningBar
        status={voiceSearch.status}
        languageMode={voiceSearch.languageMode}
        onChangeLanguageMode={voiceSearch.setLanguageMode}
        micLevel={voiceSearch.micLevel}
        elapsedSec={voiceSearch.elapsedSec}
        interimText={voiceSearch.interimText}
        errorMessage={voiceSearch.errorMessage}
        autoWebSearch={false}
        onToggleAutoWebSearch={() => {}}
        onStopAndSearch={voiceSearch.stopAndTranscribe}
        onCancel={voiceSearch.cancelListening}
        onRetry={() => {
          voiceSearch.clearError();
          void voiceSearch.startListening();
        }}
      />

      {/* Inline Recent Search Strip (unboxed, clean) */}
      {!query.trim() && searchHistory.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
          <Clock size={13} className="text-[var(--text-secondary)] shrink-0" />
          {searchHistory.map((term) => (
            <div
              key={term}
              className="inline-flex items-center gap-1 pl-3 pr-1.5 h-8 rounded-full bg-[var(--bg-secondary)] border border-[var(--border-color)] text-xs font-medium text-[var(--text-primary)] whitespace-nowrap shrink-0"
            >
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('tap', preferences.hapticsEnabled);
                  setQuery(term);
                }}
                className="hover:text-[#25F4EE] cursor-pointer"
              >
                {term}
              </button>
              <button
                type="button"
                onClick={() => setSearchHistory(removeSearchHistoryTerm(term))}
                aria-label={formatT(t.discoverRemoveTermAria, { term })}
                className="w-5 h-5 rounded-full hover:bg-white/10 flex items-center justify-center text-[var(--text-secondary)] cursor-pointer"
              >
                <X size={11} />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setSearchHistory(clearSearchHistory())}
            className="text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[#EF4444] inline-flex items-center gap-1 whitespace-nowrap shrink-0 px-1.5 cursor-pointer"
          >
            <Trash2 size={11} /> {t.discoverClearHistory}
          </button>
        </div>
      )}

      {/* TikTok-Style Underline Entity Tabs */}
      <div
        className="flex items-center gap-5 overflow-x-auto no-scrollbar border-b border-[var(--border-color)]"
        role="tablist"
      >
        {SEARCH_TABS.map((tabItem) => {
          const active = activeTab === tabItem.id;
          const tabLabel =
            tabItem.id === 'top'
              ? t.discoverTabAll
              : tabItem.id === 'creators'
                ? t.discoverTabCreators
                : tabItem.id === 'music'
                  ? t.discoverTabSounds
                  : tabItem.id === 'videos'
                    ? t.discoverTabVideos
                    : tabItem.id === 'hashtags'
                      ? t.discoverTabHashtags
                      : tabItem.id === 'playlists'
                        ? t.playlistsTabLabel
                        : tabItem.id === 'challenges'
                          ? t.challengesTitle
                          : t.discoverTabLive;
          return (
            <button
              key={tabItem.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tabItem.id)}
              className={`relative py-2.5 text-xs sm:text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                active
                  ? 'text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {tabLabel}
              {active && (
                <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-[var(--accent)]" />
              )}
            </button>
          );
        })}
      </div>

      {/* Category & Filter Chips Row */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full pb-0.5">
          {GENRE_CHIPS.map((g) => {
            const active = selectedGenre === g;
            return (
              <button
                key={g}
                type="button"
                onClick={() => setSelectedGenre(g)}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                  active
                    ? 'bg-gradient-to-r from-[#F23868] to-[#FF3158] text-white shadow-[0_6px_16px_rgba(242,56,104,0.35)]'
                    : 'lg-floating text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {translateGenre(g, t)}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 ml-auto">
          <select
            aria-label={t.discoverSortRelevance}
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'relevance' | 'popular' | 'recent')}
            className="min-h-[36px] px-3 py-1 rounded-full lg-frosted text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
          >
            <option value="relevance">{t.discoverSortRelevance}</option>
            <option value="popular">{t.discoverSortPopular}</option>
            <option value="recent">{t.discoverSortRecent}</option>
          </select>

          <select
            aria-label={t.all}
            value={genderFilter}
            onChange={(e) => setGenderFilter(e.target.value as 'all' | CreatorGender)}
            className="min-h-[36px] px-3 py-1 rounded-full lg-frosted text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
          >
            <option value="all">{t.all}</option>
            <option value="female">{t.catalogFemale}</option>
            <option value="male">{t.catalogMale}</option>
          </select>
        </div>
      </div>

      {/* Main Content */}
      {totalHits === 0 ? (
        <AVYRAEmptyState
          title={t.discoverNoResults}
          subtitle={t.discoverTryDifferent}
          actionLabel={t.discoverResetSearch}
          onAction={() => {
            setQuery('');
            setSelectedGenre('All');
            setGenderFilter('all');
            setActiveTab('top');
          }}
        />
      ) : (
        <div className="space-y-7">
          {/* Explore Video Preview Grid (Hero TikTok Explore Focus) */}
          {showSection('videos') && (
            <section className="space-y-3">
              {searchResults.videos.length === 0 ? (
                <AVYRAEmptyState
                  title={t.discoverNoResults}
                  subtitle={t.discoverTryDifferent}
                  actionLabel={t.discoverResetFilters}
                  onAction={() => {
                    setQuery('');
                    setSelectedGenre('All');
                  }}
                />
              ) : (
                <div className="columns-2 md:columns-3 lg:columns-4 xl:columns-5 gap-2.5 sm:gap-3">
                  {searchResults.videos.map(({ item: post }, idx) => {
                    const aspectClass =
                      ['aspect-[3/4]', 'aspect-[9/14]', 'aspect-[4/5]', 'aspect-[9/15]'][
                        idx % 4
                      ] ?? 'aspect-[3/4]';
                    return (
                      <button
                        key={post.id}
                        type="button"
                        onClick={() => onNavigate({ name: 'VideoDetail', postId: post.id })}
                        className={`group relative w-full break-inside-avoid mb-2.5 sm:mb-3 ${aspectClass} rounded-xl sm:rounded-2xl overflow-hidden bg-black text-left cursor-pointer block`}
                      >
                        <img
                          src={getGenreCoverUrl(post.genreKey)}
                          alt={post.caption}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />

                        <div className="absolute top-2 right-2 text-white text-[11px] font-mono-num font-semibold flex items-center gap-1 drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
                          <Play size={11} fill="currentColor" />
                          <span>{formatCompactCount(post.viewsCount)}</span>
                        </div>

                        <div className="absolute bottom-2.5 inset-x-2.5 text-white space-y-1">
                          <p className="text-xs font-medium line-clamp-2 leading-snug drop-shadow-[0_1px_3px_rgba(0,0,0,0.8)]">
                            {post.caption}
                          </p>
                          <div className="flex items-center justify-between gap-2 text-[11px] text-white/85">
                            <span className="truncate font-semibold">@{post.creatorUsername}</span>
                            <span className="font-mono-num shrink-0 flex items-center gap-1">
                              <Heart size={10} fill="currentColor" className="text-[#F23868]" />
                              {formatCompactCount(post.likesCount)}
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* LIVE Now Strip */}
          {showSection('live') && searchResults.live.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm sm:text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
                  <Radio size={15} className="text-[#F23868]" /> {t.discoverActiveLive} (
                  {searchResults.live.length})
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'LiveFeed' })}
                  className="text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                >
                  {t.discoverSeeAll}
                </button>
              </div>
              <div
                className={
                  activeTab === 'live'
                    ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3'
                    : 'flex gap-3 overflow-x-auto no-scrollbar pb-1'
                }
              >
                {searchResults.live.map(({ item: s }) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic('button3d', preferences.hapticsEnabled);
                      onNavigate({ name: 'LiveRoom', sessionId: s.id });
                    }}
                    className={`${
                      activeTab === 'live' ? 'w-full' : 'w-60 sm:w-64 shrink-0'
                    } rounded-2xl overflow-hidden lg-primary hover:border-[#F23868] text-left cursor-pointer transition-all`}
                  >
                    <div className="relative h-32 bg-black">
                      <img
                        src={getGenreCoverUrl(s.genreKey)}
                        alt={s.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover opacity-85"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/30" />
                      <div className="absolute top-2.5 left-2.5">
                        <LivePulseBadge label={s.pkBattle?.isActive ? t.pkLiveTag : t.live} />
                      </div>
                      <div className="absolute top-2.5 right-2.5 text-white text-[11px] font-mono-num font-bold flex items-center gap-1 drop-shadow">
                        <Eye size={11} className="text-[#25F4EE]" />{' '}
                        {formatCompactCount(s.viewerCount)}
                      </div>
                      <div className="absolute bottom-2 left-2.5 right-2.5 text-white text-xs font-bold line-clamp-1">
                        {s.title}
                      </div>
                    </div>
                    <div className="p-2.5 flex items-center gap-2 min-w-0">
                      <CreatorAvatar displayName={s.hostName} size={28} isLive />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                          @{s.hostUsername}
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)] truncate">
                          {s.category}
                        </div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Creators */}
          {showSection('creators') && (creatorResults.length > 0 || serverUsersLoading) && (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-sm sm:text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
                  <Users size={15} className="text-[#25F4EE]" /> {t.discoverTabCreators}
                  {creatorResults.length > 0 && (
                    <span className="text-[10px] font-bold font-mono-num px-1.5 py-0.5 rounded-full bg-[#25F4EE]/12 text-[#25F4EE]">
                      {creatorResults.length}
                    </span>
                  )}
                </h2>
                {serverUsersLoading && (
                  <Loader2 size={14} className="animate-spin text-[var(--text-secondary)]" />
                )}
              </div>
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2.5">
                {creatorResults.map(({ item: c, matchReason }) => (
                  <div
                    key={c.id}
                    className="group relative overflow-hidden rounded-2xl lg-primary p-2.5 transition-colors hover:border-[#25F4EE]/60"
                  >
                    <div
                      className={`pointer-events-none absolute -top-8 -right-8 h-20 w-20 rounded-full blur-2xl transition-opacity ${
                        c.isLiveNow ? 'bg-[#FE2C55]/30' : 'bg-[#25F4EE]/15'
                      } opacity-70 group-hover:opacity-100`}
                    />
                    <div className="relative flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => onNavigate({ name: 'UserProfile', creatorId: c.id })}
                        className="shrink-0 cursor-pointer"
                        aria-label={`Open ${c.displayName}`}
                      >
                        <CreatorAvatar
                          displayName={c.displayName}
                          avatarUrl={c.avatarUrl}
                          size={42}
                          isLive={c.isLiveNow}
                          genreKey={c.genreKey}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => onNavigate({ name: 'UserProfile', creatorId: c.id })}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <div className="flex items-center gap-1 min-w-0">
                          <span className="text-[12.5px] font-bold text-[var(--text-primary)] truncate">
                            {c.displayName}
                          </span>
                          {c.verified && <VerifiedBadge size={12} />}
                        </div>
                        <div className="text-[10.5px] text-[var(--text-secondary)] truncate">
                          @{c.username}
                        </div>
                        <div className="text-[10px] text-[var(--text-secondary)] truncate font-mono-num">
                          {formatCompactCount(c.followersCount)}{' '}
                          {c.isLiveNow ? (
                            <span className="text-[#FE2C55] font-bold">· LIVE</span>
                          ) : (
                            <>· {matchReason}</>
                          )}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCreatorFollow(c)}
                        className={`shrink-0 h-8 w-8 rounded-xl grid place-items-center transition-colors cursor-pointer ${
                          c.isFollowing
                            ? 'bg-[var(--surface-2)] text-[var(--text-primary)] border border-[var(--border-color)]'
                            : 'bg-[#FE2C55] text-white hover:bg-[#e0264c]'
                        }`}
                        aria-label={c.isFollowing ? 'Following' : 'Follow'}
                        title={c.isFollowing ? 'Following' : 'Follow'}
                      >
                        {c.isFollowing ? <Check size={14} /> : <UserPlus size={14} />}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Sounds */}
          {showSection('music') && searchResults.music.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-sm sm:text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
                <Music size={15} className="text-[#9B5DE5]" /> {t.discoverMusicSounds}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {searchResults.music.map(({ item: sound }) => (
                  <button
                    key={sound.id}
                    type="button"
                    onClick={() => onNavigate({ name: 'SoundDetail', soundId: sound.id })}
                    className="p-3 rounded-2xl lg-primary hover:border-[#9B5DE5] flex items-center gap-3 text-left cursor-pointer transition-colors"
                  >
                    <img
                      src={getGenreCoverUrl(sound.genreKey)}
                      alt={sound.title}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-xl object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-[var(--text-primary)] truncate">
                        {sound.title}
                      </div>
                      <div className="text-xs text-[var(--text-secondary)] truncate">
                        {sound.artist} · {formatCompactCount(sound.usesCount)} {t.discoverTabVideos}
                      </div>
                    </div>
                    <Play size={16} className="text-[var(--accent)] shrink-0" />
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Hashtags */}
          {showSection('hashtags') && searchResults.hashtags.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-sm sm:text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
                <Flame size={15} className="text-[#FF7B54]" /> {t.discoverTabHashtags}
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                {searchResults.hashtags.map(({ item: h }) => (
                  <button
                    key={h.tag}
                    type="button"
                    onClick={() => onNavigate({ name: 'HashtagDetail', tag: h.tag })}
                    className="p-3 rounded-2xl lg-primary hover:border-[#25F4EE] text-left cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-1.5 text-sm font-bold text-[var(--text-primary)]">
                      <Hash size={14} className="text-[#25F4EE] shrink-0" />
                      <span className="truncate">{h.tag.replace(/^#/, '')}</span>
                    </div>
                    <div className="mt-1 text-[11px] font-mono-num text-[var(--text-secondary)]">
                      {formatCompactCount(h.viewsCount)} {t.discoverViews}
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Challenges */}
          {showSection('challenges') && matchingChallenges.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-display text-sm sm:text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
                <Trophy size={15} className="text-[#FFD166]" /> {t.challengesTitle}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {matchingChallenges.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setActiveChallenge(ch)}
                    className="p-4 rounded-2xl lg-crystal hover:border-[#FFD166] text-left space-y-1.5 cursor-pointer transition-colors"
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-extrabold text-[#25F4EE]">{ch.hashtag}</span>
                      <span className="text-[var(--text-secondary)]">{ch.endsInLabel}</span>
                    </div>
                    <div className="font-display text-sm font-extrabold text-[var(--text-primary)]">
                      {ch.title}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] line-clamp-2">
                      {ch.subtitle}
                    </p>
                    <div className="flex items-center justify-between text-[11px] font-mono-num text-[#FFD166] pt-1">
                      <span>{ch.prizePoolLabel}</span>
                      <span>{formatCompactCount(ch.entriesCount)} entries</span>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Playlists */}
          {showSection('playlists') && (
            <section className="space-y-3">
              <h2 className="font-display text-sm sm:text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
                <ListVideo size={15} className="text-[#25F4EE]" /> {t.playlistsTitle}
              </h2>
              <PlaylistsGridSection onNavigate={onNavigate} />
            </section>
          )}
        </div>
      )}

      <ChallengeDetailModal
        challenge={activeChallenge}
        onClose={() => setActiveChallenge(null)}
        onOpenPost={(postId) => {
          setActiveChallenge(null);
          onNavigate({ name: 'VideoDetail', postId });
        }}
        onJoinChallenge={(ch) => {
          setActiveChallenge(null);
          if (hasCoreToken()) void coreApi.joinChallenge(ch.id).catch(() => {});
          onNavigate({ name: 'Create', initialMode: 'short', initialChallengeTag: ch.hashtag });
        }}
      />
    </div>
  );
};

export const HashtagDetailScreen: React.FC<{
  tag: string;
  onBack: () => void;
  onNavigate: (route: AppRoute) => void;
}> = ({ tag, onBack, onNavigate }) => {
  const { publishedPosts } = useAVYRA();
  const { t } = useAVYRAI18n();
  const serverHashtags = useServerHashtags();
  const normalized = tag.startsWith('#') ? tag : `#${tag}`;
  const [serverPosts, setServerPosts] = useState<CorePost[]>([]);
  const [serverCounts, setServerCounts] = useState<{ postCount: number; usageCount: number } | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  useEffect(() => {
    if (!hasCoreToken()) {
      setServerPosts([]);
      setServerCounts(null);
      return;
    }
    let cancelled = false;
    setLoadingDetail(true);
    coreApi
      .hashtagDetail(normalized)
      .then((res) => {
        if (cancelled) return;
        setServerPosts([...res.popularPosts, ...res.recentPosts]);
        setServerCounts({ postCount: res.hashtag.postCount, usageCount: res.hashtag.usageCount });
      })
      .catch(() => {
        if (!cancelled) {
          setServerPosts([]);
          setServerCounts(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });
    return () => {
      cancelled = true;
    };
  }, [normalized]);

  const summary = [...serverHashtags, ...TRENDING_HASHTAGS].find(
    (h) => h.tag.toLowerCase() === normalized.toLowerCase()
  );
  const matchingPosts = publishedPosts.filter((p) =>
    p.hashtags.some((tg) => tg.toLowerCase() === normalized.toLowerCase())
  );
  const seenPostIds = new Set(
    matchingPosts.map((p) => (p.id.startsWith('srv_post_') ? p.id.slice('srv_post_'.length) : p.id))
  );
  const uniqueServerPosts = serverPosts.filter((p) => {
    if (seenPostIds.has(p.id)) return false;
    seenPostIds.add(p.id);
    return true;
  });
  const postCards = [
    ...matchingPosts.map((p) => ({
      id: p.id,
      caption: p.caption,
      creatorUsername: p.creatorUsername,
      viewsCount: p.viewsCount,
      genreKey: p.genreKey,
    })),
    ...uniqueServerPosts.map((p) => ({
      id: `srv_post_${p.id}`,
      caption: p.caption,
      creatorUsername: p.author?.username ?? 'creator',
      viewsCount: p.viewsCount,
      genreKey: p.genreKey,
    })),
  ];
  const totalPosts = Math.max(serverCounts?.postCount ?? 0, postCards.length);
  const totalViews =
    postCards.reduce((sum, p) => sum + p.viewsCount, 0) ||
    summary?.viewsCount ||
    matchingPosts.length * 140000;

  return (
    <div className="AVYRA-page-container space-y-5">
      <AVYRAPageHeader
        onBack={onBack}
        title={normalized}
        subtitle={`${formatCompactCount(totalViews)} ${t.discoverViews} · ${formatCompactCount(totalPosts)} ${t.discoverTabVideos}`}
        actions={
          <AVYRAButton size="sm" onClick={() => onNavigate({ name: 'Create' })}>
            {formatT(t.hashtagCreateWith, { tag: normalized })}
          </AVYRAButton>
        }
      />

      {postCards.length === 0 && loadingDetail ? (
        <div className="py-16 flex flex-col items-center gap-3 text-[var(--text-secondary)]">
          <Loader2 size={22} className="animate-spin text-[#25F4EE]" />
          <span className="text-sm font-medium">{t.loading}</span>
        </div>
      ) : postCards.length === 0 ? (
        <AVYRAEmptyState
          title={formatT(t.discoverNoHashtagVideos, { tag: normalized })}
          subtitle={t.discoverNoHashtagVideosSub}
          actionLabel={t.createShortTitle}
          onAction={() => onNavigate({ name: 'Create' })}
        />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {postCards.map((post) => (
            <button
              key={post.id}
              type="button"
              onClick={() => onNavigate({ name: 'VideoDetail', postId: post.id })}
              className="group relative aspect-[3/4] rounded-2xl overflow-hidden bg-black text-left cursor-pointer"
            >
              <img
                src={getGenreCoverUrl(post.genreKey)}
                alt={post.caption}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-transparent" />
              <div className="absolute top-2 right-2 text-white text-[11px] font-mono-num font-semibold flex items-center gap-1 drop-shadow">
                <Play size={11} fill="currentColor" /> {formatCompactCount(post.viewsCount)}
              </div>
              <div className="absolute bottom-2.5 inset-x-2.5 text-white">
                <p className="text-xs font-medium line-clamp-2">{post.caption}</p>
                <div className="mt-1 text-[11px] text-white/75">@{post.creatorUsername}</div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export const SoundDetailScreen: React.FC<{
  soundId: string;
  onBack: () => void;
  onNavigate: (route: AppRoute) => void;
}> = ({ soundId, onBack, onNavigate }) => {
  const { publishedPosts } = useAVYRA();
  const { t } = useAVYRAI18n();
  const track = MUSIC_TRACKS.find((m) => m.id === soundId) ?? MUSIC_TRACKS[0];
  const matchingPosts = publishedPosts.filter(
    (p) => p.soundTitle.toLowerCase() === track.title.toLowerCase()
  );

  return (
    <div className="AVYRA-page-container space-y-5">
      <AVYRAPageHeader
        onBack={onBack}
        title={t.soundTitle}
        subtitle={`${track.title} · ${track.artist}`}
      />

      <div className="p-4 sm:p-5 rounded-3xl lg-primary flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <img
            src={getGenreCoverUrl(track.genreKey)}
            alt={track.title}
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-2xl object-cover shrink-0"
          />
          <div className="min-w-0">
            <div className="font-display text-base sm:text-lg font-extrabold text-[var(--text-primary)] truncate">
              {track.title}
            </div>
            <div className="text-xs text-[var(--text-secondary)] truncate">
              {track.artist} · {track.durationSec}s
            </div>
            <div className="text-xs font-mono-num text-[#25F4EE] mt-1">
              {formatT(t.soundUsingCount, { count: formatCompactCount(track.usesCount) })}
            </div>
          </div>
        </div>
        <AVYRAButton
          size="sm"
          onClick={() => onNavigate({ name: 'Create', initialSoundId: track.id })}
        >
          <Video size={14} /> {t.soundUseTrack}
        </AVYRAButton>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {matchingPosts.map((post) => (
          <button
            key={post.id}
            type="button"
            onClick={() => onNavigate({ name: 'VideoDetail', postId: post.id })}
            className="group relative aspect-[3/4] rounded-2xl overflow-hidden bg-black text-left cursor-pointer"
          >
            <img
              src={getGenreCoverUrl(post.genreKey)}
              alt={post.caption}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-transparent" />
            <div className="absolute bottom-2.5 inset-x-2.5 text-white">
              <p className="text-xs font-medium line-clamp-2">{post.caption}</p>
              <div className="mt-1 text-[11px] text-white/75">@{post.creatorUsername}</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
};

export const VideoDetailScreen: React.FC<{
  postId: string;
  onBack: () => void;
  onNavigate: (route: AppRoute) => void;
}> = ({ postId, onBack, onNavigate }) => {
  const { state, preferences, toggleLike, toggleSave, toggleFollow, loadPostById } = useAVYRA();
  const { t } = useAVYRAI18n();
  const post =
    state.posts.find((p) => p.id === postId) ??
    state.posts.find((p) => p.id === `srv_post_${postId}`) ??
    state.posts.find((p) => p.id.replace(/^srv_post_/, '') === postId);
  const isOwnPost = post
    ? post.creatorId === MY_USER_ID ||
      (preferences.serverUserId != null && post.creatorId === preferences.serverUserId) ||
      post.creatorUsername === preferences.myUsername
    : false;
  const postCreator = post ? state.creators.find((c) => c.id === post.creatorId) : undefined;
  const [isMuted, setIsMuted] = useState(false);
  const [resolvingPost, setResolvingPost] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [showGift, setShowGift] = useState(false);
  const [showAddPlaylist, setShowAddPlaylist] = useState(false);
  const [shareTarget, setShareTarget] = useState<ShareTargetPayload | null>(null);

  useEffect(() => {
    if (post) {
      recordVideoWatch(post);
      setResolvingPost(false);
      return;
    }
    let cancelled = false;
    setResolvingPost(true);
    void loadPostById(postId).finally(() => {
      if (!cancelled) setResolvingPost(false);
    });
    return () => {
      cancelled = true;
    };
  }, [post, postId, loadPostById]);

  if (!post && resolvingPost) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 flex flex-col items-center gap-3 text-[var(--text-secondary)]">
        <Loader2 size={22} className="animate-spin text-[#25F4EE]" />
        <span className="text-sm font-medium">{t.loading}</span>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="max-w-xl mx-auto px-4 py-10">
        <AVYRAEmptyState
          title={t.videoNotFound}
          subtitle={t.videoNotFoundSub}
          actionLabel={t.back}
          onAction={onBack}
        />
      </div>
    );
  }

  return (
    <div className="AVYRA-page-container space-y-5">
      <AVYRAPageHeader
        onBack={onBack}
        title={formatT(t.videoDetailOwner, { username: post.creatorUsername })}
        subtitle={post.soundTitle}
        metaText={`${post.createdAtLabel} · ${post.visibility}`}
      />

      <div className="grid grid-cols-1 md:grid-cols-[minmax(260px,360px)_1fr] gap-5 items-start">
        <div className="relative aspect-[9/16] max-h-[600px] w-full max-w-[360px] mx-auto md:mx-0 rounded-2xl overflow-hidden border border-[var(--border-color)] bg-black shadow-xl">
          <AVYRAVideoPlayer
            videoUri={post.videoUri}
            genreKey={post.genreKey}
            isActive={true}
            isMuted={isMuted}
            onToggleMute={() => setIsMuted((m) => !m)}
            onDoubleTapLike={() => !post.isLiked && toggleLike(post.id)}
            playbackRate={post.speed ?? 1}
            filterPreset={post.filterPreset}
            textOverlay={post.textOverlay}
            trimStartSec={post.trimStartSec}
            trimEndSec={post.trimEndSec}
          />
        </div>

        <div className="rounded-3xl lg-primary p-4 sm:p-5 space-y-4">
          {postCreator && post.creatorId !== MY_USER_ID ? (
            <CreatorCard
              creator={postCreator}
              variant="compact"
              onOpenProfile={() => onNavigate({ name: 'UserProfile', creatorId: postCreator.id })}
              onToggleFollow={toggleFollow}
            />
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onNavigate({ name: 'UserProfile', creatorId: post.creatorId })}
                className="flex items-center gap-3 text-left cursor-pointer min-w-0"
              >
                <CreatorAvatar displayName={post.creatorDisplayName} size={44} />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 font-display font-bold text-base text-[var(--text-primary)]">
                    <span className="truncate">{post.creatorDisplayName}</span>
                    {post.creatorVerified && <VerifiedBadge size={14} />}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] truncate">
                    @{post.creatorUsername} · {post.createdAtLabel}
                  </div>
                </div>
              </button>
              <div className="flex items-center gap-2">
                {isOwnPost && (
                  <button
                    type="button"
                    onClick={() => onNavigate({ name: 'Create', editPostId: post.id })}
                    className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-full bg-[#25F4EE]/15 border border-[#25F4EE]/40 text-[#25F4EE] text-xs font-bold hover:bg-[#25F4EE]/25 transition-colors cursor-pointer"
                  >
                    <Edit3 size={14} /> {t.editVideoBtn}
                  </button>
                )}
                <span className="text-xs font-semibold text-[var(--text-secondary)]">
                  {post.visibility}
                </span>
              </div>
            </div>
          )}

          <p className="text-sm text-[var(--text-primary)] leading-relaxed">{post.caption}</p>

          {post.hashtags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {post.hashtags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => onNavigate({ name: 'HashtagDetail', tag })}
                  className="text-xs font-semibold text-[#25F4EE] hover:underline cursor-pointer"
                >
                  {tag}
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-4 gap-2 pt-2 border-t border-[var(--border-color)]">
            <button
              type="button"
              onClick={() => toggleLike(post.id)}
              className="flex flex-col items-center gap-1 py-2.5 rounded-xl hover:bg-[var(--bg-primary)] cursor-pointer transition-colors"
            >
              <Heart
                size={18}
                className={post.isLiked ? 'text-[#F23868]' : 'text-[var(--text-primary)]'}
                fill={post.isLiked ? '#F23868' : 'none'}
              />
              <span className="font-mono-num text-xs font-bold">
                {formatCompactCount(post.likesCount)}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowComments(true)}
              className="flex flex-col items-center gap-1 py-2.5 rounded-xl hover:bg-[var(--bg-primary)] cursor-pointer transition-colors"
            >
              <MessageCircle size={18} />
              <span className="font-mono-num text-xs font-bold">
                {formatCompactCount(post.commentsCount)}
              </span>
            </button>

            <button
              type="button"
              onClick={() => toggleSave(post.id)}
              className="flex flex-col items-center gap-1 py-2.5 rounded-xl hover:bg-[var(--bg-primary)] cursor-pointer transition-colors"
            >
              <Bookmark
                size={18}
                className={post.isSaved ? 'text-[#FFD166]' : 'text-[var(--text-primary)]'}
                fill={post.isSaved ? '#FFD166' : 'none'}
              />
              <span className="font-mono-num text-xs font-bold">
                {formatCompactCount(post.savesCount)}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                setShareTarget({
                  kind: 'video',
                  id: post.id,
                  postId: post.id,
                  title: `@${post.creatorUsername}: ${post.caption.slice(0, 64)}`,
                  subtitle: `${post.hashtags.join(' ')} on AVYRA Nepal`,
                  shareUrl: `https://AVYRA.np/video/${post.id}`,
                })
              }
              className="flex flex-col items-center gap-1 py-2.5 rounded-xl hover:bg-[var(--bg-primary)] cursor-pointer transition-colors"
            >
              <Share2 size={18} className="text-[#25F4EE]" />
              <span className="font-mono-num text-xs font-bold">
                {formatCompactCount(post.sharesCount)}
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowGift(true)}
            className="w-full min-h-[44px] py-2.5 rounded-full bg-gradient-to-r from-[#FFD166] to-[#FF7B54] text-[#0A0A0F] font-bold text-sm cursor-pointer"
          >
            {formatT(t.videoSendGiftTo, { username: post.creatorUsername })}
          </button>

          <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() =>
                onNavigate({ name: 'Create', initialMode: 'duet', duetSourcePostId: post.id })
              }
              className="min-h-[42px] py-2 rounded-full bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Users size={14} className="text-[#B388FF]" /> {t.duetModeLabel}
            </button>
            <button
              type="button"
              onClick={() => setShowAddPlaylist(true)}
              className="min-h-[42px] py-2 rounded-full bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ListVideo size={14} className="text-[#25F4EE]" /> {t.playlistsAddBtn}
            </button>
          </div>
        </div>
      </div>

      <CommentsBottomSheet
        post={showComments ? post : null}
        onClose={() => setShowComments(false)}
      />
      <SendCoinsBottomSheet
        open={showGift}
        recipientName={post.creatorDisplayName}
        recipientUsername={post.creatorUsername}
        defaultTier="short_feed"
        onClose={() => setShowGift(false)}
        onNavigateWallet={() => onNavigate({ name: 'Wallet' })}
      />
      <AddToPlaylistModal
        post={showAddPlaylist ? post : null}
        onClose={() => setShowAddPlaylist(false)}
      />
      <ShareSheetModal target={shareTarget} onClose={() => setShareTarget(null)} />
    </div>
  );
};

