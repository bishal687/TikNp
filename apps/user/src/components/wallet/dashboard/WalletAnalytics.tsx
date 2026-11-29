import { useMemo, useState } from 'react'
import type { WalletTransaction } from '../../../services/wallet'
import { BarChart3, PieChart, TrendingUp } from 'lucide-react'

type Range = 'monthly' | 'yearly'

function monthKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

function buildBuckets(transactions: WalletTransaction[], range: Range) {
  const now = new Date()
  const buckets: { key: string; label: string; credit: number; debit: number }[] = []
  const count = range === 'monthly' ? 6 : 12
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    buckets.push({ key: monthKey(d), label: d.toLocaleString(undefined, { month: 'short' }), credit: 0, debit: 0 })
  }
  const map = new Map(buckets.map((b) => [b.key, b]))
  for (const tx of transactions) {
    const b = map.get(monthKey(new Date(tx.createdAt)))
    if (!b) continue
    const amt = Math.abs(tx.coins)
    if (tx.direction === 'credit') b.credit += amt
    else b.debit += amt
  }
  return buckets
}

function BarChart({ buckets }: { buckets: { label: string; credit: number; debit: number }[] }) {
  const max = Math.max(1, ...buckets.map((b) => Math.max(b.credit, b.debit)))
  const w = 600, h = 180, padL = 8, padR = 8, padT = 10, padB = 28
  const innerW = w - padL - padR
  const innerH = h - padT - padB
  const group = innerW / Math.max(buckets.length, 1)
  const barW = Math.max(4, Math.min(14, group * 0.22))
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="wallet-chart-svg" role="img" aria-label="Income and outgoing transaction chart">
      {buckets.map((b, i) => {
        const cx = padL + group * i + group / 2
        const ch = (b.credit / max) * innerH
        const dh = (b.debit / max) * innerH
        const base = padT + innerH
        return (
          <g key={b.label + i}>
            <rect x={cx - barW - 1} y={base - ch} width={barW} height={ch} rx={3} fill="rgba(32,185,154,0.85)"><title>{`${b.label}: ${b.credit.toLocaleString()} coins in`}</title></rect>
            <rect x={cx + 1} y={base - dh} width={barW} height={dh} rx={3} fill="rgba(13, 148, 136,0.85)"><title>{`${b.label}: ${b.debit.toLocaleString()} coins out`}</title></rect>
            <text x={cx} y={h - 8} textAnchor="middle" fontSize="10" fill="var(--ds-text-muted)">{b.label}</text>
          </g>
        )
      })}
      <line x1={padL} y1={padT + innerH} x2={w - padR} y2={padT + innerH} stroke="rgba(255,255,255,0.08)" />
    </svg>
  )
}

function DonutChart({ segments }: { segments: { label: string; value: number; color: string }[] }) {
  const total = segments.reduce((a, s) => a + s.value, 0)
  if (total <= 0) return null
  const r = 54
  const c = 2 * Math.PI * r
  let offset = 0
  return (
    <svg viewBox="0 0 140 140" className="wallet-donut-svg" role="img" aria-label="Transaction distribution chart">
      <g transform="translate(70,70) rotate(-90)">
        <circle r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="18" />
        {segments.map((s) => {
          const frac = s.value / total
          const dash = frac * c
          const el = (<circle key={s.label} r={r} fill="none" stroke={s.color} strokeWidth="18" strokeDasharray={`${dash} ${c - dash}`} strokeDashoffset={-offset}><title>{`${s.label}: ${s.value.toLocaleString()}`}</title></circle>)
          offset += dash
          return el
        })}
      </g>
      <text x="70" y="67" textAnchor="middle" fontSize="11" fill="var(--ds-text-muted)">Total</text>
      <text x="70" y="84" textAnchor="middle" fontSize="14" fontWeight="700" fill="var(--ds-text-primary)">{total.toLocaleString()}</text>
    </svg>
  )
}

function TrendChart({ buckets }: { buckets: { label: string; credit: number; debit: number }[] }) {
  const values = buckets.map((b) => b.credit - b.debit)
  const maxAbs = Math.max(1, ...values.map((v) => Math.abs(v)))
  const w = 600, h = 140, padL = 8, padR = 8, padT = 12, padB = 26
  const innerW = w - padL - padR
  const innerH = h - padT - padB
  const mid = padT + innerH / 2
  const step = buckets.length > 1 ? innerW / (buckets.length - 1) : innerW
  const pts = values.map((v, i) => ({ x: padL + i * step, y: mid - (v / maxAbs) * (innerH / 2 - 4) }))
  const line = pts.map((p) => `${p.x},${p.y}`).join(' ')
  const area = `${padL},${mid} ${line} ${padL + innerW},${mid}`
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="wallet-chart-svg" role="img" aria-label="Wallet activity trend chart">
      <line x1={padL} y1={mid} x2={w - padR} y2={mid} stroke="rgba(255,255,255,0.08)" />
      <polygon points={area} fill="rgba(31, 224, 219,0.18)" />
      <polyline points={line} fill="none" stroke="var(--ds-accent-2)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      {pts.map((p, i) => (<g key={i}><circle cx={p.x} cy={p.y} r="3.5" fill="var(--ds-accent-2)"><title>{`${buckets[i].label}: net ${values[i].toLocaleString()} coins`}</title></circle><text x={p.x} y={h - 8} textAnchor="middle" fontSize="10" fill="var(--ds-text-muted)">{buckets[i].label}</text></g>))}
    </svg>
  )
}

