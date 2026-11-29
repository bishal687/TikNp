import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Avatar, Button, EmptyState } from '../components/ui'
import { PageHero } from '../components/PageArt'
import { users } from '../data/demo'
import { BackIcon, FormCheckIcon, FormCloseIcon, ShieldOffIcon, FormClockIcon } from '../components/icons'

type Request = { id: string; user: typeof users[number]; preview: string; ts: number }

const initialRequests: Request[] = users.map((u, i) => ({
  id: `r${i + 1}`,
  user: u,
  preview: i % 2 === 0 ? 'Hey! Loved your latest video' : 'Can we collaborate?',
  ts: Date.now() - i * 3600000,
}))

export default function MessageRequests() {
  const navigate = useNavigate()
  const [requests, setRequests] = useState<Request[]>(initialRequests)
  const [blocked, setBlocked] = useState<Set<string>>(new Set())

  const accept = (id: string) => setRequests(prev => prev.filter(r => r.id !== id))
  const decline = (id: string) => setRequests(prev => prev.filter(r => r.id !== id))
  const block = (id: string, userId: string) => {
    setBlocked(prev => new Set(prev).add(userId))
    setRequests(prev => prev.filter(r => r.id !== id))
  }

  const visible = requests.filter(r => !blocked.has(r.user.id))

  return (
    <div className="h-full flex flex-col overflow-hidden bg-[var(--ds-bg)] text-[var(--ds-text-primary)] relative">
      <div className="relative z-10 shrink-0 px-3 md:px-6 pt-3 md:pt-4">
        <div className="max-w-3xl mx-auto w-full">
          <PageHero
            variant="orbit"
            compact
            eyebrow="Inbox"
            title="Message requests"
            subtitle={`${visible.length} pending request${visible.length !== 1 ? 's' : ''}`}
            actions={
              <button onClick={() => navigate('/inbox')} className="grid h-10 w-10 place-items-center rounded-full border border-white/15 bg-white/10 text-white backdrop-blur-md transition-colors hover:bg-white/15" aria-label="Back to inbox">
                <BackIcon size={18} />
              </button>
            }
          />
        </div>
      </div>

      <div className="relative z-10 flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto w-full px-3 md:px-6 py-4 md:py-6">
          {visible.length === 0 ? (
            <div className="rounded-[var(--ds-radius-lg)] border border-[var(--ds-border)] bg-[var(--ds-surface)] p-6 md:p-8">
              <EmptyState
                title="No message requests"
                desc="When someone you don't follow messages you, their request will appear here."
              />
            </div>
          ) : (
            <div className="space-y-2 md:space-y-3">
              {visible.map(r => (
                <div key={r.id} className="p-3 md:p-4 rounded-[var(--ds-radius-lg)] border border-[var(--ds-border)] bg-[var(--ds-surface)] hover:border-[rgba(var(--ds-accent-rgb),0.3)] transition-colors">
                  <div className="flex items-start gap-3 md:gap-4 mb-3 md:mb-4">
                    <div className="relative shrink-0">
                      <Avatar src={r.user.avatar} size={48} alt={r.user.name} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-sm md:text-base font-semibold truncate">{r.user.name}</span>
                        <span className="text-xs md:text-sm text-[var(--ds-text-muted)]">@{r.user.username}</span>
                      </div>
                      <p className="text-sm md:text-base text-[var(--ds-text-secondary)] mt-2 leading-relaxed">{r.preview}</p>
                      <p className="text-xs md:text-sm text-[var(--ds-text-muted)] mt-2 flex items-center gap-1.5">
                        <FormClockIcon size="sm" /> {new Date(r.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <Button onClick={() => accept(r.id)} className="text-xs md:text-sm px-3 md:px-4 py-2 md:py-2.5 h-10 md:h-11">
                      <FormCheckIcon size="sm" /> Accept
                    </Button>
                    <Button variant="outline" onClick={() => decline(r.id)} className="text-xs md:text-sm px-3 md:px-4 py-2 md:py-2.5 h-10 md:h-11">
                      <FormCloseIcon size="sm" /> Decline
                    </Button>
                    <Button variant="ghost" onClick={() => block(r.id, r.user.id)} className="text-xs md:text-sm px-3 md:px-4 py-2 md:py-2.5 h-10 md:h-11 text-[var(--ds-error)] hover:bg-[rgba(var(--ds-accent-rgb),0.1)]">
                      <ShieldOffIcon size="sm" color="inherit" /> Block
                    </Button>
                  </div>
                  <p className="mt-2 md:mt-3 text-xs md:text-sm text-[var(--ds-text-muted)]">
                    Accepting allows the conversation to continue according to existing messaging rules (demo).
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}