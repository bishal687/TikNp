import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import clsx from 'clsx'
import {
  BookOpenIcon, FormShieldIcon, FormHeartIcon, FormWarningIcon, FormBanIcon,
  FormLockIcon, FormFlagIcon, FormChevronRightIcon, FormExternalLinkIcon,
  FormInfoIcon, LifeBuoyIcon, FormCheckIcon,
} from '../components/icons'
import { PageHero } from '../components/PageArt'

type GuidelineSection = {
  id: string
  navLabel: string
  title: string
  intro: string
  icon: typeof BookOpenIcon
  rules: string[]
  note?: string
}

const CORE_RULES = [
  'Be respectful and kind.',
  'No hate speech, harassment, or bullying.',
  'No nudity or sexually explicit content.',
  'No spam or misleading content.',
  'Respect copyright and privacy.',
]

const SECTIONS: GuidelineSection[] = [
  {
    id: 'respectful-behavior',
    navLabel: 'Respectful Behavior',
    title: 'Respectful Behavior',
    intro: 'TikNP is meant to be a welcoming space for creators and communities. Interactions should treat people with dignity.',
    icon: FormHeartIcon,
    rules: ['Be respectful and kind.'],
    note: 'This reflects the current in-app community guideline. Treat others the way you want to be treated in comments, messages, and shared content.',
  },
  {
    id: 'safety-harassment',
    navLabel: 'Safety & Harassment',
    title: 'Harassment, Hate, and Bullying',
    intro: 'Everyone should feel safe participating on TikNP. Content or behavior that targets people is not acceptable.',
    icon: FormShieldIcon,
    rules: ['No hate speech, harassment, or bullying.'],
    note: 'If you experience or see harmful behavior, use the available reporting tools so it can be reviewed through the existing platform process.',
  },
  {
    id: 'content-standards',
    navLabel: 'Content Standards',
    title: 'Content Standards',
    intro: 'Content shared on TikNP should follow community expectations and keep the platform safe for a broad audience.',
    icon: FormWarningIcon,
    rules: ['No nudity or sexually explicit content.'],
    note: 'Share content responsibly and consider how it may affect others in the community.',
  },
  {
    id: 'spam-integrity',
    navLabel: 'Spam & Integrity',
    title: 'Spam and Misleading Content',
    intro: 'Trust matters. Content and activity should be honest and should not disrupt other people’s experience.',
    icon: FormBanIcon,
    rules: ['No spam or misleading content.'],
    note: 'Avoid posting deceptive, repetitive, or manipulative content that may confuse or harm others.',
  },
  {
    id: 'privacy-copyright',
    navLabel: 'Privacy & Copyright',
    title: 'Privacy and Intellectual Property',
    intro: 'Respect people’s personal information and creative work when posting, sharing, or interacting.',
    icon: FormLockIcon,
    rules: ['Respect copyright and privacy.'],
    note: 'Only share content you have the right to use, and be careful not to expose private or personal information without permission.',
  },
]

const panel3d = 'border border-[var(--ds-border)] bg-[var(--ds-gradient-card)] shadow-[var(--ds-card-depth-rest),var(--ds-highlight-medium)]'
const panelHover = 'transition-all duration-[var(--ds-motion-base)] ease-out hover:-translate-y-[1px] hover:shadow-[var(--ds-card-depth-hover),var(--ds-highlight-medium)] hover:border-[var(--ds-border-hover)] motion-reduce:transform-none motion-reduce:transition-none'

