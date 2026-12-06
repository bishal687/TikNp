import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Award,
  Crown,
  Flame,
  HelpCircle,
  History,
  Play,
  RotateCcw,
  Sparkles,
  Swords,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import {
  CreatorProfile,
  LiveChatMessage,
  LivePkBattle,
  LiveSession,
  PkBattleHistoryRecord,
  SupporterEntry,
} from '../types/AVYRA';
import { CreatorAvatar } from './CommonComponents';
import { formatT, useAVYRAI18n } from '../i18n/translations';
import { PkScoreImpactEvent, useLiveBattleFeed } from '../engine/liveBattleFeed';

export interface FloatingReactionItem {
  id: number;
  emoji: string;
  leftPct: number;
  tiltDeg: number;
}

export const LiveSkeletonStage: React.FC = () => (
  <div className="relative w-full h-full bg-[#090612] p-4 flex flex-col justify-between overflow-hidden">
    <div className="flex items-center justify-between pt-14">
      <div className="h-9 w-40 rounded-full skeleton-3d" />
      <div className="flex gap-1.5">
        <div className="h-8 w-14 rounded-full skeleton-3d" />
        <div className="h-8 w-14 rounded-full skeleton-3d" />
      </div>
    </div>
    <div className="my-auto mx-auto w-56 h-56 rounded-3xl skeleton-3d flex items-center justify-center">
      <div className="w-14 h-14 rounded-full skeleton-3d" />
    </div>
    <div className="space-y-2.5 pb-4">
      <div className="h-6 w-48 rounded-2xl skeleton-3d" />
      <div className="h-6 w-60 rounded-2xl skeleton-3d" />
      <div className="h-10 w-full rounded-full skeleton-3d" />
    </div>
  </div>
);

