import {
  CreatorGender,
  CreatorProfile,
  HashtagSummary,
  LiveSession,
  LiveStageRules,
  MusicTrack,
  VideoPost,
} from '../types/AVYRA';

// ============================================================================
// 1. 16-SEAT MULTI-GUEST LIVE STAGE RULES (TikTok-Parity)
// ============================================================================

export const MAX_STAGE_SEATS = 16;

export const DEFAULT_STAGE_RULES: LiveStageRules = {
  allowGuestJoin: true,
  requireHostApproval: false,
  pkLockedSeats: true,
  muteOnEntry: false,
};

export interface StageJoinDecision {
  allowed: boolean;
  mode: 'join_direct' | 'queue_request' | 'blocked';
  seatIndex: number;
  reason: string;
}

export function findNextOpenSeatIndex(session: LiveSession): number {
  const taken = new Set(session.participants.map((p) => p.seatIndex));
  const cap = Math.min(MAX_STAGE_SEATS, Math.max(1, session.maxParticipants || MAX_STAGE_SEATS));
  for (let idx = 0; idx < cap; idx += 1) {
    if (!taken.has(idx)) return idx;
  }
  return -1;
}

export function evaluateStageJoinEligibility(params: {
  session: LiveSession;
  userId: string;
  isBlocked?: boolean;
  bypassApproval?: boolean;
}): StageJoinDecision {
  const { session, userId, isBlocked = false, bypassApproval = false } = params;
  const rules: LiveStageRules = {
    ...DEFAULT_STAGE_RULES,
    ...(session.stageRules ?? {}),
  };
  const maxSeats = Math.min(MAX_STAGE_SEATS, Math.max(1, session.maxParticipants || MAX_STAGE_SEATS));

  if (isBlocked) {
    return {
      allowed: false,
      mode: 'blocked',
      seatIndex: -1,
      reason: 'Blocked users cannot join this LIVE stage.',
    };
  }

  if (session.participants.some((p) => p.userId === userId)) {
    return {
      allowed: false,
      mode: 'blocked',
      seatIndex: -1,
      reason: 'Already seated on this 16-seat stage.',
    };
  }

  if (session.participants.length >= maxSeats) {
    return {
      allowed: false,
      mode: 'blocked',
      seatIndex: -1,
      reason: `All ${maxSeats} stage seats are currently occupied.`,
    };
  }

  const pkActive = Boolean(session.pkBattle?.isActive && session.pkBattle.status === 'active');
  if (pkActive && rules.pkLockedSeats && !bypassApproval) {
    return {
      allowed: false,
      mode: 'blocked',
      seatIndex: -1,
      reason: 'Guest seats are locked while a PK Battle round is active.',
    };
  }

  if (!rules.allowGuestJoin && !bypassApproval) {
    return {
      allowed: false,
      mode: 'blocked',
      seatIndex: -1,
      reason: 'Host has set this stage to Invite-Only.',
    };
  }

  const nextSeat = findNextOpenSeatIndex(session);
  if (nextSeat < 0) {
    return {
      allowed: false,
      mode: 'blocked',
      seatIndex: -1,
      reason: `No open seats available (${maxSeats} max).`,
    };
  }

  if (rules.requireHostApproval && !bypassApproval) {
    return {
      allowed: true,
      mode: 'queue_request',
      seatIndex: nextSeat,
      reason: 'Request sent to Host for seat approval.',
    };
  }

  return {
    allowed: true,
    mode: 'join_direct',
    seatIndex: nextSeat,
    reason: `Assigned to Seat #${nextSeat + 1} of ${maxSeats}.`,
  };
}

// ============================================================================
// 2. PK BATTLE RULES (2x SURGE WINDOW, WIN STREAKS & POINT CONVERSION)
// ============================================================================

export const PK_RULES = {
  DEFAULT_DURATION_SEC: 180,
  DURATION_OPTIONS: [60, 180, 300] as const,
  SURGE_WINDOW_SEC: 30,
  SURGE_MULTIPLIER: 2,
  CREATOR_SHARE_RATIO: 0.7,
};

export function getActivePkMultiplier(session?: LiveSession | null): number {
  const pk = session?.pkBattle;
  if (!pk || !pk.isActive || pk.status !== 'active') return 1;
  const surgeWindow = pk.surgeWindowSec ?? PK_RULES.SURGE_WINDOW_SEC;
  const mult = pk.surgeMultiplier ?? PK_RULES.SURGE_MULTIPLIER;
  if (pk.remainingSec > 0 && pk.remainingSec <= surgeWindow) {
    return mult;
  }
  return 1;
}

