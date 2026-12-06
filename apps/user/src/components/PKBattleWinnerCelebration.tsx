import React, { useEffect, useMemo, useRef } from 'react';
import { Award, Crown, RotateCcw, Share2, Sparkles, Trophy, X } from 'lucide-react';
import { LiveSession, SupporterEntry } from '../types/AVYRA';
import { CreatorAvatar } from './CommonComponents';
import { playPkSpatialSfx } from '../services/AVYRAEffects';
import { formatT, useAVYRAI18n } from '../i18n/translations';

export interface PKBattleWinnerCelebrationProps {
  session: LiveSession;
  supporters: SupporterEntry[];
  isHost?: boolean;
  compact?: boolean;
  particleCount?: number;
  soundEnabled?: boolean;
  playVictorySound?: boolean;
  onOpenRecap?: () => void;
  onRematch?: () => void;
  onShareResult?: () => void;
  onClosePk: () => void;
}

interface ConfettiRibbon {
  id: number;
  leftPct: number;
  delaySec: number;
  durationSec: number;
  widthPx: number;
  heightPx: number;
  color: string;
  driftPx: number;
  spinXDeg: number;
  spinYDeg: number;
  isStar: boolean;
}

const GoldTrophy3DSvg: React.FC<{
  winnerSide: 'host' | 'opponent' | 'draw';
  size?: number;
}> = ({ winnerSide, size = 86 }) => {
  const accentGlow =
    winnerSide === 'host'
      ? '#F23868'
      : winnerSide === 'opponent'
        ? '#25F4EE'
        : '#FFD166';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
      className="drop-shadow-[0_12px_24px_rgba(255,209,102,0.5)]"
    >
      <defs>
        <linearGradient id="pkTrophyGoldMain" x1="20" y1="14" x2="100" y2="96" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF3B0" />
          <stop offset="35%" stopColor="#FFD166" />
          <stop offset="72%" stopColor="#F59E0B" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
        <linearGradient id="pkTrophyCupHighlight" x1="36" y1="18" x2="72" y2="68" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#FFD166" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="pkTrophyPedestal" x1="34" y1="88" x2="86" y2="112" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B255E" />
          <stop offset="50%" stopColor="#1D1234" />
          <stop offset="100%" stopColor="#090612" />
        </linearGradient>
      </defs>

      {/* Halo Ring behind Cup */}
      <circle
        cx="60"
        cy="48"
        r="40"
        stroke={accentGlow}
        strokeOpacity="0.38"
        strokeWidth="2.5"
        strokeDasharray="6 5"
      />

      {/* Left & Right 3D Handles */}
      <path
        d="M34 26C21 26 17 39 23 49C27 56 34 57 39 56"
        stroke="url(#pkTrophyGoldMain)"
        strokeWidth="6.5"
        strokeLinecap="round"
      />
      <path
        d="M86 26C99 26 103 39 97 49C93 56 86 57 81 56"
        stroke="url(#pkTrophyGoldMain)"
        strokeWidth="6.5"
        strokeLinecap="round"
      />

      {/* Main Cup Body */}
      <path
        d="M34 19H86L82 51C80 65 71 74 60 74C49 74 40 65 38 51L34 19Z"
        fill="url(#pkTrophyGoldMain)"
        stroke="#FFF7CC"
        strokeWidth="1.5"
      />

      {/* Cup Specular Reflection */}
      <path
        d="M41 23H54L52 53C51 60 53 66 56 69C48 67 43 60 42 50L41 23Z"
        fill="url(#pkTrophyCupHighlight)"
      />

      {/* Center Victory Star Emblem */}
      <path
        d="M60 32L63.6 40.3L72.6 41.2L65.8 47.2L67.8 56L60 51.3L52.2 56L54.2 47.2L47.4 41.2L56.4 40.3L60 32Z"
        fill="#FFFBEB"
        stroke="#B45309"
        strokeWidth="1.2"
      />

      {/* Trophy Stem */}
      <path
        d="M54 73H66L68 88H52L54 73Z"
        fill="url(#pkTrophyGoldMain)"
      />
      <ellipse cx="60" cy="87" rx="14" ry="4" fill="#FFD166" />

      {/* Engraved Pedestal */}
      <rect
        x="34"
        y="89"
        width="52"
        height="19"
        rx="5"
        fill="url(#pkTrophyPedestal)"
        stroke="#FFD166"
        strokeWidth="1.8"
      />
      <rect x="44" y="95" width="32" height="7" rx="2.5" fill="#FFD166" fillOpacity="0.92" />
    </svg>
  );
};

