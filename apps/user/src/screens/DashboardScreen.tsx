import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Coins,
  Film,
  Heart,
  LayoutGrid,
  List,
  Loader2,
  RefreshCw,
  TrendingUp,
  User,
  Wallet,
} from 'lucide-react';
import { useAVYRA } from '../context/AVYRAContext';
import { coreApi, hasCoreToken, type CoreDashboard } from '../services/coreApi';
import { DEMO_VIDEO_URL, getGenreCoverUrl } from '../data/seedData';
import type { AppRoute } from '../types/AVYRA';
import {
  AVYRAButton,
  AVYRAIconButton,
  AVYRAPageHeader,
} from '../components/DesignSystem';
import { CreatorAvatar } from '../components/CommonComponents';

const WIDGET_IDS = ['overview', 'stats', 'analytics', 'wallet', 'posts', 'activity'];

const WIDGET_LABELS: Record<string, string> = {
  overview: 'Profile card',
  stats: 'Stats',
  analytics: 'Creator analytics',
  wallet: 'Wallet',
  posts: 'Recent posts',
  activity: 'Activity',
};

const STAT_TONES = [
  'from-[#F23868]/15 to-transparent',
  'from-[#9B5DE5]/15 to-transparent',
  'from-[#25F4EE]/15 to-transparent',
  'from-[#22C55E]/15 to-transparent',
  'from-[#FFD166]/15 to-transparent',
  'from-[#FF7B54]/15 to-transparent',
];

const StatCard: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: string | number;
  tone?: number;
  onClick?: () => void;
}> = ({ icon, label, value, tone = 0, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`relative flex flex-col items-start gap-1.5 overflow-hidden rounded-2xl lg-primary bg-gradient-to-br ${STAT_TONES[tone % STAT_TONES.length]} p-3.5 text-left transition hover:border-[var(--accent)]/60 cursor-pointer min-h-[96px]`}
  >
    <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--bg-tertiary)] border border-[var(--border-color)] text-[#FFD166]">
      {icon}
    </span>
    <span className="font-mono-num text-xl font-extrabold text-[var(--text-primary)]">
      {Number(value).toLocaleString()}
    </span>
    <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
      {label}
    </span>
  </button>
);