const formatPkClock = (sec: number): string => {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

export const PkBattleBanner: React.FC<{
  pk: LivePkBattle;
  inSurge: boolean;
  fps?: number;
  qualityTier?: 'high' | 'balanced' | 'eco';
  onOpenTutorial: () => void;
}> = ({ pk, inSurge, onOpenTutorial }) => {
  const { t } = useAVYRAI18n();
  const isEnded = pk.status === 'ended';
  const isMatchPoint = !isEnded && pk.remainingSec <= 15 && pk.remainingSec > 0;
  const hostStreak = pk.hostWinStreak ?? 0;
  const label = isEnded
    ? pk.winnerSide === 'host'
      ? t.pkVictoryRed
      : pk.winnerSide === 'opponent'
        ? t.pkVictoryCyan
        : t.pkDrawMatch
    : isMatchPoint
      ? t.pkMatchPoint
      : inSurge
        ? t.pkPowerSurgeActive
        : t.pkBattleInProgress;

  return (
    <div
      className={`mx-auto w-fit max-w-full px-3 py-1 rounded-full feed-glass-pill border text-[10px] font-extrabold tracking-wider uppercase flex items-center gap-1.5 transition-all feed-text-shadow ${
        isEnded
          ? 'border-[#FFD166]/80 bg-[#FFD166]/20 text-[#FFD166]'
          : inSurge || isMatchPoint
            ? 'border-[#F23868]/80 bg-[#F23868]/25 text-white pk-surge-glow'
            : 'border-white/25 text-white'
      }`}
    >
      <span className="px-1.5 py-[1px] rounded-full bg-white/15 font-mono-num text-[9px] text-[#FFD166] shrink-0">
        R{pk.roundNumber}
      </span>
      {hostStreak > 0 && (
        <span className="inline-flex items-center gap-0.5 px-1.5 py-[1px] rounded-full bg-[#FF7B54]/85 text-white font-mono-num text-[9px] shrink-0">
          <Flame size={9} /> {hostStreak}
        </span>
      )}
      <Swords size={11} className={inSurge ? 'text-[#FFD166] shrink-0' : 'text-[#25F4EE] shrink-0'} />
      <span className="truncate">{label}</span>
      <span
        className={`px-2 py-[1px] rounded-full font-mono-num text-[10px] font-black shrink-0 ${
          isEnded
            ? 'bg-[#FFD166] text-[#090612]'
            : isMatchPoint || inSurge
              ? 'bg-[#EF4444]/90 text-white'
              : 'feed-glass-pill-gold text-[#FFD166]'
        }`}
      >
        {isEnded ? t.liveTimeUp : formatPkClock(pk.remainingSec)}
      </span>
      <button
        type="button"
        onClick={onOpenTutorial}
        aria-label={t.pkOpenTutorialAria}
        className="w-5 h-5 rounded-full bg-white/12 hover:bg-white/25 flex items-center justify-center text-[#25F4EE] hover:text-white cursor-pointer shrink-0 transition-colors"
      >
        <HelpCircle size={11} />
      </button>
    </div>
  );
};

export const PkPowerSurgeMeter: React.FC<{
  pk: LivePkBattle;
  inSurge: boolean;
  leadChangedPulse: boolean;
  glowIntensityClass: string;
  hostUsername?: string;
  lastImpact?: PkScoreImpactEvent | null;
}> = ({ pk, inSurge, leadChangedPulse, glowIntensityClass, hostUsername, lastImpact }) => {
  const { t } = useAVYRAI18n();
  const prevScoresRef = React.useRef<{ host: number; opp: number; round: number; oppId: string }>({
    host: pk.hostScore,
    opp: pk.opponentScore,
    round: pk.roundNumber,
    oppId: pk.opponentId,
  });
  const [hostDelta, setHostDelta] = useState<{ key: number; value: number } | null>(null);
  const [oppDelta, setOppDelta] = useState<{ key: number; value: number } | null>(null);

  useEffect(() => {
    const prev = prevScoresRef.current;
    const isSameMatch = prev.round === pk.roundNumber && prev.oppId === pk.opponentId;
    if (isSameMatch) {
      const hDiff = pk.hostScore - prev.host;
      const oDiff = pk.opponentScore - prev.opp;
      if (hDiff > 0) {
        setHostDelta({ key: Date.now() + Math.random(), value: hDiff });
      }
      if (oDiff > 0) {
        setOppDelta({ key: Date.now() + Math.random() + 0.1, value: oDiff });
      }
    }
    prevScoresRef.current = {
      host: pk.hostScore,
      opp: pk.opponentScore,
      round: pk.roundNumber,
      oppId: pk.opponentId,
    };
  }, [pk.hostScore, pk.opponentScore, pk.roundNumber, pk.opponentId]);

  useEffect(() => {
    if (!hostDelta) return;
    const timer = window.setTimeout(() => setHostDelta(null), 1200);
    return () => window.clearTimeout(timer);
  }, [hostDelta]);

  useEffect(() => {
    if (!oppDelta) return;
    const timer = window.setTimeout(() => setOppDelta(null), 1200);
    return () => window.clearTimeout(timer);
  }, [oppDelta]);

  const total = pk.hostScore + pk.opponentScore;
  const hostPct = total === 0 ? 50 : Math.max(8, Math.min(92, Math.round((pk.hostScore / total) * 100)));
  const oppPct = 100 - hostPct;
  const diff = Math.abs(pk.hostScore - pk.opponentScore);
  const leader: 'host' | 'opponent' | 'tie' =
    pk.hostScore > pk.opponentScore ? 'host' : pk.opponentScore > pk.hostScore ? 'opponent' : 'tie';
  const surgeMult = pk.surgeMultiplier ?? 2;
  const hostHit = Boolean(hostDelta) || lastImpact?.side === 'host';
  const oppHit = Boolean(oppDelta) || lastImpact?.side === 'opponent';

  return (
    <div
      className={`pk-score-hud-3d relative px-3 py-2 rounded-2xl feed-glass-surface transition-transform duration-300 ${
        leadChangedPulse
          ? 'scale-[1.02] border-[#FFD166]/85 shadow-[0_0_24px_rgba(255,209,102,0.45)]'
          : inSurge
            ? 'border-[#F23868]/80 pk-surge-glow'
            : 'border-white/20'
      }`}
    >
      {/* Translucent Competitive Gift-Score Counter Row */}
      <div className="flex items-center justify-between gap-2 mb-1.5">
        {/* Red Team Prominent Gold-Glass Score Pill */}
        <div className="relative flex items-center gap-1.5 min-w-0">
          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full feed-glass-pill-gold feed-text-shadow ${
              hostDelta ? 'pk-score-bump ring-1 ring-[#FFD166]/70' : ''
            }`}
          >
            {leader === 'host' && (
              <Crown size={12} className="text-[#FFD166] shrink-0 drop-shadow-[0_0_6px_rgba(255,209,102,0.75)]" />
            )}
            <span
              key={`h-${pk.hostScore}`}
              className={`font-mono-num tabular-nums text-xs sm:text-sm font-black ${
                hostDelta ? 'text-[#FFD166]' : 'text-white'
              }`}
            >
              {pk.hostScore.toLocaleString()}
            </span>
          </div>
          <span className="text-[10px] font-bold text-[#FF8FB1] font-mono-num feed-text-shadow">
            {hostPct}%
          </span>
          {hostUsername && (
            <span className="hidden sm:inline text-[10px] text-white/75 truncate max-w-[72px] feed-text-shadow">
              @{hostUsername}
            </span>
          )}
          {hostDelta && (
            <span
              key={hostDelta.key}
              className="absolute -top-4 left-2 px-1.5 py-0.5 rounded-full bg-[#F23868] text-white font-mono-num text-[10px] font-black shadow-lg pk-delta-rise pointer-events-none whitespace-nowrap"
            >
              +{hostDelta.value.toLocaleString()} âš¡
            </span>
          )}
        </div>

        {/* Center Differential / Surge Pill */}
        <div className="shrink-0">
          {leadChangedPulse ? (
            <span className="px-2 py-0.5 rounded-full bg-[#FFD166] text-[#090612] text-[10px] font-black uppercase tracking-wide whitespace-nowrap shadow">
              {t.pkLeadChange}
            </span>
          ) : inSurge ? (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gradient-to-r from-[#FFD166] to-[#FF7B54] text-[#090612] text-[10px] font-black font-mono-num uppercase whitespace-nowrap shadow">
              <Zap size={10} fill="currentColor" /> {surgeMult}Ã— {t.liveSurgeActive}
            </span>
          ) : diff === 0 ? (
            <span className="px-2.5 py-0.5 rounded-full feed-glass-pill text-white/90 text-[10px] font-extrabold tracking-wider uppercase whitespace-nowrap">
              {t.pkTied}
            </span>
          ) : (
            <span
              className={`px-2 py-0.5 rounded-full font-mono-num text-[10px] font-extrabold whitespace-nowrap border backdrop-blur-md ${
                leader === 'host'
                  ? 'bg-[#F23868]/25 border-[#F23868]/50 text-[#FF8FB1]'
                  : 'bg-[#25F4EE]/20 border-[#25F4EE]/50 text-[#25F4EE]'
              }`}
            >
              {leader === 'host' ? 'â—€ ' : ''}
              {formatT(t.pkLeadBy, { pts: diff.toLocaleString() })}
              {leader === 'opponent' ? ' â–¶' : ''}
            </span>
          )}
        </div>

        {/* Cyan Team Prominent Gold-Glass Score Pill */}
        <div className="relative flex items-center justify-end gap-1.5 min-w-0">
          <span className="text-[10px] font-bold text-[#25F4EE] font-mono-num feed-text-shadow">
            {oppPct}%
          </span>
          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full feed-glass-pill-gold feed-text-shadow ${
              oppDelta ? 'pk-score-bump ring-1 ring-[#FFD166]/70' : ''
            }`}
          >
            <span
              key={`o-${pk.opponentScore}`}
              className={`font-mono-num tabular-nums text-xs sm:text-sm font-black ${
                oppDelta ? 'text-[#FFD166]' : 'text-white'
              }`}
            >
              {pk.opponentScore.toLocaleString()}
            </span>
            {leader === 'opponent' && (
              <Crown size={12} className="text-[#FFD166] shrink-0 drop-shadow-[0_0_6px_rgba(255,209,102,0.75)]" />
            )}
          </div>
          {oppDelta && (
            <span
              key={oppDelta.key}
              className="absolute -top-4 right-2 px-1.5 py-0.5 rounded-full bg-[#25F4EE] text-[#090612] font-mono-num text-[10px] font-black shadow-lg pk-delta-rise pointer-events-none whitespace-nowrap"
            >
              +{oppDelta.value.toLocaleString()} âš¡
            </span>
          )}
        </div>
      </div>

      {/* Real-Time Translucent 3D Tug-of-War Battle Progress Bar */}
      <div className="relative h-3 rounded-full bg-black/45 overflow-hidden flex border border-white/25 shadow-inner">
        <div
          className={`relative h-full bg-gradient-to-r from-[#F23868]/95 via-[#FF5E7E]/95 to-[#FF7B54]/95 transition-[width] duration-300 ease-out overflow-hidden ${glowIntensityClass}`}
          style={{ width: `${hostPct}%` }}
        >
          {hostHit && (
            <span
              key={`beam-h-${hostDelta?.key ?? lastImpact?.id}`}
              aria-hidden="true"
              className="pk-beam-sweep absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-transparent via-white/80 to-transparent"
            />
          )}
        </div>
        <div
          className={`relative h-full bg-gradient-to-r from-[#38BDF8]/95 via-[#25F4EE]/95 to-[#00E5D4]/95 transition-[width] duration-300 ease-out overflow-hidden ${glowIntensityClass}`}
          style={{ width: `${oppPct}%` }}
        >
          {oppHit && (
            <span
              key={`beam-o-${oppDelta?.key ?? lastImpact?.id}`}
              aria-hidden="true"
              className="pk-beam-sweep absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-transparent via-white/85 to-transparent"
            />
          )}
        </div>
        {/* 50% Midline Reference */}
        <div
          aria-hidden="true"
          className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[1px] bg-white/40 pointer-events-none"
        />
        {/* Live 3D Clash Spark Marker */}
        <div
          aria-hidden="true"
          className="absolute top-0 bottom-0 w-2.5 -ml-1.25 flex items-center justify-center transition-[left] duration-300 ease-out pointer-events-none"
          style={{ left: `${hostPct}%` }}
        >
          <span
            className={`w-1.5 h-full bg-white shadow-[0_0_12px_#fff,0_0_18px_#FFD166] ${
              inSurge || hostHit || oppHit ? 'pk-clash-spark' : ''
            }`}
          />
        </div>
      </div>
    </div>
  );
};