/**
 * PKBattleWinnerCelebration
 * Unified 3D-animated confetti & trophy celebration overlay displayed when a live PK battle ends.
 * Determines winner directly from existing PK score totals (hostScore vs opponentScore).
 */
export const PKBattleWinnerCelebration: React.FC<PKBattleWinnerCelebrationProps> = ({
  session,
  supporters,
  isHost = false,
  compact = false,
  particleCount,
  soundEnabled = true,
  playVictorySound = true,
  onOpenRecap,
  onRematch,
  onShareResult,
  onClosePk,
}) => {
  const { t } = useAVYRAI18n();
  const pk = session.pkBattle;
  const fanfareRoundRef = useRef<number | null>(null);

  const effectiveWinner: 'host' | 'opponent' | 'draw' = useMemo(() => {
    if (!pk) return 'draw';
    if (pk.hostScore > pk.opponentScore) return 'host';
    if (pk.opponentScore > pk.hostScore) return 'opponent';
    return pk.winnerSide ?? 'draw';
  }, [pk]);

  const confettiTotal = particleCount ?? (compact ? 32 : 58);

  const confettiRibbons = useMemo<ConfettiRibbon[]>(() => {
    const palette =
      effectiveWinner === 'host'
        ? ['#F23868', '#FF7B54', '#FFD166', '#FFF3B0', '#FFFFFF']
        : effectiveWinner === 'opponent'
          ? ['#25F4EE', '#38BDF8', '#FFD166', '#A78BFA', '#FFFFFF']
          : ['#FFD166', '#F23868', '#25F4EE', '#FFF3B0', '#FFFFFF'];

    return Array.from({ length: confettiTotal }).map((_, idx) => ({
      id: idx,
      leftPct: (idx * 29 + (idx % 5) * 7) % 100,
      delaySec: ((idx * 13) % 140) / 100,
      durationSec: 2.3 + ((idx * 19) % 14) / 10,
      widthPx: idx % 4 === 0 ? 10 : 6 + (idx % 5),
      heightPx: idx % 4 === 0 ? 10 : 11 + (idx % 7),
      color: palette[idx % palette.length],
      driftPx: ((idx % 2 === 0 ? 1 : -1) * (14 + (idx % 24))),
      spinXDeg: 360 + (idx % 3) * 180,
      spinYDeg: 240 + (idx % 4) * 180,
      isStar: idx % 6 === 0,
    }));
  }, [confettiTotal, effectiveWinner]);

  // Play celebratory victory fanfare once per completed PK round
  useEffect(() => {
    if (!playVictorySound || !pk || pk.status !== 'ended') return;
    if (fanfareRoundRef.current === pk.roundNumber) return;
    fanfareRoundRef.current = pk.roundNumber;
    playPkSpatialSfx('victory', soundEnabled);
  }, [pk, playVictorySound, soundEnabled]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClosePk();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClosePk]);

  if (!pk || pk.status !== 'ended') return null;

  const isDraw = effectiveWinner === 'draw';
  const isHostWin = effectiveWinner === 'host';
  const winnerName = isHostWin ? session.hostName : pk.opponentName;
  const winnerUsername = isHostWin ? session.hostUsername : pk.opponentUsername;
  const totalScore = pk.hostScore + pk.opponentScore;
  const marginPts = Math.abs(pk.hostScore - pk.opponentScore);
  const hostPct =
    totalScore === 0
      ? 50
      : Math.max(8, Math.min(92, Math.round((pk.hostScore / totalScore) * 100)));
  const oppPct = 100 - hostPct;

  const teamAura = isDraw
    ? 'rgba(255, 209, 102, 0.44)'
    : isHostWin
      ? 'rgba(242, 56, 104, 0.48)'
      : 'rgba(37, 244, 238, 0.44)';
  const accentBorder = isDraw
    ? 'border-[#FFD166]/75'
    : isHostWin
      ? 'border-[#F23868]/70'
      : 'border-[#25F4EE]/70';

  const topMvp = supporters[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.pkCelebrationAria}
      className="absolute inset-0 z-[var(--z-celebration)] pointer-events-none flex items-center justify-center p-3 sm:p-4 overflow-hidden scene-3d"
    >
      {/* 3D Animated Confetti Shower */}
      <div
        aria-hidden="true"
        className="pk-confetti-3d-stage absolute inset-0 pointer-events-none overflow-hidden"
      >
        {confettiRibbons.map((piece) => (
          <span
            key={piece.id}
            className="pk-confetti-3d-piece absolute -top-4 shadow-sm"
            style={
              {
                left: `${piece.leftPct}%`,
                width: `${piece.widthPx}px`,
                height: `${piece.heightPx}px`,
                backgroundColor: piece.color,
                borderRadius: piece.isStar ? '9999px' : '2px',
                animationDelay: `${piece.delaySec}s`,
                animationDuration: `${piece.durationSec}s`,
                '--confetti-drift-x': `${piece.driftPx}px`,
                '--confetti-spin-x': `${piece.spinXDeg}deg`,
                '--confetti-spin-y': `${piece.spinYDeg}deg`,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* Central 3D Trophy & Winner Showcase Card */}
      <div
        className={`pointer-events-auto relative w-full ${
          compact ? 'max-w-[332px] p-4' : 'max-w-[366px] p-5'
        } rounded-3xl lg-dark lg-crystal bg-[#0F0A1C]/90 border ${accentBorder} text-white text-center space-y-3 gift-pop-3d overflow-hidden`}
        style={{
          boxShadow: `0 26px 68px rgba(0,0,0,0.85), 0 0 42px ${teamAura}, inset 0 1px 0 rgba(255,255,255,0.22)`,
        }}
      >
        {/* Top Ambient Spotlight Glow */}
        <div
          aria-hidden="true"
          className="absolute -top-16 left-1/2 -translate-x-1/2 w-64 h-44 rounded-full blur-2xl pointer-events-none"
          style={{ background: teamAura }}
        />

        {/* Top Header + Close Button */}
        <div className="relative z-[var(--z-stage)] flex items-center justify-between">
          <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-[#FFD166]">
            <Sparkles size={11} />
            <span>{t.pkCelebrationEyebrow}</span>
          </span>
          <button
            type="button"
            onClick={onClosePk}
            aria-label={t.modalCloseAria}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white/85 cursor-pointer transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* 3D Animated Trophy Stage + Winner Avatar Pedestal */}
        <div className="relative z-[var(--z-stage)] flex flex-col items-center pt-0.5">
          <div className="relative flex items-center justify-center">
            <div
              aria-hidden="true"
              className="pk-trophy-aura-spin absolute w-24 h-24 rounded-full border border-dashed border-[#FFD166]/45"
            />
            <div className="pk-trophy-3d-float relative">
              <GoldTrophy3DSvg winnerSide={effectiveWinner} size={compact ? 74 : 88} />
            </div>

            {/* Overlapping Winner Avatar Medal */}
            <div className="absolute -bottom-2 -right-4">
              {isDraw ? (
                <div className="flex items-center -space-x-2">
                  <div className="p-0.5 rounded-full bg-gradient-to-br from-[#F23868] to-[#FFD166] shadow-lg">
                    <CreatorAvatar displayName={session.hostName} size={32} />
                  </div>
                  <div className="p-0.5 rounded-full bg-gradient-to-br from-[#25F4EE] to-[#FFD166] shadow-lg">
                    <CreatorAvatar displayName={pk.opponentName} size={32} />
                  </div>
                </div>
              ) : (
                <div
                  className={`p-0.5 rounded-full shadow-xl ${
                    isHostWin
                      ? 'bg-gradient-to-br from-[#FFD166] via-[#F23868] to-[#FF7B54]'
                      : 'bg-gradient-to-br from-[#FFD166] via-[#25F4EE] to-[#38BDF8]'
                  }`}
                >
                  <CreatorAvatar displayName={winnerName} size={40} isLive />
                </div>
              )}
            </div>
          </div>

          <span className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-[#FFD166] to-[#FF7B54] text-[#090612] text-[11px] font-black uppercase tracking-wider shadow-lg tilt-badge-3d">
            <Trophy size={12} />
            <span>{isDraw ? t.pkDrawBadge : t.pkWinnerBadge}</span>
          </span>
        </div>

        {/* Winner Identity & Margin */}
        <div className="relative z-[var(--z-stage)] space-y-1">
          <h3 className="font-display text-lg font-extrabold tracking-tight text-white">
            {isDraw ? t.livePkDrawBanner : `@${winnerUsername}`}
          </h3>
          <div className="text-[11px] text-white/75 font-mono-num tabular-nums flex items-center justify-center gap-1.5 flex-wrap">
            {!isDraw && (
              <span className="font-bold text-[#FFD166]">
                {formatT(t.pkCelebrationMargin, { pts: marginPts.toLocaleString() })}
              </span>
            )}
            {!isDraw && <span className="text-white/35">Â·</span>}
            <span>
              {formatT(t.pkDurationMinShort, {
                min: Math.max(1, Math.round(pk.durationSec / 60)),
              })}
            </span>
            <span className="text-white/35">Â·</span>
            <span className="text-[#FFD166] font-bold">
              {totalScore.toLocaleString()} {t.coins}
            </span>
          </div>
        </div>

        {/* Score Breakdown Duel Panel */}
        <div className="relative z-[var(--z-stage)] space-y-2 text-left">
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div
              className={`p-2 rounded-2xl border ${
                isHostWin
                  ? 'bg-[#F23868]/24 border-[#FFD166]/65'
                  : 'bg-[#F23868]/14 border-[#F23868]/35'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[10px] font-bold text-[#FF8FB1]">
                <span className="truncate">@{session.hostUsername}</span>
                {isHostWin && <Crown size={11} className="text-[#FFD166] shrink-0" />}
              </div>
              <div className="font-mono-num tabular-nums font-black text-sm text-white mt-0.5">
                {pk.hostScore.toLocaleString()}
              </div>
            </div>

            <div
              className={`p-2 rounded-2xl border ${
                effectiveWinner === 'opponent'
                  ? 'bg-[#25F4EE]/22 border-[#FFD166]/65'
                  : 'bg-[#25F4EE]/12 border-[#25F4EE]/35'
              }`}
            >
              <div className="flex items-center justify-between gap-1 text-[10px] font-bold text-[#25F4EE]">
                <span className="truncate">@{pk.opponentUsername}</span>
                {effectiveWinner === 'opponent' && (
                  <Crown size={11} className="text-[#FFD166] shrink-0" />
                )}
              </div>
              <div className="font-mono-num tabular-nums font-black text-sm text-white mt-0.5">
                {pk.opponentScore.toLocaleString()}
              </div>
            </div>
          </div>

          <div className="relative h-2 rounded-full bg-black/75 overflow-hidden flex border border-white/15">
            <div
              className="h-full bg-gradient-to-r from-[#F23868] to-[#FF7B54] transition-[width] duration-300"
              style={{ width: `${hostPct}%` }}
            />
            <div
              className="h-full bg-gradient-to-r from-[#38BDF8] to-[#25F4EE] transition-[width] duration-300"
              style={{ width: `${oppPct}%` }}
            />
          </div>
        </div>

        {/* Top Contributor MVP Callout */}
        {topMvp && (
          <div className="relative z-[var(--z-stage)] flex items-center justify-center gap-1.5 text-[11px] text-[#FFD166] font-medium">
            <Award size={13} className="shrink-0" />
            <span>{t.pkTopContribLabel}</span>
            <strong className="text-white truncate max-w-[110px]">
              @{topMvp.username}
            </strong>
            <span className="font-mono-num tabular-nums font-bold">
              ({topMvp.coinsContributed.toLocaleString()} ðŸª™)
            </span>
          </div>
        )}

        {/* Action Buttons (>= 44px touch targets, single-line labels) */}
        <div className="relative z-[var(--z-stage)] flex flex-wrap items-center justify-center gap-2 pt-1">
          {onOpenRecap && (
            <button
              type="button"
              onClick={onOpenRecap}
              className="min-h-[44px] px-3.5 py-2 rounded-full bg-white/12 hover:bg-white/22 border border-white/15 text-white text-xs font-bold whitespace-nowrap cursor-pointer active:scale-95 transition-all"
            >
              {t.pkRecapReplayBtn}
            </button>
          )}
          {onShareResult && (
            <button
              type="button"
              onClick={onShareResult}
              className="min-h-[44px] px-3.5 py-2 rounded-full bg-[#25F4EE] hover:brightness-110 text-[#090612] text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer active:scale-95 transition-all"
            >
              <Share2 size={13} />
              <span>{t.liveBattleShareCard}</span>
            </button>
          )}
          {isHost && onRematch && (
            <button
              type="button"
              onClick={onRematch}
              className="min-h-[44px] px-4 py-2 rounded-full bg-gradient-to-r from-[#F23868] to-[#9B5DE5] text-white text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer btn-3d"
            >
              <RotateCcw size={13} />
              <span>{t.liveRematch}</span>
            </button>
          )}
          {!onOpenRecap && (
            <button
              type="button"
              onClick={onClosePk}
              className="min-h-[44px] px-4 py-2 rounded-full bg-white/12 hover:bg-white/22 border border-white/15 text-white text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              {t.pkDismissBtn}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

