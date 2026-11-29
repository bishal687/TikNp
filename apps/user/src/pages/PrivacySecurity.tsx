import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Button, Input } from '../components/ui'
import { PageHero } from '../components/PageArt'
import { BackIcon } from '../components/icons'
export default function PrivacySecurity() {
  const navigate = useNavigate()
  const location = useLocation()
  const [privateAcc, setPrivateAcc] = useState(false)
  const [comments, setComments] = useState('everyone')
  const [dms, setDms] = useState('everyone')
  const goBack = () => location.key === 'default' ? navigate('/settings') : navigate(-1)
  return (
    <div className="p-4 md:p-3 md:p-4 lg:p-6 max-w-3xl mx-auto">
      <header className="sticky top-0 z-30 -mx-4 mb-4 flex min-h-[58px] items-center gap-2 border-b border-[var(--ds-border)] bg-[var(--ds-bg)]/95 px-4 pt-[var(--ds-safe-top)] backdrop-blur-xl md:hidden">
        <button type="button" onClick={goBack} aria-label="Back" className="grid h-10 w-10 shrink-0 place-items-center rounded-full transition hover:bg-[var(--ds-bg-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">
          <BackIcon size="lg" />
        </button>
        <h1 className="text-base font-bold">Privacy &amp; security</h1>
      </header>
      <PageHero variant="orbit" compact eyebrow="Settings" title="Privacy & security" subtitle="Control who can see and interact with you." className="mb-5 hidden md:block" actions={<button type="button" onClick={goBack} aria-label="Back" className="grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-white/10 text-white backdrop-blur-md transition-colors hover:bg-white/15"><BackIcon size={18} /></button>} />
      <section className="mb-6">
        <h2 className="font-semibold mb-2">Privacy</h2>
        <div className="flex items-center justify-between py-2"><span className="text-sm">Private account</span><button onClick={()=>setPrivateAcc(!privateAcc)} className={`w-10 h-6 rounded-full transition ${privateAcc?'bg-[var(--ds-accent)]':'bg-[var(--ds-surface-elevated)]'}`}>          <span className={`block w-4 h-4 rounded-full bg-[var(--ds-text-primary)] shadow-sm transition ${privateAcc?'translate-x-5':'translate-x-1'}`} /></button></div>
        <label className="block mt-3"><span className="text-xs text-[var(--ds-text-secondary)] mb-1 block">Who can comment</span><select value={comments} onChange={e=>setComments(e.target.value)} className="w-full bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] rounded-xl px-4 py-2.5 text-[var(--ds-text-primary)]"><option value="everyone">Everyone</option><option value="followers">Followers</option><option value="none">No one</option></select></label>
        <label className="block mt-3"><span className="text-xs text-[var(--ds-text-secondary)] mb-1 block">Who can message</span><select value={dms} onChange={e=>setDms(e.target.value)} className="w-full bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] rounded-xl px-4 py-2.5 text-[var(--ds-text-primary)]"><option value="everyone">Everyone</option><option value="followers">Followers</option><option value="none">No one</option></select></label>
      </section>
      <section className="mb-6">
        <h2 className="font-semibold mb-2">Security</h2>
        <Input label="Current password" type="password" placeholder="••••••••" />
        <Input label="New password" type="password" placeholder="••••••••" className="mt-2" />
        <Button className="mt-3">Change password (demo)</Button>
        <p className="text-xs text-[var(--ds-text-muted)] mt-2">Demo only — no real auth.</p>
      </section>
      <section>
        <h2 className="font-semibold mb-2">Blocked accounts</h2>
        <Button variant="secondary" onClick={() => navigate('/settings/blocked')}>Manage blocked accounts</Button>
      </section>
    </div>
  )
}
