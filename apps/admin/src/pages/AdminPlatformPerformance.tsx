import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Tabs } from '../components/ui'
import { BackIcon, ActivityIcon, GaugeIcon, FormServerIcon, FormDatabaseIcon, FormHardDriveIcon, BarChartIcon, TrendingIcon, FormWarningIcon, FileTextIcon, FormSettingsIcon } from '../components/icons'

type Section =
  | 'Overview'
  | 'Traffic'
  | 'Backend'
  | 'Database'
  | 'Cache'
  | 'Queues'
  | 'Media'
  | 'Capacity'
  | 'Scalability'
  | 'Bottlenecks'
  | 'Alerts'
  | 'Reports'
  | 'Settings'

const unavailableNote = 'No real monitoring data available. This frontend prototype has no connected observability backend (Prometheus/Grafana/metrics API). Metrics below are demonstration placeholders and must not be treated as real-time values.'

const metricCard = (label: string, value: string, sub?: string) => (
  <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
    <p className="text-xs text-[var(--ds-text-muted)]">{label}</p>
    <p className="text-xl font-bold tabular-nums mt-1">{value}</p>
    {sub && <p className="text-[10px] text-[var(--ds-text-muted)] mt-0.5">{sub}</p>}
  </div>
)

export default function AdminPlatformPerformance() {
  const navigate = useNavigate()
  const [tab, setTab] = useState<Section>('Overview')
  const [timeRange, setTimeRange] = useState('Last 24 hours')

  return (
    <div className="h-full flex">
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-7xl mx-auto p-4 md:p-6 space-y-6">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <button onClick={() => navigate('/admin')} className="p-2 rounded-full hover:bg-[var(--ds-glass-strong)] transition" aria-label="Back">
                <BackIcon size="lg" />
              </button>
              <div className="flex items-center gap-2">
                <div className="w-10 h-10 rounded-xl bg-[var(--ds-accent)]/15 flex items-center justify-center">
                  <ActivityIcon size="lg" color="accent" />
                </div>
                <div>
                  <h1 className="tn-display font-bold tracking-tight bg-[var(--ds-gradient-text)] bg-clip-text text-transparent">Platform Performance, Scalability & Capacity Planning Center</h1>
                  <p className="text-sm text-[var(--ds-text-muted)]">Performance monitoring, bottleneck analysis, and capacity planning.</p>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <select value={timeRange} onChange={e => setTimeRange(e.target.value)} className="bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] rounded-full px-3 py-1.5 text-xs text-[var(--ds-text-primary)]">
                <option>Last 15 minutes</option>
                <option>Last hour</option>
                <option>Last 24 hours</option>
                <option>Last 7 days</option>
                <option>Last 30 days</option>
              </select>
              <Button variant="secondary" onClick={() => navigate('/admin')} className="text-xs px-3 py-1.5">Back to admin</Button>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[var(--ds-warning)]/10 border border-[var(--ds-warning)]/30 text-xs text-[var(--ds-warning)] flex items-start gap-2">
            <FormWarningIcon size="sm" className="mt-0.5 shrink-0" />
            <p>{unavailableNote}</p>
          </div>

          <Tabs
            tabs={['Overview','Traffic','Backend','Database','Cache','Queues','Media','Capacity','Scalability','Bottlenecks','Alerts','Reports','Settings']}
            active={tab}
            onChange={(t: string) => setTab(t as Section)}
          />

          {tab === 'Overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
                {metricCard('Total Requests','—','No API metrics endpoint')}
                {metricCard('Requests / sec','—','No realtime metrics')}
                {metricCard('Avg API Response','—','No latency metrics')}
                {metricCard('P95 Response','—','Requires histogram')}
                {metricCard('P99 Response','—','Requires histogram')}
                {metricCard('API Error Rate','—','No error metrics')}
                {metricCard('Active Users','—','No session metrics')}
                {metricCard('Active Connections','—','No connection metrics')}
                {metricCard('DB Response Time','—','No DB metrics')}
                {metricCard('CPU Utilization','—','No node metrics')}
                {metricCard('Memory Utilization','—','No node metrics')}
                {metricCard('Storage Utilization','—','No storage metrics')}
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                  <h3 className="font-semibold mb-2 flex items-center gap-2"><BarChartIcon size="md" /> Request volume over time</h3>
                  <p className="text-xs text-[var(--ds-text-muted)] mb-3">Time range: {timeRange}</p>
                  <div className="h-28 flex items-end gap-1">
                    {[...Array(12)].map((_, i) => (<div key={i} className="flex-1 bg-[var(--ds-glass)] rounded-t" style={{ height: `${10 + (i % 3) * 8}%` }} />))}
                  </div>
                  <p className="text-[10px] text-[var(--ds-text-muted)] mt-2">No time-series data source configured.</p>
                </div>
                <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                  <h3 className="font-semibold mb-2 flex items-center gap-2"><GaugeIcon size="md" /> API response time trends</h3>
                  <p className="text-xs text-[var(--ds-text-muted)] mb-3">P50/P95/P99</p>
                  <div className="h-28 flex items-end gap-1">
                    {[...Array(12)].map((_, i) => (<div key={i} className="flex-1 bg-[var(--ds-accent)]/20 rounded-t" style={{ height: `${15 + (i % 4) * 10}%` }} />))}
                  </div>
                  <p className="text-[10px] text-[var(--ds-text-muted)] mt-2">Requires latency histograms from backend.</p>
                </div>
              </div>
            </div>
          )}

          {tab === 'Traffic' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {metricCard('Total requests','—')}
                {metricCard('Req/s','—')}
                {metricCard('Peak traffic','—')}
                {metricCard('Concurrent requests','—')}
              </div>
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                <h3 className="font-semibold mb-2">Top routes / slowest / failing routes</h3>
                <p className="text-xs text-[var(--ds-text-muted)]">Requires API gateway/access logs or metrics. Not detected.</p>
              </div>
            </div>
          )}

          {tab === 'Backend' && (
            <div className="space-y-4">
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                <h3 className="font-semibold mb-2 flex items-center gap-2"><FormServerIcon size="md" /> Configured services</h3>
                <p className="text-xs text-[var(--ds-text-muted)]">Frontend-only prototype. No backend service registry/metrics detected.</p>
              </div>
            </div>
          )}

          {tab === 'Database' && (
            <div className="space-y-4">
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                <h3 className="font-semibold mb-2 flex items-center gap-2"><FormDatabaseIcon size="md" /> Database overview</h3>
                <p className="text-xs text-[var(--ds-text-muted)]">No database engine/metrics detected. See Database & Backup Center.</p>
              </div>
            </div>
          )}

          {tab === 'Cache' && (
            <div className="space-y-4">
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                <h3 className="font-semibold mb-2 flex items-center gap-2"><FormHardDriveIcon size="md" /> Cache performance</h3>
                <p className="text-xs text-[var(--ds-text-muted)]">Redis/cache not detected.</p>
              </div>
            </div>
          )}

          {tab === 'Queues' && (
            <div className="space-y-4">
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                <h3 className="font-semibold mb-2">Queues & Workers</h3>
                <p className="text-xs text-[var(--ds-text-muted)]">No queue/worker infrastructure detected.</p>
              </div>
            </div>
          )}

          {tab === 'Media' && (
            <div className="space-y-4">
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                <h3 className="font-semibold mb-2">Media delivery performance</h3>
                <p className="text-xs text-[var(--ds-text-muted)]">No MinIO/S3/CDN/transcoder metrics detected.</p>
              </div>
            </div>
          )}

          {tab === 'Capacity' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {metricCard('CPU','—')}
                {metricCard('Memory','—')}
                {metricCard('Disk','—')}
                {metricCard('Network','—')}
              </div>
            </div>
          )}

          {tab === 'Scalability' && (
            <div className="space-y-4">
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                <h3 className="font-semibold mb-2 flex items-center gap-2"><TrendingIcon size="md" /> Scalability planning</h3>
                <p className="text-xs text-[var(--ds-text-muted)]">Requires baseline metrics. No projections generated.</p>
              </div>
            </div>
          )}

          {tab === 'Bottlenecks' && (
            <div className="space-y-4">
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                <h3 className="font-semibold mb-2 flex items-center gap-2"><FormWarningIcon size="md" /> Bottleneck analysis</h3>
                <p className="text-xs text-[var(--ds-text-muted)]">No monitoring evidence available.</p>
              </div>
            </div>
          )}

          {tab === 'Alerts' && (
            <div className="space-y-4">
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                <h3 className="font-semibold mb-2">Performance alerts</h3>
                <p className="text-xs text-[var(--ds-text-muted)]">No alerting system detected.</p>
              </div>
            </div>
          )}

          {tab === 'Reports' && (
            <div className="space-y-4">
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                <h3 className="font-semibold mb-2 flex items-center gap-2"><FileTextIcon size="md" /> Reports & Recommendations</h3>
                <p className="text-xs text-[var(--ds-text-muted)]">Reports require collected metrics over time.</p>
              </div>
            </div>
          )}

          {tab === 'Settings' && (
            <div className="space-y-4">
              <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                <h3 className="font-semibold mb-2 flex items-center gap-2"><FormSettingsIcon size="md" /> Monitoring configuration</h3>
                <p className="text-xs text-[var(--ds-text-muted)]">No backend monitoring config API detected.</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
