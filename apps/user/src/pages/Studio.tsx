import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import clsx from 'clsx'
import { useAuth } from '../contexts/AuthContext'
import { api } from '../services/api'
import { Button, EmptyState } from '../components/ui'
import { PageHero } from '../components/PageArt'
import {
  FormUsersIcon, LikeIcon, CommentIcon, ShareIcon, FormEyeIcon, WalletIcon, BackIcon,
  TrendingIcon, CoinsIcon, FormVideoIcon, BarChartIcon,
} from '../components/icons'

type Section = 'Overview' | 'Analytics' | 'Content' | 'Audience' | 'Monetization'

type Metric = { label: string; value: string; change: string; icon: React.ReactNode; positive: boolean }
type ContentItem = { id: string; thumb: string; caption: string; date: string; views: number; likes: number; comments: number; shares: number; status: string }

const panel3d = 'border border-[var(--ds-border)] bg-[var(--ds-gradient-card)] shadow-[var(--ds-card-depth-rest),var(--ds-highlight-medium)]'
const panelHover = 'transition-all duration-[var(--ds-motion-base)] ease-out hover:-translate-y-[1px] hover:shadow-[var(--ds-card-depth-hover),var(--ds-highlight-medium)] hover:border-[var(--ds-border-hover)]'

const demoOverviewMetrics: Metric[] = [
  { label: 'Total views', value: '124.5K', change: 'Demo data', icon: <FormEyeIcon size={16} />, positive: true },
  { label: 'Followers', value: '12.4K', change: 'Demo data', icon: <FormUsersIcon size={16} />, positive: true },
  { label: 'Likes', value: '32.1K', change: 'Demo data', icon: <LikeIcon size={16} />, positive: true },
  { label: 'Comments', value: '4.2K', change: 'Demo data', icon: <CommentIcon size={16} />, positive: true },
  { label: 'Shares', value: '1.8K', change: 'Demo data', icon: <ShareIcon size={16} />, positive: true },
  { label: 'Earnings', value: 'NPR 12.5K', change: 'Demo data', icon: <WalletIcon size={16} />, positive: true },
]

const demoTrendData = [40, 55, 48, 70, 62, 80, 75, 90, 85, 95, 88, 100]
const demoFollowerData = [10, 12, 15, 18, 22, 25, 30, 35, 40, 45, 50, 55]

function MetricCard({ metric }: { metric: Metric }) {
  return (
    <div className={clsx('rounded-[var(--ds-radius-xl)] p-4', panel3d, panelHover)}>
      <div className="flex items-center gap-2 tn-body-sm text-[var(--ds-text-muted)]">
        <span className="flex h-8 w-8 items-center justify-center rounded-[var(--ds-radius-md)] bg-[var(--ds-accent-muted)] text-[var(--ds-accent)] border border-[color-mix(in_srgb,var(--ds-accent)_14%,transparent)] shadow-[var(--ds-elevation-1)]">{metric.icon}</span>
        <span className="truncate">{metric.label}</span>
      </div>
      <div className="mt-3 tn-h3 font-bold tn-nums text-[var(--ds-text-primary)]">{metric.value}</div>
      <div className={clsx('mt-1 tn-caption', metric.positive ? 'text-[var(--ds-success)]' : 'text-[var(--ds-text-muted)]')}>{metric.change}</div>
    </div>
  )
}

