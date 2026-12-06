import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  ChevronDown,
  ChevronUp,
  Clock,
  Disc3,
  Edit3,
  EyeOff,
  FastForward,
  Flag,
  Gift,
  Heart,
  Info,
  ListVideo,
  Menu,
  MessageCircle,
  MoreHorizontal,
  Music,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Search,
  Share2,
  Sliders,
  Swords,
  WifiOff,
} from 'lucide-react';
import { AppRoute, LiveSession, VideoPost } from '../types/AVYRA';
import {
  formatCompactCount,
  getGenreCoverUrl,
  GIFT_CATALOG,
  MUSIC_TRACKS,
  MY_USER_ID,
} from '../data/seedData';
import { useAVYRA } from '../context/AVYRAContext';
import { useFrontendGaps } from '../context/FrontendGapsContext';
import { useOnlineStatus } from '../hooks/usePWAInstall';
import {
  cacheLatestVideos,
  getCachedOfflineVideos,
  triggerHaptic,
  triggerNepaliFolkHaptic,
} from '../services/AVYRAEffects';
import { formatT, useAVYRAI18n } from '../i18n/translations';
import {
  CreatorAvatar,
  LivePulseBadge,
  AVYRAEmptyState,
  AVYRAPlayLogo,
  AVYRAVideoPlayer,
  VerifiedBadge,
} from '../components/CommonComponents';
import {
  CommentsBottomSheet,
  ReportBottomSheet,
  SendCoinsBottomSheet,
} from '../components/ModalsAndSheets';
import { ShareSheetModal, ShareTargetPayload } from '../components/ShareSheetModal';
import { AddToPlaylistModal } from '../components/PlaylistSuite';
import {
  FeedPersonalizationModal,
  WhySeeingThisModal,
} from '../components/SafetyWellbeingAndEconomySuite';
import { ShortFeedPkBattleCard } from '../components/ShortFeedPkBattleCard';
import { recordVideoWatch } from '../services/watchHistory';

