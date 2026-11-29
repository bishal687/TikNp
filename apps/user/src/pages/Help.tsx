import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, EmptyState } from '../components/ui'
import { PageHero } from '../components/PageArt'
import { FormSearchIcon, FormCloseIcon, ChevronDownIcon, FormUserIcon, FormShieldIcon, FormVideoIcon, CoinsIcon, FormBellIcon, BookOpenIcon, FormWarningIcon, FormMailIcon, FileTextIcon, TicketIcon, FormSendIcon, FormSuccessIcon, LoadingIcon } from '../components/icons'

type Category = { id: string; title: string; desc: string; icon: any; count: number }

const categories: Category[] = [
  { id: 'account', title: 'Account and Login', desc: 'Registration, login, password reset, and account recovery.', icon: FormUserIcon, count: 6 },
  { id: 'privacy', title: 'Privacy and Security', desc: 'Blocking, reporting, privacy settings, and safety.', icon: FormShieldIcon, count: 5 },
  { id: 'videos', title: 'Videos and Uploads', desc: 'Upload formats, processing, editing, and deletion.', icon: FormVideoIcon, count: 6 },
  { id: 'coins', title: 'Coins and Payments', desc: 'Purchasing coins, payment methods, and transactions.', icon: CoinsIcon, count: 6 },
  { id: 'earnings', title: 'Creator Earnings', desc: 'Earnings, payouts, and withdrawal.', icon: CoinsIcon, count: 4 },
  { id: 'notifications', title: 'Notifications', desc: 'Notification settings and delivery issues.', icon: FormBellIcon, count: 3 },
  { id: 'guidelines', title: 'Community Guidelines', desc: 'Rules, enforcement, and appeals.', icon: BookOpenIcon, count: 4 },
  { id: 'technical', title: 'Technical Problems', desc: 'Bugs, playback, and app issues.', icon: FormWarningIcon, count: 5 },
]

type FaqItem = { q: string; a: string; category: string }

const faqs: FaqItem[] = [
  { category: 'Account and Login', q: 'How do I create an account?', a: 'Use the registration form with your full name, username, email, password, and date of birth.' },
  { category: 'Account and Login', q: 'How do I reset my password?', a: 'Use the Forgot Password flow from the login screen and follow the recovery instructions.' },
  { category: 'Account and Login', q: 'Why is my login temporarily locked?', a: 'After 5 failed login attempts within 1 minute, login is temporarily locked for 1 minute. You can also use Forgot Password to recover.' },
  { category: 'Account and Login', q: 'How can I update my account information?', a: 'Open your Profile and use Edit Profile to update your name, username, bio, and other details.' },
  { category: 'Videos and Uploads', q: 'How do I upload a video?', a: 'Use the Create action, select your video, add details, and publish.' },
  { category: 'Videos and Uploads', q: 'What media formats are supported?', a: 'Common video formats are supported. Check upload requirements in the app for specifics.' },
  { category: 'Videos and Uploads', q: 'How do I delete my video?', a: 'Open the video, use the more options menu, and choose delete. Confirmation is required.' },
  { category: 'Videos and Uploads', q: 'Why is my video still processing?', a: 'Processing time depends on file size and server load. Try again later if it persists.' },
  { category: 'Coins and Payments', q: 'How do I purchase coins?', a: 'Open Wallet, choose a coin package, and complete checkout with a supported payment method.' },
  { category: 'Coins and Payments', q: 'Which payment methods are supported?', a: 'Supported methods include Khalti, eSewa, and bank payments where integrated.' },
  { category: 'Coins and Payments', q: 'What happens if a payment fails?', a: 'Failed payments are not credited. Check transaction history and retry with a valid method.' },
  { category: 'Coins and Payments', q: 'How can I view my transaction history?', a: 'Open Wallet and choose Transaction History.' },
  { category: 'Privacy and Security', q: 'How do I block a user?', a: 'Use the more options menu on a profile and choose Block account.' },
  { category: 'Privacy and Security', q: 'How do I report inappropriate content?', a: 'Use the report option on posts, profiles, or posts.' },
  { category: 'Privacy and Security', q: 'How can I make my account private?', a: 'Privacy settings are managed in Settings > Privacy where supported.' },
  { category: 'Privacy and Security', q: 'How do I report harassment?', a: 'Use the report form with the harassment category and provide details.' },
]

