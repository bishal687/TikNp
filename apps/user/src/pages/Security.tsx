import { Button, Input } from '../components/ui'
import { PageHero } from '../components/PageArt'
export default function Security() {
  return (
    <div className="p-4 md:p-3 md:p-4 lg:p-6 max-w-3xl mx-auto">
      <PageHero variant="orbit" compact eyebrow="Settings" title="Security" subtitle="Password and session controls for your account." className="mb-5" />
      <div className="space-y-3">
        <Input label="Current password" type="password" placeholder="••••••••" />
        <Input label="New password" type="password" placeholder="••••••••" />
        <Input label="Confirm new password" type="password" placeholder="••••••••" />
        <Button>Update password (demo)</Button>
      </div>
      <div className="mt-6 bg-[var(--ds-surface)] rounded-lg md:rounded-2xl p-4">
        <p className="font-semibold text-sm mb-2">Active sessions (demo)</p>
        <p className="text-xs text-[var(--ds-text-muted)]">Chrome on Windows · current</p>
        <button className="text-xs text-[var(--ds-error)] mt-2">Sign out other sessions (demo)</button>
      </div>
    </div>
  )
}
