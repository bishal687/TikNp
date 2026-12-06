import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ArrowLeft,
  Bookmark,
  Bot,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Crown,
  Eye,
  Film,
  Flag,
  Flame,
  Gift,
  Heart,
  LayoutGrid,
  LayoutTemplate,
  Loader2,
  Lock,
  Mic,
  MicOff,
  PhoneOff,
  Pin,
  Radio,
  RefreshCw,
  Search,
  Send,
  Share2,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  SwitchCamera,
  Swords,
  Target,
  Trophy,
  UserPlus,
  Users,
  Video,
  VideoOff,
  Vote,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import { AppRoute, CreatorProfile, LiveSession, LiveTemplate } from '../types/AVYRA';
import type {
  AiLiveAssistantInsight,
  AiLiveToShortCandidate,
  AiShortEditorDraft,
  LiveHighlightBookmark,
} from '../types/aiStudio';
import type { MultiGuestGridMode } from '../types/frontendGaps';
import {
  DEMO_VIDEO_URL,
  formatCompactCount,
  getGenreCoverUrl,
  GIFT_CATALOG,
  LIVE_CATEGORIES,
  LIVE_TEMPLATES,
  MY_USER_ID,
} from '../data/seedData';
import { CURATED_PHOTO_PRESETS } from '../data/previewFixtures';
import { useAVYRA } from '../context/AVYRAContext';
import { useFrontendGaps } from '../context/FrontendGapsContext';
import {
  DEFAULT_STAGE_RULES,
  getActivePkMultiplier,
  MAX_STAGE_SEATS,
} from '../engine/AVYRAAlgorithms';
import { GamingStudioWorkspace } from '../components/GamingStudioWorkspace';
import {
  CreatorAvatar,
  getFilterCssClass,
  LivePulseBadge,
  AVYRAEmptyState,
  AVYRAVideoPlayer,
  VerifiedBadge,
} from '../components/CommonComponents';
import { AVYRAButton, AVYRAPageHeader } from '../components/DesignSystem';
import { LiveEligibilityNotice } from '../components/BusinessRuleCards';
import { getLiveAccessEligibility } from '../engine/businessRules';
import {
  ReportBottomSheet,
  SendCoinsBottomSheet,
  SupportersBottomSheet,
} from '../components/ModalsAndSheets';
import { ShareSheetModal, ShareTargetPayload } from '../components/ShareSheetModal';
import {
  FloatingPkReactions,
  FloatingReactionItem,
  LiveSkeletonStage,
  PkBattleBanner,
  PkBattleChatOverlay,
  PkBattleHistoryTab,
  PkBattleInvitationModal,
  PkBattleRecapModal,
  PkBattleScoreOverlay3D,
  PkDesktopScoreboardCard,
  PkLeaderboardCard,
  PkPowerSurgeMeter,
  PkReactionPanel,
  PkTutorialOverlay,
} from '../components/LivePkSuite';
import { LiveInteractionLayer } from '../components/LiveInteractionLayer';
import { LiveHlsPlayer } from '../components/LiveHlsPlayer';
import { publishStreamViaWhip } from '../services/browserBroadcast';
import { hasCoreToken } from '../services/coreApi';
import { PKBattleWinnerCelebration } from '../components/PKBattleWinnerCelebration';
import { liveBattleFeed, useLiveBattleFeed } from '../engine/liveBattleFeed';
import {
  formatT,
  translateFilterPreset,
  Translations,
  useAVYRAI18n,
} from '../i18n/translations';
import {
  playPkSpatialSfx,
  triggerHaptic,
  triggerNepaliFolkHaptic,
  useFpsPerformance,
  usePowerEfficiency,
} from '../services/AVYRAEffects';
import {
  createMicLevelMonitor,
  MediaPermissionsStatus,
  pickSupportedVideoMimeType,
  queryMediaPermissions,
  requestDeviceStream,
  stopMediaStream,
} from '../services/mediaPermissions';
import {
  captureLiveVideoFrame,
  fetchLiveAssistantInsight,
  generateLiveToShortWithAi,
  getLiveHighlightBookmarks,
  saveLiveHighlightBookmark,
} from '../services/aiStudioClient';

function translateLiveCategory(cat: string, t: Translations): string {
  switch (cat) {
    case 'For You':
      return t.liveCatForYou;
    case 'Music':
      return t.liveCatMusic;
    case 'Travel':
      return t.liveCatTravel;
    case 'Gaming':
      return t.liveCatGaming;
    case 'Technology':
      return t.liveCatTech;
    case 'Food':
      return t.liveCatFood;
    case 'Comedy':
      return t.liveCatComedy;
    default:
      return cat;
  }
}

const LIVE_FILTER_PRESETS = [
  'Original',
  'Himalayan Crisp',
  'Kathmandu Neon',
  'Warm Chiya',
  'Monochrome',
];

const STUDIO_SFX_PADS = [
  { id: 'sfx_applause', labelKey: 'liveSfxApplause' as const, emoji: 'ðŸ‘' },
  { id: 'sfx_dholak', labelKey: 'liveSfxDholak' as const, emoji: 'ðŸ¥' },
  { id: 'sfx_horn', labelKey: 'liveSfxHorn' as const, emoji: 'ðŸ“£' },
  { id: 'sfx_laugh', labelKey: 'liveSfxLaugh' as const, emoji: 'ðŸ˜‚' },
  { id: 'sfx_fire', labelKey: 'liveSfxFire' as const, emoji: 'ðŸŽ†' },
];

