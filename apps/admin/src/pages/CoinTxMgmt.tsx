export default function CoinTxMgmt() {
  return (
    <div className="p-4 md:p-6">
      <h1 className="tn-display font-bold tracking-tight mb-4 bg-[var(--ds-gradient-text)] bg-clip-text text-transparent">Coin transactions (demo)</h1>
      <div className="space-y-2">
        {[1,2,3].map(i => (
          <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-[var(--ds-glass)] text-sm">
            <span>TX-{1000+i} · purchase</span>
            <span className="font-semibold">NPR {[500,1000,250][i-1]}</span>
            <span className="text-xs text-[var(--ds-success)]">completed</span>
          </div>
        ))}
      </div>
    </div>
  )
}
