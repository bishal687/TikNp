import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Tabs } from '../components/ui'
import { BackIcon, FormShieldIcon } from '../components/icons'

type Section = 'Overview' | 'Referrals' | 'Codes' | 'Affiliates' | 'Partnerships' | 'Commissions' | 'Rewards' | 'Payouts' | 'Fraud' | 'Analytics' | 'Reports'

export default function AdminPartnerships() {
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
                <h1 className="tn-display font-bold tracking-tight bg-[var(--ds-gradient-text)] bg-clip-text text-transparent">Affiliate & Partnership Management</h1>
                <p className="text-sm text-[var(--ds-text-muted)]">Manage referrals, affiliates and creator partnerships (demo).</p>
              </div>
            </div>
            <Button variant="secondary" onClick={() => navigate('/admin')} className="text-xs px-3 py-1.5">Back to admin</Button>
          </div>
          <p className="text-xs text-[var(--ds-text-muted)]">All data is demonstration. No real referral rewards or payouts are processed.</p>
          <Tabs tabs={['Overview', 'Referrals', 'Codes', 'Affiliates', 'Partnerships', 'Commissions', 'Rewards', 'Payouts', 'Fraud', 'Analytics', 'Reports']} active={tab} onChange={(t: string) => setTab(t as Section)} />

          {tab === 'Overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-3">
                {[
                  { label: 'Referral registrations', value: '1,240' },
                  { label: 'Successful referrals', value: '892' },
                  { label: 'Active affiliates', value: '34' },
                  { label: 'Creator partnerships', value: '12' },
                  { label: 'Total commissions', value: 'NPR 45K' },
                  { label: 'Pending payouts', value: '8' },
                ].map(m => metric(m.label, m.value))}
              </div>
              <div className="grid md:grid-cols-2 gap-4">
                <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                  <h3 className="font-semibold mb-3">Referral growth (demo)</h3>
                  <div className="flex items-end gap-1 h-28">
                    {[30, 45, 40, 60, 55, 70, 65, 80, 75, 85, 90, 95].map((v, i) => (
                      <div key={i} className="flex-1 bg-[var(--ds-accent)]/40 rounded-t" style={{ height: `${v}%` }} />
                    ))}
                  </div>
                </div>
                <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                  <h3 className="font-semibold mb-3">Recent activity</h3>
                  <div className="space-y-2 text-sm">
                    <div className="p-2 rounded-xl bg-[var(--ds-glass)]">Affiliate application received</div>
                    <div className="p-2 rounded-xl bg-[var(--ds-glass)]">Referral reward issued</div>
                    <div className="p-2 rounded-xl bg-[var(--ds-glass)]">Creator partnership approved</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'Referrals' && (
            <div className="space-y-2">
              {[
                { id: 'ref-1', owner: 'aarav', registrations: 42, qualified: 28, conversion: '66.7%' },
                { id: 'ref-2', owner: 'sita', registrations: 68, qualified: 51, conversion: '75.0%' },
              ].map(r => (
                <div key={r.id} className="flex flex-col md:flex-row md:items-center gap-3 p-4 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                  <div className="flex-1">
                    <p className="text-sm font-medium">{r.id}</p>
                    <p className="text-xs text-[var(--ds-text-muted)]">owner: @{r.owner} · {r.registrations} registrations · {r.qualified} qualified</p>
                  </div>
                  <span className="text-xs text-[var(--ds-accent-2)]">{r.conversion} conversion</span>
                </div>
              ))}
            </div>
          )}

          {tab === 'Codes' && (
            <div className="space-y-2">
              {[
                { code: 'AARAV2026', owner: 'aarav', regs: 42, qualified: 28 },
                { code: 'SITA2026', owner: 'sita', regs: 68, qualified: 51 },
              ].map(c => (
                <div key={c.code} className="flex flex-col md:flex-row md:items-center gap-3 p-4 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                  <div className="flex-1">
                    <p className="text-sm font-medium font-mono">{c.code}</p>
                    <p className="text-xs text-[var(--ds-text-muted)]">@{c.owner} · {c.regs} registrations · {c.qualified} qualified</p>
                  </div>
                  <Button variant="secondary" className="text-xs px-3 py-1.5">Disable</Button>
                </div>
              ))}
            </div>
          )}

          {tab === 'Affiliates' && (
            <div className="space-y-2">
              {[
                { name: 'Nepal Promo', id: 'aff-1', status: 'Approved', referrals: 120, commission: 'NPR 12K' },
                { name: 'Creator Hub', id: 'aff-2', status: 'Pending', referrals: 0, commission: 'NPR 0' },
              ].map(a => (
                <div key={a.id} className="flex flex-col md:flex-row md:items-center gap-3 p-4 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                  <div className="flex-1">
                    <p className="text-sm font-medium">{a.name}</p>
                    <p className="text-xs text-[var(--ds-text-muted)]">{a.id} · {a.referrals} referrals · {a.commission}</p>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full ${a.status === 'Approved' ? 'text-[var(--ds-success)] bg-[var(--ds-success)]/10' : 'text-[var(--ds-warning)] bg-[var(--ds-warning)]/10'}`}>{a.status}</span>
                  <div className="flex gap-2">
                    <Button variant="secondary" className="text-xs px-3 py-1.5">Approve</Button>
                    <Button variant="ghost" className="text-xs px-3 py-1.5">Reject</Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'Partnerships' && (
            <div className="space-y-2">
              {[
                { name: 'Summer creator collab', creators: 5, status: 'Active', start: '2026-10-01', end: '2026-11-01' },
                { name: 'Music showcase', creators: 3, status: 'Pending', start: '2026-11-05', end: '2026-11-20' },
              ].map(p => (
                <div key={p.name} className="flex flex-col md:flex-row md:items-center gap-3 p-4 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                  <div className="flex-1">
                    <p className="text-sm font-medium">{p.name}</p>
                    <p className="text-xs text-[var(--ds-text-muted)]">{p.creators} creators · {p.start} → {p.end}</p>
                  </div>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full ${p.status === 'Active' ? 'text-[var(--ds-success)] bg-[var(--ds-success)]/10' : 'text-[var(--ds-warning)] bg-[var(--ds-warning)]/10'}`}>{p.status}</span>
                </div>
              ))}
            </div>
          )}

          {tab === 'Commissions' && (
            <div className="space-y-2">
              {[
                { id: 'cm-1', affiliate: 'Nepal Promo', amount: 'NPR 2,400', status: 'Approved', date: '2026-10-28' },
                { id: 'cm-2', affiliate: 'Creator Hub', amount: 'NPR 1,200', status: 'Pending', date: '2026-10-29' },
              ].map(c => (
                <div key={c.id} className="flex flex-col md:flex-row md:items-center gap-3 p-4 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                  <div className="flex-1">
                    <p className="text-sm font-medium">{c.id}</p>
                    <p className="text-xs text-[var(--ds-text-muted)]">{c.affiliate} · {c.date}</p>
                  </div>
                  <span className="font-semibold tabular-nums">{c.amount}</span>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full ${c.status === 'Approved' ? 'text-[var(--ds-success)] bg-[var(--ds-success)]/10' : 'text-[var(--ds-warning)] bg-[var(--ds-warning)]/10'}`}>{c.status}</span>
                </div>
              ))}
            </div>
          )}

          {tab === 'Rewards' && (
            <div className="space-y-2">
              {[
                { id: 'rw-1', recipient: 'aarav', type: 'Referral coins', amount: '500 coins', status: 'Issued', date: '2026-10-28' },
                { id: 'rw-2', recipient: 'sita', type: 'Creator bonus', amount: 'NPR 1,000', status: 'Pending', date: '2026-10-29' },
              ].map(r => (
                <div key={r.id} className="flex flex-col md:flex-row md:items-center gap-3 p-4 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                  <div className="flex-1">
                    <p className="text-sm font-medium">{r.type}</p>
                    <p className="text-xs text-[var(--ds-text-muted)]">@{r.recipient} · {r.date}</p>
                  </div>
                  <span className="font-semibold tabular-nums">{r.amount}</span>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full ${r.status === 'Issued' ? 'text-[var(--ds-success)] bg-[var(--ds-success)]/10' : 'text-[var(--ds-warning)] bg-[var(--ds-warning)]/10'}`}>{r.status}</span>
                </div>
              ))}
            </div>
          )}

          {tab === 'Payouts' && (
            <div className="space-y-2">
              {[
                { id: 'po-1', recipient: 'Nepal Promo', amount: 'NPR 2,400', status: 'Completed', date: '2026-10-28' },
                { id: 'po-2', recipient: 'Creator Hub', amount: 'NPR 1,200', status: 'Pending', date: '2026-10-29' },
              ].map(p => (
                <div key={p.id} className="flex flex-col md:flex-row md:items-center gap-3 p-4 rounded-2xl bg-[var(--ds-surface)] border border-[var(--ds-border)]">
                  <div className="flex-1">
                    <p className="text-sm font-medium">{p.id}</p>
                    <p className="text-xs text-[var(--ds-text-muted)]">{p.recipient} · {p.date}</p>
                  </div>
                  <span className="font-semibold tabular-nums">{p.amount}</span>
                  <span className={`text-[10px] px-2 py-0.5 rounded-full ${p.status === 'Completed' ? 'text-[var(--ds-success)] bg-[var(--ds-success)]/10' : 'text-[var(--ds-warning)] bg-[var(--ds-warning)]/10'}`}>{p.status}</span>
                </div>
              ))}
            </div>
          )}

          {tab === 'Fraud' && (
            <div className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
              <p className="text-sm text-[var(--ds-text-muted)]">Fraud monitoring is demonstration only. No automated detection is claimed.</p>
              <div className="mt-3 space-y-2">
                {[
                  { id: 'fr-1', desc: 'Duplicate referral activity detected', risk: 'Medium', date: '2026-10-29' },
                  { id: 'fr-2', desc: 'Repeated reward claim attempt', risk: 'Low', date: '2026-10-28' },
                ].map(f => (
                  <div key={f.id} className="flex items-center gap-3 p-3 rounded-xl bg-[var(--ds-glass)]">
                    <FormShieldIcon size="md" color="warning" />
                    <div className="flex-1">
                      <p className="text-sm">{f.desc}</p>
                      <p className="text-xs text-[var(--ds-text-muted)]">{f.id} · {f.date}</p>
                    </div>
                    <span className={`text-[10px] px-2 py-0.5 rounded-full ${f.risk === 'Medium' ? 'text-[var(--ds-warning)] bg-[var(--ds-warning)]/10' : 'text-[var(--ds-text-muted)] bg-[var(--ds-glass)]'}`}>{f.risk}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'Analytics' && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: 'Referral registrations', value: '1,240' },
                { label: 'Qualified referrals', value: '892' },
                { label: 'Conversion rate', value: '71.9%' },
                { label: 'Total commissions', value: 'NPR 45K' },
              ].map(m => (
                <div key={m.label} className="bg-[var(--ds-surface)] border border-[var(--ds-border)] rounded-2xl p-4">
                  <p className="text-xs text-[var(--ds-text-muted)]">{m.label}</p>
                  <p className="text-xl font-bold tabular-nums mt-1">{m.value}</p>
                </div>
              ))}
            </div>
          )}

          {tab === 'Reports' && (
            <div className="space-y-3">
              {['Referral performance', 'Affiliate report', 'Creator partnership report', 'Commission report', 'Payout report'].map(r => (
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