function formatMmSs(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Visual Studio Frame Overlay based on chosen LIVE Template
 */
const LiveTemplateOverlay: React.FC<{
  templateId?: string;
  hideBadge?: boolean;
}> = ({ templateId, hideBadge = false }) => {
  const tpl = LIVE_TEMPLATES.find((item) => item.id === templateId);
  if (!tpl) return null;

  return (
    <div className="absolute inset-0 pointer-events-none z-[var(--z-stage)] overflow-hidden">
      {tpl.layoutStyle === 'spotlight' && (
        <>
          <div
            className="absolute inset-2 rounded-2xl border"
            style={{ borderColor: `${tpl.accentColor}45` }}
          />
          <div
            className="absolute -top-20 left-1/2 -translate-x-1/2 w-64 h-44 rounded-full blur-3xl opacity-30"
            style={{ backgroundColor: tpl.accentColor }}
          />
        </>
      )}

      {tpl.layoutStyle === 'pk_arena' && (
        <div className="absolute inset-2 rounded-2xl border border-[#F23868]/45 shadow-[inset_0_0_24px_rgba(242,56,104,0.18)]" />
      )}

      {tpl.layoutStyle === 'podcast' && (
        <div className="absolute inset-x-3 top-24 bottom-28 rounded-2xl border border-[#25F4EE]/35 bg-gradient-to-b from-[#25F4EE]/5 via-transparent to-[#9B5DE5]/10" />
      )}

      {tpl.layoutStyle === 'travel_hud' && (
        <>
          <div className="absolute top-24 left-3 w-5 h-5 border-t-2 border-l-2 border-[#38BDF8]/80 rounded-tl-md" />
          <div className="absolute top-24 right-3 w-5 h-5 border-t-2 border-r-2 border-[#38BDF8]/80 rounded-tr-md" />
          <div className="absolute bottom-24 left-3 w-5 h-5 border-b-2 border-l-2 border-[#38BDF8]/80 rounded-bl-md" />
          <div className="absolute bottom-24 right-3 w-5 h-5 border-b-2 border-r-2 border-[#38BDF8]/80 rounded-br-md" />
        </>
      )}

      {tpl.layoutStyle === 'food_board' && (
        <div className="absolute inset-2 rounded-2xl border-2 border-dashed border-[#FF7B54]/45" />
      )}

      {tpl.layoutStyle === 'esports_hud' && (
        <>
          <div className="absolute inset-2 rounded-2xl border border-[#9B5DE5]/55 shadow-[inset_0_0_26px_rgba(155,93,229,0.22)]" />
          <div className="absolute top-20 left-1/2 -translate-x-1/2 w-24 h-0.5 bg-gradient-to-r from-transparent via-[#25F4EE] to-transparent" />
        </>
      )}

      {!hideBadge && (
        <div
          className="absolute bottom-[132px] right-3 px-2.5 py-1 rounded-full bg-black/60 backdrop-blur-md border text-[10px] font-extrabold tracking-wider uppercase flex items-center gap-1"
          style={{ borderColor: `${tpl.accentColor}70`, color: tpl.accentColor }}
        >
          <Sparkles size={10} />
          <span>{tpl.badgeLabel}</span>
        </div>
      )}
    </div>
  );
};

/**
 * Split-Screen 50/50 PK Battle Arena Stage + Real-Time Score Impact Overlays
 */
const LivePkSplitStage: React.FC<{
  session: LiveSession;
  isHost: boolean;
  filterPreset: string;
  onGiftSide: (side: 'host' | 'opponent') => void;
  onQuickCheer?: (side: 'host' | 'opponent') => void;
  onRematch?: () => void;
  onEndPk?: () => void;
  onShareResult?: () => void;
  hostMediaStream?: MediaStream | null;
  isHostCamActive?: boolean;
  hostFacingMode?: 'user' | 'environment';
  hideTopScoreBar?: boolean;
  hasRightToolRail?: boolean;
  boostBottomClass?: string;
  hideBuiltInEndedCard?: boolean;
}> = ({
  session,
  isHost,
  filterPreset,
  onGiftSide,
  onQuickCheer,
  onRematch,
  onEndPk,
  onShareResult,
  hostMediaStream = null,
  isHostCamActive = false,
  hostFacingMode = 'user',
  hideTopScoreBar = false,
  hasRightToolRail = false,
  boostBottomClass = 'bottom-[196px]',
  hideBuiltInEndedCard = false,
}) => {
  const { t } = useAVYRAI18n();
  const pk = session.pkBattle;
  const pkHostVideoRef = useRef<HTMLVideoElement | null>(null);
  const prevScoresRef = useRef<{ host: number; opp: number; round: number }>({
    host: pk?.hostScore ?? 0,
    opp: pk?.opponentScore ?? 0,
    round: pk?.roundNumber ?? 0,
  });
  const [hostPop, setHostPop] = useState<{ id: number; delta: number } | null>(null);
  const [oppPop, setOppPop] = useState<{ id: number; delta: number } | null>(null);

  useEffect(() => {
    if (isHost && isHostCamActive && hostMediaStream && pkHostVideoRef.current) {
      pkHostVideoRef.current.srcObject = hostMediaStream;
      pkHostVideoRef.current.play().catch(() => {});
    }
  }, [isHost, isHostCamActive, hostMediaStream]);

  useEffect(() => {
    if (!pk || !pk.isActive) return;
    const prev = prevScoresRef.current;
    if (prev.round === pk.roundNumber) {
      if (pk.hostScore > prev.host) {
        setHostPop({ id: Date.now() + Math.random(), delta: pk.hostScore - prev.host });
      }
      if (pk.opponentScore > prev.opp) {
        setOppPop({ id: Date.now() + Math.random() + 0.1, delta: pk.opponentScore - prev.opp });
      }
    }
    prevScoresRef.current = {
      host: pk.hostScore,
      opp: pk.opponentScore,
      round: pk.roundNumber,
    };
  }, [pk?.hostScore, pk?.opponentScore, pk?.roundNumber, pk?.isActive]);

  useEffect(() => {
    if (!hostPop) return;
    const timer = window.setTimeout(() => setHostPop(null), 1300);
    return () => window.clearTimeout(timer);
  }, [hostPop]);

  useEffect(() => {
    if (!oppPop) return;
    const timer = window.setTimeout(() => setOppPop(null), 1300);
    return () => window.clearTimeout(timer);
  }, [oppPop]);

  if (!pk || !pk.isActive) return null;

  const totalScore = pk.hostScore + pk.opponentScore;
  const hostPct =
    totalScore === 0
      ? 50
      : Math.max(8, Math.min(92, Math.round((pk.hostScore / totalScore) * 100)));
  const oppPct = 100 - hostPct;
  const surgeMultiplier = getActivePkMultiplier(session);
  const inSurgeWindow = surgeMultiplier > 1;
  const hostStreak = pk.hostWinStreak ?? 0;
  const hostLeading = pk.hostScore > pk.opponentScore;
  const oppLeading = pk.opponentScore > pk.hostScore;
  const tagTopClass = hideTopScoreBar
    ? 'top-[206px] sm:top-[214px]'
    : 'top-[174px] md:top-[206px]';

  return (
    <div className="relative w-full h-full flex flex-col bg-[#08080D]">
      {/* Split Video Panels */}
      <div className="relative flex-1 grid grid-cols-2 overflow-hidden">
        {/* Team Host (Red) */}
        <div
          className={`relative h-full overflow-hidden border-r border-white/15 ${
            hostLeading ? 'ring-1 ring-inset ring-[#FFD166]/45' : ''
          }`}
        >
          {isHost && isHostCamActive && hostMediaStream ? (
            <video
              ref={pkHostVideoRef}
              muted
              playsInline
              autoPlay
              className={`w-full h-full object-cover ${
                hostFacingMode === 'user' ? '-scale-x-100' : ''
              } ${getFilterCssClass(filterPreset)}`}
            />
          ) : (
            <img
              src={getGenreCoverUrl(session.genreKey)}
              alt={session.hostName}
              referrerPolicy="no-referrer"
              className={`w-full h-full object-cover opacity-90 ${getFilterCssClass(filterPreset)}`}
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-black/26 via-transparent to-black/38" />
          <div className="absolute inset-0 shadow-[inset_0_0_28px_rgba(242,56,104,0.3)] pointer-events-none" />

          {/* Host Battle Tag */}
          <div className={`absolute ${tagTopClass} left-2.5 right-2 flex items-center justify-between gap-1 z-[var(--z-fx)]`}>
            <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-[#F23868]/90 border border-white/25 text-white text-[10px] font-extrabold shadow-lg min-w-0 max-w-full">
              <CreatorAvatar displayName={session.hostName} size={18} />
              <span className="truncate">@{session.hostUsername}</span>
              {hostLeading && <Crown size={11} className="text-[#FFD166] shrink-0" />}
            </div>
          </div>

          {/* Floating Live Score Impact Badge (Red) */}
          {hostPop && (
            <div
              key={hostPop.id}
              className="absolute top-[36%] left-1/2 -translate-x-1/2 z-[var(--z-controls)] pointer-events-none pk-delta-rise"
            >
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#F23868] border border-[#FFD166]/70 text-white font-mono-num text-xs font-black shadow-[0_8px_24px_rgba(242,56,104,0.65)] whitespace-nowrap">
                +{hostPop.delta.toLocaleString()} âš¡
              </span>
            </div>
          )}

          {/* Quick Support & Cheer Buttons (Red) */}
          {pk.status === 'active' && (
            <div className={`absolute ${boostBottomClass} left-2 right-2 flex items-center justify-center gap-1.5 z-[var(--z-fx)]`}>
              <button
                type="button"
                onClick={() => onGiftSide('host')}
                className="inline-flex items-center gap-1 min-h-[36px] px-3 py-1.5 rounded-full bg-[#F23868]/95 hover:bg-[#F23868] text-white text-[11px] font-extrabold btn-3d cursor-pointer whitespace-nowrap"
              >
                <Gift size={12} /> {t.liveBoostRed}
                {inSurgeWindow ? ` ${surgeMultiplier}Ã—` : ''}
              </button>
              {onQuickCheer && (
                <button
                  type="button"
                  onClick={() => onQuickCheer('host')}
                  aria-label={`${t.liveBoostRed} ${t.pkQuickCheer}`}
                  className="inline-flex items-center justify-center min-h-[36px] px-2.5 py-1.5 rounded-full feed-glass-pill border-[#F23868]/65 text-[#FF8FB1] text-[10px] font-black font-mono-num feed-text-shadow cursor-pointer active:scale-90 transition-transform whitespace-nowrap"
                >
                  âš¡+1
                </button>
              )}
            </div>
          )}
        </div>

        {/* Team Opponent (Cyan) */}
        <div
          className={`relative h-full overflow-hidden ${
            oppLeading ? 'ring-1 ring-inset ring-[#FFD166]/45' : ''
          }`}
        >
          <img
            src={getGenreCoverUrl(pk.opponentGenreKey)}
            alt={pk.opponentName}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-90"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/26 via-transparent to-black/38" />
          <div className="absolute inset-0 shadow-[inset_0_0_28px_rgba(37,244,238,0.26)] pointer-events-none" />

          {/* Opponent Battle Tag â€” cleared from Right Studio Tool Rail */}
          <div
            className={`absolute ${tagTopClass} ${
              hasRightToolRail ? 'left-2.5 right-14 justify-start' : 'left-2 right-2.5 justify-end'
            } flex items-center gap-1 z-[var(--z-fx)]`}
          >
            <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full bg-[#25F4EE]/92 border border-white/25 text-[#090612] text-[10px] font-extrabold shadow-lg min-w-0 max-w-full">
              {oppLeading && <Crown size={11} className="text-[#9A6700] shrink-0" />}
              <CreatorAvatar displayName={pk.opponentName} size={18} />
              <span className="truncate">@{pk.opponentUsername}</span>
            </div>
          </div>

          {/* Floating Live Score Impact Badge (Cyan) */}
          {oppPop && (
            <div
              key={oppPop.id}
              className="absolute top-[36%] left-1/2 -translate-x-1/2 z-[var(--z-controls)] pointer-events-none pk-delta-rise"
            >
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#25F4EE] border border-white/75 text-[#090612] font-mono-num text-xs font-black shadow-[0_8px_24px_rgba(37,244,238,0.65)] whitespace-nowrap">
                +{oppPop.delta.toLocaleString()} âš¡
              </span>
            </div>
          )}

          {/* Quick Support & Cheer Buttons (Cyan) */}
          {pk.status === 'active' && (
            <div
              className={`absolute ${boostBottomClass} left-2 ${
                hasRightToolRail ? 'right-14' : 'right-2'
              } flex items-center justify-center gap-1.5 z-[var(--z-fx)]`}
            >
              <button
                type="button"
                onClick={() => onGiftSide('opponent')}
                className="inline-flex items-center gap-1 min-h-[36px] px-3 py-1.5 rounded-full bg-[#25F4EE]/95 hover:bg-[#25F4EE] text-[#0A0A0F] text-[11px] font-extrabold btn-3d cursor-pointer whitespace-nowrap"
              >
                <Zap size={12} /> {t.liveBoostCyan}
                {inSurgeWindow ? ` ${surgeMultiplier}Ã—` : ''}
              </button>
              {onQuickCheer && (
                <button
                  type="button"
                  onClick={() => onQuickCheer('opponent')}
                  aria-label={`${t.liveBoostCyan} ${t.pkQuickCheer}`}
                  className="inline-flex items-center justify-center min-h-[36px] px-2.5 py-1.5 rounded-full feed-glass-pill border-[#25F4EE]/65 text-[#25F4EE] text-[10px] font-black font-mono-num feed-text-shadow cursor-pointer active:scale-90 transition-transform whitespace-nowrap"
                >
                  âš¡+1
                </button>
              )}
            </div>
          )}
        </div>

        {/* Center Glowing Split Seam */}
        <div
          aria-hidden="true"
          className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-[2px] bg-gradient-to-b from-[#F23868] via-[#FFD166] to-[#25F4EE] opacity-75 pointer-events-none z-[var(--z-stage)]"
        />

        {/* Center 3D VS Core */}
        <div className="absolute top-[43%] left-1/2 -translate-x-1/2 -translate-y-1/2 z-[var(--z-fx)] flex flex-col items-center gap-1 pointer-events-none">
          <div
            className={`w-12 h-12 rounded-full bg-gradient-to-br from-[#F23868] via-[#FFD166] to-[#25F4EE] p-0.5 shadow-2xl float-3d ${
              inSurgeWindow ? 'pk-surge-glow' : ''
            }`}
          >
            <div className="w-full h-full rounded-full bg-[#0A0A0F] flex items-center justify-center font-display font-black text-xs text-white tracking-tight">
              {inSurgeWindow ? `${surgeMultiplier}Ã—` : 'VS'}
            </div>
          </div>
          {!hideTopScoreBar && (
            <span
              className={`px-2.5 py-0.5 rounded-full font-mono-num text-[11px] font-extrabold border shadow ${
                pk.status === 'ended'
                  ? 'bg-[#FFD166] text-[#0A0A0F] border-white/40'
                  : inSurgeWindow
                    ? 'bg-[#EF4444] text-white border-[#FFD166]/60'
                    : 'feed-glass-pill text-white border-white/25 feed-text-shadow'
              }`}
            >
              {pk.status === 'ended' ? t.liveTimeUp : formatMmSs(pk.remainingSec)}
            </span>
          )}
        </div>

        {/* Standalone Top PK Score Tug-of-War Bar (used in LiveFeedScreen where header meter isn't mounted) */}
        {!hideTopScoreBar && (
          <div className="absolute top-[108px] md:top-[146px] inset-x-3 z-[var(--z-fx)] space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-extrabold text-white feed-text-shadow gap-1">
              <span className="px-2 py-0.5 rounded-full bg-[#F23868]/95 font-mono-num tilt-badge-3d">
                {hostLeading ? 'ðŸ‘‘ ' : ''}
                {pk.hostScore.toLocaleString()} {t.livePts}
              </span>
              <div className="flex items-center gap-1">
                <span className="px-2 py-0.5 rounded-full feed-glass-pill text-[#FFD166] text-[10px]">
                  {t.liveRound} {pk.roundNumber}
                </span>
                {hostStreak > 0 && (
                  <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#FF7B54]/90 text-white text-[10px]">
                    <Flame size={10} /> {hostStreak}
                  </span>
                )}
              </div>
              <span className="px-2 py-0.5 rounded-full bg-[#25F4EE]/95 text-[#0A0A0F] font-mono-num tilt-badge-3d">
                {oppLeading ? 'ðŸ‘‘ ' : ''}
                {pk.opponentScore.toLocaleString()} {t.livePts}
              </span>
            </div>
            <div
              className={`relative h-3 w-full rounded-full overflow-hidden flex border border-white/25 bg-black/35 backdrop-blur-sm shadow-lg ${
                inSurgeWindow ? 'pk-surge-glow' : ''
              }`}
            >
              <div
                className="h-full bg-gradient-to-r from-[#F23868] to-[#FF7B54] transition-[width] duration-300"
                style={{ width: `${hostPct}%` }}
              />
              <div
                className="h-full bg-gradient-to-r from-[#38BDF8] to-[#25F4EE] transition-[width] duration-300"
                style={{ width: `${oppPct}%` }}
              />
              <div
                aria-hidden="true"
                className="absolute top-0 bottom-0 w-1 bg-white shadow-[0_0_8px_#fff] transition-[left] duration-300"
                style={{ left: `calc(${hostPct}% - 2px)` }}
              />
            </div>
            {inSurgeWindow && (
              <div className="flex justify-center">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#FFD166] to-[#FF7B54] text-[#0A0A0F] text-[10px] font-black tracking-wide shadow-lg">
                  <Zap size={10} />{' '}
                  {formatT(t.livePkFinalSurgeFull, {
                    sec: pk.surgeWindowSec ?? 30,
                    mult: surgeMultiplier,
                  })}
                </span>
              </div>
            )}
          </div>
        )}

        {/* 3D Winner Avatar Victory Celebration Sequence when Match Ends */}
        {pk.status === 'ended' && !hideBuiltInEndedCard && (() => {
          const isDraw = pk.winnerSide === 'draw';
          const isHostWin = pk.winnerSide === 'host';
          const winnerName = isHostWin ? session.hostName : pk.opponentName;
          const winnerUsername = isHostWin ? session.hostUsername : pk.opponentUsername;
          const teamGlow = isDraw
            ? 'rgba(255,209,102,0.42)'
            : isHostWin
              ? 'rgba(242,56,104,0.48)'
              : 'rgba(37,244,238,0.42)';

          return (
            <div className="absolute inset-x-4 top-[44%] -translate-y-1/2 z-[var(--z-controls)] scene-3d pointer-events-auto">
              <div
                className="relative mx-auto max-w-[330px] rounded-3xl feed-glass-surface gift-pop-3d border border-[#FFD166]/70 p-4 text-center text-white space-y-3 shadow-[0_24px_60px_rgba(0,0,0,0.85)] overflow-hidden"
                style={{
                  boxShadow: `0 22px 60px ${teamGlow}, inset 0 1px 0 rgba(255,255,255,0.22)`,
                }}
              >
                <div
                  aria-hidden="true"
                  className="absolute -top-16 left-1/2 -translate-x-1/2 w-56 h-40 rounded-full blur-2xl pointer-events-none"
                  style={{ background: teamGlow }}
                />

                {/* 3D Avatar Pedestal with Crown & Winner Badge */}
                <div className="relative flex flex-col items-center pt-1">
                  <div className="mb-1 float-3d">
                    <Crown
                      size={26}
                      className="text-[#FFD166] drop-shadow-[0_4px_14px_rgba(255,209,102,0.85)]"
                      fill="currentColor"
                    />
                  </div>
                  {isDraw ? (
                    <div className="flex items-center justify-center -space-x-3">
                      <div className="p-1 rounded-full bg-gradient-to-br from-[#F23868] to-[#FFD166] shadow-xl">
                        <CreatorAvatar displayName={session.hostName} size={58} isLive />
                      </div>
                      <div className="p-1 rounded-full bg-gradient-to-br from-[#25F4EE] to-[#FFD166] shadow-xl">
                        <CreatorAvatar displayName={pk.opponentName} size={58} isLive />
                      </div>
                    </div>
                  ) : (
                    <div
                      className={`p-1 rounded-full shadow-2xl float-3d ${
                        isHostWin
                          ? 'bg-gradient-to-br from-[#FFD166] via-[#F23868] to-[#FF7B54]'
                          : 'bg-gradient-to-br from-[#FFD166] via-[#25F4EE] to-[#38BDF8]'
                      }`}
                    >
                      <CreatorAvatar displayName={winnerName} size={74} isLive />
                    </div>
                  )}
                  <span className="-mt-2.5 z-[var(--z-stage)] inline-flex items-center gap-1 px-3 py-1 rounded-full bg-gradient-to-r from-[#FFD166] to-[#FF7B54] text-[#090612] text-[11px] font-black uppercase tracking-wider shadow-lg tilt-badge-3d">
                    <Trophy size={11} />
                    <span>{isDraw ? t.pkDrawBadge : t.pkWinnerBadge}</span>
                  </span>
                </div>

                <div className="space-y-1 relative z-[var(--z-stage)]">
                  <div className="font-display text-base font-extrabold tracking-tight text-white">
                    {isDraw ? t.livePkDrawBanner : `@${winnerUsername}`}
                  </div>
                  <div className="flex items-center justify-center gap-2 text-[10px] font-bold">
                    <span className="text-[#FF8FB1]">{t.liveTeamALabel}</span>
                    <span className="text-white/40">Â·</span>
                    <span className="text-[#25F4EE]">{t.liveTeamBLabel}</span>
                  </div>
                  <div className="text-xs text-white/80 font-mono-num">
                    <span className="text-[#FF8FB1] font-bold">{pk.hostScore.toLocaleString()}</span>
                    <span className="mx-1.5 text-white/45">vs</span>
                    <span className="text-[#25F4EE] font-bold">{pk.opponentScore.toLocaleString()}</span>{' '}
                    <span className="text-[#FFD166]">{t.coins}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5 relative z-[var(--z-stage)]">
                  {onShareResult && (
                    <button
                      type="button"
                      onClick={onShareResult}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-full bg-[#25F4EE] text-[#090612] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Share2 size={12} /> {t.liveBattleShareCard}
                    </button>
                  )}
                  {isHost && onRematch && (
                    <button
                      type="button"
                      onClick={onRematch}
                      className="min-h-[36px] px-4 py-1.5 rounded-full bg-gradient-to-r from-[#F23868] to-[#9B5DE5] text-white text-xs font-extrabold cursor-pointer btn-3d"
                    >
                      {t.liveRematch} âš¡
                    </button>
                  )}
                  {isHost && onEndPk && (
                    <button
                      type="button"
                      onClick={onEndPk}
                      className="min-h-[36px] px-4 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold cursor-pointer"
                    >
                      {t.liveClosePk}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
};

/**
 * Interactive LIVE Poll Floating Card
 */
const LivePollWidget: React.FC<{
  session: LiveSession;
  isHost: boolean;
  onVote: (optionIndex: number) => void;
  onClosePoll?: () => void;
}> = ({ session, isHost, onVote, onClosePoll }) => {
  const { t } = useAVYRAI18n();
  const poll = session.activePoll;
  if (!poll) return null;
  const totalVotes = poll.options.reduce((sum, o) => sum + o.votes, 0);

  return (
    <div className="p-2.5 rounded-2xl feed-glass-surface border border-[#25F4EE]/40 text-white space-y-1.5 shadow-xl">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#25F4EE] truncate">
          <Vote size={12} /> {poll.question}
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-[10px] font-mono-num text-white/70">
            {totalVotes} {t.liveVotes}
          </span>
          {isHost && onClosePoll && (
            <button
              type="button"
              onClick={onClosePoll}
              aria-label={t.close}
              className="text-white/60 hover:text-white cursor-pointer"
            >
              <X size={12} />
            </button>
          )}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        {poll.options.map((opt, idx) => {
          const pct = totalVotes === 0 ? 0 : Math.round((opt.votes / totalVotes) * 100);
          const picked = poll.votedOptionIndex === idx;
          return (
            <button
              key={opt.label}
              type="button"
              onClick={() => onVote(idx)}
              className={`relative overflow-hidden px-2.5 py-1.5 rounded-xl text-left text-[11px] border transition-colors cursor-pointer ${
                picked
                  ? 'border-[#25F4EE] bg-[#25F4EE]/20 font-bold'
                  : 'border-white/15 bg-white/10 hover:bg-white/15'
              }`}
            >
              <div
                className="absolute inset-y-0 left-0 bg-[#25F4EE]/25 transition-all"
                style={{ width: `${pct}%` }}
              />
              <div className="relative z-[var(--z-stage)] flex items-center justify-between gap-1">
                <span className="truncate">{opt.label}</span>
                <span className="font-mono-num text-[10px] text-white/80 shrink-0">{pct}%</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

/**
 * Shared 16-Seat Multi-Guest Stage Roster, Rules & Join Queue Modal
 */
const StageRosterModal: React.FC<{
  open: boolean;
  session: LiveSession | null;
  onClose: () => void;
}> = ({ open, session, onClose }) => {
  const { t } = useAVYRAI18n();
  const {
    state,
    inviteCreatorToStage,
    removeStageParticipant,
    toggleParticipantMic,
    updateStageRules,
    approveStageRequest,
    declineStageRequest,
  } = useAVYRA();
  const { preferredMultiGuestGrid, setPreferredMultiGuestGrid } = useFrontendGaps();

  if (!open || !session) return null;

  const isHost = session.hostId === MY_USER_ID;
  const maxSeats = Math.min(
    MAX_STAGE_SEATS,
    Math.max(1, session.maxParticipants || MAX_STAGE_SEATS)
  );
  const displaySeats = Math.min(maxSeats, Math.max(session.participants.length, preferredMultiGuestGrid));
  const gridColsClass =
    preferredMultiGuestGrid <= 2
      ? 'grid-cols-2'
      : preferredMultiGuestGrid === 6 || preferredMultiGuestGrid === 9
        ? 'grid-cols-3'
        : 'grid-cols-4';
  const rules = {
    ...DEFAULT_STAGE_RULES,
    ...(session.stageRules ?? {}),
  };
  const pendingRequests = session.pendingRequests ?? [];

  const availableCreatorsToInvite = state.creators.filter(
    (c) => !c.isBlocked && !session.participants.some((p) => p.userId === c.id)
  );

  const modalNode = (
    <div
      className="fixed inset-0 z-[var(--z-modal-base)] flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[86vh] flex flex-col rounded-3xl lg-frosted gift-pop-3d overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-[var(--border-color)] flex items-center justify-between">
          <div>
            <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
              {t.liveStageModalTitle}
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              {formatT(t.liveStageOccupancy, {
                used: session.participants.length,
                max: maxSeats,
                joinMode: rules.allowGuestJoin ? t.liveStageOpenJoin : t.liveStageInviteOnly,
                approval: rules.requireHostApproval ? t.liveStageHostApprovalTag : '',
              })}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="w-8 h-8 rounded-full bg-[var(--bg-tertiary)] flex items-center justify-center cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto">
          {/* Multi-Guest Grid Switcher (2 / 4 / 6 / 9 / 16) */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-bold text-[var(--text-secondary)] flex items-center gap-1.5">
              <LayoutGrid size={13} className="text-[#25F4EE]" /> {t.liveGridModeLabel}
            </span>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)]">
              {([2, 4, 6, 9, 16] as MultiGuestGridMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setPreferredMultiGuestGrid(mode)}
                  className={`px-2.5 py-1 rounded-lg font-mono-num text-[11px] font-bold cursor-pointer ${
                    preferredMultiGuestGrid === mode
                      ? 'bg-[#25F4EE] text-[#0B0C10]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Multi-Guest Visual Matrix */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-bold uppercase text-[var(--text-secondary)]">
              <span>{formatT(t.liveStageGridHeading, { max: displaySeats })}</span>
              <span className="font-mono-num text-[#25F4EE]">
                {maxSeats - session.participants.length} {t.liveStageOpenSeats}
              </span>
            </div>
            <div className={`grid ${gridColsClass} gap-2`}>
              {Array.from({ length: displaySeats }, (_, seatIdx) => {
                const occupant = session.participants.find((p) => p.seatIndex === seatIdx);
                const qualityLabel = occupant
                  ? occupant.isLocal || occupant.role === 'HOST'
                    ? t.liveGuestQualityGood
                    : t.liveGuestQualityFair
                  : t.liveGuestQualityWaiting;
                return (
                  <div
                    key={seatIdx}
                    className={`p-2 rounded-xl border text-center flex flex-col items-center justify-center gap-1 min-h-[76px] ${
                      occupant
                        ? occupant.role === 'HOST'
                          ? 'border-[#F23868]/60 bg-[#F23868]/10'
                          : 'border-[#25F4EE]/45 bg-[#25F4EE]/10'
                        : 'border-dashed border-[var(--border-color)] bg-[var(--bg-primary)]/60 opacity-80'
                    }`}
                  >
                    {occupant ? (
                      <>
                        <CreatorAvatar displayName={occupant.displayName} size={26} />
                        <span className="text-[10px] font-bold text-[var(--text-primary)] truncate w-full">
                          @{occupant.username}
                        </span>
                        <span className="text-[9px] font-mono-num text-[var(--text-secondary)]">
                          #{seatIdx + 1} {occupant.micMuted ? 'ðŸ”‡' : 'ðŸŽ™ï¸'}
                        </span>
                        <span
                          className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-full ${
                            occupant.isLocal || occupant.role === 'HOST'
                              ? 'bg-[#22C55E]/15 text-[#22C55E]'
                              : 'bg-[#FFD166]/15 text-[#FFD166]'
                          }`}
                        >
                          {qualityLabel}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="text-[10px] font-mono-num font-bold text-[var(--text-secondary)]">
                          {formatT(t.liveStageSeatLabel, { num: seatIdx + 1 })}
                        </span>
                        <span className="text-[9px] text-[var(--text-secondary)]">
                          {t.liveStageSeatOpen}
                        </span>
                        <span className="text-[9px] text-[#25F4EE]/80">{qualityLabel}</span>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Stage Rules Console */}
          <div className="p-3.5 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)] space-y-2.5">
            <div className="flex items-center justify-between text-xs font-bold text-[var(--text-primary)]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck size={14} className="text-[#25F4EE]" />{' '}
                {t.liveStageJoinRulesTitle}
              </span>
              {!isHost && (
                <span className="text-[10px] text-[var(--text-secondary)] font-normal">
                  {t.liveStageHostControlled}
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              {[
                {
                  key: 'allowGuestJoin' as const,
                  label: rules.allowGuestJoin
                    ? t.liveStageRuleOpenGuest
                    : t.liveStageRuleInviteOnly,
                  active: rules.allowGuestJoin,
                },
                {
                  key: 'requireHostApproval' as const,
                  label: t.liveStageRuleApprovalQueue,
                  active: rules.requireHostApproval,
                },
                {
                  key: 'pkLockedSeats' as const,
                  label: t.liveStageRuleLockSeats,
                  active: rules.pkLockedSeats,
                },
                {
                  key: 'muteOnEntry' as const,
                  label: t.liveStageRuleMuteGuests,
                  active: rules.muteOnEntry,
                },
              ].map((rule) => (
                <button
                  key={rule.key}
                  type="button"
                  disabled={!isHost}
                  onClick={() => updateStageRules(session.id, { [rule.key]: !rule.active })}
                  className={`px-3 py-2 rounded-xl border text-left font-semibold flex items-center justify-between gap-1.5 transition-colors ${
                    isHost ? 'cursor-pointer' : 'opacity-80 cursor-default'
                  } ${
                    rule.active
                      ? 'border-[#25F4EE]/55 bg-[#25F4EE]/15 text-[var(--text-primary)]'
                      : 'border-[var(--border-color)] bg-[var(--bg-secondary)] text-[var(--text-secondary)]'
                  }`}
                >
                  <span className="truncate">{rule.label}</span>
                  {rule.key === 'pkLockedSeats' && rule.active ? (
                    <Lock size={12} className="text-[#FFD166] shrink-0" />
                  ) : (
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        rule.active ? 'bg-[#22C55E]' : 'bg-white/25'
                      }`}
                    />
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Pending Host Approval Queue */}
          {pendingRequests.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase text-[#FFD166]">
                {formatT(t.liveStagePendingCount, { count: pendingRequests.length })}
              </div>
              {pendingRequests.map((req) => (
                <div
                  key={req.userId}
                  className="flex items-center justify-between p-2.5 rounded-2xl bg-[var(--bg-primary)] border border-[#FFD166]/40"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CreatorAvatar displayName={req.displayName} size={30} />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                        {req.displayName}
                      </div>
                      <div className="text-[10px] text-[var(--text-secondary)]">
                        @{req.username} Â· {t.liveStageRequestingText}
                      </div>
                    </div>
                  </div>
                  {isHost && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => approveStageRequest(session.id, req.userId)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#22C55E] text-white text-[11px] font-bold cursor-pointer"
                      >
                        <Check size={11} /> {t.liveStageApprove}
                      </button>
                      <button
                        type="button"
                        onClick={() => declineStageRequest(session.id, req.userId)}
                        className="px-2.5 py-1 rounded-full bg-white/10 text-[var(--text-secondary)] text-[11px] font-bold cursor-pointer"
                      >
                        {t.liveStageDecline}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Seated Participants Controls */}
          <div className="space-y-2">
            <div className="text-xs font-bold uppercase text-[var(--text-secondary)]">
              {t.liveStageSeatedControls}
            </div>
            {session.participants.map((p) => (
              <div
                key={p.userId}
                className="flex items-center justify-between p-2.5 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <CreatorAvatar displayName={p.displayName} size={32} />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                      {formatT(t.liveStageSeatLabel, { num: p.seatIndex + 1 })} Â· {p.displayName} ({p.role})
                    </div>
                    <div className="text-[11px] text-[var(--text-secondary)] truncate">
                      @{p.username}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleParticipantMic(session.id, p.userId)}
                    className="w-8 h-8 rounded-full bg-[var(--bg-tertiary)] flex items-center justify-center cursor-pointer"
                  >
                    {p.micMuted ? <MicOff size={14} className="text-[#EF4444]" /> : <Mic size={14} />}
                  </button>
                  {p.role !== 'HOST' && (
                    <button
                      type="button"
                      onClick={() => removeStageParticipant(session.id, p.userId)}
                      className="px-2.5 py-1 rounded-full bg-[#EF4444]/15 text-[#EF4444] text-[11px] font-bold cursor-pointer"
                    >
                      {t.liveStageRemove}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {isHost && availableCreatorsToInvite.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase text-[var(--text-secondary)]">
                {t.liveStageInviteTitle}
              </div>
              {availableCreatorsToInvite.slice(0, 6).map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between p-2.5 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CreatorAvatar displayName={c.displayName} size={30} />
                    <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                      @{c.username}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => inviteCreatorToStage(session.id, c)}
                    className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[var(--accent)] text-white text-[11px] font-bold btn-3d cursor-pointer"
                  >
                    <UserPlus size={12} /> {t.liveStageInviteBtn}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
};

/**
 * Compact Circular SVG Progress Ring Button for LIVE Gift Goals
 */
const GoalRingButton: React.FC<{
  pct: number;
  active: boolean;
  onClick: () => void;
  label: string;
  className?: string;
}> = ({ pct, active, onClick, label, className = '' }) => {
  const clamped = Math.max(0, Math.min(100, pct));
  const radius = 14;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`inline-flex items-center gap-1.5 min-h-[40px] pl-1.5 pr-2.5 py-1 rounded-full backdrop-blur-md border text-[11px] font-bold font-mono-num transition-all active:scale-95 cursor-pointer ${
        active
          ? 'bg-[#FFD166] text-[#090612] border-[#FFD166] shadow-[0_0_18px_rgba(255,209,102,0.45)]'
          : 'bg-black/55 border-white/15 text-white hover:border-[#FFD166]/60'
      } ${className}`}
    >
      <span className="relative w-7 h-7 flex items-center justify-center shrink-0">
        <svg viewBox="0 0 36 36" className="w-7 h-7 -rotate-90" aria-hidden="true">
          <circle
            cx="18"
            cy="18"
            r={radius}
            fill="none"
            stroke={active ? 'rgba(9,6,18,0.2)' : 'rgba(255,255,255,0.18)'}
            strokeWidth="3"
          />
          <circle
            cx="18"
            cy="18"
            r={radius}
            fill="none"
            stroke={active ? '#090612' : '#FFD166'}
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            className="transition-all duration-300"
          />
        </svg>
        <Target
          size={12}
          className={`absolute ${active ? 'text-[#090612]' : 'text-[#FFD166]'}`}
        />
      </span>
      <span>{clamped}%</span>
    </button>
  );
};

/**
 * Vertical Snap-Scroll LIVE Videos Feed for Viewers (launched when clicking Home -> LIVE)
 */
export const LiveFeedScreen: React.FC<{
  initialSessionId?: string;
  onNavigate: (route: AppRoute) => void;
}> = ({ initialSessionId, onNavigate }) => {
  const { t } = useAVYRAI18n();
  const {
    state,
    rankedLiveSessions,
    preferences,
    getLiveChat,
    getSupporters,
    sendLiveChat,
    toggleFollow,
    joinLiveStageAsGuest,
    leaveLiveStage,
    voteLivePoll,
    sendGift,
    syncServerLiveRooms,
  } = useAVYRA();

  useEffect(() => {
    void syncServerLiveRooms();
    const timer = window.setInterval(() => void syncServerLiveRooms(), 15_000);
    return () => window.clearInterval(timer);
  }, [syncServerLiveRooms]);

  const [selectedCategory, setSelectedCategory] = useState<string>('For You');
  const [isMuted, setIsMuted] = useState(true);
  const [isLoadingStage, setIsLoadingStage] = useState(true);
  const [chatDrafts, setChatDrafts] = useState<Record<string, string>>({});
  const [extraLikes, setExtraLikes] = useState<Record<string, number>>({});
  const [floatingHearts, setFloatingHearts] = useState<{ id: number; rightOffset: number }[]>([]);
  const [floatingReactions, setFloatingReactions] = useState<FloatingReactionItem[]>([]);
  const [giftTarget, setGiftTarget] = useState<{
    session: LiveSession;
    pkSide?: 'host' | 'opponent';
  } | null>(null);
  const [supportersSessionId, setSupportersSessionId] = useState<string | null>(null);
  const [stageSessionId, setStageSessionId] = useState<string | null>(null);
  const [goalPopoverSessionId, setGoalPopoverSessionId] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<string | null>(null);
  const [shareTarget, setShareTarget] = useState<ShareTargetPayload | null>(null);
  const [dismissedFeedCelebrations, setDismissedFeedCelebrations] = useState<Record<string, number>>({});

  useEffect(() => {
    const timer = window.setTimeout(() => setIsLoadingStage(false), 360);
    return () => window.clearTimeout(timer);
  }, []);

  const containerRef = useRef<HTMLDivElement | null>(null);

  const rankedFilteredLive = useMemo(
    () =>
      rankedLiveSessions.filter(
        ({ session }) => selectedCategory === 'For You' || session.category === selectedCategory
      ),
    [rankedLiveSessions, selectedCategory]
  );

  const liveStreams = useMemo(
    () => rankedFilteredLive.map((r) => r.session),
    [rankedFilteredLive]
  );

  const initialIdx = useMemo(() => {
    if (!initialSessionId) return 0;
    const found = liveStreams.findIndex((s) => s.id === initialSessionId);
    return found >= 0 ? found : 0;
  }, [initialSessionId, liveStreams]);

  const [activeIndex, setActiveIndex] = useState(initialIdx);
  const prevFeedPkStatusRef = useRef<'active' | 'ended' | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || initialIdx <= 0) return;
    el.scrollTo({ top: initialIdx * el.clientHeight });
  }, [initialIdx]);

  const creatorsById = useMemo(() => {
    const map: Record<string, (typeof state.creators)[number]> = {};
    for (const c of state.creators) map[c.id] = c;
    return map;
  }, [state.creators]);

  const handleScroll = () => {
    const el = containerRef.current;
    if (!el || el.clientHeight === 0) return;
    const idx = Math.round(el.scrollTop / el.clientHeight);
    if (idx !== activeIndex && idx >= 0 && idx < liveStreams.length) {
      setActiveIndex(idx);
    }
  };

  const scrollToIndex = (nextIdx: number) => {
    const el = containerRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(liveStreams.length - 1, nextIdx));
    el.scrollTo({ top: clamped * el.clientHeight, behavior: 'smooth' });
    setActiveIndex(clamped);
  };

  const triggerHeartReaction = (sessionId: string) => {
    triggerHaptic('tap', preferences.hapticsEnabled);
    setExtraLikes((prev) => ({ ...prev, [sessionId]: (prev[sessionId] ?? 0) + 1 }));
    liveBattleFeed.publishLike({
      sessionId,
      senderUsername: preferences.myUsername,
      emoji: 'â¤ï¸',
    });
    const id = Date.now() + Math.random();
    const rightOffset = 18 + Math.round(Math.random() * 24);
    setFloatingHearts((prev) => [...prev.slice(-8), { id, rightOffset }]);
    window.setTimeout(() => {
      setFloatingHearts((prev) => prev.filter((h) => h.id !== id));
    }, 820);
  };

  const handleSendPkReaction = (emoji: string) => {
    triggerHaptic('tap', preferences.hapticsEnabled);
    playPkSpatialSfx('reaction', preferences.soundEffectsEnabled, Math.random() * 1.4 - 0.7);
    if (liveStreams[activeIndex]?.id) {
      liveBattleFeed.publishLike({
        sessionId: liveStreams[activeIndex].id,
        senderUsername: preferences.myUsername,
        emoji,
      });
    }
    const id = Date.now() + Math.random();
    const leftPct = 14 + Math.round(Math.random() * 72);
    const tiltDeg = Math.round(Math.random() * 24 - 12);
    setFloatingReactions((prev) => [...prev.slice(-14), { id, emoji, leftPct, tiltDeg }]);
    window.setTimeout(() => {
      setFloatingReactions((prev) => prev.filter((r) => r.id !== id));
    }, 2150);
  };

  const activeStageSession =
    liveStreams.find((s) => s.id === stageSessionId) ?? null;

  const activeLiveSession = liveStreams[activeIndex] ?? null;

  useEffect(() => {
    const status = activeLiveSession?.pkBattle?.isActive
      ? activeLiveSession.pkBattle.status
      : null;
    if (status === 'ended' && prevFeedPkStatusRef.current === 'active') {
      playPkSpatialSfx('victory', preferences.soundEffectsEnabled);
      triggerHaptic('victory', preferences.hapticsEnabled);
    }
    prevFeedPkStatusRef.current = status;
  }, [
    activeLiveSession?.id,
    activeLiveSession?.pkBattle?.isActive,
    activeLiveSession?.pkBattle?.status,
    preferences.soundEffectsEnabled,
    preferences.hapticsEnabled,
  ]);
  const activeSessionChat = activeLiveSession ? getLiveChat(activeLiveSession.id) : [];
  const activeGoalPct = activeLiveSession
    ? Math.min(
        100,
        Math.round(
          (activeLiveSession.giftGoalCurrent / Math.max(1, activeLiveSession.giftGoalTarget)) * 100
        )
      )
    : 0;
  const activeDraftText = activeLiveSession ? chatDrafts[activeLiveSession.id] ?? '' : '';

  return (
    <div className="relative w-full h-full bg-[#06040C] flex items-center justify-center overflow-hidden">
      <div className="w-full h-full max-w-6xl mx-auto flex flex-col lg:flex-row items-center justify-center lg:gap-6 lg:px-6">
        {/* Vertical LIVE Video Stage */}
        <div className="relative w-full max-w-[460px] h-full lg:h-[calc(100%-24px)] bg-black lg:rounded-3xl lg:border lg:border-white/15 overflow-hidden shadow-[0_24px_70px_rgba(0,0,0,0.85)]">
          {/* Top Overlay Header (Mobile & Desktop sleek glass controls + Search) */}
          <div className="absolute top-0 inset-x-0 z-[var(--z-controls)] px-3 pt-[max(12px,env(safe-area-inset-top))] pb-3 bg-gradient-to-b from-black/32 via-black/8 to-transparent space-y-2.5 pointer-events-none">
            <div className="flex items-center justify-between gap-2">
              <div className="pointer-events-auto flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'Home' })}
                  aria-label={t.back}
                  className="w-10 h-10 shrink-0 rounded-full feed-glass-pill text-white flex items-center justify-center feed-text-shadow active:scale-95 transition-all cursor-pointer"
                >
                  <ArrowLeft size={16} />
                </button>

                <div className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-full bg-gradient-to-r from-[#F23868]/90 to-[#FF3B7F]/90 backdrop-blur-md text-white text-xs font-extrabold shadow-lg whitespace-nowrap">
                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-live-dot" />
                  <span className="hidden sm:inline">
                    {formatT(t.liveFeedTitleCount, { count: liveStreams.length })}
                  </span>
                  <span className="sm:hidden font-mono-num">
                    {liveStreams.length} {t.live}
                  </span>
                </div>
              </div>

              <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'Discover' })}
                  title={t.feedAriaSearch}
                  aria-label={t.feedAriaSearch}
                  className="w-10 h-10 rounded-full feed-glass-pill text-white flex items-center justify-center active:scale-95 transition-all cursor-pointer"
                >
                  <Search size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate({ name: 'GoLivePreview' })}
                  title={t.liveGoLive}
                  aria-label={t.liveGoLive}
                  className="w-10 h-10 rounded-full bg-gradient-to-br from-[#F23868] to-[#9B5DE5] text-white flex items-center justify-center shadow-lg active:scale-95 transition-all cursor-pointer"
                >
                  <Radio size={16} />
                </button>
              </div>
            </div>

            <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {['For You', 'Music', 'Travel', 'Gaming', 'Technology', 'Food', 'Comedy'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat);
                    setActiveIndex(0);
                  }}
                  className={`min-h-[34px] px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-white text-black shadow-md'
                      : 'feed-glass-pill text-white/90 hover:text-white feed-text-shadow'
                  }`}
                >
                  {cat === 'For You' ? t.liveFeedAll : translateLiveCategory(cat, t)}
                </button>
              ))}
            </div>
          </div>

          {/* Desktop Up/Down Prev/Next Controls */}
          {liveStreams.length > 1 && (
            <div className="hidden md:flex flex-col gap-2 absolute left-3 top-1/2 -translate-y-1/2 z-[var(--z-controls)]">
              <button
                type="button"
                onClick={() => scrollToIndex(activeIndex - 1)}
                disabled={activeIndex === 0}
                aria-label={t.liveFeedPrevAria}
                className="w-9 h-9 rounded-full feed-glass-pill text-white flex items-center justify-center disabled:opacity-30 cursor-pointer"
              >
                <ChevronUp size={16} />
              </button>
              <button
                type="button"
                onClick={() => scrollToIndex(activeIndex + 1)}
                disabled={activeIndex >= liveStreams.length - 1}
                aria-label={t.liveFeedNextAria}
                className="w-9 h-9 rounded-full feed-glass-pill text-white flex items-center justify-center disabled:opacity-30 cursor-pointer"
              >
                <ChevronDown size={16} />
              </button>
            </div>
          )}

          {/* Snap Vertical LIVE Streams */}
          {isLoadingStage ? (
            <LiveSkeletonStage />
          ) : liveStreams.length === 0 ? (
            <div className="w-full h-full flex items-center justify-center p-6 bg-[var(--bg-primary)]">
              <AVYRAEmptyState
                title={formatT(t.liveFeedEmptyCat, {
                  category: translateLiveCategory(selectedCategory, t),
                })}
                subtitle={t.liveFeedEmptySub}
                actionLabel={t.liveFeedShowAll}
                onAction={() => setSelectedCategory('For You')}
              />
            </div>
          ) : (
            <div
              ref={containerRef}
              onScroll={handleScroll}
              className="w-full h-full overflow-y-scroll snap-y snap-mandatory no-scrollbar"
            >
              {liveStreams.map((session, idx) => {
                const creator = creatorsById[session.hostId];
                const isMe = session.hostId === MY_USER_ID;
                const isFollowing = creator?.isFollowing ?? false;
                const isOnStage = session.participants.some((p) => p.userId === MY_USER_ID);
                const chatMessages = getLiveChat(session.id).slice(-4);
                const goalPct = Math.min(
                  100,
                  Math.round((session.giftGoalCurrent / Math.max(1, session.giftGoalTarget)) * 100)
                );
                const draftText = chatDrafts[session.id] ?? '';
                const hasPk = Boolean(session.pkBattle?.isActive);
                const isGoalOpen = goalPopoverSessionId === session.id;

                return (
                  <div
                    key={session.id}
                    className="relative w-full h-full snap-start shrink-0 overflow-hidden"
                  >
                    {/* Video or Split-Screen PK Battle Stage */}
                    {hasPk ? (
                      <LivePkSplitStage
                        session={session}
                        isHost={isMe}
                        filterPreset={session.filterPreset ?? 'Original'}
                        hasRightToolRail
                        hideBuiltInEndedCard
                        boostBottomClass="bottom-[196px]"
                        onGiftSide={(side) => setGiftTarget({ session, pkSide: side })}
                      />
                    ) : (
                      <>
                        <AVYRAVideoPlayer
                          videoUri={DEMO_VIDEO_URL}
                          genreKey={session.genreKey}
                          filterPreset={session.filterPreset}
                          isActive={idx === activeIndex}
                          isMuted={isMuted}
                          onToggleMute={() => setIsMuted((m) => !m)}
                          onDoubleTapLike={() => triggerHeartReaction(session.id)}
                          unmuteHint={t.feedTapUnmute}
                          muteClassName="top-[116px] md:top-[188px] left-3"
                        />
                        <LiveTemplateOverlay templateId={session.templateId} />
                      </>
                    )}

                    {/* Viewer LIVE Host Strip (Spacious & Uncluttered) */}
                    <div className="absolute top-[60px] md:top-[96px] inset-x-3 z-[var(--z-controls)] space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-full feed-glass-pill min-w-0">
                          <CreatorAvatar
                            displayName={session.hostName}
                            size={32}
                            isLive
                            onClick={() =>
                              isMe
                                ? onNavigate({ name: 'Profile' })
                                : onNavigate({ name: 'UserProfile', creatorId: session.hostId })
                            }
                          />
                          <div className="min-w-0 text-white">
                            <div className="flex items-center gap-1 text-xs font-bold truncate feed-text-shadow">
                              <span className="truncate max-w-[120px] sm:max-w-[140px]">
                                {session.hostName}
                              </span>
                              {session.hostVerified && <VerifiedBadge size={11} />}
                            </div>
                            <div className="flex items-center gap-1 text-[10px] text-white/85 font-mono-num feed-text-shadow">
                              <Eye size={10} className="text-[#25F4EE]" />
                              <span>
                                {formatCompactCount(
                                  session.viewerCount + (extraLikes[session.id] ?? 0)
                                )}
                              </span>
                              <span className="hidden sm:inline">{t.liveViewers}</span>
                            </div>
                          </div>
                          {!isMe && creator && (
                            <button
                              type="button"
                              onClick={() => toggleFollow(creator.id)}
                              className={`ml-0.5 min-h-[30px] px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap transition-all active:scale-95 cursor-pointer ${
                                isFollowing
                                  ? 'bg-white/18 text-white hover:bg-white/28'
                                  : 'bg-[#F23868] text-white shadow-[0_0_12px_rgba(242,56,104,0.45)]'
                              }`}
                            >
                              {isFollowing ? t.following : `+ ${t.follow}`}
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {!hasPk && (
                            <GoalRingButton
                              pct={goalPct}
                              active={isGoalOpen}
                              label={t.liveGoal}
                              className="md:hidden"
                              onClick={() =>
                                setGoalPopoverSessionId((prev) =>
                                  prev === session.id ? null : session.id
                                )
                              }
                            />
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              onNavigate({ name: 'LiveRoom', sessionId: session.id })
                            }
                            title={t.liveFeedOpenRoomTitle}
                            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-full feed-glass-pill text-white text-xs font-bold feed-text-shadow hover:border-[#25F4EE]/60 active:scale-95 transition-all cursor-pointer"
                          >
                            <Radio size={13} className="text-[#25F4EE]" />
                            <span>{t.liveFeedRoomBtn}</span>
                          </button>
                        </div>
                      </div>

                      {/* Gift Goal & Pinned Studio Notice Card (Desktop always shown; Mobile shown when Goal icon tapped) */}
                      {!hasPk && (
                        <div
                          className={`${
                            isGoalOpen ? 'block gift-pop-3d' : 'hidden md:block'
                          } p-3 rounded-2xl feed-glass-surface text-white space-y-2 shadow-2xl`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-white leading-snug line-clamp-1">
                                {session.title}
                              </div>
                              <div className="flex items-center gap-2 mt-0.5 text-[11px] text-white/70">
                                <span>{translateLiveCategory(session.category, t)}</span>
                                <span aria-hidden="true">Â·</span>
                                <span className="font-mono-num font-bold text-[#FFD166]">
                                  {session.giftGoalCurrent.toLocaleString()} /{' '}
                                  {session.giftGoalTarget.toLocaleString()} {t.coins}
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  triggerNepaliFolkHaptic('gift_quick', preferences.hapticsEnabled);
                                  void sendGift({
                                    gift: GIFT_CATALOG[0],
                                    recipientName: session.hostName,
                                    recipientUsername: session.hostUsername,
                                    liveSessionId: session.id,
                                    quantity: 1,
                                  });
                                }}
                                title={t.liveQuickChiyaTitle}
                                className="min-h-[30px] px-2.5 py-1 rounded-full bg-[#FFD166]/20 border border-[#FFD166]/50 text-[#FFD166] text-[11px] font-bold hover:bg-[#FFD166]/30 cursor-pointer whitespace-nowrap"
                              >
                                â˜• +{GIFT_CATALOG[0].coinCost}
                              </button>
                              <button
                                type="button"
                                onClick={() => setGoalPopoverSessionId(null)}
                                aria-label={t.close}
                                className="md:hidden w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
                              >
                                <X size={13} />
                              </button>
                            </div>
                          </div>

                          <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#FFD166] via-[#FF7B54] to-[#F23868] transition-all duration-300"
                              style={{ width: `${goalPct}%` }}
                            />
                          </div>

                          {session.pinnedNotice && (
                            <div className="flex items-center gap-1.5 pt-1 border-t border-white/10 text-[11px] text-white/85">
                              <Pin size={11} className="text-[#FFD166] shrink-0" />
                              <span className="truncate">{session.pinnedNotice}</span>
                            </div>
                          )}
                        </div>
                      )}

                      {session.activePoll && (
                        <LivePollWidget
                          session={session}
                          isHost={isMe}
                          onVote={(optIdx) => voteLivePoll(session.id, optIdx)}
                        />
                      )}
                    </div>

                    {/* Right Ergonomic Action Rail (44px Hit Targets) */}
                    <div className="absolute right-2.5 bottom-[88px] z-[var(--z-controls)] flex flex-col items-center gap-2.5 text-white">
                      <button
                        type="button"
                        onClick={() => setSupportersSessionId(session.id)}
                        className="flex flex-col items-center gap-0.5 cursor-pointer group active:scale-90 transition-transform"
                      >
                        <span className="w-11 h-11 rounded-full feed-glass-pill flex items-center justify-center text-[#FFD166] group-hover:border-[#FFD166]/60 transition-colors">
                          <Trophy size={18} />
                        </span>
                        <span className="text-[10px] font-bold feed-text-shadow">
                          {t.liveFeedTopBtn}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setStageSessionId(session.id)}
                        className="flex flex-col items-center gap-0.5 cursor-pointer group active:scale-90 transition-transform"
                      >
                        <span className="w-11 h-11 rounded-full feed-glass-pill flex items-center justify-center text-[#25F4EE] group-hover:border-[#25F4EE]/60 transition-colors">
                          <Users size={18} />
                        </span>
                        <span className="text-[10px] font-bold font-mono-num feed-text-shadow">
                          {session.participants.length}/{session.maxParticipants}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setGiftTarget({ session })}
                        aria-label={t.feedSendGift}
                        className="flex flex-col items-center gap-0.5 cursor-pointer group active:scale-90 transition-transform"
                      >
                        <span className="w-11 h-11 rounded-full bg-gradient-to-br from-[#F23868]/80 to-[#9B5DE5]/80 backdrop-blur-md border border-[#FFD166]/70 flex items-center justify-center shadow-[0_8px_20px_rgba(242,56,104,0.35)] group-hover:scale-105 transition-transform">
                          <Gift size={19} className="text-[#FFD166]" />
                        </span>
                        <span className="text-[10px] font-bold feed-text-shadow">
                          {t.feedSendGift}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => triggerHeartReaction(session.id)}
                        aria-label={t.liveSendHeartAria}
                        className="flex flex-col items-center gap-0.5 cursor-pointer group active:scale-90 transition-transform"
                      >
                        <span className="w-11 h-11 rounded-full bg-[#F23868]/22 backdrop-blur-md border border-[#F23868]/55 text-[#F23868] flex items-center justify-center shadow-lg">
                          <Heart size={19} fill="currentColor" />
                        </span>
                        <span className="text-[10px] font-bold font-mono-num feed-text-shadow">
                          {formatCompactCount(session.viewerCount + (extraLikes[session.id] ?? 0))}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('button3d', preferences.hapticsEnabled);
                          setShareTarget({
                            kind: 'live',
                            id: session.id,
                            title: session.title,
                            subtitle: `Watch @${session.hostUsername} LIVE on AVYRA`,
                            shareUrl: `https://AVYRA.app/live/${session.id}`,
                          });
                        }}
                        aria-label={t.liveShareStreamAria}
                        className="flex flex-col items-center gap-0.5 cursor-pointer group active:scale-90 transition-transform"
                      >
                        <span className="w-11 h-11 rounded-full feed-glass-pill text-[#25F4EE] flex items-center justify-center">
                          <Share2 size={17} />
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setReportTarget(`LIVE stream @${session.hostUsername}`)}
                        aria-label={t.liveReportStreamAria}
                        className="w-10 h-10 rounded-full feed-glass-pill text-white/85 hover:text-[#EF4444] flex items-center justify-center cursor-pointer active:scale-90 transition-transform"
                      >
                        <Flag size={14} />
                      </button>
                    </div>

                    {/* PK 3D Winner Celebration + Confetti & Floating Split-Screen Reactions */}
                    {idx === activeIndex &&
                      hasPk &&
                      session.pkBattle?.status === 'ended' &&
                      dismissedFeedCelebrations[session.id] !== session.pkBattle.roundNumber && (
                        <PKBattleWinnerCelebration
                          session={session}
                          supporters={getSupporters(session.id)}
                          isHost={isMe}
                          compact
                          particleCount={36}
                          soundEnabled={preferences.soundEffectsEnabled}
                          onShareResult={() =>
                            setShareTarget({
                              kind: 'live',
                              id: session.id,
                              title: `${session.hostName} vs ${session.pkBattle?.opponentName ?? ''}`,
                              subtitle: `PK Battle Score ${session.pkBattle?.hostScore ?? 0} - ${session.pkBattle?.opponentScore ?? 0} on AVYRA`,
                              shareUrl: `https://AVYRA.app/live/${session.id}`,
                            })
                          }
                          onClosePk={() =>
                            setDismissedFeedCelebrations((prev) => ({
                              ...prev,
                              [session.id]: session.pkBattle?.roundNumber ?? 0,
                            }))
                          }
                        />
                      )}
                    {idx === activeIndex && <FloatingPkReactions items={floatingReactions} />}
                    {idx === activeIndex && (
                      <LiveInteractionLayer
                        sessionId={session.id}
                        hasPk={hasPk}
                        isCompact
                        soundEnabled={preferences.soundEffectsEnabled}
                      />
                    )}

                    {/* Floating Hearts Burst */}
                    {idx === activeIndex &&
                      floatingHearts.map((heart) => (
                        <div
                          key={heart.id}
                          className="absolute bottom-28 z-[var(--z-controls)] pointer-events-none animate-heart-burst text-[#F23868]"
                          style={{ right: heart.rightOffset }}
                        >
                          <Heart size={28} fill="#F23868" />
                        </div>
                      ))}

                    {/* Bottom Scrim (Optimal transparency for live video background) */}
                    <div className="absolute inset-x-0 bottom-0 h-40 pointer-events-none bg-gradient-to-t from-black/44 via-black/12 to-transparent z-[var(--z-scrim)]" />

                    {/* Bottom Viewer Overlay: Quick Reactions + Floating LIVE Chat + Clean Composer Dock */}
                    <div className="absolute bottom-[max(14px,env(safe-area-inset-bottom))] inset-x-3 z-[var(--z-controls)] space-y-2.5">
                      {hasPk && (
                        <PkReactionPanel onSendReaction={handleSendPkReaction} />
                      )}
                      <div className="max-w-[78%] lg:hidden space-y-1.5 pointer-events-none [mask-image:linear-gradient(to_bottom,transparent,black_24%)]">
                        {chatMessages.map((msg) => (
                          <div
                            key={msg.id}
                            className={`inline-block px-3 py-1.5 rounded-2xl text-xs backdrop-blur-md shadow-sm ${
                              msg.isGift
                                ? 'bg-gradient-to-r from-[#FFD166]/30 to-[#F23868]/38 border border-[#FFD166]/55 text-white'
                                : 'bg-black/26 border border-white/15 text-white feed-text-shadow'
                            }`}
                          >
                            <span className="font-bold text-[#25F4EE] mr-1.5">
                              @{msg.senderName}
                            </span>
                            {msg.giftEmoji && <span className="mr-1">{msg.giftEmoji}</span>}
                            <span>{msg.message}</span>
                          </div>
                        ))}
                      </div>

                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!draftText.trim()) return;
                          sendLiveChat(session.id, draftText);
                          setChatDrafts((prev) => ({ ...prev, [session.id]: '' }));
                        }}
                        className="flex items-center gap-2"
                      >
                        <input
                          type="text"
                          value={draftText}
                          onChange={(e) =>
                            setChatDrafts((prev) => ({ ...prev, [session.id]: e.target.value }))
                          }
                          placeholder={formatT(t.liveFeedCommentAs, {
                            username: preferences.myUsername,
                          })}
                          className="flex-1 min-w-0 h-11 px-4 rounded-full feed-glass-pill text-xs text-white placeholder:text-white/75 focus:outline-none focus:border-[#25F4EE]"
                        />
                        {draftText.trim() && (
                          <button
                            type="submit"
                            aria-label={t.send}
                            className="w-11 h-11 rounded-full bg-[#F23868] text-white flex items-center justify-center shrink-0 shadow-lg active:scale-95 transition-transform cursor-pointer"
                          >
                            <Send size={16} />
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            isOnStage ? leaveLiveStage(session.id) : joinLiveStageAsGuest(session.id)
                          }
                          className={`px-3.5 h-11 rounded-full text-xs font-bold shrink-0 cursor-pointer whitespace-nowrap transition-colors ${
                            isOnStage
                              ? 'bg-[#EF4444]/30 backdrop-blur-md border border-[#EF4444]/60 text-white'
                              : 'feed-glass-pill text-[#25F4EE] hover:border-[#25F4EE]/55'
                          }`}
                        >
                          {isOnStage ? t.liveFeedOnStageBtn : t.liveFeedJoinStageBtn}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            triggerNepaliFolkHaptic('gift_quick', preferences.hapticsEnabled);
                            void sendGift({
                              gift: GIFT_CATALOG[0],
                              recipientName: session.hostName,
                              recipientUsername: session.hostUsername,
                              liveSessionId: session.id,
                              quantity: 1,
                            });
                          }}
                          title={t.liveQuickChiyaTitle}
                          className="w-11 h-11 rounded-full feed-glass-pill-gold text-base flex items-center justify-center shrink-0 active:scale-90 transition-transform cursor-pointer"
                        >
                          â˜•
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            triggerNepaliFolkHaptic('gift_send', preferences.hapticsEnabled);
                            void sendGift({
                              gift: GIFT_CATALOG[2],
                              recipientName: session.hostName,
                              recipientUsername: session.hostUsername,
                              liveSessionId: session.id,
                              quantity: 1,
                            });
                          }}
                          title={t.liveQuickRoseTitle}
                          className="w-11 h-11 rounded-full feed-glass-pill border-[#F23868]/50 text-base flex items-center justify-center shrink-0 active:scale-90 transition-transform cursor-pointer"
                        >
                          ðŸŒ¹
                        </button>
                      </form>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Desktop Companion Live Chat & Stage Deck */}
        {activeLiveSession && (
          <div className="hidden lg:flex flex-col w-[390px] h-[calc(100%-24px)] rounded-3xl lg-dark lg-primary bg-[#140F24]/82 border border-white/15 text-white overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <LivePulseBadge label={t.live} />
                  <span className="text-xs text-white/70 truncate">
                    {translateLiveCategory(activeLiveSession.category, t)} Â·{' '}
                    <span className="font-mono-num">
                      {formatCompactCount(activeLiveSession.viewerCount)}
                    </span>
                  </span>
                </div>
                <div className="font-display font-bold text-sm text-white mt-1.5 truncate">
                  {activeLiveSession.title}
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  onNavigate({ name: 'LiveRoom', sessionId: activeLiveSession.id })
                }
                className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.liveFeedRoomBtn}
              </button>
            </div>

            {/* Live Goal Summary inside Desktop Panel */}
            <div className="px-5 py-3.5 border-b border-white/10 bg-black/25 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white/80">{t.liveGoal}</span>
                <span className="font-mono-num font-bold text-[#FFD166]">
                  {activeLiveSession.giftGoalCurrent.toLocaleString()} /{' '}
                  {activeLiveSession.giftGoalTarget.toLocaleString()} {t.coins} ({activeGoalPct}%)
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#FFD166] via-[#FF7B54] to-[#F23868] transition-all duration-300"
                  style={{ width: `${activeGoalPct}%` }}
                />
              </div>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setGiftTarget({ session: activeLiveSession })}
                  className="flex-1 py-2 rounded-full bg-gradient-to-r from-[#F23868] to-[#9B5DE5] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Gift size={13} className="text-[#FFD166]" /> {t.feedSendGift}
                </button>
                <button
                  type="button"
                  onClick={() => setStageSessionId(activeLiveSession.id)}
                  className="px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center gap-1.5 font-mono-num cursor-pointer"
                >
                  <Users size={13} className="text-[#25F4EE]" />
                  {activeLiveSession.participants.length}/{activeLiveSession.maxParticipants}
                </button>
              </div>
            </div>

            {/* Full Scrollable Live Chat Stream */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {activeSessionChat.map((msg) => (
                <div
                  key={msg.id}
                  className={`px-3 py-2 rounded-2xl text-xs ${
                    msg.isGift
                      ? 'bg-gradient-to-r from-[#FFD166]/20 to-[#F23868]/25 border border-[#FFD166]/45 text-white'
                      : 'bg-white/5 border border-white/10 text-white/95'
                  }`}
                >
                  <span className="font-bold text-[#25F4EE] mr-1.5">@{msg.senderName}</span>
                  {msg.giftEmoji && <span className="mr-1">{msg.giftEmoji}</span>}
                  <span>{msg.message}</span>
                </div>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!activeDraftText.trim()) return;
                sendLiveChat(activeLiveSession.id, activeDraftText);
                setChatDrafts((prev) => ({ ...prev, [activeLiveSession.id]: '' }));
              }}
              className="p-3.5 border-t border-white/10 bg-black/35 flex items-center gap-2"
            >
              <input
                type="text"
                value={activeDraftText}
                onChange={(e) =>
                  setChatDrafts((prev) => ({
                    ...prev,
                    [activeLiveSession.id]: e.target.value,
                  }))
                }
                placeholder={formatT(t.liveFeedCommentAs, {
                  username: preferences.myUsername,
                })}
                className="flex-1 px-3.5 py-2.5 rounded-full bg-white/10 border border-white/15 text-xs text-white placeholder:text-white/55 focus:outline-none focus:border-[#25F4EE]"
              />
              <button
                type="submit"
                disabled={!activeDraftText.trim()}
                aria-label={t.send}
                className="w-10 h-10 rounded-full bg-[#F23868] text-white flex items-center justify-center disabled:opacity-40 cursor-pointer shrink-0"
              >
                <Send size={14} />
              </button>
            </form>
          </div>
        )}
      </div>

      {/* Modals */}
      <StageRosterModal
        open={Boolean(activeStageSession)}
        session={activeStageSession}
        onClose={() => setStageSessionId(null)}
      />
      <SendCoinsBottomSheet
        open={Boolean(giftTarget)}
        recipientName={giftTarget?.session.hostName ?? ''}
        recipientUsername={giftTarget?.session.hostUsername ?? ''}
        liveSessionId={giftTarget?.session.id}
        defaultTier="live_premium"
        pkSide={giftTarget?.pkSide}
        pkOpponentName={
          giftTarget?.session.pkBattle?.isActive
            ? giftTarget.session.pkBattle.opponentName
            : undefined
        }
        pkOpponentUsername={
          giftTarget?.session.pkBattle?.isActive
            ? giftTarget.session.pkBattle.opponentUsername
            : undefined
        }
        onClose={() => setGiftTarget(null)}
        onNavigateWallet={() => onNavigate({ name: 'Wallet' })}
      />
      <SupportersBottomSheet
        open={Boolean(supportersSessionId)}
        sessionId={supportersSessionId ?? ''}
        onClose={() => setSupportersSessionId(null)}
      />
      <ReportBottomSheet
        open={Boolean(reportTarget)}
        targetLabel={reportTarget ?? ''}
        onClose={() => setReportTarget(null)}
      />
      <ShareSheetModal target={shareTarget} onClose={() => setShareTarget(null)} />
    </div>
  );
};

export const LiveDiscoveryScreen: React.FC<{ onNavigate: (route: AppRoute) => void }> = ({
  onNavigate,
}) => {
  const { t } = useAVYRAI18n();
  const { rankedLiveSessions, state, preferences, showMessage, syncServerLiveRooms } = useAVYRA();
  const { scheduledEvents, addScheduledEvent, toggleScheduledEventReminder } = useFrontendGaps();

  useEffect(() => {
    void syncServerLiveRooms();
    const timer = window.setInterval(() => void syncServerLiveRooms(), 15_000);
    return () => window.clearInterval(timer);
  }, [syncServerLiveRooms]);
  const [selectedCategory, setSelectedCategory] = useState('For You');
  const [reminders, setReminders] = useState<Record<string, boolean>>({});
  const [shareTarget, setShareTarget] = useState<ShareTargetPayload | null>(null);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [schedTitle, setSchedTitle] = useState('');
  const [schedCategory, setSchedCategory] = useState('Music');
  const [schedAudience, setSchedAudience] = useState<'Public' | 'Followers'>('Public');
  const [schedDate, setSchedDate] = useState('Tomorrow');
  const [schedTimeNpt, setSchedTimeNpt] = useState('8:30 PM NPT');

  const scheduledStreams = useMemo(
    () => state.liveSessions.filter((s) => s.isScheduled),
    [state.liveSessions]
  );

  const activeRankedStreams = useMemo(
    () =>
      rankedLiveSessions.filter(
        ({ session }) => selectedCategory === 'For You' || session.category === selectedCategory
      ),
    [rankedLiveSessions, selectedCategory]
  );

  const totalLiveViewers = useMemo(
    () => activeRankedStreams.reduce((sum, item) => sum + item.session.viewerCount, 0),
    [activeRankedStreams]
  );

  return (
    <div className="AVYRA-page-container space-y-8">
      <AVYRAPageHeader
        title={t.liveDiscoveryTitle}
        subtitle={t.liveHubSub}
        actions={
          <>
            <AVYRAButton
              size="sm"
              variant="secondary"
              onClick={() => onNavigate({ name: 'LiveFeed' })}
            >
              <Eye size={15} className="text-[#25F4EE]" /> {t.liveWatchAll}
            </AVYRAButton>
            <AVYRAButton
              size="sm"
              variant="primary"
              onClick={() => onNavigate({ name: 'GoLivePreview' })}
            >
              <Radio size={15} /> {t.liveGoLive}
            </AVYRAButton>
          </>
        }
      />

      {/* Hero Portal Card */}
      <div className="relative rounded-3xl overflow-hidden lg-dark lg-crystal border border-white/15 bg-[#090612] min-h-[210px] flex items-end p-6 sm:p-8 card-3d">
        <img
          src="/assets/images/img_live_portal.jpg"
          alt="AVYRA LIVE Portal"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-75"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/60 to-black/20" />
        <div className="relative z-[var(--z-stage)] w-full flex flex-col sm:flex-row sm:items-end justify-between gap-4 text-white">
          <div className="max-w-xl space-y-2.5">
            <div className="flex items-center gap-2.5 flex-wrap">
              <LivePulseBadge label={t.liveDiscoveryHeroBadge} />
              <span className="text-xs text-white/75 font-mono-num">
                {activeRankedStreams.length} {t.liveNow} Â· {formatCompactCount(totalLiveViewers)}{' '}
                {t.liveViewers}
              </span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold leading-tight [text-wrap:balance]">
              {t.liveHubHeroTitle}
            </h2>
            <p className="text-xs sm:text-sm text-white/80 max-w-lg">
              {t.liveHubHeroSub}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate({ name: 'LiveFeed' })}
            className="self-start sm:self-end inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full bg-white text-[#090612] text-xs font-extrabold shadow-xl hover:bg-[#25F4EE] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Radio size={15} className="text-[#F23868]" />
            <span>{t.liveWatchAll}</span>
          </button>
        </div>
      </div>

      {/* Category Filter Strip */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
        {LIVE_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`min-h-[38px] px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              selectedCategory === cat
                ? 'bg-[var(--accent)] text-white btn-3d'
                : 'lg-floating text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {translateLiveCategory(cat, t)}
          </button>
        ))}
      </div>

      {/* Active Streams */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between">
          <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
            {t.liveNow} ({activeRankedStreams.length})
          </h3>
        </div>
        {activeRankedStreams.length === 0 ? (
          <AVYRAEmptyState
            title={formatT(t.liveFeedEmptyCat, {
              category: translateLiveCategory(selectedCategory, t),
            })}
            subtitle={t.liveHubEmptySub}
            actionLabel={t.liveFeedShowAll}
            onAction={() => setSelectedCategory('For You')}
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 scene-3d">
            {activeRankedStreams.map(({ session, reasonTag }) => {
              const goalPct = Math.min(
                100,
                Math.round((session.giftGoalCurrent / Math.max(1, session.giftGoalTarget)) * 100)
              );
              const isPk = Boolean(session.pkBattle?.isActive);
              return (
                <button
                  key={session.id}
                  type="button"
                  onClick={() => onNavigate({ name: 'LiveFeed', initialSessionId: session.id })}
                  className="rounded-3xl overflow-hidden lg-primary hover:border-[var(--accent)] text-left card-3d cursor-pointer group flex flex-col"
                >
                  <div className="relative h-52 w-full bg-black overflow-hidden">
                    <img
                      src={getGenreCoverUrl(session.genreKey)}
                      alt={session.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover opacity-85 group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-black/35" />
                    <div className="absolute top-3 left-3 flex items-center gap-1.5">
                      <LivePulseBadge label={t.live} />
                      {isPk && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#F23868] to-[#25F4EE] text-white text-[10px] font-extrabold shadow">
                          <Swords size={10} /> PK
                        </span>
                      )}
                    </div>
                    <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md text-white text-xs font-mono-num font-bold flex items-center gap-1">
                      <Eye size={12} className="text-[#25F4EE]" />{' '}
                      {formatCompactCount(session.viewerCount)}
                    </div>
                    <div className="absolute bottom-3.5 inset-x-4 text-white space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-[#25F4EE]">
                          {translateLiveCategory(session.category, t)}
                        </span>
                        <span className="font-mono-num font-bold text-[#FFD166]">
                          {goalPct}%
                        </span>
                      </div>
                      <div className="font-display font-bold text-sm leading-snug line-clamp-1">
                        {session.title}
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-white/20 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#FFD166] to-[#F23868]"
                          style={{ width: `${goalPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                  <div className="p-4 flex items-center justify-between gap-3 w-full">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CreatorAvatar displayName={session.hostName} size={38} isLive />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 text-sm font-bold text-[var(--text-primary)] truncate">
                          <span className="truncate">{session.hostName}</span>
                          {session.hostVerified && <VerifiedBadge size={13} />}
                        </div>
                        <div className="text-xs text-[var(--text-secondary)] truncate">
                          @{session.hostUsername} Â· {reasonTag}
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-mono-num font-bold text-[#FFD166] shrink-0">
                      {session.participants.length}/{session.maxParticipants}{' '}
                      {t.liveOnStage}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Scheduled Streams */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h3 className="font-display text-lg font-bold text-[var(--text-primary)] flex items-center gap-2">
            <Clock size={18} className="text-[#25F4EE]" /> {t.liveScheduled}
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {scheduledEvents.map((ev) => (
            <div
              key={ev.id}
              className="p-4 rounded-2xl lg-frosted border border-[#25F4EE]/30 flex flex-col min-[420px]:flex-row min-[420px]:items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <CreatorAvatar displayName={preferences.myDisplayName} size={44} />
                <div className="min-w-0">
                  <div className="text-sm font-bold text-[var(--text-primary)] truncate">
                    {ev.title}
                  </div>
                  <div className="text-xs text-[#25F4EE] font-semibold mt-0.5">
                    {ev.scheduledDateLabel} Â· {ev.scheduledTimeNpt}
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)] truncate mt-0.5">
                    {translateLiveCategory(ev.category, t)} Â· {ev.audience}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => toggleScheduledEventReminder(ev.id)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer ${
                    ev.reminderSet
                      ? 'bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/40'
                      : 'bg-[var(--bg-primary)] border border-[var(--border-color)] text-[var(--text-primary)]'
                  }`}
                >
                  {ev.reminderSet ? t.liveRemindedBtn : t.liveRemindMeBtn}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setShareTarget({
                      kind: 'live',
                      id: ev.id,
                      title: ev.title,
                      subtitle: `${ev.scheduledDateLabel} Â· ${ev.scheduledTimeNpt}`,
                      shareUrl: `https://AVYRA.app/live/event/${ev.id}`,
                    })
                  }
                  aria-label={t.feedShare}
                  className="w-9 h-9 rounded-full bg-[var(--bg-primary)] border border-[var(--border-color)] flex items-center justify-center text-[var(--text-secondary)] hover:text-[#25F4EE] cursor-pointer"
                >
                  <Share2 size={14} />
                </button>
              </div>
            </div>
          ))}

          {scheduledStreams.map((s) => {
            const reminded = Boolean(reminders[s.id]);
            return (
              <div
                key={s.id}
                className="p-4 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-secondary)] flex flex-col min-[420px]:flex-row min-[420px]:items-center justify-between gap-3 hover:border-[#25F4EE]/50 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <CreatorAvatar displayName={s.hostName} size={44} />
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[var(--text-primary)] truncate">
                      {s.title}
                    </div>
                    <div className="text-xs text-[#25F4EE] font-semibold mt-0.5">
                      {s.scheduledTimeLabel}
                    </div>
                    <div className="text-[11px] text-[var(--text-secondary)] truncate mt-0.5">
                      @{s.hostUsername} Â· {translateLiveCategory(s.category, t)}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setReminders((prev) => ({ ...prev, [s.id]: !reminded }));
                    showMessage(
                      reminded
                        ? t.liveReminderRemoved
                        : formatT(t.liveReminderSetFor, { username: s.hostUsername })
                    );
                  }}
                  className={`self-start min-[420px]:self-auto min-h-[40px] px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    reminded
                      ? 'bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/40'
                      : 'bg-[var(--bg-primary)] border border-[var(--border-color)] text-[var(--text-primary)] hover:border-[var(--accent)]'
                  }`}
                >
                  {reminded ? t.liveRemindedBtn : t.liveRemindMeBtn}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {showScheduleModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[var(--z-modal-sheet)] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
            onClick={() => setShowScheduleModal(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-3xl lg-frosted p-5 space-y-4 gift-pop-3d"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-extrabold text-[var(--text-primary)] flex items-center gap-2">
                  <Clock size={16} className="text-[#FFD166]" /> {t.liveScheduleFormTitle}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowScheduleModal(false)}
                  aria-label={t.modalCloseAria}
                  className="w-8 h-8 rounded-full bg-[var(--bg-tertiary)] flex items-center justify-center cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>
              <div className="space-y-3 text-xs">
                <input
                  type="text"
                  value={schedTitle}
                  onChange={(e) => setSchedTitle(e.target.value)}
                  placeholder={t.goLiveStreamTitle}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-[var(--text-primary)]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={schedCategory}
                    onChange={(e) => setSchedCategory(e.target.value)}
                    className="px-3 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-[var(--text-primary)]"
                  >
                    {LIVE_CATEGORIES.filter((c) => c !== 'For You').map((cat) => (
                      <option key={cat} value={cat}>
                        {translateLiveCategory(cat, t)}
                      </option>
                    ))}
                  </select>
                  <select
                    value={schedAudience}
                    onChange={(e) => setSchedAudience(e.target.value as 'Public' | 'Followers')}
                    className="px-3 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-[var(--text-primary)]"
                  >
                    <option value="Public">Public</option>
                    <option value="Followers">Followers</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={schedDate}
                    onChange={(e) => setSchedDate(e.target.value)}
                    placeholder="Friday / Tomorrow"
                    className="px-3 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-[var(--text-primary)]"
                  />
                  <input
                    type="text"
                    value={schedTimeNpt}
                    onChange={(e) => setSchedTimeNpt(e.target.value)}
                    placeholder="8:30 PM NPT"
                    className="px-3 py-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-[var(--text-primary)]"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  addScheduledEvent({
                    title: schedTitle.trim() || `${preferences.myDisplayName} LIVE Jam`,
                    category: schedCategory,
                    scheduledDateLabel: schedDate.trim() || 'Tomorrow',
                    scheduledTimeNpt: schedTimeNpt.trim() || '8:30 PM NPT',
                    audience: schedAudience,
                    reminderSet: true,
                  });
                  setSchedTitle('');
                  setShowScheduleModal(false);
                  showMessage(t.liveScheduleFormTitle);
                }}
                className="w-full min-h-[44px] rounded-full bg-gradient-to-r from-[#F23868] to-[#9B5DE5] text-white font-display font-extrabold text-xs btn-3d cursor-pointer"
              >
                {t.liveScheduleLaterBtn}
              </button>
            </div>
          </div>,
          document.body
        )}

      <ShareSheetModal target={shareTarget} onClose={() => setShareTarget(null)} />
    </div>
  );
};

/**
 * Upgraded LIVE Studio Room (matching the full-bleed dark Studio Canvas of CreateScreen,
 * with PK Battle, LIVE Templates, Polls, Soundboard SFX, Pinned Notices, Mic/Filters, & Multi-Guest Stage)
 */
export const LiveRoomScreen: React.FC<{
  sessionId: string;
  onBack: () => void;
  onNavigate: (route: AppRoute) => void;
}> = ({ sessionId, onBack, onNavigate }) => {
  const { t } = useAVYRAI18n();
  const {
    state,
    preferences,
    getLiveChat,
    getSupporters,
    sendLiveChat,
    joinLiveStageAsGuest,
    leaveLiveStage,
    endLiveBroadcast,
    updateLiveRoomSettings,
    startPkBattle,
    respondServerBattle,
    boostPkScore,
    endPkBattle,
    launchLivePoll,
    voteLivePoll,
    closeLivePoll,
    triggerStudioSfx,
    toggleFollow,
    sendGift,
    showMessage,
  } = useAVYRA();
  const { creatorCare, preferredMultiGuestGrid, setPreferredMultiGuestGrid } = useFrontendGaps();

  const session: LiveSession | undefined = state.liveSessions.find((s) => s.id === sessionId);

  const [chatText, setChatText] = useState('');
  const [isVideoMuted, setIsVideoMuted] = useState(true);
  const [floatingHearts, setFloatingHearts] = useState<{ id: number; rightOffset: number }[]>([]);
  const [floatingReactions, setFloatingReactions] = useState<FloatingReactionItem[]>([]);
  const [activeDrawer, setActiveDrawer] = useState<
    'none' | 'pk' | 'templates' | 'filters' | 'studio' | 'ai'
  >('none');
  const [pkDrawerTab, setPkDrawerTab] = useState<'opponents' | 'history'>('opponents');

  // Discreet AI LIVE Copilot & Highlight Bookmark states (non-blocking)
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiInsight, setAiInsight] = useState<AiLiveAssistantInsight | null>(null);
  const [aiOverlayBanner, setAiOverlayBanner] = useState<string | null>(null);
  const [liveShortLoading, setLiveShortLoading] = useState(false);
  const [liveShortError, setLiveShortError] = useState<string | null>(null);
  const [liveShorts, setLiveShorts] = useState<AiLiveToShortCandidate[]>([]);
  const [liveHighlights, setLiveHighlights] = useState<LiveHighlightBookmark[]>(() =>
    getLiveHighlightBookmarks(sessionId)
  );
  const [isClipRecording, setIsClipRecording] = useState(false);
  const [lastRecordedClipUrl, setLastRecordedClipUrl] = useState<string | null>(null);
  const streamStartedAtRef = useRef<number>(Date.now());
  const clipRecorderRef = useRef<MediaRecorder | null>(null);
  const liveTimersRef = useRef<number[]>([]);

  const [giftTargetSide, setGiftTargetSide] = useState<'host' | 'opponent' | null>(null);
  const [showSupporters, setShowSupporters] = useState(false);
  const [showStageDialog, setShowStageDialog] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const [showRecapModal, setShowRecapModal] = useState(false);
  const [postMortemDismissed, setPostMortemDismissed] = useState(false);
  const [pendingInviteChallenger, setPendingInviteChallenger] = useState<CreatorProfile | null>(null);
  const serverPkInvite =
    session?.pkBattle?.serverState === 'INVITATION_PENDING' && session.pkBattle.serverRole === 'B'
      ? session.pkBattle
      : null;
  const serverInviteChallenger: CreatorProfile | null = serverPkInvite
    ? {
        id: serverPkInvite.opponentId,
        username: serverPkInvite.opponentUsername,
        displayName: serverPkInvite.opponentName,
        bio: '',
        location: '',
        verified: serverPkInvite.opponentVerified,
        followersCount: 0,
        followingCount: 0,
        likesCount: 0,
        isFollowing: false,
        isBlocked: false,
        genreKey: serverPkInvite.opponentGenreKey,
        gender: 'male',
        isLiveNow: false,
      }
    : null;
  const [shareTarget, setShareTarget] = useState<ShareTargetPayload | null>(null);
  const [leadChangedPulse, setLeadChangedPulse] = useState(false);
  const [showMobileGoal, setShowMobileGoal] = useState(false);
  const [showEndSummary, setShowEndSummary] = useState(false);
  const [finalDurationSec, setFinalDurationSec] = useState(0);
  const liveBattleState = useLiveBattleFeed(sessionId);

  // Studio control form states
  const [titleDraft, setTitleDraft] = useState(session?.title ?? '');
  const [pinDraft, setPinDraft] = useState(session?.pinnedNotice ?? '');
  const [goalDraft, setGoalDraft] = useState(session?.giftGoalTarget ?? 2500);
  const [pkDuration, setPkDuration] = useState<60 | 180 | 300>(180);
  const [pollQuestion, setPollQuestion] = useState(t.liveRoomDefaultPollQ);
  const [pollOptA, setPollOptA] = useState(t.liveRoomDefaultPollA);
  const [pollOptB, setPollOptB] = useState(t.liveRoomDefaultPollB);

  const { isPowerSaving } = usePowerEfficiency(
    preferences.powerEfficiencyAuto,
    preferences.powerEfficiencyForced
  );
  const { fps, qualityTier, confettiParticleLimit, glowIntensityClass } = useFpsPerformance(
    Boolean(session),
    isPowerSaving
  );

  // Host real camera & microphone states inside LIVE Studio Room
  const [hostCamActive, setHostCamActive] = useState(false);
  const [hostFacingMode, setHostFacingMode] = useState<'user' | 'environment'>('user');
  const [hostHasAudio, setHostHasAudio] = useState(false);
  const [hostMicLevel, setHostMicLevel] = useState(0);
  const [hostPermDenied, setHostPermDenied] = useState(false);
  const [hostStream, setHostStream] = useState<MediaStream | null>(null);
  const hostVideoRef = useRef<HTMLVideoElement | null>(null);
  const hostStreamRef = useRef<MediaStream | null>(null);
  const whipPubRef = useRef<{ stop: () => void } | null>(null);
  const hostMicStopRef = useRef<(() => void) | null>(null);
  const hostMountedRef = useRef(true);

  const prevLeaderRef = useRef<'host' | 'opponent' | 'tie' | null>(null);
  const prevSurgeRef = useRef<boolean>(false);
  const prevPkStatusRef = useRef<'active' | 'ended' | null>(null);

  useEffect(() => {
    hostMountedRef.current = true;
    return () => {
      hostMountedRef.current = false;
      liveTimersRef.current.forEach((timerId) => window.clearTimeout(timerId));
      liveTimersRef.current = [];
      if (clipRecorderRef.current && clipRecorderRef.current.state !== 'inactive') {
        try {
          clipRecorderRef.current.stop();
        } catch {
          // Ignore unmount stop errors
        }
      }
      clipRecorderRef.current = null;
      hostMicStopRef.current?.();
      stopMediaStream(hostStreamRef.current);
      hostStreamRef.current = null;
    };
  }, []);

  const scheduleLiveTimer = (fn: () => void, delayMs: number) => {
    const id = window.setTimeout(() => {
      liveTimersRef.current = liveTimersRef.current.filter((tId) => tId !== id);
      if (hostMountedRef.current) {
        fn();
      }
    }, delayMs);
    liveTimersRef.current.push(id);
  };

  const stopHostMedia = () => {
    if (clipRecorderRef.current && clipRecorderRef.current.state !== 'inactive') {
      try {
        clipRecorderRef.current.stop();
      } catch {
        // Ignore stop errors
      }
    }
    clipRecorderRef.current = null;
    setIsClipRecording(false);
    hostMicStopRef.current?.();
    hostMicStopRef.current = null;
    stopMediaStream(hostStreamRef.current);
    hostStreamRef.current = null;
    setHostStream(null);
    setHostCamActive(false);
    setHostHasAudio(false);
    setHostMicLevel(0);
    whipPubRef.current?.stop();
    whipPubRef.current = null;
  };

  const startHostMedia = async (overrideFacing?: 'user' | 'environment') => {
    const targetFacing = overrideFacing ?? hostFacingMode;
    hostMicStopRef.current?.();
    hostMicStopRef.current = null;
    stopMediaStream(hostStreamRef.current);

    const res = await requestDeviceStream({
      video: true,
      audio: true,
      facingMode: targetFacing,
    });
    if (!hostMountedRef.current) {
      stopMediaStream(res.stream);
      return;
    }

    if (!res.stream || (!res.hasVideo && !res.hasAudio)) {
      setHostStream(null);
      setHostCamActive(false);
      setHostHasAudio(false);
      if (res.errorKind === 'denied') {
        setHostPermDenied(true);
        showMessage(t.permDeniedHint);
      } else {
        showMessage(t.createCamUnavailable);
      }
      return;
    }

    hostStreamRef.current = res.stream;
    setHostStream(res.stream);
    setHostPermDenied(false);
    setHostFacingMode(targetFacing);
    setHostCamActive(res.hasVideo);
    setHostHasAudio(res.hasAudio);

    const mutedNow = Boolean(session?.hostMicMuted);
    res.stream.getAudioTracks().forEach((track) => {
      track.enabled = !mutedNow;
    });

    if (res.hasAudio) {
      hostMicStopRef.current = createMicLevelMonitor(res.stream, (lvl) => {
        if (hostMountedRef.current) setHostMicLevel(lvl);
      });
    }

    scheduleLiveTimer(() => {
      if (hostVideoRef.current && hostStreamRef.current) {
        hostVideoRef.current.srcObject = hostStreamRef.current;
        hostVideoRef.current.play().catch(() => {});
      }
    }, 50);
  };

  useEffect(() => {
    if (!session) return;
    setTitleDraft(session.title);
    setPinDraft(session.pinnedNotice ?? '');
    setGoalDraft(session.giftGoalTarget);
  }, [session?.id]);

  // Re-attach solo video ref when switching out of PK split stage while camera is live
  useEffect(() => {
    if (!session?.pkBattle?.isActive && hostCamActive && hostStream && hostVideoRef.current) {
      hostVideoRef.current.srcObject = hostStream;
      hostVideoRef.current.play().catch(() => {});
    }
  }, [session?.pkBattle?.isActive, hostCamActive, hostStream]);

  // Publish the host camera/mic to MediaMTX via WHIP once both the server room's
  // ingest URL and the local media stream are available.
  useEffect(() => {
    if (!session?.whipUrl || !hostStream || whipPubRef.current) return;
    let cancelled = false;
    void publishStreamViaWhip({ stream: hostStream, whipUrl: session.whipUrl })
      .then((pub) => {
        if (cancelled) {
          pub.stop();
          return;
        }
        whipPubRef.current = pub;
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [session?.whipUrl, hostStream]);

  // Keep host audio track synced with room mute toggle
  useEffect(() => {
    if (!hostStreamRef.current || !session) return;
    hostStreamRef.current.getAudioTracks().forEach((track) => {
      track.enabled = !session.hostMicMuted;
    });
  }, [session?.hostMicMuted]);

  // Watch PK lead changes, 2x surge entry, and PK completion for spatial SFX + haptics
  useEffect(() => {
    const pk = session?.pkBattle;
    if (!session || !pk || !pk.isActive) {
      prevLeaderRef.current = null;
      prevSurgeRef.current = false;
      prevPkStatusRef.current = null;
      return;
    }

    const currentLeader: 'host' | 'opponent' | 'tie' =
      pk.hostScore > pk.opponentScore
        ? 'host'
        : pk.opponentScore > pk.hostScore
          ? 'opponent'
          : 'tie';

    if (
      prevLeaderRef.current &&
      currentLeader !== 'tie' &&
      prevLeaderRef.current !== 'tie' &&
      prevLeaderRef.current !== currentLeader
    ) {
      setLeadChangedPulse(true);
      playPkSpatialSfx('lead_change', preferences.soundEffectsEnabled);
      triggerHaptic('surge', preferences.hapticsEnabled);
      scheduleLiveTimer(() => setLeadChangedPulse(false), 1500);
    }
    prevLeaderRef.current = currentLeader;

    const inSurgeNow = getActivePkMultiplier(session) > 1;
    if (inSurgeNow && !prevSurgeRef.current) {
      playPkSpatialSfx('surge', preferences.soundEffectsEnabled);
      triggerHaptic('surge', preferences.hapticsEnabled);
    }
    prevSurgeRef.current = inSurgeNow;

    if (pk.status === 'ended' && prevPkStatusRef.current !== 'ended') {
      setPostMortemDismissed(false);
      playPkSpatialSfx('victory', preferences.soundEffectsEnabled);
      triggerHaptic('victory', preferences.hapticsEnabled);
    }
    prevPkStatusRef.current = pk.status;
  }, [
    session,
    preferences.soundEffectsEnabled,
    preferences.hapticsEnabled,
  ]);

  if (!session) {
    return (
      <div className="h-full w-full bg-black flex items-center justify-center p-6">
        <div className="max-w-md w-full">
          <AVYRAEmptyState
            title={t.liveRoomEndedTitle}
            subtitle={t.liveRoomEndedSub}
            actionLabel={t.liveRoomBackFeed}
            onAction={() => onNavigate({ name: 'LiveFeed' })}
          />
        </div>
      </div>
    );
  }

  const isHost = session.hostId === MY_USER_ID;
  const isOnStage = session.participants.some((p) => p.userId === MY_USER_ID);
  const chatMessages = getLiveChat(session.id);
  const supporters = getSupporters(session.id);
  const recentFloatingChat = chatMessages.slice(-4);
  const goalPct = Math.min(
    100,
    Math.round((session.giftGoalCurrent / Math.max(1, session.giftGoalTarget)) * 100)
  );
  const activeFilter = session.filterPreset ?? 'Original';
  const hasPk = Boolean(session.pkBattle?.isActive);
  const inSurge = hasPk && getActivePkMultiplier(session) > 1;
  const activeTemplate = LIVE_TEMPLATES.find((tpl) => tpl.id === session.templateId);
  const pkOpponents = state.creators.filter(
    (c) => !c.isBlocked && c.id !== session.hostId
  );

  const triggerHeartBurst = () => {
    triggerHaptic('tap', preferences.hapticsEnabled);
    liveBattleFeed.publishLike({
      sessionId: session.id,
      senderUsername: preferences.myUsername,
      emoji: 'â¤ï¸',
    });
    const id = Date.now() + Math.random();
    const rightOffset = 16 + Math.round(Math.random() * 24);
    setFloatingHearts((prev) => [...prev.slice(-8), { id, rightOffset }]);
    scheduleLiveTimer(() => {
      setFloatingHearts((prev) => prev.filter((h) => h.id !== id));
    }, 820);
  };

  const handleSendPkReaction = (emoji: string) => {
    triggerHaptic('tap', preferences.hapticsEnabled);
    playPkSpatialSfx('reaction', preferences.soundEffectsEnabled, Math.random() * 1.4 - 0.7);
    liveBattleFeed.publishLike({
      sessionId: session.id,
      senderUsername: preferences.myUsername,
      emoji,
    });
    const id = Date.now() + Math.random();
    const leftPct = 15 + Math.round(Math.random() * 70);
    const tiltDeg = Math.round(Math.random() * 24 - 12);
    setFloatingReactions((prev) => [...prev.slice(-14), { id, emoji, leftPct, tiltDeg }]);
    scheduleLiveTimer(() => {
      setFloatingReactions((prev) => prev.filter((r) => r.id !== id));
    }, 2150);
  };

  const handleBookmarkHighlight = (
    label: string,
    source: LiveHighlightBookmark['source'] = 'manual'
  ) => {
    const elapsed = Math.max(1, Math.round((Date.now() - streamStartedAtRef.current) / 1000));
    const bookmark: LiveHighlightBookmark = {
      id: `hl_${Date.now()}`,
      sessionId: session.id,
      timestampSec: elapsed,
      label,
      source,
      recordedClipUrl: lastRecordedClipUrl,
      createdAt: Date.now(),
    };
    saveLiveHighlightBookmark(bookmark);
    setLiveHighlights(getLiveHighlightBookmarks(session.id));
    showMessage(formatT(t.aiLiveHighlightSaved, { sec: elapsed }));
  };

  const handleToggleHighlightClipRecord = () => {
    if (isClipRecording && clipRecorderRef.current) {
      try {
        clipRecorderRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      setIsClipRecording(false);
      return;
    }
    if (!hostStreamRef.current) {
      showMessage(t.liveEnableCamMic);
      return;
    }
    try {
      const mimeType = pickSupportedVideoMimeType();
      const recorder = mimeType
        ? new MediaRecorder(hostStreamRef.current, { mimeType })
        : new MediaRecorder(hostStreamRef.current);
      const chunks: BlobPart[] = [];
      clipRecorderRef.current = recorder;
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: recorder.mimeType || mimeType || 'video/webm' });
        if (blob.size > 0) {
          const url = URL.createObjectURL(blob);
          setLastRecordedClipUrl(url);
          const elapsed = Math.max(1, Math.round((Date.now() - streamStartedAtRef.current) / 1000));
          const bm: LiveHighlightBookmark = {
            id: `hl_rec_${Date.now()}`,
            sessionId: session.id,
            timestampSec: elapsed,
            label: `${session.title.slice(0, 28)} (${elapsed}s clip)`,
            source: 'manual',
            recordedClipUrl: url,
            createdAt: Date.now(),
          };
          saveLiveHighlightBookmark(bm);
          setLiveHighlights(getLiveHighlightBookmarks(session.id));
          showMessage(t.aiLiveClipCaptured);
        }
        setIsClipRecording(false);
      };
      recorder.start(250);
      setIsClipRecording(true);
    } catch {
      setIsClipRecording(false);
    }
  };

  const runLiveAiAnalysis = async () => {
    if (aiLoading) return;
    setAiLoading(true);
    setAiError(null);
    try {
      const frame = hostCamActive ? captureLiveVideoFrame(hostVideoRef.current) : null;
      const elapsedSec = Math.max(1, Math.round((Date.now() - streamStartedAtRef.current) / 1000));
      const insight = await fetchLiveAssistantInsight({
        frames: frame ? [frame] : [],
        sessionTitle: session.title,
        category: session.category,
        filterPreset: activeFilter,
        isPkActive: hasPk,
        hostScore: session.pkBattle?.hostScore ?? 0,
        opponentScore: session.pkBattle?.opponentScore ?? 0,
        viewerCount: session.viewerCount,
        elapsedSec,
        recentChat: chatMessages.slice(-12).map((m) => ({
          senderName: m.senderName,
          message: m.message,
          isGift: m.isGift,
        })),
      });
      if (!hostMountedRef.current) return;
      setAiInsight(insight);
    } catch (err) {
      if (!hostMountedRef.current) return;
      setAiError(err instanceof Error ? err.message : t.aiStudioGenericError);
    } finally {
      if (hostMountedRef.current) setAiLoading(false);
    }
  };

  const handleGenerateLiveShorts = async () => {
    if (liveShortLoading) return;
    setLiveShortLoading(true);
    setLiveShortError(null);
    try {
      const frame = hostCamActive ? captureLiveVideoFrame(hostVideoRef.current) : null;
      const elapsedSec = Math.max(15, Math.round((Date.now() - streamStartedAtRef.current) / 1000));
      const res = await generateLiveToShortWithAi({
        sessionTitle: session.title,
        category: session.category,
        hostName: session.hostName,
        hostUsername: session.hostUsername,
        durationSec: elapsedSec,
        viewers: session.viewerCount,
        giftCoins: session.giftGoalCurrent,
        pinnedNotice: session.pinnedNotice ?? null,
        highlights: liveHighlights.map((h) => ({
          timestampSec: h.timestampSec,
          label: h.label,
          source: h.source,
        })),
        chatHighlights: chatMessages.slice(-15).map((m) => ({
          senderName: m.senderName,
          message: m.message,
          isGift: m.isGift,
        })),
        frames: frame ? [frame] : [],
      });
      if (!hostMountedRef.current) return;
      setLiveShorts(res.shorts ?? []);
    } catch (err) {
      if (!hostMountedRef.current) return;
      setLiveShortError(err instanceof Error ? err.message : t.aiStudioGenericError);
    } finally {
      if (hostMountedRef.current) setLiveShortLoading(false);
    }
  };

  const openLiveShortInEditor = (
    clip: AiLiveToShortCandidate,
    shouldEndStream = false
  ) => {
    const clipWithMedia = liveHighlights.find((h) => Boolean(h.recordedClipUrl));
    const draft: AiShortEditorDraft = {
      videoUrl: lastRecordedClipUrl || clipWithMedia?.recordedClipUrl || DEMO_VIDEO_URL,
      filterPreset: clip.filterPreset || activeFilter,
      speed: clip.speed || 1,
      textOverlay: clip.hookOverlay || clip.title,
      soundId: clip.soundId || 'm1',
      trimStart: Math.max(0, clip.startSec),
      trimEnd: Math.max(clip.startSec + 5, clip.endSec),
      caption: clip.caption || clip.title,
      hashtagsText: clip.hashtags.map((h) => (h.startsWith('#') ? h : `#${h}`)).join(' '),
      genreKey: clip.genreKey || session.genreKey || 'music',
      appliedDesignName: clip.title,
      sourceLabel: `${session.title} Â· LIVE`,
    };
    if (shouldEndStream) {
      stopHostMedia();
      endLiveBroadcast(session.id);
      setShowEndSummary(false);
    } else {
      setActiveDrawer('none');
    }
    onNavigate({ name: 'Create', aiDraft: draft });
  };

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    sendLiveChat(session.id, chatText);
    setChatText('');
  };

  const handleRematch = () => {
    const opponent =
      state.creators.find((c) => c.id === session.pkBattle?.opponentId) ?? pkOpponents[0];
    if (opponent) {
      setPostMortemDismissed(true);
      startPkBattle(session.id, opponent, pkDuration);
    }
  };

  return (
    <div className="h-full w-full bg-black flex flex-col items-center justify-center overflow-hidden">
      <div className="w-full h-full max-w-6xl mx-auto flex flex-col lg:flex-row items-center justify-center lg:gap-6 lg:px-6">
        {/* Full-Bleed Dark Studio Room Stage (matches Camera Screen Studio styling) */}
        <div className="relative w-full max-w-[440px] h-full lg:h-[calc(100%-24px)] bg-[#0A0A0F] lg:rounded-3xl lg:border lg:border-white/15 overflow-hidden shadow-2xl">
          {/* Live Stage Video / Split PK Battle / Real Host Camera Stream */}
          {hasPk ? (
            <LivePkSplitStage
              session={session}
              isHost={isHost}
              filterPreset={activeFilter}
              hostMediaStream={hostStream}
              isHostCamActive={hostCamActive}
              hostFacingMode={hostFacingMode}
              hideTopScoreBar
              hasRightToolRail
              hideBuiltInEndedCard
              boostBottomClass="bottom-[212px] lg:bottom-[192px]"
              onGiftSide={(side) => setGiftTargetSide(side)}
              onQuickCheer={(side) => {
                triggerHaptic('tap', preferences.hapticsEnabled);
                playPkSpatialSfx(
                  side === 'host' ? 'gift_host' : 'gift_opponent',
                  preferences.soundEffectsEnabled
                );
                boostPkScore(session.id, side, inSurge ? 2 : 1);
              }}
              onRematch={handleRematch}
              onEndPk={() => endPkBattle(session.id)}
              onShareResult={() =>
                setShareTarget({
                  kind: 'live',
                  id: session.id,
                  title: `${session.hostName} vs ${session.pkBattle?.opponentName ?? ''}`,
                  subtitle: `PK Battle Score ${session.pkBattle?.hostScore ?? 0} - ${session.pkBattle?.opponentScore ?? 0} on AVYRA`,
                  shareUrl: `https://AVYRA.app/live/${session.id}`,
                })
              }
            />
          ) : isHost && hostCamActive ? (
            <>
              <video
                ref={hostVideoRef}
                muted
                playsInline
                autoPlay
                className={`w-full h-full object-cover ${hostFacingMode === 'user' ? '-scale-x-100' : ''} ${getFilterCssClass(activeFilter)}`}
              />
              <LiveTemplateOverlay templateId={session.templateId} hideBadge />
            </>
          ) : (
            <>
              {session.hlsUrl ? (
                <LiveHlsPlayer
                  src={session.hlsUrl}
                  muted={isVideoMuted}
                  className="w-full h-full object-cover"
                />
              ) : (
                <AVYRAVideoPlayer
                  videoUri={DEMO_VIDEO_URL}
                  genreKey={session.genreKey}
                  filterPreset={activeFilter}
                  isActive
                  isMuted={isVideoMuted}
                  onToggleMute={() => setIsVideoMuted((m) => !m)}
                  onDoubleTapLike={triggerHeartBurst}
                  unmuteHint={t.feedTapUnmute}
                  muteClassName="top-[74px] md:top-[185px] left-3"
                />
              )}
              <LiveTemplateOverlay templateId={session.templateId} hideBadge />
            </>
          )}

          {/* Airy Contrast Scrims (Optimal live video transparency) */}
          <div className="absolute inset-0 z-[var(--z-scrim)] pointer-events-none bg-gradient-to-b from-black/22 via-transparent to-black/34" />

          {/* Optional AI Accepted On-Screen Overlay Banner (Dismissible, Non-Blocking) */}
          {aiOverlayBanner && (
            <div className="absolute top-[112px] left-3 z-[var(--z-fx)] max-w-[74%] pointer-events-auto">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full feed-glass-surface border border-[#25F4EE]/50 text-white text-[11px] font-bold shadow-lg">
                <Sparkles size={12} className="text-[#FFD166] shrink-0" />
                <span className="truncate">{aiOverlayBanner}</span>
                <button
                  type="button"
                  onClick={() => setAiOverlayBanner(null)}
                  aria-label={t.close}
                  className="w-4 h-4 rounded-full bg-white/15 flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X size={10} />
                </button>
              </div>
            </div>
          )}

          {/* Top Studio Header */}
          <div className="absolute top-0 inset-x-0 z-[var(--z-controls)] px-3 pt-[max(12px,env(safe-area-inset-top))] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    stopHostMedia();
                    onBack();
                  }}
                  aria-label={t.back}
                  className="w-10 h-10 rounded-full feed-glass-pill text-white flex items-center justify-center shrink-0 active:scale-95 transition-all cursor-pointer"
                >
                  <ArrowLeft size={16} />
                </button>
                <div className="inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-full feed-glass-pill min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (!isHost) {
                        onNavigate({ name: 'UserProfile', creatorId: session.hostId });
                      }
                    }}
                    className={`inline-flex items-center gap-2 min-w-0 text-left ${!isHost ? 'cursor-pointer hover:opacity-90' : ''}`}
                  >
                    <CreatorAvatar displayName={session.hostName} size={30} isLive />
                    <div className="min-w-0 text-white">
                      <div className="flex items-center gap-1 text-xs font-bold truncate feed-text-shadow">
                        <span className="truncate max-w-[100px] sm:max-w-[124px]">
                          {session.hostName}
                        </span>
                        {session.hostVerified && <VerifiedBadge size={11} />}
                      </div>
                    <div className="text-[10px] text-white/85 font-mono-num flex items-center gap-1.5 feed-text-shadow">
                      <Eye size={10} className="text-[#25F4EE]" />
                      <span>{formatCompactCount(session.viewerCount)}</span>
                      {isHost && hostHasAudio && !session.hostMicMuted && (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E]" />
                      )}
                      {session.hostMicMuted && (
                        <span className="text-[#EF4444] font-bold">
                          Â· {t.liveBadgeMuted}
                        </span>
                      )}
                      {session.slowChatMode && (
                        <span className="text-[#25F4EE] font-bold">
                          Â· {t.liveBadgeSlow}
                        </span>
                      )}
                    </div>
                    </div>
                  </button>
                  {!isHost && (() => {
                    const hostCreator = state.creators.find((c) => c.id === session.hostId);
                    if (!hostCreator) return null;
                    return (
                      <button
                        type="button"
                        onClick={() => toggleFollow(hostCreator.id)}
                        className={`ml-0.5 min-h-[28px] px-2.5 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap active:scale-95 transition-all cursor-pointer ${
                          hostCreator.isFollowing
                            ? 'bg-white/18 text-white'
                            : 'bg-[#F23868] text-white'
                        }`}
                      >
                        {hostCreator.isFollowing ? t.following : t.follow}
                      </button>
                    );
                  })()}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {!hasPk && (
                  <GoalRingButton
                    pct={goalPct}
                    active={showMobileGoal}
                    label={t.liveGoal}
                    className="md:hidden"
                    onClick={() => setShowMobileGoal((v) => !v)}
                  />
                )}
                <button
                  type="button"
                  onClick={() => {
                    stopHostMedia();
                    onNavigate({ name: 'Discover' });
                  }}
                  title={t.feedAriaSearch}
                  aria-label={t.feedAriaSearch}
                  className="w-10 h-10 rounded-full feed-glass-pill text-white flex items-center justify-center shrink-0 active:scale-95 transition-all cursor-pointer"
                >
                  <Search size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => setShowSupporters(true)}
                  className="inline-flex items-center gap-1 min-h-[40px] px-3 py-1.5 rounded-full feed-glass-pill-gold text-[#FFD166] text-xs font-bold active:scale-95 transition-all cursor-pointer"
                >
                  <Trophy size={13} /> {t.liveFeedTopBtn}
                </button>
                {isHost ? (
                  <button
                    type="button"
                    onClick={() => {
                      const elapsed = Math.max(
                        1,
                        Math.round((Date.now() - streamStartedAtRef.current) / 1000)
                      );
                      setFinalDurationSec(elapsed);
                      setShowEndSummary(true);
                    }}
                    className="inline-flex items-center gap-1 min-h-[40px] px-3 py-1.5 rounded-full bg-[#EF4444] hover:bg-[#DC2626] text-white text-xs font-bold active:scale-95 transition-all cursor-pointer shadow-lg whitespace-nowrap"
                  >
                    <PhoneOff size={13} /> {t.liveEndStream}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowReport(true)}
                    aria-label={t.liveRoomReportAria}
                    className="w-10 h-10 rounded-full feed-glass-pill text-white/85 hover:text-[#EF4444] flex items-center justify-center active:scale-95 transition-all cursor-pointer"
                  >
                    <Flag size={14} />
                  </button>
                )}
              </div>
            </div>

            {/* Top PK Battle 3D Banner, Power Surge Bar & 3D Score-Tracking Overlay OR Standard Gift Goal */}
            {hasPk && session.pkBattle ? (
              <div className="space-y-1.5">
                <PkBattleBanner
                  pk={session.pkBattle}
                  inSurge={inSurge}
                  fps={fps}
                  qualityTier={qualityTier}
                  onOpenTutorial={() => setShowTutorial(true)}
                />
                <PkPowerSurgeMeter
                  pk={session.pkBattle}
                  inSurge={inSurge}
                  leadChangedPulse={leadChangedPulse}
                  glowIntensityClass={glowIntensityClass}
                  hostUsername={session.hostUsername}
                  lastImpact={liveBattleState.lastImpact}
                />
                <PkBattleScoreOverlay3D session={session} inSurge={inSurge} />
              </div>
            ) : (
              <div
                className={`${
                  showMobileGoal ? 'block gift-pop-3d' : 'hidden md:block'
                } p-3 rounded-2xl feed-glass-surface text-white space-y-2 shadow-2xl`}
              >
                <div className="flex items-start justify-between gap-2 text-xs">
                  <span className="font-bold truncate">{session.title}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono-num font-bold text-[#FFD166]">
                      {session.giftGoalCurrent.toLocaleString()} / {session.giftGoalTarget.toLocaleString()}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowMobileGoal(false)}
                      aria-label={t.close}
                      className="md:hidden w-6 h-6 rounded-full bg-white/15 flex items-center justify-center text-white cursor-pointer"
                    >
                      <X size={12} />
                    </button>
                  </div>
                </div>
                <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#FFD166] via-[#FF7B54] to-[#F23868] transition-all duration-300"
                    style={{ width: `${goalPct}%` }}
                  />
                </div>
                {session.pinnedNotice && (
                  <div className="flex items-center gap-1.5 pt-1 border-t border-white/10 text-[11px] text-white/85">
                    <Pin size={11} className="text-[#FFD166] shrink-0" />
                    <span className="truncate">{session.pinnedNotice}</span>
                  </div>
                )}
              </div>
            )}

            {/* Active Poll / Multi-Guest Seats */}
            <div className="space-y-1.5 pr-12">
              {session.activePoll && (
                <LivePollWidget
                  session={session}
                  isHost={isHost}
                  onVote={(optIdx) => voteLivePoll(session.id, optIdx)}
                  onClosePoll={isHost ? () => closeLivePoll(session.id) : undefined}
                />
              )}

              {session.participants.length > 1 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {session.participants.map((p) => (
                    <div
                      key={p.userId}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full feed-glass-pill text-[10px] text-white shrink-0"
                    >
                      <CreatorAvatar displayName={p.displayName} size={18} />
                      <span className="font-semibold">@{p.username}</span>
                      {p.micMuted && <MicOff size={10} className="text-[#EF4444]" />}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Vertical Studio Tool Rail (PK, Cam, Flip, Mic + Live VU, Templates, Enhance, Stage, Studio) */}
          <div className="absolute right-2.5 top-[116px] z-[var(--z-controls)] flex flex-col items-center gap-2.5 text-white max-h-[calc(100%-230px)] overflow-y-auto no-scrollbar py-1">
            {isHost && (
              <>
                <button
                  type="button"
                  onClick={() => (hostCamActive ? stopHostMedia() : startHostMedia())}
                  className="flex flex-col items-center gap-0.5 cursor-pointer group active:scale-90 transition-transform"
                >
                  <span
                    className={`w-11 h-11 rounded-full flex items-center justify-center border shadow-lg transition-colors ${
                      hostCamActive
                        ? 'bg-[#22C55E]/25 border-[#22C55E]/70 text-[#22C55E] backdrop-blur-md'
                        : 'feed-glass-pill text-white'
                    }`}
                  >
                    {hostCamActive ? <Video size={18} /> : <VideoOff size={18} />}
                  </span>
                  <span className="text-[10px] font-bold feed-text-shadow">
                    {hostCamActive ? t.liveCamOn : t.liveCamOff}
                  </span>
                </button>

                {hostCamActive && (
                  <button
                    type="button"
                    onClick={() =>
                      startHostMedia(hostFacingMode === 'user' ? 'environment' : 'user')
                    }
                    className="flex flex-col items-center gap-0.5 cursor-pointer group active:scale-90 transition-transform"
                  >
                    <span className="w-11 h-11 rounded-full feed-glass-pill flex items-center justify-center shadow-lg">
                      <SwitchCamera size={18} className="text-[#25F4EE]" />
                    </span>
                    <span className="text-[10px] font-bold feed-text-shadow">
                      {t.permFlipCam}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setActiveDrawer(activeDrawer === 'pk' ? 'none' : 'pk')}
                  className="flex flex-col items-center gap-0.5 cursor-pointer group active:scale-90 transition-transform"
                >
                  <span
                    className={`w-11 h-11 rounded-full flex items-center justify-center border shadow-lg transition-colors ${
                      hasPk || activeDrawer === 'pk'
                        ? 'bg-[#F23868]/85 border-white/40 text-white backdrop-blur-md'
                        : 'feed-glass-pill text-white'
                    }`}
                  >
                    <Swords size={18} />
                  </span>
                  <span className="text-[10px] font-bold feed-text-shadow">
                    {hasPk ? t.liveBtnPkLive : 'PK'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setActiveDrawer(activeDrawer === 'templates' ? 'none' : 'templates')
                  }
                  className="flex flex-col items-center gap-0.5 cursor-pointer group active:scale-90 transition-transform"
                >
                  <span
                    className={`w-11 h-11 rounded-full flex items-center justify-center border shadow-lg transition-colors ${
                      activeDrawer === 'templates'
                        ? 'bg-[#25F4EE]/20 border-[#25F4EE]/60 backdrop-blur-md'
                        : 'feed-glass-pill'
                    }`}
                  >
                    <LayoutTemplate
                      size={18}
                      className={activeTemplate ? 'text-[#25F4EE]' : ''}
                    />
                  </span>
                  <span className="text-[10px] font-bold feed-text-shadow">
                    {t.liveBtnTemplates}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setActiveDrawer(activeDrawer === 'filters' ? 'none' : 'filters')
                  }
                  className="flex flex-col items-center gap-0.5 cursor-pointer group active:scale-90 transition-transform"
                >
                  <span
                    className={`w-11 h-11 rounded-full flex items-center justify-center border shadow-lg transition-colors ${
                      activeDrawer === 'filters'
                        ? 'bg-[#FFD166]/25 border-[#FFD166]/60 backdrop-blur-md'
                        : 'feed-glass-pill'
                    }`}
                  >
                    <Wand2
                      size={18}
                      className={activeFilter !== 'Original' ? 'text-[#FFD166]' : ''}
                    />
                  </span>
                  <span className="text-[10px] font-bold feed-text-shadow">
                    {t.liveBtnEnhance}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowStageDialog(true)}
                  className="flex flex-col items-center gap-0.5 cursor-pointer group active:scale-90 transition-transform"
                >
                  <span className="w-11 h-11 rounded-full feed-glass-pill flex items-center justify-center shadow-lg">
                    <Users size={18} className="text-[#25F4EE]" />
                  </span>
                  <span className="text-[10px] font-bold font-mono-num feed-text-shadow">
                    {session.participants.length}/{session.maxParticipants}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    if (!hostHasAudio && session.hostMicMuted) {
                      await startHostMedia();
                    }
                    const nextMuted = !session.hostMicMuted;
                    updateLiveRoomSettings(session.id, { hostMicMuted: nextMuted });
                    showMessage(nextMuted ? t.liveRoomMicMuted : t.liveRoomMicLive);
                  }}
                  className="flex flex-col items-center gap-0.5 cursor-pointer group active:scale-90 transition-transform"
                >
                  <span
                    className={`relative w-11 h-11 rounded-full flex items-center justify-center border shadow-lg transition-colors ${
                      session.hostMicMuted
                        ? 'bg-[#EF4444]/20 border-[#EF4444]/50 backdrop-blur-md'
                        : 'feed-glass-pill'
                    }`}
                  >
                    {session.hostMicMuted ? (
                      <MicOff size={18} className="text-[#EF4444]" />
                    ) : (
                      <Mic size={18} className={hostHasAudio && hostMicLevel > 10 ? 'text-[#25F4EE]' : ''} />
                    )}
                  </span>
                  <span className="text-[10px] font-bold feed-text-shadow">
                    {session.hostMicMuted ? t.liveBtnMuted : t.liveBtnMic}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const opening = activeDrawer !== 'ai';
                    setActiveDrawer(opening ? 'ai' : 'none');
                    if (opening && !aiInsight && !aiLoading) {
                      runLiveAiAnalysis();
                    }
                  }}
                  className="flex flex-col items-center gap-0.5 cursor-pointer group active:scale-90 transition-transform"
                >
                  <span
                    className={`w-11 h-11 rounded-full flex items-center justify-center border shadow-lg transition-colors ${
                      activeDrawer === 'ai'
                        ? 'bg-gradient-to-br from-[#25F4EE]/35 to-[#9B5DE5]/45 border-[#25F4EE] text-[#25F4EE] backdrop-blur-md'
                        : 'feed-glass-pill border-[#25F4EE]/45 text-[#25F4EE]'
                    }`}
                  >
                    <Sparkles size={18} />
                  </span>
                  <span className="text-[10px] font-bold feed-text-shadow">
                    {t.aiLiveCopilotBtn}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setActiveDrawer(activeDrawer === 'studio' ? 'none' : 'studio')
                  }
                  className="flex flex-col items-center gap-0.5 cursor-pointer group active:scale-90 transition-transform"
                >
                  <span
                    className={`w-11 h-11 rounded-full flex items-center justify-center border shadow-lg transition-colors ${
                      activeDrawer === 'studio'
                        ? 'bg-[#FFD166]/25 border-[#FFD166]/60 backdrop-blur-md'
                        : 'feed-glass-pill'
                    }`}
                  >
                    <SlidersHorizontal size={18} className="text-[#FFD166]" />
                  </span>
                  <span className="text-[10px] font-bold feed-text-shadow">
                    {t.liveBtnStudio}
                  </span>
                </button>
              </>
            )}

            {!isHost && (
              <>
                <button
                  type="button"
                  onClick={() => setShowStageDialog(true)}
                  className="flex flex-col items-center gap-0.5 cursor-pointer active:scale-90 transition-transform"
                >
                  <span className="w-11 h-11 rounded-full feed-glass-pill flex items-center justify-center shadow-lg">
                    <Users size={18} className="text-[#25F4EE]" />
                  </span>
                  <span className="text-[10px] font-bold font-mono-num feed-text-shadow">
                    {session.participants.length}/{session.maxParticipants}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setGiftTargetSide('host')}
                  className="flex flex-col items-center gap-0.5 cursor-pointer active:scale-90 transition-transform"
                >
                  <span className="w-11 h-11 rounded-full bg-gradient-to-br from-[#F23868] to-[#9B5DE5] border border-[#FFD166]/70 text-[#FFD166] flex items-center justify-center shadow-lg">
                    <Gift size={19} />
                  </span>
                  <span className="text-[10px] font-bold feed-text-shadow">{t.feedSendGift}</span>
                </button>
              </>
            )}
          </div>

          {/* Inline Studio Drawers (PK Battle, Templates, Filters, Studio Console, AI LIVE Copilot) */}
          {activeDrawer !== 'none' && (
            <div className="absolute inset-x-3 bottom-24 z-[var(--z-drawer)] rounded-2xl lg-frosted lg-dark bg-[#12121A]/85 border border-white/18 p-4 text-white space-y-3 shadow-2xl max-h-[60%] overflow-y-auto">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#25F4EE] flex items-center gap-1.5">
                  {activeDrawer === 'pk' && t.liveRoomPkDrawerTitle}
                  {activeDrawer === 'templates' && t.liveRoomTemplatesDrawerTitle}
                  {activeDrawer === 'filters' && t.liveRoomFiltersDrawerTitle}
                  {activeDrawer === 'studio' && t.liveRoomStudioDrawerTitle}
                  {activeDrawer === 'ai' && (
                    <>
                      <Bot size={14} className="text-[#25F4EE]" /> {t.aiLiveCopilotTitle}
                    </>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveDrawer('none')}
                  className="text-white/70 hover:text-white cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>

              {activeDrawer === 'pk' && (
                <div className="space-y-3">
                  {/* PK Drawer Sub-Tabs: Opponents vs Battle History */}
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-black/45 border border-white/10">
                    <button
                      type="button"
                      onClick={() => setPkDrawerTab('opponents')}
                      className={`py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                        pkDrawerTab === 'opponents'
                          ? 'bg-[#F23868] text-white'
                          : 'text-white/65 hover:text-white'
                      }`}
                    >
                      {t.liveTabOpponents}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPkDrawerTab('history')}
                      className={`py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                        pkDrawerTab === 'history'
                          ? 'bg-[#25F4EE] text-[#090612]'
                          : 'text-white/65 hover:text-white'
                      }`}
                    >
                      {formatT(t.liveRoomHistoryCount, {
                        count: state.pkBattleHistory.length,
                      })}
                    </button>
                  </div>

                  {pkDrawerTab === 'history' ? (
                    <PkBattleHistoryTab history={state.pkBattleHistory} />
                  ) : hasPk && session.pkBattle ? (
                    <div className="space-y-2.5">
                      <div className="p-3 rounded-xl bg-black/50 border border-white/15 flex items-center justify-between text-xs">
                        <div>
                          <div className="font-bold">
                            vs @{session.pkBattle.opponentUsername}
                          </div>
                          <div className="text-[11px] text-white/70 font-mono-num">
                            {session.pkBattle.hostScore} : {session.pkBattle.opponentScore}{' '}
                            {t.coins}
                          </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-[#F23868] text-white font-mono-num font-bold text-[11px]">
                          {formatMmSs(session.pkBattle.remainingSec)}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={handleRematch}
                          className="py-2 rounded-full bg-[#F23868] text-white text-xs font-bold cursor-pointer"
                        >
                          {t.livePkRestartRound} âš¡
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            endPkBattle(session.id);
                            setActiveDrawer('none');
                          }}
                          className="py-2 rounded-full bg-white/15 text-white text-xs font-bold cursor-pointer"
                        >
                          {t.livePkEnd}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-white/70">
                          {t.livePkMatchTimer}
                        </span>
                        <div className="flex gap-1.5">
                          {([60, 180, 300] as const).map((sec) => (
                            <button
                              key={sec}
                              type="button"
                              onClick={() => setPkDuration(sec)}
                              className={`px-2.5 py-1 rounded-full font-mono-num font-bold cursor-pointer ${
                                pkDuration === sec
                                  ? 'bg-[#F23868] text-white'
                                  : 'bg-white/10 text-white/75'
                              }`}
                            >
                              {formatT(t.liveRoomMinShort, { min: sec / 60 })}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] text-white/70 font-semibold">
                          <span>{t.livePkChallengeCreator}</span>
                          {pkOpponents[0] && (
                            <button
                              type="button"
                              onClick={() => {
                                setPendingInviteChallenger(pkOpponents[0]);
                                setActiveDrawer('none');
                              }}
                              className="text-[#25F4EE] underline cursor-pointer"
                            >
                              {t.livePkPreviewInvite}
                            </button>
                          )}
                        </div>
                        {pkOpponents.slice(0, 5).map((opp) => (
                          <div
                            key={opp.id}
                            className="flex items-center justify-between p-2 rounded-xl bg-white/5 border border-white/10"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <CreatorAvatar displayName={opp.displayName} size={28} isLive={opp.isLiveNow} />
                              <div className="min-w-0">
                                <div className="text-xs font-bold truncate">{opp.displayName}</div>
                                <div className="text-[10px] text-white/60 truncate">
                                  @{opp.username}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  setPendingInviteChallenger(opp);
                                  setActiveDrawer('none');
                                }}
                                className="px-2 py-1 rounded-full bg-white/10 text-white text-[10px] font-bold cursor-pointer"
                              >
                                {t.liveRoomInviteBtn}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  startPkBattle(session.id, opp, pkDuration);
                                  setActiveDrawer('none');
                                }}
                                className="px-3 py-1 rounded-full bg-gradient-to-r from-[#F23868] to-[#25F4EE] text-white text-[11px] font-extrabold cursor-pointer"
                              >
                                {t.livePkBattleBtn}
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}

              {activeDrawer === 'templates' && (
                <div className="grid grid-cols-2 gap-2">
                  {LIVE_TEMPLATES.map((tpl) => {
                    const selected = session.templateId === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => {
                          updateLiveRoomSettings(session.id, {
                            templateId: tpl.id,
                            filterPreset: tpl.filterPreset,
                            pinnedNotice: tpl.bannerText,
                          });
                          showMessage(formatT(t.liveRoomSwitchedTpl, { name: tpl.name }));
                          setActiveDrawer('none');
                        }}
                        className={`relative p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                          selected
                            ? 'border-[#25F4EE] bg-[#25F4EE]/15'
                            : 'border-white/15 bg-white/5 hover:bg-white/10'
                        }`}
                      >
                        <div
                          className="text-[10px] font-extrabold uppercase"
                          style={{ color: tpl.accentColor }}
                        >
                          {tpl.badgeLabel}
                        </div>
                        <div className="text-xs font-bold text-white mt-0.5 truncate">
                          {tpl.name}
                        </div>
                        <div className="text-[10px] text-white/65 line-clamp-1 mt-0.5">
                          {tpl.stageMode}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {activeDrawer === 'filters' && (
                <div className="flex flex-wrap gap-2">
                  {LIVE_FILTER_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => updateLiveRoomSettings(session.id, { filterPreset: preset })}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                        activeFilter === preset
                          ? 'bg-[#F23868] text-white'
                          : 'bg-white/10 text-white/80'
                      }`}
                    >
                      {translateFilterPreset(preset, t)}
                    </button>
                  ))}
                </div>
              )}

              {activeDrawer === 'studio' && (
                <div className="space-y-3 text-xs">
                  {/* Soundboard SFX */}
                  <div>
                    <div className="text-[11px] font-bold text-white/70 mb-1.5">
                      {t.liveSfxHeading}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {STUDIO_SFX_PADS.map((pad) => {
                        const padLabel = t[pad.labelKey];
                        return (
                          <button
                            key={pad.id}
                            type="button"
                            onClick={() => triggerStudioSfx(session.id, padLabel, pad.emoji)}
                            className="px-2.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-semibold cursor-pointer"
                          >
                            {pad.emoji} {padLabel}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Title & Pinned Notice */}
                  <div className="space-y-1.5 pt-2 border-t border-white/10">
                    <input
                      type="text"
                      value={titleDraft}
                      onChange={(e) => setTitleDraft(e.target.value)}
                      placeholder={t.liveInputTitlePlaceholder}
                      className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 text-xs text-white focus:outline-none focus:border-[#25F4EE]"
                    />
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={pinDraft}
                        onChange={(e) => setPinDraft(e.target.value)}
                        placeholder={t.liveInputNoticePlaceholder}
                        className="flex-1 px-3 py-2 rounded-xl bg-black/50 border border-white/15 text-xs text-white focus:outline-none focus:border-[#FFD166]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          updateLiveRoomSettings(session.id, {
                            title: titleDraft.trim() || session.title,
                            pinnedNotice: pinDraft.trim() || null,
                            giftGoalTarget: goalDraft,
                          });
                          showMessage(t.liveRoomStudioUpdated);
                        }}
                        className="px-3 py-2 rounded-xl bg-[#25F4EE] text-[#0A0A0F] font-bold cursor-pointer"
                      >
                        {t.save}
                      </button>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[11px] text-white/70">
                        {t.liveGoal}: {goalDraft.toLocaleString()} {t.coins}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          updateLiveRoomSettings(session.id, {
                            slowChatMode: !session.slowChatMode,
                          });
                          showMessage(
                            !session.slowChatMode
                              ? t.liveRoomSlowEnabled
                              : t.liveRoomSlowDisabled
                          );
                        }}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer ${
                          session.slowChatMode
                            ? 'bg-[#25F4EE]/20 text-[#25F4EE]'
                            : 'bg-white/10 text-white/70'
                        }`}
                      >
                        {session.slowChatMode ? t.liveSlowModeOn : t.liveSlowModeOff}
                      </button>
                    </div>
                    <input
                      type="range"
                      min={500}
                      max={10000}
                      step={500}
                      value={goalDraft}
                      onChange={(e) => setGoalDraft(Number(e.target.value))}
                      className="w-full accent-[#FFD166]"
                    />
                  </div>

                  {/* Host Safety & Multi-Guest Grid Shortcut */}
                  <div className="space-y-2 pt-2 border-t border-white/10">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-white/75 flex items-center gap-1.5">
                        <LayoutGrid size={12} className="text-[#25F4EE]" /> {t.liveGridModeLabel}
                      </span>
                      <div className="flex items-center gap-1">
                        {([2, 4, 6, 9, 16] as MultiGuestGridMode[]).map((mode) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => setPreferredMultiGuestGrid(mode)}
                            className={`px-2 py-0.5 rounded-md font-mono-num text-[10px] font-bold cursor-pointer ${
                              preferredMultiGuestGrid === mode
                                ? 'bg-[#25F4EE] text-[#090612]'
                                : 'bg-white/10 text-white/75'
                            }`}
                          >
                            {mode}
                          </button>
                        ))}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveDrawer('none');
                        stopHostMedia();
                        onNavigate({ name: 'CreatorSafety' });
                      }}
                      className="w-full py-2 px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 flex items-center justify-between text-[11px] font-bold cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5 text-[#25F4EE]">
                        <ShieldCheck size={13} /> {t.creatorCareTitle}
                      </span>
                      <span className="text-[10px] text-white/70 font-mono-num">
                        {creatorCare.blockedKeywords.length} kw Â· {creatorCare.liveSlowModeSec}s
                      </span>
                    </button>
                  </div>

                  {/* Quick Live Poll Launcher */}
                  <div className="space-y-1.5 pt-2 border-t border-white/10">
                    <div className="text-[11px] font-bold text-white/70">
                      {t.livePollTitle}
                    </div>
                    <input
                      type="text"
                      value={pollQuestion}
                      onChange={(e) => setPollQuestion(e.target.value)}
                      placeholder={t.livePollQPlaceholder}
                      className="w-full px-3 py-1.5 rounded-xl bg-black/50 border border-white/15 text-xs text-white"
                    />
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="text"
                        value={pollOptA}
                        onChange={(e) => setPollOptA(e.target.value)}
                        placeholder={t.livePollOptA}
                        className="px-2.5 py-1.5 rounded-xl bg-black/50 border border-white/15 text-xs text-white"
                      />
                      <input
                        type="text"
                        value={pollOptB}
                        onChange={(e) => setPollOptB(e.target.value)}
                        placeholder={t.livePollOptB}
                        className="px-2.5 py-1.5 rounded-xl bg-black/50 border border-white/15 text-xs text-white"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        launchLivePoll(session.id, pollQuestion, [pollOptA, pollOptB]);
                        setActiveDrawer('none');
                      }}
                      className="w-full py-2 rounded-full bg-[#9B5DE5] text-white font-bold cursor-pointer"
                    >
                      {t.liveLaunchPollBtn}
                    </button>
                  </div>
                </div>
              )}

              {activeDrawer === 'ai' && (
                <div className="space-y-3 text-xs">
                  {/* Action Row: Analyze Stream + Bookmark Highlight + Clip Recorder */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={aiLoading}
                      onClick={runLiveAiAnalysis}
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#25F4EE] to-[#9B5DE5] text-[#090612] font-extrabold cursor-pointer disabled:opacity-60"
                    >
                      {aiLoading ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
                      <span>{aiLoading ? t.aiAnalyzingLiveBtn : t.aiAnalyzeStreamBtn}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleBookmarkHighlight(
                          aiInsight?.highlightDetected.label || `${session.category} Moment`,
                          'manual'
                        )
                      }
                      className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 font-bold cursor-pointer"
                    >
                      <Bookmark size={12} className="text-[#FFD166]" />
                      <span>{t.aiMarkHighlightBtn}</span>
                    </button>

                    {hostCamActive && (
                      <button
                        type="button"
                        onClick={handleToggleHighlightClipRecord}
                        className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-full border font-bold cursor-pointer ${
                          isClipRecording
                            ? 'bg-[#EF4444]/30 border-[#EF4444] text-[#FF8FB1]'
                            : 'bg-white/10 border-white/15 text-white'
                        }`}
                      >
                        <Film size={12} />
                        <span>{isClipRecording ? t.aiStopClipBtn : t.aiRecordClipBtn}</span>
                      </button>
                    )}
                  </div>

                  {aiError && (
                    <div className="p-3 rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/40 text-[#FF9AA2] flex items-center justify-between gap-2">
                      <span>{aiError}</span>
                      <button
                        type="button"
                        onClick={runLiveAiAnalysis}
                        className="px-2.5 py-1 rounded-full bg-white/15 text-white font-bold text-[11px] shrink-0 cursor-pointer"
                      >
                        {t.aiRetryBtn}
                      </button>
                    </div>
                  )}

                  {aiInsight && (
                    <div className="space-y-2.5">
                      {/* Scene Summary + Framing/Lighting Tip */}
                      <div className="p-2.5 rounded-xl bg-black/50 border border-white/10 space-y-1.5">
                        <div className="text-[11px] font-bold text-[#25F4EE]">{t.aiLiveSceneTitle}</div>
                        <p className="text-[11px] text-white/85 leading-relaxed">{aiInsight.sceneSummary}</p>
                        {aiInsight.framingLightingTip && (
                          <div className="flex items-start gap-1.5 pt-1 border-t border-white/10 text-[11px] text-[#FFD166]">
                            <Sun size={12} className="shrink-0 mt-0.5" />
                            <span>{aiInsight.framingLightingTip}</span>
                          </div>
                        )}
                        {aiInsight.liveCaptionCue && (
                          <div className="text-[10px] text-white/65 italic">
                            CC: &ldquo;{aiInsight.liveCaptionCue}&rdquo;
                          </div>
                        )}
                      </div>

                      {/* Suggested Titles + Overlay + Filter */}
                      <div className="p-2.5 rounded-xl bg-black/50 border border-white/10 space-y-2">
                        <div className="text-[11px] font-bold text-white/75">{t.aiSuggestedActions}</div>
                        {aiInsight.suggestedTitles.slice(0, 2).map((titleOpt) => (
                          <div key={titleOpt} className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="truncate text-white/90">&ldquo;{titleOpt}&rdquo;</span>
                            <button
                              type="button"
                              onClick={() => {
                                updateLiveRoomSettings(session.id, { title: titleOpt });
                                setTitleDraft(titleOpt);
                                showMessage(t.liveRoomStudioUpdated);
                              }}
                              className="px-2.5 py-1 rounded-full bg-[#25F4EE] text-[#090612] font-extrabold text-[10px] shrink-0 cursor-pointer"
                            >
                              {t.aiApplyBtn}
                            </button>
                          </div>
                        ))}
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {aiInsight.suggestedOverlay && (
                            <button
                              type="button"
                              onClick={() => setAiOverlayBanner(aiInsight.suggestedOverlay)}
                              className="px-2.5 py-1 rounded-full bg-[#9B5DE5]/30 border border-[#9B5DE5]/60 text-[10px] font-bold cursor-pointer"
                            >
                              + {t.createToolText}: {aiInsight.suggestedOverlay}
                            </button>
                          )}
                          {aiInsight.suggestedPinnedNotice && (
                            <button
                              type="button"
                              onClick={() => {
                                updateLiveRoomSettings(session.id, { pinnedNotice: aiInsight.suggestedPinnedNotice });
                                setPinDraft(aiInsight.suggestedPinnedNotice);
                                showMessage(t.liveRoomStudioUpdated);
                              }}
                              className="px-2.5 py-1 rounded-full bg-[#FFD166]/20 border border-[#FFD166]/50 text-[#FFD166] text-[10px] font-bold cursor-pointer"
                            >
                              ðŸ“Œ {aiInsight.suggestedPinnedNotice}
                            </button>
                          )}
                          {aiInsight.recommendedFilter && aiInsight.recommendedFilter !== activeFilter && (
                            <button
                              type="button"
                              onClick={() =>
                                updateLiveRoomSettings(session.id, {
                                  filterPreset: aiInsight.recommendedFilter,
                                })
                              }
                              className="px-2.5 py-1 rounded-full bg-[#F23868]/25 border border-[#F23868]/50 text-white text-[10px] font-bold cursor-pointer"
                            >
                              âœ¨ {translateFilterPreset(aiInsight.recommendedFilter, t)}
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Engagement Prompts */}
                      {aiInsight.audiencePrompts.length > 0 && (
                        <div className="p-2.5 rounded-xl bg-black/50 border border-white/10 space-y-1.5">
                          <div className="text-[11px] font-bold text-[#25F4EE]">
                            {t.aiEngagementPromptsTitle}
                          </div>
                          {aiInsight.audiencePrompts.map((promptItem) => (
                            <div key={promptItem} className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="text-white/85 truncate">{promptItem}</span>
                              <button
                                type="button"
                                onClick={() => sendLiveChat(session.id, promptItem)}
                                className="px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 text-[10px] font-bold shrink-0 cursor-pointer"
                              >
                                {t.aiAskChatBtn}
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Highlight Detector + Moderation Alerts */}
                      {aiInsight.highlightDetected.detected && (
                        <div className="p-2.5 rounded-xl bg-[#FFD166]/15 border border-[#FFD166]/45 flex items-center justify-between gap-2 text-[11px]">
                          <div className="min-w-0">
                            <div className="font-bold text-[#FFD166] truncate">
                              ðŸ”¥ {aiInsight.highlightDetected.label}
                            </div>
                            <div className="text-white/75 truncate">{aiInsight.highlightDetected.reason}</div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleBookmarkHighlight(aiInsight.highlightDetected.label, 'ai')}
                            className="px-2.5 py-1 rounded-full bg-[#FFD166] text-[#090612] font-extrabold text-[10px] shrink-0 cursor-pointer"
                          >
                            {t.save}
                          </button>
                        </div>
                      )}

                      {aiInsight.moderationAlerts.length > 0 && (
                        <div className="p-2.5 rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/40 space-y-1.5">
                          <div className="text-[11px] font-bold text-[#FF8FB1] flex items-center gap-1">
                            <ShieldAlert size={12} /> {t.aiModerationTitle}
                          </div>
                          {aiInsight.moderationAlerts.map((alertItem, idx) => (
                            <div key={idx} className="text-[11px] text-white/85">
                              <strong>@{alertItem.senderName}:</strong> {alertItem.message}{' '}
                              <span className="text-[#FF8FB1]">({alertItem.reason})</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Highlight Bookmarks + Inline LIVE-to-Short Clip Generator */}
                  <div className="pt-2 border-t border-white/10 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[11px] text-white/70 font-mono-num">
                        {formatT(t.aiHighlightsMarkedCount, { count: liveHighlights.length })}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            stopHostMedia();
                            onNavigate({
                              name: 'AiStudio',
                              initialTab: 'live-to-short',
                              prefillSessionId: session.id,
                            });
                          }}
                          className="inline-flex items-center gap-1 min-h-[36px] px-3 py-1.5 rounded-full bg-white/12 hover:bg-white/20 border border-[#25F4EE]/45 text-[#25F4EE] text-[11px] font-bold cursor-pointer"
                        >
                          <Bot size={12} />
                          <span>{t.aiStudioNavLabel}</span>
                        </button>
                        <button
                          type="button"
                          disabled={liveShortLoading}
                          onClick={handleGenerateLiveShorts}
                          className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#F23868] to-[#FF7B54] text-white text-[11px] font-extrabold cursor-pointer disabled:opacity-60"
                        >
                          {liveShortLoading ? (
                            <Loader2 size={12} className="animate-spin" />
                          ) : (
                            <Sparkles size={12} />
                          )}
                          <span>{t.liveAiGenerateClipsBtn}</span>
                        </button>
                      </div>
                    </div>

                    {liveShortError && (
                      <div className="p-2.5 rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/40 text-[#FF9AA2] text-[11px] flex items-center justify-between gap-2">
                        <span className="truncate">{liveShortError}</span>
                        <button
                          type="button"
                          onClick={handleGenerateLiveShorts}
                          className="px-2.5 py-1 rounded-full bg-white/15 text-white font-bold text-[10px] shrink-0 cursor-pointer"
                        >
                          {t.aiRetryBtn}
                        </button>
                      </div>
                    )}

                    {liveShorts.length > 0 && (
                      <div className="space-y-2">
                        {liveShorts.map((clip) => (
                          <div
                            key={clip.id}
                            className="p-2.5 rounded-xl bg-black/55 border border-white/15 space-y-1.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-[11px] font-bold text-white truncate">
                                  {clip.title}
                                </div>
                                <div className="text-[10px] text-[#25F4EE] truncate">
                                  {clip.hookOverlay} Â· {clip.startSec}s-{clip.endSec}s
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => openLiveShortInEditor(clip, false)}
                                className="px-2.5 py-1 rounded-full bg-[#25F4EE] text-[#090612] font-extrabold text-[10px] shrink-0 cursor-pointer"
                              >
                                {t.liveAiOpenInShortBtn}
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* PK Battle Winner Celebration (3D Confetti + 3D Trophy) + Floating 3D Reactions */}
          <FloatingPkReactions items={floatingReactions} />
          <LiveInteractionLayer
            sessionId={session.id}
            hasPk={hasPk}
            soundEnabled={preferences.soundEffectsEnabled}
          />

          {/* Floating Hearts Burst */}
          {floatingHearts.map((heart) => (
            <div
              key={heart.id}
              className="absolute bottom-24 z-[var(--z-controls)] pointer-events-none animate-heart-burst text-[#F23868]"
              style={{ right: heart.rightOffset }}
            >
              <Heart size={28} fill="#F23868" />
            </div>
          ))}

          {/* Unified PK Battle Winner Celebration Overlay (3D Trophy + 3D Confetti + Score Breakdown) */}
          {hasPk && session.pkBattle?.status === 'ended' && !postMortemDismissed && (
            <PKBattleWinnerCelebration
              session={session}
              supporters={supporters}
              isHost={isHost}
              particleCount={confettiParticleLimit}
              soundEnabled={preferences.soundEffectsEnabled}
              playVictorySound={false}
              onOpenRecap={() => setShowRecapModal(true)}
              onRematch={handleRematch}
              onShareResult={() =>
                setShareTarget({
                  kind: 'live',
                  id: session.id,
                  title: `${session.hostName} vs ${session.pkBattle?.opponentName ?? ''}`,
                  subtitle: `PK Battle Score ${session.pkBattle?.hostScore ?? 0} - ${session.pkBattle?.opponentScore ?? 0} on AVYRA`,
                  shareUrl: `https://AVYRA.app/live/${session.id}`,
                })
              }
              onClosePk={() => setPostMortemDismissed(true)}
            />
          )}

          {/* Bottom Floating Chat + Studio Interactive Bar */}
          <div className="absolute bottom-[max(14px,env(safe-area-inset-bottom))] inset-x-3 z-[var(--z-controls)] space-y-2">
            {isHost && hostPermDenied && (
              <div className="px-3 py-2 rounded-2xl bg-[#F59E0B]/20 border border-[#FFD166]/45 text-[11px] text-[#FFD166] flex items-center gap-2">
                <AlertCircle size={13} className="shrink-0" />
                <span className="truncate">{t.permDeniedHint}</span>
              </div>
            )}
            {hasPk && (
              <div className="space-y-1.5">
                <PkLeaderboardCard supporters={supporters} compact />
                <div className="hidden lg:block">
                  <PkBattleChatOverlay messages={chatMessages} />
                </div>
                <PkReactionPanel onSendReaction={handleSendPkReaction} />
              </div>
            )}

            <div className="max-w-[78%] space-y-1.5 pointer-events-none lg:hidden [mask-image:linear-gradient(to_bottom,transparent,black_24%)]">
              {(hasPk ? recentFloatingChat.slice(-2) : recentFloatingChat).map((msg) => (
                <div
                  key={msg.id}
                  className={`inline-block px-3 py-1.5 rounded-2xl text-xs backdrop-blur-md shadow-sm ${
                    msg.isGift
                      ? 'bg-gradient-to-r from-[#FFD166]/30 to-[#F23868]/38 border border-[#FFD166]/55 text-white'
                      : 'bg-black/26 border border-white/15 text-white feed-text-shadow'
                  }`}
                >
                  <span className="font-bold text-[#25F4EE] mr-1.5">@{msg.senderName}</span>
                  {msg.giftEmoji && <span className="mr-1">{msg.giftEmoji}</span>}
                  <span>{msg.message}</span>
                </div>
              ))}
            </div>

            <form onSubmit={handleChatSubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder={formatT(t.liveRoomChatAs, { username: preferences.myUsername })}
                className="flex-1 min-w-[100px] h-11 px-4 rounded-full feed-glass-pill text-xs text-white placeholder:text-white/75 focus:outline-none focus:border-[#25F4EE]"
              />
              {chatText.trim() && (
                <button
                  type="submit"
                  aria-label={t.send}
                  className="w-11 h-11 rounded-full bg-[#F23868] text-white flex items-center justify-center shrink-0 shadow-lg active:scale-95 transition-transform cursor-pointer"
                >
                  <Send size={16} />
                </button>
              )}

              <div className="flex items-center gap-1.5 shrink-0">
                {!isHost && (
                  <button
                    type="button"
                    onClick={() =>
                      isOnStage ? leaveLiveStage(session.id) : joinLiveStageAsGuest(session.id)
                    }
                    className={`px-3.5 h-11 rounded-full text-xs font-bold shrink-0 cursor-pointer whitespace-nowrap transition-colors ${
                      isOnStage
                        ? 'bg-[#EF4444]/30 backdrop-blur-md border border-[#EF4444]/60 text-white'
                        : 'feed-glass-pill text-[#25F4EE]'
                    }`}
                  >
                    {isOnStage ? t.liveFeedOnStageBtn : t.liveFeedJoinStageBtn}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    triggerNepaliFolkHaptic('gift_send', preferences.hapticsEnabled);
                    playPkSpatialSfx('gift_host', preferences.soundEffectsEnabled);
                    void sendGift({
                      gift: GIFT_CATALOG[2],
                      recipientName: session.hostName,
                      recipientUsername: session.hostUsername,
                      liveSessionId: session.id,
                      quantity: 1,
                    });
                  }}
                  title={t.liveQuickRoseTitle}
                  className="w-11 h-11 rounded-full feed-glass-pill border-[#F23868]/50 text-base flex items-center justify-center shrink-0 active:scale-90 transition-transform cursor-pointer"
                >
                  ðŸŒ¹
                </button>

                <button
                  type="button"
                  onClick={() => {
                    triggerNepaliFolkHaptic('gift_send', preferences.hapticsEnabled);
                    setGiftTargetSide('host');
                  }}
                  aria-label={t.feedSendGift}
                  className="w-11 h-11 rounded-full bg-gradient-to-br from-[#F23868] to-[#9B5DE5] border border-[#FFD166]/65 text-white flex items-center justify-center shrink-0 shadow-lg active:scale-90 transition-transform cursor-pointer"
                >
                  <Gift size={18} className="text-[#FFD166]" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    triggerHeartBurst();
                    showMessage('â¤ï¸');
                  }}
                  aria-label={t.liveRoomSendHeart}
                  className="w-11 h-11 rounded-full bg-[#F23868]/30 backdrop-blur-md border border-[#F23868]/60 text-[#F23868] flex items-center justify-center shrink-0 active:scale-90 transition-transform cursor-pointer"
                >
                  <Heart size={18} fill="currentColor" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('button3d', preferences.hapticsEnabled);
                    setShareTarget({
                      kind: 'live',
                      id: session.id,
                      title: session.title,
                      subtitle: `Join @${session.hostUsername}'s LIVE Studio on AVYRA`,
                      shareUrl: `https://AVYRA.app/live/${session.id}`,
                    });
                  }}
                  aria-label={t.feedShare}
                  className="w-11 h-11 rounded-full feed-glass-pill text-white flex items-center justify-center shrink-0 active:scale-90 transition-transform cursor-pointer"
                >
                  <Share2 size={16} />
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Desktop Companion Studio Chat & Telemetry Deck */}
        <div className="hidden lg:flex flex-col w-[400px] h-[calc(100%-24px)] rounded-3xl lg-dark lg-primary bg-[#140F24]/82 border border-white/15 text-white overflow-hidden shadow-2xl">
          <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <LivePulseBadge label={t.liveStudioRoomBadge} />
                {activeTemplate && (
                  <span
                    className="text-xs font-semibold truncate"
                    style={{ color: activeTemplate.accentColor }}
                  >
                    {activeTemplate.name}
                  </span>
                )}
              </div>
              <div className="text-xs text-white/70 mt-1 truncate max-w-[260px]">
                {session.title}
              </div>
            </div>
          </div>

          {/* Real-Time PK Battle Scoreboard inside Desktop Deck */}
          {hasPk && (
            <PkDesktopScoreboardCard
              session={session}
              onGiftSide={(side) => setGiftTargetSide(side)}
            />
          )}

          {/* Gift Goal Progress inside Desktop Deck */}
          <div className="px-5 py-3 border-b border-white/10 bg-black/25 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-white/75 font-semibold">{t.liveGoal}</span>
              <span className="font-mono-num font-bold text-[#FFD166]">
                {session.giftGoalCurrent.toLocaleString()} / {session.giftGoalTarget.toLocaleString()} ({goalPct}%)
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#FFD166] via-[#FF7B54] to-[#F23868] transition-all duration-300"
                style={{ width: `${goalPct}%` }}
              />
            </div>
          </div>

          {/* Quick Studio Controls Bar */}
          {isHost && (
            <div className="px-4 py-3 border-b border-white/10 bg-black/30 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setActiveDrawer(activeDrawer === 'pk' ? 'none' : 'pk')}
                  className="flex-1 py-2.5 rounded-full bg-gradient-to-r from-[#F23868] to-[#25F4EE] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Swords size={13} />{' '}
                  {hasPk ? t.livePkControlsBtn : t.liveStartPk}
                </button>
                <button
                  type="button"
                  onClick={() => setShowStageDialog(true)}
                  className="px-4 py-2.5 rounded-full bg-white/10 hover:bg-white/15 text-xs font-bold flex items-center gap-1.5 font-mono-num cursor-pointer"
                >
                  <Users size={13} className="text-[#25F4EE]" /> {t.liveStageBtn} (
                  {session.participants.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const opening = activeDrawer !== 'ai';
                    setActiveDrawer(opening ? 'ai' : 'none');
                    if (opening && !aiInsight && !aiLoading) {
                      runLiveAiAnalysis();
                    }
                  }}
                  className="px-3.5 py-2.5 rounded-full bg-[#25F4EE]/15 hover:bg-[#25F4EE]/25 border border-[#25F4EE]/45 text-[#25F4EE] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Sparkles size={13} /> {t.aiLiveCopilotBtn}
                </button>
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {STUDIO_SFX_PADS.map((pad) => {
                  const padLabel = t[pad.labelKey];
                  return (
                    <button
                      key={pad.id}
                      type="button"
                      onClick={() => triggerStudioSfx(session.id, padLabel, pad.emoji)}
                      className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-medium whitespace-nowrap cursor-pointer"
                    >
                      {pad.emoji} {padLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Full Scrollable Live Chat Stream */}
          <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
            {chatMessages.map((msg) => (
              <div
                key={msg.id}
                className={`px-3 py-2 rounded-2xl text-xs ${
                  msg.isGift
                    ? 'bg-gradient-to-r from-[#FFD166]/20 to-[#F23868]/20 border border-[#FFD166]/40 text-white'
                    : 'bg-white/5 border border-white/10 text-white/95'
                }`}
              >
                <span className="font-bold text-[#25F4EE] mr-1.5">@{msg.senderName}</span>
                {msg.giftEmoji && <span className="mr-1">{msg.giftEmoji}</span>}
                <span>{msg.message}</span>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleChatSubmit}
            className="p-3.5 border-t border-white/10 bg-black/35 flex items-center gap-2"
          >
            <input
              type="text"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder={formatT(t.liveRoomChatPlaceholder, {
                username: preferences.myUsername,
              })}
              className="flex-1 px-3.5 py-2 rounded-full bg-white/10 border border-white/15 text-xs text-white placeholder:text-white/55 focus:outline-none focus:border-[#25F4EE]"
            />
            <button
              type="submit"
              disabled={!chatText.trim()}
              aria-label={t.send}
              className="w-9 h-9 rounded-full bg-[#F23868] text-white flex items-center justify-center disabled:opacity-40 cursor-pointer shrink-0"
            >
              <Send size={14} />
            </button>
          </form>
        </div>
      </div>

      {/* Room Modals */}
      <StageRosterModal
        open={showStageDialog}
        session={session}
        onClose={() => setShowStageDialog(false)}
      />
      <SendCoinsBottomSheet
        open={Boolean(giftTargetSide)}
        recipientName={session.hostName}
        recipientUsername={session.hostUsername}
        liveSessionId={session.id}
        defaultTier="live_premium"
        pkSide={giftTargetSide ?? undefined}
        pkOpponentName={hasPk ? session.pkBattle?.opponentName : undefined}
        pkOpponentUsername={hasPk ? session.pkBattle?.opponentUsername : undefined}
        onClose={() => setGiftTargetSide(null)}
        onNavigateWallet={() => onNavigate({ name: 'Wallet' })}
      />
      <SupportersBottomSheet
        open={showSupporters}
        sessionId={session.id}
        onClose={() => setShowSupporters(false)}
      />
      <ReportBottomSheet
        open={showReport}
        targetLabel={`LIVE studio @${session.hostUsername}`}
        onClose={() => setShowReport(false)}
      />
      <PkTutorialOverlay open={showTutorial} onClose={() => setShowTutorial(false)} />
      <PkBattleInvitationModal
        challenger={pendingInviteChallenger ?? serverInviteChallenger}
        onDecline={() => {
          if (serverInviteChallenger) {
            showMessage(t.liveRoomPkDeclined);
            void respondServerBattle(session.id, false);
          } else {
            showMessage(t.liveRoomPkDeclined);
          }
          setPendingInviteChallenger(null);
        }}
        onAccept={() => {
          if (serverInviteChallenger) {
            triggerHaptic('surge', preferences.hapticsEnabled);
            playPkSpatialSfx('surge', preferences.soundEffectsEnabled);
            void respondServerBattle(session.id, true);
          } else if (pendingInviteChallenger) {
            triggerHaptic('surge', preferences.hapticsEnabled);
            playPkSpatialSfx('surge', preferences.soundEffectsEnabled);
            startPkBattle(session.id, pendingInviteChallenger, pkDuration);
          }
          setPendingInviteChallenger(null);
        }}
      />
      <PkBattleRecapModal
        open={showRecapModal}
        session={session}
        supporters={supporters}
        onClose={() => setShowRecapModal(false)}
        onRematch={handleRematch}
      />
      <ShareSheetModal target={shareTarget} onClose={() => setShareTarget(null)} />

      {/* Host End-LIVE Session Summary Modal */}
      {showEndSummary &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[var(--z-modal-top)] flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
            onClick={() => setShowEndSummary(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-3xl lg-frosted p-6 space-y-5 gift-pop-3d"
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-lg font-extrabold text-[var(--text-primary)]">
                    {t.liveEndSummaryTitle}
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)] truncate">{session.title}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowEndSummary(false)}
                  aria-label={t.modalCloseAria}
                  className="w-8 h-8 rounded-full bg-[var(--bg-tertiary)] flex items-center justify-center cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)]">
                  <div className="text-[11px] text-[var(--text-secondary)] flex items-center gap-1">
                    <Clock size={12} className="text-[#25F4EE]" /> {t.liveEndSummaryTitle}
                  </div>
                  <div className="font-mono-num text-lg font-extrabold text-[var(--text-primary)] mt-1">
                    {formatMmSs(finalDurationSec)}
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)]">
                  <div className="text-[11px] text-[var(--text-secondary)] flex items-center gap-1">
                    <Eye size={12} className="text-[#B388FF]" /> {t.liveViewers}
                  </div>
                  <div className="font-mono-num text-lg font-extrabold text-[var(--text-primary)] mt-1">
                    {formatCompactCount(session.viewerCount)}
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)]">
                  <div className="text-[11px] text-[var(--text-secondary)] flex items-center gap-1">
                    <Gift size={12} className="text-[#FFD166]" /> {t.liveGoal}
                  </div>
                  <div className="font-mono-num text-lg font-extrabold text-[#FFD166] mt-1">
                    {session.giftGoalCurrent.toLocaleString()} / {session.giftGoalTarget.toLocaleString()}
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)]">
                  <div className="text-[11px] text-[var(--text-secondary)] flex items-center gap-1">
                    <Bookmark size={12} className="text-[#F23868]" /> AI Highlights
                  </div>
                  <div className="font-mono-num text-lg font-extrabold text-[#F23868] mt-1">
                    {liveHighlights.length}
                  </div>
                </div>
              </div>

              {liveShortError && (
                <div className="p-2.5 rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/40 text-[#FF9AA2] text-xs flex items-center justify-between gap-2">
                  <span className="truncate">{liveShortError}</span>
                  <button
                    type="button"
                    onClick={handleGenerateLiveShorts}
                    className="px-2.5 py-1 rounded-full bg-white/15 text-white font-bold text-[11px] shrink-0 cursor-pointer"
                  >
                    {t.aiRetryBtn}
                  </button>
                </div>
              )}

              {liveShorts.length > 0 && (
                <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                  {liveShorts.map((clip) => (
                    <div
                      key={clip.id}
                      className="p-2.5 rounded-2xl bg-[var(--bg-primary)] border border-[var(--border-color)] flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[var(--text-primary)] truncate">
                          {clip.title}
                        </div>
                        <div className="text-[11px] text-[#25F4EE] truncate">
                          {clip.hookOverlay} Â· {clip.startSec}s-{clip.endSec}s
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => openLiveShortInEditor(clip, true)}
                        className="px-3 py-1.5 rounded-full bg-[#25F4EE] text-[#090612] text-[11px] font-extrabold shrink-0 cursor-pointer"
                      >
                        {t.liveAiOpenInShortBtn}
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  disabled={liveShortLoading}
                  onClick={handleGenerateLiveShorts}
                  className="flex-1 min-h-[44px] px-4 py-2.5 rounded-full bg-[var(--bg-tertiary)] border border-[#25F4EE]/40 text-[#25F4EE] text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {liveShortLoading ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Sparkles size={14} />
                  )}
                  <span>{t.liveAiGenerateClipsBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopHostMedia();
                    endLiveBroadcast(session.id);
                    setShowEndSummary(false);
                    onNavigate({ name: 'LiveFeed' });
                  }}
                  className="flex-1 min-h-[44px] px-4 py-2.5 rounded-full bg-gradient-to-r from-[#F23868] to-[#9B5DE5] text-white text-xs font-extrabold btn-3d cursor-pointer"
                >
                  {t.liveEndSummaryBtn}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

/**
 * LIVE Creator Page (Camera & Mic Permissions + Live Video Preview + VU Meter + Templates + PK Ready)
 */
export const GoLivePreviewScreen: React.FC<{
  initialMode?: 'studio' | 'gaming' | 'obs';
  onBack: () => void;
  onNavigate: (route: AppRoute) => void;
}> = ({ initialMode, onBack, onNavigate }) => {
  const { t } = useAVYRAI18n();
  const { preferences, startLiveBroadcast, updateLiveRoomSettings, showMessage } = useAVYRA();
  const { preferredMultiGuestGrid, setPreferredMultiGuestGrid } = useFrontendGaps();
  const [studioWorkspaceActive, setStudioWorkspaceActive] = useState(
    initialMode === 'gaming' || initialMode === 'obs'
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(LIVE_TEMPLATES[0].id);
  const [title, setTitle] = useState(LIVE_TEMPLATES[0].suggestedTitle);
  const [category, setCategory] = useState(LIVE_TEMPLATES[0].category);
  const [giftGoal, setGiftGoal] = useState(LIVE_TEMPLATES[0].suggestedGoal);
  const [filterPreset, setFilterPreset] = useState(LIVE_TEMPLATES[0].filterPreset);
  const [multiGuestEnabled, setMultiGuestEnabled] = useState(true);
  const [startWithPk, setStartWithPk] = useState(false);
  const [liveModeTab, setLiveModeTab] = useState<'live' | 'template'>('live');
  const [activeToolDrawer, setActiveToolDrawer] = useState<
    'none' | 'templates' | 'enhance' | 'goal' | 'setup' | 'ai'
  >('none');
  const [previewAiLoading, setPreviewAiLoading] = useState(false);
  const [previewAiError, setPreviewAiError] = useState<string | null>(null);
  const [previewAiInsight, setPreviewAiInsight] = useState<AiLiveAssistantInsight | null>(null);
  const [coverUrl, setCoverUrl] = useState<string>(CURATED_PHOTO_PRESETS[0]?.imageUrl ?? '');
  const [streamQuality, setStreamQuality] = useState<'720p' | '1080p' | 'Low-Latency'>('1080p');
  const [streamAudience, setStreamAudience] = useState<'Public' | 'Followers'>('Public');

  // Camera & Mic permission + hardware states
  const [camActive, setCamActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [hasAudioTrack, setHasAudioTrack] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [permStatus, setPermStatus] = useState<MediaPermissionsStatus>({
    camera: 'prompt',
    microphone: 'prompt',
  });
  const [permDenied, setPermDenied] = useState(false);
  const [isRequesting, setIsRequesting] = useState(false);

  const mountedRef = useRef(true);
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const micStopRef = useRef<(() => void) | null>(null);
  const previewTimeoutRef = useRef<number | null>(null);

  const activeTemplate: LiveTemplate =
    LIVE_TEMPLATES.find((tpl) => tpl.id === selectedTemplateId) ?? LIVE_TEMPLATES[0];
  const liveEligibility = getLiveAccessEligibility(
    preferences.myFollowersCount ?? 4200,
    preferences.accountStatus
  );

  const stopPreviewMedia = () => {
    if (previewTimeoutRef.current !== null) {
      window.clearTimeout(previewTimeoutRef.current);
      previewTimeoutRef.current = null;
    }
    micStopRef.current?.();
    micStopRef.current = null;
    stopMediaStream(streamRef.current);
    streamRef.current = null;
    setCamActive(false);
    setHasAudioTrack(false);
    setMicLevel(0);
  };

  useEffect(() => {
    mountedRef.current = true;
    queryMediaPermissions().then((res) => {
      if (!mountedRef.current) return;
      setPermStatus(res);
      if (res.camera === 'denied' || res.microphone === 'denied') {
        setPermDenied(true);
      }
    });
    return () => {
      mountedRef.current = false;
      if (previewTimeoutRef.current !== null) {
        window.clearTimeout(previewTimeoutRef.current);
        previewTimeoutRef.current = null;
      }
      micStopRef.current?.();
      stopMediaStream(streamRef.current);
      streamRef.current = null;
    };
  }, []);

  const enableCameraAndMic = async (overrideFacing?: 'user' | 'environment') => {
    const targetFacing = overrideFacing ?? facingMode;
    setIsRequesting(true);
    micStopRef.current?.();
    micStopRef.current = null;
    stopMediaStream(streamRef.current);

    const res = await requestDeviceStream({
      video: true,
      audio: true,
      facingMode: targetFacing,
    });
    if (!mountedRef.current) {
      stopMediaStream(res.stream);
      return;
    }
    setIsRequesting(false);

    if (!res.stream || (!res.hasVideo && !res.hasAudio)) {
      setCamActive(false);
      setHasAudioTrack(false);
      if (res.errorKind === 'denied') {
        setPermStatus({ camera: 'denied', microphone: 'denied' });
        setPermDenied(true);
        showMessage(t.permDeniedHint);
      } else {
        showMessage(t.createCamUnavailable);
      }
      return;
    }

    streamRef.current = res.stream;
    setPermDenied(false);
    setPermStatus({
      camera: res.hasVideo ? 'granted' : permStatus.camera,
      microphone: res.hasAudio ? 'granted' : permStatus.microphone,
    });
    setFacingMode(targetFacing);
    setCamActive(res.hasVideo);
    setHasAudioTrack(res.hasAudio);

    res.stream.getAudioTracks().forEach((track) => {
      track.enabled = !micMuted;
    });

    if (res.hasAudio) {
      micStopRef.current = createMicLevelMonitor(res.stream, (lvl) => {
        if (mountedRef.current) setMicLevel(lvl);
      });
    }

    if (previewTimeoutRef.current !== null) {
      window.clearTimeout(previewTimeoutRef.current);
    }
    previewTimeoutRef.current = window.setTimeout(() => {
      previewTimeoutRef.current = null;
      if (mountedRef.current && previewVideoRef.current && streamRef.current) {
        previewVideoRef.current.srcObject = streamRef.current;
        previewVideoRef.current.play().catch(() => {});
      }
    }, 50);
  };

  const runPreviewAiSetup = async () => {
    if (previewAiLoading) return;
    setPreviewAiLoading(true);
    setPreviewAiError(null);
    try {
      const frame = camActive ? captureLiveVideoFrame(previewVideoRef.current) : null;
      const insight = await fetchLiveAssistantInsight({
        frames: frame ? [frame] : [],
        sessionTitle: title,
        category,
        filterPreset,
        isPkActive: startWithPk,
        hostScore: 0,
        opponentScore: 0,
        viewerCount: 0,
        elapsedSec: 0,
        recentChat: [],
      });
      if (!mountedRef.current) return;
      setPreviewAiInsight(insight);
    } catch (err) {
      if (!mountedRef.current) return;
      setPreviewAiError(err instanceof Error ? err.message : t.aiStudioGenericError);
    } finally {
      if (mountedRef.current) setPreviewAiLoading(false);
    }
  };

  const toggleMic = async () => {
    if (!streamRef.current || !hasAudioTrack) {
      await enableCameraAndMic();
      return;
    }
    const next = !micMuted;
    streamRef.current.getAudioTracks().forEach((track) => {
      track.enabled = !next;
    });
    setMicMuted(next);
    showMessage(next ? t.permMicMuted : t.permMicOn);
  };

  const applyLiveTemplate = (tpl: LiveTemplate) => {
    setSelectedTemplateId(tpl.id);
    setTitle(tpl.suggestedTitle);
    setCategory(tpl.category);
    setGiftGoal(tpl.suggestedGoal);
    setFilterPreset(tpl.filterPreset);
    setMultiGuestEnabled(tpl.stageMode !== 'Solo');
    setStartWithPk(tpl.stageMode === 'PK Battle');
    setLiveModeTab('live');
    setActiveToolDrawer('none');
    showMessage(formatT(t.goLiveTplApplied, { name: tpl.name }));
  };

  const handleGoLive = () => {
    if (!hasCoreToken()) {
      showMessage('Please sign in to go live.');
      window.dispatchEvent(new CustomEvent('AVYRA:navigate', { detail: { name: 'Auth' } }));
      return;
    }
    if (!liveEligibility.eligible) {
      showMessage(liveEligibility.reason);
      return;
    }
    stopPreviewMedia();
    const created = startLiveBroadcast({
      title,
      category,
      giftGoalTarget: giftGoal,
      genreKey: activeTemplate.genreKey || category.toLowerCase(),
      templateId: activeTemplate.id,
      filterPreset,
      maxParticipants: multiGuestEnabled ? 16 : 1,
      pinnedNotice: activeTemplate.bannerText,
      startWithPk,
    });
    if (micMuted) {
      updateLiveRoomSettings(created.id, { hostMicMuted: true });
    }
    onNavigate({ name: 'LiveRoom', sessionId: created.id });
  };

  if (studioWorkspaceActive) {
    return (
      <GamingStudioWorkspace
        initialMode={initialMode || 'gaming'}
        onBack={() => {
          stopPreviewMedia();
          onBack();
        }}
        onNavigate={onNavigate}
      />
    );
  }

  return (
    <div className="h-full w-full bg-black flex flex-col items-center justify-center overflow-hidden">
      <div className="w-full h-full max-w-6xl mx-auto flex flex-col lg:flex-row items-center justify-center lg:gap-8 lg:px-6">
        {/* Full-Bleed Vertical LIVE Studio Preview */}
        <div className="relative w-full max-w-[440px] h-full lg:h-[calc(100%-24px)] bg-[#0A0A0F] lg:rounded-3xl lg:border lg:border-white/15 overflow-hidden shadow-2xl">
          {camActive ? (
            <video
              ref={previewVideoRef}
              muted
              playsInline
              autoPlay
              className={`w-full h-full object-cover ${facingMode === 'user' ? '-scale-x-100' : ''} ${getFilterCssClass(filterPreset)}`}
            />
          ) : (
            <img
              src={coverUrl || getGenreCoverUrl(activeTemplate.genreKey || category.toLowerCase())}
              alt="LIVE Studio Stage"
              referrerPolicy="no-referrer"
              className={`w-full h-full object-cover opacity-80 ${getFilterCssClass(filterPreset)}`}
            />
          )}

          <LiveTemplateOverlay templateId={activeTemplate.id} hideBadge />

          <div className="absolute inset-0 z-[var(--z-scrim)] pointer-events-none bg-gradient-to-b from-black/24 via-transparent to-black/38" />

          {/* Top Bar */}
          <div className="absolute top-0 inset-x-0 z-[var(--z-controls)] flex items-center justify-between px-4 pt-[max(14px,env(safe-area-inset-top))]">
            <button
              type="button"
              onClick={() => {
                stopPreviewMedia();
                onBack();
              }}
              aria-label={t.close}
              className="w-10 h-10 rounded-full feed-glass-pill text-white flex items-center justify-center cursor-pointer"
            >
              <X size={20} />
            </button>

            <LivePulseBadge
              label={startWithPk ? t.goLivePkReady : t.goLiveStudioBadge}
            />

            <span className="w-10 h-10 shrink-0" aria-hidden="true" />
          </div>

          {/* Floating Setup Card + Camera/Mic Permission Controls */}
          <div className="absolute top-[66px] left-3 right-[68px] z-[var(--z-controls)] space-y-2.5">
            <div className="rounded-2xl feed-glass-surface p-3.5 text-white space-y-2.5 shadow-2xl">
              <div className="flex items-center gap-2.5">
                <CreatorAvatar displayName={preferences.myDisplayName} size={36} />
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={t.goLiveStreamTitle}
                  className="flex-1 min-w-0 bg-transparent text-sm font-bold text-white placeholder:text-white/55 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {LIVE_CATEGORIES.filter((c) => c !== 'For You').map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`min-h-[32px] px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      category === cat
                        ? 'bg-[#F23868] text-white shadow'
                        : 'bg-white/10 text-white/75 hover:text-white'
                    }`}
                  >
                    {translateLiveCategory(cat, t)}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between text-[11px] text-white/80 pt-1.5 border-t border-white/10 gap-2">
                <span className="font-mono-num text-[#FFD166] font-bold shrink-0">
                  {t.liveGoal}: {giftGoal.toLocaleString()}
                </span>
                <span
                  className="text-[11px] font-bold truncate"
                  style={{ color: activeTemplate.accentColor }}
                >
                  {activeTemplate.name}
                </span>
              </div>
            </div>

            <LiveEligibilityNotice
              followersCount={preferences.myFollowersCount ?? 4200}
              accountStatus={preferences.accountStatus}
              compact
              className="lg:hidden"
            />

            {!camActive ? (
              <div className="rounded-2xl feed-glass-surface p-3 text-white flex items-center justify-between gap-2.5 shadow-xl">
                <div className="min-w-0">
                  <div className="text-xs font-bold flex items-center gap-1.5">
                    {permDenied ? (
                      <AlertCircle size={14} className="text-[#FFD166] shrink-0" />
                    ) : (
                      <Camera size={14} className="text-[#25F4EE] shrink-0" />
                    )}
                    <span className="truncate">{t.permCamMicTitle}</span>
                  </div>
                  <p className="text-[11px] text-white/70 line-clamp-1 mt-0.5">
                    {permDenied ? t.permDeniedHint : t.liveEnableCamMic}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isRequesting}
                  onClick={() => enableCameraAndMic()}
                  className="shrink-0 min-h-[40px] px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#25F4EE] to-[#0EA5E9] text-[#090612] text-[11px] font-extrabold active:scale-95 transition-transform cursor-pointer disabled:opacity-60"
                >
                  {t.permGrantBtn}
                </button>
              </div>
            ) : (
              <div className="inline-flex items-center gap-3 px-3.5 py-1.5 rounded-full feed-glass-pill text-[11px] text-white feed-text-shadow">
                <span className="inline-flex items-center gap-1.5 text-[#22C55E] font-bold">
                  <span className="w-2 h-2 rounded-full bg-[#22C55E]" />
                  {t.liveCamOn}
                </span>
                {hasAudioTrack && (
                  <span className="inline-flex items-center gap-1.5">
                    {micMuted ? (
                      <MicOff size={12} className="text-[#EF4444]" />
                    ) : (
                      <Mic size={12} className="text-[#25F4EE]" />
                    )}
                    <span className="w-12 h-1.5 rounded-full bg-white/15 overflow-hidden">
                      <span
                        className="block h-full bg-[#25F4EE] transition-all duration-75"
                        style={{ width: `${micMuted ? 0 : Math.max(8, micLevel)}%` }}
                      />
                    </span>
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Right Vertical Creator Tool Rail */}
          <div className="absolute right-2.5 top-[106px] z-[var(--z-controls)] flex flex-col items-center gap-2.5 text-white max-h-[calc(100%-240px)] overflow-y-auto no-scrollbar py-1">
            <button
              type="button"
              onClick={() => (camActive ? stopPreviewMedia() : enableCameraAndMic())}
              className="flex flex-col items-center gap-0.5 cursor-pointer active:scale-90 transition-transform"
            >
              <span
                className={`w-11 h-11 rounded-full border flex items-center justify-center shadow-lg ${
                  camActive
                    ? 'bg-[#22C55E]/25 border-[#22C55E]/70 text-[#22C55E] backdrop-blur-md'
                    : 'feed-glass-pill text-white'
                }`}
              >
                {camActive ? <Video size={18} /> : <VideoOff size={18} />}
              </span>
              <span className="text-[10px] font-bold feed-text-shadow">
                {camActive ? t.liveCamOn : t.liveCamOff}
              </span>
            </button>

            {camActive && (
              <button
                type="button"
                onClick={() =>
                  enableCameraAndMic(facingMode === 'user' ? 'environment' : 'user')
                }
                className="flex flex-col items-center gap-0.5 cursor-pointer active:scale-90 transition-transform"
              >
                <span className="w-11 h-11 rounded-full feed-glass-pill flex items-center justify-center shadow-lg">
                  <SwitchCamera size={18} className="text-[#25F4EE]" />
                </span>
                <span className="text-[10px] font-bold feed-text-shadow">{t.permFlipCam}</span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleMic}
              className="flex flex-col items-center gap-0.5 cursor-pointer active:scale-90 transition-transform"
            >
              <span
                className={`w-11 h-11 rounded-full border flex items-center justify-center shadow-lg ${
                  micMuted
                    ? 'bg-[#EF4444]/20 border-[#EF4444]/50 backdrop-blur-md'
                    : 'feed-glass-pill'
                }`}
              >
                {micMuted || !hasAudioTrack ? (
                  <MicOff size={18} className={micMuted ? 'text-[#EF4444]' : 'text-white/85'} />
                ) : (
                  <Mic size={18} className="text-[#25F4EE]" />
                )}
              </span>
              <span className="text-[10px] font-bold feed-text-shadow">
                {micMuted ? t.permMicMuted : t.permMicOn}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setLiveModeTab('live');
                setActiveToolDrawer(activeToolDrawer === 'templates' ? 'none' : 'templates');
              }}
              className="flex flex-col items-center gap-0.5 cursor-pointer active:scale-90 transition-transform"
            >
              <span className="w-11 h-11 rounded-full feed-glass-pill flex items-center justify-center shadow-lg">
                <LayoutTemplate size={18} className="text-[#25F4EE]" />
              </span>
              <span className="text-[10px] font-bold feed-text-shadow">
                {t.liveBtnTemplates}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                setActiveToolDrawer(activeToolDrawer === 'enhance' ? 'none' : 'enhance')
              }
              className="flex flex-col items-center gap-0.5 cursor-pointer active:scale-90 transition-transform"
            >
              <span className="w-11 h-11 rounded-full feed-glass-pill flex items-center justify-center shadow-lg">
                <Wand2 size={18} className={filterPreset !== 'Original' ? 'text-[#FFD166]' : ''} />
              </span>
              <span className="text-[10px] font-bold feed-text-shadow">{t.liveBtnEnhance}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveToolDrawer(activeToolDrawer === 'goal' ? 'none' : 'goal')}
              className="flex flex-col items-center gap-0.5 cursor-pointer active:scale-90 transition-transform"
            >
              <span className="w-11 h-11 rounded-full feed-glass-pill flex items-center justify-center shadow-lg">
                <Target size={18} className="text-[#FFD166]" />
              </span>
              <span className="text-[10px] font-bold feed-text-shadow">{t.liveGoal}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMultiGuestEnabled((v) => !v);
                showMessage(
                  !multiGuestEnabled
                    ? t.goLiveMultiGuestEnabled
                    : t.goLiveSoloEnabled
                );
              }}
              className="flex flex-col items-center gap-0.5 cursor-pointer active:scale-90 transition-transform"
            >
              <span
                className={`w-11 h-11 rounded-full border flex items-center justify-center shadow-lg ${
                  multiGuestEnabled
                    ? 'bg-[#25F4EE]/15 border-[#25F4EE]/45 backdrop-blur-md'
                    : 'feed-glass-pill'
                }`}
              >
                <Users size={18} className={multiGuestEnabled ? 'text-[#25F4EE]' : ''} />
              </span>
              <span className="text-[10px] font-bold feed-text-shadow">{t.goLiveGuests}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const nextPk = !startWithPk;
                setStartWithPk(nextPk);
                if (nextPk) {
                  setSelectedTemplateId('tpl_pk');
                }
                showMessage(nextPk ? t.goLivePkArmed : t.goLiveStandardMode);
              }}
              className="flex flex-col items-center gap-0.5 cursor-pointer active:scale-90 transition-transform"
            >
              <span
                className={`w-11 h-11 rounded-full border flex items-center justify-center shadow-lg ${
                  startWithPk
                    ? 'bg-[#F23868]/85 border-white/40 text-white backdrop-blur-md'
                    : 'feed-glass-pill text-white'
                }`}
              >
                <Swords size={18} />
              </span>
              <span className="text-[10px] font-bold feed-text-shadow">
                {t.goLivePkMatch}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveToolDrawer(activeToolDrawer === 'setup' ? 'none' : 'setup')}
              className="flex flex-col items-center gap-0.5 cursor-pointer active:scale-90 transition-transform"
            >
              <span
                className={`w-11 h-11 rounded-full border flex items-center justify-center shadow-lg ${
                  activeToolDrawer === 'setup'
                    ? 'bg-[#B388FF]/35 border-[#B388FF] text-white backdrop-blur-md'
                    : 'feed-glass-pill text-white'
                }`}
              >
                <SlidersHorizontal size={18} className="text-[#B388FF]" />
              </span>
              <span className="text-[10px] font-bold feed-text-shadow">{t.liveQualityLabel}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const opening = activeToolDrawer !== 'ai';
                setActiveToolDrawer(opening ? 'ai' : 'none');
                if (opening && !previewAiInsight && !previewAiLoading) {
                  runPreviewAiSetup();
                }
              }}
              className="flex flex-col items-center gap-0.5 cursor-pointer active:scale-90 transition-transform"
            >
              <span
                className={`w-11 h-11 rounded-full border flex items-center justify-center shadow-lg ${
                  activeToolDrawer === 'ai'
                    ? 'bg-[#25F4EE]/30 border-[#25F4EE] text-[#25F4EE] backdrop-blur-md'
                    : 'feed-glass-pill text-white'
                }`}
              >
                <Sparkles size={18} className="text-[#25F4EE]" />
              </span>
              <span className="text-[10px] font-bold feed-text-shadow">AI</span>
            </button>
          </div>

          {/* LIVE Templates Grid Overlay when bottom Template tab or right Templates rail is open */}
          {(liveModeTab === 'template' || activeToolDrawer === 'templates') && (
            <div className="absolute inset-x-4 top-20 bottom-36 z-[var(--z-drawer)] rounded-2xl lg-frosted lg-dark bg-[#101018]/86 border border-white/18 p-4 flex flex-col text-white shadow-2xl overflow-y-auto">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="font-display font-bold text-sm">{t.goLiveTemplate}</h3>
                  <p className="text-[11px] text-white/65">
                    {t.goLiveTemplatesDesc}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setLiveModeTab('live');
                    setActiveToolDrawer('none');
                  }}
                  className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center cursor-pointer"
                >
                  <X size={14} />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {LIVE_TEMPLATES.map((tpl) => {
                  const selected = tpl.id === selectedTemplateId;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => applyLiveTemplate(tpl)}
                      className={`relative aspect-[4/3] rounded-xl overflow-hidden border text-left cursor-pointer group ${
                        selected ? 'border-[#25F4EE] ring-2 ring-[#25F4EE]/40' : 'border-white/15'
                      }`}
                    >
                      <img
                        src={getGenreCoverUrl(tpl.genreKey)}
                        alt={tpl.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/35 to-black/25" />
                      <span
                        className="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase bg-black/70"
                        style={{ color: tpl.accentColor }}
                      >
                        {tpl.stageMode}
                      </span>
                      <div className="absolute bottom-2 inset-x-2">
                        <div className="text-xs font-bold text-white leading-tight">
                          {tpl.name}
                        </div>
                        <div className="text-[10px] text-white/70 line-clamp-1 mt-0.5">
                          {tpl.tagline}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Inline Enhance / Gift Goal / Broadcast Setup / AI Prep Drawer */}
          {(activeToolDrawer === 'enhance' ||
            activeToolDrawer === 'goal' ||
            activeToolDrawer === 'setup' ||
            activeToolDrawer === 'ai') && (
            <div className="absolute inset-x-4 bottom-36 z-[var(--z-drawer)] rounded-2xl lg-frosted lg-dark bg-[#14141C]/86 border border-white/18 p-4 text-white space-y-3 shadow-2xl max-h-[55%] overflow-y-auto">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold flex items-center gap-1.5">
                  {activeToolDrawer === 'enhance'
                    ? t.goLiveBroadcastLook
                    : activeToolDrawer === 'goal'
                      ? t.goLiveGoalTarget
                      : activeToolDrawer === 'ai'
                        ? (
                          <>
                            <Sparkles size={13} className="text-[#25F4EE]" />
                            {t.liveAiSetupTitle}
                          </>
                        )
                        : t.liveReadinessTitle}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveToolDrawer('none')}
                  className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white/80 hover:text-white cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>
              {activeToolDrawer === 'enhance' ? (
                <div className="flex flex-wrap gap-2">
                  {LIVE_FILTER_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setFilterPreset(preset)}
                      className={`min-h-[36px] px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer ${
                        filterPreset === preset
                          ? 'bg-[#F23868] text-white'
                          : 'bg-white/10 text-white/80'
                      }`}
                    >
                      {translateFilterPreset(preset, t)}
                    </button>
                  ))}
                </div>
              ) : activeToolDrawer === 'goal' ? (
                <div className="space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="text-white/70">
                      {t.goLiveTargetCoins}
                    </span>
                    <span className="font-mono-num font-bold text-[#FFD166]">
                      {giftGoal.toLocaleString()} {t.coins}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={500}
                    max={10000}
                    step={500}
                    value={giftGoal}
                    onChange={(e) => setGiftGoal(Number(e.target.value))}
                    className="w-full accent-[#FFD166]"
                  />
                </div>
              ) : activeToolDrawer === 'ai' ? (
                <div className="space-y-2.5 text-xs">
                  <button
                    type="button"
                    disabled={previewAiLoading}
                    onClick={runPreviewAiSetup}
                    className="inline-flex items-center gap-1.5 min-h-[36px] px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#25F4EE] to-[#9B5DE5] text-[#090612] font-extrabold cursor-pointer disabled:opacity-60"
                  >
                    {previewAiLoading ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <RefreshCw size={13} />
                    )}
                    <span>{previewAiLoading ? t.aiAnalyzingLiveBtn : t.liveAiSetupTitle}</span>
                  </button>

                  {previewAiError && (
                    <div className="p-2.5 rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/40 text-[#FF9AA2] flex items-center justify-between gap-2 text-[11px]">
                      <span className="truncate">{previewAiError}</span>
                      <button
                        type="button"
                        onClick={runPreviewAiSetup}
                        className="px-2.5 py-1 rounded-full bg-white/15 text-white font-bold text-[10px] shrink-0 cursor-pointer"
                      >
                        {t.aiRetryBtn}
                      </button>
                    </div>
                  )}

                  {previewAiInsight && (
                    <div className="space-y-2">
                      {previewAiInsight.framingLightingTip && (
                        <div className="p-2.5 rounded-xl bg-black/45 border border-white/10 text-[11px] text-[#FFD166] flex items-start gap-1.5">
                          <Sun size={12} className="shrink-0 mt-0.5" />
                          <span>{previewAiInsight.framingLightingTip}</span>
                        </div>
                      )}

                      {previewAiInsight.suggestedTitles.slice(0, 3).map((suggested) => (
                        <div
                          key={suggested}
                          className="p-2 rounded-xl bg-black/45 border border-white/10 flex items-center justify-between gap-2 text-[11px]"
                        >
                          <span className="truncate text-white/90">&ldquo;{suggested}&rdquo;</span>
                          <button
                            type="button"
                            onClick={() => {
                              setTitle(suggested);
                              showMessage(t.liveRoomStudioUpdated);
                            }}
                            className="px-2.5 py-1 rounded-full bg-[#25F4EE] text-[#090612] font-extrabold text-[10px] shrink-0 cursor-pointer"
                          >
                            {t.liveAiApplyTitleBtn}
                          </button>
                        </div>
                      ))}

                      {previewAiInsight.recommendedFilter &&
                        previewAiInsight.recommendedFilter !== filterPreset && (
                          <button
                            type="button"
                            onClick={() => setFilterPreset(previewAiInsight.recommendedFilter)}
                            className="px-3 py-1.5 rounded-full bg-[#F23868]/25 border border-[#F23868]/50 text-white text-[11px] font-bold cursor-pointer"
                          >
                            âœ¨ {translateFilterPreset(previewAiInsight.recommendedFilter, t)}
                          </button>
                        )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-3 text-xs">
                  <div>
                    <div className="text-[11px] font-bold text-white/75 mb-1.5">
                      {t.liveCoverPickerLabel}
                    </div>
                    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                      {CURATED_PHOTO_PRESETS.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setCoverUrl(p.imageUrl)}
                          className={`w-12 h-12 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer ${
                            coverUrl === p.imageUrl ? 'border-[#25F4EE]' : 'border-white/15'
                          }`}
                        >
                          <img src={p.imageUrl} alt={p.title} className="w-full h-full object-cover" />
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <div className="text-[10px] text-white/65 mb-1">{t.liveQualityLabel}</div>
                      <select
                        value={streamQuality}
                        onChange={(e) => setStreamQuality(e.target.value as '720p' | '1080p' | 'Low-Latency')}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-black/50 border border-white/15 text-xs text-white"
                      >
                        <option value="1080p">1080p HD</option>
                        <option value="720p">720p Balanced</option>
                        <option value="Low-Latency">Low-Latency Preview</option>
                      </select>
                    </div>
                    <div>
                      <div className="text-[10px] text-white/65 mb-1">{t.liveAudienceLabel}</div>
                      <select
                        value={streamAudience}
                        onChange={(e) => setStreamAudience(e.target.value as 'Public' | 'Followers')}
                        className="w-full px-2.5 py-1.5 rounded-xl bg-black/50 border border-white/15 text-xs text-white"
                      >
                        <option value="Public">Public</option>
                        <option value="Followers">Followers</option>
                      </select>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-white/75">{t.liveGridModeLabel}</span>
                    <div className="flex gap-1">
                      {([2, 4, 6, 9, 16] as MultiGuestGridMode[]).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setPreferredMultiGuestGrid(mode)}
                          className={`px-2 py-0.5 rounded-md font-mono-num text-[10px] font-bold cursor-pointer ${
                            preferredMultiGuestGrid === mode
                              ? 'bg-[#25F4EE] text-[#090612]'
                              : 'bg-white/10 text-white/75'
                          }`}
                        >
                          {mode}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Bottom Go LIVE Button + Template | LIVE Tabs */}
          <div className="absolute bottom-0 inset-x-0 z-[var(--z-controls)] pb-[max(18px,env(safe-area-inset-bottom))] pt-4 px-5 flex flex-col items-center gap-3 text-white">
            <button
              type="button"
              disabled={!liveEligibility.eligible}
              onClick={handleGoLive}
              title={!liveEligibility.eligible ? liveEligibility.reason : undefined}
              className="w-full min-h-[48px] py-3.5 rounded-full bg-gradient-to-r from-[#F23868] to-[#FF7B54] text-white font-display font-extrabold text-sm shadow-xl hover:opacity-95 active:scale-[0.99] transition-transform cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {liveEligibility.eligible ? <Radio size={16} /> : <Lock size={16} />}
              <span>
                {!liveEligibility.eligible
                  ? `Requires >1,000 Followers (${(preferences.myFollowersCount ?? 4200).toLocaleString()} / 1,001)`
                  : startWithPk
                    ? t.goLiveLaunchPk
                    : t.goLiveLaunch}
              </span>
            </button>

            <div className="flex items-center gap-8 text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  setLiveModeTab('template');
                  setActiveToolDrawer('none');
                }}
                className={`min-h-[32px] pb-1 border-b-2 transition-colors cursor-pointer ${
                  liveModeTab === 'template'
                    ? 'border-[#25F4EE] text-white'
                    : 'border-transparent text-white/60 hover:text-white'
                }`}
              >
                {t.createTemplateBtn}
              </button>
              <button
                type="button"
                onClick={() => {
                  setLiveModeTab('live');
                  setActiveToolDrawer('none');
                }}
                className={`min-h-[32px] pb-1 border-b-2 inline-flex items-center gap-1 transition-colors cursor-pointer ${
                  liveModeTab === 'live'
                    ? 'border-[#F23868] text-white'
                    : 'border-transparent text-white/60 hover:text-white'
                }`}
              >
                <Radio size={12} className="text-[#F23868]" /> {t.live}
              </button>
            </div>
          </div>
        </div>

        {/* Desktop Companion Checklist Card */}
        <div className="hidden lg:flex flex-col w-80 rounded-3xl lg-dark lg-primary bg-[#14141C]/88 border border-white/15 p-5 text-white space-y-4">
          <div>
            <h2 className="font-display text-lg font-bold">{t.goLiveTitle}</h2>
            <p className="text-xs text-white/65 mt-1">
              {t.goLiveDesktopDesc}
            </p>
          </div>

          <LiveEligibilityNotice
            followersCount={preferences.myFollowersCount ?? 4200}
            accountStatus={preferences.accountStatus}
          />

          {/* Host Readiness Checklist */}
          <div className="p-3 rounded-2xl bg-black/40 border border-white/10 space-y-2">
            <div className="text-[11px] font-bold text-[#25F4EE]">{t.liveReadinessTitle}</div>
            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              {[
                { label: t.onboardingStepPerms, ok: camActive },
                { label: t.liveBtnMic, ok: hasAudioTrack && !micMuted },
                { label: t.goLiveStreamTitle, ok: title.trim().length > 2 },
                { label: t.liveCoverPickerLabel, ok: Boolean(coverUrl) },
              ].map((chk) => (
                <div key={chk.label} className="flex items-center gap-1.5 text-white/80">
                  <CheckCircle2
                    size={12}
                    className={chk.ok ? 'text-[#22C55E] shrink-0' : 'text-white/30 shrink-0'}
                  />
                  <span className="truncate">{chk.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-1.5 border-b border-white/10">
              <span className="text-white/60">{t.goLiveTemplate}</span>
              <span className="font-semibold" style={{ color: activeTemplate.accentColor }}>
                {activeTemplate.name}
              </span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-white/10">
              <span className="text-white/60">{t.liveQualityLabel}</span>
              <span className="font-semibold font-mono-num">{streamQuality}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-white/10">
              <span className="text-white/60">{t.liveAudienceLabel}</span>
              <span className="font-semibold">{streamAudience}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-white/10">
              <span className="text-white/60">{t.liveGoal}</span>
              <span className="font-mono-num font-bold text-[#FFD166]">
                {giftGoal.toLocaleString()} {t.coins}
              </span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-white/10">
              <span className="text-white/60">{t.goLiveStageModeLabel}</span>
              <span className="font-semibold text-[#25F4EE]">
                {startWithPk
                  ? t.goLivePkArenaValue
                  : multiGuestEnabled
                    ? `${t.goLiveMultiGuest} (${preferredMultiGuestGrid})`
                    : t.goLiveSoloStudio}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => (camActive ? stopPreviewMedia() : enableCameraAndMic())}
            className="w-full py-2.5 rounded-full bg-[#25F4EE]/15 border border-[#25F4EE]/40 text-[#25F4EE] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Camera size={13} />{' '}
            {camActive ? t.liveCamOn : t.permGrantBtn}
          </button>
          <button
            type="button"
            onClick={() => {
              setLiveModeTab('template');
              setActiveToolDrawer('templates');
            }}
            className="w-full py-2.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <LayoutTemplate size={14} className="text-[#25F4EE]" />{' '}
            {t.goLiveBrowseTemplates}
          </button>
          <button
            type="button"
            onClick={() => {
              setLiveModeTab('live');
              setActiveToolDrawer('ai');
              runPreviewAiSetup();
            }}
            className="w-full py-2.5 rounded-full bg-gradient-to-r from-[#25F4EE]/20 to-[#9B5DE5]/20 border border-[#25F4EE]/40 text-[#25F4EE] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Sparkles size={14} /> {t.liveAiSetupTitle}
          </button>
          <button
            type="button"
            onClick={() => {
              stopPreviewMedia();
              setStudioWorkspaceActive(true);
            }}
            className="w-full py-2.5 rounded-full bg-gradient-to-r from-[#B388FF]/25 to-[#F23868]/25 border border-[#B388FF]/50 text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Film size={14} className="text-[#25F4EE]" /> Open Gaming &amp; OBS 3-Zone Studio
          </button>
          <div className="p-3 rounded-2xl bg-black/40 border border-white/10 text-[11px] text-white/70 flex items-start gap-2">
            <Sparkles size={14} className="text-[#25F4EE] shrink-0 mt-0.5" />
            <span>{t.goLiveStudioHint}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