export function WalletAnalytics({ transactions, loading }: { transactions: WalletTransaction[]; loading?: boolean }) {
  const [range, setRange] = useState<Range>('monthly')
  const buckets = useMemo(() => buildBuckets(transactions, range), [transactions, range])
  const hasHistory = transactions.length > 0
  const distribution = useMemo(() => {
    const map = new Map<string, number>()
    for (const tx of transactions) {
      const key = tx.type || 'other'
      map.set(key, (map.get(key) ?? 0) + Math.abs(tx.coins))
    }
    const palette = ['var(--ds-accent)', 'var(--ds-success)', 'var(--ds-accent-2)', 'var(--ds-warning)', 'var(--ds-accent-2)', 'var(--ds-accent-2)']
    const labels: Record<string, string> = { purchase: 'Purchases', gift_sent: 'Gifts Sent', gift_received: 'Gifts Received', earnings: 'Earnings', refund: 'Refunds' }
    return Array.from(map.entries()).map(([k, v], i) => ({ label: labels[k] || k.replace(/_/g, ' '), value: v, color: palette[i % palette.length] }))
  }, [transactions])

  return (
    <section className="wallet-analytics-grid" aria-label="Wallet analytics">
      <article className="wallet-panel wallet-panel--wide">
        <div className="wallet-panel-head">
          <div className="wallet-panel-title-wrap">
            <div className="wallet-panel-icon"><BarChart3 size={18} /></div>
            <div>
              <p className="wallet-panel-kicker">Wallet Activity Overview</p>
              <h2 className="wallet-panel-title">Income vs outgoing</h2>
            </div>
          </div>
          <div className="wallet-segmented" role="group" aria-label="Date range">
            <button type="button" className={range === 'monthly' ? 'active' : ''} onClick={() => setRange('monthly')} aria-pressed={range === 'monthly'}>Monthly</button>
            <button type="button" className={range === 'yearly' ? 'active' : ''} onClick={() => setRange('yearly')} aria-pressed={range === 'yearly'}>Yearly</button>
          </div>
        </div>
        {loading ? <div className="wallet-chart-empty">Loading activity…</div> : hasHistory ? (<><div className="wallet-legend"><span><i className="dot dot--in" /> Incoming</span><span><i className="dot dot--out" /> Outgoing</span></div><BarChart buckets={buckets} /></>) : <div className="wallet-chart-empty">No wallet activity yet. Purchases and coin activity will appear here once available.</div>}
      </article>

      <article className="wallet-panel">
        <div className="wallet-panel-head">
          <div className="wallet-panel-title-wrap">
            <div className="wallet-panel-icon wallet-panel-icon--violet"><PieChart size={18} /></div>
            <div>
              <p className="wallet-panel-kicker">Transaction Distribution</p>
              <h2 className="wallet-panel-title">By category</h2>
            </div>
          </div>
        </div>
        {loading ? <div className="wallet-chart-empty">Loading distribution…</div> : distribution.length ? (
          <div className="wallet-donut-wrap">
            <DonutChart segments={distribution} />
            <ul className="wallet-donut-legend">
              {distribution.map((s) => (<li key={s.label}><span className="swatch" style={{ background: s.color }} /> <span className="lbl">{s.label}</span> <strong>{s.value.toLocaleString()}</strong></li>))}
            </ul>
          </div>
        ) : <div className="wallet-chart-empty">No transaction categories to display yet.</div>}
      </article>

      <article className="wallet-panel">
        <div className="wallet-panel-head">
          <div className="wallet-panel-title-wrap">
            <div className="wallet-panel-icon wallet-panel-icon--teal"><TrendingUp size={18} /></div>
            <div>
              <p className="wallet-panel-kicker">Wallet Activity Trend</p>
              <h2 className="wallet-panel-title">Net movement</h2>
            </div>
          </div>
        </div>
        {loading ? <div className="wallet-chart-empty">Loading trend…</div> : hasHistory ? <TrendChart buckets={buckets} /> : <div className="wallet-chart-empty">Trend will appear after your first transactions.</div>}
      </article>
    </section>
  )
}
