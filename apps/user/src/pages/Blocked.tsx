import { users } from '../data/demo'
import { Avatar } from '../components/ui'
import { PageHero } from '../components/PageArt'
export default function Blocked() {
  return (
    <div className="p-4 md:p-3 md:p-4 lg:p-6 max-w-2xl mx-auto">
      <PageHero variant="orbit" compact eyebrow="Privacy" title="Blocked accounts" subtitle="People you have blocked will appear here." className="mb-5" />
      <div className="space-y-2">
        {users.slice(0,2).map(u => (
          <div key={u.id} className="flex items-center gap-3 p-3 rounded-[var(--ds-radius-lg)] bg-[var(--ds-surface)]">
            <Avatar src={u.avatar} size={40} />
            <div className="flex-1"><p className="tn-body-sm font-semibold">@{u.username}</p></div>
            <button className="px-3 py-1.5 tn-small rounded-full bg-[var(--ds-surface-elevated)] text-[var(--ds-text-primary)] hover:bg-[var(--ds-surface)]">Unblock (demo)</button>
          </div>
        ))}
      </div>
      <p className="tn-small text-[var(--ds-text-muted)] mt-4">Demo data.</p>
    </div>
  )
}
