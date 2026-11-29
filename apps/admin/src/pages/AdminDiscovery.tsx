import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Tabs } from '../components/ui'
import { BackIcon } from '../components/icons'

type Section = 'Overview' | 'For You' | 'Following' | 'Signals' | 'Trending' | 'Discovery' | 'Hashtags' | 'Sounds' | 'Creators' | 'Quality' | 'Config' | 'Experiments' | 'Feedback' | 'Health' | 'Reports'

export default function AdminDiscovery() {
  const navigate = useNavigate()
  const [tab, setTab] = useState<Section>('Overview')

  const metric = (label: string, value: string) => (
    <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
      <p className="text-xs text-[var(--ds-text-muted)]">{label}</p>
      <p className="text-xl font-bold tabular-nums mt-1">{value}</p>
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
                <h1 className="tn-display font-bold tracking-tight bg-[var(--ds-gradient-text)] bg-clip-text text-transparent">Content Discovery Intelligence</h1>
                <p className="text-sm text-[var(--ds-text-muted)]">Recommendation and discovery management (demo).</p>
              </div>
            </div>
            <Button variant="secondary" onClick={() => navigate('/admin')} className="text-xs px-3 py-1.5">Back to admin</Button>
          </div>
          <p className="text-xs text-[var(--ds-text-muted)]">All metrics are demonstration data. No real recommendation data is computed.</p>
          <Tabs tabs={['Overview', 'For You', 'Following', 'Signals', 'Trending', 'Discovery', 'Hashtags', 'Sounds', 'Creators', 'Quality', 'Config', 'Experiments', 'Feedback', 'Health', 'Reports']} active={tab} onChange={t => setTab(t as Section)} />

          {tab === 'Overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-3">
                {[
                  { label: 'Recommended impressions', value: '2.4M' },
                  { label: 'Unique users reached', value: '48.2K' },
                  { label: 'Recommendation views', value: '1.8M' },
                  { label: 'Avg watch duration', value: '18s' },
                  { label: 'Completion rate', value: '62%' },
                  { label: 'Feed engagement', value: '8.4%' },
                ].map(m => metric(m.label, m.value))}
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                  <h3 className="font-semibold mb-3">Recommendation performance (demo)</h3>
                  <div className="flex items-end gap-1 h-28">
                    {[40, 55, 48, 70, 62, 80, 75, 90, 85, 95, 88, 100].map((v, i) => (
                      <div key={i} className="flex-1 bg-[var(--ds-accent)]/40 rounded-t" style={{ height: `${v}%` }} />
                    ))}
                  </div>
                </div>
                <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                  <h3 className="font-semibold mb-3">Discovery sources (demo)</h3>
                  <div className="space-y-2 text-sm">
                    {[
                      { label: 'For You feed', value: '62%' },
                      { label: 'Following feed', value: '18%' },
                      { label: 'Search', value: '8%' },
                      { label: 'Hashtags', value: '7%' },
                      { label: 'Sounds', value: '3%' },
                      { label: 'Profiles', value: '2%' },
                    ].map(s => (
                      <div key={s.label} className="flex justify-between">
                        <span className="text-[var(--ds-text-muted)]">{s.label}</span>
                        <span className="tabular-nums">{s.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'For You' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { label: 'FY impressions', value: '1.8M' },
                  { label: 'FY views', value: '1.2M' },
                  { label: 'Avg watch', value: '18s' },
                  { label: 'Completion', value: '62%' },
                ].map(m => metric(m.label, m.value))}
              </div>
              <p className="text-xs text-[var(--ds-text-muted)]">Feed ranking is controlled by the backend. No manual overrides are applied.</p>
            </div>
          )}

          {tab === 'Following' && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: 'Following impressions', value: '420K' },
                { label: 'Following views', value: '280K' },
                { label: 'Avg watch', value: '22s' },
                { label: 'Engagement', value: '9.1%' },
              ].map(m => metric(m.label, m.value))}
            </div>
          )}

          {tab === 'Signals' && (
            <div className="space-y-2">
              {[
                { name: 'Watch duration', status: 'Collected', volume: '2.4M' },
                { name: 'Video completion', status: 'Collected', volume: '1.8M' },
                { name: 'Replay', status: 'Collected', volume: '340K' },
                { name: 'Likes', status: 'Collected', volume: '342K' },
                { name: 'Comments', status: 'Collected', volume: '48K' },
                { name: 'Shares', status: 'Collected', volume: '12K' },
                { name: 'Follows', status: 'Collected', volume: '18K' },
                { name: 'Not interested', status: 'Collected', volume: '4.2K' },
                { name: 'Reports', status: 'Collected', volume: '1.1K' },
              ].map(s => (
                <div key={s.name} className="flex items-center justify-between p-3 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                  <span className="text-sm font-medium">{s.name}</span>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-[var(--ds-text-muted)]">{s.volume} events</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full text-[var(--ds-success)] bg-[var(--ds-success)]/10">{s.status}</span>
                  </div>
                </div>
              ))}
              <p className="text-xs text-[var(--ds-text-muted)]">Signal impact on ranking is documented by the backend. No weights are assumed here.</p>
            </div>
          )}

          {tab === 'Trending' && (
            <div className="space-y-4">
              <div className="grid md:grid-cols-3 gap-3">
                {['Trending videos', 'Trending hashtags', 'Trending sounds'].map(t => (
                  <div key={t} className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                    <p className="text-sm font-medium">{t}</p>
                    <p className="text-xs text-[var(--ds-text-muted)] mt-1">Current trend ranking (demo)</p>
                  </div>
                ))}
              </div>
              <p className="text-xs text-[var(--ds-text-muted)]">Trending rankings are computed by the backend. No manual promotion is applied.</p>
            </div>
          )}

          {tab === 'Discovery' && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: 'For You', value: '62%' },
                { label: 'Following', value: '18%' },
                { label: 'Search', value: '8%' },
                { label: 'Hashtags', value: '7%' },
                { label: 'Sounds', value: '3%' },
                { label: 'Profiles', value: '2%' },
              ].map(m => metric(m.label, m.value))}
            </div>
          )}

          {tab === 'Hashtags' && (
            <div className="space-y-2">
              {[
                { tag: '#Nepal', count: '124K', growth: '+12%' },
                { tag: '#Kathmandu', count: '45K', growth: '+8%' },
                { tag: '#Pokhara', count: '11K', growth: '+15%' },
                { tag: '#NepaliMusic', count: '28K', growth: '+5%' },
              ].map(h => (
                <div key={h.tag} className="flex items-center justify-between p-3 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                  <span className="text-sm font-medium text-[var(--ds-accent-2)]">{h.tag}</span>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-[var(--ds-text-muted)]">{h.count} posts</span>
                    <span className="text-xs text-[var(--ds-success)]">{h.growth}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'Sounds' && (
            <div className="space-y-2">
              {[
                { name: 'Original sound - Aarav', uses: '1.2K', growth: '+20%' },
                { name: 'Trending beat', uses: '8.9K', growth: '+35%' },
              ].map(s => (
                <div key={s.name} className="flex items-center justify-between p-3 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                  <span className="text-sm font-medium">{s.name}</span>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-[var(--ds-text-muted)]">{s.uses} uses</span>
                    <span className="text-xs text-[var(--ds-success)]">{s.growth}</span>
                  </div>
                </div>
              ))}
              <p className="text-xs text-[var(--ds-text-muted)]">Audio licensing rules are preserved. No unauthorized audio is enabled.</p>
            </div>
          )}

          {tab === 'Creators' && (
            <div className="space-y-2">
              {[
                { name: 'aarav', impressions: '240K', follows: '1.2K' },
                { name: 'sita', impressions: '380K', follows: '2.4K' },
                { name: 'comedyjn', impressions: '180K', follows: '980' },
              ].map(c => (
                <div key={c.name} className="flex items-center justify-between p-3 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                  <span className="text-sm font-medium">@{c.name}</span>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-[var(--ds-text-muted)]">{c.impressions} impressions</span>
                    <span className="text-xs text-[var(--ds-success)]">{c.follows} follows</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'Quality' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { label: 'Content diversity', value: '78%' },
                  { label: 'Creator diversity', value: '64%' },
                  { label: 'New creator discovery', value: '12%' },
                  { label: 'Negative feedback', value: '1.2%' },
                ].map(m => metric(m.label, m.value))}
              </div>
              <p className="text-xs text-[var(--ds-text-muted)]">Quality metrics are demonstration data. No fairness score is claimed without backend support.</p>
            </div>
          )}

          {tab === 'Config' && (
            <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4 space-y-3">
              <p className="text-sm text-[var(--ds-text-muted)]">Recommendation configuration is read-only in this prototype.</p>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-[var(--ds-text-muted)]">Candidate selection limit</span><span>100</span></div>
                <div className="flex justify-between"><span className="text-[var(--ds-text-muted)]">Content freshness window</span><span>7 days</span></div>
                <div className="flex justify-between"><span className="text-[var(--ds-text-muted)]">Diversity constraint</span><span>Enabled</span></div>
              </div>
              <p className="text-xs text-[var(--ds-text-muted)]">Configuration changes require backend support and audit logging.</p>
            </div>
          )}

          {tab === 'Experiments' && (
            <div className="space-y-2">
              {[
                { name: 'Feed ranking v2', status: 'Running', allocation: '50/50', start: '2026-10-20' },
                { name: 'Freshness boost', status: 'Completed', allocation: '30/70', start: '2026-10-10' },
              ].map(e => (
                <div key={e.name} className="flex flex-col md:flex-row md:items-center gap-3 p-4 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                  <div className="flex-1">
                    <p className="text-sm font-medium">{e.name}</p>
                    <p className="text-xs text-[var(--ds-text-muted)]">{e.allocation} · started {e.start}</p>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full ${e.status === 'Running' ? 'text-[var(--ds-success)] bg-[var(--ds-success)]/10' : 'text-[var(--ds-text-muted)] bg-[var(--ds-glass)]'}`}>{e.status}</span>
                </div>
              ))}
              <p className="text-xs text-[var(--ds-text-muted)]">Experiment framework is demonstration only. No real A/B testing is performed.</p>
            </div>
          )}

          {tab === 'Feedback' && (
            <div className="space-y-2">
              {[
                { type: 'Not interested', count: 4200 },
                { type: 'Hide creator', count: 320 },
                { type: 'Report content', count: 180 },
                { type: 'Block creator', count: 95 },
              ].map(f => (
                <div key={f.type} className="flex items-center justify-between p-3 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                  <span className="text-sm">{f.type}</span>
                  <span className="text-xs text-[var(--ds-text-muted)] tabular-nums">{f.count.toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}

          {tab === 'Health' && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: 'Feed API latency', value: '48ms' },
                { label: 'Generation latency', value: '120ms' },
                { label: 'Cache hit rate', value: '94%' },
                { label: 'Feed failures', value: '0.12%' },
              ].map(m => metric(m.label, m.value))}
            </div>
          )}

          {tab === 'Reports' && (
            <div className="space-y-3">
              {['For You performance', 'Following performance', 'Discovery sources', 'Trending content', 'Hashtag analytics', 'Sound analytics', 'Creator discovery', 'Recommendation quality', 'System health'].map(r => (
                <div key={r} className="flex items-center justify-between p-4 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                  <span className="text-sm font-medium">{r}</span>
                  <Button variant="secondary" className="text-xs px-3 py-1.5">Generate (demo)</Button>
                </div>
              ))}
              <p className="text-xs text-[var(--ds-text-muted)]">Report generation is demonstration only.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