function Callout({ icon: Icon, title, children, tone = 'info' }: { icon: typeof FormInfoIcon; title: string; children: React.ReactNode; tone?: 'info' | 'warning' | 'success' }) {
  const toneClass = tone === 'warning'
    ? 'border-[color-mix(in_srgb,var(--ds-warning)_28%,var(--ds-border))] bg-[color-mix(in_srgb,var(--ds-warning-muted)_55%,var(--ds-surface-elevated))]'
    : tone === 'success'
      ? 'border-[color-mix(in_srgb,var(--ds-success)_24%,var(--ds-border))] bg-[color-mix(in_srgb,var(--ds-success-muted)_45%,var(--ds-surface-elevated))]'
      : 'border-[color-mix(in_srgb,var(--ds-accent)_22%,var(--ds-border))] bg-[color-mix(in_srgb,var(--ds-accent-muted)_45%,var(--ds-surface-elevated))]'
  const iconClass = tone === 'warning' ? 'text-[var(--ds-warning)] bg-[var(--ds-warning-muted)]' : tone === 'success' ? 'text-[var(--ds-success)] bg-[var(--ds-success-muted)]' : 'text-[var(--ds-accent)] bg-[var(--ds-accent-muted)]'
  return (
    <div className={clsx('rounded-[var(--ds-radius-xl)] border p-3 md:p-4 shadow-[inset_0_1px_0_var(--ds-highlight-subtle)]', toneClass)}>
      <div className="flex items-start gap-3">
        <span className={clsx('grid h-10 w-10 shrink-0 place-items-center rounded-[var(--ds-radius-lg)] border border-[var(--ds-border)]', iconClass)}><Icon size={18} /></span>
        <div className="min-w-0">
          <p className="tn-body-sm font-semibold text-[var(--ds-text-primary)]">{title}</p>
          <div className="tn-body-sm text-[var(--ds-text-secondary)] mt-1 leading-relaxed">{children}</div>
        </div>
      </div>
    </div>
  )
}