export function computePkPoints(coinsSpent: number, session?: LiveSession | null): {
  points: number;
  multiplier: number;
} {
  const multiplier = getActivePkMultiplier(session);
  return {
    points: Math.max(1, Math.round(coinsSpent * multiplier)),
    multiplier,
  };
}

// ============================================================================
// 3. DOUBLE-ENTRY COIN ACCOUNTING (SENDER DEBIT -> RECEIVER CREDIT + POOL)
// ============================================================================

export interface GiftCoinSplit {
  senderDebitCoins: number;
  receiverCreditCoins: number;
  platformFeeCoins: number;
  creatorSharePct: number;
}

/**
 * Guarantees strict coin conservation:
 * senderDebitCoins === receiverCreditCoins + platformFeeCoins
 */
export function computeGiftCoinSplit(grossCoins: number): GiftCoinSplit {
  const safeGross = Math.max(0, Math.round(grossCoins));
  if (safeGross === 0) {
    return {
      senderDebitCoins: 0,
      receiverCreditCoins: 0,
      platformFeeCoins: 0,
      creatorSharePct: 70,
    };
  }
  // Micro 1-coin gifts credit 1 full coin to encourage creator tips; larger gifts use 70/30 split
  const receiverCreditCoins =
    safeGross === 1 ? 1 : Math.max(1, Math.round(safeGross * PK_RULES.CREATOR_SHARE_RATIO));
  const platformFeeCoins = Math.max(0, safeGross - receiverCreditCoins);
  return {
    senderDebitCoins: safeGross,
    receiverCreditCoins,
    platformFeeCoins,
    creatorSharePct: safeGross === 1 ? 100 : Math.round((receiverCreditCoins / safeGross) * 100),
  };
}

// ============================================================================
// 4. FOR YOU & FOLLOWING FEED RANKING ALGORITHMS
// ============================================================================

export interface RankedPostMeta {
  post: VideoPost;
  score: number;
  reasonTag: string;
}

export function rankForYouPosts(params: {
  posts: VideoPost[];
  creators: CreatorProfile[];
  genreAffinity: Record<string, number>;
  creatorAffinity: Record<string, number>;
  blockedCreatorIds: Set<string>;
  myUserId: string;
  now?: number;
}): RankedPostMeta[] {
  const {
    posts,
    creators,
    genreAffinity,
    creatorAffinity,
    blockedCreatorIds,
    myUserId,
    now = Date.now(),
  } = params;

  const creatorMap = new Map<string, CreatorProfile>();
  for (const c of creators) creatorMap.set(c.id, c);

  const scored = posts
    .filter((p) => !p.isDraft && !blockedCreatorIds.has(p.creatorId))
    .map((post) => {
      const creator = creatorMap.get(post.creatorId);
      const views = Math.max(100, post.viewsCount);
      const engagementWeighted =
        post.likesCount * 1.0 +
        post.commentsCount * 2.5 +
        post.sharesCount * 3.5 +
        post.savesCount * 3.0;
      const engagementRate = Math.min(0.45, engagementWeighted / views);
      const reachScore = Math.log10(views + 10) * 8.5;
      const qualityScore = engagementRate * 110;

      // Freshness decay (half-life ~36h)
      const ageHours = Math.max(0, (now - post.createdAtEpoch) / 3_600_000);
      const freshnessScore = 36 * Math.exp(-ageHours / 36);

      // Personalization affinity vector
      const gAff = Math.min(25, (genreAffinity[post.genreKey.toLowerCase()] ?? 0) * 1.8);
      const cAff = Math.min(22, (creatorAffinity[post.creatorId] ?? 0) * 2.2);
      const followBoost = creator?.isFollowing ? 10 : 0;
      const liveBoost = creator?.isLiveNow ? 8 : 0;
      const verifiedBoost = post.creatorVerified ? 4 : 0;
      // Newly created user posts get an initial "Fresh Upload" discovery boost for 15 minutes
      const freshUploadBoost =
        post.creatorId === myUserId && ageHours < 0.25 ? 45 : 0;

      const total =
        reachScore +
        qualityScore +
        freshnessScore +
        gAff +
        cAff +
        followBoost +
        liveBoost +
        verifiedBoost +
        freshUploadBoost;

      let reasonTag = 'For You';
      if (freshUploadBoost > 0) reasonTag = 'Just Posted';
      else if (gAff >= 8) reasonTag = `${post.genreKey} Match`;
      else if (creator?.isLiveNow) reasonTag = 'Creator LIVE';
      else if (engagementRate >= 0.14) reasonTag = 'Trending';
      else if (followBoost > 0) reasonTag = 'Following';

      return { post, score: Math.round(total * 10) / 10, reasonTag };
    })
    .sort((a, b) => b.score - a.score);

  // Diversity pass: avoid placing the exact same creator in consecutive slots when alternatives exist
  const diversified: RankedPostMeta[] = [];
  const pool = [...scored];
  while (pool.length > 0) {
    const prevCreator = diversified[diversified.length - 1]?.post.creatorId;
    const pickIdx = pool.findIndex((item) => item.post.creatorId !== prevCreator);
    const chosenIdx = pickIdx >= 0 ? pickIdx : 0;
    diversified.push(pool.splice(chosenIdx, 1)[0]);
  }

  return diversified;
}