type Article = { id: string; title: string; category: string; content: string }

const articles: Article[] = [
  { id: 'a1', title: 'Getting started with TikNP', category: 'Account and Login', content: 'Create an account, set up your profile, and start exploring videos.' },
  { id: 'a2', title: 'Uploading your first video', category: 'Videos and Uploads', content: 'Use the Create button, choose a video, add a caption and hashtags, then publish.' },
  { id: 'a3', title: 'Understanding coins and gifts', category: 'Coins and Payments', content: 'Coins are virtual credits used to send gifts. Purchases are processed in NPR.' },
  { id: 'a5', title: 'Staying safe on TikNP', category: 'Privacy and Security', content: 'Block, report, and adjust privacy settings to control your experience.' },
  { id: 'a6', title: 'Reporting a problem', category: 'Technical Problems', content: 'Use the report form below with a clear description and category.' },
]

type Ticket = { id: string; subject: string; category: string; status: 'Open' | 'In Progress' | 'Resolved'; created: string }

const initialTickets: Ticket[] = [
  { id: 'TK-1024', subject: 'Video not playing', category: 'Technical Problems', status: 'In Progress', created: '2026-10-29' },
  { id: 'TK-1019', subject: 'Coin purchase pending', category: 'Coins and Payments', status: 'Open', created: '2026-10-28' },
]

const reportCategories = [
  'Login problem', 'Account problem', 'Video upload problem', 'Video playback problem',
  'Coins or payment problem', 'Gift problem', 'Messaging problem',
  'Notifications problem', 'Bug or technical issue', 'Other',
]