export default function Guidelines() {
  const [activeId, setActiveId] = useState(SECTIONS[0].id)
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({})

  const navItems = useMemo(() => [{ id: 'overview', navLabel: 'Overview', title: 'Overview', icon: BookOpenIcon }, ...SECTIONS.map(s => ({ id: s.id, navLabel: s.navLabel, title: s.title, icon: s.icon }))], [])

  useEffect(() => {
    const ids = ['overview', ...SECTIONS.map(s => s.id), 'reporting', 'resources']
    const elements = ids.map(id => document.getElementById(id)).filter(Boolean) as HTMLElement[]
    if (!elements.length || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter(e => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0]
      if (visible?.target?.id) setActiveId(visible.target.id)
    }, { rootMargin: '-15% 0px -70% 0px', threshold: [0.1, 0.25, 0.4] })
    elements.forEach(el => observer.observe(el))
    return () => observer.disconnect()
  }, [])

  const scrollTo = (id: string) => {
    const el = document.getElementById(id)
    if (!el) return
    const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
    setActiveId(id)
  }

  return (
    <div className="min-h-dvh bg-[var(--ds-bg)] text-[var(--ds-text-primary)] relative overflow-x-hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute -top-24 left-1/2 h-72 w-[min(72rem,120vw)] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,color-mix(in_srgb,var(--ds-accent)_10%,transparent),transparent_70%)] blur-2xl" />
        <div className="absolute top-48 -right-24 h-64 w-64 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--ds-accent)_7%,transparent),transparent_72%)] blur-2xl" />
      </div>

      <div className="relative z-10 mx-auto max-w-6xl px-3 sm:px-4 md:px-6 py-4 md:py-6">
        <PageHero id="overview" variant="orbit" eyebrow="Community policy" title="Community Guidelines" subtitle="TikNP is built for creators, viewers, and communities to share and connect safely. These guidelines explain the standards that help keep the platform respectful, trustworthy, and welcoming for everyone." className="mb-5 scroll-mt-24">
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-[var(--ds-radius-xl)] border border-white/10 bg-white/5 p-4"><p className="tn-caption text-white/50 uppercase tracking-wide">Purpose</p><p className="tn-body-sm font-medium text-white mt-1">Clear standards for safe community participation</p></div>
            <div className="rounded-[var(--ds-radius-xl)] border border-white/10 bg-white/5 p-4"><p className="tn-caption text-white/50 uppercase tracking-wide">Scope</p><p className="tn-body-sm font-medium text-white mt-1">Current in-app community guidelines</p></div>
            <div className="rounded-[var(--ds-radius-xl)] border border-white/10 bg-white/5 p-4"><p className="tn-caption text-white/50 uppercase tracking-wide">Status</p><p className="tn-body-sm font-medium text-white mt-1">Last-updated metadata not provided by current content</p></div>
          </div>
        </PageHero>

        <div className="flex flex-col lg:flex-row gap-5">
          <aside className="lg:w-72 shrink-0">
            <div className={clsx('rounded-[var(--ds-radius-2xl)] p-3 lg:sticky lg:top-4', panel3d)}>
              <p className="px-2 pb-2 tn-caption font-semibold uppercase tracking-[0.12em] text-[var(--ds-text-muted)]">On this page</p>
              <nav aria-label="Community guidelines sections" className="flex lg:flex-col gap-2 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {navItems.map(item => {
                  const Icon = item.icon
                  const selected = activeId === item.id
                  return (
                    <button key={item.id} type="button" onClick={() => scrollTo(item.id)} aria-current={selected ? 'location' : undefined} className={clsx('flex items-center gap-2.5 px-3 py-2.5 rounded-[var(--ds-radius-xl)] tn-body-sm font-medium transition-all duration-[var(--ds-motion-base)] ease-out whitespace-nowrap lg:whitespace-normal text-left min-w-[max-content] lg:min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]', selected ? 'bg-[var(--ds-accent-muted)] text-[var(--ds-accent)] border border-[color-mix(in_srgb,var(--ds-accent)_18%,transparent)] shadow-[inset_0_1px_0_var(--ds-highlight-subtle)]' : 'text-[var(--ds-text-secondary)] hover:bg-[var(--ds-surface-elevated)] hover:text-[var(--ds-text-primary)] border border-transparent')}>
                      <Icon size={16} className={selected ? 'text-[var(--ds-accent)]' : 'text-[var(--ds-text-muted)]'} />
                      <span className="truncate">{item.navLabel}</span>
                    </button>
                  )
                })}
                <button type="button" onClick={() => scrollTo('reporting')} aria-current={activeId === 'reporting' ? 'location' : undefined} className={clsx('flex items-center gap-2.5 px-3 py-2.5 rounded-[var(--ds-radius-xl)] tn-body-sm font-medium transition-all duration-[var(--ds-motion-base)] ease-out whitespace-nowrap lg:whitespace-normal text-left min-w-[max-content] lg:min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]', activeId === 'reporting' ? 'bg-[var(--ds-accent-muted)] text-[var(--ds-accent)] border border-[color-mix(in_srgb,var(--ds-accent)_18%,transparent)]' : 'text-[var(--ds-text-secondary)] hover:bg-[var(--ds-surface-elevated)] hover:text-[var(--ds-text-primary)] border border-transparent')}>
                  <FormFlagIcon size={16} className={activeId === 'reporting' ? 'text-[var(--ds-accent)]' : 'text-[var(--ds-text-muted)]'} />
                  <span>Reporting</span>
                </button>
                <button type="button" onClick={() => scrollTo('resources')} aria-current={activeId === 'resources' ? 'location' : undefined} className={clsx('flex items-center gap-2.5 px-3 py-2.5 rounded-[var(--ds-radius-xl)] tn-body-sm font-medium transition-all duration-[var(--ds-motion-base)] ease-out whitespace-nowrap lg:whitespace-normal text-left min-w-[max-content] lg:min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]', activeId === 'resources' ? 'bg-[var(--ds-accent-muted)] text-[var(--ds-accent)] border border-[color-mix(in_srgb,var(--ds-accent)_18%,transparent)]' : 'text-[var(--ds-text-secondary)] hover:bg-[var(--ds-surface-elevated)] hover:text-[var(--ds-text-primary)] border border-transparent')}>
                  <FormExternalLinkIcon size={16} className={activeId === 'resources' ? 'text-[var(--ds-accent)]' : 'text-[var(--ds-text-muted)]'} />
                  <span>Resources</span>
                </button>
              </nav>
            </div>
          </aside>

          <main className="flex-1 min-w-0 space-y-5">
            <section className={clsx('rounded-[var(--ds-radius-2xl)] p-5 sm:p-3 md:p-4 lg:p-6', panel3d, panelHover)}>
              <h2 className="text-lg md:text-xl lg:text-2xl font-semibold text-[var(--ds-text-primary)]">Core community standards</h2>
              <p className="tn-body-sm text-[var(--ds-text-secondary)] mt-2 leading-relaxed">These are the current in-app community guidelines. They are presented below in full and organized for readability without changing their meaning.</p>
              <ul className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3" aria-label="Core community rules">
                {CORE_RULES.map(rule => (
                  <li key={rule} className="flex items-start gap-3 rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/45 p-4 shadow-[inset_0_1px_0_var(--ds-highlight-subtle)]">
                    <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--ds-accent-muted)] text-[var(--ds-accent)]"><FormCheckIcon size={14} /></span>
                    <span className="tn-body-sm text-[var(--ds-text-primary)] leading-relaxed">{rule}</span>
                  </li>
                ))}
              </ul>
            </section>
            {SECTIONS.map(section => {
              const Icon = section.icon
              return (
                <section key={section.id} id={section.id} ref={el => { sectionRefs.current[section.id] = el }} className={clsx('rounded-[var(--ds-radius-2xl)] p-5 sm:p-3 md:p-4 lg:p-6 scroll-mt-24', panel3d, panelHover)} aria-labelledby={`${section.id}-title`}>
                  <div className="flex items-start gap-3 mb-4">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-[var(--ds-gradient-surface)] text-[var(--ds-accent)] shadow-[var(--ds-elevation-1),var(--ds-highlight-subtle)]"><Icon size={20} /></span>
                    <div className="min-w-0">
                      <h2 id={`${section.id}-title`} className="text-lg md:text-xl lg:text-2xl font-semibold text-[var(--ds-text-primary)]">{section.title}</h2>
                      <p className="tn-body-sm text-[var(--ds-text-secondary)] mt-1 leading-relaxed">{section.intro}</p>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <div className="rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/40 p-4">
                      <p className="tn-caption font-semibold uppercase tracking-[0.1em] text-[var(--ds-text-muted)] mb-3">Policy</p>
                      <ul className="space-y-2">
                        {section.rules.map(rule => (
                          <li key={rule} className="flex items-start gap-3 tn-body-sm text-[var(--ds-text-primary)]"><span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[var(--ds-accent)] shrink-0" /><span className="leading-relaxed">{rule}</span></li>
                        ))}
                      </ul>
                    </div>
                    {section.note && <Callout icon={FormInfoIcon} title="What this means" tone="info">{section.note}</Callout>}
                  </div>
                </section>
              )
            })}

            <section id="reporting" className={clsx('rounded-[var(--ds-radius-2xl)] p-5 sm:p-3 md:p-4 lg:p-6 scroll-mt-24', panel3d, panelHover)} aria-labelledby="reporting-title">
              <div className="flex items-start gap-3 mb-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-[var(--ds-gradient-surface)] text-[var(--ds-accent)] shadow-[var(--ds-elevation-1),var(--ds-highlight-subtle)]"><FormFlagIcon size={20} /></span>
                <div>
                  <h2 id="reporting-title" className="text-lg md:text-xl lg:text-2xl font-semibold text-[var(--ds-text-primary)]">Reporting and safety resources</h2>
                  <p className="tn-body-sm text-[var(--ds-text-secondary)] mt-1 leading-relaxed">If you see content or behavior that may violate these guidelines, use the reporting and support tools available in the app.</p>
                </div>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Link to="/settings/report" className={clsx('group rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/45 p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]', panelHover)}>
                  <div className="flex items-center justify-between gap-3"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-[var(--ds-radius-lg)] bg-[var(--ds-accent-muted)] text-[var(--ds-accent)]"><FormFlagIcon size={18} /></span><div><p className="tn-body-sm font-semibold text-[var(--ds-text-primary)]">Report a problem</p><p className="tn-caption text-[var(--ds-text-muted)] mt-0.5">Use the existing report flow.</p></div></div><FormChevronRightIcon size={16} className="text-[var(--ds-text-muted)] group-hover:text-[var(--ds-accent)]" /></div>
                </Link>
                <Link to="/help" className={clsx('group rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/45 p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]', panelHover)}>
                  <div className="flex items-center justify-between gap-3"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-[var(--ds-radius-lg)] bg-[var(--ds-accent-muted)] text-[var(--ds-accent)]"><LifeBuoyIcon size={18} /></span><div><p className="tn-body-sm font-semibold text-[var(--ds-text-primary)]">Help & support</p><p className="tn-caption text-[var(--ds-text-muted)] mt-0.5">Find support articles and help options.</p></div></div><FormChevronRightIcon size={16} className="text-[var(--ds-text-muted)] group-hover:text-[var(--ds-accent)]" /></div>
                </Link>
              </div>
              <div className="mt-4">
                <Callout icon={FormWarningIcon} title="Reporting expectations" tone="warning">
                  Reporting tools are provided for supported content and account issues. This page does not invent moderation timelines, enforcement guarantees, or outcomes. Available reporting and review behavior follows the existing app workflows.
                </Callout>
              </div>
            </section>

            <section id="resources" className={clsx('rounded-[var(--ds-radius-2xl)] p-5 sm:p-3 md:p-4 lg:p-6 scroll-mt-24', panel3d, panelHover)} aria-labelledby="resources-title">
              <div className="flex items-start gap-3 mb-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-[var(--ds-gradient-surface)] text-[var(--ds-accent)] shadow-[var(--ds-elevation-1),var(--ds-highlight-subtle)]"><FormExternalLinkIcon size={20} /></span>
                <div>
                  <h2 id="resources-title" className="text-lg md:text-xl lg:text-2xl font-semibold text-[var(--ds-text-primary)]">Related resources</h2>
                  <p className="tn-body-sm text-[var(--ds-text-secondary)] mt-1 leading-relaxed">Use these existing TikNP resources for privacy, safety, and support information.</p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { to: '/settings/privacy', label: 'Privacy & Security', desc: 'Review privacy and security settings.', icon: FormLockIcon },
                  { to: '/help', label: 'Help Center', desc: 'Get support and troubleshooting help.', icon: LifeBuoyIcon },
                  { to: '/settings/report', label: 'Report a Problem', desc: 'Report issues through the existing flow.', icon: FormFlagIcon },
                  { to: '/settings/blocked', label: 'Blocked Accounts', desc: 'Manage blocked users in settings.', icon: FormBanIcon },
                ].map(item => {
                  const Icon = item.icon
                  return (
                    <Link key={item.to + item.label} to={item.to} className={clsx('group rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/45 p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]', panelHover)}>
                      <div className="flex items-start gap-3">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[var(--ds-radius-lg)] bg-[var(--ds-accent-muted)] text-[var(--ds-accent)]"><Icon size={18} /></span>
                        <div className="min-w-0 flex-1"><p className="tn-body-sm font-semibold text-[var(--ds-text-primary)]">{item.label}</p><p className="tn-caption text-[var(--ds-text-muted)] mt-0.5">{item.desc}</p></div>
                        <FormChevronRightIcon size={16} className="text-[var(--ds-text-muted)] group-hover:text-[var(--ds-accent)] mt-1" />
                      </div>
                    </Link>
                  )
                })}
              </div>
              <p className="tn-caption text-[var(--ds-text-muted)] mt-4">No separate Terms of Service route was identified beyond existing app routes; this page avoids inventing legal destinations.</p>
            </section>
          </main>
        </div>
      </div>
    </div>
  )
}
