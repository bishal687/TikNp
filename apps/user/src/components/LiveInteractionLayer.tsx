import React, { useEffect, useRef } from 'react';
import { Flame, Heart, Sparkles, Zap } from 'lucide-react';
import { useLiveBattleFeed } from '../engine/liveBattleFeed';
import { playPkLargeGiftSfx } from '../services/AVYRAEffects';
import { formatT, useAVYRAI18n } from '../i18n/translations';

export interface LiveInteractionLayerProps {
  sessionId: string;
  hasPk?: boolean;
  isCompact?: boolean;
  soundEnabled?: boolean;
  className?: string;
}

const LARGE_PK_GIFT_COINS_THRESHOLD = 100;

/**
 * LiveInteractionLayer
 * Subscribes to the real-time live battle feed and renders subtle,
 * non-intrusive 3D pop-up animations for viewer activity ('Likes' & 'Gift Streaks')
 * synchronized with high-energy PK stadium drum-roll & crowd-cheer cues.
 */
export const LiveInteractionLayer: React.FC<LiveInteractionLayerProps> = ({
  sessionId,
  hasPk = false,
  isCompact = false,
  soundEnabled = true,
  className = '',
}) => {
  const { t } = useAVYRAI18n();
  const { likes, giftStreaks } = useLiveBattleFeed(sessionId);
  const syncedLargeKeysRef = useRef<Set<string>>(new Set());

  // Synchronize high-energy PK sound effects (drum roll + crowd cheer) on the exact
  // animation frame a large gift or 3x+ combo streak enters the 3D interaction stage.
  useEffect(() => {
    if (!hasPk || !soundEnabled || giftStreaks.length === 0) return;

    const pendingCues = giftStreaks.filter((streak) => {
      const isLarge =
        streak.isLargeGift ||
        streak.lastDropCoins >= LARGE_PK_GIFT_COINS_THRESHOLD ||
        streak.pointsDelta >= 150 ||
        streak.streakCount >= 3;
      if (!isLarge) return false;
      const syncKey = `${streak.id}:${streak.streakCount}`;
      return !syncedLargeKeysRef.current.has(syncKey);
    });

    if (pendingCues.length === 0) return;

    const rafId = window.requestAnimationFrame(() => {
      pendingCues.forEach((streak) => {
        const syncKey = `${streak.id}:${streak.streakCount}`;
        if (syncedLargeKeysRef.current.has(syncKey)) return;
        syncedLargeKeysRef.current.add(syncKey);
        if (syncedLargeKeysRef.current.size > 48) {
          const oldest = syncedLargeKeysRef.current.values().next().value;
          if (oldest) syncedLargeKeysRef.current.delete(oldest);
        }

        playPkLargeGiftSfx({
          coins: Math.max(streak.lastDropCoins || 0, streak.coins || 0),
          streakCount: streak.streakCount,
          pointsDelta: streak.pointsDelta,
          side: streak.side,
          enabled: soundEnabled,
        });
      });
    });

    return () => window.cancelAnimationFrame(rafId);
  }, [giftStreaks, hasPk, soundEnabled]);

  if (likes.length === 0 && giftStreaks.length === 0) {
    return null;
  }

  const streakTopClass = isCompact
    ? 'top-[96px]'
    : hasPk
      ? 'top-[246px] sm:top-[254px]'
      : 'top-[132px]';

  const likeBottomClass = isCompact ? 'bottom-20 right-3' : 'bottom-24 right-14';

  return (
    <div
      aria-hidden="true"
      className={`absolute inset-0 pointer-events-none z-[var(--z-fx)] overflow-hidden select-none scene-3d ${className}`}
    >
      {/* Subtle 3D Gift Streak Pop-Ups (Left Safe Edge) */}
      {giftStreaks.length > 0 && (
        <div
          className={`absolute left-3 ${streakTopClass} flex flex-col items-start gap-1.5 max-w-[68%] sm:max-w-[276px]`}
        >
          {giftStreaks.map((streak) => {
            const isCyan = streak.side === 'opponent';
            const isRed = streak.side === 'host';
            const isMega =
              hasPk &&
              (streak.isLargeGift ||
                streak.lastDropCoins >= LARGE_PK_GIFT_COINS_THRESHOLD ||
                streak.pointsDelta >= 150 ||
                streak.streakCount >= 3);

            return (
              <div
                key={`${streak.id}_${streak.streakCount}`}
                className={`${
                  isMega ? 'live-3d-mega-streak-pop lg-crystal' : 'live-3d-streak-pop lg-floating'
                } relative inline-flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-2xl border shadow-[0_12px_26px_-10px_rgba(0,0,0,0.65)] overflow-hidden`}
                style={{
                  background: isMega
                    ? isCyan
                      ? 'linear-gradient(135deg, rgba(8,24,38,0.9), rgba(37,244,238,0.28))'
                      : 'linear-gradient(135deg, rgba(32,10,24,0.9), rgba(255,209,102,0.26))'
                    : isCyan
                      ? 'linear-gradient(135deg, rgba(11,22,34,0.8), rgba(37,244,238,0.18))'
                      : isRed
                        ? 'linear-gradient(135deg, rgba(24,8,18,0.8), rgba(242,56,104,0.2))'
                        : 'linear-gradient(135deg, rgba(16,11,29,0.8), rgba(255,209,102,0.16))',
                  borderColor: isMega
                    ? 'rgba(255, 209, 102, 0.78)'
                    : isCyan
                      ? 'rgba(37, 244, 238, 0.42)'
                      : isRed
                        ? 'rgba(242, 56, 104, 0.46)'
                        : 'rgba(255, 209, 102, 0.4)',
                }}
              >
                {isMega && (
                  <span
                    aria-hidden="true"
                    className="pk-mega-shockwave absolute inset-0 pointer-events-none rounded-2xl"
                  />
                )}
                <span
                  className={`relative z-[var(--z-stage)] w-7 h-7 rounded-xl bg-black/50 border flex items-center justify-center text-base shrink-0 shadow-inner ${
                    isMega ? 'border-[#FFD166]/70' : 'border-white/15'
                  }`}
                >
                  {streak.giftEmoji}
                </span>

                <div className="relative z-[var(--z-stage)] min-w-0 leading-tight">
                  <div className="flex items-center gap-1 text-[11px] font-bold text-white truncate">
                    {isMega && (
                      <Sparkles
                        size={10}
                        className="text-[#FFD166] shrink-0"
                      />
                    )}
                    <span className="truncate max-w-[92px]">
                      @{streak.senderUsername}
                    </span>
                    <span className="text-white/55">Â·</span>
                    <span className="text-white/85 truncate">{streak.giftName}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px] font-mono-num tabular-nums">
                    <span className="inline-flex items-center gap-0.5 font-black text-[#FFD166]">
                      <Flame size={10} className="shrink-0" />
                      {formatT(t.liveInterStreakLabel, {
                        count: streak.streakCount,
                      })}
                    </span>
                    {(streak.pkMultiplier ?? 1) > 1 && (
                      <span className="inline-flex items-center gap-0.5 font-extrabold text-[#25F4EE]">
                        <Zap size={9} />
                        {streak.pkMultiplier}Ã—
                      </span>
                    )}
                    <span className="text-white/80 font-bold">
                      +{streak.pointsDelta.toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Subtle 3D Viewer Likes Pop-Ups (Right Safe Margin above Dock) */}
      {likes.length > 0 && (
        <div
          className={`absolute ${likeBottomClass} flex flex-col items-end gap-1.5 w-44`}
        >
          {likes.map((like) => (
            <div
              key={like.id}
              className="live-3d-like-pop lg-floating inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/52 border border-white/15 text-[10px] text-white/95 shadow-[0_8px_20px_-6px_rgba(242,56,104,0.45)]"
              style={{
                marginRight: `${Math.max(0, 14 + like.xOffsetPx)}px`,
              }}
            >
              <span className="w-5 h-5 rounded-full bg-[#F23868]/25 border border-[#F23868]/50 flex items-center justify-center shrink-0">
                {like.emoji === 'â¤ï¸' ? (
                  <Heart size={11} className="text-[#FF5E7E]" fill="#FF5E7E" />
                ) : (
                  <span className="text-[11px] leading-none">{like.emoji}</span>
                )}
              </span>
              <span className="font-semibold truncate max-w-[78px]">
                @{like.senderUsername}
              </span>
              <span className="font-mono-num tabular-nums font-black text-[#FF8FB1] shrink-0">
                {like.clusterCount > 1
                  ? formatT(t.liveInterLikeCluster, { count: like.clusterCount })
                  : t.liveInterLikeSingle}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