function SectionPanel({ title, icon, action, children, className = '' }: { title: string; icon?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={clsx('rounded-[var(--ds-radius-2xl)] p-5 sm:p-3 md:p-4 lg:p-6', panel3d, className)}>
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div className="flex items-center gap-3 min-w-0">
          {icon && <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--ds-radius-lg)] bg-[var(--ds-accent-muted)] text-[var(--ds-accent)] border border-[color-mix(in_srgb,var(--ds-accent)_16%,transparent)] shadow-[var(--ds-elevation-1)]">{icon}</div>}
          <h2 className="text-base md:text-lg font-semibold text-[var(--ds-text-primary)] truncate">{title}</h2>
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

function Bars({ data, colorVar, max }: { data: number[]; colorVar: string; max?: number }) {
  const m = max ?? Math.max(...data, 1)
  return (
    <div className="flex items-end gap-1.5 h-40" aria-hidden="true">
      {data.map((v, i) => (
        <div key={i} className="flex-1 rounded-t-[6px] border border-[color-mix(in_srgb,var(--ds-border)_70%,transparent)] shadow-[inset_0_1px_0_var(--ds-highlight-subtle)] transition-all duration-[var(--ds-motion-base)] hover:opacity-90" style={{ height: `${Math.max(6, (v / m) * 100)}%`, background: `linear-gradient(180deg, color-mix(in srgb, var(${colorVar}) 72%, white 8%), color-mix(in srgb, var(${colorVar}) 38%, transparent))` }} />
      ))}
    </div>
  )
}

export default function Studio() {
  const navigate = useNavigate()
  const { isAuthenticated, isLoading: authLoading } = useAuth()
  const [tab, setTab] = useState<Section>('Overview')
  const [period, setPeriod] = useState<'7d' | '30d' | '90d'>('30d')

  const [overviewMetrics, setOverviewMetrics] = useState<Metric[]>(demoOverviewMetrics)
  const [trendData] = useState<number[]>(demoTrendData)
  const [followerData] = useState<number[]>(demoFollowerData)
  const [contentItems] = useState<ContentItem[]>([])
  const [earningsSummary, setEarningsSummary] = useState<{ total: number; available: number; pending: number; withdrawn: number } | null>(null)

  useEffect(() => {
    if (authLoading || !isAuthenticated) return
    async function loadStats() {
      try {
        const [earningsRes] = await Promise.allSettled([
          api.get<{ data: { totalEarnings: number; availableEarnings: number; pendingEarnings: number; withdrawnEarnings: number } }>('/creator/earnings/summary'),
        ])
        if (earningsRes.status === 'fulfilled') {
          const e = earningsRes.value?.data as Record<string, unknown> | undefined
          const total = Number(e?.totalEarnings ?? 0)
          const available = Number(e?.availableEarnings ?? 0)
          const pending = Number(e?.pendingEarnings ?? 0)
          const withdrawn = Number(e?.withdrawnEarnings ?? 0)
          setEarningsSummary({ total, available, pending, withdrawn })
          setOverviewMetrics(prev => prev.map(m => m.label === 'Earnings' ? { ...m, value: `NPR ${total.toLocaleString()}`, change: 'From earnings API', positive: true } : m))
        }
      } catch {
        // keep demo/fallback
      }
    }
    void loadStats()
  }, [isAuthenticated, authLoading])

  const tabs: Section[] = ['Overview', 'Analytics', 'Content', 'Audience', 'Monetization']
  const hasRealEarnings = !!earningsSummary

  const contentTotals = useMemo(() => ({
    views: contentItems.reduce((a, c) => a + c.views, 0),
    likes: contentItems.reduce((a, c) => a + c.likes, 0),
    comments: contentItems.reduce((a, c) => a + c.comments, 0),
  }), [contentItems])

  return (
    <div className="min-h-dvh bg-[var(--ds-bg)]" style={{ backgroundImage: 'var(--ds-gradient-surface)' }}>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute -top-28 left-1/2 h-80 w-[min(80rem,130vw)] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,color-mix(in_srgb,var(--ds-accent)_12%,transparent),transparent_68%)] blur-2xl" />
      </div>

      <main className="relative z-10 mobile-page max-w-5xl mx-auto px-3 md:px-6 py-4 md:py-6 space-y-4 md:space-y-6">
        <PageHero
          variant="studio"
          eyebrow="Creator Studio"
          title="Creator Studio"
          subtitle="Track your creator performance, manage content, and review earnings with a clear, premium workspace."
          actions={
            <>
              <Button onClick={() => navigate('/create')} className="gap-2"><CoinsIcon size={14} aria-hidden="true" /> Upload video</Button>
              <Button variant="secondary" onClick={() => navigate(-1)} className="gap-2"><BackIcon size={14} aria-hidden="true" /> Back</Button>
            </>
          }
        >
          <p className="mt-2 tn-caption text-white/50">Some analytics cards currently show demo placeholders where live creator analytics APIs are not connected.</p>
        </PageHero>

        <div className={clsx('rounded-[var(--ds-radius-2xl)] p-2 sm:p-3', panel3d)}>
          <div className="flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="tablist" aria-label="Creator Studio sections">
            {tabs.map(t => {
              const active = tab === t
              return (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(t)}
                  className={clsx(
                    'whitespace-nowrap rounded-full px-4 py-2 tn-body-sm font-semibold transition-all duration-[var(--ds-motion-base)] ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]',
                    active
                      ? 'bg-[var(--ds-gradient-button)] text-[var(--ds-text-inverse)] shadow-[var(--ds-btn-depth-rest),var(--ds-highlight-medium)] -translate-y-[1px]'
                      : 'bg-[var(--ds-surface-elevated)] text-[var(--ds-text-secondary)] border border-[var(--ds-border)] hover:text-[var(--ds-text-primary)] hover:border-[var(--ds-border-hover)] hover:bg-[var(--ds-surface-hover)]',
                  )}
                >
                  {t}
                </button>
              )
            })}
          </div>
        </div>

        {tab === 'Overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
              {overviewMetrics.map(m => <MetricCard key={m.label} metric={m} />)}
            </div>

            <div className="grid gap-2 md:gap-3 lg:gap-2 md:gap-3 lg:grid-cols-2">
              <SectionPanel
                title="Views over time"
                icon={<TrendingIcon size={18} aria-hidden="true" />}
                action={<div className="flex gap-1.5">{(['7d', '30d', '90d'] as const).map(p => (
                  <button key={p} type="button" onClick={() => setPeriod(p)} className={clsx('tn-caption px-3 py-1.5 rounded-full border transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]', period === p ? 'bg-[var(--ds-accent-muted)] text-[var(--ds-accent)] border-[color-mix(in_srgb,var(--ds-accent)_22%,transparent)]' : 'bg-[var(--ds-surface-elevated)] text-[var(--ds-text-muted)] border-[var(--ds-border)] hover:text-[var(--ds-text-primary)]')}>{p}</button>
                ))}</div>}
              >
                <Bars data={trendData} colorVar="--ds-accent" />
                <p className="tn-caption text-[var(--ds-text-muted)] mt-3">Demo trend visualization. Selected period: {period}.</p>
              </SectionPanel>

              <SectionPanel title="Follower growth" icon={<FormUsersIcon size={18} aria-hidden="true" />}>
                <Bars data={followerData} colorVar="--ds-success" max={55} />
                <p className="tn-caption text-[var(--ds-text-muted)] mt-3">Demo trend visualization. Connect creator analytics API for live data.</p>
              </SectionPanel>
            </div>

            <SectionPanel title="Content performance" icon={<FormEyeIcon size={18} aria-hidden="true" />}>
              {contentItems.length > 0 ? (
                <div className="grid gap-3 md:grid-cols-3">
                  {contentItems.slice(0, 3).map(c => (
                    <button key={c.id} type="button" onClick={() => navigate(`/watch/${c.id}`)} className={clsx('text-left rounded-[var(--ds-radius-xl)] overflow-hidden border border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/55', panelHover, 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]')}>
                      <img src={c.thumb} alt="" className="w-full aspect-video object-cover" loading="lazy" />
                      <div className="p-3">
                        <p className="tn-body-sm font-medium text-[var(--ds-text-primary)] truncate">{c.caption}</p>
                        <div className="mt-2 flex items-center gap-2 tn-caption text-[var(--ds-text-muted)]">
                          <span>{c.views.toLocaleString()} views</span><span aria-hidden="true">·</span><span>{c.likes.toLocaleString()} likes</span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <EmptyState title="No content analytics available" desc="Published content performance will appear here when creator content analytics are connected." action={<Button onClick={() => navigate('/create')}>Upload video</Button>} />
              )}
            </SectionPanel>
          </div>
        )}

        {tab === 'Analytics' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: 'Loaded content views', value: contentTotals.views.toLocaleString(), icon: <FormEyeIcon size={16} /> },
                { label: 'Loaded content likes', value: contentTotals.likes.toLocaleString(), icon: <LikeIcon size={16} /> },
                { label: 'Loaded content comments', value: contentTotals.comments.toLocaleString(), icon: <CommentIcon size={16} /> },
                { label: 'Engagement rate', value: 'Unavailable', icon: <BarChartIcon size={16} /> },
              ].map(m => <MetricCard key={m.label} metric={{ ...m, change: m.value === 'Unavailable' ? 'No API data' : 'From loaded content', positive: m.value !== 'Unavailable' }} />)}
            </div>
            <SectionPanel title="Content performance comparison" icon={<BarChartIcon size={18} aria-hidden="true" />}>
              {contentItems.length > 0 ? (
                <div className="space-y-3">
                  {contentItems.map(c => (
                    <div key={c.id} className="flex items-center gap-3 rounded-[var(--ds-radius-lg)] border border-[var(--ds-border-subtle)] bg-[var(--ds-surface-elevated)]/45 p-3">
                      <img src={c.thumb} alt="" className="h-12 w-16 rounded-[var(--ds-radius-md)] object-cover border border-[var(--ds-border)]" loading="lazy" />
                      <div className="min-w-0 flex-1">
                        <p className="tn-body-sm font-medium text-[var(--ds-text-primary)] truncate">{c.caption}</p>
                        <div className="mt-2 h-2 rounded-full bg-[var(--ds-surface-elevated)] overflow-hidden border border-[var(--ds-border-subtle)]">
                          <div className="h-full rounded-full bg-[var(--ds-gradient-primary)]" style={{ width: `${Math.min(100, (c.views / Math.max(...contentItems.map(i => i.views), 1)) * 100)}%` }} />
                        </div>
                      </div>
                      <span className="tn-body-sm tn-nums text-[var(--ds-text-muted)] shrink-0">{c.views.toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState title="Analytics unavailable" desc="Creator analytics charts will appear here when live analytics data is connected." />
              )}
            </SectionPanel>
          </div>
        )}

        {tab === 'Content' && (
          <SectionPanel title="Content" icon={<FormVideoIcon size={18} aria-hidden="true" />} action={<Button variant="secondary" onClick={() => navigate('/create')}>Upload</Button>}>
            {contentItems.length > 0 ? (
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3">
                {contentItems.map(c => (
                  <article key={c.id} className={clsx('rounded-[var(--ds-radius-xl)] overflow-hidden border border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/55', panelHover)}>
                    <div className="relative aspect-[4/5] overflow-hidden">
                      <img src={c.thumb} alt="" className="w-full h-full object-cover" loading="lazy" />
                      <span className="absolute top-2 right-2 rounded-full bg-[color-mix(in_srgb,var(--ds-bg)_62%,transparent)] backdrop-blur-md border border-[var(--ds-border)] px-2 py-1 tn-caption font-semibold text-[var(--ds-text-primary)]">{c.status}</span>
                    </div>
                    <div className="p-3 space-y-2">
                      <p className="tn-body-sm font-medium text-[var(--ds-text-primary)] truncate">{c.caption}</p>
                      <p className="tn-caption text-[var(--ds-text-muted)]">{c.date}</p>
                      <div className="flex items-center gap-2 tn-caption text-[var(--ds-text-muted)]"><span>{c.views.toLocaleString()} views</span><span aria-hidden="true">·</span><span>{c.likes.toLocaleString()} likes</span></div>
                      <div className="flex gap-2 pt-1">
                        <Button variant="secondary" onClick={() => navigate(`/watch/${c.id}`)} className="flex-1 text-xs px-2 py-2">View</Button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState title="No content yet" desc="Your published videos and performance details will appear here." action={<Button onClick={() => navigate('/create')}>Upload your first video</Button>} />
            )}
          </SectionPanel>
        )}

        {tab === 'Audience' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: 'Total followers', value: 'Unavailable', icon: <FormUsersIcon size={16} /> },
                { label: 'New followers', value: 'Unavailable', icon: <TrendingIcon size={16} /> },
                { label: 'Returning viewers', value: 'Unavailable', icon: <FormEyeIcon size={16} /> },
                { label: 'Peak activity', value: 'Unavailable', icon: <BarChartIcon size={16} /> },
              ].map(m => <MetricCard key={m.label} metric={{ ...m, change: 'No audience API data', positive: false }} />)}
            </div>
            <SectionPanel title="Audience growth" icon={<TrendingIcon size={18} aria-hidden="true" />}>
              <Bars data={followerData} colorVar="--ds-success" max={55} />
              <p className="tn-caption text-[var(--ds-text-muted)] mt-3">Demo visualization only. Audience demographics and activity require backend analytics support.</p>
            </SectionPanel>
          </div>
        )}

        {tab === 'Monetization' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: 'Total earnings', value: earningsSummary ? `NPR ${earningsSummary.total.toLocaleString()}` : 'Unavailable' },
                { label: 'Available', value: earningsSummary ? `NPR ${earningsSummary.available.toLocaleString()}` : 'Unavailable' },
                { label: 'Pending', value: earningsSummary ? `NPR ${earningsSummary.pending.toLocaleString()}` : 'Unavailable' },
                { label: 'Withdrawn', value: earningsSummary ? `NPR ${earningsSummary.withdrawn.toLocaleString()}` : 'Unavailable' },
              ].map(m => <MetricCard key={m.label} metric={{ ...m, icon: <CoinsIcon size={16} />, change: hasRealEarnings ? 'From earnings API' : 'No earnings data', positive: hasRealEarnings }} />)}
            </div>
            <SectionPanel title="Monetization actions" icon={<WalletIcon size={18} aria-hidden="true" />}>
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => navigate('/earnings')} className="gap-2"><TrendingIcon size={14} aria-hidden="true" /> Earnings dashboard</Button>
                <Button variant="secondary" onClick={() => navigate('/earnings/withdraw')} className="gap-2">Withdraw</Button>
                <Button variant="secondary" onClick={() => navigate('/wallet')} className="gap-2">Wallet</Button>
              </div>
              <p className="tn-caption text-[var(--ds-text-muted)] mt-4">Coin purchase fees are separate from creator earnings. Payout eligibility and rules follow existing backend/business logic.</p>
            </SectionPanel>
          </div>
        )}
      </main>
    </div>
  )
}
