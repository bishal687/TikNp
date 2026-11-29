import { useState, useEffect, useRef, useCallback, type WheelEvent as ReactWheelEvent } from "react";
import { useNavigate, Link } from "react-router-dom";
import { api } from "../services/api";
import {
  LikeIcon, CommentIcon, BookmarkIcon, ShareIcon, VolumeIcon, MuteIcon, PauseIcon,
  MusicIcon, VerifiedIcon, PlayIcon, ChevronUpIcon, ChevronDownIcon, GiftIcon, SearchIcon, MoreIcon, FollowIcon,
} from "../components/icons";
import { SendCoinsSheet } from "../features/feed/SendCoinsSheet";
import { CommentsSheet } from "../features/feed/CommentsSheet";
import { useAuth } from "../contexts/AuthContext";
import { useAuthModal } from "../contexts/AuthModalContext";
import { useGuest } from "../contexts/GuestContext";
import { useRequireAuth } from "../hooks/useRequireAuth";
import { useOptimisticAction } from "../hooks/useOptimisticAction";
import { Button } from "../components/ui";
import { FeedTabBar } from "../components/FeedTabBar";
import { FeedPicker } from "../components/FeedPicker";
import { normalizePost, dedupeById, type FollowingPost } from "../lib/feed-utils";
import { useFeedTracking } from "../features/feed/useFeedTracking";
import { useLiveSessions } from "../features/live/hooks/useLiveSessions";
import { liveApi } from "../features/live/api/liveApi";
import { LiveFeedCard } from "../features/live/pages/LiveDiscoveryPage";
import type { LiveSession } from "../features/live/types/live.types";

type FeedMode = "following" | "forYou";

function formatPublishedAge(value?: string | null) {
  if (!value) return null;
  const input = value.trim();
  if (!input) return null;
  if (/^now$/i.test(input)) return "now";

  const relative = input.match(/^(\d+)\s*(mo|s|m|h|d|w|y)(?:\s*ago)?$/i);
  if (relative) return `${relative[1]}${relative[2].toLowerCase()} ago`;

  const publishedAt = Date.parse(input);
  if (!Number.isFinite(publishedAt)) return null;
  const difference = (Date.now() - publishedAt) / 1000;
  if (Math.abs(difference) < 10) return "now";

  const units: Array<[number, string]> = [
    [31_536_000, "y"],
    [2_592_000, "mo"],
    [604_800, "w"],
    [86_400, "d"],
    [3_600, "h"],
    [60, "m"],
    [1, "s"],
  ];
  const future = difference < 0;
  const seconds = Math.abs(difference);
  const [unitSeconds, unit] = units.find(([size]) => seconds >= size) ?? units[units.length - 1];
  const amount = future ? Math.ceil(seconds / unitSeconds) : Math.floor(seconds / unitSeconds);
  return future ? `in ${amount}${unit}` : `${amount}${unit} ago`;
}

interface FeedHeaderProps {
  activeFeed: FeedMode;
  liveMode: boolean;
  onFollowing: () => void;
  onForYou: () => void;
  onLive: () => void;
  onFriends: () => void;
  onSearch: () => void;
  onMenu: () => void;
}

function FeedHeader({ activeFeed, liveMode, onFollowing, onForYou, onLive, onFriends, onSearch, onMenu }: FeedHeaderProps) {
  return (
    <header className="pointer-events-none absolute inset-x-0 top-0 z-40 flex h-[calc(var(--ds-safe-top)+72px)] items-center justify-between bg-gradient-to-b from-black/45 via-black/15 to-transparent px-3.5 pt-[var(--ds-safe-top)] md:px-5">
      <FeedPicker activeFeed={activeFeed} onForYou={onForYou} onFollowing={onFollowing} />

      <div className="feed-top-actions pointer-events-auto flex items-center md:hidden">
        <button
          type="button"
          onClick={onFriends}
          aria-label="Find friends"
          className="feed-top-action"
        >
          <FollowIcon size="sm" color="inherit" duotone={false} />
        </button>
        <span className="feed-top-action-divider" aria-hidden="true" />
        <button
          type="button"
          onClick={onMenu}
          aria-label="Open navigation menu"
          className="feed-top-action"
        >
          <MoreIcon size="sm" color="inherit" duotone={false} />
        </button>
      </div>

      <FeedTabBar
        activeFeed={activeFeed}
        liveMode={liveMode}
        wrapperClassName="pointer-events-auto absolute left-1/2 top-[calc(var(--ds-safe-top)+32px)] hidden -translate-x-1/2 -translate-y-1/2 items-center gap-3 sm:gap-6 md:flex"
        tabClassName="relative shrink-0 whitespace-nowrap rounded-full px-0.5 py-2 text-[14px] font-semibold transition-all duration-[var(--ds-motion-fast)] sm:text-[15px]"
        tabActiveClassName="font-bold text-white"
        tabInactiveClassName="text-white/60 hover:text-white"
        useTabRole
        onFollowing={onFollowing}
        onForYou={onForYou}
        onLive={onLive}
      />

      <button
        type="button"
        onClick={onSearch}
        aria-label="Search"
        className="pointer-events-auto ml-auto hidden h-10 w-10 place-items-center rounded-full text-white backdrop-blur-md transition-all duration-[var(--ds-motion-fast)] hover:bg-white/10 active:scale-95 md:grid"
      >
        <SearchIcon size="lg" duotone={false} strokeWidth={2.2} />
      </button>
    </header>
  );
}