export const FeedScreen: React.FC<{
  onNavigate: (route: AppRoute) => void;
  onOpenMoreMenu: () => void;
}> = ({ onNavigate, onOpenMoreMenu }) => {
  const {
    state,
    preferences,
    rankedForYouFeed,
    rankedFollowingFeed,
    toggleLike,
    toggleSave,
    toggleFollow,
    sendGift,
    getSupporters,
    boostPkScore,
    showMessage,
  } = useAVYRA();

  const isOnline = useOnlineStatus();
  const { t } = useAVYRAI18n();

  const {
    feedPersonalization,
    markNotInterested,
    restoreHiddenPosts,
    duetMetaByPostId,
    carouselMetaByPostId,
  } = useFrontendGaps();

  const [feedTab, setFeedTab] = useState<'forYou' | 'following'>('forYou');
  const [activeIndex, setActiveIndex] = useState(0);
  const [isMuted, setIsMuted] = useState(true);
  const [videoProgress, setVideoProgress] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState<1 | 1.25 | 1.5 | 2>(1);
  const [autoAdvance, setAutoAdvance] = useState<boolean>(() => {
    try {
      return localStorage.getItem('AVYRA_auto_next') !== 'false';
    } catch {
      return true;
    }
  });

  const [expandedCaptions, setExpandedCaptions] = useState<Record<string, boolean>>({});
  const [commentsPost, setCommentsPost] = useState<VideoPost | null>(null);
  const [giftPost, setGiftPost] = useState<VideoPost | null>(null);
  const [pkGiftTarget, setPkGiftTarget] = useState<{
    session: LiveSession;
    side: 'host' | 'opponent';
  } | null>(null);
  const [dismissedPkIds, setDismissedPkIds] = useState<string[]>([]);
  const [shareTarget, setShareTarget] = useState<ShareTargetPayload | null>(null);
  const [reportTarget, setReportTarget] = useState<string | null>(null);
  const [reportTargetPostId, setReportTargetPostId] = useState<string | null>(null);
  const [actionsPost, setActionsPost] = useState<VideoPost | null>(null);
  const [playlistPost, setPlaylistPost] = useState<VideoPost | null>(null);
  const [whyPost, setWhyPost] = useState<VideoPost | null>(null);
  const [showManageTopics, setShowManageTopics] = useState(false);
  const [carouselIndices, setCarouselIndices] = useState<Record<string, number>>({});

  // Pull-to-refresh & skeleton state
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [pullOffset, setPullOffset] = useState(0);
  const touchStartYRef = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const refreshTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setIsInitialLoading(false), 360);
    return () => {
      window.clearTimeout(timer);
      if (refreshTimerRef.current !== null) {
        window.clearTimeout(refreshTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('AVYRA_auto_next', String(autoAdvance));
    } catch {
      // Ignore storage error
    }
  }, [autoAdvance]);

  const creatorsById = useMemo(() => {
    const map: Record<string, (typeof state.creators)[number]> = {};
    for (const c of state.creators) map[c.id] = c;
    return map;
  }, [state.creators]);

  const rankedItems = feedTab === 'forYou' ? rankedForYouFeed : rankedFollowingFeed;
  const livePosts = useMemo(() => {
    const now = Date.now();
    return rankedItems
      .map((r) => r.post)
      .filter((p) => {
        if (p.expiresAtEpoch && p.expiresAtEpoch <= now) return false;
        if (feedPersonalization.notInterestedPostIds.includes(p.id)) return false;
        if (feedPersonalization.mutedKeywords.length > 0) {
          const hay = `${p.caption} ${p.hashtags.join(' ')}`.toLowerCase();
          if (feedPersonalization.mutedKeywords.some((kw) => hay.includes(kw))) return false;
        }
        return true;
      });
  }, [
    rankedItems,
    feedPersonalization.notInterestedPostIds,
    feedPersonalization.mutedKeywords,
  ]);

  // Cache last 5 loaded videos locally for offline unstable connectivity
  useEffect(() => {
    if (isOnline && livePosts.length > 0) {
      cacheLatestVideos(livePosts);
    }
  }, [isOnline, livePosts]);

  const offlineCachedPosts = useMemo(() => getCachedOfflineVideos(), []);
  const posts = !isOnline && offlineCachedPosts.length > 0 ? offlineCachedPosts : livePosts;

  const activePkSessions = useMemo(
    () =>
      state.liveSessions.filter(
        (s) =>
          !s.isScheduled &&
          s.pkBattle?.isActive &&
          s.pkBattle.status === 'active' &&
          !dismissedPkIds.includes(s.id)
      ),
    [state.liveSessions, dismissedPkIds]
  );

  const feedSlides = useMemo<
    Array<{ kind: 'video'; post: VideoPost } | { kind: 'pk'; session: LiveSession }>
  >(() => {
    if (posts.length === 0) {
      return activePkSessions.map((session) => ({ kind: 'pk' as const, session }));
    }
    const result: Array<
      { kind: 'video'; post: VideoPost } | { kind: 'pk'; session: LiveSession }
    > = [];
    let pkCursor = 0;
    posts.forEach((post, idx) => {
      result.push({ kind: 'video', post });
      if (pkCursor < activePkSessions.length && (idx === 0 || (idx + 1) % 4 === 0)) {
        result.push({ kind: 'pk', session: activePkSessions[pkCursor] });
        pkCursor += 1;
      }
    });
    while (pkCursor < activePkSessions.length) {
      result.push({ kind: 'pk', session: activePkSessions[pkCursor] });
      pkCursor += 1;
    }
    return result;
  }, [posts, activePkSessions]);

  const currentSlide = feedSlides[activeIndex];
  const isPkSlideActive = currentSlide?.kind === 'pk';
  const firstPkSlideIndex = useMemo(
    () => feedSlides.findIndex((sl) => sl.kind === 'pk'),
    [feedSlides]
  );

  useEffect(() => {
    if (currentSlide?.kind === 'video') {
      recordVideoWatch(currentSlide.post);
    }
  }, [currentSlide]);

  const liveActiveCount = useMemo(
    () => state.liveSessions.filter((s) => !s.isScheduled).length,
    [state.liveSessions]
  );

  const triggerPullRefresh = () => {
    if (isRefreshing) return;
    triggerHaptic('button3d', preferences.hapticsEnabled);
    setIsRefreshing(true);
    setPullOffset(56);
    if (refreshTimerRef.current !== null) {
      window.clearTimeout(refreshTimerRef.current);
    }
    refreshTimerRef.current = window.setTimeout(() => {
      setIsRefreshing(false);
      setPullOffset(0);
      showMessage(isOnline ? t.feedForYouRefreshed : t.feedOfflineLoaded);
      refreshTimerRef.current = null;
    }, 850);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const el = containerRef.current;
    if (el && el.scrollTop <= 2) {
      touchStartYRef.current = e.touches[0].clientY;
    } else {
      touchStartYRef.current = null;
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartYRef.current === null || isRefreshing) return;
    const delta = e.touches[0].clientY - touchStartYRef.current;
    if (delta > 0) {
      setPullOffset(Math.min(72, Math.round(delta * 0.45)));
    }
  };

  const handleTouchEnd = () => {
    if (pullOffset >= 44) {
      triggerPullRefresh();
    } else {
      setPullOffset(0);
    }
    touchStartYRef.current = null;
  };

  const handleScroll = () => {
    const el = containerRef.current;
    if (!el || el.clientHeight === 0) return;
    const idx = Math.round(el.scrollTop / el.clientHeight);
    if (idx !== activeIndex && idx >= 0 && idx < feedSlides.length) {
      setActiveIndex(idx);
      setVideoProgress(0);
    }
  };

  const scrollToIndex = (nextIdx: number) => {
    const el = containerRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(feedSlides.length - 1, nextIdx));
    el.scrollTo({ top: clamped * el.clientHeight, behavior: 'smooth' });
    setActiveIndex(clamped);
    setVideoProgress(0);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowDown' || e.key === 'j') {
        e.preventDefault();
        scrollToIndex(activeIndex + 1);
      } else if (e.key === 'ArrowUp' || e.key === 'k') {
        e.preventDefault();
        scrollToIndex(activeIndex - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, feedSlides.length]);

  const cyclePlaybackSpeed = () => {
    const speeds: (1 | 1.25 | 1.5 | 2)[] = [1, 1.25, 1.5, 2];
    const next = speeds[(speeds.indexOf(playbackSpeed) + 1) % speeds.length];
    triggerHaptic('tap', preferences.hapticsEnabled);
    setPlaybackSpeed(next);
    showMessage(formatT(t.feedSpeedLabel, { speed: next }));
  };

  const upNextPosts = useMemo(
    () =>
      feedSlides
        .slice(activeIndex + 1)
        .filter((sl): sl is { kind: 'video'; post: VideoPost } => sl.kind === 'video')
        .map((sl) => sl.post)
        .slice(0, 5),
    [feedSlides, activeIndex]
  );

  const resolveSoundId = (soundTitle: string) =>
    MUSIC_TRACKS.find((tr) => tr.title.toLowerCase() === soundTitle.toLowerCase())?.id ??
    MUSIC_TRACKS[0].id;

  const openShareModal = (post: VideoPost) => {
    triggerHaptic('button3d', preferences.hapticsEnabled);
    setShareTarget({
      kind: 'video',
      id: post.id,
      postId: post.id,
      title: `@${post.creatorUsername}: ${post.caption.slice(0, 64)}`,
      subtitle: `${post.hashtags.join(' ')} on AVYRA Nepal`,
      shareUrl: `https://AVYRA.np/video/${post.id}`,
    });
  };

  return (
    <div className="relative w-full h-full bg-[var(--bg-primary)] flex flex-col overflow-hidden pb-[calc(62px+env(safe-area-inset-bottom))] md:pb-0">
      <div className="relative flex-1 min-h-0 w-full bg-black md:bg-transparent flex items-center justify-center lg:gap-5 lg:px-4 overflow-hidden">
        <div className="relative w-full max-w-[460px] lg:max-w-[420px] xl:max-w-[460px] h-full bg-black md:my-2 md:h-[calc(100%-16px)] md:rounded-3xl md:border md:border-[var(--border-color)] overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.75)] shrink-0">
        {/* Pull-to-Refresh 3D Coin-Spin Indicator */}
        {(pullOffset > 6 || isRefreshing) && (
          <div
            className="absolute top-16 left-1/2 -translate-x-1/2 z-[var(--z-drawer)] flex items-center gap-2 px-3.5 py-1.5 rounded-full glass-3d border border-[#FFD166]/60 bg-black/80 text-white text-[11px] font-bold shadow-xl transition-transform"
            style={{ transform: `translate(-50%, ${Math.min(20, pullOffset * 0.25)}px)` }}
          >
            <AVYRAPlayLogo size={22} />
            <span>{isRefreshing ? t.feedRefreshing : t.feedReleaseHint}</span>
          </div>
        )}

        {/* Top Overlay Header (hidden when fullscreen PK Battle viewer card is centered) */}
        {!isPkSlideActive && (
        <div className="absolute top-0 inset-x-0 z-[var(--z-controls)] flex items-center justify-between gap-2 px-3 pt-[max(12px,env(safe-area-inset-top))] pb-4 bg-gradient-to-b from-black/32 via-black/10 to-transparent pointer-events-none">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap', preferences.hapticsEnabled);
              onNavigate({ name: 'LiveFeed' });
            }}
            className="pointer-events-auto inline-flex items-center gap-1.5 h-10 px-3 rounded-full lg-floating bg-black/45 text-white text-xs font-bold feed-text-shadow active:scale-95 transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <Radio size={14} className="text-[#F23868]" />
            <span>{t.live}</span>
            {liveActiveCount > 0 && (
              <span className="px-1.5 py-[1px] rounded-full bg-[#F23868] text-[10px] leading-none font-mono-num">
                {liveActiveCount}
              </span>
            )}
          </button>

          <div className="pointer-events-auto flex items-center gap-0.5 p-1 h-10 rounded-full feed-glass-pill">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap', preferences.hapticsEnabled);
                setFeedTab('forYou');
                setActiveIndex(0);
              }}
              className={`px-3 h-8 rounded-full text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                feedTab === 'forYou'
                  ? 'bg-gradient-to-r from-[#F23868] to-[#FF3B7F] text-white shadow-[0_0_14px_rgba(242,56,104,0.55)]'
                  : 'text-white/85 hover:text-white feed-text-shadow'
              }`}
            >
              {t.forYou}
            </button>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap', preferences.hapticsEnabled);
                setFeedTab('following');
                setActiveIndex(0);
              }}
              className={`px-3 h-8 rounded-full text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                feedTab === 'following'
                  ? 'bg-gradient-to-r from-[#F23868] to-[#FF3B7F] text-white shadow-[0_0_14px_rgba(242,56,104,0.55)]'
                  : 'text-white/85 hover:text-white feed-text-shadow'
              }`}
            >
              {t.following}
            </button>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={triggerPullRefresh}
              aria-label={t.feedAriaRefresh}
              title={t.feedTitleRefresh}
              className="hidden sm:flex w-10 h-10 rounded-full feed-glass-pill text-white items-center justify-center active:scale-95 transition-all cursor-pointer"
            >
              <RefreshCw size={14} className={isRefreshing ? 'animate-spin text-[#FFD166]' : ''} />
            </button>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap', preferences.hapticsEnabled);
                onNavigate({ name: 'Discover' });
              }}
              aria-label={t.feedAriaSearch}
              className="w-10 h-10 rounded-full feed-glass-pill text-white flex items-center justify-center active:scale-95 transition-all cursor-pointer"
            >
              <Search size={15} />
            </button>
            <button
              type="button"
              onClick={onOpenMoreMenu}
              aria-label={t.feedAriaQuickMenu}
              className="w-10 h-10 rounded-full feed-glass-pill text-white flex items-center justify-center active:scale-95 transition-all cursor-pointer"
            >
              <Menu size={15} />
            </button>
          </div>
        </div>
        )}

        {/* Quick Live PK Jump Cue when viewing a regular reel */}
        {!isPkSlideActive && firstPkSlideIndex >= 0 && (
          <button
            type="button"
            onClick={() => {
              triggerHaptic('tap', preferences.hapticsEnabled);
              scrollToIndex(firstPkSlideIndex);
            }}
            className="absolute top-[60px] left-1/2 -translate-x-1/2 z-[var(--z-fx-top)] inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-full feed-glass-pill border-[#F23868]/65 text-white text-[11px] font-bold feed-text-shadow whitespace-nowrap cursor-pointer active:scale-95 transition-all"
          >
            <Swords size={12} className="text-[#F23868] shrink-0" />
            <span className="truncate max-w-[235px]">
              {formatT(t.feedPkWatchJumpChip, {
                host: `@${activePkSessions[0].hostUsername}`,
                opponent: `@${activePkSessions[0].pkBattle?.opponentUsername ?? ''}`,
              })}
            </span>
          </button>
        )}

        {/* Offline Banner in Feed when disconnected */}
        {!isOnline && (
          <div className="absolute top-[60px] left-1/2 -translate-x-1/2 z-[var(--z-controls)] inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F59E0B]/95 text-[#090612] text-[10px] font-extrabold shadow-lg whitespace-nowrap">
            <WifiOff size={11} />
            <span>{t.offlineBanner}</span>
          </div>
        )}

        {/* Desktop Up/Down Prev/Next Controls */}
        {feedSlides.length > 1 && !isInitialLoading && (
          <div className="hidden md:flex flex-col gap-2 absolute left-3 top-1/2 -translate-y-1/2 z-[var(--z-controls)]">
            <button
              type="button"
              onClick={() => scrollToIndex(activeIndex - 1)}
              disabled={activeIndex === 0}
              aria-label={t.feedAriaPrev}
              className="w-9 h-9 rounded-full feed-glass-pill text-white flex items-center justify-center disabled:opacity-30 cursor-pointer"
            >
              <ChevronUp size={16} />
            </button>
            <button
              type="button"
              onClick={() => scrollToIndex(activeIndex + 1)}
              disabled={activeIndex >= feedSlides.length - 1}
              aria-label={t.feedAriaNext}
              className="w-9 h-9 rounded-full feed-glass-pill text-white flex items-center justify-center disabled:opacity-30 cursor-pointer"
            >
              <ChevronDown size={16} />
            </button>
          </div>
        )}

        {/* 3D Glass-Morphism Skeleton Loader */}
        {isInitialLoading ? (
          <div className="w-full h-full bg-[#090612] p-4 flex flex-col justify-between">
            <div className="pt-12 flex justify-between items-center">
              <div className="h-8 w-24 rounded-full skeleton-3d" />
              <div className="h-8 w-32 rounded-full skeleton-3d" />
            </div>
            <div className="my-auto mx-auto w-56 h-56 rounded-3xl skeleton-3d flex items-center justify-center">
              <AVYRAPlayLogo size={72} />
            </div>
            <div className="flex items-end justify-between pb-4 gap-4">
              <div className="flex-1 space-y-2.5">
                <div className="h-5 w-36 rounded-full skeleton-3d" />
                <div className="h-4 w-56 rounded-full skeleton-3d" />
                <div className="h-8 w-44 rounded-full skeleton-3d" />
              </div>
              <div className="flex flex-col gap-3">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="w-11 h-11 rounded-full skeleton-3d" />
                ))}
              </div>
            </div>
          </div>
        ) : feedSlides.length === 0 ? (
          <div className="w-full h-full flex items-center justify-center p-6 bg-[var(--bg-primary)]">
            <AVYRAEmptyState
              title={feedPersonalization.notInterestedPostIds.length > 0 ? t.feedRestoreHidden : t.feedNoFollowingTitle}
              subtitle={t.feedNoFollowingDesc}
              actionLabel={
                feedPersonalization.notInterestedPostIds.length > 0
                  ? t.feedRestoreHidden
                  : t.feedBrowseForYou
              }
              onAction={() => {
                if (feedPersonalization.notInterestedPostIds.length > 0) {
                  restoreHiddenPosts();
                } else {
                  setFeedTab('forYou');
                }
              }}
            />
          </div>
        ) : (
          <div
            ref={containerRef}
            onScroll={handleScroll}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            className="w-full h-full overflow-y-scroll snap-y snap-mandatory no-scrollbar"
          >
            {feedSlides.map((slide, idx) => {
              const isActive = idx === activeIndex;
              if (slide.kind === 'pk') {
                const liveSession = slide.session;
                return (
                  <ShortFeedPkBattleCard
                    key={`pk-slide-${liveSession.id}`}
                    session={liveSession}
                    isActive={isActive}
                    creatorsById={creatorsById}
                    supporters={getSupporters(liveSession.id)}
                    soundEnabled={preferences.soundEffectsEnabled}
                    onDismiss={() => {
                      triggerHaptic('tap', preferences.hapticsEnabled);
                      setDismissedPkIds((prev) =>
                        prev.includes(liveSession.id) ? prev : [...prev, liveSession.id]
                      );
                    }}
                    onEnterLiveRoom={(sessionId) => {
                      triggerHaptic('button3d', preferences.hapticsEnabled);
                      onNavigate({ name: 'LiveRoom', sessionId });
                    }}
                    onOpenCreator={(creatorId) => {
                      if (creatorId === MY_USER_ID) {
                        onNavigate({ name: 'Profile' });
                      } else {
                        onNavigate({ name: 'UserProfile', creatorId });
                      }
                    }}
                    onToggleFollow={(creatorId) => {
                      triggerHaptic('button3d', preferences.hapticsEnabled);
                      toggleFollow(creatorId);
                    }}
                    onOpenGiftSheet={(targetSession, side) => {
                      triggerNepaliFolkHaptic('gift_send', preferences.hapticsEnabled);
                      setPkGiftTarget({ session: targetSession, side });
                    }}
                    onCheerSide={(targetSession, side) => {
                      triggerHaptic('tap', preferences.hapticsEnabled);
                      boostPkScore(targetSession.id, side, 1);
                    }}
                    onShareBattle={(targetSession) => {
                      triggerHaptic('button3d', preferences.hapticsEnabled);
                      setShareTarget({
                        kind: 'live',
                        id: targetSession.id,
                        title: targetSession.title,
                        subtitle: `@${targetSession.hostUsername} vs @${targetSession.pkBattle?.opponentUsername ?? ''}`,
                        shareUrl: `https://AVYRA.np/live/${targetSession.id}`,
                      });
                    }}
                  />
                );
              }

              const post = slide.post;
              const creator = creatorsById[post.creatorId];
              const isMe = post.creatorId === MY_USER_ID;
              const isFollowing = creator?.isFollowing ?? false;
              const isExpanded = Boolean(expandedCaptions[post.id]);

              const duetMeta = duetMetaByPostId[post.id];
              const carouselMeta = carouselMetaByPostId[post.id];
              const slideIdx = carouselIndices[post.id] ?? 0;

              return (
                <div
                  key={post.id}
                  className="relative w-full h-full snap-start shrink-0 overflow-hidden"
                >
                  {carouselMeta && carouselMeta.slides.length > 0 ? (
                    <div
                      onClick={() =>
                        setCarouselIndices((prev) => ({
                          ...prev,
                          [post.id]: (slideIdx + 1) % carouselMeta.slides.length,
                        }))
                      }
                      className="relative w-full h-full bg-black cursor-pointer"
                    >
                      <img
                        src={carouselMeta.slides[slideIdx % carouselMeta.slides.length]?.imageUrl}
                        alt={post.caption}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-[64px] inset-x-4 z-[var(--z-fx)] flex items-center gap-1">
                        {carouselMeta.slides.map((sl, sIdx) => (
                          <span
                            key={sl.id}
                            className={`h-1 flex-1 rounded-full ${
                              sIdx === slideIdx % carouselMeta.slides.length
                                ? 'bg-[#25F4EE]'
                                : 'bg-white/30'
                            }`}
                          />
                        ))}
                      </div>
                      {carouselMeta.slides[slideIdx % carouselMeta.slides.length]?.caption && (
                        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[var(--z-fx)] px-4 py-2 rounded-2xl feed-glass-surface text-white text-sm font-bold text-center max-w-[82%] feed-text-shadow">
                          {carouselMeta.slides[slideIdx % carouselMeta.slides.length].caption}
                        </div>
                      )}
                    </div>
                  ) : (
                    <AVYRAVideoPlayer
                      videoUri={post.videoUri}
                      genreKey={post.genreKey}
                      isActive={isActive}
                      isMuted={isMuted}
                      onToggleMute={() => setIsMuted((m) => !m)}
                      onDoubleTapLike={() => {
                        triggerHaptic('button3d', preferences.hapticsEnabled);
                        if (!post.isLiked) toggleLike(post.id);
                      }}
                      onProgress={isActive ? setVideoProgress : undefined}
                      autoAdvance={autoAdvance && idx < feedSlides.length - 1}
                      onEnded={() => {
                        if (autoAdvance && idx < feedSlides.length - 1) {
                          scrollToIndex(idx + 1);
                        }
                      }}
                      playbackRate={post.speed ?? playbackSpeed}
                      onCycleSpeed={cyclePlaybackSpeed}
                      unmuteHint={t.feedTapUnmute}
                      filterPreset={post.filterPreset}
                      textOverlay={post.textOverlay}
                      trimStartSec={post.trimStartSec}
                      trimEndSec={post.trimEndSec}
                      muteClassName="top-[64px] left-3"
                    />
                  )}
                  {duetMeta && (
                    <div className="absolute top-[64px] right-3 z-[var(--z-fx)] px-2.5 py-1 rounded-full feed-glass-pill border-[#B388FF]/55 text-[#E9D5FF] text-[10px] font-bold feed-text-shadow">
                      {t.duetModeLabel} · @{duetMeta.sourceCreatorUsername}
                    </div>
                  )}

                  {/* Bottom Contrast Scrim for Crisp Metadata Without Blackening Video */}
                  <div className="absolute inset-x-0 bottom-0 h-44 pointer-events-none bg-gradient-to-t from-black/48 via-black/14 to-transparent z-[var(--z-scrim)]" />

                  {/* Right Action Rail (44px ergonomic hit targets) */}
                  <div className="absolute right-2.5 bottom-5 z-[var(--z-controls)] flex flex-col items-center gap-3">
                    <div className="relative mb-1">
                      <CreatorAvatar
                        displayName={post.creatorDisplayName}
                        size={44}
                        isLive={creator?.isLiveNow}
                        onClick={() =>
                          isMe
                            ? onNavigate({ name: 'Profile' })
                            : onNavigate({ name: 'UserProfile', creatorId: post.creatorId })
                        }
                      />
                      {!isMe && !isFollowing && (
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('button3d', preferences.hapticsEnabled);
                            toggleFollow(post.creatorId);
                          }}
                          aria-label={formatT(t.feedAriaFollowCreator, {
                            name: post.creatorDisplayName,
                          })}
                          className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-[#F23868] text-white flex items-center justify-center border border-black shadow cursor-pointer active:scale-90 transition-transform"
                        >
                          <Plus size={12} strokeWidth={3} />
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('button3d', preferences.hapticsEnabled);
                        toggleLike(post.id);
                      }}
                      className="flex flex-col items-center gap-0.5 text-white cursor-pointer group active:scale-90 transition-transform"
                    >
                      <div className="w-11 h-11 rounded-full feed-glass-pill flex items-center justify-center group-hover:scale-105 transition-transform">
                        <Heart
                          size={21}
                          className={post.isLiked ? 'text-[#F23868]' : 'text-white'}
                          fill={post.isLiked ? '#F23868' : 'none'}
                        />
                      </div>
                      <span className="font-mono-num text-[11px] font-bold leading-tight feed-text-shadow">
                        {formatCompactCount(post.likesCount)}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('tap', preferences.hapticsEnabled);
                        setCommentsPost(post);
                      }}
                      className="flex flex-col items-center gap-0.5 text-white cursor-pointer group active:scale-90 transition-transform"
                    >
                      <div className="w-11 h-11 rounded-full feed-glass-pill flex items-center justify-center group-hover:scale-105 transition-transform">
                        <MessageCircle size={20} />
                      </div>
                      <span className="font-mono-num text-[11px] font-bold leading-tight feed-text-shadow">
                        {formatCompactCount(post.commentsCount)}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('button3d', preferences.hapticsEnabled);
                        toggleSave(post.id);
                      }}
                      className="flex flex-col items-center gap-0.5 text-white cursor-pointer group active:scale-90 transition-transform"
                    >
                      <div className="w-11 h-11 rounded-full feed-glass-pill flex items-center justify-center group-hover:scale-105 transition-transform">
                        <Bookmark
                          size={20}
                          className={post.isSaved ? 'text-[#FFD166]' : 'text-white'}
                          fill={post.isSaved ? '#FFD166' : 'none'}
                        />
                      </div>
                      <span className="font-mono-num text-[11px] font-bold leading-tight feed-text-shadow">
                        {formatCompactCount(post.savesCount)}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        triggerNepaliFolkHaptic('gift_send', preferences.hapticsEnabled);
                        setGiftPost(post);
                      }}
                      className="flex flex-col items-center gap-0.5 text-white cursor-pointer group active:scale-90 transition-transform"
                    >
                      <div className="w-11 h-11 rounded-full lg-crystal bg-gradient-to-br from-[#F23868]/80 to-[#9B5DE5]/80 border border-[#FFD166]/75 flex items-center justify-center group-hover:scale-105 transition-transform tilt-badge-3d shadow-[0_8px_22px_rgba(242,56,104,0.45)]">
                        <Gift size={19} className="text-[#FFD166]" />
                      </div>
                      <span className="text-[10px] font-bold leading-tight feed-text-shadow">{t.feedSendGift}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => openShareModal(post)}
                      aria-label={t.feedShare}
                      className="flex flex-col items-center gap-0.5 text-white cursor-pointer group active:scale-90 transition-transform"
                    >
                      <div className="w-11 h-11 rounded-full feed-glass-pill border-white/25 flex items-center justify-center group-hover:scale-105 transition-transform">
                        <Share2 size={19} className="text-[#25F4EE]" />
                      </div>
                      <span className="font-mono-num text-[11px] font-bold leading-tight feed-text-shadow">
                        {formatCompactCount(post.sharesCount)}
                      </span>
                    </button>

                    {/* Spinning Sound Disc */}
                    <button
                      type="button"
                      onClick={() =>
                        onNavigate({ name: 'SoundDetail', soundId: resolveSoundId(post.soundTitle) })
                      }
                      aria-label={post.soundTitle}
                      className="w-10 h-10 rounded-full feed-glass-pill border-2 border-white/30 flex items-center justify-center cursor-pointer"
                    >
                      <Disc3 size={18} className="text-[#25F4EE] animate-spin-slow" />
                    </button>
                  </div>

                  {/* Bottom-Left Clean Creator, Caption, Hashtags & Sound Controls */}
                  <div className="absolute left-3.5 right-[72px] bottom-5 z-[var(--z-controls)] space-y-2 text-white">
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() =>
                          isMe
                            ? onNavigate({ name: 'Profile' })
                            : onNavigate({ name: 'UserProfile', creatorId: post.creatorId })
                        }
                        className="inline-flex items-center gap-1 font-display font-bold text-[15px] hover:underline cursor-pointer feed-text-shadow"
                      >
                        <span>@{post.creatorUsername}</span>
                        {post.creatorVerified && <VerifiedBadge size={13} />}
                      </button>
                      {!isMe && !isFollowing && (
                        <button
                          type="button"
                          onClick={() => toggleFollow(post.creatorId)}
                          className="min-h-[28px] px-2.5 py-0.5 rounded-full bg-[#F23868]/90 hover:bg-[#ff4575] backdrop-blur-sm text-white text-[11px] font-bold shadow cursor-pointer"
                        >
                          {t.follow}
                        </button>
                      )}
                      {isMe && (
                        <button
                          type="button"
                          onClick={() => onNavigate({ name: 'Create', editPostId: post.id })}
                          className="inline-flex items-center gap-1 min-h-[28px] px-2.5 py-0.5 rounded-full bg-[#25F4EE]/18 backdrop-blur-md border border-[#25F4EE]/50 text-[#25F4EE] text-[11px] font-bold cursor-pointer"
                        >
                          <Edit3 size={11} /> {t.editVideoBtn}
                        </button>
                      )}
                      {creator?.isLiveNow && <LivePulseBadge label={t.live} />}
                      {post.isTemporary && (
                        <span className="inline-flex items-center gap-1 text-[#FFD166] text-[11px] font-bold feed-text-shadow">
                          <Clock size={11} /> {t.feed24hTemp}
                        </span>
                      )}
                    </div>

                    <p
                      onClick={() =>
                        setExpandedCaptions((prev) => ({
                          ...prev,
                          [post.id]: !isExpanded,
                        }))
                      }
                      className={`text-[13px] leading-snug text-white feed-text-shadow cursor-pointer ${
                        isExpanded ? '' : 'line-clamp-2'
                      }`}
                    >
                      {post.caption}
                    </p>

                    {post.hashtags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {post.hashtags.slice(0, 4).map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => onNavigate({ name: 'HashtagDetail', tag })}
                            className="text-xs font-bold text-[#25F4EE] hover:underline cursor-pointer feed-text-shadow"
                          >
                            {tag}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="flex items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate({ name: 'SoundDetail', soundId: resolveSoundId(post.soundTitle) })
                        }
                        className="flex-1 min-w-0 inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-1.5 rounded-full feed-glass-pill text-xs text-white feed-text-shadow hover:border-[#25F4EE] transition-colors cursor-pointer"
                      >
                        <Music size={13} className="text-[#25F4EE] shrink-0" />
                        <span className="truncate">
                          {post.soundTitle} — {post.soundArtist}
                        </span>
                      </button>

                      {(() => {
                        const isFemale = creator?.gender === 'female';
                        const quickGift = isFemale
                          ? GIFT_CATALOG.find((g) => g.id === 'g_rose') ?? GIFT_CATALOG[0]
                          : GIFT_CATALOG.find((g) => g.id === 'g_momo') ?? GIFT_CATALOG[0];
                        return (
                          <button
                            type="button"
                            onClick={() => {
                              triggerNepaliFolkHaptic('gift_quick', preferences.hapticsEnabled);
                              void sendGift({
                                gift: quickGift,
                                recipientName: post.creatorDisplayName,
                                recipientUsername: post.creatorUsername,
                                recipientGender: creator?.gender,
                                quantity: 1,
                              });
                            }}
                            title={formatT(t.feedAriaQuickSend, {
                              gift: `${quickGift.name} (${quickGift.coinCost} ${t.coins})`,
                            })}
                            className="shrink-0 inline-flex items-center gap-1 min-h-[40px] px-3.5 py-1.5 rounded-full feed-glass-pill-gold text-xs font-bold text-[#FFD166] feed-text-shadow active:scale-95 transition-all cursor-pointer"
                          >
                            <span>{quickGift.emoji}</span>
                            <span className="font-mono-num">{quickGift.coinCost}🪙</span>
                          </button>
                        );
                      })()}

                      <button
                        type="button"
                        onClick={() => setActionsPost(post)}
                        aria-label="Video actions"
                        className="shrink-0 w-10 h-10 rounded-full feed-glass-pill flex items-center justify-center text-white/95 hover:text-[#25F4EE] active:scale-95 transition-all cursor-pointer"
                      >
                        <MoreHorizontal size={15} />
                      </button>
                    </div>
                  </div>

                  {/* Smooth Live Video Progress Bar */}
                  {isActive && (
                    <div className="absolute bottom-0 inset-x-0 h-[3px] bg-white/15 z-[var(--z-controls)] pointer-events-none">
                      <div
                        className="h-full bg-gradient-to-r from-[#F23868] via-[#FF7B54] to-[#25F4EE] transition-all duration-150"
                        style={{ width: `${videoProgress}%` }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Clean Desktop Up Next Queue Rail */}
      <aside
        aria-label={t.feedUpNextTab}
        className="hidden lg:flex flex-col w-[320px] xl:w-[350px] max-h-[calc(100%-16px)] shrink-0 rounded-3xl lg-primary p-4 space-y-3 overflow-y-auto no-scrollbar"
      >
        <div className="flex items-center justify-between gap-2 pb-1 border-b border-[var(--border-color)]">
          <div className="flex items-center gap-2 min-w-0">
            <ListVideo size={16} className="text-[#25F4EE] shrink-0" />
            <h2 className="font-display text-sm font-extrabold text-[var(--text-primary)] truncate">
              {t.feedUpNextTab}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setAutoAdvance((v) => !v)}
            className={`inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              autoAdvance
                ? 'bg-[#25F4EE] text-[#090612]'
                : 'bg-[var(--bg-primary)] border border-[var(--border-color)] text-[var(--text-secondary)]'
            }`}
          >
            <FastForward size={12} />
            {autoAdvance ? t.feedAutoNextOn : t.feedAutoNextOff}
          </button>
        </div>

        <div className="space-y-2.5">
          {firstPkSlideIndex >= 0 && !isPkSlideActive && activePkSessions[0] && (
            <button
              type="button"
              onClick={() => scrollToIndex(firstPkSlideIndex)}
              className="w-full p-2.5 rounded-2xl bg-gradient-to-r from-[#F23868]/15 to-[#25F4EE]/15 border border-[#F23868]/45 hover:border-[#F23868] flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
            >
              <div className="min-w-0">
                <div className="text-[11px] font-extrabold text-[#F23868] flex items-center gap-1">
                  <Swords size={12} />
                  <span>{t.pkLiveTag}</span>
                </div>
                <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                  {activePkSessions[0].title}
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-[#F23868] text-white text-[10px] font-extrabold shrink-0">
                {t.feedPkEnterLiveBtn.split(' ')[0]}
              </span>
            </button>
          )}
          {upNextPosts.length === 0 ? (
            <div className="p-5 rounded-2xl AVYRA-surface-2 text-center space-y-2">
              <p className="text-xs text-[var(--text-secondary)]">{t.feedUpNextEmpty}</p>
              {feedSlides.length > 1 && (
                <button
                  type="button"
                  onClick={() => scrollToIndex(0)}
                  className="min-h-[40px] px-4 py-2 rounded-full bg-[var(--accent)] text-white text-xs font-bold cursor-pointer"
                >
                  {t.feedBrowseForYou}
                </button>
              )}
            </div>
          ) : (
            upNextPosts.map((nextPost) => {
              const targetIdx = feedSlides.findIndex(
                (sl) => sl.kind === 'video' && sl.post.id === nextPost.id
              );
              return (
                <button
                  key={nextPost.id}
                  type="button"
                  onClick={() => scrollToIndex(Math.max(0, targetIdx))}
                  className="w-full p-2.5 rounded-2xl AVYRA-surface-2 hover:border-[#25F4EE]/60 flex items-center gap-3 text-left cursor-pointer transition-colors group"
                >
                  <div className="relative w-14 h-20 rounded-xl overflow-hidden bg-black shrink-0 border border-[var(--border-color)]">
                    <img
                      src={getGenreCoverUrl(nextPost.genreKey)}
                      alt={nextPost.caption}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                    <span className="absolute bottom-1 right-1 px-1 py-0.2 rounded bg-black/75 text-[9px] font-mono-num font-bold text-white">
                      {nextPost.durationSec}s
                    </span>
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="text-xs font-bold text-[var(--text-primary)] line-clamp-2 leading-snug">
                      {nextPost.caption}
                    </div>
                    <div className="text-[11px] text-[var(--text-secondary)] truncate">
                      @{nextPost.creatorUsername} · {nextPost.soundTitle}
                    </div>
                  </div>
                  <span className="w-8 h-8 rounded-full bg-[var(--bg-primary)] border border-[var(--border-color)] group-hover:border-[#25F4EE] flex items-center justify-center text-[#25F4EE] shrink-0">
                    <Play size={12} fill="currentColor" />
                  </span>
                </button>
              );
            })
          )}
          <button
            type="button"
            onClick={() => onNavigate({ name: 'Discover' })}
            className="w-full min-h-[40px] py-2 rounded-xl bg-[var(--surface-2)] border border-[var(--border-color)] hover:border-[#25F4EE] text-xs font-bold text-[#25F4EE] cursor-pointer transition-colors flex items-center justify-center gap-1.5"
          >
            <Search size={13} />
            {t.discover}
          </button>
        </div>
      </aside>
      </div>

      {/* Sheets */}
      <CommentsBottomSheet post={commentsPost} onClose={() => setCommentsPost(null)} />
      <SendCoinsBottomSheet
        open={Boolean(giftPost || pkGiftTarget)}
        recipientName={
          pkGiftTarget
            ? pkGiftTarget.side === 'host'
              ? pkGiftTarget.session.hostName
              : (pkGiftTarget.session.pkBattle?.opponentName ?? pkGiftTarget.session.hostName)
            : (giftPost?.creatorDisplayName ?? '')
        }
        recipientUsername={
          pkGiftTarget
            ? pkGiftTarget.side === 'host'
              ? pkGiftTarget.session.hostUsername
              : (pkGiftTarget.session.pkBattle?.opponentUsername ??
                pkGiftTarget.session.hostUsername)
            : (giftPost?.creatorUsername ?? '')
        }
        recipientGender={
          pkGiftTarget
            ? creatorsById[
                pkGiftTarget.side === 'host'
                  ? pkGiftTarget.session.hostId
                  : (pkGiftTarget.session.pkBattle?.opponentId ?? pkGiftTarget.session.hostId)
              ]?.gender
            : giftPost
              ? creatorsById[giftPost.creatorId]?.gender
              : undefined
        }
        liveSessionId={pkGiftTarget?.session.id}
        pkSide={pkGiftTarget?.side}
        defaultTier={pkGiftTarget ? 'live_premium' : 'short_feed'}
        onClose={() => {
          setGiftPost(null);
          setPkGiftTarget(null);
        }}
        onNavigateWallet={() => onNavigate({ name: 'Wallet' })}
      />
      <ShareSheetModal target={shareTarget} onClose={() => setShareTarget(null)} />
      <ReportBottomSheet
        open={Boolean(reportTarget)}
        targetLabel={reportTarget ?? ''}
        postId={reportTargetPostId ?? undefined}
        onClose={() => {
          setReportTarget(null);
          setReportTargetPostId(null);
        }}
      />

      {/* Video Options Sheet (Playlist, Why Seeing This, Manage Topics, Report, Not Interested) */}
      {actionsPost && (
        <div
          className="fixed inset-0 z-[var(--z-modal-sheet)] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-md p-0 sm:p-4"
          onClick={() => setActionsPost(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl lg-frosted p-4 space-y-2 gift-pop-3d"
          >
            <div className="text-xs font-extrabold text-[var(--text-secondary)] px-2 pb-1 truncate">
              @{actionsPost.creatorUsername} · {actionsPost.caption}
            </div>

            <button
              type="button"
              onClick={() => {
                const target = actionsPost;
                setActionsPost(null);
                setPlaylistPost(target);
              }}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl lg-floating text-xs font-bold text-[var(--text-primary)] cursor-pointer"
            >
              <ListVideo size={15} className="text-[#25F4EE]" /> {t.playlistsAddBtn}
            </button>

            <button
              type="button"
              onClick={() => {
                const target = actionsPost;
                setActionsPost(null);
                setWhyPost(target);
              }}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl lg-floating text-xs font-bold text-[var(--text-primary)] cursor-pointer"
            >
              <Info size={15} className="text-[#FFD166]" /> {t.feedWhySeeingThis}
            </button>

            <button
              type="button"
              onClick={() => {
                setActionsPost(null);
                setShowManageTopics(true);
              }}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl lg-floating text-xs font-bold text-[var(--text-primary)] cursor-pointer"
            >
              <Sliders size={15} className="text-[#25F4EE]" /> {t.feedManageTopicsTitle}
            </button>

            <button
              type="button"
              onClick={() => {
                const target = actionsPost;
                setActionsPost(null);
                setReportTarget(`@${target.creatorUsername}`);
                setReportTargetPostId(target.id);
              }}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl lg-floating text-xs font-bold text-[var(--text-primary)] cursor-pointer"
            >
              <Flag size={15} className="text-[#F59E0B]" /> {t.feedAriaReport}
            </button>

            <button
              type="button"
              onClick={() => {
                markNotInterested(actionsPost.id);
                showMessage('We will show fewer clips like this');
                setActionsPost(null);
              }}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-[#EF4444]/12 border border-[#EF4444]/35 text-[#EF4444] text-xs font-bold cursor-pointer"
            >
              <EyeOff size={15} /> {t.feedNotInterested}
            </button>
          </div>
        </div>
      )}

      <AddToPlaylistModal post={playlistPost} onClose={() => setPlaylistPost(null)} />
      <WhySeeingThisModal
        post={whyPost}
        onClose={() => setWhyPost(null)}
        onOpenManage={() => setShowManageTopics(true)}
      />
      <FeedPersonalizationModal
        open={showManageTopics}
        onClose={() => setShowManageTopics(false)}
      />
    </div>
  );
};