export function rankFollowingPosts(params: {
  posts: VideoPost[];
  creators: CreatorProfile[];
  creatorAffinity: Record<string, number>;
  blockedCreatorIds: Set<string>;
  myUserId: string;
  now?: number;
}): RankedPostMeta[] {
  const { posts, creators, creatorAffinity, blockedCreatorIds, myUserId, now = Date.now() } = params;
  const creatorMap = new Map<string, CreatorProfile>();
  const followingIds = new Set<string>([myUserId]);
  for (const c of creators) {
    creatorMap.set(c.id, c);
    if (c.isFollowing && !c.isBlocked) followingIds.add(c.id);
  }

  return posts
    .filter(
      (p) => !p.isDraft && !blockedCreatorIds.has(p.creatorId) && followingIds.has(p.creatorId)
    )
    .map((post) => {
      const creator = creatorMap.get(post.creatorId);
      const ageHours = Math.max(0, (now - post.createdAtEpoch) / 3_600_000);
      const recency = 65 * Math.exp(-ageHours / 24);
      const livePriority = creator?.isLiveNow ? 18 : 0;
      const affinity = Math.min(20, (creatorAffinity[post.creatorId] ?? 0) * 2.0);
      const score = Math.round((recency + livePriority + affinity) * 10) / 10;
      const reasonTag = creator?.isLiveNow
        ? 'LIVE Now'
        : ageHours < 6
          ? 'New Post'
          : 'Following';
      return { post, score, reasonTag };
    })
    .sort((a, b) => b.score - a.score);
}

// ============================================================================
// 5. LIVE DISCOVERY & LIVE FEED RANKING ALGORITHM
// ============================================================================

export interface RankedLiveMeta {
  session: LiveSession;
  score: number;
  reasonTag: string;
}

export function rankLiveSessions(params: {
  sessions: LiveSession[];
  creators: CreatorProfile[];
  genreAffinity: Record<string, number>;
  myUserId: string;
}): RankedLiveMeta[] {
  const { sessions, creators, genreAffinity, myUserId } = params;
  const creatorMap = new Map<string, CreatorProfile>();
  for (const c of creators) creatorMap.set(c.id, c);

  return sessions
    .filter((s) => !s.isScheduled)
    .map((session) => {
      const host = creatorMap.get(session.hostId);
      const viewerVelocity = Math.log10(Math.max(10, session.viewerCount) + 10) * 16;
      const goalMomentum =
        Math.min(1, session.giftGoalCurrent / Math.max(1, session.giftGoalTarget)) * 22;
      const pkActive = session.pkBattle?.isActive && session.pkBattle.status === 'active';
      const surgeMult = getActivePkMultiplier(session);
      const pkBoost = pkActive ? (surgeMult > 1 ? 52 : 34) : 0;
      const followBoost = host?.isFollowing ? 32 : 0;
      const myLiveBoost = session.hostId === myUserId ? 75 : 0;
      const genreMatch = Math.min(20, (genreAffinity[session.genreKey.toLowerCase()] ?? 0) * 1.6);
      const openSeatsBonus =
        session.participants.length < (session.maxParticipants || MAX_STAGE_SEATS) ? 8 : 0;

      const score =
        Math.round(
          (viewerVelocity +
            goalMomentum +
            pkBoost +
            followBoost +
            myLiveBoost +
            genreMatch +
            openSeatsBonus) *
            10
        ) / 10;

      let reasonTag = 'Trending LIVE';
      if (myLiveBoost > 0) reasonTag = 'Your Studio';
      else if (surgeMult > 1) reasonTag = '2Ã— PK Surge';
      else if (pkActive) reasonTag = 'PK Battle';
      else if (followBoost > 0) reasonTag = 'Following';
      else if (genreMatch >= 8) reasonTag = `${session.genreKey} Pick`;

      return { session, score, reasonTag };
    })
    .sort((a, b) => b.score - a.score);
}