export default function Help() {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [activeCategory, setActiveCategory] = useState<string | null>(null)
  const [openFaq, setOpenFaq] = useState<string | null>(null)
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null)

  // Report form
  const [reportCategory, setReportCategory] = useState(reportCategories[0])
  const [reportTitle, setReportTitle] = useState('')
  const [reportDesc, setReportDesc] = useState('')
  const [reportRef, setReportRef] = useState('')
  const [reportErrors, setReportErrors] = useState<Record<string, string>>({})
  const [reportSubmitting, setReportSubmitting] = useState(false)
  const [reportSuccess, setReportSuccess] = useState<string | null>(null)

  const [tickets, setTickets] = useState<Ticket[]>(initialTickets)

  const filteredArticles = articles.filter(a => {
    const q = query.trim().toLowerCase()
    if (activeCategory && a.category !== activeCategory) return false
    if (!q) return true
    return a.title.toLowerCase().includes(q) || a.content.toLowerCase().includes(q) || a.category.toLowerCase().includes(q)
  })

  const filteredFaqs = faqs.filter(f => {
    const q = query.trim().toLowerCase()
    if (activeCategory && f.category !== activeCategory) return false
    if (!q) return true
    return f.q.toLowerCase().includes(q) || f.a.toLowerCase().includes(q)
  })

  const submitReport = () => {
    const errs: Record<string, string> = {}
    if (!reportTitle.trim()) errs.title = 'Title is required.'
    if (!reportDesc.trim()) errs.desc = 'Description is required.'
    setReportErrors(errs)
    if (Object.keys(errs).length) return
    setReportSubmitting(true)
    setTimeout(() => {
      const id = 'REP-' + Math.floor(1000 + Math.random() * 9000)
      setReportSuccess(id)
      setReportSubmitting(false)
      setReportTitle('')
      setReportDesc('')
      setReportRef('')
    }, 600)
  }

  const createTicket = () => {
    if (!reportSuccess) return
    const t: Ticket = {
      id: 'TK-' + Math.floor(1000 + Math.random() * 9000),
      subject: reportTitle || 'Support request',
      category: reportCategory,
      status: 'Open',
      created: new Date().toISOString().slice(0, 10),
    }
    setTickets(prev => [t, ...prev])
  }

  return (
    <div className="h-full flex">
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-6xl mx-auto px-4 md:px-6 py-6 space-y-8">
          {/* Hero */}
          <PageHero
            variant="spark"
            eyebrow="TikNP Help Center"
            title="How can we help you?"
            subtitle="Search articles, browse categories, and get support for your TikNP account."
          />
          <div className="relative overflow-hidden rounded-[var(--ds-radius-lg)] bg-[var(--ds-surface)] border border-[var(--ds-border)] p-6 md:p-10">
            <div className="relative max-w-2xl">
              <div className="mt-5 relative">
                <FormSearchIcon size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--ds-text-secondary)]" />
                <input
                  value={query}
                  onChange={e => setQuery(e.target.value)}
                  placeholder="Search help articles and FAQs..."
                  className="w-full bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] rounded-lg md:rounded-2xl pl-11 pr-10 py-3.5 text-[var(--ds-text-primary)] placeholder-[var(--ds-text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)] focus:border-transparent transition"
                />
                {query && (
                  <button onClick={() => setQuery('')} className="absolute right-4 top-1/2 -translate-y-1/2 text-[var(--ds-text-secondary)] hover:text-[var(--ds-text-primary)]">
                    <FormCloseIcon size={16} />
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2 mt-3">
                {['Login locked', 'Upload video', 'Buy coins', 'Report content'].map(t => (
                  <button key={t} onClick={() => setQuery(t)} className="text-xs px-3 py-1.5 rounded-full bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] text-[var(--ds-text-secondary)] hover:text-[var(--ds-text-primary)] hover:border-[var(--ds-accent)]/40 transition">
                    {t}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Categories */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-semibold text-[var(--ds-text-primary)]">Browse categories</h2>
              {activeCategory && (
                <button onClick={() => setActiveCategory(null)} className="text-xs text-[var(--ds-accent)] hover:underline">Clear filter</button>
              )}
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {categories.map(c => {
                const Icon = c.icon
                return (
                  <button
                    key={c.id}
                    onClick={() => setActiveCategory(activeCategory === c.id ? null : c.id)}
                    className={`text-left p-4 rounded-lg md:rounded-2xl border transition ${
                      activeCategory === c.id
                        ? 'border-[var(--ds-accent)] bg-[var(--ds-accent)]/10'
                        : 'border-[var(--ds-border)] surface-elevated hover:border-[var(--ds-accent)]/40'
                    }`}
                  >
                    <div className="flex items-center gap-3 mb-2">
                      <div className="w-10 h-10 rounded-xl bg-[var(--ds-accent)]/10 flex items-center justify-center text-[var(--ds-accent)]">
                        <Icon size={18} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-sm text-[var(--ds-text-primary)] truncate">{c.title}</p>
                        <p className="text-xs text-[var(--ds-text-secondary)]">{c.count} articles</p>
                      </div>
                    </div>
                    <p className="text-xs text-[var(--ds-text-secondary)]/80 line-clamp-2">{c.desc}</p>
                  </button>
                )
              })}
            </div>
          </section>

          {/* Articles */}
          <section>
            <h2 className="text-lg font-semibold text-[var(--ds-text-primary)] mb-3">Help articles</h2>
            {filteredArticles.length === 0 ? (
              <EmptyState title="No articles found" desc="Try different keywords or clear the category filter." />
            ) : (
              <div className="grid md:grid-cols-2 gap-3">
                {filteredArticles.map(a => (
                  <button
                    key={a.id}
                    onClick={() => setSelectedArticle(a)}
                    className="text-left p-4 rounded-lg md:rounded-2xl surface-elevated border border-[var(--ds-border)] hover:border-[var(--ds-accent)]/40 transition"
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <FileTextIcon size={14} className="text-[var(--ds-accent-secondary)]" />
                      <span className="text-xs text-[var(--ds-text-secondary)]">{a.category}</span>
                    </div>
                    <p className="font-semibold text-sm text-[var(--ds-text-primary)]">{a.title}</p>
                    <p className="text-xs text-[var(--ds-text-secondary)]/80 mt-1 line-clamp-2">{a.content}</p>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Article detail */}
          {selectedArticle && (
            <section className="rounded-lg md:rounded-2xl surface-elevated border border-[var(--ds-border)] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs text-[var(--ds-text-secondary)]">{selectedArticle.category}</p>
                  <h3 className="text-lg font-semibold text-[var(--ds-text-primary)]">{selectedArticle.title}</h3>
                </div>
                <button onClick={() => setSelectedArticle(null)} className="p-2 rounded-full hover:bg-[var(--ds-surface-elevated)] text-[var(--ds-text-secondary)]">
                  <FormCloseIcon size={16} />
                </button>
              </div>
              <p className="text-sm text-[var(--ds-text-secondary)] leading-relaxed">{selectedArticle.content}</p>
              <div className="flex items-center gap-2 pt-2">
                <span className="text-xs text-[var(--ds-text-secondary)]">Was this helpful?</span>
                <Button variant="secondary" className="text-xs px-3 py-1">Yes</Button>
                <Button variant="ghost" className="text-xs px-3 py-1">No</Button>
              </div>
            </section>
          )}

          {/* FAQ */}
          <section>
            <h2 className="text-lg font-semibold text-[var(--ds-text-primary)] mb-3">Frequently asked questions</h2>
            {filteredFaqs.length === 0 ? (
              <EmptyState title="No FAQs found" desc="Try different keywords." />
            ) : (
              <div className="space-y-2">
                {filteredFaqs.map((f, i) => {
                  const key = f.q + i
                  const open = openFaq === key
                  return (
                    <div key={key} className="rounded-lg md:rounded-2xl surface-elevated border border-[var(--ds-border)] overflow-hidden">
                      <button
                        onClick={() => setOpenFaq(open ? null : key)}
                        className="w-full flex items-center justify-between gap-3 p-4 text-left hover:bg-[var(--ds-surface-elevated)] transition"
                      >
                        <span className="text-sm font-medium text-[var(--ds-text-primary)]">{f.q}</span>
                        <ChevronDownIcon size={16} className={`text-[var(--ds-text-secondary)] transition-transform ${open ? 'rotate-180' : ''}`} />
                      </button>
                      {open && (
                        <div className="px-4 pb-4 text-sm text-[var(--ds-text-secondary)] leading-relaxed border-t border-[var(--ds-border)]/60 pt-3">
                          {f.a}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </section>

          {/* Report a problem */}
          <section className="rounded-lg md:rounded-2xl surface-elevated border border-[var(--ds-border)] p-5 space-y-4">
            <div className="flex items-center gap-2">
              <FormWarningIcon size={18} className="text-[var(--ds-warning)]" />
              <h2 className="text-lg font-semibold text-[var(--ds-text-primary)]">Report a problem</h2>
            </div>
            {reportSuccess ? (
              <div className="rounded-xl bg-[var(--ds-success)]/10 border border-[var(--ds-success)]/30 p-4 text-sm text-[var(--ds-success)] space-y-2">
                <div className="flex items-center gap-2 font-semibold">
                  <FormSuccessIcon size={16} /> Report submitted (demo)
                </div>
                <p>Reference: {reportSuccess}</p>
                <div className="flex gap-2 pt-1">
                  <Button variant="secondary" className="text-xs px-3 py-1.5" onClick={() => { setReportSuccess(null) }}>Submit another</Button>
                  <Button variant="ghost" className="text-xs px-3 py-1.5" onClick={() => { createTicket(); setReportSuccess(null) }}>Create ticket (demo)</Button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <label className="text-xs text-[var(--ds-text-secondary)] mb-1 block">Category</label>
                  <select
                    value={reportCategory}
                    onChange={e => setReportCategory(e.target.value)}
                    className="w-full bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] rounded-xl px-3 py-2 text-sm text-[var(--ds-text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)]"
                  >
                    {reportCategories.map(c => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-[var(--ds-text-secondary)] mb-1 block">Title</label>
                  <input
                    value={reportTitle}
                    onChange={e => setReportTitle(e.target.value)}
                    placeholder="Short summary of the issue"
                    className="w-full bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] rounded-xl px-3 py-2 text-sm text-[var(--ds-text-primary)] placeholder-[var(--ds-text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)]"
                  />
                  {reportErrors.title && <p className="text-xs text-[var(--ds-error)] mt-1">{reportErrors.title}</p>}
                </div>
                <div>
                  <label className="text-xs text-[var(--ds-text-secondary)] mb-1 block">Description</label>
                  <textarea
                    value={reportDesc}
                    onChange={e => setReportDesc(e.target.value)}
                    rows={4}
                    placeholder="Describe what happened and what you expected"
                    className="w-full bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] rounded-xl px-3 py-2 text-sm text-[var(--ds-text-primary)] placeholder-[var(--ds-text-secondary)] resize-none focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)]"
                  />
                  {reportErrors.desc && <p className="text-xs text-[var(--ds-error)] mt-1">{reportErrors.desc}</p>}
                </div>
                <div>
                  <label className="text-xs text-[var(--ds-text-secondary)] mb-1 block">Related reference (optional)</label>
                  <input
                    value={reportRef}
                    onChange={e => setReportRef(e.target.value)}
                    placeholder="Video ID, username, or transaction ID"
                    className="w-full bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)] rounded-xl px-3 py-2 text-sm text-[var(--ds-text-primary)] placeholder-[var(--ds-text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--ds-accent)]"
                  />
                </div>
                <div className="flex justify-end">
                  <Button onClick={submitReport} disabled={reportSubmitting}>
                    {reportSubmitting ? <LoadingIcon size={14} className="animate-spin" /> : <FormSendIcon size={14} />} Submit report
                  </Button>
                </div>
              </div>
            )}
          </section>

          {/* Support tickets */}
          <section className="rounded-lg md:rounded-2xl surface-elevated border border-[var(--ds-border)] p-5 space-y-3">
            <div className="flex items-center gap-2">
              <TicketIcon size={18} className="text-[var(--ds-accent-secondary)]" />
              <h2 className="text-lg font-semibold text-[var(--ds-text-primary)]">My support tickets (demo)</h2>
            </div>
            <p className="text-xs text-[var(--ds-text-secondary)]/80">Ticket backend is not connected; this is a frontend-only preview.</p>
            {tickets.length === 0 ? (
              <EmptyState title="No tickets" desc="Submitted reports can be tracked here when a backend is available." />
            ) : (
              <div className="space-y-2">
                {tickets.map(t => (
                  <div key={t.id} className="flex items-center gap-3 p-3 rounded-xl bg-[var(--ds-surface-elevated)] border border-[var(--ds-border)]">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-[var(--ds-text-primary)] truncate">{t.subject}</p>
                      <p className="text-xs text-[var(--ds-text-secondary)]">{t.id} · {t.category} · {t.created}</p>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${
                      t.status === 'Resolved' ? 'bg-[var(--ds-success)]/15 text-[var(--ds-success)]' :
                      t.status === 'In Progress' ? 'bg-[var(--ds-accent-secondary)]/15 text-[var(--ds-accent-secondary)]' :
                      'bg-[var(--ds-warning)]/15 text-[var(--ds-warning)]'
                    }`}>
                      {t.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Community guidelines + contact */}
          <div className="grid md:grid-cols-2 gap-3">
            <section className="rounded-lg md:rounded-2xl surface-elevated border border-[var(--ds-border)] p-5 space-y-2">
              <div className="flex items-center gap-2">
                <BookOpenIcon size={18} className="text-[var(--ds-accent)]" />
                <h2 className="text-lg font-semibold text-[var(--ds-text-primary)]">Community Guidelines</h2>
              </div>
              <p className="text-sm text-[var(--ds-text-secondary)]">Read the official rules for respectful behavior and content on TikNP.</p>
              <Button variant="secondary" className="text-xs px-3 py-1.5" onClick={() => navigate('/settings/guidelines')}>
                View guidelines
              </Button>
            </section>
            <section className="rounded-lg md:rounded-2xl surface-elevated border border-[var(--ds-border)] p-5 space-y-2">
              <div className="flex items-center gap-2">
                <FormMailIcon size={18} className="text-[var(--ds-accent-secondary)]" />
                <h2 className="text-lg font-semibold text-[var(--ds-text-primary)]">Contact support</h2>
              </div>
              <p className="text-sm text-[var(--ds-text-secondary)]">
                No official support channel is configured in this prototype. Contact information will be available when configured by administrators.
              </p>
              <div className="text-xs text-[var(--ds-text-secondary)]/60">Status: unavailable</div>
            </section>
          </div>
        </div>
      </div>
    </div>
  )
}
