export default function PayoutMgmt() {
  return (
    <div className="p-4 md:p-6">
      <h1 className="tn-display font-bold tracking-tight mb-4 bg-[var(--ds-gradient-text)] bg-clip-text text-transparent">Payout review (demo)</h1>
      <div className="space-y-2">
        {[1,2].map(i => (
          <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-[var(--ds-glass)]">
            <div><p className="text-sm font-medium">Creator #{i}</p><p className="text-xs text-[var(--ds-text-muted)]">NPR 2,000 · pending</p></div>
            <div className="flex gap-2"><button className="text-xs px-3 py-1 rounded-full bg-[var(--ds-gradient-primary)] text-[var(--ds-text-inverse)]">Approve</button><button className="text-xs px-3 py-1 rounded-full bg-[var(--ds-error)] text-[var(--ds-text-inverse)]">Reject</button></div>
          </div>
        ))}
      </div>
    </div>
  )
}
