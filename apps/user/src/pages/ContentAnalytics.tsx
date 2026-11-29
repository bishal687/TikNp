import { PageHero } from '../components/PageArt'
export default function ContentAnalytics() {
  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto">
      <PageHero variant="universe" compact eyebrow="Creator tools" title="Content analytics" subtitle="Performance insights for your videos." className="mb-5" />
      <div className="grid md:grid-cols-4 gap-3">
        {[['Total views','45.2K'],['Avg watch time','12s'],['Engagement rate','8.4%'],['Shares','1.2K']].map(([k,v]) => (
          <div key={k} className="bg-[var(--ds-glass)] rounded-2xl p-4"><p className="text-xs text-[var(--ds-text-muted)]">{k}</p><p className="text-2xl font-bold text-[var(--ds-text-primary)]">{v}</p></div>
        ))}
      </div>
      <p className="text-xs text-[var(--ds-text-muted)] mt-4">Demo data only.</p>
    </div>
  )
}
