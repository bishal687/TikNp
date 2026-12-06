import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Gift,
  Heart,
  Plus,
  Radio,
  Share2,
  Swords,
  Ticket,
  X,
} from 'lucide-react';
import {
  CreatorProfile,
  LiveSession,
  SupporterEntry,
} from '../types/AVYRA';
import { getGenreCoverUrl } from '../data/seedData';
import { LiveHlsPlayer } from './LiveHlsPlayer';
import { getActivePkMultiplier } from '../engine/AVYRAAlgorithms';
import { CreatorAvatar } from './CommonComponents';
import { formatT, useAVYRAI18n } from '../i18n/translations';
import { LiveInteractionLayer } from './LiveInteractionLayer';
import { PKBattleWinnerCelebration } from './PKBattleWinnerCelebration';
import { liveBattleFeed } from '../engine/liveBattleFeed';

const formatPkClock = (sec: number): string => {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

export interface ShortFeedPkBattleCardProps {
  session: LiveSession;
  isActive: boolean;
  creatorsById: Record<string, CreatorProfile>;
  supporters: SupporterEntry[];
  onDismiss: () => void;
  onEnterLiveRoom: (sessionId: string) => void;
  onOpenCreator: (creatorId: string) => void;
  onToggleFollow: (creatorId: string) => void;
  onOpenGiftSheet: (session: LiveSession, side: 'host' | 'opponent') => void;
  onCheerSide: (session: LiveSession, side: 'host' | 'opponent') => void;
  onShareBattle: (session: LiveSession) => void;
  soundEnabled?: boolean;
}

export const ShortFeedPkBattleCard: React.FC<ShortFeedPkBattleCardProps> = ({
  session,
  isActive,
  creatorsById,
  supporters,
  onDismiss,
  onEnterLiveRoom,
  onOpenCreator,
  onToggleFollow,
  onOpenGiftSheet,
  onCheerSide,
  onShareBattle,
  soundEnabled = true,
}) => {
  const { t } = useAVYRAI18n();
  const pk = session.pkBattle;

  const [captionExpanded, setCaptionExpanded] = useState(false);
  const [fanClubJoined, setFanClubJoined] = useState(false);
  const [heartBursts, setHeartBursts] = useState<
    Array<{ id: number; leftPct: number }>
  >([]);
  const [hostDelta, setHostDelta] = useState<{ key: number; val: number } | null>(
    null
  );
  const [oppDelta, setOppDelta] = useState<{ key: number; val: number } | null>(
    null
  );
  // (host/opponent camera feeds render via LiveHlsPlayer when session.hlsUrl exists)
  const [dismissedRound, setDismissedRound] = useState<number | null>(null);

  const prevScoresRef = useRef<{ host: number; opp: number }>({
    host: pk?.hostScore ?? 0,
    opp: pk?.opponentScore ?? 0,
  });

  useEffect(() => {
    if (!pk) return;
    const prev = prevScoresRef.current;
    if (pk.hostScore > prev.host) {
      setHostDelta({
        key: Date.now() + Math.random(),
        val: pk.hostScore - prev.host,
      });
    }
    if (pk.opponentScore > prev.opp) {
      setOppDelta({
        key: Date.now() + Math.random() + 0.1,
        val: pk.opponentScore - prev.opp,
      });
    }
    prevScoresRef.current = { host: pk.hostScore, opp: pk.opponentScore };
  }, [pk?.hostScore, pk?.opponentScore, pk]);

  useEffect(() => {
    if (!hostDelta) return;
    const timer = window.setTimeout(() => setHostDelta(null), 1150);
    return () => window.clearTimeout(timer);
  }, [hostDelta]);

  useEffect(() => {
    if (!oppDelta) return;
    const timer = window.setTimeout(() => setOppDelta(null), 1150);
    return () => window.clearTimeout(timer);
  }, [oppDelta]);

  if (!pk || !pk.isActive) return null;

  const totalScore = pk.hostScore + pk.opponentScore;
  const hostPct =
    totalScore === 0
      ? 50
      : Math.max(
          10,
          Math.min(90, Math.round((pk.hostScore / totalScore) * 100))
        );
  const surgeMult = getActivePkMultiplier(session);
  const inSurge = surgeMult > 1;
  const opponentCreator = creatorsById[pk.opponentId];
  const isOpponentFollowed = Boolean(opponentCreator?.isFollowing);

  const goalCountdownSec = Math.max(1, pk.remainingSec % 60 || 58);
  const hostSupporters = supporters.slice(0, 3);
  const opponentSupporters =
    supporters.length >= 3
      ? [supporters[2], supporters[1], supporters[0]]
      : supporters.slice(0, 3);

  const spawnHeartCheer = (side: 'host' | 'opponent') => {
    onCheerSide(session, side);
    liveBattleFeed.publishLike({
      sessionId: session.id,
      senderUsername: 'live_viewer',
      side,
      emoji: 'â¤ï¸',
    });
    const id = Date.now() + Math.floor(Math.random() * 1000);
    const leftPct = 42 + Math.floor(Math.random() * 16);
    setHeartBursts((prev) => [...prev.slice(-6), { id, leftPct }]);
    window.setTimeout(() => {
      setHeartBursts((prev) => prev.filter((item) => item.id !== id));
    }, 1250);
  };

  return (
    <div className="relative w-full h-full snap-start shrink-0 bg-black text-white flex flex-col justify-between overflow-hidden select-none">
      {/* Top Viewer Header: Host Pill (Left) + Dismiss X (Right) */}
      <div className="relative z-[var(--z-fx)] flex items-center justify-between gap-2 px-3.5 pt-[max(12px,env(safe-area-inset-top))]">
        <button
          type="button"
          onClick={() => onOpenCreator(session.hostId)}
          className="inline-flex items-center gap-2 min-h-[40px] pl-1.5 pr-3.5 py-1 rounded-full feed-glass-pill transition-colors cursor-pointer max-w-[75%]"
        >
          <CreatorAvatar
            displayName={session.hostName}
            size={28}
            genreKey={session.genreKey}
          />
          <span className="font-display text-xs sm:text-sm font-bold text-white feed-text-shadow truncate">
            {session.hostName}
          </span>
        </button>

        <button
          type="button"
          onClick={onDismiss}
          aria-label={t.feedPkDismissAria}
          className="w-11 h-11 rounded-full flex items-center justify-center text-white/90 hover:text-white hover:bg-white/15 active:scale-95 transition-all cursor-pointer shrink-0"
        >
          <X size={22} />
        </button>
      </div>

      {/* Centered Live PK Topic Headline + Floating Heart Cheer Anchor */}
      <div className="relative z-[var(--z-fx)] px-4 pt-2 pb-3 text-center">
        <h2 className="font-display text-lg sm:text-[21px] font-extrabold leading-tight tracking-tight text-white text-balance drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] line-clamp-2">
          {session.title}
        </h2>

        <button
          type="button"
          onClick={() => spawnHeartCheer('host')}
          aria-label={t.feedPkCheerHeartAria}
          className="absolute left-1/2 -bottom-3 -translate-x-1/2 z-[var(--z-controls)] w-10 h-10 rounded-full flex items-center justify-center hover:scale-110 active:scale-90 transition-transform cursor-pointer"
        >
          <Heart
            size={24}
            className="text-[#FF3B6B] drop-shadow-[0_4px_12px_rgba(242,56,104,0.85)]"
            fill="#FF3B6B"
          />
        </button>
      </div>

      {/* Main Split-Screen PK Battle Arena */}
      <div className="relative flex-1 min-h-0 mx-1.5 sm:mx-2.5 rounded-2xl overflow-hidden lg-dark border border-white/18 bg-[#090612] flex flex-col">
        {/* Top PK Score Tug-of-War Progress Bar */}
        <div className="relative h-7 shrink-0 flex items-center overflow-hidden bg-black">
          <div
            className="h-full bg-gradient-to-r from-[#FF3B6B] via-[#F23868] to-[#FF6B8B] transition-[width] duration-300 ease-out flex items-center pl-2.5"
            style={{ width: `${hostPct}%` }}
          >
            <span className="font-mono-num tabular-nums text-xs sm:text-[13px] font-black text-white drop-shadow">
              {pk.hostScore.toLocaleString()}
            </span>
          </div>

          <div
            className="h-full bg-gradient-to-r from-[#38BDF8] via-[#25F4EE] to-[#00D4FF] transition-[width] duration-300 ease-out flex items-center justify-end pr-2.5"
            style={{ width: `${100 - hostPct}%` }}
          >
            <span className="font-mono-num tabular-nums text-xs sm:text-[13px] font-black text-[#041824]">
              {pk.opponentScore.toLocaleString()}
            </span>
          </div>

          {/* Moving Clash Energy Spark */}
          <div
            aria-hidden="true"
            className="absolute top-0 bottom-0 w-3 -ml-1.5 pointer-events-none transition-[left] duration-300 ease-out flex items-center justify-center"
            style={{ left: `${hostPct}%` }}
          >
            <span className="w-1.5 h-full bg-white shadow-[0_0_12px_#fff,0_0_18px_#FFD166] pk-clash-spark" />
          </div>

          {/* Centered Boxing Clash + Countdown Capsule */}
          <div
            className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-[var(--z-fx)] inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-mono-num tabular-nums font-black shadow-lg whitespace-nowrap ${
              inSurge
                ? 'bg-[#EF4444] border-[#FFD166] text-white'
                : 'bg-black/80 border-white/25 text-white'
            }`}
          >
            <Swords size={12} className="text-[#FF5E7E] shrink-0" />
            <span>{formatPkClock(pk.remainingSec)}</span>
          </div>
        </div>

        {/* 50/50 Split Fighter Feeds */}
        <div className="relative flex-1 min-h-0 grid grid-cols-2">
          {/* Left Pane: Host */}
          <div
            onDoubleClick={() => spawnHeartCheer('host')}
            className="relative h-full overflow-hidden border-r border-white/30 bg-[#120B1E]"
          >
            <img
              src={getGenreCoverUrl(session.genreKey)}
              alt={session.hostName}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-90"
            />
            {isActive && session.hlsUrl && (
              <LiveHlsPlayer
                src={session.hlsUrl}
                muted
                className="absolute inset-0 w-full h-full object-cover"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-b from-black/26 via-transparent to-black/40 pointer-events-none" />
            <div className="absolute inset-0 shadow-[inset_0_0_28px_rgba(242,56,104,0.32)] pointer-events-none" />

            {/* Top-Left Streak + Multiplier Ticket */}
            <div className="absolute top-2 left-2 z-[var(--z-fx)] flex flex-col items-start gap-1.5">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full feed-glass-pill text-[10px] font-extrabold tracking-wide text-[#FFD166] font-mono-num tabular-nums">
                {formatT(t.feedPkWinStreak, { count: pk.hostWinStreak ?? 0 })}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full feed-glass-pill text-[10px] font-extrabold text-white font-mono-num tabular-nums">
                <Ticket size={11} className="text-[#FF5E7E]" />
                <span>+1</span>
                <span className="text-[#25F4EE] italic">Ã—{surgeMult}</span>
              </span>
            </div>

            {/* Interactive Fan Club Mascot Crest */}
            <button
              type="button"
              onClick={() => {
                setFanClubJoined((prev) => !prev);
                if (!creatorsById[session.hostId]?.isFollowing) {
                  onToggleFollow(session.hostId);
                }
              }}
              className="absolute left-3 top-[38%] z-[var(--z-fx)] flex flex-col items-center group cursor-pointer active:scale-95 transition-transform"
            >
              <svg
                viewBox="0 0 64 52"
                className="w-12 h-10 drop-shadow-[0_6px_12px_rgba(0,0,0,0.65)]"
                aria-hidden="true"
              >
                <circle cx="32" cy="27" r="18" fill="#FFE0A3" stroke="#D97706" strokeWidth="2.5" />
                <ellipse cx="14" cy="20" rx="6" ry="9" fill="#FF7AA2" />
                <ellipse cx="50" cy="20" rx="6" ry="9" fill="#FF7AA2" />
                <circle cx="26" cy="26" r="2.3" fill="#1F1209" />
                <circle cx="38" cy="26" r="2.3" fill="#1F1209" />
                <path d="M27 33 Q32 37 37 33" stroke="#9A3412" strokeWidth="2.2" fill="none" strokeLinecap="round" />
              </svg>
              <span
                className={`-mt-1.5 px-2.5 py-0.5 rounded-full border text-[9px] font-extrabold whitespace-nowrap shadow-md ${
                  fanClubJoined
                    ? 'bg-[#22C55E] border-white/60 text-[#041824]'
                    : 'bg-gradient-to-r from-[#D97706] to-[#F59E0B] border-[#FEF3C7]/70 text-white'
                }`}
              >
                {fanClubJoined ? t.feedPkFanClubJoined : t.feedPkFanClubBtn}
              </span>
            </button>

            {hostDelta && (
              <div
                key={hostDelta.key}
                className="absolute top-1/2 left-1/2 -translate-x-1/2 z-[var(--z-controls)] pointer-events-none pk-delta-rise"
              >
                <span className="px-2.5 py-1 rounded-full bg-[#F23868] border border-[#FFD166]/80 text-white font-mono-num tabular-nums text-xs font-black shadow-lg whitespace-nowrap">
                  +{hostDelta.val.toLocaleString()} âš¡
                </span>
              </div>
            )}

            {/* Quick Support Host Pill */}
            <button
              type="button"
              onClick={() => onOpenGiftSheet(session, 'host')}
              className="absolute bottom-2.5 left-2 z-[var(--z-fx)] inline-flex items-center gap-1 min-h-[36px] px-2.5 py-1 rounded-full feed-glass-pill hover:bg-[#F23868] text-[11px] font-bold text-white feed-text-shadow cursor-pointer transition-colors"
            >
              <Gift size={12} className="text-[#FFD166]" />
              <span>{t.feedPkGiftHostBtn}</span>
            </button>
          </div>

          {/* Right Pane: Opponent */}
          <div
            onDoubleClick={() => spawnHeartCheer('opponent')}
            className="relative h-full overflow-hidden bg-[#0B1622]"
          >
            <img
              src={getGenreCoverUrl(pk.opponentGenreKey)}
              alt={pk.opponentName}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-90"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/26 via-transparent to-black/42 pointer-events-none" />
            <div className="absolute inset-0 shadow-[inset_0_0_28px_rgba(37,244,238,0.28)] pointer-events-none" />

            {/* Top-Right Streak */}
            <div className="absolute top-2 right-2 z-[var(--z-fx)]">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full feed-glass-pill text-[10px] font-extrabold tracking-wide text-[#FFD166] font-mono-num tabular-nums">
                {formatT(t.feedPkWinStreak, { count: 0 })}
              </span>
            </div>

            {oppDelta && (
              <div
                key={oppDelta.key}
                className="absolute top-1/2 left-1/2 -translate-x-1/2 z-[var(--z-controls)] pointer-events-none pk-delta-rise"
              >
                <span className="px-2.5 py-1 rounded-full bg-[#25F4EE] border border-white/80 text-[#090612] font-mono-num tabular-nums text-xs font-black shadow-lg whitespace-nowrap">
                  +{oppDelta.val.toLocaleString()} âš¡
                </span>
              </div>
            )}

            {/* Opponent Follow Pill (Bottom Right of Right Video Pane) */}
            <button
              type="button"
              onClick={() => onToggleFollow(pk.opponentId)}
              className="absolute bottom-2.5 right-2 z-[var(--z-fx)] inline-flex items-center gap-1.5 min-h-[36px] pl-2.5 pr-2 py-1 rounded-full feed-glass-pill text-[11px] font-bold text-white feed-text-shadow max-w-[90%] cursor-pointer transition-colors"
            >
              <span className="truncate">{pk.opponentName}</span>
              <span
                className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                  isOpponentFollowed
                    ? 'bg-[#22C55E] text-[#041824]'
                    : 'bg-white text-[#090612]'
                }`}
              >
                {isOpponentFollowed ? <Check size={12} strokeWidth={3} /> : <Plus size={12} strokeWidth={3} />}
              </span>
            </button>
          </div>

          {/* Floating Heart Bursts */}
          {heartBursts.map((burst) => (
            <span
              key={burst.id}
              className="pk-float-reaction absolute top-1/2 z-[var(--z-controls)] pointer-events-none text-2xl"
              style={{ left: `${burst.leftPct}%` }}
            >
              â¤ï¸
            </span>
          ))}

          {isActive && (
            <LiveInteractionLayer
              sessionId={session.id}
              hasPk
              isCompact
              soundEnabled={soundEnabled}
            />
          )}

          {isActive &&
            pk.status === 'ended' &&
            dismissedRound !== pk.roundNumber && (
              <PKBattleWinnerCelebration
                session={session}
                supporters={supporters}
                compact
                soundEnabled={soundEnabled}
                onShareResult={() => onShareBattle(session)}
                onClosePk={() => setDismissedRound(pk.roundNumber)}
              />
            )}
        </div>
      </div>

      {/* Bottom Supporter Avatars & Gift Goal / Surge Pill Row */}
      <div className="relative z-[var(--z-fx)] px-2.5 sm:px-3.5 py-2 flex items-center justify-between gap-2">
        {/* Left Top 3 Host Supporters */}
        <button
          type="button"
          onClick={() => onOpenGiftSheet(session, 'host')}
          className="flex items-center -space-x-1.5 cursor-pointer"
          aria-label={t.feedPkGiftHostBtn}
        >
          {hostSupporters.map((sup, idx) => (
            <div
              key={`h-sup-${sup.username}-${idx}`}
              className="relative rounded-full ring-2 ring-black"
            >
              <CreatorAvatar displayName={sup.displayName} size={28} />
              <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#18122B] border border-white/30 text-[8px] font-mono-num font-bold text-white flex items-center justify-center">
                {idx + 1}
              </span>
            </div>
          ))}
        </button>

        {/* Center Red Gift Goal & Countdown Capsule */}
        <button
          type="button"
          onClick={() => onOpenGiftSheet(session, 'host')}
          className="inline-flex items-center gap-2 min-h-[40px] px-4 py-1.5 rounded-full bg-gradient-to-r from-[#E11D48] to-[#F23868] hover:brightness-110 text-white text-xs font-extrabold font-mono-num tabular-nums shadow-[0_6px_18px_rgba(242,56,104,0.45)] active:scale-95 transition-all cursor-pointer shrink-0"
        >
          <Gift size={14} className="shrink-0" />
          <span>
            {session.giftGoalCurrent.toLocaleString()}/
            {session.giftGoalTarget.toLocaleString()}
          </span>
          <span className="opacity-50">|</span>
          <span>{goalCountdownSec}s</span>
        </button>

        {/* Right Top 3 Opponent Supporters */}
        <button
          type="button"
          onClick={() => onOpenGiftSheet(session, 'opponent')}
          className="flex items-center -space-x-1.5 cursor-pointer"
          aria-label={t.feedPkGiftRivalBtn}
        >
          {opponentSupporters.map((sup, idx) => (
            <div
              key={`o-sup-${sup.username}-${idx}`}
              className="relative rounded-full ring-2 ring-black"
            >
              <CreatorAvatar displayName={sup.displayName} size={28} />
              <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#18122B] border border-white/30 text-[8px] font-mono-num font-bold text-white flex items-center justify-center">
                {idx + 1}
              </span>
            </div>
          ))}
        </button>
      </div>

      {/* Bottom Viewer Caption, Enter LIVE Arena CTA & Quick Actions */}
      <div className="relative z-[var(--z-fx)] px-3.5 pb-4 pt-1 flex items-end justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex items-baseline gap-2 text-xs text-white/90">
            <p
              className={
                captionExpanded ? 'leading-snug' : 'line-clamp-1 leading-snug'
              }
            >
              {session.pinnedNotice || session.title} Â· @{session.hostUsername} vs @
              {pk.opponentUsername}
            </p>
            <button
              type="button"
              onClick={() => setCaptionExpanded((prev) => !prev)}
              className="font-bold text-white/75 hover:text-white shrink-0 cursor-pointer"
            >
              {captionExpanded ? t.feedPkLessBtn : t.feedPkMoreBtn}
            </button>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => onEnterLiveRoom(session.id)}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-full bg-white text-[#090612] hover:bg-white/90 text-xs font-extrabold whitespace-nowrap cursor-pointer active:scale-95 transition-transform"
            >
              <Radio size={14} className="text-[#F23868]" />
              <span>{t.feedPkEnterLiveBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenGiftSheet(session, 'opponent')}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-full bg-white/12 hover:bg-white/20 border border-[#25F4EE]/50 text-[#25F4EE] text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              <Gift size={13} />
              <span>{t.feedPkGiftRivalBtn}</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => spawnHeartCheer('host')}
            aria-label={t.feedPkCheerHeartAria}
            className="w-11 h-11 rounded-full lg-floating feed-glass-pill hover:bg-[#F23868]/30 flex items-center justify-center text-[#FF5E7E] cursor-pointer active:scale-90 transition-transform"
          >
            <Heart size={19} fill="#FF5E7E" />
          </button>

          <button
            type="button"
            onClick={() => onShareBattle(session)}
            aria-label={t.feedShare}
            className="w-11 h-11 rounded-full lg-floating feed-glass-pill flex items-center justify-center text-[#25F4EE] cursor-pointer active:scale-90 transition-transform"
          >
            <Share2 size={18} />
          </button>
        </div>
      </div>
    </div>
  );
};

