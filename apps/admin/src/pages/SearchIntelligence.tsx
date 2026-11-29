import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../components/ui'
import { FormSearchIcon, FormCloseIcon } from '../components/icons'

type Tab = 'Overview' | 'Query Analytics' | 'Trending' | 'No-Result' | 'Performance' | 'Index Health' | 'Autocomplete' | 'Relevance' | 'Content Analytics' | 'Creator Analytics' | 'Hashtag & Sound' | 'Quality' | 'Configuration' | 'Reports' | 'System Health'

const queryData = [
  { query: 'nepal dance', freq: 1240, users: 820, results: 340, ctr: '18%', trend: '+12%' },
  { query: 'pokhara vlog', freq: 980, users: 640, results: 120, ctr: '22%', trend: '+8%' },
  { query: 'tech review', freq: 760, users: 510, results: 88, ctr: '15%', trend: '-3%' },
  { query: 'comedy nepal', freq: 640, users: 430, results: 210, ctr: '20%', trend: '+5%' },
]

const trendingData = [
  { query: 'nepal dance', growth: '+45%', volume: '1.2K' },
  { query: 'pokhara sunset', growth: '+32%', volume: '890' },
  { query: 'kathmandu food', growth: '+28%', volume: '760' },
]

const noResultData = [
  { query: 'xyzabc', freq: 45, last: '2026-10-30', category: 'Unknown' },
  { query: 'free coins hack', freq: 32, last: '2026-10-29', category: 'Spam' },
  { query: 'deleted user', freq: 18, last: '2026-10-28', category: 'User' },
]

const indexData = [
  { name: 'Users', type: 'User', count: 12480, status: 'Healthy', lastSync: '2026-10-30 12:00' },
  { name: 'Videos', type: 'Video', count: 89240, status: 'Healthy', lastSync: '2026-10-30 11:58' },
  { name: 'Hashtags', type: 'Hashtag', count: 4200, status: 'Healthy', lastSync: '2026-10-30 11:55' },
  { name: 'Sounds', type: 'Sound', count: 1800, status: 'Degraded', lastSync: '2026-10-29 20:00' },
  { name: 'Creators', type: 'Creator', count: 890, status: 'Healthy', lastSync: '2026-10-30 11:50' },
]

const autocompleteData = [
  { suggestion: 'nepal', type: 'Hashtag', impressions: 4200, clicks: 890 },
  { suggestion: 'aarav', type: 'Creator', impressions: 3100, clicks: 620 },
  { suggestion: 'pokhara', type: 'Hashtag', impressions: 2800, clicks: 540 },
]

const contentData = [
  { category: 'Videos', impressions: 42000, clicks: 8400, ctr: '20%' },
  { category: 'Creators', impressions: 18000, clicks: 3600, ctr: '20%' },
  { category: 'Hashtags', impressions: 12000, clicks: 2400, ctr: '20%' },
  { category: 'Sounds', impressions: 8000, clicks: 1200, ctr: '15%' },
  { category: 'Content', impressions: 6000, clicks: 900, ctr: '15%' },
]

const creatorData = [
  { creator: 'aarav', impressions: 5200, visits: 1040, follows: 120 },
  { creator: 'sita', impressions: 4800, visits: 960, follows: 95 },
  { creator: 'bikash', impressions: 3200, visits: 640, follows: 40 },
]

const hashtagSoundData = [
  { name: '#Nepal', type: 'Hashtag', searches: 4200, clicks: 840, engagement: 'High' },
  { name: 'Trending beat', type: 'Sound', searches: 3100, clicks: 620, engagement: 'Medium' },
]

const qualityData = [
  { metric: 'No-result rate', value: '4.2%', status: 'Warning' },
  { metric: 'Avg response time', value: '120ms', status: 'OK' },
  { metric: 'Cache hit rate', value: '78%', status: 'OK' },
  { metric: 'Error rate', value: '0.3%', status: 'OK' },
]

