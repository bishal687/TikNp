import { Clock, Info, Shield } from 'lucide-react'

interface WithdrawalSectionProps {
  className?: string
}

export function WithdrawalSection({ className = '' }: WithdrawalSectionProps) {
  return (
    <section className={`wallet-withdrawal-section ${className}`}>
      <div className="wallet-withdrawal-card">
        <div className="wallet-withdrawal-unavailable">
          <div className="wallet-withdrawal-icon bg-[var(--ds-surface-elevated)] border-[var(--ds-border)] text-[var(--ds-text-muted)]">
            <Clock size={28} />
          </div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] text-[11px] font-semibold text-[var(--ds-text-muted)] mb-3">
            <Info size={12} className="text-[var(--ds-warning)]" />
            Coming soon
          </div>
          <h3 className="wallet-withdrawal-title">Withdrawals are not available yet</h3>
          <p className="wallet-withdrawal-desc">
            TikNP coins are virtual credits for sending gifts during LIVE streams and cannot be
            withdrawn as cash. Creator earnings withdrawals will be introduced later with clear
            terms and eligibility.
          </p>
          <div className="mt-4 inline-flex items-center gap-2 text-xs text-[var(--ds-text-muted)] px-3 py-2 rounded-xl bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)]">
            <Shield size={14} className="text-[var(--ds-success)]" />
            Transparent policy-first rollout
          </div>
        </div>
      </div>
    </section>
  )
}
