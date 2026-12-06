import { useSyncExternalStore } from 'react';

export type LiveInteractionSide = 'host' | 'opponent';

export interface LiveLikePopEvent {
  id: string;
  sessionId: string;
  senderUsername: string;
  side?: LiveInteractionSide;
  emoji: string;
  clusterCount: number;
  xOffsetPx: number;
  tiltDeg: number;
  createdAt: number;
  expiresAt: number;
}

export interface LiveGiftStreakPopEvent {
  id: string;
  sessionId: string;
  senderUsername: string;
  giftEmoji: string;
  giftName: string;
  streakCount: number;
  coins: number;
  lastDropCoins: number;
  pointsDelta: number;
  isLargeGift: boolean;
  side?: LiveInteractionSide;
  pkMultiplier?: number;
  tiltDeg: number;
  createdAt: number;
  expiresAt: number;
}

export interface PkScoreImpactEvent {
  id: string;
  sessionId: string;
  side: LiveInteractionSide;
  pointsDelta: number;
  coins: number;
  isLargeGift: boolean;
  contributorUsername: string;
  giftEmoji: string;
  streakCount: number;
  multiplier: number;
  createdAt: number;
}

export interface LiveBattleFeedRoomState {
  likes: LiveLikePopEvent[];
  giftStreaks: LiveGiftStreakPopEvent[];
  lastImpact: PkScoreImpactEvent | null;
  totalLikesCount: number;
  activeStreakCount: number;
}

const EMPTY_ROOM_STATE: LiveBattleFeedRoomState = {
  likes: [],
  giftStreaks: [],
  lastImpact: null,
  totalLikesCount: 0,
  activeStreakCount: 0,
};

const LIKE_TTL_MS = 2300;
const STREAK_TTL_MS = 3200;
const STREAK_COMBO_WINDOW_MS = 10000;
const IMPACT_TTL_MS = 2600;
const MAX_VISIBLE_LIKES = 4;
const MAX_VISIBLE_STREAKS = 2;

interface StreakRecord {
  count: number;
  coinsSum: number;
  pointsSum: number;
  lastTimestamp: number;
}

class LiveBattleFeedBus {
  private rooms: Record<string, LiveBattleFeedRoomState> = {};
  private comboTracker: Record<string, StreakRecord> = {};
  private listeners = new Set<() => void>();
  private cleanupTimers = new Map<string, number>();

  private emit() {
    this.listeners.forEach((l) => l());
  }

  private ensureRoom(sessionId: string): LiveBattleFeedRoomState {
    return this.rooms[sessionId] ?? EMPTY_ROOM_STATE;
  }

  private schedulePrune(sessionId: string, delayMs: number) {
    const existing = this.cleanupTimers.get(sessionId);
    if (existing !== undefined) {
      window.clearTimeout(existing);
    }
    const timer = window.setTimeout(() => {
      this.cleanupTimers.delete(sessionId);
      const now = Date.now();
      const curr = this.rooms[sessionId];
      if (!curr) return;

      const nextLikes = curr.likes.filter((item) => item.expiresAt > now);
      const nextStreaks = curr.giftStreaks.filter((item) => item.expiresAt > now);
      const keepImpact =
        curr.lastImpact && now - curr.lastImpact.createdAt < IMPACT_TTL_MS
          ? curr.lastImpact
          : null;

      if (
        nextLikes.length !== curr.likes.length ||
        nextStreaks.length !== curr.giftStreaks.length ||
        keepImpact !== curr.lastImpact
      ) {
        this.rooms = {
          ...this.rooms,
          [sessionId]: {
            ...curr,
            likes: nextLikes,
            giftStreaks: nextStreaks,
            lastImpact: keepImpact,
            activeStreakCount: nextStreaks.reduce(
              (max, item) => Math.max(max, item.streakCount),
              0
            ),
          },
        };
        this.emit();
      }

      if (nextLikes.length > 0 || nextStreaks.length > 0 || keepImpact) {
        this.schedulePrune(sessionId, 600);
      }
    }, delayMs);
    this.cleanupTimers.set(sessionId, timer);
  }

  public publishLike(params: {
    sessionId: string;
    senderUsername: string;
    side?: LiveInteractionSide;
    emoji?: string;
    countDelta?: number;
  }): void {
    const {
      sessionId,
      senderUsername,
      side,
      emoji = '❤️',
      countDelta = 1,
    } = params;
    if (!sessionId) return;

    const now = Date.now();
    const curr = this.ensureRoom(sessionId);
    const activeLikes = curr.likes.filter((l) => l.expiresAt > now);

    // Coalesce rapid successive likes from the same user within 900ms into a 3D cluster badge
    const recentSameIdx = activeLikes.findIndex(
      (l) =>
        l.senderUsername === senderUsername &&
        l.emoji === emoji &&
        now - l.createdAt < 900
    );

    let nextLikes: LiveLikePopEvent[];
    if (recentSameIdx >= 0) {
      nextLikes = activeLikes.map((item, idx) =>
        idx === recentSameIdx
          ? {
              ...item,
              clusterCount: item.clusterCount + countDelta,
              expiresAt: now + LIKE_TTL_MS,
            }
          : item
      );
    } else {
      const id = `like_${now}_${Math.floor(Math.random() * 10000)}`;
      const entry: LiveLikePopEvent = {
        id,
        sessionId,
        senderUsername,
        side,
        emoji,
        clusterCount: countDelta,
        xOffsetPx: Math.round((Math.random() - 0.5) * 28),
        tiltDeg: Math.round((Math.random() - 0.5) * 14),
        createdAt: now,
        expiresAt: now + LIKE_TTL_MS,
      };
      nextLikes = [...activeLikes.slice(-(MAX_VISIBLE_LIKES - 1)), entry];
    }

    this.rooms = {
      ...this.rooms,
      [sessionId]: {
        ...curr,
        likes: nextLikes,
        totalLikesCount: curr.totalLikesCount + countDelta,
      },
    };
    this.emit();
    this.schedulePrune(sessionId, 650);
  }

