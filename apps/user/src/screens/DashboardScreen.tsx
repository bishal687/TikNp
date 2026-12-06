import React, { useCallback, useEffect, useState } from 'react';
import {
  Coins, Film, Heart, LayoutGrid, List, Bell, User, Wallet,
  TrendingUp, Loader2, RefreshCw,
} from 'lucide-react';
import { useAVYRA } from '../context/AVYRAContext';
import { coreApi, type CoreDashboard } from '../services/coreApi';
import { hasCoreToken } from '../services/coreApi';
import type { AppRoute } from '../types/AVYRA';
import { AVYRAButton, AVYRAPageHeader } from '../components/DesignSystem';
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
  'from-[#F23868]/25 to-transparent',
  'from-[#9B5DE5]/25 to-transparent',
  'from-[#25F4EE]/20 to-transparent',
  'from-[#22C55E]/20 to-transparent',
  'from-[#FFD166]/20 to-transparent',
  'from-[#FF7B54]/20 to-transparent',
];

const StatCard: React.FC<{
  icon: React.ReactNode;
  label: string;
  value: string | number;
  tone?: number;
  onClick?: () => void;
}> = ({ icon, label, value, tone = 0, onClick }) => (
  <button
    onClick={onClick}
    className={`relative flex flex-col items-start gap-1.5 overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br ${STAT_TONES[tone % STAT_TONES.length]} p-3.5 text-left backdrop-blur transition hover:border-white/25 hover:bg-white/10`}
  >
    <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-white/10 text-[#FFD166]">
      {icon}
    </span>
    <span className="font-mono-num text-xl font-extrabold text-white">{value}</span>
    <span className="text-[11px] font-semibold uppercase tracking-wide text-white/55">{label}</span>
  </button>
);

export const DashboardScreen: React.FC<{ onBack: () => void; onNavigate: (route: AppRoute) => void }> = ({
  onBack, onNavigate,
}) => {
  const { state, showMessage } = useAVYRA();
  const [data, setData] = useState<CoreDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [customizing, setCustomizing] = useState(false);
  const [hiddenWidgets, setHiddenWidgets] = useState<string[]>([]);

  const load = useCallback(async () => {
    if (!hasCoreToken()) {
      setError('Please sign in to view your dashboard.');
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
      setError('Could not load dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleLayout = async () => {
    if (!data) return;
    const next = data.dashboardPrefs?.layout === 'compact' ? 'expanded' : 'compact';
    try {
      await coreApi.updateDashboardPrefs({ layout: next });
      setData({ ...data, dashboardPrefs: { ...data.dashboardPrefs, layout: next } });
    } catch {
      showMessage('Could not save layout preference.');
    }
  };

  const toggleWidget = async (id: string) => {
    const next = hiddenWidgets.includes(id)
      ? hiddenWidgets.filter((w) => w !== id)
      : [...hiddenWidgets, id];
    setHiddenWidgets(next);
    try {
      await coreApi.updateDashboardPrefs({
        hiddenWidgets: next,
        layout: data?.dashboardPrefs?.layout,
      });
      setData((d) => (d ? { ...d, dashboardPrefs: { ...d.dashboardPrefs, hiddenWidgets: next } } : d));
    } catch {
      setHiddenWidgets(hiddenWidgets);
      showMessage('Could not save dashboard layout.');
    }
  };

  const widgetHidden = (id: string) => (hiddenWidgets.includes(id) ? ' hidden' : '');
  const widgetOrder = () => {
    const saved = (data?.dashboardPrefs?.widgetOrder ?? []).filter((id) => WIDGET_IDS.includes(id));
    return [...saved, ...WIDGET_IDS.filter((id) => !saved.includes(id))];
  };
  const orderOf = (id: string) => {
    const i = widgetOrder().indexOf(id);
    return i === -1 ? 99 : i;
  };
  const widgetHideBtn = (id: string) =>
    customizing ? (
      <button
        onClick={() => void toggleWidget(id)}
        className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-white/70 hover:bg-white/20"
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
    <div className="min-h-screen bg-AVYRA-bg text-white">
      <AVYRAPageHeader
        title="My Dashboard"
        onBack={onBack}
        actions={
          <div className="flex items-center gap-2">
            <button
              onClick={() => setCustomizing((c) => !c)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium ${customizing ? 'bg-AVYRA-accent text-black' : 'bg-white/10 text-white/80 hover:bg-white/20'}`}
            >
              {customizing ? 'Done' : 'Customize'}
            </button>
            <button
              onClick={toggleLayout}
              title={isCompact ? 'Switch to expanded layout' : 'Switch to compact layout'}
              className="rounded-full p-2 hover:bg-white/10"
            >
              {isCompact ? <List size={18} /> : <LayoutGrid size={18} />}
            </button>
            <button onClick={() => void load()} className="rounded-full p-2 hover:bg-white/10">
              <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>
        }
      />

      <div className={`mx-auto flex max-w-5xl flex-col px-4 pb-24 ${isCompact ? 'gap-4' : 'gap-6'}`}>
        {loading && !data && (
          <div className="flex items-center justify-center py-24 text-white/60">
            <Loader2 className="mr-2 animate-spin" size={20} /> Loading your dashboardâ€¦
          </div>
        )}

        {error && !loading && (
          <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-center">
            <p className="text-sm text-red-300">{error}</p>
            {hasCoreToken() && (
              <AVYRAButton className="mt-3" onClick={() => void load()}>Retry</AVYRAButton>
            )}
          </div>
        )}

        {data && u && s && (
          <>
            {/* A. Welcome / account overview */}
            <section
              className={`relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-[#F23868]/25 via-[#9B5DE5]/15 to-[#25F4EE]/10 p-5${widgetHidden('overview')}`}
              style={{ order: orderOf('overview') }}
            >
              <div className="pointer-events-none absolute -top-14 -right-10 h-40 w-40 rounded-full bg-[#25F4EE]/15 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-16 -left-10 h-40 w-40 rounded-full bg-[#F23868]/20 blur-3xl" />
              <div className="relative flex items-center gap-4">
                <div className="rounded-full bg-gradient-to-tr from-[#F23868] via-[#FFD166] to-[#25F4EE] p-[2px]">
                  <div className="rounded-full bg-[var(--bg-primary)] p-[3px]">
                    <CreatorAvatar
                      displayName={u.displayName}
                      avatarUrl={u.avatarUrl ?? state.preferences.myAvatarUrl}
                      size={56}
                    />
                  </div>
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-xl font-extrabold">{u.displayName}</h2>
                  <p className="truncate text-sm text-white/60">@{u.username}</p>
                  {u.bio && <p className="mt-1 line-clamp-2 text-sm text-white/70">{u.bio}</p>}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5 text-right text-[11px] text-white/60">
                  <span
                    className={`rounded-full px-2 py-0.5 font-bold ${
                      u.isVerified
                        ? 'bg-[#25F4EE]/15 text-[#25F4EE]'
                        : 'bg-white/10 text-white/70'
                    }`}
                  >
                    {u.isVerified ? 'Verified' : 'Standard'}
                  </span>
                  <span>Joined {new Date(u.createdAt).toLocaleDateString()}</span>
                </div>
              </div>
              <div className="relative mt-4 grid grid-cols-3 gap-2">
                {[
                  { label: 'Followers', value: s.followersCount },
                  { label: 'Following', value: s.followingCount },
                  { label: 'Posts', value: s.postsCount },
                ].map((m) => (
                  <div
                    key={m.label}
                    className="rounded-2xl border border-white/10 bg-black/25 px-3 py-2 text-center"
                  >
                    <p className="font-mono-num text-lg font-extrabold text-white">
                      {Number(m.value).toLocaleString()}
                    </p>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-white/50">
                      {m.label}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* Stats grid */}
            <section
              className={`grid gap-3 ${isCompact ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'}${widgetHidden('stats')}`}
              style={{ order: orderOf('stats') }}
            >
              <StatCard tone={0} icon={<Film size={17} />} label="Posts" value={s.postsCount} onClick={() => onNavigate({ name: 'Profile' })} />
              <StatCard tone={1} icon={<Heart size={17} />} label="Likes" value={s.totalLikes} onClick={() => onNavigate({ name: 'Profile' })} />
              <StatCard tone={2} icon={<User size={17} />} label="Followers" value={s.followersCount} onClick={() => onNavigate({ name: 'Profile' })} />
              <StatCard tone={3} icon={<TrendingUp size={17} />} label="Following" value={s.followingCount} onClick={() => onNavigate({ name: 'Profile' })} />
              <StatCard tone={4} icon={<Bell size={17} />} label="Unread" value={s.unreadNotifications} onClick={() => onNavigate({ name: 'Notifications' })} />
              <StatCard tone={5} icon={<Coins size={17} />} label="Coins" value={s.wallet?.coinBalance ?? 0} onClick={() => onNavigate({ name: 'Wallet' })} />
            </section>

            {/* Creator analytics */}
            <section
              className={`rounded-3xl border border-white/10 bg-white/5 p-5${widgetHidden('analytics')}`}
              style={{ order: orderOf('analytics') }}
            >
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="flex items-center gap-2 font-semibold">
                    <TrendingUp size={18} className="text-[#25F4EE]" /> Creator analytics
                  </h3>
                  <p className="mt-0.5 text-[11px] text-white/45">
                    Live from your account Â· updates with every sync
                  </p>
                </div>
                {widgetHideBtn('analytics')}
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-2xl border border-white/10 bg-black/25 p-3">
                  <p className="font-mono-num text-lg font-extrabold text-white">{avgLikes.toLocaleString()}</p>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-white/50">Avg likes / post</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/25 p-3">
                  <p className="font-mono-num text-lg font-extrabold text-white">{avgComments.toLocaleString()}</p>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-white/50">Avg comments / post</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/25 p-3">
                  <p className="font-mono-num text-lg font-extrabold text-[#25F4EE]">
                    {engagementRate.toFixed(1)}%
                  </p>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-white/50">Engagement rate</p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/25 p-3">
                  <p className="font-mono-num text-lg font-extrabold text-[#FFD166]">
                    {s.totalComments.toLocaleString()}
                  </p>
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-white/50">Total comments</p>
                </div>
              </div>
            </section>

            {customizing && hiddenWidgets.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-dashed border-white/15 p-3">
                <span className="text-xs text-white/50">Hidden widgets:</span>
                {hiddenWidgets.map((id) => (
                  <button
                    key={id}
                    onClick={() => void toggleWidget(id)}
                    className="rounded-full bg-white/10 px-2.5 py-1 text-xs text-white/80 hover:bg-white/20"
                  >
                    {WIDGET_LABELS[id] ?? id} Â· show
                  </button>
                ))}
              </div>
            )}

            {/* E. Wallet summary */}
            <section className={`rounded-3xl border border-white/10 bg-white/5 p-5${widgetHidden('wallet')}`} style={{ order: orderOf('wallet') }}>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="flex items-center gap-2 font-semibold"><Wallet size={18} className="text-AVYRA-accent" /> Wallet</h3>
                <div className="flex items-center gap-2">
                  {widgetHideBtn('wallet')}
                  <button onClick={() => onNavigate({ name: 'Wallet' })} className="text-xs text-AVYRA-accent">View all â†’</button>
                </div>
              </div>
              {s.wallet ? (
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div><p className="text-xl font-bold text-AVYRA-accent">{s.wallet.coinBalance}</p><p className="text-xs text-white/50">Balance</p></div>
                  <div><p className="text-xl font-bold">{s.wallet.lifetimeEarned}</p><p className="text-xs text-white/50">Earned</p></div>
                  <div><p className="text-xl font-bold">{s.wallet.lifetimeSpent}</p><p className="text-xs text-white/50">Spent</p></div>
                </div>
              ) : (
                <p className="text-sm text-white/50">No wallet activity yet.</p>
              )}
            </section>

            {/* C. Recent content */}
            <section className={`rounded-3xl border border-white/10 bg-white/5 p-5${widgetHidden('posts')}`} style={{ order: orderOf('posts') }}>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="flex items-center gap-2 font-semibold"><Film size={18} className="text-AVYRA-accent" /> Recent posts</h3>
                <div className="flex items-center gap-2">
                  {widgetHideBtn('posts')}
                  <button onClick={() => onNavigate({ name: 'Profile' })} className="text-xs text-AVYRA-accent">Manage â†’</button>
                </div>
              </div>
              {data.recentPosts.length === 0 ? (
                <p className="text-sm text-white/50">You haven't published anything yet.</p>
              ) : (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {data.recentPosts.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => onNavigate({ name: 'VideoDetail', postId: p.id })}
                      className="relative aspect-[9/16] overflow-hidden rounded-xl bg-white/5"
                    >
                      {p.videoUrl ? (
                        <video src={p.videoUrl} className="h-full w-full object-cover" muted playsInline />
                      ) : (
                        <div className="flex h-full items-center justify-center text-white/30"><Film size={20} /></div>
                      )}
                      <span className="absolute bottom-1 left-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px]">{p.likesCount} likes</span>
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* G. Recent notifications */}
            <section className={`rounded-3xl border border-white/10 bg-white/5 p-5${widgetHidden('activity')}`} style={{ order: orderOf('activity') }}>
              <div className="mb-3 flex items-center justify-between">
                <h3 className="flex items-center gap-2 font-semibold"><Bell size={18} className="text-AVYRA-accent" /> Recent activity</h3>
                <div className="flex items-center gap-2">
                  {widgetHideBtn('activity')}
                  <button onClick={() => onNavigate({ name: 'Notifications' })} className="text-xs text-AVYRA-accent">All â†’</button>
                </div>
              </div>
              {data.recentNotifications.length === 0 ? (
                <p className="text-sm text-white/50">No notifications yet.</p>
              ) : (
                <ul className="space-y-2">
                  {data.recentNotifications.map((n, i) => (
                    <li key={n.id ?? i} className={`flex items-start gap-3 rounded-xl p-2 text-sm ${n.read ? 'text-white/50' : 'text-white'}`}>
                      <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${n.read ? 'bg-white/20' : 'bg-AVYRA-accent'}`} />
                      <span className="flex-1">{n.text ?? n.type}</span>
                      {n.createdAt && <span className="text-xs text-white/40">{new Date(n.createdAt).toLocaleDateString()}</span>}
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

