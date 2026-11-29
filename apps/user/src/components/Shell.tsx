import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import clsx from 'clsx'
import {
  NavIcon, ExploreIcon, LiveIcon, MessagesIcon, NotificationsIcon,
  CreateIcon, ProfileIcon, WalletIcon, SavedIcon, SettingsIcon,
  FriendsIcon, LogoutIcon, BackIcon, CloseIcon, HelpIcon,
  CoinsIcon, SearchIcon, MoreIcon, StatusLoadingIcon, DownloadIcon, VerifiedIcon,
} from '../components/icons'
import { Avatar, Logo, Badge } from './ui'
import { AuthModal } from './AuthModal'
import { CreateSheet } from './CreateSheet'
import { GuestSignupInvitation } from './GuestSignupInvitation'
import { ThemeSelector } from './ThemeSelector'
import { useAuth } from '../contexts/AuthContext'
import { useAuthModal } from '../contexts/AuthModalContext'
import { useSidebarData, formatBadgeCount } from '../contexts/SidebarDataContext'
import { pageIdForPath } from '../lib/page-design'
import { routeChromeForPath, showsMobileNavigation } from '../lib/route-chrome'
import { SpatialExperience, spatialVisualForPath } from './SpatialExperience'

function UserAvatar({ src, name, size = 34 }: { src?: string | null; name: string; size?: number }) {
  if (src) return <Avatar src={src} size={size} alt={name} />
  const initial = (name || 'U').trim().charAt(0).toUpperCase()
  return (
    <div
      style={{ width: size, height: size }}
      className="rounded-full grid place-items-center bg-[var(--ds-accent)] text-[var(--ds-accent-foreground)] font-bold border border-[var(--ds-border)] shadow-[var(--ds-elevation-1)]"
      aria-label={name}
    >
      {initial}
    </div>
  )
}

type NavItem = {
  to: string
  label: string
  icon: typeof NavIcon
  badgeCount?: number
  match?: (path: string) => boolean
  auth?: boolean
}

function NavBadge({ count }: { count?: number }) {
  const label = formatBadgeCount(count ?? 0)
  if (!label) return null
  return <Badge variant="accent" className="ml-auto shadow-[var(--ds-elevation-1)]">{label}</Badge>
}

function SidebarItem({
  item, collapsed, isAuthenticated, onAuth,
}: {
  item: NavItem
  collapsed: boolean
  isAuthenticated: boolean
  onAuth: (to: string) => void
}) {
  const { to, label, icon: Icon, badgeCount, match } = item
  const badge = formatBadgeCount(badgeCount ?? 0)
  const content = ({ isActive }: { isActive: boolean }) => {
    const active = match ? match(window.location.pathname) || isActive : isActive
    return (
      <>
        {active && <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-7 rounded-r-full bg-[var(--ds-text-inverse)]/90 shadow-[0_0_8px_var(--ds-highlight-medium)]" aria-hidden="true" />}
        <span className={clsx('flex-shrink-0 relative transition-transform duration-[var(--ds-motion-fast)] ease-out group-hover:scale-[1.04]', active && 'scale-[1.04] drop-shadow-[0_1px_1px_rgba(0,0,0,0.15)]')} aria-hidden="true">
          <Icon size="lg" color={active ? 'active' : 'secondary'} strokeWidth={active ? 2.4 : 2} />
        </span>
        {!collapsed && <span className="tn-body-sm font-medium flex-1 truncate">{label}</span>}
        {!collapsed ? <NavBadge count={badgeCount} /> : null}
        {collapsed && badge ? <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[var(--ds-gradient-primary)] text-[var(--ds-text-inverse)] text-[10px] font-bold flex items-center justify-center ring-2 ring-[var(--ds-bg-sidebar)] shadow-[var(--ds-elevation-2)]">{badge}</span> : null}
        {collapsed && <span className="pointer-events-none absolute left-full ml-3 px-3 py-2 bg-[var(--ds-bg-elevated)] text-[var(--ds-text-primary)] text-[13px] font-medium rounded-lg opacity-0 invisible translate-x-[-4px] group-hover:opacity-100 group-hover:visible group-hover:translate-x-0 transition-all duration-[var(--ds-motion-fast)] whitespace-nowrap z-[60] shadow-[var(--ds-elevation-3),var(--ds-highlight-subtle)] border border-[var(--ds-border)]">{label}{badge ? ` (${badge})` : ''}</span>}
      </>
    )
  }

  const link = (
    <NavLink
      to={to}
      end={to === '/'}
      aria-label={collapsed ? label : undefined}
      className={({ isActive }) => {
        const active = match ? match(window.location.pathname) || isActive : isActive
        return clsx(
          'group relative flex items-center gap-3 px-3 py-3 mx-2 rounded-xl font-medium text-[15px]',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ds-bg-sidebar)]',
          'transition-[background-color,color,transform,box-shadow,border-color] duration-[var(--ds-motion-base)] ease-out',
          collapsed && 'justify-center px-0 w-[52px] mx-auto gap-0',
          active
            ? 'bg-[var(--ds-gradient-primary)] text-[var(--ds-text-inverse)] font-semibold shadow-[var(--ds-btn-depth),var(--ds-btn-highlight)] border border-[var(--ds-border-accent)]/20'
            : 'text-[var(--ds-text-secondary)] border border-transparent hover:bg-[var(--ds-bg-hover)] hover:text-[var(--ds-text-primary)] hover:shadow-[var(--ds-elevation-1)] hover:border-[var(--ds-border-subtle)] active:translate-y-px active:shadow-none'
        )
      }}
      onClick={(e) => {
        if (item.auth && !isAuthenticated) {
          e.preventDefault()
          onAuth(to)
        }
      }}
    >
      {content}
    </NavLink>
  )

  if (!collapsed) return link
  return (
    <div className="relative flex justify-center">
      {link}
    </div>
  )
}