// ============================================================================
// 6. UNIFIED TIKTOK-STYLE SEARCH ALGORITHM (TOP / CREATORS / MUSIC / VIDEOS / HASHTAGS / LIVE)
// ============================================================================

export type SearchTab = 'top' | 'creators' | 'music' | 'videos' | 'hashtags' | 'live';

export interface ScoredMatch<T> {
  item: T;
  score: number;
  matchReason: string;
}

function scoreFieldMatch(text: string, query: string, tokens: string[]): number {
  if (!query) return 0;
  const clean = text.toLowerCase().replace(/^[@#]/, '');
  const qClean = query.toLowerCase().replace(/^[@#]/, '');
  if (!clean) return 0;

  if (clean === qClean) return 120;
  if (clean.startsWith(qClean)) return 75;

  const words = clean.split(/[\s_.,-]+/);
  if (words.some((w) => w === qClean)) return 65;
  if (words.some((w) => w.startsWith(qClean))) return 45;
  if (clean.includes(qClean)) return 30;

  let tokenHits = 0;
  for (const t of tokens) {
    if (clean.includes(t)) tokenHits += 1;
  }
  if (tokenHits > 0) {
    return 14 * tokenHits;
  }

  // Lightweight ordered-character fuzzy check for short typos
  if (qClean.length >= 3) {
    let qi = 0;
    for (let i = 0; i < clean.length && qi < qClean.length; i += 1) {
      if (clean[i] === qClean[qi]) qi += 1;
    }
    if (qi === qClean.length) return 10;
  }
  return 0;
}

export interface UnifiedSearchResults {
  creators: ScoredMatch<CreatorProfile>[];
  music: ScoredMatch<MusicTrack>[];
  videos: ScoredMatch<VideoPost>[];
  hashtags: ScoredMatch<HashtagSummary>[];
  live: ScoredMatch<LiveSession>[];
}

export function searchAVYRACatalog(params: {
  query: string;
  selectedGenre: string;
  genderFilter?: 'all' | CreatorGender;
  sortBy?: 'relevance' | 'popular' | 'recent';
  creators: CreatorProfile[];
  tracks: MusicTrack[];
  posts: VideoPost[];
  hashtags: HashtagSummary[];
  liveSessions: LiveSession[];
}): UnifiedSearchResults {
  const {
    query,
    selectedGenre,
    genderFilter = 'all',
    sortBy = 'relevance',
    creators,
    tracks,
    posts,
    hashtags,
    liveSessions,
  } = params;

  const q = query.trim().toLowerCase();
  const tokens = q
    .replace(/[@#]/g, '')
    .split(/\s+/)
    .filter((t) => t.length > 0);
  const genreMatch = (g: string) =>
    selectedGenre === 'All' || g.toLowerCase() === selectedGenre.toLowerCase();

  // Creators
  const creatorResults: ScoredMatch<CreatorProfile>[] = creators
    .filter((c) => !c.isBlocked && genreMatch(c.genreKey) && (genderFilter === 'all' || c.gender === genderFilter))
    .map((c) => {
      const nameScore = scoreFieldMatch(c.displayName, q, tokens) * 1.15;
      const handleScore = scoreFieldMatch(c.username, q, tokens) * 1.3;
      const bioScore = scoreFieldMatch(c.bio, q, tokens) * 0.5;
      const locScore = scoreFieldMatch(c.location, q, tokens) * 0.75;
      const genreScore = scoreFieldMatch(c.genreKey, q, tokens) * 0.7;
      const rel = Math.max(nameScore, handleScore) + bioScore + locScore + genreScore;
      const pop = Math.log10(Math.max(10, c.followersCount)) * 5 + (c.verified ? 8 : 0) + (c.isLiveNow ? 10 : 0);

      let matchReason = c.isLiveNow ? 'LIVE Now' : c.verified ? 'Verified' : c.genreKey;
      if (handleScore >= 75) matchReason = 'Exact @handle';
      else if (nameScore >= 75) matchReason = 'Name match';
      else if (locScore >= 30) matchReason = c.location;

      const score = q ? (rel > 0 ? rel + pop : 0) : pop;
      return { item: c, score, matchReason };
    })
    .filter((r) => !q || r.score > 0)
    .sort((a, b) =>
      sortBy === 'popular'
        ? b.item.followersCount - a.item.followersCount
        : b.score - a.score
    );

  // Music Tracks
  const musicResults: ScoredMatch<MusicTrack>[] = tracks
    .filter((t) => genreMatch(t.genreKey))
    .map((t) => {
      const titleScore = scoreFieldMatch(t.title, q, tokens) * 1.25;
      const artistScore = scoreFieldMatch(t.artist, q, tokens) * 1.05;
      const genreScore = scoreFieldMatch(t.genreKey, q, tokens) * 0.6;
      const rel = titleScore + artistScore + genreScore;
      const pop = Math.log10(Math.max(10, t.usesCount)) * 6;
      const matchReason =
        titleScore >= 60
          ? 'Track match'
          : artistScore >= 45
            ? `By ${t.artist}`
            : `${Math.round(t.usesCount / 1000)}K uses`;
      const score = q ? (rel > 0 ? rel + pop : 0) : pop;
      return { item: t, score, matchReason };
    })
    .filter((r) => !q || r.score > 0)
    .sort((a, b) =>
      sortBy === 'popular' ? b.item.usesCount - a.item.usesCount : b.score - a.score
    );

  // Videos
  const videoResults: ScoredMatch<VideoPost>[] = posts
    .filter((p) => !p.isDraft && genreMatch(p.genreKey))
    .map((p) => {
      const capScore = scoreFieldMatch(p.caption, q, tokens);
      const tagScore = Math.max(0, ...p.hashtags.map((h) => scoreFieldMatch(h, q, tokens))) * 1.2;
      const userScore = scoreFieldMatch(p.creatorUsername, q, tokens) * 1.1;
      const soundScore = scoreFieldMatch(p.soundTitle, q, tokens) * 1.0;
      const rel = capScore + tagScore + userScore + soundScore;
      const pop =
        Math.log10(Math.max(10, p.viewsCount)) * 5 +
        Math.log10(Math.max(10, p.likesCount)) * 3;
      const matchReason =
        tagScore >= 45
          ? 'Hashtag match'
          : soundScore >= 45
            ? 'Sound match'
            : userScore >= 45
              ? `@${p.creatorUsername}`
              : 'Trending clip';
      const score = q ? (rel > 0 ? rel + pop : 0) : pop;
      return { item: p, score, matchReason };
    })
    .filter((r) => !q || r.score > 0)
    .sort((a, b) => {
      if (sortBy === 'recent') return b.item.createdAtEpoch - a.item.createdAtEpoch;
      if (sortBy === 'popular') return b.item.likesCount - a.item.likesCount;
      return b.score - a.score;
    });

  // Hashtags
  const hashtagResults: ScoredMatch<HashtagSummary>[] = hashtags
    .filter((h) => genreMatch(h.genreKey))
    .map((h) => {
      const tagScore = scoreFieldMatch(h.tag, q, tokens) * 1.3;
      const genreScore = scoreFieldMatch(h.genreKey, q, tokens) * 0.6;
      const rel = tagScore + genreScore;
      const pop = Math.log10(Math.max(10, h.viewsCount)) * 5;
      const score = q ? (rel > 0 ? rel + pop : 0) : pop;
      return { item: h, score, matchReason: `${h.genreKey} trend` };
    })
    .filter((r) => !q || r.score > 0)
    .sort((a, b) => b.score - a.score);

  // LIVE
  const liveResults: ScoredMatch<LiveSession>[] = liveSessions
    .filter((s) => !s.isScheduled && genreMatch(s.genreKey))
    .map((s) => {
      const titleScore = scoreFieldMatch(s.title, q, tokens);
      const hostScore =
        Math.max(
          scoreFieldMatch(s.hostName, q, tokens),
          scoreFieldMatch(s.hostUsername, q, tokens)
        ) * 1.2;
      const catScore = scoreFieldMatch(s.category, q, tokens) * 0.8;
      const rel = titleScore + hostScore + catScore;
      const pop = Math.log10(Math.max(10, s.viewerCount)) * 7 + (s.pkBattle?.isActive ? 14 : 0);
      const matchReason = s.pkBattle?.isActive ? 'PK Battle LIVE' : `${s.category} LIVE`;
      const score = q ? (rel > 0 ? rel + pop : 0) : pop;
      return { item: s, score, matchReason };
    })
    .filter((r) => !q || r.score > 0)
    .sort((a, b) => b.score - a.score);

  return {
    creators: creatorResults,
    music: musicResults,
    videos: videoResults,
    hashtags: hashtagResults,
    live: liveResults,
  };
}