export default function SearchIntelligence() {
  const navigate = useNavigate()
  const [tab, setTab] = useState<Tab>('Overview')
  const [query, setQuery] = useState('')

  const tabs: Tab[] = ['Overview', 'Query Analytics', 'Trending', 'No-Result', 'Performance', 'Index Health', 'Autocomplete', 'Relevance', 'Content Analytics', 'Creator Analytics', 'Hashtag & Sound', 'Quality', 'Configuration', 'Reports', 'System Health']

  const filteredQueries = queryData.filter(q => q.query.toLowerCase().includes(query.toLowerCase()))

  return (
    <div className="h-full flex">
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-7xl mx-auto p-4 md:p-6 space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[var(--ds-accent)]/15 flex items-center justify-center">
                <FormSearchIcon size={20} className="text-[var(--ds-accent)]" />
              </div>
              <div>
                <h1 className="tn-display font-bold tracking-tight bg-[var(--ds-gradient-text)] bg-clip-text text-transparent">Search Intelligence & Management</h1>
                <p className="text-sm text-[var(--ds-text-secondary)]">Monitor search performance, indexing, and analytics (demo).</p>
              </div>
            </div>
            <Button variant="secondary" onClick={() => navigate('/admin')} className="text-xs px-3 py-1.5">Back to admin</Button>
          </div>

          <p className="text-xs text-[var(--ds-text-secondary)]/80">All data is demonstration. Search technology and indexing capabilities are identified, not fabricated. Backend authorization is authoritative.</p>

          <div className="overflow-x-auto">
            <div className="flex gap-1 border-b border-[var(--ds-border)] min-w-max">
              {tabs.map(t => (
                <button key={t} onClick={() => setTab(t)} className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition whitespace-nowrap ${tab === t ? 'border-[var(--ds-accent)] text-[var(--ds-text-primary)]' : 'border-transparent text-[var(--ds-text-secondary)] hover:text-[var(--ds-text-primary)]'}`}>
                  {t}
                </button>
              ))}
            </div>
          </div>

          {tab === 'Overview' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { label: 'Total searches', value: '48.2K' },
                  { label: 'Unique users', value: '12.1K' },
                  { label: 'No-result rate', value: '4.2%' },
                  { label: 'Avg response', value: '120ms' },
                ].map(m => (
                  <div key={m.label} className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                    <p className="text-xs text-[var(--ds-text-secondary)]">{m.label}</p>
                    <p className="text-2xl font-bold tabular-nums mt-1 text-[var(--ds-text-primary)]">{m.value}</p>
                  </div>
                ))}
              </div>
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                <h3 className="font-semibold mb-3 text-[var(--ds-text-primary)]">Search volume trend (demo)</h3>
                <div className="flex items-end gap-1 h-28">
                  {[30, 45, 40, 60, 55, 70, 65, 80, 75, 85, 90, 95].map((v, i) => (
                    <div key={i} className="flex-1 bg-[var(--ds-accent)]/40 rounded-t" style={{ height: `${v}%` }} />
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'Query Analytics' && (
            <div className="space-y-4">
              <div className="relative">
                <FormSearchIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ds-text-secondary)]" />
                <input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search queries..." className="w-full pl-9 pr-9 py-2 rounded-xl bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] text-sm text-[var(--ds-text-primary)] placeholder-[var(--ds-text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)]" />
                {query && <button onClick={() => setQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--ds-text-secondary)]"><FormCloseIcon size={14} /></button>}
              </div>
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-[var(--ds-surface-elevated)] text-[var(--ds-text-secondary)] text-xs">
                    <tr>
                      <th className="text-left px-4 py-3">Query</th>
                      <th className="text-left px-4 py-3">Frequency</th>
                      <th className="text-left px-4 py-3">Unique users</th>
                      <th className="text-left px-4 py-3">Results</th>
                      <th className="text-left px-4 py-3">CTR</th>
                      <th className="text-left px-4 py-3">Trend</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredQueries.map(q => (
                      <tr key={q.query} className="border-t border-[var(--ds-border)] hover:bg-[var(--ds-surface-elevated)]/60">
                        <td className="px-4 py-3 text-[var(--ds-text-primary)]">{q.query}</td>
                        <td className="px-4 py-3 text-[var(--ds-text-secondary)]">{q.freq.toLocaleString()}</td>
                        <td className="px-4 py-3 text-[var(--ds-text-secondary)]">{q.users.toLocaleString()}</td>
                        <td className="px-4 py-3 text-[var(--ds-text-secondary)]">{q.results}</td>
                        <td className="px-4 py-3 text-[var(--ds-text-secondary)]">{q.ctr}</td>
                        <td className="px-4 py-3 text-[var(--ds-success)]">{q.trend}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'Trending' && (
            <div className="space-y-3">
              {trendingData.map(t => (
                <div key={t.query} className="flex items-center justify-between p-4 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                  <div>
                    <p className="text-sm font-medium text-[var(--ds-text-primary)]">{t.query}</p>
                    <p className="text-xs text-[var(--ds-text-secondary)]">Volume: {t.volume}</p>
                  </div>
                  <span className="text-sm font-semibold text-[var(--ds-success)]">{t.growth}</span>
                </div>
              ))}
            </div>
          )}

          {tab === 'No-Result' && (
            <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-[var(--ds-surface-elevated)] text-[var(--ds-text-secondary)] text-xs">
                  <tr>
                    <th className="text-left px-4 py-3">Query</th>
                    <th className="text-left px-4 py-3">Frequency</th>
                    <th className="text-left px-4 py-3">Last occurrence</th>
                    <th className="text-left px-4 py-3">Category</th>
                  </tr>
                </thead>
                <tbody>
                  {noResultData.map(n => (
                    <tr key={n.query} className="border-t border-[var(--ds-border)]">
                      <td className="px-4 py-3 text-[var(--ds-text-primary)]">{n.query}</td>
                      <td className="px-4 py-3 text-[var(--ds-text-secondary)]">{n.freq}</td>
                      <td className="px-4 py-3 text-[var(--ds-text-secondary)]">{n.last}</td>
                      <td className="px-4 py-3 text-[var(--ds-text-secondary)]">{n.category}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'Performance' && (
            <div className="grid md:grid-cols-2 gap-3">
              {[
                { label: 'Avg response time', value: '120ms' },
                { label: 'P95 response time', value: '340ms' },
                { label: 'Error rate', value: '0.3%' },
                { label: 'Cache hit rate', value: '78%' },
              ].map(m => (
                <div key={m.label} className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                  <p className="text-xs text-[var(--ds-text-secondary)]">{m.label}</p>
                  <p className="text-2xl font-bold tabular-nums mt-1 text-[var(--ds-text-primary)]">{m.value}</p>
                </div>
              ))}
            </div>
          )}

          {tab === 'Index Health' && (
            <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-[var(--ds-surface-elevated)] text-[var(--ds-text-secondary)] text-xs">
                  <tr>
                    <th className="text-left px-4 py-3">Index</th>
                    <th className="text-left px-4 py-3">Type</th>
                    <th className="text-left px-4 py-3">Documents</th>
                    <th className="text-left px-4 py-3">Status</th>
                    <th className="text-left px-4 py-3">Last sync</th>
                    <th className="text-right px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {indexData.map(i => (
                    <tr key={i.name} className="border-t border-[var(--ds-border)]">
                      <td className="px-4 py-3 text-[var(--ds-text-primary)]">{i.name}</td>
                      <td className="px-4 py-3 text-[var(--ds-text-secondary)]">{i.type}</td>
                      <td className="px-4 py-3 text-[var(--ds-text-secondary)]">{i.count.toLocaleString()}</td>
                      <td className="px-4 py-3"><span className={`text-xs px-2 py-0.5 rounded-full ${i.status === 'Healthy' ? 'bg-[var(--ds-success)]/15 text-[var(--ds-success)]' : 'bg-[var(--ds-warning)]/15 text-[var(--ds-warning)]'}`}>{i.status}</span></td>
                      <td className="px-4 py-3 text-[var(--ds-text-secondary)]">{i.lastSync}</td>
                      <td className="px-4 py-3 text-right"><Button variant="secondary" className="text-xs px-3 py-1.5">Retry</Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'Autocomplete' && (
            <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-[var(--ds-surface-elevated)] text-[var(--ds-text-secondary)] text-xs">
                  <tr>
                    <th className="text-left px-4 py-3">Suggestion</th>
                    <th className="text-left px-4 py-3">Type</th>
                    <th className="text-left px-4 py-3">Impressions</th>
                    <th className="text-left px-4 py-3">Clicks</th>
                  </tr>
                </thead>
                <tbody>
                  {autocompleteData.map(a => (
                    <tr key={a.suggestion} className="border-t border-[var(--ds-border)]">
                      <td className="px-4 py-3 text-[var(--ds-text-primary)]">{a.suggestion}</td>
                      <td className="px-4 py-3 text-[var(--ds-text-secondary)]">{a.type}</td>
                      <td className="px-4 py-3 text-[var(--ds-text-secondary)]">{a.impressions.toLocaleString()}</td>
                      <td className="px-4 py-3 text-[var(--ds-text-secondary)]">{a.clicks.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'Relevance' && (
            <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4 space-y-3">
              <h3 className="font-semibold text-[var(--ds-text-primary)]">Search relevance (demo)</h3>
              <p className="text-sm text-[var(--ds-text-secondary)]">Ranking parameters are backend-controlled. Frontend displays configuration only where supported.</p>
              <div className="grid md:grid-cols-2 gap-3">
                {[
                  { label: 'Text match weight', value: '0.4' },
                  { label: 'Engagement weight', value: '0.3' },
                  { label: 'Recency weight', value: '0.2' },
                  { label: 'Creator boost', value: '0.1' },
                ].map(m => (
                  <div key={m.label} className="p-3 rounded-xl bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)]">
                    <p className="text-xs text-[var(--ds-text-secondary)]">{m.label}</p>
                    <p className="text-lg font-bold tabular-nums text-[var(--ds-text-primary)]">{m.value}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'Content Analytics' && (
            <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-[var(--ds-surface-elevated)] text-[var(--ds-text-secondary)] text-xs">
                  <tr>
                    <th className="text-left px-4 py-3">Category</th>
                    <th className="text-left px-4 py-3">Impressions</th>
                    <th className="text-left px-4 py-3">Clicks</th>
                    <th className="text-left px-4 py-3">CTR</th>
                  </tr>
                </thead>
                <tbody>
                  {contentData.map(c => (
                    <tr key={c.category} className="border-t border-[var(--ds-border)]">
                      <td className="px-4 py-3 text-[var(--ds-text-primary)]">{c.category}</td>
                      <td className="px-4 py-3 text-[var(--ds-text-secondary)]">{c.impressions.toLocaleString()}</td>
                      <td className="px-4 py-3 text-[var(--ds-text-secondary)]">{c.clicks.toLocaleString()}</td>
                      <td className="px-4 py-3 text-[var(--ds-text-secondary)]">{c.ctr}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'Creator Analytics' && (
            <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-[var(--ds-surface-elevated)] text-[var(--ds-text-secondary)] text-xs">
                  <tr>
                    <th className="text-left px-4 py-3">Creator</th>
                    <th className="text-left px-4 py-3">Impressions</th>
                    <th className="text-left px-4 py-3">Visits</th>
                    <th className="text-left px-4 py-3">Follows</th>
                  </tr>
                </thead>
                <tbody>
                  {creatorData.map(c => (
                    <tr key={c.creator} className="border-t border-[var(--ds-border)]">
                      <td className="px-4 py-3 text-[var(--ds-text-primary)]">@{c.creator}</td>
                      <td className="px-4 py-3 text-[var(--ds-text-secondary)]">{c.impressions.toLocaleString()}</td>
                      <td className="px-4 py-3 text-[var(--ds-text-secondary)]">{c.visits.toLocaleString()}</td>
                      <td className="px-4 py-3 text-[var(--ds-text-secondary)]">{c.follows.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'Hashtag & Sound' && (
            <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-[var(--ds-surface-elevated)] text-[var(--ds-text-secondary)] text-xs">
                  <tr>
                    <th className="text-left px-4 py-3">Name</th>
                    <th className="text-left px-4 py-3">Type</th>
                    <th className="text-left px-4 py-3">Searches</th>
                    <th className="text-left px-4 py-3">Clicks</th>
                    <th className="text-left px-4 py-3">Engagement</th>
                  </tr>
                </thead>
                <tbody>
                  {hashtagSoundData.map(h => (
                    <tr key={h.name} className="border-t border-[var(--ds-border)]">
                      <td className="px-4 py-3 text-[var(--ds-text-primary)]">{h.name}</td>
                      <td className="px-4 py-3 text-[var(--ds-text-secondary)]">{h.type}</td>
                      <td className="px-4 py-3 text-[var(--ds-text-secondary)]">{h.searches.toLocaleString()}</td>
                      <td className="px-4 py-3 text-[var(--ds-text-secondary)]">{h.clicks.toLocaleString()}</td>
                      <td className="px-4 py-3 text-[var(--ds-text-secondary)]">{h.engagement}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'Quality' && (
            <div className="grid md:grid-cols-2 gap-3">
              {qualityData.map(q => (
                <div key={q.metric} className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-[var(--ds-text-secondary)]">{q.metric}</p>
                    <p className="text-2xl font-bold tabular-nums mt-1 text-[var(--ds-text-primary)]">{q.value}</p>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${q.status === 'OK' ? 'bg-[var(--ds-success)]/15 text-[var(--ds-success)]' : 'bg-[var(--ds-warning)]/15 text-[var(--ds-warning)]'}`}>{q.status}</span>
                </div>
              ))}
            </div>
          )}

          {tab === 'Configuration' && (
            <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4 space-y-3">
              <h3 className="font-semibold text-[var(--ds-text-primary)]">Search configuration (demo)</h3>
              <p className="text-sm text-[var(--ds-text-secondary)]">Settings are backend-controlled. Frontend displays available configuration only.</p>
              <div className="grid md:grid-cols-2 gap-3">
                {[
                  { label: 'Search enabled', value: 'Yes' },
                  { label: 'Result limit', value: '20' },
                  { label: 'Autocomplete enabled', value: 'Yes' },
                  { label: 'Index sync interval', value: '5 min' },
                ].map(m => (
                  <div key={m.label} className="p-3 rounded-xl bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)]">
                    <p className="text-xs text-[var(--ds-text-secondary)]">{m.label}</p>
                    <p className="text-sm font-semibold text-[var(--ds-text-primary)]">{m.value}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'Reports' && (
            <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4 space-y-3">
              <h3 className="font-semibold text-[var(--ds-text-primary)]">Search reports (demo)</h3>
              <p className="text-sm text-[var(--ds-text-secondary)]">Generate reports for search volume, queries, no-result, performance, and index health. Backend report generation required.</p>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" className="text-xs px-3 py-1.5">Search volume report</Button>
                <Button variant="secondary" className="text-xs px-3 py-1.5">No-result report</Button>
                <Button variant="secondary" className="text-xs px-3 py-1.5">Performance report</Button>
                <Button variant="secondary" className="text-xs px-3 py-1.5">Index health report</Button>
              </div>
            </div>
          )}

          {tab === 'System Health' && (
            <div className="grid md:grid-cols-2 gap-3">
              {[
                { label: 'Search API status', value: 'Healthy' },
                { label: 'Index sync status', value: 'Healthy' },
                { label: 'Queue status', value: 'Healthy' },
                { label: 'Cache status', value: 'Healthy' },
              ].map(m => (
                <div key={m.label} className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4 flex items-center justify-between">
                  <p className="text-sm text-[var(--ds-text-primary)]">{m.label}</p>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--ds-success)]/15 text-[var(--ds-success)]">{m.value}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