export function Shell({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, isAuthenticated, isLoading, logout } = useAuth()
  const { openAuthModal } = useAuthModal()
  const { notificationsUnread, messagesUnread, following } = useSidebarData()

  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem('tiknp_sidebar_collapsed') === '1' } catch { return false }
  })
  const [searchQuery, setSearchQuery] = useState('')
  const [moreOpen, setMoreOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [installPrompt, setInstallPrompt] = useState<{ prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> } | null>(null)
  const moreRef = useRef<HTMLDivElement | null>(null)
  const moreBtnRef = useRef<HTMLButtonElement | null>(null)
  const userMenuRef = useRef<HTMLDivElement | null>(null)
  const mobileMoreRef = useRef<HTMLDivElement | null>(null)
  const [moreMenuPos, setMoreMenuPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 })
  const routeChrome = routeChromeForPath(location.pathname)
  const hideSpatialExperience = location.pathname === '/create' || location.pathname.startsWith('/upload')
  const showMobileNav = showsMobileNavigation(routeChrome)

  useEffect(() => {
    try { localStorage.setItem('tiknp_sidebar_collapsed', collapsed ? '1' : '0') } catch { }
  }, [collapsed])

  useEffect(() => {
    setMoreOpen(false)
    setUserMenuOpen(false)
    setMobileMoreOpen(false)
    setCreateOpen(false)
  }, [location.pathname])

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node
      if (moreOpen && moreRef.current && !moreRef.current.contains(t)) setMoreOpen(false)
      if (userMenuOpen && userMenuRef.current && !userMenuRef.current.contains(t)) setUserMenuOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setMoreOpen(false); setUserMenuOpen(false); setMobileMoreOpen(false); setCreateOpen(false) }
    }
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey) }
  }, [moreOpen, userMenuOpen])

  useEffect(() => {
    if (!mobileMoreOpen) return
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    const sheet = mobileMoreRef.current
    const focusable = sheet?.querySelectorAll<HTMLElement>('button, a[href], [tabindex]:not([tabindex="-1"])')
    focusable?.[0]?.focus()
    document.body.style.overflow = 'hidden'

    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || !focusable?.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    document.addEventListener('keydown', trapFocus)
    return () => {
      document.removeEventListener('keydown', trapFocus)
      document.body.style.overflow = previousOverflow
      previousFocus?.focus()
    }
  }, [mobileMoreOpen])

  useEffect(() => {
    const onScroll = () => setMoreOpen(false)
    document.addEventListener('scroll', onScroll, true)
    return () => document.removeEventListener('scroll', onScroll, true)
  }, [])

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault()
      setInstallPrompt(e as unknown as { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> })
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  useEffect(() => {
    const openMobileMenu = () => setMobileMoreOpen(true)
    window.addEventListener('tiknp:open-mobile-menu', openMobileMenu)
    return () => window.removeEventListener('tiknp:open-mobile-menu', openMobileMenu)
  }, [])

  const onToggleCollapsed = () => {
    setCollapsed(v => {
      const next = !v
      if (next) { setMoreOpen(false); setUserMenuOpen(false) }
      return next
    })
  }

  const toggleMore = () => {
    setMoreOpen(v => {
      const next = !v
      if (next && moreBtnRef.current) {
        const rect = moreBtnRef.current.getBoundingClientRect()
        setMoreMenuPos({ top: rect.top, left: rect.right + 8 })
      }
      return next
    })
  }

  const onAuth = (targetTo: string) => {
    openAuthModal('login', { message: 'Please log in to access this page.', onSuccess: () => navigate(targetTo) }, targetTo)
  }

  const handleCreate = () => {
    setCreateOpen(false)
    if (isAuthenticated) navigate('/create')
    else onAuth('/create')
  }

  const handleGoLive = () => {
    setCreateOpen(false)
    if (isAuthenticated) navigate('/live/start')
    else onAuth('/live/start')
  }

  const onInstall = async () => {
    if (!installPrompt) { navigate('/help'); return }
    try {
      await installPrompt.prompt()
      await installPrompt.userChoice
    } catch { }
    setInstallPrompt(null)
  }

  const mainNav: NavItem[] = useMemo(() => [
    { to: '/', label: 'For You', icon: NavIcon, match: (p) => p === '/' },
    { to: '/explore', label: 'Explore', icon: ExploreIcon },
    { to: '/following', label: 'Following', icon: ProfileIcon },
    { to: '/live', label: 'LIVE', icon: LiveIcon, match: (p) => p === '/live' || p.startsWith('/live/') },
    { to: '/inbox', label: 'Messages', icon: MessagesIcon, badgeCount: isAuthenticated ? messagesUnread : 0, auth: true },
    { to: '/notifications', label: 'Activity', icon: NotificationsIcon, badgeCount: isAuthenticated ? notificationsUnread : 0, auth: true },
    { to: '/create', label: 'Upload', icon: CreateIcon, auth: true },
    { to: '/profile', label: 'Profile', icon: ProfileIcon, match: (p) => p === '/profile' || p.startsWith('/profile/') },
    { to: '/wallet', label: 'Wallet', icon: WalletIcon, match: (p) => p === '/wallet' || p.startsWith('/wallet/'), auth: true },
    { to: '/studio', label: 'Studio', icon: SettingsIcon, match: (p) => p === '/studio' || p.startsWith('/studio/'), auth: true },
  ], [isAuthenticated, messagesUnread, notificationsUnread])

  const mobileMoreItems: NavItem[] = [
    { to: '/search', label: 'Search', icon: SearchIcon },
    { to: '/live', label: 'LIVE', icon: LiveIcon },
    { to: '/notifications', label: 'Activity', icon: NotificationsIcon, badgeCount: isAuthenticated ? notificationsUnread : 0, auth: true },
    { to: '/followers', label: 'Friends', icon: FriendsIcon },
    { to: '/studio', label: 'Studio', icon: SettingsIcon, auth: true, match: (p) => p === '/studio' || p.startsWith('/studio/') },
    { to: '/wallet', label: 'Wallet', icon: WalletIcon, auth: true },
    { to: '/settings', label: 'Settings', icon: SettingsIcon, auth: true },
    { to: '/help', label: 'Help', icon: HelpIcon },
  ]

  const displayName = user?.fullName || user?.username || 'Guest'
  const handle = user?.username ? `@${user.username}` : 'Sign in to personalize'
  const profileTo = user?.username ? `/profile/${user.username}` : '/profile'
  const messagesBadge = formatBadgeCount(isAuthenticated ? messagesUnread : 0)

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full bg-[var(--ds-bg)]">
        <StatusLoadingIcon size="3xl" color="accent" className="animate-spin" />
      </div>
    )
  }

  return (
    <>
      <AuthModal />
      <GuestSignupInvitation />
      {!hideSpatialExperience && <SpatialExperience />}
      <div data-chrome={routeChrome} className="fixed inset-0 overflow-hidden bg-[var(--ds-bg)] text-[var(--ds-text-primary)]">
        <div className="relative flex h-full w-full">
          <aside className={clsx('app-sidebar hidden md:flex flex-col bg-[var(--ds-bg-sidebar)] border-r border-[var(--ds-border)] transition-all duration-[var(--ds-motion-smooth)] ease-[var(--ds-ease-spring)] overflow-hidden shrink-0', collapsed ? 'w-[80px]' : 'w-[280px]')} style={{ width: collapsed ? 80 : 280, backgroundImage: 'var(--ds-gradient-surface)', boxShadow: 'var(--ds-elevation-2), var(--ds-highlight-subtle)' }}>
            <div className="flex flex-col h-full overflow-y-auto overflow-x-hidden">
              <div className={clsx('flex items-center gap-2 p-3 border-b border-[var(--ds-border)] bg-[var(--ds-bg-surface)]/40 backdrop-blur-sm', collapsed ? 'justify-center' : 'justify-between')}>
                {collapsed ? (
                  <button
                    type="button"
                    onClick={onToggleCollapsed}
                    className="p-2 rounded-xl bg-[var(--ds-bg-surface)] border border-[var(--ds-border)] shadow-[var(--ds-elevation-1),var(--ds-highlight-subtle)] hover:shadow-[var(--ds-elevation-2),var(--ds-highlight-medium)] hover:border-[var(--ds-border-hover)] hover:-translate-y-px active:translate-y-0 active:shadow-[var(--ds-elevation-1)] transition-all duration-[var(--ds-motion-fast)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]"
                    aria-label="Expand sidebar"
                    title="Expand sidebar"
                  >
                    <Logo size={26} withLabel={false} />
                  </button>
                ) : (
                  <>
                    <Link to="/" className="flex items-center gap-2 rounded-xl px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]" aria-label="TikNP home">
                      <span className="rounded-xl p-1 shadow-[var(--ds-elevation-1),var(--ds-highlight-subtle)] bg-[var(--ds-bg-surface)] border border-[var(--ds-border-subtle)]"><Logo size={28} withLabel /></span>
                      <span className="tn-body font-bold tracking-tight bg-[var(--ds-gradient-primary)] bg-clip-text text-transparent drop-shadow-[0_1px_1px_var(--ds-highlight-subtle)]">TikNP</span>
                    </Link>
                    <button
                      type="button"
                      className="p-2 rounded-xl bg-[var(--ds-bg-surface)] border border-[var(--ds-border)] text-[var(--ds-text-secondary)] shadow-[var(--ds-elevation-1)] hover:shadow-[var(--ds-elevation-2),var(--ds-highlight-subtle)] hover:border-[var(--ds-border-hover)] hover:text-[var(--ds-text-primary)] hover:-translate-y-px active:translate-y-0 active:shadow-[var(--ds-elevation-1)] transition-all duration-[var(--ds-motion-fast)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]"
                      onClick={onToggleCollapsed}
                      aria-label="Collapse sidebar"
                      aria-expanded={false}
                      title="Collapse sidebar"
                    >
                      <BackIcon size="md" color="secondary" />
                    </button>
                  </>
                )}
              </div>

              <div className={collapsed ? 'px-2 mt-3 mb-2' : 'p-3 mt-1 mb-1'}>
                {collapsed ? (
                  <button
                    type="button"
                    aria-label="Search"
                    title="Search"
                    onClick={() => setCollapsed(false)}
                    className="w-full flex items-center justify-center h-11 rounded-xl bg-[var(--ds-bg-surface)] text-[var(--ds-text-secondary)] border border-[var(--ds-border)] shadow-[var(--ds-elevation-1),var(--ds-highlight-subtle)] hover:text-[var(--ds-text-primary)] hover:border-[var(--ds-border-hover)] hover:shadow-[var(--ds-elevation-2),var(--ds-highlight-medium)] hover:-translate-y-px active:translate-y-0 transition-all duration-[var(--ds-motion-fast)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]"
                  >
                    <SearchIcon size="md" color="secondary" />
                  </button>
                ) : (
                  <div className="relative group">
                    <SearchIcon size="sm" className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--ds-text-muted)] pointer-events-none z-10 transition-colors group-focus-within:text-[var(--ds-accent)]" />
                    <input
                      type="text"
                      placeholder="Search TikNP"
                      value={searchQuery}
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="off"
                      spellCheck={false}
                      onChange={e => setSearchQuery(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          const q = searchQuery.trim()
                          navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search')
                          setSearchQuery('')
                          e.currentTarget.blur()
                        }
                      }}
                      className="w-full h-11 bg-[var(--ds-input)] border border-[var(--ds-border)] rounded-xl pl-10 pr-4 text-sm text-[var(--ds-text-primary)] placeholder-[var(--ds-text-muted)] shadow-[var(--ds-elevation-inset),var(--ds-highlight-subtle)] focus:outline-none focus:border-[var(--ds-border-focus)] focus:shadow-[var(--ds-elevation-inset),0_0_0_3px_var(--ds-focus-ring)] hover:border-[var(--ds-border-hover)] transition-all duration-[var(--ds-motion-fast)]"
                    />
                  </div>
                )}
              </div>

              {!isAuthenticated && !collapsed && (
                <div className="p-3 mx-2 mb-2 rounded-2xl border border-[var(--ds-border)] bg-[var(--ds-gradient-surface)] shadow-[var(--ds-elevation-1),var(--ds-highlight-subtle)]">
                  <div className="tn-body-sm text-[var(--ds-text-muted)] text-center mb-3 font-medium">Join TikNP to personalize your feed</div>
                  <div className="flex flex-col gap-2">
                    <button type="button" className="w-full px-4 py-3 bg-[var(--ds-gradient-primary)] text-[var(--ds-text-inverse)] font-semibold rounded-xl border border-[var(--ds-border-accent)]/20 shadow-[var(--ds-btn-depth),var(--ds-btn-highlight)] hover:shadow-[var(--ds-btn-depth-hover),var(--ds-btn-highlight)] hover:-translate-y-px active:translate-y-0 active:shadow-[var(--ds-elevation-1)] transition-all duration-[var(--ds-motion-fast)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]" onClick={() => openAuthModal('login')}>Log in</button>
                    <button type="button" className="w-full px-4 py-3 bg-[var(--ds-bg-surface)] text-[var(--ds-text-primary)] font-semibold rounded-xl border border-[var(--ds-border)] shadow-[var(--ds-elevation-1),var(--ds-highlight-subtle)] hover:bg-[var(--ds-bg-hover)] hover:border-[var(--ds-border-hover)] hover:shadow-[var(--ds-elevation-2),var(--ds-highlight-subtle)] hover:-translate-y-px active:translate-y-0 active:shadow-[var(--ds-elevation-1)] transition-all duration-[var(--ds-motion-fast)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]" onClick={() => openAuthModal('signup')}>Sign up</button>
                  </div>
                </div>
              )}

              <nav className="flex-1 py-1" aria-label="Primary">
                <div className="space-y-0.5">
                  {mainNav.map(item => (
                    <SidebarItem key={item.to} item={item} collapsed={collapsed} isAuthenticated={isAuthenticated} onAuth={onAuth} />
                  ))}
                </div>
                <div className="mx-4 my-3 border-t border-[var(--ds-border)] shadow-[0_1px_0_var(--ds-highlight-subtle)]" />
                <div className="relative px-0" ref={moreRef}>
                  <button
                    ref={moreBtnRef}
                    type="button"
                    className={clsx(
                      'group relative flex items-center gap-3 w-[calc(100%-1rem)] mx-2 px-3 py-3 rounded-xl font-medium text-[15px] border transition-all duration-[var(--ds-motion-base)] ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--ds-bg-sidebar)]',
                      collapsed && 'justify-center px-0 w-[52px] mx-auto gap-0',
                      moreOpen
                        ? 'bg-[var(--ds-bg-surface)] text-[var(--ds-text-primary)] border-[var(--ds-border)] shadow-[var(--ds-elevation-2),var(--ds-highlight-subtle)]'
                        : 'text-[var(--ds-text-secondary)] border-transparent hover:bg-[var(--ds-bg-hover)] hover:text-[var(--ds-text-primary)] hover:shadow-[var(--ds-elevation-1)] hover:border-[var(--ds-border-subtle)]'
                    )}
                    onClick={toggleMore}
                    aria-expanded={moreOpen}
                    aria-haspopup="menu"
                    aria-label={collapsed ? 'More' : undefined}
                    title={collapsed ? 'More' : undefined}
                  >
                    <span className={clsx('flex-shrink-0 transition-transform duration-[var(--ds-motion-fast)] group-hover:scale-[1.04]', moreOpen && 'scale-[1.04]')} aria-hidden="true"><MoreIcon size="lg" color={moreOpen ? 'active' : 'secondary'} strokeWidth={moreOpen ? 2.4 : 2} /></span>
                    {!collapsed && <span className="tn-body-sm font-medium">{moreOpen ? 'Less' : 'More'}</span>}
                    {collapsed && <span className="pointer-events-none absolute left-full ml-3 px-3 py-2 bg-[var(--ds-bg-elevated)] text-[var(--ds-text-primary)] text-[13px] font-medium rounded-lg opacity-0 invisible translate-x-[-4px] group-hover:opacity-100 group-hover:visible group-hover:translate-x-0 transition-all duration-[var(--ds-motion-fast)] whitespace-nowrap z-[60] shadow-[var(--ds-elevation-3),var(--ds-highlight-subtle)] border border-[var(--ds-border)]">{moreOpen ? 'Less' : 'More'}</span>}
                  </button>
                  {moreOpen && (
                    <div className="min-w-[220px] p-1.5 z-50 rounded-xl border border-[var(--ds-border)] bg-[var(--ds-bg-elevated)] shadow-[var(--ds-elevation-4),var(--ds-highlight-medium)] animate-fadein" style={{ position: 'fixed', top: moreMenuPos.top, left: moreMenuPos.left, backgroundImage: 'var(--ds-gradient-surface)' }} role="menu">
                      <Link to="/saved" role="menuitem" className="flex items-center gap-3 px-3 py-2.5 rounded-lg tn-body text-[var(--ds-text-primary)] hover:bg-[var(--ds-bg-hover)] hover:shadow-[var(--ds-elevation-1)] transition-all duration-[var(--ds-motion-fast)]" onClick={(e) => { if (!isAuthenticated) { e.preventDefault(); onAuth('/saved') } }}> <span className="p-1 rounded-md bg-[var(--ds-bg-surface)] border border-[var(--ds-border-subtle)] shadow-[var(--ds-elevation-1)]"><SavedIcon size="sm" color="secondary" /></span> Saved videos</Link>
                      <Link to="/settings" role="menuitem" className="flex items-center gap-3 px-3 py-2.5 rounded-lg tn-body text-[var(--ds-text-primary)] hover:bg-[var(--ds-bg-hover)] hover:shadow-[var(--ds-elevation-1)] transition-all duration-[var(--ds-motion-fast)]" onClick={(e) => { if (!isAuthenticated) { e.preventDefault(); onAuth('/settings') } }}> <span className="p-1 rounded-md bg-[var(--ds-bg-surface)] border border-[var(--ds-border-subtle)] shadow-[var(--ds-elevation-1)]"><SettingsIcon size="sm" color="secondary" /></span> Settings</Link>
                      <Link to="/help" role="menuitem" className="flex items-center gap-3 px-3 py-2.5 rounded-lg tn-body text-[var(--ds-text-primary)] hover:bg-[var(--ds-bg-hover)] hover:shadow-[var(--ds-elevation-1)] transition-all duration-[var(--ds-motion-fast)]"> <span className="p-1 rounded-md bg-[var(--ds-bg-surface)] border border-[var(--ds-border-subtle)] shadow-[var(--ds-elevation-1)]"><HelpIcon size="sm" color="secondary" /></span> Help &amp; support</Link>
                    </div>
                  )}
                </div>
              </nav>

              <div className={collapsed ? 'px-2 pb-2' : 'px-3 pb-2'}>
                <div className="mx-1 my-2 border-t border-[var(--ds-border)] shadow-[0_1px_0_var(--ds-highlight-subtle)]" />
                <div className={clsx(!collapsed && 'rounded-2xl border border-[var(--ds-border-subtle)] bg-[var(--ds-bg-surface)]/40 p-2 shadow-[var(--ds-elevation-1)]')}>
                  <div className={collapsed ? 'hidden' : 'tn-body-sm font-semibold text-[var(--ds-text-muted)] mb-2 px-1'}>Following accounts</div>
                  {isAuthenticated && following.length > 0 ? (
                    <div className="space-y-1 max-h-[240px] overflow-y-auto pr-0.5">
                      {following.map(acc => (
                        <Link key={acc.id} to={`/profile/${acc.username}`} className={clsx('group flex items-center gap-2.5 p-2 rounded-xl border border-transparent hover:bg-[var(--ds-bg-hover)] hover:border-[var(--ds-border-subtle)] hover:shadow-[var(--ds-elevation-1)] transition-all duration-[var(--ds-motion-fast)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]', collapsed && 'justify-center px-0')} tabIndex={collapsed ? -1 : 0} title={collapsed ? (acc.display_name || acc.username) : undefined}>
                          <span className="rounded-full ring-2 ring-[var(--ds-bg-sidebar)] shadow-[var(--ds-elevation-1)] group-hover:shadow-[var(--ds-elevation-2)] transition-shadow"><Avatar src={acc.avatar_url} size={30} alt={acc.display_name || acc.username} /></span>
                          {!collapsed && (
                            <div className="min-w-0 flex-1">
                              <div className="tn-body-sm font-semibold text-[var(--ds-text-primary)] truncate">{acc.display_name || acc.username}</div>
                              <div className="tn-body-sm text-[var(--ds-text-muted)] truncate">@{acc.username}</div>
                            </div>
                          )}
                          {acc.is_verified && !collapsed && <Badge variant="accent" className="text-[10px] px-1.5 py-0.5">âœ“</Badge>}
                        </Link>
                      ))}
                    </div>
                  ) : (
                    !collapsed && <div className="tn-body-sm text-[var(--ds-text-muted)] text-center py-2 px-1">{isAuthenticated ? 'Accounts you follow will appear here.' : 'Log in to see accounts you follow.'}</div>
                  )}
                </div>
              </div>

              <div className={collapsed ? 'px-2 pb-3' : 'px-3 pb-3'}>
                <div className="flex flex-col gap-2" aria-label="Quick actions">
                  <Link
                    to="/wallet/recharge"
                    className={clsx(
                      'group flex items-center gap-3 px-3 py-3 rounded-xl font-medium border transition-all duration-[var(--ds-motion-fast)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]',
                      collapsed ? 'justify-center w-[52px] mx-auto px-0' : '',
                      'bg-[var(--ds-gradient-primary)] text-[var(--ds-text-inverse)] border-[var(--ds-border-accent)]/20 shadow-[var(--ds-btn-depth),var(--ds-btn-highlight)] hover:shadow-[var(--ds-btn-depth-hover),var(--ds-btn-highlight)] hover:-translate-y-px active:translate-y-0 active:shadow-[var(--ds-elevation-1)]'
                    )}
                    tabIndex={collapsed ? -1 : 0}
                    aria-label={collapsed ? 'Get Coins' : undefined}
                    title={collapsed ? 'Get Coins' : undefined}
                    onClick={(e) => { if (!isAuthenticated) { e.preventDefault(); onAuth('/wallet/recharge') } }}
                  >
                    <span className="flex-shrink-0 transition-transform duration-[var(--ds-motion-fast)] group-hover:scale-[1.04]" aria-hidden="true"><CoinsIcon size="lg" color="primary" /></span>
                    {!collapsed && <span className="tn-body-sm font-medium">Get Coins</span>}
                    {collapsed && <span className="pointer-events-none absolute left-full ml-3 px-3 py-2 bg-[var(--ds-bg-elevated)] text-[var(--ds-text-primary)] text-[13px] font-medium rounded-lg opacity-0 invisible translate-x-[-4px] group-hover:opacity-100 group-hover:visible group-hover:translate-x-0 transition-all duration-[var(--ds-motion-fast)] whitespace-nowrap z-[60] shadow-[var(--ds-elevation-3),var(--ds-highlight-subtle)] border border-[var(--ds-border)]">Get Coins</span>}
                  </Link>
                  <button
                    type="button"
                    onClick={onInstall}
                    className={clsx(
                      'group relative flex items-center gap-3 px-3 py-3 rounded-xl font-medium border transition-all duration-[var(--ds-motion-fast)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]',
                      collapsed ? 'justify-center w-[52px] mx-auto px-0' : '',
                      'text-[var(--ds-text-secondary)] bg-[var(--ds-bg-surface)] border-[var(--ds-border)] shadow-[var(--ds-elevation-1),var(--ds-highlight-subtle)] hover:text-[var(--ds-text-primary)] hover:bg-[var(--ds-bg-hover)] hover:border-[var(--ds-border-hover)] hover:shadow-[var(--ds-elevation-2),var(--ds-highlight-subtle)] hover:-translate-y-px active:translate-y-0'
                    )}
                    tabIndex={collapsed ? -1 : 0}
                    aria-label={collapsed ? 'Get App' : undefined}
                    title={collapsed ? 'Get App' : undefined}
                  >
                    <span className="flex-shrink-0 transition-transform duration-[var(--ds-motion-fast)] group-hover:scale-[1.04]" aria-hidden="true"><DownloadIcon size="lg" color="secondary" /></span>
                    {!collapsed && <span className="tn-body-sm font-medium">Get App</span>}
                    {collapsed && <span className="pointer-events-none absolute left-full ml-3 px-3 py-2 bg-[var(--ds-bg-elevated)] text-[var(--ds-text-primary)] text-[13px] font-medium rounded-lg opacity-0 invisible translate-x-[-4px] group-hover:opacity-100 group-hover:visible group-hover:translate-x-0 transition-all duration-[var(--ds-motion-fast)] whitespace-nowrap z-[60] shadow-[var(--ds-elevation-3),var(--ds-highlight-subtle)] border border-[var(--ds-border)]">Get App</span>}
                  </button>
                </div>

                <div className="relative mt-3" ref={userMenuRef}>
                  <div className={clsx('rounded-2xl border border-[var(--ds-border)] bg-[var(--ds-bg-surface)] shadow-[var(--ds-elevation-2),var(--ds-highlight-subtle)] transition-all duration-[var(--ds-motion-fast)]', userMenuOpen && 'shadow-[var(--ds-elevation-3),var(--ds-highlight-medium)] border-[var(--ds-border-hover)]')} style={{ backgroundImage: 'var(--ds-gradient-surface)' }}>
                    <button
                      type="button"
                      onClick={() => { if (isAuthenticated) setUserMenuOpen(v => !v); else openAuthModal('login') }}
                      className={clsx('w-full flex items-center gap-2.5 p-2.5 rounded-2xl text-left transition-all duration-[var(--ds-motion-fast)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]', collapsed ? 'justify-center' : 'hover:bg-[var(--ds-bg-hover)]')}
                      aria-label={isAuthenticated ? 'Account menu' : 'Log in'}
                      aria-expanded={isAuthenticated ? userMenuOpen : undefined}
                      title={collapsed ? displayName : undefined}
                    >
                      <span className="rounded-full ring-2 ring-[var(--ds-border-subtle)] shadow-[var(--ds-elevation-1)]"><UserAvatar src={user?.avatarUrl ?? null} name={displayName} size={34} /></span>
                      {!collapsed && (
                        <div className="min-w-0 flex-1">
                          <div className="tn-body-sm font-semibold text-[var(--ds-text-primary)] truncate">{displayName}</div>
                          <div className="tn-body-sm text-[var(--ds-text-muted)] truncate">{handle}</div>
                        </div>
                      )}
                      {isAuthenticated && !collapsed && (
                        <span className={clsx('p-1.5 rounded-lg border border-[var(--ds-border-subtle)] text-[var(--ds-text-muted)] transition-all duration-[var(--ds-motion-fast)]', userMenuOpen ? 'bg-[var(--ds-bg-hover)] shadow-[var(--ds-elevation-inset)]' : 'bg-[var(--ds-bg-surface)] shadow-[var(--ds-elevation-1)]')} aria-hidden="true">
                          <MoreIcon size="sm" color="muted" />
                        </span>
                      )}
                    </button>
                  </div>
                  {userMenuOpen && isAuthenticated && !collapsed && (
                    <div className="absolute right-0 bottom-full mb-2 min-w-[220px] p-1.5 z-50 rounded-xl border border-[var(--ds-border)] bg-[var(--ds-bg-elevated)] shadow-[var(--ds-elevation-4),var(--ds-highlight-medium)] animate-fadein" style={{ backgroundImage: 'var(--ds-gradient-surface)' }} role="menu">
                      <Link to={profileTo} role="menuitem" className="flex items-center gap-3 px-3 py-2.5 rounded-lg tn-body text-[var(--ds-text-primary)] hover:bg-[var(--ds-bg-hover)] hover:shadow-[var(--ds-elevation-1)] transition-all duration-[var(--ds-motion-fast)]" onClick={() => setUserMenuOpen(false)}><span className="p-1 rounded-md bg-[var(--ds-bg-surface)] border border-[var(--ds-border-subtle)] shadow-[var(--ds-elevation-1)]"><ProfileIcon size="sm" color="secondary" /></span> Profile</Link>
                      <Link to="/settings" role="menuitem" className="flex items-center gap-3 px-3 py-2.5 rounded-lg tn-body text-[var(--ds-text-primary)] hover:bg-[var(--ds-bg-hover)] hover:shadow-[var(--ds-elevation-1)] transition-all duration-[var(--ds-motion-fast)]" onClick={() => setUserMenuOpen(false)}><span className="p-1 rounded-md bg-[var(--ds-bg-surface)] border border-[var(--ds-border-subtle)] shadow-[var(--ds-elevation-1)]"><SettingsIcon size="sm" color="secondary" /></span> Settings</Link>
                      <Link to="/wallet" role="menuitem" className="flex items-center gap-3 px-3 py-2.5 rounded-lg tn-body text-[var(--ds-text-primary)] hover:bg-[var(--ds-bg-hover)] hover:shadow-[var(--ds-elevation-1)] transition-all duration-[var(--ds-motion-fast)]" onClick={() => setUserMenuOpen(false)}><span className="p-1 rounded-md bg-[var(--ds-bg-surface)] border border-[var(--ds-border-subtle)] shadow-[var(--ds-elevation-1)]"><WalletIcon size="sm" color="secondary" /></span> Wallet</Link>
                      <div className="border-t border-[var(--ds-border)] my-1.5 mx-1" />
                      <div className="px-2 py-1.5">
                        <div className="tn-body-sm text-[var(--ds-text-muted)] mb-2 px-1 font-medium">Appearance</div>
                        <ThemeSelector iconOnly className="justify-start" ariaLabel="Color theme" />
                      </div>
                      <div className="border-t border-[var(--ds-border)] my-1.5 mx-1" />
                      <button type="button" role="menuitem" className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg tn-body text-[var(--ds-error)] hover:bg-[var(--ds-error-muted)] hover:shadow-[var(--ds-elevation-1)] transition-all duration-[var(--ds-motion-fast)]" onClick={async () => { setUserMenuOpen(false); await logout(); navigate('/') }}><span className="p-1 rounded-md bg-[var(--ds-error-muted)] border border-[var(--ds-error)]/10"><LogoutIcon size="sm" color="error" /></span> Log out</button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </aside>

          <div className="flex h-full min-w-0 flex-1 flex-col">
            <main data-page={pageIdForPath(location.pathname)} data-spatial={spatialVisualForPath(location.pathname)} data-chrome={routeChrome} className="flex-1 overflow-y-auto relative">{children}</main>

            {showMobileNav && (
              <nav aria-label="Primary navigation" className="mobile-bottom-nav md:hidden">
                <Link
                  to="/"
                  aria-current={location.pathname === '/' || location.pathname === '/following' ? 'page' : undefined}
                  className={clsx('mobile-bottom-nav-link mobile-bottom-nav-feature', (location.pathname === '/' || location.pathname === '/following') && 'is-active')}
                >
                  <span className="mobile-nav-icon"><NavIcon size={28} color="inherit" duotone={false} strokeWidth={2.2} /></span>
                  <span className="mobile-nav-label">Home</span>
                </Link>
                <NavLink to="/explore" className="mobile-bottom-nav-link">
                  <span className="mobile-nav-icon"><SearchIcon size={24} color="inherit" duotone={false} strokeWidth={2.1} /></span>
                  <span className="mobile-nav-label">Discover</span>
                </NavLink>
                <button
                  type="button"
                  aria-label="Create"
                  aria-haspopup="dialog"
                  aria-expanded={createOpen}
                  className="mobile-bottom-nav-link mobile-bottom-nav-create"
                  onClick={() => { setMobileMoreOpen(false); setCreateOpen(true) }}
                >
                  <span className="mobile-nav-icon"><CreateIcon size={26} color="inherit" duotone={false} strokeWidth={2.1} /></span>
                  <span className="mobile-nav-label">Create</span>
                </button>
                <NavLink to="/inbox" className="mobile-bottom-nav-link" onClick={(e) => { if (!isAuthenticated) { e.preventDefault(); onAuth('/inbox') } }}>
                  <span className="mobile-nav-icon relative">
                    <NotificationsIcon size={24} color="inherit" duotone={false} strokeWidth={2.1} />
                    {messagesBadge ? <span className="mobile-nav-badge" aria-hidden="true">{messagesBadge}</span> : null}
                  </span>
                  <span className="mobile-nav-label">Inbox</span>
                </NavLink>
                <NavLink to={isAuthenticated ? profileTo : '/profile'} className="mobile-bottom-nav-link" onClick={(e) => { if (!isAuthenticated) { e.preventDefault(); onAuth('/profile') } }}>
                  <span className="mobile-nav-icon"><ProfileIcon size={25} color="inherit" duotone={false} strokeWidth={2.1} /></span>
                  <span className="mobile-nav-label">Profile</span>
                </NavLink>
              </nav>
            )}
          </div>
        </div>

        {mobileMoreOpen && (
          <>
            <div className="fixed inset-0 z-[60] bg-black/65 backdrop-blur-[2px] motion-safe:animate-[tt-fade-in_.2s_ease-out] md:hidden" onClick={() => setMobileMoreOpen(false)} />
            <aside
              ref={mobileMoreRef}
              id="mobile-more-menu"
              className="fixed inset-y-0 left-0 z-[65] flex w-[86vw] max-w-[340px] flex-col overflow-hidden border-r border-white/10 bg-[#121216] pb-[var(--ds-safe-bottom,0px)] text-white shadow-[24px_0_70px_rgba(0,0,0,0.45)] motion-safe:animate-[tt-drawer-in_.24s_cubic-bezier(.22,1,.36,1)] md:hidden"
              role="dialog"
              aria-label="Navigation menu"
              aria-modal="true"
            >
              <div className="flex h-[calc(var(--ds-safe-top)+68px)] shrink-0 items-end justify-between px-4 pb-3 pt-[var(--ds-safe-top)]">
                <Link to="/" onClick={() => setMobileMoreOpen(false)} className="rounded-xl px-1 py-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60" aria-label="TikNP home">
                  <Logo size={29} withLabel />
                </Link>
                <button type="button" className="grid h-10 w-10 place-items-center rounded-full bg-white/[0.06] text-white/70 transition hover:bg-white/10 hover:text-white active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60" onClick={() => setMobileMoreOpen(false)} aria-label="Close menu">
                  <CloseIcon size="lg" color="secondary" />
                </button>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-5">
                <div className="mb-4 rounded-2xl border border-white/10 bg-white/[0.045] p-2">
                  <Link
                    to={isAuthenticated ? profileTo : '/profile'}
                    className="flex items-center gap-3 rounded-xl p-2 transition hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                    onClick={(event) => { if (!isAuthenticated) { event.preventDefault(); openAuthModal('login') } setMobileMoreOpen(false) }}
                  >
                    <span className="rounded-full ring-2 ring-white/15"><UserAvatar src={user?.avatarUrl ?? null} name={displayName} size={42} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold">{displayName}</span>
                      <span className="block truncate text-xs text-white/45">{isAuthenticated ? handle : 'Log in to personalize'}</span>
                    </span>
                    <BackIcon size="sm" color="muted" className="rotate-180 text-white/35" />
                  </Link>
                </div>

                <nav className="space-y-1.5" aria-label="Feed navigation">
                  <NavLink to="/" end onClick={() => setMobileMoreOpen(false)} className="flex h-12 items-center gap-3 rounded-xl px-3 text-[15px] font-bold text-white/75 transition-all hover:bg-white/[0.06] hover:text-white">
                    {({ isActive }) => (
                      <>
                        <span className="grid h-9 w-9 place-items-center rounded-xl transition-all" style={isActive ? {background:'linear-gradient(135deg, rgba(242,56,104,0.85), rgba(179,136,255,0.7))', boxShadow:'0 0 14px rgba(242,56,104,0.45)'} : {background:'rgba(242,56,104,0.1)', border:'1px solid rgba(242,56,104,0.25)'}}>
                          <NavIcon size="md" color={isActive ? 'inherit' : 'accent'} duotone={false} />
                        </span>
                        <span className={isActive ? 'font-black text-white' : ''}>For You</span>
                      </>
                    )}
                  </NavLink>
                  <NavLink to="/following" onClick={() => setMobileMoreOpen(false)} className="flex h-12 items-center gap-3 rounded-xl px-3 text-[15px] font-bold text-white/75 transition-all hover:bg-white/[0.06] hover:text-white">
                    {({ isActive }) => (
                      <>
                        <span className="grid h-9 w-9 place-items-center rounded-xl transition-all" style={isActive ? {background:'linear-gradient(135deg, rgba(37,244,238,0.7), rgba(179,136,255,0.7))', boxShadow:'0 0 14px rgba(37,244,238,0.35)'} : {background:'rgba(37,244,238,0.08)', border:'1px solid rgba(37,244,238,0.25)'}}>
                          <ProfileIcon size="md" color={isActive ? 'inherit' : 'accent2'} duotone={false} />
                        </span>
                        <span className={isActive ? 'font-black text-white' : ''}>Following</span>
                      </>
                    )}
                  </NavLink>
                </nav>

                <div className="my-4 border-t border-white/10" />
                <div className="mb-2 flex items-center justify-between px-2">
                  <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/40">Following accounts</h2>
                  {isAuthenticated && following.length > 0 && <Link to="/following/me" onClick={() => setMobileMoreOpen(false)} className="text-[11px] font-semibold text-[#F23868]">See all</Link>}
                </div>
                {isAuthenticated && following.length > 0 ? (
                  <div className="space-y-1">
                    {following.slice(0, 6).map(account => (
                      <Link key={account.id} to={`/profile/${account.username}`} onClick={() => setMobileMoreOpen(false)} className="flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60">
                        <Avatar src={account.avatar_url} size={36} alt={account.display_name || account.username} />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1 truncate text-[13px] font-semibold">{account.display_name || account.username}{account.is_verified && <VerifiedIcon size="xs" color="active" duotone={false} />}</span>
                          <span className="block truncate text-[11px] text-white/40">@{account.username}</span>
                        </span>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <p className="px-2 py-2 text-xs leading-relaxed text-white/40">{isAuthenticated ? 'Accounts you follow will appear here.' : 'Log in to see accounts you follow.'}</p>
                )}

                <div className="my-4 border-t border-white/10" />
                <h2 className="mb-2 px-2 text-[11px] font-bold uppercase tracking-[0.14em] text-white/40">Explore &amp; manage</h2>
                <div className="grid grid-cols-2 gap-2">
                  {mobileMoreItems.map(item => {
                    const Icon = item.icon
                    const badge = formatBadgeCount(item.badgeCount ?? 0)
                    return (
                      <Link
                        key={item.to}
                        to={item.to}
                        className="relative flex min-h-11 items-center gap-2 rounded-xl border border-white/[0.07] bg-white/[0.035] px-3 py-2.5 text-xs font-semibold text-white/75 transition hover:border-white/15 hover:bg-white/[0.07] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                        onClick={(event) => {
                          if (item.auth && !isAuthenticated) { event.preventDefault(); onAuth(item.to); return }
                          setMobileMoreOpen(false)
                        }}
                      >
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg" style={{background:'rgba(242,56,104,0.12)', border:'1px solid rgba(242,56,104,0.25)'}}><Icon size={15} color="accent" /></span>
                        <span className="truncate">{item.label}</span>
                        {badge && <span className="absolute right-1.5 top-1.5 min-w-4 rounded-full px-1 text-center text-[9px] font-bold text-white" style={{background:'linear-gradient(135deg, #F23868, #B388FF)', boxShadow:'0 0 10px rgba(242,56,104,0.5)'}}>{badge}</span>}
                      </Link>
                    )
                  })}
                </div>

                <div className="my-4 border-t border-white/10" />
                <h2 className="mb-1 px-2 text-[11px] font-bold uppercase tracking-[0.14em] text-white/40">Company &amp; support</h2>
                <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] px-2 py-1">
                  {[
                    { to: '/help', label: 'Help & support' },
                    { to: '/settings/guidelines', label: 'Community Guidelines' },
                    { to: '/terms', label: 'Terms of Use' },
                    { to: '/privacy', label: 'Privacy Policy' },
                  ].map(item => (
                    <Link key={item.to} to={item.to} onClick={() => setMobileMoreOpen(false)} className="flex min-h-10 items-center justify-between rounded-lg px-2 text-xs text-white/60 transition hover:bg-white/[0.05] hover:text-white">
                      {item.label}<BackIcon size="xs" color="muted" className="rotate-180 text-white/25" />
                    </Link>
                  ))}
                </div>

                <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-white/[0.035] px-3 py-2.5">
                  <span className="text-xs font-medium text-white/55">Appearance</span>
                  <ThemeSelector iconOnly ariaLabel="Color theme" />
                </div>
                {isAuthenticated ? (
                  <button type="button" className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-red-400/15 bg-red-400/[0.06] text-xs font-semibold text-red-300 transition hover:bg-red-400/10" onClick={async () => { setMobileMoreOpen(false); await logout(); navigate('/') }}>
                    <LogoutIcon size={17} color="error" /> Log out
                  </button>
                ) : (
                  <button type="button" className="mt-3 min-h-11 w-full rounded-xl bg-[#F23868] text-sm font-bold text-white transition hover:bg-[#ff456b]" onClick={() => { setMobileMoreOpen(false); openAuthModal('login') }}>Log in</button>
                )}
              </div>
            </aside>
          </>
        )}

        <CreateSheet
          open={createOpen}
          onClose={() => setCreateOpen(false)}
          onCreate={handleCreate}
          onGoLive={handleGoLive}
        />
      </div>
    </>
  )
}