export const DashboardScreen: React.FC<{
  onBack: () => void;
  onNavigate: (route: AppRoute) => void;
}> = ({ onBack, onNavigate }) => {
  const { state, preferences, myPublishedPosts, showMessage } = useAVYRA();
  const [data, setData] = useState<CoreDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [customizing, setCustomizing] = useState(false);
  const [hiddenWidgets, setHiddenWidgets] = useState<string[]>([]);

  const localFallbackDashboard = useMemo<CoreDashboard>(() => {
    const totalLikes = myPublishedPosts.reduce((sum, p) => sum + p.likesCount, 0);
    const totalComments = myPublishedPosts.reduce((sum, p) => sum + p.commentsCount, 0);
    const followingCount =
      preferences.serverFollowingCount ??
      state.creators.filter((c) => c.isFollowing && !c.isBlocked).length;
    const followersCount =
      preferences.serverFollowersCount ?? preferences.myFollowersCount ?? 0;

    return {
      user: {
        id: 'local-user',
        displayName: preferences.myDisplayName,
        username: preferences.myUsername,
        email: '',
        bio: preferences.myBio,
        location: preferences.myLocation,
        facebookUrl: preferences.myFacebookUrl ?? '',
        youtubeUrl: preferences.myYoutubeUrl ?? '',
        instagramUrl: '',
        websiteUrl: preferences.myWebsiteUrl ?? '',
        role: 'user',
        followersCount,
        followingCount,
        avatarUrl: preferences.myAvatarUrl ?? null,
        isVerified: false,
        accountStatus: preferences.accountStatus ?? 'active',
        createdAt: new Date().toISOString(),
      },
      summary: {
        followersCount,
        followingCount,
        postsCount: myPublishedPosts.length,
        totalLikes,
        totalComments,
        unreadNotifications: state.notifications.filter((n) => !n.isRead).length,
        wallet: {
          coinBalance: preferences.coinBalance,
          lifetimeEarned: preferences.creatorEarnedCoins,
          lifetimeSpent: preferences.totalSpentCoins,
        },
      },
      recentPosts: myPublishedPosts.slice(0, 8).map((p) => ({
        id: p.id,
        videoUrl: p.videoUri,
        caption: p.caption,
        genreKey: p.genreKey,
        likesCount: p.likesCount,
      })),
      recentNotifications: state.notifications.slice(0, 6).map((n) => ({
        id: n.id,
        read: n.isRead,
        text: `${n.actorName} ${n.message}`,
        type: n.category,
        createdAt: new Date().toISOString(),
        actor: null,
      })),
      dashboardPrefs: {
        layout: 'expanded',
        hiddenWidgets: [],
        widgetOrder: WIDGET_IDS,
      },
    };
  }, [myPublishedPosts, preferences, state.creators, state.notifications]);

  const load = useCallback(async () => {
    if (!hasCoreToken()) {
      setData(localFallbackDashboard);
      setHiddenWidgets([]);
      setError(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const d = await coreApi.dashboard();
      setData(d);
      setHiddenWidgets(d.dashboardPrefs?.hiddenWidgets ?? []);
    } catch {
      setData(localFallbackDashboard);
      setError(null);
    } finally {
      setLoading(false);
    }
  }, [localFallbackDashboard]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleLayout = async () => {
    if (!data) return;
    const next = data.dashboardPrefs?.layout === 'compact' ? 'expanded' : 'compact';
    setData({ ...data, dashboardPrefs: { ...data.dashboardPrefs, layout: next } });
    if (!hasCoreToken()) return;
    try {
      await coreApi.updateDashboardPrefs({ layout: next });
    } catch {
      showMessage('Could not sync layout preference.');
    }
  };

  const toggleWidget = async (id: string) => {
    const next = hiddenWidgets.includes(id)
      ? hiddenWidgets.filter((w) => w !== id)
      : [...hiddenWidgets, id];
    setHiddenWidgets(next);
    setData((d) =>
      d ? { ...d, dashboardPrefs: { ...d.dashboardPrefs, hiddenWidgets: next } } : d
    );
    if (!hasCoreToken()) return;
    try {
      await coreApi.updateDashboardPrefs({
        hiddenWidgets: next,
        layout: data?.dashboardPrefs?.layout,
      });
    } catch {
      showMessage('Saved layout locally.');
    }
  };

  const widgetHidden = (id: string) => (hiddenWidgets.includes(id) ? ' hidden' : '');
  const widgetOrder = () => {
    const saved = (data?.dashboardPrefs?.widgetOrder ?? []).filter((id) =>
      WIDGET_IDS.includes(id)
    );
    return [...saved, ...WIDGET_IDS.filter((id) => !saved.includes(id))];
  };
  const orderOf = (id: string) => {
    const i = widgetOrder().indexOf(id);
    return i === -1 ? 99 : i;
  };
  const widgetHideBtn = (id: string) =>
    customizing ? (
      <button
        type="button"
        onClick={() => void toggleWidget(id)}
        className="min-h-[32px] rounded-full lg-floating px-3 py-1 text-[11px] font-bold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
      >
        Hide
      </button>
    ) : null;

  const u = data?.user;
  const s = data?.summary;
  const isCompact = data?.dashboardPrefs?.layout === 'compact';
  const avgLikes = s && s.postsCount > 0 ? Math.round(s.totalLikes / s.postsCount) : 0;
  const avgComments = s && s.postsCount > 0 ? Math.round(s.totalComments / s.postsCount) : 0;
  const engagementRate =
    s && s.followersCount > 0
      ? ((s.totalLikes + s.totalComments) / s.followersCount) * 100
      : 0;

  return (
    <div className="AVYRA-page-container space-y-5">
      <AVYRAPageHeader
        title="My Dashboard"
        subtitle={hasCoreToken() ? 'Synced creator telemetry' : 'Creator workspace overview'}
        onBack={onBack}
        actions={
          <div className="flex items-center gap-2">
            <AVYRAButton
              size="sm"
              variant={customizing ? 'primary' : 'secondary'}
              onClick={() => setCustomizing((c) => !c)}
            >
              {customizing ? 'Done' : 'Customize'}
            </AVYRAButton>
            <AVYRAIconButton
              size="sm"
              variant="surface"
              onClick={toggleLayout}
              aria-label={isCompact ? 'Switch to expanded layout' : 'Switch to compact layout'}
              title={isCompact ? 'Switch to expanded layout' : 'Switch to compact layout'}
            >
              {isCompact ? <List size={16} /> : <LayoutGrid size={16} />}
            </AVYRAIconButton>
            <AVYRAIconButton
              size="sm"
              variant="surface"
              onClick={() => void load()}
              aria-label="Refresh dashboard"
              title="Refresh dashboard"
            >
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            </AVYRAIconButton>
          </div>
        }
      />

      <div className={`flex flex-col ${isCompact ? 'gap-4' : 'gap-6'}`}>
        {loading && !data && (
          <div className="flex items-center justify-center py-24 text-[var(--text-secondary)]">
            <Loader2 className="mr-2 animate-spin" size={20} /> Loading your dashboard…
          </div>
        )}

        {error && !loading && (
          <div className="rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-6 text-center">
            <p className="text-sm text-[#EF4444] font-medium">{error}</p>
            <AVYRAButton className="mt-3" onClick={() => void load()}>
              Retry
            </AVYRAButton>
          </div>
        )}

        {data && u && s && (
          <>
            {/* Welcome / account overview */}
            <section
              className={`relative overflow-hidden rounded-3xl lg-crystal p-5${widgetHidden('overview')}`}
              style={{ order: orderOf('overview') }}
            >
              <div className="pointer-events-none absolute -top-14 -right-10 h-40 w-40 rounded-full bg-[#25F4EE]/15 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-16 -left-10 h-40 w-40 rounded-full bg-[#F23868]/15 blur-3xl" />
              <div className="relative flex flex-wrap items-center gap-4">
                <div className="rounded-full bg-gradient-to-tr from-[#F23868] via-[#FFD166] to-[#25F4EE] p-[2px] shrink-0">
                  <div className="rounded-full bg-[var(--bg-primary)] p-[3px]">
                    <CreatorAvatar
                      displayName={u.displayName}
                      avatarUrl={u.avatarUrl ?? state.preferences.myAvatarUrl}
                      size={56}
                    />
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display truncate text-xl font-extrabold text-[var(--text-primary)]">
                    {u.displayName}
                  </h2>
                  <p className="truncate text-sm text-[var(--text-secondary)]">@{u.username}</p>
                  {u.bio && (
                    <p className="mt-1 line-clamp-2 text-xs sm:text-sm text-[var(--text-secondary)]">
                      {u.bio}
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5 text-right text-[11px] text-[var(--text-secondary)]">
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-bold ${
                      u.isVerified
                        ? 'bg-[#25F4EE]/15 text-[#25F4EE] border border-[#25F4EE]/30'
                        : 'lg-floating text-[var(--text-secondary)]'
                    }`}
                  >
                    {u.isVerified ? 'Verified' : 'Standard'}
                  </span>
                  <span>Joined {new Date(u.createdAt).toLocaleDateString()}</span>
                </div>
              </div>

              <div className="relative mt-4 grid grid-cols-3 gap-2.5">
                {[
                  { label: 'Followers', value: s.followersCount },
                  { label: 'Following', value: s.followingCount },
                  { label: 'Posts', value: s.postsCount },
                ].map((m) => (
                  <div
                    key={m.label}
                    className="rounded-2xl AVYRA-surface-2 px-3 py-2.5 text-center"
                  >
                    <p className="font-mono-num text-lg font-extrabold text-[var(--text-primary)]">
                      {Number(m.value).toLocaleString()}
                    </p>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                      {m.label}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* Stats grid */}
            <section
              className={`grid gap-3 ${
                isCompact ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'
              }${widgetHidden('stats')}`}
              style={{ order: orderOf('stats') }}
            >
              <StatCard
                tone={0}
                icon={<Film size={17} />}
                label="Posts"
                value={s.postsCount}
                onClick={() => onNavigate({ name: 'Profile' })}
              />
              <StatCard
                tone={1}
                icon={<Heart size={17} />}
                label="Likes"
                value={s.totalLikes}
                onClick={() => onNavigate({ name: 'Profile' })}
              />
              <StatCard
                tone={2}
                icon={<User size={17} />}
                label="Followers"
                value={s.followersCount}
                onClick={() => onNavigate({ name: 'Profile' })}
              />
              <StatCard
                tone={3}
                icon={<TrendingUp size={17} />}
                label="Following"
                value={s.followingCount}
                onClick={() => onNavigate({ name: 'Profile' })}
              />
              <StatCard
                tone={4}
                icon={<Bell size={17} />}
                label="Unread"
                value={s.unreadNotifications}
                onClick={() => onNavigate({ name: 'Notifications' })}
              />
              <StatCard
                tone={5}
                icon={<Coins size={17} />}
                label="Coins"
                value={s.wallet?.coinBalance ?? 0}
                onClick={() => onNavigate({ name: 'Wallet' })}
              />
            </section>

            {/* Creator analytics */}
            <section
              className={`rounded-3xl lg-primary p-5${widgetHidden('analytics')}`}
              style={{ order: orderOf('analytics') }}
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-display flex items-center gap-2 font-bold text-[var(--text-primary)]">
                    <TrendingUp size={18} className="text-[var(--secondary-accent)]" /> Creator analytics
                  </h3>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                    Performance snapshot across published clips
                  </p>
                </div>
                {widgetHideBtn('analytics')}
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-2xl AVYRA-surface-2 p-3">
                  <p className="font-mono-num text-lg font-extrabold text-[var(--text-primary)]">
                    {avgLikes.toLocaleString()}
                  </p>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                    Avg likes / post
                  </p>
                </div>
                <div className="rounded-2xl AVYRA-surface-2 p-3">
                  <p className="font-mono-num text-lg font-extrabold text-[var(--text-primary)]">
                    {avgComments.toLocaleString()}
                  </p>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                    Avg comments / post
                  </p>
                </div>
                <div className="rounded-2xl AVYRA-surface-2 p-3">
                  <p className="font-mono-num text-lg font-extrabold text-[var(--secondary-accent)]">
                    {engagementRate.toFixed(1)}%
                  </p>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                    Engagement rate
                  </p>
                </div>
                <div className="rounded-2xl AVYRA-surface-2 p-3">
                  <p className="font-mono-num text-lg font-extrabold text-[#FFD166]">
                    {s.totalComments.toLocaleString()}
                  </p>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                    Total comments
                  </p>
                </div>
              </div>
            </section>

            {customizing && hiddenWidgets.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-dashed border-[var(--border-color)] p-3">
                <span className="text-xs text-[var(--text-secondary)]">Hidden widgets:</span>
                {hiddenWidgets.map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => void toggleWidget(id)}
                    className="rounded-full lg-floating px-3 py-1 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] cursor-pointer"
                  >
                    {WIDGET_LABELS[id] ?? id} · show
                  </button>
                ))}
              </div>
            )}

            {/* Wallet summary */}
            <section
              className={`rounded-3xl lg-primary p-5${widgetHidden('wallet')}`}
              style={{ order: orderOf('wallet') }}
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="font-display flex items-center gap-2 font-bold text-[var(--text-primary)]">
                  <Wallet size={18} className="text-[var(--accent)]" /> Wallet
                </h3>
                <div className="flex items-center gap-2">
                  {widgetHideBtn('wallet')}
                  <button
                    type="button"
                    onClick={() => onNavigate({ name: 'Wallet' })}
                    className="text-xs font-bold text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    View all →
                  </button>
                </div>
              </div>
              {s.wallet ? (
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-2xl AVYRA-surface-2 py-2.5 px-2">
                    <p className="font-mono-num text-xl font-extrabold text-[var(--accent)]">
                      {s.wallet.coinBalance.toLocaleString()}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">Balance</p>
                  </div>
                  <div className="rounded-2xl AVYRA-surface-2 py-2.5 px-2">
                    <p className="font-mono-num text-xl font-extrabold text-[var(--text-primary)]">
                      {s.wallet.lifetimeEarned.toLocaleString()}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">Earned</p>
                  </div>
                  <div className="rounded-2xl AVYRA-surface-2 py-2.5 px-2">
                    <p className="font-mono-num text-xl font-extrabold text-[var(--text-primary)]">
                      {s.wallet.lifetimeSpent.toLocaleString()}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">Spent</p>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-[var(--text-secondary)]">No wallet activity yet.</p>
              )}
            </section>

            {/* Recent content */}
            <section
              className={`rounded-3xl lg-primary p-5${widgetHidden('posts')}`}
              style={{ order: orderOf('posts') }}
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="font-display flex items-center gap-2 font-bold text-[var(--text-primary)]">
                  <Film size={18} className="text-[var(--accent)]" /> Recent posts
                </h3>
                <div className="flex items-center gap-2">
                  {widgetHideBtn('posts')}
                  <button
                    type="button"
                    onClick={() => onNavigate({ name: 'Profile' })}
                    className="text-xs font-bold text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    Manage →
                  </button>
                </div>
              </div>
              {data.recentPosts.length === 0 ? (
                <p className="text-sm text-[var(--text-secondary)]">
                  You haven&apos;t published anything yet.
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                  {data.recentPosts.map((p: any) => {
                    const hasRealVideo =
                      Boolean(p.videoUrl) &&
                      p.videoUrl !== DEMO_VIDEO_URL &&
                      !String(p.videoUrl).endsWith('/demo_video.mp4');
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => onNavigate({ name: 'VideoDetail', postId: p.id })}
                        className="relative aspect-[9/16] overflow-hidden rounded-2xl border border-[var(--border-color)] bg-black card-3d cursor-pointer"
                      >
                        {hasRealVideo ? (
                          <video
                            src={p.videoUrl}
                            className="h-full w-full object-cover"
                            muted
                            playsInline
                          />
                        ) : (
                          <img
                            src={getGenreCoverUrl(p.genreKey || 'entertainment')}
                            alt={p.caption || 'Creator short'}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        )}
                        <span className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/75 to-transparent pointer-events-none" />
                        <span className="absolute bottom-1.5 left-1.5 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-mono-num font-bold text-white">
                          ♥ {Number(p.likesCount || 0).toLocaleString()}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Recent notifications */}
            <section
              className={`rounded-3xl lg-primary p-5${widgetHidden('activity')}`}
              style={{ order: orderOf('activity') }}
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="font-display flex items-center gap-2 font-bold text-[var(--text-primary)]">
                  <Bell size={18} className="text-[var(--accent)]" /> Recent activity
                </h3>
                <div className="flex items-center gap-2">
                  {widgetHideBtn('activity')}
                  <button
                    type="button"
                    onClick={() => onNavigate({ name: 'Notifications' })}
                    className="text-xs font-bold text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    All →
                  </button>
                </div>
              </div>
              {data.recentNotifications.length === 0 ? (
                <p className="text-sm text-[var(--text-secondary)]">No notifications yet.</p>
              ) : (
                <ul className="space-y-2">
                  {data.recentNotifications.map((n, i) => (
                    <li
                      key={n.id ?? i}
                      className={`flex items-start gap-3 rounded-xl px-2.5 py-2 text-sm ${
                        n.read
                          ? 'text-[var(--text-secondary)]'
                          : 'AVYRA-surface-2 text-[var(--text-primary)] font-medium'
                      }`}
                    >
                      <span
                        className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                          n.read ? 'bg-[var(--border-color)]' : 'bg-[var(--accent)]'
                        }`}
                      />
                      <span className="flex-1 min-w-0">{n.text ?? n.type}</span>
                      {n.createdAt && (
                        <span className="text-xs text-[var(--text-secondary)] shrink-0">
                          {new Date(n.createdAt).toLocaleDateString()}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
};
