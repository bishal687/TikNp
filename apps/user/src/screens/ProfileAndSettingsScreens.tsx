import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Award,
  BarChart3,
  BatteryCharging,
  Bookmark,
  ChevronRight,
  Clapperboard,
  LayoutDashboard,
  Clock,
  Crown,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  Film,
  Globe,
  Heart,
  HelpCircle,
  History,
  Languages,
  ListVideo,
  Lock,
  LogOut,
  PauseCircle,
  Play,
  QrCode,
  Radio,
  Repeat2,
  RotateCcw,
  Scale,
  Send,
  Settings,
  Share2,
  ShieldAlert,
  ShieldBan,
  ShieldCheck,
  Sparkles,
  Swords,
  Trash2,
  Trophy,
  UserCheck,
  UserX,
  Vibrate,
  Volume2,
  Wallet,
  X,
  MonitorPlay,
  Briefcase,
} from 'lucide-react';
import { QrProfileCardModal } from './LegalAndSafetyScreens';
import { AppRoute } from '../types/AVYRA';
import {
  EXPENSE_GIFT_PACKAGES,
  formatCompactCount,
  getGenreCoverUrl,
  MY_USER_ID,
} from '../data/seedData';
import { useAVYRA } from '../context/AVYRAContext';
import { coreApi, hasCoreToken, type CoreSession } from '../services/coreApi';
import { useFrontendGaps } from '../context/FrontendGapsContext';
import {
  CreatorAvatar,
  LivePulseBadge,
  ThemeSelectorRow,
  AVYRAEmptyState,
} from '../components/CommonComponents';
import { CreatorCard } from '../components/creator/CreatorCard';
import {
  ConnectionsBottomSheet,
  HelpGuidelinesDialog,
  ReportBottomSheet,
  SendCoinsBottomSheet,
} from '../components/ModalsAndSheets';
import { ShareSheetModal, ShareTargetPayload } from '../components/ShareSheetModal';
import { CreatorInsightsD3 } from '../components/CreatorInsightsD3';
import { PWAInstallButton } from '../components/PWAComponents';
import { PlaylistsGridSection } from '../components/PlaylistSuite';
import { AVYRAButton, AVYRAIconButton, AVYRAPageHeader, AVYRATabs } from '../components/DesignSystem';
import {
  GiftEligibilityNotice,
  LiveEligibilityNotice,
  MilestoneProgressCard,
  UsageLimitCard,
} from '../components/BusinessRuleCards';
import { triggerHaptic, usePowerEfficiency } from '../services/AVYRAEffects';
import { formatT, translateCategory, useAVYRAI18n } from '../i18n/translations';
import { useI18n } from '../i18n/I18nContext';
import { findLanguageByCode, formatLanguageLabel } from '../i18n/nepalLanguages';

