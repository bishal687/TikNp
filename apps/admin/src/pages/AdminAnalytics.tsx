import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Tabs } from '../components/ui'
import { BackIcon } from '../components/icons'

type Section = 'Overview' | 'Users' | 'Engagement' | 'Content' | 'Creators' | 'Finance' | 'Performance' | 'Discovery'

export default function AdminAnalytics() {
  const navigate = useNavigate()
  const [tab, setTab] = useState<Section>('Overview')
  const [period, setPeriod] = useState('30d')

  const metric = (label: string, value: string) => (
    <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
      <p className="text-xs text-[var(--ds-text-muted)]">{label}</p>
      <p className="text-xl font-bold tabular-nums mt-1">{value}</p>
    </div>
  )

  const barChart = (data: number[]) => (
    <div className="flex items-end gap-1 h-28">
      {data.map((v, i) => <div key={i} className="flex-1 bg-[var(--ds-accent)]/40 rounded-t" style={{ height: `${v}%` }} />)}
    </div>
  )

  return (
    <div className="h-full flex">
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-7xl mx-auto p-4 md:p-6 space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button onClick={() => navigate('/admin')} className="p-2 rounded-full hover:bg-[var(--ds-glass-strong)] transition" aria-label="Back">
                <BackIcon size="lg" />
              </button>
              <div>
                <h1 className="tn-display font-bold tracking-tight bg-[var(--ds-gradient-text)] bg-clip-text text-transparent">Analytics & BI Center</h1>
                <p className="text-sm text-[var(--ds-text-muted)]">Platform analytics (demo).</p>
              </div>
            </div>
            <div className="flex gap-1">
              {['7d', '30d', '90d'].map(p => (
                <button key={p} onClick={() => setPeriod(p)} className={`text-xs px-3 py-1.5 rounded-full ${period === p ? 'bg-[var(--ds-accent)] text-[var(--ds-text-inverse)]' : 'bg-[var(--ds-glass)] text-[var(--ds-text-muted)]'}`}>{p}</button>
              ))}
            </div>
          </div>

          <p className="text-xs text-[var(--ds-text-muted)]">All metrics are demonstration data. No real analytics are computed.</p>

          <Tabs tabs={['Overview', 'Users', 'Engagement', 'Content', 'Creators', 'Finance', 'Performance', 'Discovery']} active={tab} onChange={t => setTab(t as Section)} />

          {tab === 'Overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-3">
                {[
                  { label: 'Total users', value: '12.4K' },
                  { label: 'DAU', value: '4.9K' },
                  { label: 'WAU', value: '8.2K' },
                  { label: 'MAU', value: '11.1K' },
                  { label: 'Total views', value: '1.2M' },
                  { label: 'Engagement', value: '8.4%' },
                ].map(m => (
                  <div key={m.label} className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                    <p className="text-xs text-[var(--ds-text-muted)]">{m.label}</p>
                    <p className="text-xl font-bold tabular-nums mt-1">{m.value}</p>
                  </div>
                ))}
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                  <h3 className="font-semibold mb-3">User growth (demo)</h3>
                  {barChart([30, 45, 40, 60, 55, 70, 65, 80, 75, 85, 90, 95])}
                </div>
                <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                  <h3 className="font-semibold mb-3">Engagement (demo)</h3>
                  {barChart([20, 35, 30, 50, 45, 60, 55, 70, 65, 75, 80, 85])}
                </div>
              </div>
            </div>
          )}

          {tab === 'Users' && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: 'Total users', value: '12.4K' },
                { label: 'New registrations', value: '128' },
                { label: 'Active users', value: '4.9K' },
                { label: 'Verified accounts', value: '3.2K' },
              ].map(m => metric(m.label, m.value))}
            </div>
          )}

          {tab === 'Engagement' && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: 'Views', value: '1.2M' },
                { label: 'Likes', value: '342K' },
                { label: 'Comments', value: '48K' },
                { label: 'Shares', value: '12K' },
                { label: 'Bookmarks', value: '28K' },
                { label: 'Follows', value: '18K' },
                { label: 'Profile visits', value: '24K' },
                { label: 'Engagement rate', value: '8.4%' },
              ].map(m => metric(m.label, m.value))}
            </div>
          )}

          {tab === 'Content' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { label: 'Published videos', value: '89.2K' },
                  { label: 'Image posts', value: '12.4K' },
                  { label: 'Albums', value: '3.1K' },
                  { label: 'Top post views', value: '1.2M' },
                ].map(m => metric(m.label, m.value))}
              </div>
              <p className="text-xs text-[var(--ds-text-muted)]">Content details require backend aggregation. Demo only.</p>
            </div>
          )}

          {tab === 'Creators' && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: 'Total creators', value: '2.4K' },
                { label: 'Active creators', value: '1.1K' },
                { label: 'New creators', value: '48' },
                { label: 'Creator growth', value: '+6.2%' },
              ].map(m => metric(m.label, m.value))}
            </div>
          )}

          {tab === 'Finance' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { label: 'Gross purchase value', value: 'NPR 450K' },
                  { label: 'Platform fee (10%)', value: 'NPR 45K' },
                  { label: 'Creator earnings', value: 'NPR 12.5K' },
                  { label: 'Successful payments', value: '98.2%' },
                ].map(m => metric(m.label, m.value))}
              </div>
              <p className="text-xs text-[var(--ds-text-muted)]">Financial figures are demonstration data. The 10% purchase fee is preserved as an approved rule.</p>
            </div>
          )}

          {tab === 'Performance' && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: 'API requests', value: '2.4M' },
                { label: 'Avg response', value: '48ms' },
                { label: 'Error rate', value: '0.12%' },
                { label: 'Availability', value: '99.9%' },
              ].map(m => metric(m.label, m.value))}
            </div>
          )}

          {tab === 'Discovery' && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: 'Search volume', value: '124K' },
                { label: 'Trending hashtags', value: '8' },
                { label: 'Top category', value: 'Travel' },
                { label: 'Discovery CTR', value: '4.2%' },
              ].map(m => metric(m.label, m.value))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
