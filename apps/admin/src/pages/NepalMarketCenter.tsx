import { useState } from 'react'
import { FormGlobeIcon, FormCreditCardIcon, CoinsIcon, MapPinIcon, FormWarningIcon, FormInfoIcon, FormChevronRightIcon } from '../components/icons'

const tabs = [
  'Overview', 'Market Config', 'Localization', 'Payment Providers',
  'Payment Operations', 'Coin Purchases', 'Regional Analytics', 'Creator & Monetization',
  'Business Reports', 'Operational Alerts', 'Policy Reference',
]

const missing = [
  'Regional user and engagement analytics APIs',
  'Khalti/eSewa/bank payment provider status and webhook history',
  'Payment reconciliation and transaction detail APIs',
  'Coin purchase accounting and 10% fee reporting from backend',
  'Regional creator analytics',
  'Report generation and export services',
  'Operational alerting and acknowledgment APIs',
  'Translation resource and localization status APIs',
]

export default function NepalMarketCenter() {
  const [active, setActive] = useState('Overview')

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <div className="p-2.5 rounded-xl bg-[var(--ds-accent)]/15 text-[var(--ds-accent)]">
          <FormGlobeIcon size={22} />
        </div>
        <div>
          <h1 className="tn-display font-bold tracking-tight bg-[var(--ds-gradient-text)] bg-clip-text text-transparent">Nepal Market Management Center</h1>
          <p className="text-sm text-[var(--ds-text-muted)]">Regional operations, payments, localization, and market analytics for Nepal.</p>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1 border-b border-[var(--ds-border)]">
        {tabs.map(t => (
          <button
            key={t}
            onClick={() => setActive(t)}
            className={`px-3 py-2 text-xs font-medium whitespace-nowrap rounded-t-lg transition ${
              active === t ? 'text-[var(--ds-accent)] border-b-2 border-[var(--ds-accent)]' : 'text-[var(--ds-text-muted)] hover:text-[var(--ds-text-primary)]'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Market config (static reference) */}
      <div className="rounded-2xl border border-[var(--ds-border)] bg-[var(--ds-surface)] p-6 space-y-4">
        <div className="flex items-center gap-2">
          <MapPinIcon size={18} className="text-[var(--ds-text-muted)]" />
          <h2 className="font-semibold">Nepal market configuration (reference)</h2>
        </div>
        <p className="text-xs text-[var(--ds-text-muted)]">Server-side configuration is the source of truth. Values below are the approved defaults.</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[
            ['Market name', 'Nepal'],
            ['Country code', 'NP'],
            ['Currency', 'NPR (Rs.)'],
            ['Timezone', 'Asia/Kathmandu (UTC+05:45)'],
            ['Date format', 'YYYY-MM-DD'],
            ['Number format', '1,234.56'],
            ['Market status', 'Active'],
            ['Client language', 'Single language (approved architecture)'],
          ].map(([k, v]) => (
            <div key={k} className="flex justify-between p-3 rounded-xl bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] text-sm">
              <span className="text-[var(--ds-text-muted)]">{k}</span>
              <span className="font-medium">{v}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Unavailable capabilities */}
      <div className="rounded-2xl border border-[var(--ds-border)] bg-[var(--ds-surface)] p-6 space-y-4">
        <div className="flex items-center gap-2 text-[var(--ds-warning)]">
          <FormWarningIcon size={18} />
          <h2 className="font-semibold">{active} â€” Backend capability required</h2>
        </div>
        <p className="text-sm text-[var(--ds-text-muted)]">
          This prototype does not connect to regional analytics, payment providers, reconciliation, or reporting backends.
          Metrics and transactions are not fabricated.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[
            { icon: FormCreditCardIcon, label: 'Payment providers', desc: 'Khalti, eSewa, bank integration status' },
            { icon: CoinsIcon, label: 'Coin purchases', desc: 'Gross value, 10% platform fee, volume' },
            { icon: MapPinIcon, label: 'Regional analytics', desc: 'Users, creators, engagement by region' },
            { icon: FormWarningIcon, label: 'Operational alerts', desc: 'Provider outages, failures, reconciliation' },
          ].map(item => {
            const Icon = item.icon
            return (
              <div key={item.label} className="flex items-start gap-3 p-4 rounded-xl bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)]">
                <Icon size={18} className="text-[var(--ds-text-muted)] mt-0.5" />
                <div>
                  <p className="font-medium text-sm">{item.label}</p>
                  <p className="text-xs text-[var(--ds-text-muted)] mt-0.5">{item.desc}</p>
                  <p className="text-xs text-[var(--ds-error)] mt-1">Unavailable â€” requires backend API</p>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <div className="rounded-2xl border border-[var(--ds-border)] bg-[var(--ds-surface)] p-6 space-y-3">
        <div className="flex items-center gap-2">
          <FormInfoIcon size={18} className="text-[var(--ds-text-muted)]" />
          <h2 className="font-semibold">Missing backend requirements</h2>
        </div>
        <ul className="space-y-1.5">
          {missing.map(m => (
            <li key={m} className="text-sm text-[var(--ds-text-muted)] flex items-start gap-2">
              <FormChevronRightIcon size={14} className="mt-0.5 shrink-0 text-[var(--ds-accent)]" />
              {m}
            </li>
          ))}
        </ul>
        <p className="text-xs text-[var(--ds-text-muted)] pt-2">
          AVYRA's single-language client architecture is preserved. No language selector is introduced.
        </p>
      </div>
    </div>
  )
}