function ensureSafeHttpUrl(url?: string): string | null {
  const clean = url?.trim();
  if (!clean) return null;
  if (/^https?:\/\//i.test(clean)) return clean;
  return `https://${clean}`;
}

export const ProfileScreen: React.FC<{ onNavigate: (route: AppRoute) => void }> = ({
  onNavigate,
}) => {
  const {
    state,
    preferences,
    myPublishedPosts,
    draftPosts,
    savedPosts,
    likedPosts,
    updateProfile,
    deletePost,
    publishOrSavePost,
    showMessage,
  } = useAVYRA();
  const { repostedPostIds, playlists, stories, openStoryViewer } = useFrontendGaps();
  const { t } = useAVYRAI18n();

  const [tab, setTab] = useState<
    'videos' | 'drafts' | 'saved' | 'liked' | 'reposts' | 'playlists' | 'live_history' | 'badges'
  >('videos');
  const [showEditModal, setShowEditModal] = useState(false);
  const [showConnections, setShowConnections] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [shareTarget, setShareTarget] = useState<ShareTargetPayload | null>(null);

  const [editName, setEditName] = useState(preferences.myDisplayName);
  const [editAvatar, setEditAvatar] = useState(preferences.myAvatarUrl ?? '');
  const [editUser, setEditUser] = useState(preferences.myUsername);
  const [editBio, setEditBio] = useState(preferences.myBio);
  const [editLocation, setEditLocation] = useState(preferences.myLocation);
  const [editFacebook, setEditFacebook] = useState(preferences.myFacebookUrl ?? '');
  const [editYoutube, setEditYoutube] = useState(preferences.myYoutubeUrl ?? '');
  const [editWebsite, setEditWebsite] = useState(preferences.myWebsiteUrl ?? '');

  const followingCount = useMemo(
    () => preferences.serverFollowingCount ?? state.creators.filter((c) => c.isFollowing && !c.isBlocked).length,
    [state.creators, preferences.serverFollowingCount]
  );

  const totalLikes = useMemo(
    () => myPublishedPosts.reduce((sum, p) => sum + p.likesCount, 0),
    [myPublishedPosts]
  );

  const repostedPosts = useMemo(
    () => state.posts.filter((p) => !p.isDraft && repostedPostIds.includes(p.id)),
    [state.posts, repostedPostIds]
  );

  const highlightAndArchivedStories = useMemo(
    () => stories.filter((s) => s.isHighlighted || s.isArchived),
    [stories]
  );

  const activePosts =
    tab === 'videos'
      ? myPublishedPosts
      : tab === 'drafts'
        ? draftPosts
        : tab === 'saved'
          ? savedPosts
          : tab === 'liked'
            ? likedPosts
            : tab === 'reposts'
              ? repostedPosts
              : [];

  const openEdit = () => {
    setEditName(preferences.myDisplayName);
    setEditUser(preferences.myUsername);
    setEditBio(preferences.myBio);
    setEditLocation(preferences.myLocation);
    setEditFacebook(preferences.myFacebookUrl ?? '');
    setEditYoutube(preferences.myYoutubeUrl ?? '');
    setEditWebsite(preferences.myWebsiteUrl ?? '');
    setShowEditModal(true);
  };

  return (
    <div className="AVYRA-page-container space-y-6">
      {/* Header Toolbar */}
      <AVYRAPageHeader
        title={`@${preferences.myUsername}`}
        subtitle={`${preferences.myDisplayName} · ${preferences.myLocation}`}
        actions={
          <>
            {preferences.privateAccount && (
              <Lock size={15} className="text-[var(--text-secondary)] shrink-0 mr-1" />
            )}
            <AVYRAButton
              size="sm"
              variant="secondary"
              onClick={() => onNavigate({ name: 'Studio' })}
            >
              <Clapperboard size={14} className="text-[#25F4EE]" /> {t.profileStudio}
            </AVYRAButton>
            <AVYRAButton
              size="sm"
              variant="gold"
              onClick={() => onNavigate({ name: 'Wallet' })}
            >
              <Wallet size={14} />
              <span className="font-mono-num">
                {preferences.hideBalance ? '••••' : preferences.coinBalance.toLocaleString()}
              </span>
            </AVYRAButton>
            <AVYRAButton
              size="sm"
              variant="secondary"
              onClick={() => onNavigate({ name: 'Dashboard' })}
            >
              <LayoutDashboard size={14} className="text-[#FF5CA8]" /> Dashboard
            </AVYRAButton>
            <AVYRAIconButton
              size="sm"
              variant="surface"
              onClick={() => onNavigate({ name: 'Settings' })}
              aria-label={t.settings}
              title={t.settings}
            >
              <Settings size={16} />
            </AVYRAIconButton>
          </>
        }
      />

      {/* Identity Card — 3D Elevation System */}
      <div className="scene-3d">
        <div className="creator-card-3d-hero rounded-3xl overflow-hidden">
          <div
            className="relative h-24 sm:h-28 w-full overflow-hidden"
            style={{
              background:
                'linear-gradient(135deg, rgba(242,56,104,0.26), rgba(155,93,229,0.26), rgba(37,244,238,0.16))',
            }}
          >
            <img
              src={getGenreCoverUrl('travel')}
              alt={preferences.myDisplayName}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover opacity-45"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/15 via-black/30 to-[var(--surface-1)]" />
          </div>

          <div className="px-5 sm:px-7 pb-6 -mt-11 relative z-[var(--z-stage)] flex flex-col items-center text-center space-y-3.5">
            <div className="creator-avatar-plinth-3d">
              <CreatorAvatar displayName={preferences.myDisplayName} size={84} avatarUrl={preferences.myAvatarUrl} />
            </div>
            <div>
              <h2 className="font-display text-xl font-extrabold text-[var(--text-primary)]">
                {preferences.myDisplayName}
              </h2>
              <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                @{preferences.myUsername} · {preferences.myLocation}
              </div>
            </div>
            <p className="text-sm text-[var(--text-secondary)] max-w-md">{preferences.myBio}</p>

            {/* Clickable Social Links */}
            {(preferences.myFacebookUrl || preferences.myYoutubeUrl || preferences.myWebsiteUrl) && (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
                {ensureSafeHttpUrl(preferences.myFacebookUrl) && (
                  <a
                    href={ensureSafeHttpUrl(preferences.myFacebookUrl)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#1877F2]/15 border border-[#1877F2]/35 text-[11px] font-bold text-[#60A5FA] hover:opacity-85"
                  >
                    <Globe size={11} /> {t.socialFacebook} <ExternalLink size={10} />
                  </a>
                )}
                {ensureSafeHttpUrl(preferences.myYoutubeUrl) && (
                  <a
                    href={ensureSafeHttpUrl(preferences.myYoutubeUrl)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EF4444]/15 border border-[#EF4444]/35 text-[11px] font-bold text-[#F87171] hover:opacity-85"
                  >
                    <MonitorPlay size={12} /> {t.socialYouTube} <ExternalLink size={10} />
                  </a>
                )}
                {ensureSafeHttpUrl(preferences.myWebsiteUrl) && (
                  <a
                    href={ensureSafeHttpUrl(preferences.myWebsiteUrl)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#25F4EE]/15 border border-[#25F4EE]/35 text-[11px] font-bold text-[#25F4EE] hover:opacity-85"
                  >
                    <Globe size={11} /> {t.socialWebsite} <ExternalLink size={10} />
                  </a>
                )}
              </div>
            )}

            {/* Quick Stats 3D Stepped Plinth */}
            <div className="creator-plinth-3d w-full max-w-md rounded-2xl grid grid-cols-3 divide-x divide-[var(--border-color)] py-3 px-2">
              <button
                type="button"
                onClick={() => setShowConnections(true)}
                className="text-center cursor-pointer px-2"
              >
                <div className="font-display font-mono-num text-lg font-extrabold text-[var(--text-primary)]">
                  {followingCount}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">{t.following}</div>
              </button>
              <button
                type="button"
                onClick={() => setShowConnections(true)}
                className="text-center cursor-pointer px-2"
              >
                <div className="font-display font-mono-num text-lg font-extrabold text-[var(--accent)]">
                  {formatCompactCount(preferences.serverFollowersCount ?? preferences.myFollowersCount ?? 0)}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">{t.followers}</div>
              </button>
              <div className="text-center px-2">
                <div className="font-display font-mono-num text-lg font-extrabold text-[var(--secondary-accent)]">
                  {formatCompactCount(totalLikes)}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)]">{t.notifCatLikes}</div>
              </div>
            </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={openEdit}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-full lg-floating text-xs font-bold text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
          >
            <Edit3 size={13} /> {t.profileEdit}
          </button>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('button3d', preferences.hapticsEnabled);
              setShareTarget({
                kind: 'profile',
                id: MY_USER_ID,
                title: `${preferences.myDisplayName} (@${preferences.myUsername})`,
                subtitle: preferences.myBio,
                shareUrl: `https://AVYRA.app/@${preferences.myUsername}`,
              });
            }}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-full lg-floating text-xs font-bold text-[var(--text-primary)] hover:border-[#25F4EE] cursor-pointer"
          >
            <Share2 size={13} className="text-[#25F4EE]" /> {t.profileShareProfile}
          </button>
          <button
            type="button"
            onClick={() => setShowQrModal(true)}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded-full lg-floating text-xs font-bold text-[var(--text-primary)] hover:border-[#FFD166] cursor-pointer"
          >
            <QrCode size={13} className="text-[#FFD166]" /> QR Pass
          </button>
        </div>
          </div>
        </div>
      </div>

      {/* Follower Milestone & LIVE Access Standing (distinct from Verified Identity) */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-3 items-stretch">
        <MilestoneProgressCard
          followersCount={preferences.serverFollowersCount ?? preferences.myFollowersCount ?? 0}
          verified={false}
        />
        <LiveEligibilityNotice
          followersCount={preferences.serverFollowersCount ?? preferences.myFollowersCount ?? 0}
          accountStatus={preferences.accountStatus}
        />
      </div>

      {/* Profile Navigation Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar p-1.5 rounded-2xl lg-frosted">
        {[
          { id: 'videos' as const, label: `${t.profilePostsTab} (${myPublishedPosts.length})`, icon: <Film size={13} /> },
          { id: 'drafts' as const, label: `${t.profileDraftsTab} (${draftPosts.length})`, icon: <Edit3 size={13} /> },
          { id: 'saved' as const, label: `${t.profileSavedTab} (${savedPosts.length})`, icon: <Bookmark size={13} /> },
          { id: 'liked' as const, label: `${t.profileLikedTab} (${likedPosts.length})`, icon: <Heart size={13} /> },
          { id: 'reposts' as const, label: `${t.profileTabReposts} (${repostedPosts.length})`, icon: <Repeat2 size={13} /> },
          { id: 'playlists' as const, label: `${t.playlistsTabLabel} (${playlists.length})`, icon: <ListVideo size={13} /> },
          { id: 'live_history' as const, label: t.profileTabLiveHistory, icon: <Radio size={13} /> },
          { id: 'badges' as const, label: t.profileTabBadges, icon: <Trophy size={13} /> },
        ].map((tabItem) => (
          <button
            key={tabItem.id}
            type="button"
            onClick={() => setTab(tabItem.id)}
            className={`min-h-[40px] py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
              tab === tabItem.id
                ? 'bg-gradient-to-r from-[#F23868] to-[#FF3B7F] text-white shadow-[0_0_12px_rgba(242,56,104,0.4)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {tabItem.icon}
            <span>{tabItem.label}</span>
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {tab === 'playlists' ? (
        <PlaylistsGridSection
          username={preferences.myUsername}
          allowCreate
          onNavigate={onNavigate}
        />
      ) : tab === 'live_history' ? (
        <div className="space-y-6">
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Swords size={16} className="text-[#F23868]" />
                <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
                  {t.profileTabLiveHistory} ({state.pkBattleHistory.length})
                </h3>
              </div>
            </div>

            {state.pkBattleHistory.length === 0 ? (
              <AVYRAEmptyState
                title={t.profileTabLiveHistory}
                subtitle={t.profilePostsEmptySub}
                actionLabel={t.live}
                onAction={() => onNavigate({ name: 'LiveFeed' })}
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {state.pkBattleHistory.map((pk) => {
                  const hostWon = pk.winnerSide === 'host';
                  return (
                    <div
                      key={pk.id}
                      className="p-3.5 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[var(--text-primary)] truncate">
                          @{pk.hostUsername} vs @{pk.opponentUsername}
                        </span>
                        <span
                          className={`text-[11px] font-extrabold shrink-0 ${
                            hostWon ? 'text-[#22C55E]' : pk.winnerSide === 'draw' ? 'text-[#FFD166]' : 'text-[#F23868]'
                          }`}
                        >
                          {hostWon ? 'WIN' : pk.winnerSide === 'draw' ? 'DRAW' : 'CHALLENGER'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs font-mono-num text-[var(--text-secondary)]">
                        <span>
                          {pk.hostScore.toLocaleString()} — {pk.opponentScore.toLocaleString()}
                        </span>
                        <span className="text-[#FFD166] font-bold">
                          🪙 {pk.totalCoins.toLocaleString()}
                        </span>
                      </div>
                      <div className="text-[11px] text-[var(--text-secondary)] flex items-center justify-between">
                        <span>Top: @{pk.topContributor}</span>
                        <span>{Math.round(pk.durationSec / 60)}m</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="space-y-3 pt-2 border-t border-[var(--border-color)]">
            <h3 className="font-display text-sm font-bold text-[var(--text-primary)]">
              {t.storiesHighlightsTitle} ({highlightAndArchivedStories.length})
            </h3>
            {highlightAndArchivedStories.length === 0 ? (
              <p className="text-xs text-[var(--text-secondary)]">{t.storiesViewersEmpty}</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {highlightAndArchivedStories.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => openStoryViewer(st.id)}
                    className={`relative aspect-[3/4] rounded-2xl overflow-hidden border border-[var(--border-color)] p-3 flex flex-col justify-between text-left cursor-pointer ${st.gradientClass}`}
                  >
                    <span className="text-[10px] font-bold text-white/90">
                      {st.isHighlighted ? t.storiesHighlighted : t.storiesArchived}
                    </span>
                    <div className="text-white space-y-0.5">
                      <div className="text-xs font-extrabold line-clamp-2">
                        {st.textSticker || st.highlightTitle || `@${st.creatorUsername}`}
                      </div>
                      <div className="text-[10px] text-white/75">{st.createdAtLabel}</div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : tab === 'badges' ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              {
                title: t.profileBadgeEarlyCreator,
                earned: true,
                detail: `${myPublishedPosts.length} shorts published · Nepal Creator`,
                icon: <Award size={18} className="text-[#FFD166]" />,
              },
              {
                title: t.profileBadgePkChallenger,
                earned: state.pkBattleHistory.length > 0,
                detail: `${state.pkBattleHistory.length} PK arena matches logged`,
                icon: <Swords size={18} className="text-[#F23868]" />,
              },
              {
                title: t.profileBadgeAiStudio,
                earned: myPublishedPosts.some((p) => Boolean(p.filterPreset || p.textOverlay)),
                detail: 'Used AI filters, overlays, or bilingual captions',
                icon: <Sparkles size={18} className="text-[#25F4EE]" />,
              },
              {
                title: t.profileBadgeSafeHost,
                earned: !preferences.isGuest,
                detail: 'Verified account safety & creator care active',
                icon: <ShieldCheck size={18} className="text-[#22C55E]" />,
              },
            ].map((badge) => (
              <div
                key={badge.title}
                className="p-4 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] flex items-start gap-3"
              >
                <div className="w-10 h-10 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] flex items-center justify-center shrink-0">
                  {badge.icon}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold text-[var(--text-primary)] truncate">
                      {badge.title}
                    </span>
                    <span
                      className={`text-[11px] font-bold shrink-0 ${
                        badge.earned ? 'text-[#22C55E]' : 'text-[var(--text-secondary)]'
                      }`}
                    >
                      {badge.earned ? '✓ Earned' : 'In Progress'}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">{badge.detail}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onNavigate({ name: 'CreatorMemberships' })}
              className="p-4 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] hover:border-[#FFD166] flex items-center justify-between gap-3 text-left cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Crown size={18} className="text-[#FFD166] shrink-0" />
                <div className="min-w-0">
                  <div className="font-display text-sm font-bold text-[var(--text-primary)] truncate">
                    {t.membershipsTitle}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] truncate">
                    {t.membershipsSub}
                  </div>
                </div>
              </div>
              <ChevronRight size={16} className="text-[var(--text-secondary)] shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate({ name: 'CreatorMarketplace' })}
              className="p-4 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] hover:border-[#25F4EE] flex items-center justify-between gap-3 text-left cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Briefcase size={18} className="text-[#25F4EE] shrink-0" />
                <div className="min-w-0">
                  <div className="font-display text-sm font-bold text-[var(--text-primary)] truncate">
                    {t.marketplaceTitle}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] truncate">
                    {t.marketplaceSub}
                  </div>
                </div>
              </div>
              <ChevronRight size={16} className="text-[var(--text-secondary)] shrink-0" />
            </button>
          </div>
        </div>
      ) : activePosts.length === 0 ? (
        <AVYRAEmptyState
          title={t.profileNoPosts}
          subtitle={tab === 'drafts' ? t.profileDraftsEmptySub : t.profilePostsEmptySub}
          actionLabel={t.profileOpenStudio}
          onAction={() => onNavigate({ name: 'Create' })}
        />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {activePosts.map((post) => (
            <div
              key={post.id}
              className="group relative aspect-[3/4] rounded-2xl overflow-hidden border border-[var(--border-color)] bg-black card-3d"
            >
              <button
                type="button"
                onClick={() => onNavigate({ name: 'VideoDetail', postId: post.id })}
                className="w-full h-full text-left cursor-pointer"
              >
                <img
                  src={getGenreCoverUrl(post.genreKey)}
                  alt={post.caption}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/25" />
                <div className="absolute top-2.5 left-2.5 flex items-center gap-1">
                  <span className="px-2 py-0.5 rounded-full bg-black/60 text-white text-[10px] font-mono-num font-bold flex items-center gap-1">
                    <Play size={10} fill="currentColor" /> {formatCompactCount(post.viewsCount)}
                  </span>
                  {post.isTemporary && (
                    <span className="px-1.5 py-0.5 rounded-full bg-[#FFD166] text-[#090612] text-[9px] font-black inline-flex items-center gap-0.5">
                      <Clock size={9} /> 24h
                    </span>
                  )}
                  {tab === 'reposts' && (
                    <span className="px-1.5 py-0.5 rounded-full bg-[#25F4EE] text-[#090612] text-[9px] font-black inline-flex items-center gap-0.5">
                      <Repeat2 size={9} /> {t.feedRepostedLabel}
                    </span>
                  )}
                </div>
                <div className="absolute bottom-2.5 inset-x-2.5 text-white">
                  <p className="text-xs font-medium line-clamp-2">{post.caption}</p>
                </div>
              </button>

              {(post.creatorId === MY_USER_ID || (preferences.serverUserId && post.creatorId === preferences.serverUserId)) && (
                <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onNavigate({ name: 'Create', editPostId: post.id })}
                    aria-label={t.editVideoBtn}
                    className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-full bg-black/70 border border-white/20 text-white hover:border-[#25F4EE] hover:text-[#25F4EE] text-[10px] font-bold cursor-pointer"
                  >
                    <Edit3 size={11} />
                    <span>{t.editVideoBtn}</span>
                  </button>
                  {post.isDraft && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!hasCoreToken()) {
                          showMessage('Please sign in to publish.');
                          window.dispatchEvent(new CustomEvent('AVYRA:navigate', { detail: { name: 'Auth' } }));
                          return;
                        }
                        publishOrSavePost({
                          caption: post.caption,
                          hashtags: post.hashtags,
                          soundTitle: post.soundTitle,
                          soundArtist: post.soundArtist,
                          genreKey: post.genreKey,
                          visibility: 'Public',
                          durationSec: post.durationSec,
                          videoUri: post.videoUri,
                          filterPreset: post.filterPreset,
                          textOverlay: post.textOverlay,
                          isDraft: false,
                          existingPostId: post.id,
                        })
                      }}
                      className="min-h-[32px] px-2.5 py-1 rounded-full bg-[#22C55E] text-white text-[10px] font-bold cursor-pointer"
                    >
                      {t.profilePublishBtn}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => deletePost(post.id)}
                    aria-label={t.profileDeletePost}
                    className="w-8 h-8 rounded-full bg-black/65 text-white hover:text-[#EF4444] flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Edit Profile Modal */}
      {showEditModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[var(--z-modal-base)] flex items-center justify-center bg-black/65 backdrop-blur-md p-4"
            onClick={() => setShowEditModal(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl lg-frosted p-6 space-y-4 shadow-2xl gift-pop-3d"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-base text-[var(--text-primary)]">
                  {t.profileEdit}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  aria-label={t.close}
                  className="w-8 h-8 rounded-full bg-[var(--bg-tertiary)] flex items-center justify-center cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                    {t.authDisplayName}
                  </label>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                    {t.authUsername}
                  </label>
                  <input
                    type="text"
                    value={editUser}
                    onChange={(e) => setEditUser(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                    {t.profileLocationLabel}
                  </label>
                  <input
                    type="text"
                    value={editLocation}
                    onChange={(e) => setEditLocation(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                    {t.profileBioLabel}
                  </label>
                  <textarea
                    rows={2}
                    value={editBio}
                    onChange={(e) => setEditBio(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                    {t.profileFacebookLabel}
                  </label>
                  <input
                    type="url"
                    value={editFacebook}
                    onChange={(e) => setEditFacebook(e.target.value)}
                    placeholder={t.profileFacebookPlaceholder}
                    className="w-full px-3.5 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                    {t.profileYouTubeLabel}
                  </label>
                  <input
                    type="url"
                    value={editYoutube}
                    onChange={(e) => setEditYoutube(e.target.value)}
                    placeholder={t.profileYoutubePlaceholder}
                    className="w-full px-3.5 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                    {t.profileWebsiteLabel}
                  </label>
                  <input
                    type="url"
                    value={editWebsite}
                    onChange={(e) => setEditWebsite(e.target.value)}
                    placeholder={t.profileWebsitePlaceholder}
                    className="w-full px-3.5 py-2 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-sm"
                  />
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-14 h-14 rounded-full overflow-hidden bg-[var(--bg-tertiary)] border border-[var(--border-color)] flex items-center justify-center shrink-0">
                  {editAvatar ? (
                    <img src={editAvatar} alt="avatar" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-lg font-bold text-[var(--text-secondary)]">
                      {preferences.myDisplayName.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                </div>
                <label className="px-3 py-1.5 rounded-full bg-[var(--bg-tertiary)] border border-[var(--border-color)] text-xs font-bold cursor-pointer hover:border-[var(--accent)]">
                  {t.profileEdit}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      try {
                        const dataBase64 = await new Promise<string>((resolve, reject) => {
                          const r = new FileReader();
                          r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
                          r.onerror = () => reject(r.error);
                          r.readAsDataURL(file);
                        });
                        const res = await coreApi.uploadMedia({
                          filename: `avatar_${Date.now()}.${file.name.split('.').pop() || 'jpg'}`,
                          contentType: file.type || 'image/jpeg',
                          dataBase64,
                        });
                        if (res.url) setEditAvatar(res.url);
                      } catch { /* keep current avatar */ }
                    }}
                  />
                </label>
              </div>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('button3d', preferences.hapticsEnabled);
                  updateProfile(editName, editUser, editBio, editLocation, {
                    facebookUrl: editFacebook,
                    youtubeUrl: editYoutube,
                    websiteUrl: editWebsite,
                  }, editAvatar || null);
                  setShowEditModal(false);
                }}
                className="w-full py-2.5 rounded-full bg-[var(--accent)] text-white text-xs font-bold cursor-pointer btn-3d"
              >
                {t.save}
              </button>
            </div>
          </div>,
          document.body
        )}

      <ConnectionsBottomSheet
        open={showConnections}
        onClose={() => setShowConnections(false)}
        onOpenCreator={(c) => onNavigate({ name: 'UserProfile', creatorId: c.id })}
      />
      <ShareSheetModal target={shareTarget} onClose={() => setShareTarget(null)} />
      <QrProfileCardModal
        open={showQrModal}
        displayName={preferences.myDisplayName}
        username={preferences.myUsername}
        bio={preferences.myBio}
        onClose={() => setShowQrModal(false)}
      />
    </div>
  );
};

export const UserProfileScreen: React.FC<{
  creatorId: string;
  onBack: () => void;
  onNavigate: (route: AppRoute) => void;
}> = ({ creatorId, onBack, onNavigate }) => {
  const {
    state,
    publishedPosts,
    toggleFollow,
    blockCreator,
    unblockCreator,
    openOrCreateConversation,
    sendGiftPackage,
  } = useAVYRA();
  const { t } = useAVYRAI18n();

  const creator = state.creators.find((c) => c.id === creatorId);
  const [showGift, setShowGift] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [profileTab, setProfileTab] = useState<'videos' | 'playlists' | 'gifts'>('videos');

  const creatorGiftStats = useMemo(() => {
    if (!creator) {
      return {
        totalCoins: 0,
        giftCount: 0,
        packages: EXPENSE_GIFT_PACKAGES.filter((p) => p.targetGender === 'male'),
      };
    }
    const sentToCreator = state.giftHistory.filter(
      (g) =>
        g.direction === 'sent' &&
        g.peerUsername.toLowerCase() === creator.username.toLowerCase()
    );
    const totalCoins = sentToCreator.reduce((s, g) => s + g.coinCost, 0);
    const targetGender: 'female' | 'male' = creator.gender === 'female' ? 'female' : 'male';
    const packages = EXPENSE_GIFT_PACKAGES.filter((p) => p.targetGender === targetGender);
    return {
      totalCoins,
      giftCount: sentToCreator.length,
      packages,
    };
  }, [creator, state.giftHistory]);

  if (!creator) {
    return (
      <div className="max-w-xl mx-auto px-4 py-10">
        <AVYRAEmptyState
          title={t.profileCreatorNotFound}
          subtitle={t.profileCreatorNotFoundSub}
          actionLabel={t.back}
          onAction={onBack}
        />
      </div>
    );
  }

  const posts = publishedPosts.filter((p) => p.creatorId === creator.id);
  const liveSession = state.liveSessions.find(
    (s) => s.hostId === creator.id && !s.isScheduled
  );

  return (
    <div className="AVYRA-page-container space-y-5">
      <AVYRAPageHeader
        onBack={onBack}
        title={creator.displayName}
        subtitle={`@${creator.username}`}
        actions={
          <>
            <AVYRAButton
              size="sm"
              variant="secondary"
              onClick={() => setShowReport(true)}
            >
              {t.profileReport}
            </AVYRAButton>
            <AVYRAButton
              size="sm"
              variant="danger"
              onClick={() =>
                creator.isBlocked ? unblockCreator(creator.id) : blockCreator(creator.id)
              }
            >
              <ShieldBan size={13} />{' '}
              {creator.isBlocked ? t.profileUnblock : t.profileBlock}
            </AVYRAButton>
          </>
        }
      />

      <CreatorCard
        creator={creator}
        variant="hero"
        onToggleFollow={toggleFollow}
        onMessage={() => {
          const conv = openOrCreateConversation(creator);
          onNavigate({ name: 'ChatThread', conversationId: conv.id });
        }}
        onSendGift={() => setShowGift(true)}
        socialLinks={
          (creator.facebookUrl || creator.youtubeUrl || creator.websiteUrl) ? (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
              {ensureSafeHttpUrl(creator.facebookUrl) && (
                <a
                  href={ensureSafeHttpUrl(creator.facebookUrl)!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#1877F2]/15 border border-[#1877F2]/35 text-[11px] font-bold text-[#60A5FA]"
                >
                  <Globe size={11} /> {t.socialFacebook} <ExternalLink size={10} />
                </a>
              )}
              {ensureSafeHttpUrl(creator.youtubeUrl) && (
                <a
                  href={ensureSafeHttpUrl(creator.youtubeUrl)!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EF4444]/15 border border-[#EF4444]/35 text-[11px] font-bold text-[#F87171]"
                >
                  <MonitorPlay size={12} /> {t.socialYouTube} <ExternalLink size={10} />
                </a>
              )}
              {ensureSafeHttpUrl(creator.websiteUrl) && (
                <a
                  href={ensureSafeHttpUrl(creator.websiteUrl)!}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#25F4EE]/15 border border-[#25F4EE]/35 text-[11px] font-bold text-[#25F4EE]"
                >
                  <Globe size={11} /> {t.socialWebsite} <ExternalLink size={10} />
                </a>
              )}
            </div>
          ) : undefined
        }
        extraActions={
          <button
            type="button"
            onClick={() => onNavigate({ name: 'CreatorMemberships' })}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-full bg-[var(--surface-2)] border border-[#FFD166]/45 text-[#FFD166] text-xs font-bold whitespace-nowrap cursor-pointer transition-colors hover:border-[#FFD166]"
          >
            <Crown size={13} /> {t.membershipsTitle}
          </button>
        }
        isLiveAction={
          liveSession ? (
            <button
              type="button"
              onClick={() => onNavigate({ name: 'LiveRoom', sessionId: liveSession.id })}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-full bg-[#F23868]/15 border border-[#F23868]/40 text-[#F23868] text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              <LivePulseBadge label={t.feedWatchLive} />
            </button>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-stretch">
        <MilestoneProgressCard
          followersCount={creator.followersCount}
          verified={creator.verified}
        />
        <GiftEligibilityNotice
          surface="short_feed"
          recipientName={creator.displayName}
          recipientFollowersCount={creator.followersCount}
        />
      </div>

      <AVYRATabs
        activeId={profileTab}
        onChange={(id) => setProfileTab(id as 'videos' | 'playlists' | 'gifts')}
        tabs={[
          {
            id: 'videos',
            label: t.profilePostsTab,
            count: posts.length,
            icon: <Film size={13} />,
          },
          {
            id: 'playlists',
            label: t.playlistsTabLabel,
            icon: <ListVideo size={13} />,
          },
          {
            id: 'gifts',
            label: t.gifts,
            count: creatorGiftStats.packages.length,
            icon: <Sparkles size={13} />,
          },
        ]}
      />

      {profileTab === 'videos' && (
        posts.length === 0 ? (
          <AVYRAEmptyState
            title={t.profileNoPosts}
            subtitle={t.profilePostsEmptySub}
          />
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {posts.map((post) => (
              <button
                key={post.id}
                type="button"
                onClick={() => onNavigate({ name: 'VideoDetail', postId: post.id })}
                className="group relative aspect-[3/4] rounded-2xl overflow-hidden border border-[var(--border-color)] bg-black text-left cursor-pointer card-3d"
              >
                <img
                  src={getGenreCoverUrl(post.genreKey)}
                  alt={post.caption}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20" />
                <div className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full bg-black/55 backdrop-blur-sm text-white text-[10px] font-mono-num font-semibold flex items-center gap-1">
                  <Play size={10} fill="currentColor" /> {formatCompactCount(post.viewsCount)}
                </div>
                <div className="absolute bottom-2.5 inset-x-2.5 text-white">
                  <p className="text-xs font-medium line-clamp-2">{post.caption}</p>
                </div>
              </button>
            ))}
          </div>
        )
      )}

      {profileTab === 'playlists' && (
        <PlaylistsGridSection username={creator.username} onNavigate={onNavigate} />
      )}

      {profileTab === 'gifts' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-2">
              <Sparkles size={15} className="text-[#FFD166]" />
              <span className="font-display text-sm font-bold text-[var(--text-primary)]">
                {t.walletPackagesTitle}
              </span>
            </div>
            {creatorGiftStats.giftCount > 0 && (
              <span className="text-xs font-mono-num text-[#FFD166] font-bold">
                {creatorGiftStats.totalCoins.toLocaleString()} 🪙 {t.gifts}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {creatorGiftStats.packages.map((pkg) => (
              <div
                key={pkg.id}
                className="p-4 rounded-2xl lg-crystal flex flex-col justify-between gap-3 card-3d"
              >
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className="text-[10px] font-extrabold uppercase"
                      style={{ color: pkg.accentColor }}
                    >
                      {pkg.expenseBand}
                    </span>
                    <span className="text-[10px] text-[var(--text-secondary)]">
                      {translateCategory(pkg.dominantCategory, t)}
                    </span>
                  </div>
                  <div className="font-display text-sm font-bold text-[var(--text-primary)] mt-1">
                    {pkg.name}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] line-clamp-2 mt-1">
                    {pkg.tagline}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void sendGiftPackage({
                      pkg,
                      recipientName: creator.displayName,
                      recipientUsername: creator.username,
                      recipientGender: creator.gender,
                    })
                  }
                  className="w-full min-h-[40px] py-2 rounded-full bg-gradient-to-r from-[#F23868] to-[#FF3B7F] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer btn-3d"
                >
                  <Send size={12} /> {t.send} · {pkg.totalCoins}🪙
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <SendCoinsBottomSheet
        open={showGift}
        recipientName={creator.displayName}
        recipientUsername={creator.username}
        recipientGender={creator.gender}
        defaultTier="short_feed"
        onClose={() => setShowGift(false)}
        onNavigateWallet={() => onNavigate({ name: 'Wallet' })}
      />
      <ReportBottomSheet
        open={showReport}
        targetLabel={`@${creator.username}`}
        onClose={() => setShowReport(false)}
      />
    </div>
  );
};

export const CreatorStudioScreen: React.FC<{
  onBack: () => void;
  onNavigate: (route: AppRoute) => void;
}> = ({ onBack, onNavigate }) => {
  const { myPublishedPosts, draftPosts, preferences, showMessage } = useAVYRA();
  const { t } = useAVYRAI18n();
  const [range, setRange] = useState<'7d' | '30d' | '90d'>('7d');

  const multiplier = range === '7d' ? 1 : range === '30d' ? 3.8 : 9.6;
  const totalViews = Math.round(
    myPublishedPosts.reduce((s, p) => s + p.viewsCount, 0) * multiplier
  );
  const totalLikes = Math.round(
    myPublishedPosts.reduce((s, p) => s + p.likesCount, 0) * multiplier
  );
  const weeklyBars = [
    { day: t.dayMon, views: Math.round(1850 * multiplier) },
    { day: t.dayTue, views: Math.round(2400 * multiplier) },
    { day: t.dayWed, views: Math.round(3100 * multiplier) },
    { day: t.dayThu, views: Math.round(2780 * multiplier) },
    { day: t.dayFri, views: Math.round(4120 * multiplier) },
    { day: t.daySat, views: Math.round(5400 * multiplier) },
    { day: t.daySun, views: Math.max(Math.round(3800 * multiplier), totalViews % 6500) },
  ];
  const maxVal = Math.max(...weeklyBars.map((b) => b.views));

  const retentionCurve = [
    { stage: '0s Hook', pct: 100 },
    { stage: '3s Hold', pct: 76 },
    { stage: '50% Mid', pct: 54 },
    { stage: 'Completion', pct: 39 },
  ];

  const handleExport = (format: 'csv' | 'json') => {
    const rows = myPublishedPosts.map((p) => ({
      id: p.id,
      caption: p.caption,
      views: p.viewsCount,
      likes: p.likesCount,
      comments: p.commentsCount,
      shares: p.sharesCount,
      saves: p.savesCount,
      genre: p.genreKey,
    }));
    let content = '';
    let mime = 'application/json';
    if (format === 'json') {
      content = JSON.stringify({ range, username: preferences.myUsername, totalViews, totalLikes, videos: rows }, null, 2);
    } else {
      mime = 'text/csv;charset=utf-8;';
      const header = 'id,caption,views,likes,comments,shares,saves,genre';
      const lines = rows.map(
        (r) =>
          `"${r.id}","${r.caption.replace(/"/g, '""')}",${r.views},${r.likes},${r.comments},${r.shares},${r.saves},"${r.genre}"`
      );
      content = [header, ...lines].join('\n');
    }
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `AVYRA-analytics-${range}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
    showMessage(`${format.toUpperCase()} exported (${range})`);
  };

  return (
    <div className="AVYRA-page-container space-y-6">
      <AVYRAPageHeader
        onBack={onBack}
        title={`${t.analyticsTitle} · ${t.studioTitle}`}
        subtitle={`@${preferences.myUsername}`}
        actions={
          <>
            <div className="flex p-1 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-color)]">
              {(['7d', '30d', '90d'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRange(r)}
                  className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-bold uppercase cursor-pointer ${
                    range === r ? 'bg-[#25F4EE] text-[#0B0C10]' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            <AVYRAButton
              size="sm"
              variant="secondary"
              onClick={() => handleExport('csv')}
            >
              <Download size={13} /> {t.analyticsExportCsv}
            </AVYRAButton>
            <AVYRAButton
              size="sm"
              variant="secondary"
              onClick={() => handleExport('json')}
            >
              <Download size={13} /> {t.analyticsExportJson}
            </AVYRAButton>
            <AVYRAButton
              size="sm"
              variant="primary"
              onClick={() => onNavigate({ name: 'Create' })}
            >
              + {t.createShortTitle}
            </AVYRAButton>
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-3 items-stretch">
        <MilestoneProgressCard followersCount={preferences.serverFollowersCount ?? preferences.myFollowersCount ?? 0} />
        <LiveEligibilityNotice
          followersCount={preferences.serverFollowersCount ?? preferences.myFollowersCount ?? 0}
          accountStatus={preferences.accountStatus}
        />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: t.profileTotalViews, value: formatCompactCount(totalViews), icon: <Eye size={16} className="text-[#25F4EE]" /> },
          { label: t.profileTotalLikes, value: formatCompactCount(totalLikes), icon: <Heart size={16} className="text-[#F23868]" /> },
          { label: t.profilePublished, value: String(myPublishedPosts.length), icon: <Film size={16} className="text-[#9B5DE5]" /> },
          { label: t.profileDraftsTab, value: String(draftPosts.length), icon: <Award size={16} className="text-[#FFD166]" /> },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="p-4 rounded-2xl lg-primary"
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs text-[var(--text-secondary)] truncate">{kpi.label}</span>
              {kpi.icon}
            </div>
            <div className="font-display font-mono-num text-xl sm:text-2xl font-extrabold text-[var(--text-primary)] mt-1.5">
              {kpi.value}
            </div>
          </div>
        ))}
      </div>

      {/* Views Bar Chart & Audience Retention */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-4 sm:p-5 rounded-3xl lg-primary space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm sm:text-base font-bold text-[var(--text-primary)] flex items-center gap-2 min-w-0 truncate">
              <BarChart3 size={16} className="text-[#25F4EE] shrink-0" />
              <span className="truncate">{t.profile7DayReach} ({range})</span>
            </h2>
            <span className="text-xs font-mono-num text-[#22C55E] font-bold shrink-0">
              {t.profileReachDelta}
            </span>
          </div>
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2 items-end h-40 pt-4">
            {weeklyBars.map((b) => {
              const hPct = Math.max(12, Math.round((b.views / maxVal) * 100));
              return (
                <div key={b.day} className="flex flex-col items-center gap-1.5 h-full justify-end">
                  <span className="font-mono-num text-[10px] text-[var(--text-secondary)]">
                    {formatCompactCount(b.views)}
                  </span>
                  <div
                    className="w-full max-w-[36px] rounded-t-xl bg-gradient-to-t from-[#F23868] to-[#25F4EE] transition-all"
                    style={{ height: `${hPct}%` }}
                  />
                  <span className="text-[11px] font-semibold text-[var(--text-primary)]">{b.day}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="p-4 sm:p-5 rounded-3xl lg-primary space-y-4">
          <h2 className="font-display text-sm sm:text-base font-bold text-[var(--text-primary)]">
            {t.analyticsRetentionTitle}
          </h2>
          <div className="space-y-3">
            {retentionCurve.map((step) => (
              <div key={step.stage} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[var(--text-primary)]">{step.stage}</span>
                  <span className="font-mono-num font-bold text-[#25F4EE]">{step.pct}%</span>
                </div>
                <div className="h-2 rounded-full bg-[var(--bg-primary)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#25F4EE] to-[#B388FF]"
                    style={{ width: `${step.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Video Performance Breakdown */}
      <div className="p-4 sm:p-5 rounded-3xl lg-primary space-y-3">
        <h2 className="font-display text-sm sm:text-base font-bold text-[var(--text-primary)]">
          {t.analyticsVideoBreakdown}
        </h2>

        {/* Mobile stacked rows */}
        <div className="sm:hidden divide-y divide-[var(--border-color)]">
          {myPublishedPosts.map((post) => (
            <div key={post.id} className="py-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[var(--text-primary)] truncate">
                  {post.caption}
                </div>
                <div className="text-[11px] font-mono-num text-[var(--text-secondary)] mt-0.5">
                  {formatCompactCount(post.viewsCount)} views · {formatCompactCount(post.likesCount)} likes · {post.commentsCount} comments
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate({ name: 'VideoDetail', postId: post.id })}
                className="text-xs text-[#25F4EE] font-bold shrink-0 cursor-pointer min-h-[36px] px-2"
              >
                Open
              </button>
            </div>
          ))}
        </div>

        {/* Desktop table */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[var(--border-color)] text-[var(--text-secondary)]">
                <th className="py-2 pr-3 font-semibold">Video</th>
                <th className="py-2 px-2 font-semibold text-right">Views</th>
                <th className="py-2 px-2 font-semibold text-right">Likes</th>
                <th className="py-2 px-2 font-semibold text-right">Comments</th>
                <th className="py-2 px-2 font-semibold text-right">Shares</th>
                <th className="py-2 pl-2 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {myPublishedPosts.map((post) => (
                <tr
                  key={post.id}
                  className="border-b border-[var(--border-color)]/60 hover:bg-[var(--bg-primary)]/50"
                >
                  <td className="py-2.5 pr-3 max-w-[220px]">
                    <div className="font-semibold text-[var(--text-primary)] truncate">
                      {post.caption}
                    </div>
                  </td>
                  <td className="py-2.5 px-2 text-right font-mono-num">{post.viewsCount.toLocaleString()}</td>
                  <td className="py-2.5 px-2 text-right font-mono-num">{post.likesCount.toLocaleString()}</td>
                  <td className="py-2.5 px-2 text-right font-mono-num">{post.commentsCount.toLocaleString()}</td>
                  <td className="py-2.5 px-2 text-right font-mono-num">{post.sharesCount.toLocaleString()}</td>
                  <td className="py-2.5 pl-2 text-right">
                    <button
                      type="button"
                      onClick={() => onNavigate({ name: 'VideoDetail', postId: post.id })}
                      className="text-[#25F4EE] font-bold hover:underline cursor-pointer"
                    >
                      Open
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Monetization & AI Growth Hubs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => onNavigate({ name: 'CreatorMemberships' })}
          className="p-4 rounded-2xl lg-crystal hover:border-[#FFD166] flex items-center justify-between gap-2 text-left cursor-pointer"
        >
          <div className="min-w-0">
            <div className="font-display text-sm font-bold text-[var(--text-primary)] truncate flex items-center gap-1.5">
              <Crown size={14} className="text-[#FFD166]" /> {t.membershipsTitle}
            </div>
            <div className="text-[11px] text-[var(--text-secondary)] truncate mt-0.5">
              {t.membershipsSub}
            </div>
          </div>
          <ChevronRight size={15} className="shrink-0 text-[var(--text-secondary)]" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate({ name: 'CreatorMarketplace' })}
          className="p-4 rounded-2xl lg-crystal hover:border-[#25F4EE] flex items-center justify-between gap-2 text-left cursor-pointer"
        >
          <div className="min-w-0">
            <div className="font-display text-sm font-bold text-[var(--text-primary)] truncate flex items-center gap-1.5">
              <Briefcase size={14} className="text-[#25F4EE]" /> {t.marketplaceTitle}
            </div>
            <div className="text-[11px] text-[var(--text-secondary)] truncate mt-0.5">
              {t.marketplaceSub}
            </div>
          </div>
          <ChevronRight size={15} className="shrink-0 text-[var(--text-secondary)]" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate({ name: 'AiStudio', initialTab: 'assistant' })}
          className="p-4 rounded-2xl lg-crystal hover:border-[#F23868] flex items-center justify-between gap-2 text-left cursor-pointer"
        >
          <div className="min-w-0">
            <div className="font-display text-sm font-bold text-[var(--text-primary)] truncate flex items-center gap-1.5">
              <Sparkles size={14} className="text-[#F23868]" /> {t.aiStudioTitle}
            </div>
            <div className="text-[11px] text-[var(--text-secondary)] truncate mt-0.5">
              {t.aiAssistantInsightsTitle}
            </div>
          </div>
          <ChevronRight size={15} className="shrink-0 text-[var(--text-secondary)]" />
        </button>
      </div>

      {/* D3 Creator Insights Dashboard */}
      <CreatorInsightsD3 totalViews={totalViews} />
    </div>
  );
};

export const SettingsScreen: React.FC<{
  onBack: () => void;
  onNavigate: (route: AppRoute) => void;
}> = ({ onBack, onNavigate }) => {
  const {
    preferences,
    updatePrivacyAndPrefs,
    signOut,
    resetDemoData,
    deactivateAccountTemporarily,
    reactivateAccount,
    permanentlyDeleteAccount,
    showMessage,
  } = useAVYRA();
  const { t, locale, languageCode, setLanguageCode } = useI18n();
  const [showHelp, setShowHelp] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [clearingMediaCache, setClearingMediaCache] = useState(false);
  const [mediaCacheCount, setMediaCacheCount] = useState<number | null>(null);
  const [deviceSessions, setDeviceSessions] = useState<CoreSession[] | null>(null);
  const isNepaliSelected = languageCode !== 'en';

  useEffect(() => {
    if (!hasCoreToken()) return;
    coreApi.sessions().then((r) => setDeviceSessions(r.sessions)).catch(() => setDeviceSessions([]));
  }, []);

  const revokeDeviceSession = async (id: string) => {
    try {
      await coreApi.revokeSession(id);
      setDeviceSessions((prev) => prev?.filter((s) => s.id !== id) ?? null);
      showMessage('Session revoked.');
    } catch {
      showMessage('Could not revoke that session.');
    }
  };

  useEffect(() => {
    let cancelled = false;
    const inspectMediaCache = async () => {
      if (typeof caches === 'undefined') return;
      try {
        const exists = await caches.has('AVYRA-media-cache');
        if (!exists) {
          if (!cancelled) setMediaCacheCount(0);
          return;
        }
        const cache = await caches.open('AVYRA-media-cache');
        const keys = await cache.keys();
        if (!cancelled) setMediaCacheCount(keys.length);
      } catch {
        // Ignore storage inspection error
      }
    };
    void inspectMediaCache();
    return () => {
      cancelled = true;
    };
  }, []);

  const { isPowerSaving, lowBatteryTriggered, batteryPct, batterySupported } = usePowerEfficiency(
    preferences.powerEfficiencyAuto,
    preferences.powerEfficiencyForced
  );

  const toggleItems: { key: keyof typeof preferences; label: string; desc: string }[] = [
    { key: 'privateAccount', label: t.settingsPrivateAcc, desc: t.settingsPrivateAccShort },
    { key: 'allowComments', label: t.settingsAllowComments, desc: t.settingsAllowCommentsShort },
    { key: 'allowDuets', label: t.settingsAllowDuets, desc: t.settingsAllowDuetsShort },
    { key: 'allowDownloads', label: t.settingsAllowDownloads, desc: t.settingsAllowDownloadsShort },
    { key: 'showActivityStatus', label: t.settingsShowActivity, desc: t.settingsShowActivityShort },
    { key: 'pushLikes', label: t.settingsPushLikes, desc: t.settingsPushLikesShort },
    { key: 'pushComments', label: t.settingsPushComments, desc: t.settingsPushCommentsShort },
    { key: 'pushLive', label: t.settingsPushLive, desc: t.settingsPushLiveDesc },
  ];

  const handleLanguageCodeChange = (nextCode: string) => {
    triggerHaptic('button3d', preferences.hapticsEnabled);
    setLanguageCode(nextCode);
    const chosen = findLanguageByCode(nextCode);
    showMessage(`${formatLanguageLabel(chosen)} · ${chosen.greeting}`);
  };

  const handleClearCachedMedia = async () => {
    if (clearingMediaCache) return;
    triggerHaptic('button3d', preferences.hapticsEnabled);
    if (typeof caches === 'undefined') {
      showMessage(t.settingsMediaCacheUnsupported);
      return;
    }
    setClearingMediaCache(true);
    try {
      const existed = await caches.has('AVYRA-media-cache');
      const deleted = await caches.delete('AVYRA-media-cache');
      setMediaCacheCount(0);
      showMessage(
        existed && deleted ? t.settingsMediaCacheCleared : t.settingsMediaCacheEmpty
      );
    } catch {
      showMessage(t.settingsMediaCacheError);
    } finally {
      setClearingMediaCache(false);
    }
  };

  return (
    <div className="AVYRA-page-container space-y-6">
      <AVYRAPageHeader
        onBack={onBack}
        title={t.settingsTitle}
        subtitle={isNepaliSelected ? 'नेपाली (Nepali)' : 'English'}
      />

      {/* Account Summary Strip */}
      <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl lg-frosted">
        <div className="min-w-0">
          <div className="text-xs font-bold text-[var(--text-primary)]">{t.settingsAccountSection}</div>
          <div className="text-xs text-[var(--text-secondary)] truncate">
            {preferences.accountStatus === 'deactivated_temp'
              ? t.deactivatedBanner
              : preferences.isGuest
                ? t.guestPreview
                : `${t.signedIn}: ${preferences.authEmail || `@${preferences.myUsername}`}`}
          </div>
        </div>
        <UserCheck size={17} className="text-[#25F4EE] shrink-0" />
      </div>

      {/* Screen Time & Wellbeing Guardrail Summary */}
      <UsageLimitCard
        title={t.settingsScreenTimeLabel}
        subtitle={t.settingsScreenTimeSub}
        limitLabel={
          preferences.screenTimeLimitMin > 0
            ? formatT(t.settingsScreenTimeMin, { min: preferences.screenTimeLimitMin })
            : t.settingsScreenTimeOff
        }
        currentValueLabel={
          isPowerSaving ? t.settingsPowerEcoBadge : t.settingsPowerFullBadge
        }
        progressPct={
          preferences.screenTimeLimitMin > 0
            ? Math.min(100, Math.round((25 / preferences.screenTimeLimitMin) * 100))
            : undefined
        }
      />

      {/* Theme Appearance */}
      <section className="space-y-2.5">
        <h2 className="font-display font-bold text-sm text-[var(--text-primary)] px-0.5">
          {t.themeAppearance}
        </h2>
        <ThemeSelectorRow />
      </section>

      {/* Language (Nepali & English Only) */}
      <section className="p-4 sm:p-5 rounded-3xl lg-frosted space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Languages size={17} className="text-[#25F4EE] shrink-0" />
            <h2 className="font-display text-sm sm:text-base font-extrabold text-[var(--text-primary)] truncate">
              {t.settingsLanguageSection}
            </h2>
          </div>
          <span className="font-mono-num text-[11px] font-bold uppercase text-[#FFD166] shrink-0">
            {locale.toUpperCase()}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {[
            { code: 'en' as const, label: 'English', sub: 'English' },
            { code: 'ne' as const, label: 'नेपाली', sub: 'Nepali' },
          ].map((opt) => {
            const active =
              opt.code === 'en' ? languageCode === 'en' : languageCode !== 'en';
            return (
              <button
                key={opt.code}
                type="button"
                aria-pressed={active}
                onClick={() => handleLanguageCodeChange(opt.code)}
                className={`min-h-[48px] px-3.5 py-2.5 rounded-xl border text-left cursor-pointer transition-colors ${
                  active
                    ? 'border-[#25F4EE] bg-[#25F4EE]/12 text-[var(--text-primary)]'
                    : 'border-[var(--border-color)] bg-[var(--bg-primary)]/40 hover:border-[var(--accent)]/60 text-[var(--text-primary)]'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-sm font-extrabold truncate">{opt.label}</span>
                  <span className="font-mono-num text-[10px] font-bold uppercase text-[#FFD166] shrink-0">
                    {opt.code}
                  </span>
                </div>
                <div className="text-[11px] text-[var(--text-secondary)] truncate">{opt.sub}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* App & Offline PWA Install + Cached Media Control */}
      <section className="p-4 sm:p-5 rounded-3xl lg-frosted space-y-3">
        <div>
          <div className="font-display font-bold text-sm text-[var(--text-primary)] flex items-center gap-1.5">
            <Download size={15} className="text-[#25F4EE]" /> {t.settingsPwaTitle}
          </div>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">{t.settingsPwaDesc}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <PWAInstallButton />
          <button
            type="button"
            onClick={handleClearCachedMedia}
            disabled={clearingMediaCache}
            className="inline-flex items-center justify-center gap-2 min-h-[40px] px-4 py-2 rounded-full lg-floating hover:border-[#F23868]/60 text-xs font-bold text-[var(--text-primary)] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <Trash2 size={14} className="text-[#F23868] shrink-0" />
            <span>
              {clearingMediaCache ? t.settingsClearingMediaCache : t.settingsClearMediaCache}
            </span>
          </button>
        </div>
        <div className="text-[11px] text-[var(--text-secondary)] flex items-center gap-2 flex-wrap">
          <span>{t.settingsClearMediaCacheDesc}</span>
          {mediaCacheCount !== null && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num text-[var(--text-primary)] font-semibold">
                {formatT(t.settingsMediaCacheCount, { count: mediaCacheCount })}
              </span>
            </>
          )}
        </div>
      </section>

      {/* Power-Efficiency Mode, Haptics & Spatial Audio — flat divided list */}
      <section className="rounded-3xl lg-frosted overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--border-color)] flex items-center justify-between gap-2">
          <div className="font-display font-bold text-sm text-[var(--text-primary)] flex items-center gap-1.5">
            <BatteryCharging size={16} className="text-[#22C55E]" /> {t.settingsPowerSection}
          </div>
          <span
            className={`text-[11px] font-extrabold font-mono-num ${
              isPowerSaving ? 'text-[#FFD166]' : 'text-[#22C55E]'
            }`}
          >
            {isPowerSaving ? t.settingsPowerEcoBadge : t.settingsPowerFullBadge}
            {batterySupported ? ` · ${batteryPct}%` : ''}
          </span>
        </div>
        {lowBatteryTriggered && (
          <div className="px-4 sm:px-5 pt-2.5 text-[11px] text-[#FFD166]">
            {t.settingsLowBatteryThrottle}
          </div>
        )}

        <div className="divide-y divide-[var(--border-color)] px-4 sm:px-5">
          <label className="flex items-center justify-between gap-3 py-3 cursor-pointer">
            <div className="min-w-0">
              <div className="text-xs font-bold text-[var(--text-primary)]">{t.settingsPowerAuto}</div>
              <div className="text-[11px] text-[var(--text-secondary)]">{t.settingsPowerAutoDesc}</div>
            </div>
            <input
              type="checkbox"
              checked={preferences.powerEfficiencyAuto}
              onChange={(e) => updatePrivacyAndPrefs({ powerEfficiencyAuto: e.target.checked })}
              className="w-4 h-4 accent-[#22C55E] shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-3 py-3 cursor-pointer">
            <div className="min-w-0">
              <div className="text-xs font-bold text-[var(--text-primary)]">{t.settingsPowerManual}</div>
              <div className="text-[11px] text-[var(--text-secondary)]">{t.settingsPowerManualDesc}</div>
            </div>
            <input
              type="checkbox"
              checked={preferences.powerEfficiencyForced}
              onChange={(e) => updatePrivacyAndPrefs({ powerEfficiencyForced: e.target.checked })}
              className="w-4 h-4 accent-[#FFD166] shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-3 py-3 cursor-pointer">
            <div className="flex items-center gap-2 min-w-0">
              <Vibrate size={15} className="text-[#F23868] shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-[var(--text-primary)]">{t.settingsHapticsToggle}</div>
                <div className="text-[11px] text-[var(--text-secondary)]">{t.settingsHapticsDesc}</div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={preferences.hapticsEnabled}
              onChange={(e) => updatePrivacyAndPrefs({ hapticsEnabled: e.target.checked })}
              className="w-4 h-4 accent-[#F23868] shrink-0"
            />
          </label>

          <label className="flex items-center justify-between gap-3 py-3 cursor-pointer">
            <div className="flex items-center gap-2 min-w-0">
              <Volume2 size={15} className="text-[#25F4EE] shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-[var(--text-primary)]">{t.settingsAudioToggle}</div>
                <div className="text-[11px] text-[var(--text-secondary)]">{t.settingsAudioDesc}</div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={preferences.soundEffectsEnabled}
              onChange={(e) => updatePrivacyAndPrefs({ soundEffectsEnabled: e.target.checked })}
              className="w-4 h-4 accent-[#25F4EE] shrink-0"
            />
          </label>
        </div>
      </section>

      {/* Privacy & TikTok Settings Toggles — flat divided list */}
      <section className="rounded-3xl lg-frosted overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--border-color)] font-display font-bold text-sm text-[var(--text-primary)]">
          {t.settingsPrivacySection}
        </div>
        <div className="divide-y divide-[var(--border-color)] px-4 sm:px-5">
          {toggleItems.map((item) => {
            const checked = Boolean(preferences[item.key]);
            return (
              <label key={item.key} className="flex items-center justify-between gap-3 py-3 cursor-pointer">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[var(--text-primary)]">{item.label}</div>
                  <div className="text-[11px] text-[var(--text-secondary)]">{item.desc}</div>
                </div>
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) =>
                    updatePrivacyAndPrefs({ [item.key]: e.target.checked } as Partial<typeof preferences>)
                  }
                  className="w-4 h-4 accent-[#F23868] shrink-0"
                />
              </label>
            );
          })}

          {/* Screen Time Reminder Limit */}
          <div className="flex items-center justify-between gap-3 py-3">
            <div className="flex items-center gap-2 min-w-0">
              <Clock size={15} className="text-[#9B5DE5] shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-[var(--text-primary)]">{t.settingsScreenTimeLabel}</div>
                <div className="text-[11px] text-[var(--text-secondary)]">{t.settingsScreenTimeSub}</div>
              </div>
            </div>
            <select
              value={preferences.screenTimeLimitMin}
              onChange={(e) => updatePrivacyAndPrefs({ screenTimeLimitMin: Number(e.target.value) })}
              className="px-2.5 py-1.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs font-bold shrink-0"
            >
              <option value={0}>{t.settingsScreenTimeOff}</option>
              <option value={30}>{formatT(t.settingsScreenTimeMin, { min: 30 })}</option>
              <option value={60}>{formatT(t.settingsScreenTimeMin, { min: 60 })}</option>
              <option value={90}>{formatT(t.settingsScreenTimeMin, { min: 90 })}</option>
              <option value={120}>{formatT(t.settingsScreenTimeMin, { min: 120 })}</option>
            </select>
          </div>
        </div>
      </section>

      {/* Account Lifecycle: Temporary Deactivate vs Permanent Delete */}
      <section className="p-4 sm:p-5 rounded-3xl lg-frosted border border-[#EF4444]/35 space-y-3">
        <div>
          <div className="font-display font-bold text-sm text-[var(--text-primary)]">
            {t.settingsSafetySection}
          </div>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">{t.settingsSafetySub}</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {preferences.accountStatus === 'deactivated_temp' ? (
            <button
              type="button"
              onClick={() => void reactivateAccount()}
              className="flex items-center justify-center gap-2 min-h-[40px] py-2 rounded-full bg-[#22C55E]/15 border border-[#22C55E]/40 text-xs font-bold text-[#22C55E] cursor-pointer"
            >
              <UserCheck size={14} /> {t.settingsReactivate}
            </button>
          ) : (
            <button
              type="button"
              onClick={deactivateAccountTemporarily}
              className="flex items-center justify-center gap-2 min-h-[40px] py-2 rounded-full bg-[#FFD166]/15 border border-[#FFD166]/40 text-xs font-bold text-[#FFD166] cursor-pointer"
            >
              <PauseCircle size={14} /> {t.settingsDeactivate}
            </button>
          )}
          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(true)}
            className="flex items-center justify-center gap-2 min-h-[40px] py-2 rounded-full bg-[#EF4444]/15 border border-[#EF4444]/40 text-xs font-bold text-[#EF4444] cursor-pointer"
          >
            <Trash2 size={14} /> {t.settingsDeletePerm}
          </button>
        </div>

        {confirmDeleteOpen && (
          <div className="pt-2 border-t border-[#EF4444]/30 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#EF4444]">{t.settingsDeleteConfirmFull}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className="min-h-[34px] px-3.5 py-1.5 rounded-full bg-[var(--bg-primary)] border border-[var(--border-color)] text-xs font-bold cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteOpen(false);
                  permanentlyDeleteAccount();
                  onNavigate({ name: 'Auth' });
                }}
                className="min-h-[34px] px-3.5 py-1.5 rounded-full bg-[#EF4444] text-white text-xs font-extrabold cursor-pointer"
              >
                {t.settingsDeleteForever}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Active Device Sessions */}
      {deviceSessions && deviceSessions.length > 0 && (
        <section className="rounded-3xl lg-primary p-4 space-y-2.5">
          <p className="font-display text-sm font-bold text-[var(--text-primary)]">
            Active sessions
          </p>
          <div className="space-y-2">
            {deviceSessions.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between gap-3 rounded-2xl AVYRA-surface-2 px-3.5 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-[var(--text-primary)]">
                    {s.device}
                    {s.current ? ' · This device' : ''}
                  </p>
                  <p className="text-[var(--text-secondary)]">
                    Last active {new Date(s.lastActiveAt).toLocaleString()}
                  </p>
                </div>
                {!s.current && (
                  <button
                    type="button"
                    onClick={() => void revokeDeviceSession(s.id)}
                    className="shrink-0 min-h-[36px] rounded-xl bg-[#EF4444]/12 border border-[#EF4444]/30 px-3 py-1 text-[11px] font-bold text-[#EF4444] hover:bg-[#EF4444]/20 cursor-pointer"
                  >
                    Revoke
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Safety, Content & Activity Hubs */}
      <section className="rounded-3xl lg-frosted overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--border-color)] font-display font-bold text-sm text-[var(--text-primary)]">
          Content, Safety &amp; Wellbeing
        </div>
        <div className="divide-y divide-[var(--border-color)] px-4 sm:px-5">
          {[
            {
              label: 'Watch History',
              sub: 'Review or clear recently watched videos',
              icon: <History size={16} className="text-[#25F4EE]" />,
              route: { name: 'WatchHistory' } as AppRoute,
            },
            {
              label: 'Digital Wellbeing & Screen Time',
              sub: 'Daily goals, break reminders & quiet mode',
              icon: <Clock size={16} className="text-[#B388FF]" />,
              route: { name: 'DigitalWellbeing' } as AppRoute,
            },
            {
              label: 'Creator Safety & Comment Filters',
              sub: 'Blocked keywords, muted viewers & LIVE moderators',
              icon: <ShieldCheck size={16} className="text-[#22C55E]" />,
              route: { name: 'CreatorSafety' } as AppRoute,
            },
            {
              label: 'Blocked Accounts',
              sub: 'View and unblock restricted creators',
              icon: <UserX size={16} className="text-[#F23868]" />,
              route: { name: 'BlockedAccounts' } as AppRoute,
            },
            {
              label: 'Content Appeals & Warnings',
              sub: 'Sensitive content toggle & moderation appeals',
              icon: <ShieldAlert size={16} className="text-[#FFD166]" />,
              route: { name: 'ContentAppeals' } as AppRoute,
            },
          ].map((row) => (
            <button
              key={row.label}
              type="button"
              onClick={() => onNavigate(row.route)}
              className="w-full min-h-[52px] py-3 flex items-center justify-between gap-3 text-left cursor-pointer hover:opacity-90"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="shrink-0">{row.icon}</div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[var(--text-primary)] truncate">{row.label}</div>
                  <div className="text-[11px] text-[var(--text-secondary)] truncate">{row.sub}</div>
                </div>
              </div>
              <ChevronRight size={16} className="text-[var(--text-secondary)] shrink-0" />
            </button>
          ))}
        </div>
      </section>

      {/* Support, Terms & Legal Policies */}
      <section className="rounded-3xl lg-frosted overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-[var(--border-color)] font-display font-bold text-sm text-[var(--text-primary)]">
          Support, Terms &amp; Privacy
        </div>
        <div className="divide-y divide-[var(--border-color)] px-4 sm:px-5">
          {[
            {
              label: 'Help Center & Report a Problem',
              sub: 'Submit support reports, safety requests & FAQs',
              icon: <HelpCircle size={16} className="text-[#25F4EE]" />,
              route: { name: 'HelpSupport' } as AppRoute,
            },
            {
              label: 'Terms of Service',
              sub: 'Platform rules, content licensing & creator eligibility',
              icon: <Scale size={16} className="text-[#FFD166]" />,
              route: { name: 'LegalDocuments', initialTab: 'terms' } as AppRoute,
            },
            {
              label: 'Privacy Policy',
              sub: 'Data collected, hardware permissions & deletion rights',
              icon: <Lock size={16} className="text-[#22C55E]" />,
              route: { name: 'LegalDocuments', initialTab: 'privacy' } as AppRoute,
            },
            {
              label: 'Community Guidelines & Coin Policy',
              sub: 'Safety standards, gifting splits & payout rules',
              icon: <FileText size={16} className="text-[#F23868]" />,
              route: { name: 'LegalDocuments', initialTab: 'guidelines' } as AppRoute,
            },
          ].map((row) => (
            <button
              key={row.label}
              type="button"
              onClick={() => onNavigate(row.route)}
              className="w-full min-h-[52px] py-3 flex items-center justify-between gap-3 text-left cursor-pointer hover:opacity-90"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="shrink-0">{row.icon}</div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[var(--text-primary)] truncate">{row.label}</div>
                  <div className="text-[11px] text-[var(--text-secondary)] truncate">{row.sub}</div>
                </div>
              </div>
              <ChevronRight size={16} className="text-[var(--text-secondary)] shrink-0" />
            </button>
          ))}
        </div>
      </section>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => setShowHelp(true)}
          className="flex items-center justify-center gap-2 min-h-[44px] py-2.5 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] text-xs font-bold text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
        >
          <HelpCircle size={15} className="text-[#FFD166]" /> {t.settingsGuidelines}
        </button>
        <button
          type="button"
          onClick={resetDemoData}
          className="flex items-center justify-center gap-2 min-h-[44px] py-2.5 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-color)] text-xs font-bold text-[var(--text-primary)] hover:border-[var(--secondary-accent)] cursor-pointer"
        >
          <RotateCcw size={15} /> {t.settingsResetDemo}
        </button>
        <button
          type="button"
          onClick={() => {
            signOut();
            onNavigate({ name: 'Auth' });
          }}
          className="flex items-center justify-center gap-2 min-h-[44px] py-2.5 rounded-2xl bg-[#EF4444]/15 border border-[#EF4444]/40 text-xs font-bold text-[#EF4444] hover:bg-[#EF4444]/22 cursor-pointer"
        >
          <LogOut size={15} /> {t.settingsSignOut}
        </button>
      </div>

      {/* Operational & Infrastructure Access (Isolated from consumer nav) */}
      <div className="pt-2 border-t border-[var(--border-color)] flex flex-wrap items-center justify-between gap-2 text-xs">
        <button
          type="button"
          onClick={() => onNavigate({ name: 'BackendCenter' })}
          className="inline-flex items-center gap-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer py-1"
        >
          <RotateCcw size={12} /> {t.backendTitle}
        </button>
      </div>

      <HelpGuidelinesDialog open={showHelp} onClose={() => setShowHelp(false)} />
    </div>
  );
};