/**
 * Translucent 3D-Animated PK Battle Score-Tracking Visual Overlay for LiveRoomScreen
 * Incorporates feed-glass-pill-gold prominent score capsules, tilts perspective wings,
 * sweeps energy beams, and pops contributor strike arcs in real time.
 */
export const PkBattleScoreOverlay3D: React.FC<{
  session: LiveSession;
  inSurge: boolean;
}> = ({ session, inSurge }) => {
  const { t } = useAVYRAI18n();
  const { lastImpact } = useLiveBattleFeed(session.id);
  const pk = session.pkBattle;

  if (!pk || !pk.isActive || pk.status !== 'active') return null;

  const total = pk.hostScore + pk.opponentScore;
  const hostPct =
    total === 0
      ? 50
      : Math.max(8, Math.min(92, Math.round((pk.hostScore / total) * 100)));
  const oppPct = 100 - hostPct;
  const hostImpacted = lastImpact?.side === 'host';
  const oppImpacted = lastImpact?.side === 'opponent';
  const balanceTiltDeg = Math.max(-7, Math.min(7, (50 - hostPct) * 0.16));

  return (
    <div
      role="region"
      aria-label={t.pk3dMomentumLabel}
      className="pk-score-hud-3d pointer-events-none px-1 pt-0.5 space-y-1.5 select-none"
    >
      {/* Dynamic 3D Perspective Translucent Wings + Gold Score Capsules */}
      <div
        className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5 transition-transform duration-300 ease-out"
        style={{
          transform: `perspective(1000px) rotateZ(${balanceTiltDeg.toFixed(2)}deg)`,
        }}
      >
        {/* Left Team Red 3D Wing */}
        <div
          key={hostImpacted ? `h-wing-${lastImpact?.id}` : 'h-wing-idle'}
          className={`pk-wing-3d-left relative overflow-hidden rounded-2xl px-2.5 py-1 feed-glass-surface flex items-center justify-between gap-1.5 ${
            hostImpacted
              ? 'pk-wing-surge-left border-[#FFD166]/80 shadow-[0_8px_22px_rgba(242,56,104,0.4)]'
              : 'border-[#F23868]/35'
          }`}
        >
          {hostImpacted && (
            <span className="pk-beam-sweep absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-transparent via-white/50 to-transparent" />
          )}
          <div className="min-w-0 flex items-center gap-1.5">
            <span className="text-[10px] font-bold text-[#FF8FB1] truncate feed-text-shadow">
              @{session.hostUsername}
            </span>
            <span className="px-2 py-[1px] rounded-full feed-glass-pill-gold font-mono-num tabular-nums text-[11px] font-black text-white shrink-0">
              {pk.hostScore.toLocaleString()}
            </span>
          </div>
          <span className="font-mono-num tabular-nums text-[10px] font-extrabold text-[#FFD166] shrink-0 feed-text-shadow">
            {hostPct}%
          </span>
        </div>

        {/* Center 3D Fulcrum Orb */}
        <div
          className={`pk-orb-clash-3d w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
            inSurge
              ? 'bg-gradient-to-br from-[#F23868] to-[#FFD166] border border-white/80 text-white shadow-lg'
              : 'feed-glass-pill-gold text-[#FFD166]'
          }`}
        >
          <Swords size={12} />
        </div>

        {/* Right Team Cyan 3D Wing */}
        <div
          key={oppImpacted ? `o-wing-${lastImpact?.id}` : 'o-wing-idle'}
          className={`pk-wing-3d-right relative overflow-hidden rounded-2xl px-2.5 py-1 feed-glass-surface flex items-center justify-between gap-1.5 ${
            oppImpacted
              ? 'pk-wing-surge-right border-[#25F4EE]/80 shadow-[0_8px_22px_rgba(37,244,238,0.38)]'
              : 'border-[#25F4EE]/35'
          }`}
        >
          {oppImpacted && (
            <span className="pk-beam-sweep absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-transparent via-white/55 to-transparent" />
          )}
          <span className="font-mono-num tabular-nums text-[10px] font-extrabold text-[#25F4EE] shrink-0 feed-text-shadow">
            {oppPct}%
          </span>
          <div className="min-w-0 flex items-center justify-end gap-1.5">
            <span className="px-2 py-[1px] rounded-full feed-glass-pill-gold font-mono-num tabular-nums text-[11px] font-black text-white shrink-0">
              {pk.opponentScore.toLocaleString()}
            </span>
            <span className="text-[10px] font-bold text-[#25F4EE] truncate feed-text-shadow">
              @{pk.opponentUsername}
            </span>
          </div>
        </div>
      </div>

      {/* Real-Time 3D Contributor Gift Impact Arc */}
      {lastImpact && (
        <div
          key={lastImpact.id}
          className={`pk-contrib-arc flex ${
            lastImpact.side === 'host' ? 'justify-start pl-1' : 'justify-end pr-1'
          }`}
        >
          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border backdrop-blur-md text-[10px] font-bold shadow-xl ${
              lastImpact.side === 'host'
                ? 'bg-[#F23868]/80 border-[#FFD166]/75 text-white'
                : 'bg-[#25F4EE]/85 border-white/80 text-[#090612]'
            }`}
          >
            <span className="truncate max-w-[92px]">
              @{lastImpact.contributorUsername}
            </span>
            <span>Â·</span>
            <span className="font-mono-num tabular-nums font-black whitespace-nowrap">
              {formatT(t.pk3dContributedText, {
                emoji: lastImpact.giftEmoji,
                pts: lastImpact.pointsDelta.toLocaleString(),
              })}
            </span>
            {lastImpact.streakCount > 1 && (
              <span className="font-mono-num tabular-nums font-black opacity-95">
                Ã—{lastImpact.streakCount}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const PkDesktopScoreboardCard: React.FC<{
  session: LiveSession;
  onGiftSide: (side: 'host' | 'opponent') => void;
}> = ({ session, onGiftSide }) => {
  const { t } = useAVYRAI18n();
  const pk = session.pkBattle;
  if (!pk || !pk.isActive) return null;

  const total = pk.hostScore + pk.opponentScore;
  const hostPct = total === 0 ? 50 : Math.max(8, Math.min(92, Math.round((pk.hostScore / total) * 100)));
  const oppPct = 100 - hostPct;
  const inSurge = pk.status === 'active' && pk.remainingSec > 0 && pk.remainingSec <= (pk.surgeWindowSec ?? 30);
  const hostLeading = pk.hostScore > pk.opponentScore;
  const oppLeading = pk.opponentScore > pk.hostScore;

  return (
    <div className="px-5 py-3.5 border-b border-white/10 lg-dark bg-gradient-to-r from-[#F23868]/12 via-[#140F24] to-[#25F4EE]/12 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#FFD166]">
          <Swords size={12} className="text-[#F23868]" /> {t.pkLiveScoreboard}
        </span>
        <span
          className={`px-2 py-0.5 rounded-full font-mono-num text-[11px] font-extrabold ${
            pk.status === 'ended'
              ? 'bg-[#FFD166] text-[#090612]'
              : inSurge
                ? 'bg-[#EF4444] text-white pk-surge-glow'
                : 'bg-white/10 text-white'
          }`}
        >
          R{pk.roundNumber} Â· {pk.status === 'ended' ? t.liveTimeUp : formatPkClock(pk.remainingSec)}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div className="p-2.5 rounded-2xl bg-[#F23868]/15 border border-[#F23868]/40 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-bold">
            <span className="text-[#FF8FB1] truncate">@{session.hostUsername}</span>
            {hostLeading && <Crown size={12} className="text-[#FFD166] shrink-0" />}
          </div>
          <div className="flex items-baseline justify-between">
            <span className="font-mono-num text-base font-black text-white">
              {pk.hostScore.toLocaleString()}
            </span>
            <span className="font-mono-num text-[10px] text-[#FF8FB1] font-bold">{hostPct}%</span>
          </div>
          {pk.status === 'active' && (
            <button
              type="button"
              onClick={() => onGiftSide('host')}
              className="w-full py-1.5 rounded-full bg-[#F23868] hover:bg-[#e12b5a] text-white text-[11px] font-extrabold cursor-pointer transition-colors"
            >
              {t.liveBoostRed}
            </button>
          )}
        </div>

        <div className="p-2.5 rounded-2xl bg-[#25F4EE]/12 border border-[#25F4EE]/40 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-bold">
            <span className="text-[#25F4EE] truncate">@{pk.opponentUsername}</span>
            {oppLeading && <Crown size={12} className="text-[#FFD166] shrink-0" />}
          </div>
          <div className="flex items-baseline justify-between">
            <span className="font-mono-num text-base font-black text-white">
              {pk.opponentScore.toLocaleString()}
            </span>
            <span className="font-mono-num text-[10px] text-[#25F4EE] font-bold">{oppPct}%</span>
          </div>
          {pk.status === 'active' && (
            <button
              type="button"
              onClick={() => onGiftSide('opponent')}
              className="w-full py-1.5 rounded-full bg-[#25F4EE] hover:bg-[#19dfd9] text-[#090612] text-[11px] font-extrabold cursor-pointer transition-colors"
            >
              {t.liveBoostCyan}
            </button>
          )}
        </div>
      </div>

      <div className="relative h-2 rounded-full bg-black/70 overflow-hidden flex border border-white/15">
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
  );
};

export const PkLeaderboardCard: React.FC<{
  supporters: SupporterEntry[];
  compact?: boolean;
}> = ({ supporters, compact = false }) => {
  const { t } = useAVYRAI18n();
  const top3 = useMemo(() => supporters.slice(0, 3), [supporters]);
  if (top3.length === 0) return null;

  if (compact) {
    return (
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-[80%] py-0.5">
        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-[#FFD166]/20 border border-[#FFD166]/45 text-[#FFD166] text-[10px] font-extrabold shrink-0">
          <Crown size={10} />
          <span>MVP</span>
        </span>
        {top3.map((entry, idx) => (
          <div
            key={entry.username}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-black/60 backdrop-blur-md border border-white/15 text-[10px] text-white shrink-0"
          >
            <span className="text-[#FFD166] font-mono-num font-black">#{idx + 1}</span>
            <span>{entry.topGiftEmoji}</span>
            <span className="font-bold max-w-[78px] truncate">@{entry.username}</span>
            <span className="font-mono-num text-[#25F4EE] font-bold">
              {entry.coinsContributed.toLocaleString()}
            </span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="rounded-2xl lg-crystal border border-[#FFD166]/35 bg-black/55 px-2.5 py-2 text-white space-y-1">
      <div className="flex items-center justify-between text-[10px] font-extrabold text-[#FFD166]">
        <span className="flex items-center gap-1">
          <Crown size={11} /> {t.pkTopGifters}
        </span>
        <span className="text-white/60 font-mono-num">{t.live}</span>
      </div>
      <div className="grid grid-cols-1 gap-1">
        {top3.map((entry, idx) => (
          <div
            key={entry.username}
            className="flex items-center justify-between gap-1 px-2 py-1 rounded-xl bg-white/5 border border-white/10 text-[10px]"
          >
            <span className="truncate font-bold flex items-center gap-1">
              <span className="text-[#FFD166] font-mono-num">#{idx + 1}</span>
              <span>{entry.topGiftEmoji}</span>
              <span className="truncate">@{entry.username}</span>
            </span>
            <span className="font-mono-num font-bold text-[#25F4EE] shrink-0">
              {entry.coinsContributed.toLocaleString()}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const PkBattleChatOverlay: React.FC<{ messages: LiveChatMessage[] }> = ({ messages }) => {
  const highlights = messages.filter((m) => m.isGift).slice(-2);
  if (highlights.length === 0) return null;

  return (
    <div className="space-y-1 pointer-events-none">
      {highlights.map((msg) => (
        <div
          key={msg.id}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-2xl lg-crystal border border-[#FFD166]/60 bg-gradient-to-r from-[#F23868]/45 to-[#9B5DE5]/45 text-[11px] text-white shadow-lg gift-pop-3d max-w-full"
        >
          <span className="text-sm">{msg.giftEmoji ?? 'âš¡'}</span>
          <span className="font-extrabold text-[#FFD166] shrink-0">@{msg.senderName}</span>
          <span className="truncate">{msg.message}</span>
        </div>
      ))}
    </div>
  );
};

const REACTION_EMOJIS = ['â¤ï¸', 'ðŸ‘', 'ðŸ”¥', 'âš¡', 'ðŸ‘‘', 'ðŸ¥'];

export const PkReactionPanel: React.FC<{
  onSendReaction: (emoji: string) => void;
}> = ({ onSendReaction }) => {
  const { t } = useAVYRAI18n();
  return (
    <div className="flex items-center gap-1 px-2 py-1 rounded-full lg-floating border border-white/20 bg-black/60 w-fit max-w-full overflow-x-auto no-scrollbar">
      <span className="text-[9px] font-extrabold uppercase tracking-wider text-white/65 px-1 shrink-0">
        {t.pkReactLabel}
      </span>
      {REACTION_EMOJIS.map((emoji) => (
        <button
          key={emoji}
          type="button"
          onClick={() => onSendReaction(emoji)}
          className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/25 hover:scale-125 active:scale-95 transition-transform flex items-center justify-center text-sm cursor-pointer shrink-0"
          aria-label={formatT(t.pkSendReactionAria, { emoji })}
        >
          {emoji}
        </button>
      ))}
    </div>
  );
};

export const FloatingPkReactions: React.FC<{ items: FloatingReactionItem[] }> = ({ items }) => (
  <div className="absolute inset-x-0 bottom-28 h-60 pointer-events-none z-[var(--z-controls)] overflow-hidden">
    {items.map((r) => (
      <div
        key={r.id}
        className="absolute bottom-0 text-3xl pk-float-reaction drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)]"
        style={{
          left: `${r.leftPct}%`,
          transform: `rotate(${r.tiltDeg}deg)`,
        }}
      >
        {r.emoji}
      </div>
    ))}
  </div>
);

export const PkConfettiCanvas: React.FC<{
  winnerSide: 'host' | 'opponent' | 'draw';
  particleCount: number;
}> = ({ winnerSide, particleCount }) => {
  const palette =
    winnerSide === 'host'
      ? ['#F23868', '#FF7B54', '#FFD166', '#FFFFFF']
      : winnerSide === 'opponent'
        ? ['#25F4EE', '#38BDF8', '#9B5DE5', '#FFFFFF']
        : ['#FFD166', '#F23868', '#25F4EE'];

  const particles = useMemo(
    () =>
      Array.from({ length: particleCount }).map((_, idx) => ({
        id: idx,
        left: (idx * 37) % 100,
        delay: ((idx * 17) % 90) / 100,
        duration: 1.8 + ((idx * 23) % 12) / 10,
        size: 6 + (idx % 6),
        color: palette[idx % palette.length],
        rotate: (idx * 47) % 360,
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [particleCount, winnerSide]
  );

  return (
    <div className="absolute inset-0 pointer-events-none z-[var(--z-drawer)] overflow-hidden">
      <style>{`
        @keyframes AVYRAConfettiFall {
          0% { transform: translateY(-10%) rotateX(0deg) rotateZ(0deg); opacity: 1; }
          100% { transform: translateY(115vh) rotateX(360deg) rotateZ(240deg); opacity: 0.15; }
        }
      `}</style>
      {particles.map((p) => (
        <span
          key={p.id}
          className="absolute top-0 rounded-sm shadow"
          style={{
            left: `${p.left}%`,
            width: p.size,
            height: p.size * 1.4,
            backgroundColor: p.color,
            animation: `AVYRAConfettiFall ${p.duration}s linear ${p.delay}s infinite`,
            transform: `rotate(${p.rotate}deg)`,
          }}
        />
      ))}
    </div>
  );
};

export const PkTutorialOverlay: React.FC<{
  open: boolean;
  onClose: () => void;
}> = ({ open, onClose }) => {
  const { t } = useAVYRAI18n();
  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[var(--z-modal-base)] flex items-center justify-center bg-black/75 p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-sm rounded-3xl lg-frosted bg-[#140F24]/90 border border-[#25F4EE]/45 p-5 space-y-4 text-white shadow-2xl gift-pop-3d"
      >
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-sm font-display font-extrabold text-[#25F4EE]">
            <Sparkles size={16} className="text-[#FFD166]" /> {t.pkGuideTitle}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.modalCloseAria}
            className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        <div className="space-y-2.5 text-xs">
          <div className="p-3 rounded-2xl bg-white/5 border border-white/10 space-y-1">
            <div className="font-bold text-[#F23868] flex items-center gap-1.5">
              <Zap size={13} /> {t.pkGuide1Title}
            </div>
            <p className="text-white/75 leading-relaxed">{t.pkGuide1Desc}</p>
          </div>
          <div className="p-3 rounded-2xl bg-white/5 border border-white/10 space-y-1">
            <div className="font-bold text-[#FFD166] flex items-center gap-1.5">
              <Flame size={13} /> {t.pkGuide2Title}
            </div>
            <p className="text-white/75 leading-relaxed">{t.pkGuide2Desc}</p>
          </div>
          <div className="p-3 rounded-2xl bg-white/5 border border-white/10 space-y-1">
            <div className="font-bold text-[#25F4EE] flex items-center gap-1.5">
              <Crown size={13} /> {t.pkGuide3Title}
            </div>
            <p className="text-white/75 leading-relaxed">{t.pkGuide3Desc}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-full bg-gradient-to-r from-[#F23868] to-[#25F4EE] text-white text-xs font-extrabold btn-3d cursor-pointer"
        >
          {t.pkGuideDone}
        </button>
      </div>
    </div>,
    document.body
  );
};

export const PkBattleInvitationModal: React.FC<{
  challenger: CreatorProfile | null;
  onAccept: () => void;
  onDecline: () => void;
}> = ({ challenger, onAccept, onDecline }) => {
  const { t } = useAVYRAI18n();
  if (!challenger || typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed inset-0 z-[var(--z-modal-sheet)] flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-sm rounded-3xl lg-crystal lg-dark bg-[#140F24]/92 border border-[#F23868]/60 p-6 space-y-4 text-white text-center shadow-[0_24px_60px_rgba(242,56,104,0.45)] gift-pop-3d">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-gradient-to-br from-[#F23868] to-[#9B5DE5] flex items-center justify-center shadow-xl float-3d">
          <Swords size={26} />
        </div>
        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-widest text-[#25F4EE]">
            {t.liveBattleInviteTitle}
          </span>
          <h3 className="font-display text-lg font-extrabold mt-1">
            {formatT(t.pkChallengesYou, { name: challenger.displayName })}
          </h3>
          <p className="text-xs text-white/70 mt-1">
            @{challenger.username} Â· {challenger.location} Â· {t.pkInviteDetail}
          </p>
        </div>

        <div className="flex items-center justify-center gap-3 py-1">
          <CreatorAvatar displayName={challenger.displayName} size={56} isLive />
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={onDecline}
            className="py-2.5 rounded-full bg-white/10 border border-white/20 text-xs font-bold text-white/85 hover:bg-white/20 cursor-pointer btn-3d"
          >
            {t.liveBattleDecline}
          </button>
          <button
            type="button"
            onClick={onAccept}
            className="py-2.5 rounded-full bg-gradient-to-r from-[#F23868] to-[#25F4EE] text-white text-xs font-extrabold cursor-pointer btn-3d"
          >
            {t.liveBattleAccept} âš¡
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export const PkPostMortemCard: React.FC<{
  session: LiveSession;
  supporters: SupporterEntry[];
  onOpenRecap: () => void;
  onRematch: () => void;
  onClosePk: () => void;
}> = ({ session, supporters, onOpenRecap, onRematch, onClosePk }) => {
  const { t } = useAVYRAI18n();
  const pk = session.pkBattle;
  if (!pk || pk.status !== 'ended') return null;
  const totalGifts = pk.hostScore + pk.opponentScore;
  const winnerLabel =
    pk.winnerSide === 'host'
      ? `ðŸ† @${session.hostUsername} ${t.pkWinsExcl}`
      : pk.winnerSide === 'opponent'
        ? `ðŸ† @${pk.opponentUsername} ${t.pkWinsExcl}`
        : t.pkDrawExcl;

  return (
    <div className="mx-3 p-3.5 rounded-3xl lg-crystal lg-dark border border-[#FFD166]/60 bg-black/80 text-white space-y-2.5 shadow-2xl gift-pop-3d">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#FFD166]">
            {t.pkPostMortemLabel}
          </span>
          <div className="font-display text-sm font-extrabold">{winnerLabel}</div>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-white/10 font-mono-num text-[11px] font-bold">
          {formatT(t.pkDurationMinShort, { min: Math.round(pk.durationSec / 60) })} Â·{' '}
          {totalGifts.toLocaleString()} ðŸª™
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 text-[11px]">
        <div className="p-2 rounded-xl bg-[#F23868]/20 border border-[#F23868]/40">
          <div className="text-white/70">
            {t.pkRedTeam} (@{session.hostUsername})
          </div>
          <div className="font-mono-num font-extrabold text-sm">{pk.hostScore.toLocaleString()}</div>
        </div>
        <div className="p-2 rounded-xl bg-[#25F4EE]/15 border border-[#25F4EE]/40">
          <div className="text-white/70">
            {t.pkCyanTeam} (@{pk.opponentUsername})
          </div>
          <div className="font-mono-num font-extrabold text-sm">{pk.opponentScore.toLocaleString()}</div>
        </div>
      </div>

      {supporters[0] && (
        <div className="text-[11px] text-[#FFD166] flex items-center gap-1.5">
          <Award size={13} /> {t.pkTopContribLabel}{' '}
          <strong>@{supporters[0].username}</strong> ({supporters[0].coinsContributed.toLocaleString()} ðŸª™)
        </div>
      )}

      <div className="grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={onOpenRecap}
          className="py-2 rounded-full bg-white/15 hover:bg-white/25 text-[11px] font-bold cursor-pointer"
        >
          {t.pkRecapReplayBtn}
        </button>
        <button
          type="button"
          onClick={onRematch}
          className="py-2 rounded-full bg-gradient-to-r from-[#F23868] to-[#9B5DE5] text-[11px] font-extrabold cursor-pointer btn-3d"
        >
          {t.liveRematch} âš¡
        </button>
        <button
          type="button"
          onClick={onClosePk}
          className="py-2 rounded-full bg-black/60 border border-white/20 text-[11px] font-bold cursor-pointer"
        >
          {t.pkDismissBtn}
        </button>
      </div>
    </div>
  );
};

export const PkBattleRecapModal: React.FC<{
  open: boolean;
  session: LiveSession;
  supporters: SupporterEntry[];
  onClose: () => void;
  onRematch: () => void;
}> = ({ open, session, supporters, onClose, onRematch }) => {
  const { t } = useAVYRAI18n();
  const [replayPct, setReplayPct] = useState(0);
  const [isReplaying, setIsReplaying] = useState(false);
  const pk = session.pkBattle;

  useEffect(() => {
    if (!isReplaying) return;
    const timer = window.setInterval(() => {
      setReplayPct((prev) => {
        if (prev >= 100) {
          setIsReplaying(false);
          return 100;
        }
        return prev + 5;
      });
    }, 150);
    return () => window.clearInterval(timer);
  }, [isReplaying]);

  if (!open || !pk || typeof document === 'undefined') return null;

  const total = pk.hostScore + pk.opponentScore;
  const replayHostScore = Math.round((pk.hostScore * replayPct) / 100);
  const replayOppScore = Math.round((pk.opponentScore * replayPct) / 100);

  return createPortal(
    <div
      className="fixed inset-0 z-[var(--z-modal-sheet)] flex items-center justify-center bg-black/80 p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl lg-frosted bg-[#140F24]/92 border border-[#FFD166]/45 p-6 space-y-4 text-white shadow-2xl gift-pop-3d"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Trophy size={18} className="text-[#FFD166]" />
            <h3 className="font-display text-lg font-extrabold">{t.pkRecapReplayTitle}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.modalCloseAria}
            className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        <div className="p-4 rounded-2xl bg-black/50 border border-white/15 space-y-3">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-[#FF7AA2]">@{session.hostUsername}</span>
            <span className="text-[#FFD166] font-mono-num">
              {isReplaying || replayPct > 0
                ? `${replayPct}% ${t.pkReplayTag}`
                : `${t.pkTotalLabel} ${total.toLocaleString()} ðŸª™`}
            </span>
            <span className="text-[#25F4EE]">@{pk.opponentUsername}</span>
          </div>

          <div className="flex items-center justify-between font-mono-num text-xl font-black">
            <span>{(isReplaying || replayPct > 0 ? replayHostScore : pk.hostScore).toLocaleString()}</span>
            <span className="text-xs text-white/50">VS</span>
            <span>{(isReplaying || replayPct > 0 ? replayOppScore : pk.opponentScore).toLocaleString()}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setReplayPct(0);
                setIsReplaying(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#25F4EE] text-[#090612] text-xs font-extrabold cursor-pointer"
            >
              <Play size={12} fill="currentColor" />{' '}
              {isReplaying ? t.pkPlayingBtn : t.pkViewReplayBtn}
            </button>
            <input
              type="range"
              min={0}
              max={100}
              value={replayPct}
              onChange={(e) => {
                setIsReplaying(false);
                setReplayPct(Number(e.target.value));
              }}
              className="flex-1 accent-[#FFD166]"
              aria-label={t.pkReplayScrubber}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="text-xs font-bold text-white/75">{t.pkTopSupporters}</div>
          {supporters.slice(0, 3).map((s, idx) => (
            <div
              key={s.username}
              className="flex items-center justify-between p-2.5 rounded-xl bg-white/5 border border-white/10 text-xs"
            >
              <span className="font-bold">
                #{idx + 1} {s.topGiftEmoji} @{s.username}
              </span>
              <span className="font-mono-num text-[#FFD166] font-bold">
                {s.coinsContributed.toLocaleString()} ðŸª™
              </span>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="py-2.5 rounded-full bg-white/10 text-xs font-bold cursor-pointer"
          >
            {t.close}
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onRematch();
            }}
            className="py-2.5 rounded-full bg-gradient-to-r from-[#F23868] to-[#9B5DE5] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer btn-3d"
          >
            <RotateCcw size={13} /> {t.pkRematchNowBtn}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export const PkBattleHistoryTab: React.FC<{
  history: PkBattleHistoryRecord[];
}> = ({ history }) => {
  const { t } = useAVYRAI18n();
  return (
    <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
      <div className="flex items-center justify-between text-xs font-bold text-white/80">
        <span className="flex items-center gap-1.5">
          <History size={13} className="text-[#25F4EE]" /> {t.pkPastWinnersTitle}
        </span>
        <span className="font-mono-num text-[11px] text-white/60">
          {formatT(t.pkMatchesCount, { count: history.length })}
        </span>
      </div>
      {history.length === 0 ? (
        <div className="p-4 rounded-xl bg-white/5 text-center text-xs text-white/60">
          {t.pkNoHistoryMsg}
        </div>
      ) : (
        history.map((item) => (
          <div
            key={item.id}
            className="p-2.5 rounded-xl bg-white/5 border border-white/10 space-y-1 text-xs"
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-white truncate">
                @{item.hostUsername} vs @{item.opponentUsername}
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                  item.winnerSide === 'host'
                    ? 'bg-[#F23868]/25 text-[#FF7AA2]'
                    : item.winnerSide === 'opponent'
                      ? 'bg-[#25F4EE]/20 text-[#25F4EE]'
                      : 'bg-[#FFD166]/20 text-[#FFD166]'
                }`}
              >
                {item.winnerSide === 'host'
                  ? `@${item.hostUsername} ${t.pkWonShort}`
                  : item.winnerSide === 'opponent'
                    ? `@${item.opponentUsername} ${t.pkWonShort}`
                    : t.pkDrawShort}
              </span>
            </div>
            <div className="flex items-center justify-between text-[11px] text-white/65 font-mono-num">
              <span>
                {item.hostScore.toLocaleString()} : {item.opponentScore.toLocaleString()}
              </span>
              <span>
                {t.pkTotalLabel} {item.totalCoins.toLocaleString()} ðŸª™ Â· MVP @{item.topContributor}
              </span>
            </div>
          </div>
        ))
      )}
    </div>
  );
};

