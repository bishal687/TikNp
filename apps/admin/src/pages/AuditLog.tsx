export default function AuditLog() {
  return (
    <div className="p-4 md:p-6">
      <h1 className="tn-display font-bold tracking-tight mb-4 bg-[var(--ds-gradient-text)] bg-clip-text text-transparent">Audit log (demo)</h1>
      <div className="space-y-2 text-sm">
        <div className="p-3 rounded-xl bg-[var(--ds-glass)]">2026-10-30 09:00 · admin approved payout #1</div>
        <div className="p-3 rounded-xl bg-[var(--ds-glass)]">2026-10-30 08:45 · moderator removed post #2</div>
        <div className="p-3 rounded-xl bg-[var(--ds-glass)]">2026-10-30 08:30 · user suspended @demo1</div>
      </div>
    </div>
  )
}