  public publishGiftStreak(params: {
    sessionId: string;
    senderUsername: string;
    giftEmoji: string;
    giftName: string;
    coins: number;
    pointsDelta: number;
    side?: LiveInteractionSide;
    pkMultiplier?: number;
    quantity?: number;
    isLargeGift?: boolean;
  }): void {
    const {
      sessionId,
      senderUsername,
      giftEmoji,
      giftName,
      coins,
      pointsDelta,
      side,
      pkMultiplier = 1,
      quantity = 1,
      isLargeGift: explicitLargeGift,
    } = params;
    if (!sessionId) return;

    const now = Date.now();
    const comboKey = `${sessionId}::${senderUsername.toLowerCase()}::${giftEmoji}`;
    const prevCombo = this.comboTracker[comboKey];
    const inComboWindow = Boolean(
      prevCombo && now - prevCombo.lastTimestamp <= STREAK_COMBO_WINDOW_MS
    );

    const streakCount = inComboWindow
      ? prevCombo.count + Math.max(1, quantity)
      : Math.max(1, quantity);
    const coinsSum = inComboWindow ? prevCombo.coinsSum + coins : coins;
    const pointsSum = inComboWindow
      ? prevCombo.pointsSum + pointsDelta
      : pointsDelta;

    const isLargeGift =
      explicitLargeGift ??
      (coins >= 100 || pointsDelta >= 150 || streakCount >= 3 || quantity >= 3);

    this.comboTracker[comboKey] = {
      count: streakCount,
      coinsSum,
      pointsSum,
      lastTimestamp: now,
    };

    const curr = this.ensureRoom(sessionId);
    const activeStreaks = curr.giftStreaks.filter((s) => s.expiresAt > now);
    const existingIdx = activeStreaks.findIndex(
      (s) =>
        s.senderUsername.toLowerCase() === senderUsername.toLowerCase() &&
        s.giftEmoji === giftEmoji
    );

    const entryId = `streak_${now}_${Math.floor(Math.random() * 10000)}`;
    const nextEvent: LiveGiftStreakPopEvent = {
      id: entryId,
      sessionId,
      senderUsername,
      giftEmoji,
      giftName,
      streakCount,
      coins: coinsSum,
      lastDropCoins: coins,
      pointsDelta,
      isLargeGift,
      side,
      pkMultiplier,
      tiltDeg: side === 'opponent' ? -4 : 4,
      createdAt: now,
      expiresAt: now + STREAK_TTL_MS,
    };

    const nextStreaks =
      existingIdx >= 0
        ? activeStreaks.map((item, idx) => (idx === existingIdx ? nextEvent : item))
        : [...activeStreaks.slice(-(MAX_VISIBLE_STREAKS - 1)), nextEvent];

    const nextImpact: PkScoreImpactEvent | null = side
      ? {
          id: `imp_${now}_${Math.floor(Math.random() * 10000)}`,
          sessionId,
          side,
          pointsDelta,
          coins,
          isLargeGift,
          contributorUsername: senderUsername,
          giftEmoji,
          streakCount,
          multiplier: pkMultiplier,
          createdAt: now,
        }
      : curr.lastImpact;

    this.rooms = {
      ...this.rooms,
      [sessionId]: {
        ...curr,
        giftStreaks: nextStreaks,
        lastImpact: nextImpact,
        activeStreakCount: Math.max(curr.activeStreakCount, streakCount),
      },
    };
    this.emit();
    this.schedulePrune(sessionId, 750);
  }

  public publishScoreImpact(params: {
    sessionId: string;
    side: LiveInteractionSide;
    pointsDelta: number;
    contributorUsername: string;
    giftEmoji?: string;
    multiplier?: number;
  }): void {
    const {
      sessionId,
      side,
      pointsDelta,
      contributorUsername,
      giftEmoji = '⚡',
      multiplier = 1,
    } = params;
    if (!sessionId || pointsDelta <= 0) return;

    const now = Date.now();
    const curr = this.ensureRoom(sessionId);
    const nextImpact: PkScoreImpactEvent = {
      id: `imp_${now}_${Math.floor(Math.random() * 10000)}`,
      sessionId,
      side,
      pointsDelta,
      coins: pointsDelta,
      isLargeGift: pointsDelta >= 150,
      contributorUsername,
      giftEmoji,
      streakCount: 1,
      multiplier,
      createdAt: now,
    };

    this.rooms = {
      ...this.rooms,
      [sessionId]: {
        ...curr,
        lastImpact: nextImpact,
      },
    };
    this.emit();
    this.schedulePrune(sessionId, 750);
  }

  public getRoomSnapshot = (sessionId?: string): LiveBattleFeedRoomState => {
    if (!sessionId) return EMPTY_ROOM_STATE;
    return this.rooms[sessionId] ?? EMPTY_ROOM_STATE;
  };

  public subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
}

export const liveBattleFeed = new LiveBattleFeedBus();

export function useLiveBattleFeed(sessionId?: string): LiveBattleFeedRoomState {
  return useSyncExternalStore(
    liveBattleFeed.subscribe,
    () => liveBattleFeed.getRoomSnapshot(sessionId),
    () => EMPTY_ROOM_STATE
  );
}