export default function Feed({ initialFeed = "forYou" }: { initialFeed?: FeedMode }) {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { openAuthModal } = useAuthModal();
  const { recordVideoView } = useGuest();
  const { requireAuth } = useRequireAuth();
  const [activeFeed, setActiveFeed] = useState<FeedMode>(initialFeed);
  const [liveMode, setLiveMode] = useState(false);
  const [myLiveSession, setMyLiveSession] = useState<LiveSession | null>(null);
  const live = useLiveSessions({ status: "LIVE", limit: 24 });
  const liveSessions = live.sessions.filter((s: LiveSession) => (s.status || "").toUpperCase() === "LIVE");

  useEffect(() => {
    if (!isAuthenticated) { setMyLiveSession(null); return; }
    let cancelled = false;
    void liveApi.creatorMe().then(s => { if (!cancelled) setMyLiveSession(s) }).catch(() => { if (!cancelled) setMyLiveSession(null) });
    return () => { cancelled = true; };
  }, [isAuthenticated]);

  const openLive = useCallback(() => {
    const st = (myLiveSession?.status || "").toUpperCase();
    if (myLiveSession && ["LIVE", "PUBLISHING", "PREPARING", "INTERRUPTED", "CREATED"].includes(st)) {
      navigate(`/live/${encodeURIComponent(myLiveSession.id)}`);
      return;
    }
    setLiveMode(true);
  }, [myLiveSession, navigate]);
  const [postIndex, setPostIndex] = useState(0);
  const [imageIndex, setImageIndex] = useState(0);
  const [captionExpanded, setCaptionExpanded] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [videoFit, setVideoFit] = useState<"contain" | "cover">("contain");
  const [isPlaying, setIsPlaying] = useState(true);
  const [autoScroll, setAutoScroll] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [videoFailed, setVideoFailed] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [heartBursts, setHeartBursts] = useState<Array<{ key: number; x: number; y: number }>>([]);
  const lastVideoTapRef = useRef(0);
  const touchStartRef = useRef<{ x: number; y: number; t: number } | null>(null);
  const longPressTimerRef = useRef<number | null>(null);
  const suppressTapRef = useRef(false);
  const [feedMenu, setFeedMenu] = useState<{ x: number; y: number } | null>(null);
  const wheelLockRef = useRef(0);
  const [posts, setPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [videoBgColor, setVideoBgColor] = useState<string>("");
  const [shareCopied, setShareCopied] = useState(false);
  const [showCoinsSheet, setShowCoinsSheet] = useState(false);
  const [showCommentsSheet, setShowCommentsSheet] = useState(false);
  const closeCommentsSheet = useCallback(() => setShowCommentsSheet(false), []);

  // ---- Following-mode real-feed state ----
  const viewedPostsRef = useRef<Set<string>>(new Set());
  const likePendingRef = useRef<Set<string>>(new Set());
  const savePendingRef = useRef<Set<string>>(new Set());
  const followPendingRef = useRef<Set<string>>(new Set());
  const sharePendingRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    setActiveFeed(initialFeed);
    setLiveMode(false);
  }, [initialFeed]);

  useEffect(() => {
    if (!liveMode) return;
    void live.refresh({ status: "LIVE", limit: 24, offset: 0 });
    const id = window.setInterval(() => void live.refresh({ status: "LIVE", limit: 24, offset: 0 }), 30000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveMode]);

  useEffect(() => {
    setVideoFit("contain");
    setVideoFailed(false);
  }, [postIndex]);

  useEffect(() => {
    if (!showCommentsSheet) return;
    const video = videoRef.current;
    const resumeOnClose = !!video && !video.paused;
    video?.pause();
    return () => {
      if (resumeOnClose) void video?.play().catch(() => {});
    };
  }, [showCommentsSheet]);

  // Desktop keyboard + wheel navigation between posts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || (e.target as HTMLElement)?.isContentEditable) return;
      if (liveMode || showCommentsSheet) return;
      if (e.key === "ArrowDown" || e.key === "PageDown" || e.key === "j") {
        e.preventDefault();
        setPostIndex(i => Math.min(Math.max(posts.length - 1, 0), i + 1));
      } else if (e.key === "ArrowUp" || e.key === "PageUp" || e.key === "k") {
        e.preventDefault();
        setPostIndex(i => Math.max(0, i - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [posts.length, liveMode, showCommentsSheet]);

  const onFeedWheel = useCallback((e: ReactWheelEvent) => {
    const now = Date.now();
    if (now - wheelLockRef.current < 700 || Math.abs(e.deltaY) < 30) return;
    wheelLockRef.current = now;
    setPostIndex(i => e.deltaY > 0
      ? Math.min(Math.max(posts.length - 1, 0), i + 1)
      : Math.max(0, i - 1));
  }, [posts.length]);

  const followingCursorRef = useRef<string | null>(null);
  const followingHasMoreRef = useRef(false);
  const loadingMoreRef = useRef(false);

  const loadFollowingFeed = useCallback(async (cursor: string | null, reset: boolean) => {
    if (loadingMoreRef.current) return;
    loadingMoreRef.current = true;
    if (reset) {
      setFeedError(null);
      setPosts([]);
      setPostIndex(0);
      setLoading(true);
      followingCursorRef.current = null;
      followingHasMoreRef.current = false;
    }
    try {
      const qs = `/feed/following?limit=10${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`;
      const res: any = await api.get(qs);
      const items = res?.data?.items || res?.data || res?.items || [];
      const normalized = (Array.isArray(items) ? items : []).map(normalizePost);
      const pg = res?.data?.pagination || res?.pagination || {};
      followingCursorRef.current = pg.nextCursor ?? null;
      followingHasMoreRef.current = !!pg.hasMore;
      setPosts((prev: any[]) => (reset ? normalized : dedupeById(prev, normalized)));
    } catch {
      if (reset) setPosts([]);
      setFeedError('Could not load your following feed.');
    } finally {
      setLoading(false);
      loadingMoreRef.current = false;
    }
  }, []);

  // Infinite scroll: fetch next page when nearing the end
  useEffect(() => {
    if (activeFeed !== "following" || !isAuthenticated) return;
    if (postIndex >= posts.length - 3 && followingHasMoreRef.current && followingCursorRef.current && !loadingMoreRef.current) {
      void loadFollowingFeed(followingCursorRef.current, false);
    }
  }, [activeFeed, isAuthenticated, postIndex, posts.length, loadFollowingFeed]);

  useEffect(() => {
    if (activeFeed !== "following") return;
    if (!isAuthenticated) {
      setPosts([]);
      setFeedError(null);
      setLoading(false);
      return;
    }
    void loadFollowingFeed(null, true);
  }, [activeFeed, isAuthenticated, loadFollowingFeed]);

  const forYouLoadingRef = useRef(false);
  const feedSidRef = useRef<string>("");
  if (!feedSidRef.current) {
    try {
      let sid = localStorage.getItem("tiknp_feed_sid");
      if (!sid || !/^[A-Za-z0-9_-]{8,64}$/.test(sid)) {
        sid = crypto.randomUUID().replace(/-/g, "");
        localStorage.setItem("tiknp_feed_sid", sid);
      }
      feedSidRef.current = sid;
    } catch {
      feedSidRef.current = crypto.randomUUID().replace(/-/g, "");
    }
  }
  const forYouCursorRef = useRef<string | null>(null);
  const forYouHasMoreRef = useRef(false);
  const forYouGenerationRef = useRef(0);
  const [forYouEnded, setForYouEnded] = useState(false);
  const loadForYouFeed = useCallback(async (cursor: string | null, reset: boolean) => {
    if (forYouLoadingRef.current) return;
    forYouLoadingRef.current = true;
    const generation = reset ? ++forYouGenerationRef.current : forYouGenerationRef.current;
    if (reset) {
      setApiError(null);
      setPosts([]);
      setPostIndex(0);
      setLoading(true);
      forYouCursorRef.current = null;
      forYouHasMoreRef.current = false;
      setForYouEnded(false);
    }
    try {
      const qs = `/feed/for-you?limit=10&sid=${feedSidRef.current}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`;
      const res: any = await api.get(qs);
      if (generation !== forYouGenerationRef.current) return; // stale response guard
      const d = res?.data ?? res ?? {};
      const items = d?.items || [];
      const normalized = (Array.isArray(items) ? items : []).map(normalizePost);
      const restarted = !!d?.snapshotRestarted && !reset;
      forYouCursorRef.current = d?.nextCursor ?? null;
      forYouHasMoreRef.current = !!d?.hasMore;
      setForYouEnded(!d?.hasMore && normalized.length === 0);
      setPosts((prev: any[]) => {
        if (reset || restarted) return normalized; // explicit snapshot restart: replace, never mix
        return dedupeById(prev, normalized);
      });
    } catch {
      if (generation === forYouGenerationRef.current) {
        if (reset) setPosts([]);
        setApiError('Could not load the feed.');
      }
    } finally {
      if (generation === forYouGenerationRef.current) {
        setLoading(false);
        forYouLoadingRef.current = false;
      } else {
        forYouLoadingRef.current = false;
      }
    }
  }, []);

  // Infinite scroll for For You: fetch next ranked page near the end
  useEffect(() => {
    if (activeFeed !== "forYou") return;
    if (postIndex >= posts.length - 3 && forYouHasMoreRef.current && forYouCursorRef.current && !forYouLoadingRef.current) {
      void loadForYouFeed(forYouCursorRef.current, false);
    }
  }, [activeFeed, postIndex, posts.length, loadForYouFeed]);

  const currentPost = posts[postIndex] as FollowingPost | undefined;
  const post: FollowingPost | null = currentPost || null;
  const postTitle = post?.title?.trim() || post?.caption?.trim() || "";
  const postDescription = post?.title?.trim() && post?.caption?.trim() !== post.title.trim()
    ? post.caption?.trim() || ""
    : "";
  const hasLongCaption = Boolean(postTitle || postDescription || post?.hashtags?.length) && (
    `${postTitle} ${postDescription}`.length > 90 || (post?.hashtags?.length ?? 0) > 3
  );
  const publishedAge = formatPublishedAge(post?.publishedAt);
  const videoMedia = post?.media?.find(item => item.type === "video" && item.url);
  const imageMedia = (post?.media ?? []).filter(item => item.type === "image" && (item.url || item.thumbnailUrl));
  const videoMediaUrl = videoMedia?.url || post?.videoUrl || null;
  const isImagePost = !videoMediaUrl && imageMedia.length > 0;
  const activeImage = imageMedia[imageIndex] ?? imageMedia[0];
  const canChangeImages = isImagePost && imageMedia.length > 1;
  const feedTracking = useFeedTracking(post?.id ?? null, videoMedia?.duration ? Number(videoMedia.duration) : null);

  useEffect(() => {
    if (activeFeed !== "forYou") return;
    setFeedError(null);
    void loadForYouFeed(null, true);
  }, [activeFeed, isAuthenticated, loadForYouFeed]);

  useEffect(() => {
    setVideoFailed(false);
    setImageIndex(0);
    setCurrentTime(0);
    setIsPlaying(true);
    setCaptionExpanded(false);
    setShareCopied(false);
    setFeedError(null);
    if (!isAuthenticated) {
      recordVideoView();
    }
  }, [currentPost?.id, activeFeed, isAuthenticated, recordVideoView]);

  // Record a single real view per post per session (following mode)
  useEffect(() => {
    if (activeFeed !== "following" || !isAuthenticated || !currentPost) return;
    if (viewedPostsRef.current.has(currentPost.id)) return;
    const id = currentPost.id;
    void api.post(`/posts/${id}/view`, { postId: id }).catch(() => {});
    viewedPostsRef.current.add(id);
  }, [activeFeed, isAuthenticated, currentPost]);

  const videoUrl = isImagePost ? null : videoMediaUrl || "/assets/demo.mp4";
  const posterUrl = isImagePost
    ? activeImage?.thumbnailUrl || activeImage?.url || post?.thumbnail || post?.user?.avatar || null
    : videoMedia?.thumbnailUrl || post?.thumbnail || post?.user?.avatar || null;

  const formatCount = (n: number) => {
    if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
    if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
    return String(n);
  };

  const formatTime = (time: number) => {
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60).toString().padStart(2, "0");
    return `${minutes}:${seconds}`;
  };

  const progressPct = duration ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  const navigateToCreator = () => {
    if (!isAuthenticated) {
      openAuthModal("login", { message: "Please log in to view profiles." });
      return;
    }
    const username = post?.user?.username || post?.user?.name;
    if (username) navigate(`/profile/${username}`);
  };

  const togglePlayback = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) void video.play().catch(() => setIsPlaying(false));
    else video.pause();
  };

  const seekVideo = (value: number) => {
    const video = videoRef.current;
    if (!video || !Number.isFinite(video.duration)) return;
    video.currentTime = (value / 100) * video.duration;
    setCurrentTime(video.currentTime);
  };

  const cyclePlaybackRate = () => {
    const rates = [1, 1.5, 2, 0.75];
    const nextRate = rates[(rates.indexOf(playbackRate) + 1) % rates.length];
    setPlaybackRate(nextRate);
    if (videoRef.current) videoRef.current.playbackRate = nextRate;
  };

  const sampleVideoColor = useCallback(() => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    try {
      const size = 16;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(video, 0, 0, size, size);
      const { data } = ctx.getImageData(0, 0, size, size);
      let r = 0, g = 0, b = 0, count = 0;
      for (let i = 0; i < data.length; i += 4) {
        const pr = data[i], pg = data[i + 1], pb = data[i + 2], pa = data[i + 3];
        if (pa < 128) continue;
        if (pr < 10 && pg < 10 && pb < 10) continue;
        if (pr > 245 && pg > 245 && pb > 245) continue;
        r += pr; g += pg; b += pb; count++;
      }
      if (!count) return;
      r = Math.round(r / count);
      g = Math.round(g / count);
      b = Math.round(b / count);
      setVideoBgColor(`rgba(${r}, ${g}, ${b}, 0.35)`);
    } catch {
      // ignore tainted canvas / sampling errors
    }
  }, []);

  // ---- Shared feed interactions (real API, optimistic + rollback) ----
  const handleLike = useOptimisticAction({
    pendingRef: likePendingRef,
    pendingKey: (p) => p.id,
    action: "like this video",
    isAuthenticated,
    requireAuth,
    currentPost,
    setPosts,
    setFeedError,
    getWasState: (p) => ({ id: p.id, isLiked: p.isLiked, likes: p.likes }),
    patchOptimistic: (x, was) => ({ ...x, isLiked: !was.isLiked, likes: was.isLiked ? was.likes - 1 : was.likes + 1 }),
    request: (was) => was.isLiked
      ? api.delete(`/posts/${was.id}/like`)
      : api.post(`/posts/${was.id}/like`),
    handleResponse: (x, was, data) => ({ ...x, isLiked: data?.liked ?? !was.isLiked, likes: data?.likesCount ?? (was.isLiked ? was.likes - 1 : was.likes + 1) }),
    handleRollback: (x, was) => ({ ...x, isLiked: was.isLiked, likes: was.likes }),
    errorMessage: "Like failed",
  });

  const handleSave = useOptimisticAction({
    pendingRef: savePendingRef,
    pendingKey: (p) => p.id,
    action: "save this video",
    isAuthenticated,
    requireAuth,
    currentPost,
    setPosts,
    setFeedError,
    getWasState: (p) => ({ id: p.id, isSaved: p.isSaved, saves: p.saves }),
    patchOptimistic: (x, was) => ({ ...x, isSaved: !was.isSaved, saves: was.isSaved ? was.saves - 1 : was.saves + 1 }),
    request: (was) => was.isSaved
      ? api.delete(`/posts/${was.id}/save`)
      : api.post(`/posts/${was.id}/save`),
    handleResponse: (x, was, data) => ({ ...x, isSaved: data?.saved ?? !was.isSaved, saves: data?.saveCount ?? (was.isSaved ? was.saves - 1 : was.saves + 1) }),
    handleRollback: (x, was) => ({ ...x, isSaved: was.isSaved, saves: was.saves }),
    errorMessage: "Save failed",
  });

  const handleShare = useCallback(() => {
    const p = currentPost;
    if (!p) return;

    const shareUrl = `${window.location.origin}/watch/${encodeURIComponent(p.id)}`;
    void navigator.clipboard?.writeText(shareUrl).then(() => {
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 1500);
    }).catch(() => {});

    if (!isAuthenticated || sharePendingRef.current.has(p.id)) return;
    sharePendingRef.current.add(p.id);
    setPosts(prev => prev.map((x: any) => x.id === p.id ? { ...x, shares: x.shares + 1 } : x));
    void api.post(`/posts/${p.id}/share`, {}).then((res: any) => {
      const data = res?.data?.data ?? res?.data;
      const sharesCount = data?.shareCount;
      if (sharesCount !== undefined) {
        setPosts(prev => prev.map((x: any) => x.id === p.id ? { ...x, shares: sharesCount } : x));
      }
    }).catch((e: any) => {
      setPosts(prev => prev.map((x: any) => x.id === p.id ? { ...x, shares: Math.max(0, x.shares - 1) } : x));
      setFeedError(e?.message ?? "Share failed");
    }).finally(() => {
      sharePendingRef.current.delete(p.id);
    });
  }, [currentPost, isAuthenticated]);

  const handleFollow = useOptimisticAction({
    pendingRef: followPendingRef,
    pendingKey: (p) => p.creatorId,
    action: "follow this creator",
    isAuthenticated,
    requireAuth,
    currentPost,
    setPosts,
    setFeedError,
    getWasState: (p) => ({ id: p.creatorId, isFollowing: p.isFollowing }),
    patchOptimistic: (x, was) => ({ ...x, isFollowing: !was.isFollowing }),
    request: (was) => was.isFollowing
      ? api.delete(`/users/${was.id}/follow`)
      : api.post(`/users/${was.id}/follow`, {}),
    handleResponse: (x, was, data) => {
      const following = data?.status === "accepted" || data?.status === "pending" ? !was.isFollowing : was.isFollowing
      return { ...x, isFollowing: following }
    },
    handleRollback: (x, was) => ({ ...x, isFollowing: was.isFollowing }),
    errorMessage: "Follow failed",
  });

  const handleOpenComments = () => {
    if (!isAuthenticated) { requireAuth({ action: "view comments" }); return; }
    if (window.matchMedia("(max-width: 767px)").matches) {
      setShowCommentsSheet(true);
      return;
    }
    if (currentPost?.id) navigate(`/post/${currentPost.id}`);
  };

  // Unified derived interaction state
  const isFollowingMode = activeFeed === "following";
  const curLiked = currentPost?.isLiked ?? false;
  const curSaved = currentPost?.isSaved ?? false;
  const curFollowing = currentPost?.isFollowing ?? false;
  const curLikes = currentPost?.likes ?? 0;
  const curComments = currentPost?.comments ?? 0;
  const curSaves = currentPost?.saves ?? 0;
  const curShares = currentPost?.shares ?? 0;
  const curViews = currentPost?.views ?? 0;

  const onLike = handleLike;
  const onSave = handleSave;

  const handleVideoTap = useCallback((clientX: number, clientY: number, el: HTMLElement) => {
    const now = Date.now();
    if (now - lastVideoTapRef.current < 300) {
      if (!curLiked) handleLike();
      const rect = el.getBoundingClientRect();
      const key = now + Math.random();
      setHeartBursts(prev => [...prev.slice(-5), { key, x: clientX - rect.left, y: clientY - rect.top }]);
      window.setTimeout(() => setHeartBursts(prev => prev.filter(h => h.key !== key)), 1000);
    }
    lastVideoTapRef.current = now;
  }, [curLiked, handleLike]);
  const onFollow = handleFollow;
  const onShare = handleShare;

  const onSendCoins = () => {
    if (!isAuthenticated) { requireAuth({ action: "send coins to this creator" }); return; }
    if (!currentPost?.id) return;
    setShowCoinsSheet(true);
  };

  const handleCommentAdded = useCallback(() => {
    const postId = currentPost?.id;
    if (!postId) return;
    setPosts(previous => previous.map(item => item.id === postId
      ? { ...item, comments: Number(item.comments ?? 0) + 1 }
      : item));
  }, [currentPost?.id]);

  const actionRailBtn =
    "flex flex-col items-center gap-1 rounded-full px-2 py-1.5 transition-all duration-[var(--ds-motion-fast)] active:scale-90 " +
    "text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)] " +
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60";
  const actionRailBtnActive = "text-[#F23868]";
  const actionRailCount = "text-[11px] font-bold tabular-nums drop-shadow-[0_1px_3px_rgba(0,0,0,0.6)]";

  return (
    <div className="tt-feed-root relative h-full overflow-hidden bg-[var(--ds-bg)] max-md:bg-black">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_45%_at_50%_0%,rgba(var(--ds-accent-rgb),0.10),transparent_65%)] max-md:hidden" aria-hidden />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_45%_35%_at_80%_20%,rgba(var(--ds-accent-2-rgb),0.08),transparent_60%)] max-md:hidden" aria-hidden />
      <FeedHeader
        activeFeed={activeFeed}
        liveMode={liveMode}
        onFollowing={() => { setLiveMode(false); navigate("/following"); }}
        onForYou={() => { setLiveMode(false); navigate("/"); }}
        onLive={openLive}
        onFriends={() => navigate("/followers")}
        onSearch={() => navigate("/search")}
        onMenu={() => window.dispatchEvent(new Event("tiknp:open-mobile-menu"))}
      />
      <div className="relative mx-auto flex h-full w-full justify-center gap-4 sm:gap-6">
        {liveMode ? (
          <section className="relative flex h-full w-full min-w-0 flex-col items-center justify-center gap-4 max-md:p-0 md:flex-col md:items-center md:justify-center md:gap-4 md:p-4">
            <div className="relative h-full max-h-full w-full overflow-hidden rounded-[var(--ds-radius-xl)] border border-white/10 bg-[var(--ds-card)] shadow-[0_30px_80px_-20px_rgba(0,0,0,0.7),0_0_0_1px_rgba(255,255,255,0.04)] max-md:rounded-none max-md:border-0 max-md:shadow-none max-md:h-full max-md:max-h-full md:h-full md:max-h-full">
              {/* Live pager */}
              {liveSessions.length > 0 ? (
                <div className="h-full w-full snap-y snap-mandatory overflow-y-auto pb-[calc(var(--ds-mobile-nav-height,64px)+var(--ds-safe-bottom,0px))] [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {liveSessions.map((s: LiveSession) => (
                    <div key={s.id} className="h-full w-full snap-start">
                      <LiveFeedCard session={s} />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-3 px-6 text-center">
                  {live.loading ? (
                    <div className="h-8 w-8 animate-spin rounded-full border-2 border-white/20 border-t-[var(--ds-error)]" aria-label="Loading live streams" />
                  ) : (
                    <>
                      <p className="text-sm font-bold text-white">{live.error ? "Couldn't load live streams" : "No one is live right now"}</p>
                      <p className="text-xs text-white/55">{live.error ? "Pull to retry or check back soon." : "Be the first to go LIVE."}</p>
                      <button type="button" onClick={() => navigate("/live/studio")} className="mt-1 rounded-full px-5 py-2 text-xs font-extrabold text-white transition-all hover:scale-105" style={{background:'linear-gradient(135deg, #F23868, #FF5C9E 55%, #B388FF)', boxShadow:'0 0 20px rgba(242,56,104,0.6)'}}>Go LIVE</button>
                    </>
                  )}
                </div>
              )}
            </div>
          </section>
        ) : post ? (
          <>
            <section className="relative flex h-full w-full min-w-0 flex-col items-center justify-center gap-4 max-md:p-0 max-md:gap-2 md:flex-col md:items-center md:justify-center md:gap-4 md:p-4">
              <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-[130%] w-[130%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(var(--ds-accent-rgb),0.14),transparent_60%)] blur-3xl max-md:hidden" />
              <div className="relative h-full max-h-full w-full overflow-hidden rounded-[var(--ds-radius-xl)] border border-white/10 bg-[var(--ds-card)] shadow-[0_30px_80px_-20px_rgba(0,0,0,0.7),0_0_0_1px_rgba(255,255,255,0.04)] max-md:rounded-none max-md:border-0 max-md:shadow-none max-md:h-full max-md:max-h-full md:h-full md:max-h-full">
                {(apiError || feedError) && !loading && (
                  <div className="absolute left-3 right-3 top-[calc(var(--ds-safe-top)+70px)] z-30 rounded-[var(--ds-radius-md)] border border-white/15 bg-black/80 px-3 py-2 text-center text-xs font-medium text-white shadow-xl backdrop-blur-md">
                    {feedError || apiError}
                  </div>
                )}

                <div key={currentPost?.id ?? postIndex} className="tt-media-swap relative h-full w-full overflow-hidden bg-[var(--ds-media-bg)]">
                  <div
                    className="relative h-full w-full"
                    onTouchStart={(e) => {
                      const t = e.touches[0];
                      if (!t) return;
                      const target = e.target as HTMLElement;
                      if (target.closest("button, a, input, textarea, [role='button']")) return;
                      touchStartRef.current = { x: t.clientX, y: t.clientY, t: Date.now() };
                      suppressTapRef.current = false;
                      longPressTimerRef.current = window.setTimeout(() => {
                        suppressTapRef.current = true;
                        setFeedMenu({ x: t.clientX, y: t.clientY });
                      }, 450);
                    }}
                    onTouchMove={() => {
                      if (longPressTimerRef.current) { window.clearTimeout(longPressTimerRef.current); longPressTimerRef.current = null; }
                    }}
                    onTouchEnd={(e) => {
                      if (longPressTimerRef.current) { window.clearTimeout(longPressTimerRef.current); longPressTimerRef.current = null; }
                      const t = e.changedTouches[0];
                      const start = touchStartRef.current;
                      touchStartRef.current = null;
                      if (!t || !start) return;
                      const dx = start.x - t.clientX;
                      const dy = start.y - t.clientY;
                      if (canChangeImages && Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
                        e.preventDefault();
                        setImageIndex(index => dx > 0
                          ? Math.min(imageMedia.length - 1, index + 1)
                          : Math.max(0, index - 1));
                        return;
                      }
                      if (Math.abs(dy) > 60 && Math.abs(dy) > Math.abs(dx) * 1.5) {
                        setPostIndex(i => dy > 0
                          ? Math.min(Math.max(posts.length - 1, 0), i + 1)
                          : Math.max(0, i - 1));
                        return;
                      }
                      if (suppressTapRef.current) { suppressTapRef.current = false; return; }
                      handleVideoTap(t.clientX, t.clientY, e.currentTarget);
                    }}
                    onTouchCancel={() => {
                      if (longPressTimerRef.current) { window.clearTimeout(longPressTimerRef.current); longPressTimerRef.current = null; }
                      touchStartRef.current = null;
                    }}
                    onWheel={onFeedWheel}
                  >
                    <div className="pointer-events-none absolute inset-0 z-0" style={{ backgroundColor: videoBgColor }} aria-hidden />
                    {posterUrl && (
                      <img src={posterUrl} alt="" aria-hidden className="pointer-events-none absolute inset-0 z-0 h-full w-full scale-110 object-cover opacity-50 blur-2xl" />
                    )}
                    <div className="pointer-events-none absolute inset-0 z-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(0,0,0,0.55)_100%)]" aria-hidden />
                    {videoUrl && !videoFailed ? (
                      <video
                        ref={videoRef}
                        src={videoUrl}
                        poster={posterUrl || undefined}
                        autoPlay
                        loop
                        muted={isMuted}
                        playsInline
                        onLoadedMetadata={event => {
                          setDuration(event.currentTarget.duration || 0);
                          const v = event.currentTarget;
                          setVideoFit(v.videoHeight > v.videoWidth ? "cover" : "contain");
                        }}
                        onLoadedData={sampleVideoColor}
                        onSeeked={sampleVideoColor}
                        onTimeUpdate={event => { setCurrentTime(event.currentTarget.currentTime); feedTracking.reportProgress(event.currentTarget.currentTime); }}
                        onPlay={() => { setIsPlaying(true); feedTracking.reportPlayStart(); }}
                        onPause={() => { setIsPlaying(false); feedTracking.reportPause(videoRef.current?.currentTime ?? 0); }}
                        onEnded={() => feedTracking.reportComplete(videoRef.current?.currentTime ?? duration)}
                        onError={() => setVideoFailed(true)}
                        onDoubleClick={() => {
                          if (!curLiked) handleLike();
                        }}
                        className={`relative z-10 h-full w-full ${videoFit === "cover" ? "object-cover" : "object-contain"}`}
                      />
                    ) : (
                      <img
                        src={(isImagePost ? activeImage?.url || activeImage?.thumbnailUrl : posterUrl) || "https://i.pravatar.cc/100?img=47"}
                        alt={isImagePost ? post.caption || `Image ${imageIndex + 1} by ${post.user?.username || "creator"}` : post.caption || undefined}
                        onError={event => {
                          event.currentTarget.onerror = null;
                          event.currentTarget.src = post.user?.avatar || "https://i.pravatar.cc/100?img=47";
                        }}
                        className={`relative z-10 h-full w-full ${isImagePost || videoFit === "cover" ? "object-cover" : "object-contain"}`}
                      />
                    )}

                    {feedMenu && (
                      <div className="fixed inset-0 z-50" onClick={() => setFeedMenu(null)} onTouchStart={(e) => e.stopPropagation()}>
                        <div
                          className="fixed w-44 overflow-hidden rounded-2xl border border-white/10 bg-black/85 py-1.5 shadow-2xl backdrop-blur-xl"
                          style={{
                            left: Math.min(Math.max(feedMenu.x - 88, 12), window.innerWidth - 190),
                            top: Math.min(Math.max(feedMenu.y - 70, 90), window.innerHeight - 160),
                          }}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-[13px] font-semibold text-white/90 transition-colors hover:bg-white/10"
                            onClick={() => {
                              feedTracking.reportNotInterested();
                              setPostIndex(i => Math.min(Math.max(posts.length - 1, 0), i + 1));
                              setFeedMenu(null);
                            }}
                          >
                            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M17 14V2M9 18.12L10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76l-1.2 4.12A1 1 0 0 1 15 22h-3.5a1 1 0 0 1-.83-.45z" transform="rotate(180 12 12)"/></svg>
                            Not Interested
                          </button>
                          <button
                            type="button"
                            className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-[13px] font-semibold text-white/90 transition-colors hover:bg-white/10"
                            onClick={() => {
                              onSave();
                              setFeedMenu(null);
                            }}
                          >
                            <BookmarkIcon size="sm" fill={curSaved ? "currentColor" : "none"} />
                            {curSaved ? "Remove from saved" : "Save video"}
                          </button>
                          <button
                            type="button"
                            className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-[13px] font-semibold text-white/60 transition-colors hover:bg-white/10"
                            onClick={() => setFeedMenu(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                    {heartBursts.map(h => (
                      <svg key={h.key} viewBox="0 0 24 24" className="heart-burst pointer-events-none absolute z-40" style={{ left: h.x - 22, top: h.y - 22, width: 44, height: 44 }} fill="#F23868" aria-hidden>
                        <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                      </svg>
                    ))}

                    <div className="absolute right-3 top-14 z-20 hidden items-center gap-1.5 rounded-full border border-white/15 bg-black/35 px-2.5 py-1 text-[10px] font-bold text-white backdrop-blur-sm md:flex">
                      <PlayIcon size="xs" /> {formatCount(curViews)}
                    </div>
                    <div className="feed-rail absolute right-2.5 top-[34%] z-20 text-white md:hidden">
                      <button type="button" onClick={onLike} className={`feed-rail-btn feed-rail-btn--like ${curLiked ? 'is-active' : ''}`} aria-label="Like video" aria-pressed={curLiked}>
                        <span className="feed-rail-icon"><LikeIcon size={24} color="inherit" duotone={false} fill={curLiked ? "currentColor" : "none"} /></span>
                        <span className="feed-rail-count">{formatCount(curLikes)}</span>
                      </button>
                      <button type="button" onClick={handleOpenComments} className="feed-rail-btn feed-rail-btn--comment" aria-label="Comments">
                        <span className="feed-rail-icon"><CommentIcon size={24} color="inherit" duotone={false} fill="currentColor" /></span>
                        <span className="feed-rail-count">{formatCount(curComments)}</span>
                      </button>
                      <button type="button" onClick={onSave} className={`feed-rail-btn feed-rail-btn--save ${curSaved ? 'is-active' : ''}`} aria-label="Save video" aria-pressed={curSaved}>
                        <span className="feed-rail-icon"><BookmarkIcon size={23} color="inherit" duotone={false} fill={curSaved ? "currentColor" : "none"} /></span>
                        <span className="feed-rail-count">{formatCount(curSaves)}</span>
                      </button>
                      <button type="button" onClick={onSendCoins} className="feed-rail-btn feed-rail-btn--gift" aria-label="Send gift to creator">
                        <span className="feed-rail-icon"><GiftIcon size={24} color="inherit" duotone={false} /></span>
                        <span className="feed-rail-count">Gift</span>
                      </button>
                      <button type="button" onClick={onShare} className="feed-rail-btn feed-rail-btn--share" aria-label="Share video">
                        <span className="feed-rail-icon"><ShareIcon size={24} color="inherit" duotone={false} fill="currentColor" /></span>
                        <span className="feed-rail-count">{shareCopied ? "Copied" : formatCount(curShares)}</span>
                      </button>
                    </div>

                    <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-black/90 via-black/45 to-transparent px-4 pb-5 pt-16 pr-[84px] max-md:px-3.5 max-md:pb-[calc(var(--ds-mobile-nav-height)+var(--ds-safe-bottom,0px)+20px)] max-md:pt-12 max-md:pr-[82px] xl:pb-6">
                      <div className="feed-creator-card pointer-events-auto flex min-w-0 items-center gap-2.5">
                        <button
                          type="button"
                          onClick={navigateToCreator}
                          aria-label={`Open ${post.user?.name || post.user?.username || "creator"} profile`}
                          className="feed-creator-avatar h-11 w-11 shrink-0 overflow-hidden border border-white/25 shadow-[0_4px_14px_rgba(0,0,0,0.35)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 md:hidden"
                        >
                          <img src={post.user?.avatar || "https://i.pravatar.cc/100?img=12"} alt="" className="h-full w-full object-cover" />
                        </button>
                        <div className="flex min-w-0 flex-1 items-center gap-2">
                          <div className="min-w-0">
                            <div className="flex min-w-0 items-center gap-1.5">
                              <button type="button" onClick={navigateToCreator} className="min-w-0 truncate text-[14px] font-bold text-white drop-shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80" aria-label={`Open ${post.user?.name || post.user?.username || "creator"} profile`}>
                                @{post.user?.username || "creator"}
                              </button>
                              {post.user?.verified && <VerifiedIcon size="xs" color="active" duotone={false} className="shrink-0" />}
                            </div>
                            {publishedAge && <span className="mt-0.5 block text-[11px] font-medium text-white/65 drop-shadow-md md:hidden">{publishedAge}</span>}
                          </div>
                          {publishedAge && <span className="hidden shrink-0 text-[11px] font-medium text-white/65 drop-shadow-md md:inline">· {publishedAge}</span>}
                        </div>
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); onFollow(); }}
                          aria-label={`${curFollowing ? "Unfollow" : "Follow"} ${post.user?.username || "creator"}`}
                          aria-pressed={curFollowing}
                          className={`feed-creator-follow shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-extrabold backdrop-blur-md transition-all duration-[var(--ds-motion-fast)] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 md:rounded-md ${
                            curFollowing
                              ? "border-white/20 bg-black/30 text-white/80"
                              : "border-white/30 bg-white/15 text-white hover:bg-white/25"
                          }`}
                        >
                          {curFollowing ? "Following" : "+ Follow"}
                        </button>
                      </div>
                      {(postTitle || postDescription || post.hashtags?.length > 0) && (
                        <div className="pointer-events-auto mb-2">
                          <p className={`text-[13px] leading-[1.35] text-white drop-shadow-md ${captionExpanded ? "line-clamp-5" : "line-clamp-2"}`}>
                            {postTitle && <span>{postTitle}</span>}
                            {postDescription && <span> {postDescription}</span>}
                            {post.hashtags?.map((h: string) => (
                              <button key={h} type="button" onClick={() => navigate(`/hashtag/${h.replace("#", "")}`)} className="ml-1 font-semibold text-white hover:underline">
                                #{h.replace("#", "")}
                              </button>
                            ))}
                          </p>
                          {hasLongCaption && (
                            <button type="button" onClick={() => setCaptionExpanded(value => !value)} className="mt-0.5 text-[11px] font-semibold text-white/65 transition-colors hover:text-white">
                              {captionExpanded ? "less" : "more"}
                            </button>
                          )}
                        </div>
                      )}
                      <div className="feed-music-row pointer-events-auto md:hidden">
                        {canChangeImages ? (
                          <nav
                            aria-label="Image pagination"
                            className="feed-pagination absolute left-0 flex items-center gap-1.5"
                          >
                            {imageMedia.map((image, index) => (
                              <button
                                key={image.id}
                                type="button"
                                onClick={() => setImageIndex(index)}
                                aria-label={`Go to image ${index + 1}`}
                                aria-current={index === imageIndex ? "step" : undefined}
                                className="group grid h-6 min-w-4 place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-black/60"
                              >
                                <span
                                  aria-hidden
                                  className={`h-1.5 rounded-full transition-all duration-[var(--ds-motion-base)] ${
                                    index === imageIndex
                                      ? "w-4 bg-white shadow-[0_0_10px_rgba(255,255,255,0.4)]"
                                      : "w-1.5 bg-white/45 group-hover:bg-white/75"
                                  }`}
                                />
                              </button>
                            ))}
                          </nav>
                        ) : !isImagePost && posts.length > 1 ? (
                          <nav
                            aria-label="Feed pagination"
                            className="feed-pagination absolute left-0 flex items-center gap-1.5"
                          >
                            {Array.from({ length: Math.min(posts.length, 7) }, (_, slot) => {
                              const start = Math.max(0, Math.min(postIndex - 3, posts.length - 7));
                              const index = start + slot;
                              return (
                                <button
                                  key={posts[index]?.id ?? index}
                                  type="button"
                                  onClick={() => setPostIndex(index)}
                                  aria-label={`Go to video ${index + 1}`}
                                  aria-current={index === postIndex ? "step" : undefined}
                                  className="group grid h-6 min-w-4 place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-black/60"
                                >
                                  <span
                                    aria-hidden
                                    className={`h-1.5 rounded-full transition-all duration-[var(--ds-motion-base)] ${
                                      index === postIndex
                                        ? "w-4 bg-white shadow-[0_0_12px_rgba(242,56,104,0.75)]"
                                        : "w-1.5 bg-white/45 group-hover:bg-white/75"
                                    }`}
                                  />
                                </button>
                              );
                            })}
                          </nav>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => navigate(`/search?q=${encodeURIComponent(post.sound || "")}`)}
                          aria-label={`Sound: ${post.sound || "Original sound"}`}
                          className="feed-sound-button ml-auto grid h-12 w-12 shrink-0 place-items-center rounded-full active:scale-90 transition-transform duration-[var(--ds-motion-fast)]"
                        >
                          <span
                            className="relative grid h-12 w-12 place-items-center overflow-hidden rounded-full border-2 border-white/35 bg-[conic-gradient(from_0deg,#2A1F33,#14101C,#2A1F33,#14101C,#2A1F33)] shadow-[0_0_0_3px_rgba(0,0,0,0.4),0_6px_16px_rgba(0,0,0,0.45)] motion-safe:animate-[spin_8s_linear_infinite]"
                            aria-hidden
                          >
                            <img src={post.user?.avatar || posterUrl || "https://i.pravatar.cc/100?img=12"} alt="" className="absolute inset-0 h-full w-full object-cover opacity-70" />
                            <span className="absolute inset-0 bg-black/30" />
                            <span className="relative grid h-4 w-4 place-items-center rounded-full bg-white/95">
                              <MusicIcon size="xs" duotone={false} className="text-black" />
                            </span>
                          </span>
                        </button>
                      </div>
                      <div className="pointer-events-auto mt-1 hidden w-fit max-w-full items-center gap-1.5 md:flex">
                        <span
                          className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-white/20 bg-black/30"
                          style={{ animation: "spin 4s linear infinite" }}
                          aria-hidden
                        >
                          <MusicIcon size="xs" duotone={false} className="text-white/90" />
                        </span>
                        <span className="max-w-[min(56vw,320px)] truncate text-[11px] font-medium text-white/80 drop-shadow">{post.sound || "Original sound"}</span>
                      </div>
                      {post.hashtags?.[0] && (
                        <button
                          type="button"
                          onClick={() => navigate(`/hashtag/${post.hashtags[0].replace("#", "")}`)}
                          className="pointer-events-auto mt-2 hidden h-8 w-full items-center gap-2 rounded-md border border-white/10 bg-black/30 px-2.5 text-left text-[11px] font-semibold text-white/90 backdrop-blur-sm transition-colors hover:bg-black/45 md:flex"
                          aria-label={`Trending hashtag ${post.hashtags[0].replace("#", "")}`}
                        >
                          <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                            <path d="m3 17 6-6 4 4 8-8" /><path d="M15 7h6v6" />
                          </svg>
                          <span className="shrink-0">Trending</span>
                          <span className="min-w-0 flex-1 truncate text-white/70">#{post.hashtags[0].replace("#", "")}</span>
                          <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                            <path d="m9 18 6-6-6-6" />
                          </svg>
                        </button>
                      )}
                      <div className="pointer-events-auto mt-1 hidden items-center justify-between px-0.5 text-[10px] font-medium tabular-nums text-white/65 drop-shadow-md md:flex">
                        <span>{formatTime(currentTime)}</span>
                        <span>{formatTime(duration)}</span>
                      </div>
                      <div className="pointer-events-auto group/bar relative mt-1.5 hidden h-4 w-full touch-none md:block">
                        <div className="pointer-events-none absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 overflow-hidden rounded-full bg-white/25">
                          <div className="h-full rounded-full bg-white transition-[width] duration-150" style={{ width: `${progressPct}%` }} />
                        </div>
                        <span className="pointer-events-none absolute top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white opacity-0 shadow transition-opacity group-hover/bar:opacity-100" style={{ left: `${progressPct}%` }} />
                        <input
                          type="range"
                          min="0"
                          max="100"
                          step="0.1"
                          value={progressPct}
                          onChange={event => seekVideo(Number(event.target.value))}
                          aria-label="Video progress"
                          className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <aside className="absolute right-5 top-1/2 z-20 hidden -translate-y-1/2 md:flex xl:flex">
                  <div className="flex flex-col items-center gap-4 rounded-full border border-white/10 bg-black/45 p-3 shadow-[0_16px_40px_rgba(0,0,0,0.45)] backdrop-blur-xl">
                    <div className="relative mb-1 h-12 w-12">
                      <button onClick={navigateToCreator} aria-label="Open creator profile" className="h-full w-full rounded-full border-2 border-white/80 shadow-[var(--ds-elevation-2)] transition-transform duration-[var(--ds-motion-fast)] hover:scale-[1.04]">
                        <img src={post.user?.avatar || "https://i.pravatar.cc/100?img=12"} alt="" className="h-full w-full rounded-full object-cover" />
                      </button>
                      <button type="button" onClick={(e) => { e.stopPropagation(); onFollow(); }} aria-label={`${curFollowing ? "Unfollow" : "Follow"} ${post.user?.username || "creator"}`} aria-pressed={curFollowing} className="absolute -bottom-1.5 left-1/2 grid h-5 w-5 -translate-x-1/2 place-items-center rounded-full bg-[#F23868] text-[12px] font-black leading-none text-white shadow-[var(--ds-elevation-1)] ring-2 ring-[var(--ds-bg)]">
                        {curFollowing ? "✓" : "+"}
                      </button>
                    </div>
                    <button onClick={onLike} aria-label="Like video" className={`${actionRailBtn} ${curLiked ? actionRailBtnActive : ""}`}>
                      <LikeIcon size="xl" fill={curLiked ? "currentColor" : "none"} />
                      <span className={actionRailCount}>{formatCount(curLikes)}</span>
                    </button>
                    <button onClick={handleOpenComments} aria-label="Comments" className={actionRailBtn}>
                      <CommentIcon size="xl" />
                      <span className={actionRailCount}>{formatCount(curComments)}</span>
                    </button>
                    <button onClick={onSave} aria-label="Save video" className={`${actionRailBtn} ${curSaved ? actionRailBtnActive : ""}`}>
                      <BookmarkIcon size="xl" fill={curSaved ? "currentColor" : "none"} />
                      <span className={actionRailCount}>{formatCount(curSaves)}</span>
                    </button>
                    <button onClick={onShare} aria-label="Share video" className={actionRailBtn}>
                      <ShareIcon size="xl" fill="currentColor" />
                      <span className={actionRailCount}>{shareCopied ? "Copied" : formatCount(curShares)}</span>
                    </button>
                    {/* Spinning audio disc */}
                    <button
                      onClick={() => navigate(`/search?q=${encodeURIComponent(post.sound || "")}`)}
                      aria-label={`Sound: ${post.sound || "Original sound"}`}
                      className="flex flex-col items-center gap-1 rounded-2xl px-2.5 py-2 transition-all duration-[var(--ds-motion-base)] text-[var(--ds-text-secondary)] hover:bg-[var(--ds-accent-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]"
                    >
                      <span
                        className="grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 border-[var(--ds-border)]/60 bg-[conic-gradient(from_0deg,#2A1F33,#14101C,#2A1F33,#14101C,#2A1F33)] shadow-[0_0_0_3px_rgba(0,0,0,0.3)]"
                        style={{ animation: "spin 4s linear infinite" }}
                        aria-hidden
                      >
                        <span className="grid h-4 w-4 place-items-center rounded-full bg-white/90">
                          <MusicIcon size="xs" className="text-black" />
                        </span>
                      </span>
                    </button>
                    <button onClick={onSendCoins} aria-label="Send coins to creator" className={`${actionRailBtn} !text-amber-300`}>
                      <GiftIcon size="xl" />
                      <span className={actionRailCount}>Coin</span>
                    </button>
                  </div>
                </aside>

                <div className="absolute bottom-5 right-4 z-20 hidden items-center gap-2 xl:flex">
                  <button
                    onClick={() => setPostIndex(index => Math.max(0, index - 1))}
                    disabled={postIndex === 0}
                    aria-label="Previous video"
                    className="grid h-10 w-10 place-items-center rounded-full border border-[var(--ds-border)] bg-[var(--ds-glass)] text-[var(--ds-text-primary)] shadow-[var(--ds-elevation-2),var(--ds-highlight-glass)] backdrop-blur-md transition-all duration-[var(--ds-motion-fast)] hover:bg-[var(--ds-glass-hover)] hover:shadow-[var(--ds-elevation-3)] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <ChevronUpIcon size="xl" />
                  </button>
                  <button
                    onClick={() => setPostIndex(index => Math.min(Math.max(posts.length - 1, 0), index + 1))}
                    disabled={postIndex >= posts.length - 1}
                    aria-label="Next video"
                    className="grid h-10 w-10 place-items-center rounded-full border border-[var(--ds-border)] bg-[var(--ds-glass)] text-[var(--ds-text-primary)] shadow-[var(--ds-elevation-2),var(--ds-highlight-glass)] backdrop-blur-md transition-all duration-[var(--ds-motion-fast)] hover:bg-[var(--ds-glass-hover)] hover:shadow-[var(--ds-elevation-3)] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <ChevronDownIcon size="xl" />
                  </button>
                </div>

                <div className="absolute inset-x-0 bottom-0 z-20 hidden bg-gradient-to-t from-black/70 via-black/30 to-transparent px-4 pb-3 pt-10 xl:block">
                  <input
                    type="range"
                    min="0"
                    max="100"
                    step="0.1"
                    value={progressPct}
                    onChange={event => seekVideo(Number(event.target.value))}
                    aria-label="Video progress"
                    className="h-1 w-full cursor-pointer accent-[var(--ds-accent)] opacity-80 transition-opacity hover:opacity-100"
                  />
                  <div className="mx-auto mt-2.5 flex w-fit items-center gap-1.5 rounded-full border border-white/10 bg-black/55 px-3 py-1.5 text-[11px] text-white shadow-[0_8px_24px_rgba(0,0,0,0.4)] backdrop-blur-xl">
                    <button onClick={togglePlayback} aria-label={isPlaying ? "Pause video" : "Play video"} className="grid h-8 w-8 place-items-center rounded-full transition-colors hover:bg-white/10">
                      {isPlaying ? <PauseIcon size="lg" fill="currentColor" /> : <PlayIcon size="lg" fill="currentColor" />}
                    </button>
                    <span className="min-w-[4.5rem] text-center tabular-nums text-white/70">{formatTime(currentTime)} / {formatTime(duration)}</span>
                    <span className="mx-1 h-4 w-px bg-white/15" aria-hidden />
                    <button onClick={() => setAutoScroll(value => !value)} aria-pressed={autoScroll} className="flex items-center gap-1.5 rounded-full px-2 py-1 text-white/60 transition-colors hover:bg-white/10 hover:text-white">
                      <span className={`relative h-4 w-7 rounded-full transition-colors ${autoScroll ? "bg-[var(--ds-accent)]" : "bg-white/20"}`}>
                        <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-white shadow transition-all ${autoScroll ? "left-3.5" : "left-0.5"}`} />
                      </span>
                      <span className="text-[10px] font-semibold">Auto</span>
                    </button>
                    <button onClick={cyclePlaybackRate} aria-label="Change playback speed" className="grid h-8 min-w-[2.75rem] place-items-center rounded-full border border-white/15 bg-white/10 px-2 text-[11px] font-bold transition-colors hover:bg-white/20">
                      {playbackRate.toFixed(1)}x
                    </button>
                    <button onClick={() => setIsMuted(value => !value)} aria-label={isMuted ? "Unmute video" : "Mute video"} className="grid h-8 w-8 place-items-center rounded-full transition-colors hover:bg-white/10">
                      {isMuted ? <MuteIcon size="lg" /> : <VolumeIcon size="lg" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Creator info card — below video on desktop, hidden on mobile (uses overlay) */}
              <div className="relative z-40 mt-5 hidden w-full max-w-[320px] shrink-0 self-center">
                <div className="max-h-[11.5rem] overflow-y-auto rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/90 p-4 shadow-[var(--ds-elevation-1),var(--ds-highlight-subtle)] backdrop-blur-md">
                  <div className="flex items-center gap-3 max-md:gap-2.5">
                    <button type="button" onClick={navigateToCreator} aria-label="Open creator profile" className="relative h-11 w-11 shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] max-md:h-10 max-md:w-10">
                      <img src={post.user?.avatar || "https://i.pravatar.cc/100?img=12"} alt={post.user?.name} className="h-full w-full rounded-full border border-[var(--ds-border)] object-cover shadow-[var(--ds-elevation-1)]" />
                      {post.user?.verified && <span className="absolute -bottom-0.5 -right-0.5 grid h-3.5 w-3.5 place-items-center rounded-full border border-[var(--ds-bg)] bg-[var(--ds-accent)]"><VerifiedIcon size="xs" className="text-[var(--ds-accent-foreground)]" /></span>}
                    </button>
                    <div className="min-w-0 flex-1" onClick={navigateToCreator}>
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-[13px] font-bold text-[var(--ds-text-primary)] max-md:text-[12px]">{post.user?.name || "Creator"}</span>
                        {post.user?.verified && <VerifiedIcon size="xs" color="active" className="shrink-0" />}
                      </div>
                      <div className="truncate text-[11px] text-[var(--ds-text-muted)] max-md:text-[10px]">@{post.user?.username || "creator"}</div>
                    </div>
                    {curFollowing && (
                      <span className="hidden shrink-0 items-center gap-1 rounded-full bg-[var(--ds-accent)]/15 px-2.5 py-1 text-[10px] font-bold text-[var(--ds-accent)] lg:inline-flex">
                        <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5"/></svg>
                        Following
                      </span>
                    )}
                    <button
                      onClick={(e) => { e.stopPropagation(); onFollow(); }}
                      aria-pressed={curFollowing}
                      className={`shrink-0 rounded-full px-3.5 py-1.5 text-[11px] font-extrabold transition-all duration-[var(--ds-motion-fast)] max-md:px-3 max-md:py-1 max-md:text-[10px] ${
                        curFollowing
                          ? "bg-[var(--ds-surface)] text-[var(--ds-text-secondary)] border border-[var(--ds-border)]"
                          : "bg-[var(--ds-gradient-primary)] text-[var(--ds-accent-foreground)] shadow-[0_4px_12px_rgba(var(--ds-accent-rgb),0.35)]"
                      }`}
                    >
                      {curFollowing ? "Following" : "Follow"}
                    </button>
                  </div>
                  <p className="mt-3 line-clamp-2 text-[13px] leading-snug text-[var(--ds-text-primary)] max-md:mt-2.5 max-md:text-[12px] max-md:line-clamp-2">
                    {post.caption}{" "}
                    {post.hashtags?.map((h: string) => (
                      <span key={h} onClick={() => navigate(`/hashtag/${h.replace("#", "")}`)} className="ml-1 cursor-pointer font-semibold text-[var(--ds-accent)] hover:underline">
                        #{h.replace("#", "")}
                      </span>
                    ))}
                  </p>
                  <div className="mt-3.5 flex items-center gap-3 max-md:mt-3 max-md:gap-2.5">
                    <div className="flex w-fit items-center gap-2 rounded-full border border-[var(--ds-border)] bg-[var(--ds-surface)] py-1.5 pl-1.5 pr-3.5 max-md:py-1 max-md:pl-1 max-md:pr-3">
                      <span
                        className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[conic-gradient(from_0deg,#2A1F33,#14101C,#2A1F33,#14101C,#2A1F33)] shadow-[inset_0_0_0_2px_rgba(255,255,255,0.12)] max-md:h-7 max-md:w-7"
                        style={{ animation: "spin 4s linear infinite" }}
                        aria-hidden
                      >
                        <MusicIcon size="xs" className="text-white/90" />
                      </span>
                      <span className="max-w-[260px] truncate text-xs font-medium text-[var(--ds-text-secondary)] max-md:max-w-[200px] max-md:text-[11px]">{post.sound || "Original sound"}</span>
                    </div>
                    <span className="ml-auto text-xs tabular-nums text-[var(--ds-text-muted)] max-md:text-[10px]">{formatTime(currentTime)} / {formatTime(duration)}</span>
                  </div>
                  <div
                    className="group/bar relative mt-3.5 h-1.5 w-full cursor-pointer overflow-hidden rounded-full bg-[var(--ds-border)] max-md:mt-3"
                    onClick={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect()
                      const pct = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width))
                      const v = videoRef.current
                      if (v && duration > 0) { v.currentTime = duration * pct }
                    }}
                    role="slider"
                    aria-label="Seek video"
                    aria-valuemin={0}
                    aria-valuemax={Math.round(duration)}
                    aria-valuenow={Math.round(currentTime)}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      const v = videoRef.current
                      if (!v || duration <= 0) return
                      if (e.key === 'ArrowRight') v.currentTime = Math.min(duration, v.currentTime + 2)
                      if (e.key === 'ArrowLeft') v.currentTime = Math.max(0, v.currentTime - 2)
                    }}
                  >
                    <div className="h-full rounded-full bg-[var(--ds-gradient-primary)] transition-[width] duration-150 group-hover/bar:h-full" style={{ width: `${progressPct}%` }} />
                  </div>
                </div>
              </div>
            </section>
            <SendCoinsSheet
              postId={currentPost?.id ?? null}
              creatorName={post?.user?.username || post?.user?.name}
              open={showCoinsSheet}
              onClose={() => setShowCoinsSheet(false)}
            />
            {currentPost && (
              <CommentsSheet
                key={currentPost.id}
                postId={currentPost.id}
                initialCount={curComments}
                open={showCommentsSheet}
                onClose={closeCommentsSheet}
                onCommentAdded={handleCommentAdded}
              />
            )}
          </>
        ) : (
          <div className="relative flex h-full w-full items-center justify-center px-4">
            {loading ? (
              <div className="relative flex h-full w-full max-w-md flex-col justify-end overflow-hidden rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-[var(--ds-media-bg)] p-5 shadow-[var(--ds-card-depth-rest)] max-md:rounded-none max-md:border-0 max-md:bg-black max-md:pb-[calc(var(--ds-mobile-nav-height)+var(--ds-safe-bottom,0px)+24px)]">
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(var(--ds-accent-rgb),0.12),transparent_65%)] animate-pulse" aria-hidden />
                <div className="relative flex items-center gap-3">
                  <div className="h-11 w-11 shrink-0 rounded-full bg-white/10 animate-pulse" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3.5 w-32 rounded-full bg-white/10 animate-pulse" />
                    <div className="h-2.5 w-20 rounded-full bg-white/5 animate-pulse" />
                  </div>
                </div>
                <div className="relative mt-4 space-y-2">
                  <div className="h-3 w-4/5 rounded-full bg-white/10 animate-pulse" />
                  <div className="h-3 w-3/5 rounded-full bg-white/5 animate-pulse" />
                </div>
                <div className="relative mt-4 flex items-center gap-2">
                  <div className="h-8 w-8 rounded-full bg-white/10 animate-pulse" />
                  <div className="h-8 flex-1 rounded-full bg-white/5 animate-pulse" />
                </div>
              </div>
            ) : isFollowingMode ? (
              <div className="flex max-w-md flex-col items-center justify-center rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-[var(--ds-gradient-card)] px-8 py-12 text-center shadow-[var(--ds-card-depth-rest),var(--ds-highlight-subtle)] max-md:border-0 max-md:bg-transparent max-md:px-2 max-md:py-4 max-md:shadow-none">
                <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-full bg-white/10 text-white shadow-[var(--ds-elevation-1)]">
                  <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                  </svg>
                </div>
                <h3 className="tn-h3 text-[var(--ds-text-primary)] max-md:text-white">Your Following feed is empty</h3>
                <p className="tn-body mt-2 max-w-sm text-[var(--ds-text-muted)] max-md:text-white/65">{feedError || "You aren't following anyone yet, or followed accounts have no posts."}</p>
                <div className="mt-6">
                  {!isAuthenticated ? (
                    <Button variant="primary" onClick={() => openAuthModal("login", { message: "Log in to see your Following feed." })}>Log in</Button>
                  ) : (
                    <Link to="/explore"><Button variant="primary">Discover creators</Button></Link>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex max-w-md flex-col items-center justify-center rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-[var(--ds-gradient-card)] px-8 py-12 text-center shadow-[var(--ds-card-depth-rest),var(--ds-highlight-subtle)] max-md:border-0 max-md:bg-transparent max-md:px-2 max-md:py-4 max-md:shadow-none">
                <div className="mx-auto mb-4 grid h-16 w-16 place-items-center rounded-full bg-white/10 text-white shadow-[var(--ds-elevation-1)]">
                  <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M10 9l4 2-4 2z" fill="currentColor" stroke="none" /></svg>
                </div>
                <h3 className="tn-h3 text-[var(--ds-text-primary)] max-md:text-white">No videos available</h3>
                <p className="tn-body mt-2 max-w-sm text-[var(--ds-text-muted)] max-md:text-white/70">{apiError || "No posts found right now. Please check back later."}</p>
                <div className="mt-6">
                  <Button variant="primary" onClick={() => void loadForYouFeed(null, true)}>Refresh</Button>
                </div>
              </div>
            )}
          </div>
        )}
        {activeFeed === "forYou" && forYouEnded && posts.length > 0 && !loading && !apiError && (
          <div className="pointer-events-none absolute inset-x-0 bottom-20 z-20 hidden justify-center md:flex">
            <div className="rounded-full border border-[var(--ds-border)] bg-[var(--ds-media-bg)]/80 px-4 py-1.5 text-xs font-medium text-[var(--ds-text-muted)] backdrop-blur-sm">
              You're all caught up
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
