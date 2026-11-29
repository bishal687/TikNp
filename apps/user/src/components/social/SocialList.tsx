import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import clsx from 'clsx'
import { Avatar, Button } from '../ui'
import { BackIcon, FormCloseIcon, FormSearchIcon, RefreshIcon, VerifiedIcon } from '../icons'
import { SocialEmptyState, SocialHeader, SocialPage, SocialTabs } from '../social-ui'
import type { SocialListKind, SocialTarget, SocialUser } from '../../hooks/useSocialList'

function formatCount(value: number) {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace('.0', '')}M`
  if (value >= 1_000) return `${(value / 1_000).toFixed(1).replace('.0', '')}K`
  return String(value)
}

export function SocialAvatar({ src, name, size = 48 }: { src?: string | null; name: string; size?: number }) {
  const ringStyle: React.CSSProperties = {
    background: 'conic-gradient(from 210deg, #F23868, #FF5C9E, #B388FF, #25F4EE, #F23868)',
    boxShadow: '0 0 14px rgba(242,56,104,0.35)',
  }
  if (src) {
    return (
      <span className="inline-grid shrink-0 place-items-center rounded-full p-[2px]" style={ringStyle}>
        <Avatar src={src} size={size} alt={name} className="!border-0" />
      </span>
    )
  }

  const initials = name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase() || '?'
  return (
    <span
      role="img"
      aria-label={name ? `${name} profile photo placeholder` : 'Profile photo placeholder'}
      className="inline-grid shrink-0 place-items-center rounded-full border-2 border-[var(--ds-border)] bg-[var(--ds-gradient-button)] font-bold text-[var(--ds-text-inverse)] shadow-[var(--ds-elevation-2),var(--ds-highlight-medium)]"
      style={{ width: size, height: size, fontSize: Math.max(12, Math.round(size * 0.32)) }}
    >
      <span aria-hidden="true">{initials}</span>
    </span>
  )
}

export function SocialSearchField({
  value,
  onChange,
  kind,
}: {
  value: string
  onChange: (value: string) => void
  kind: SocialListKind
}) {
  const label = `Search loaded ${kind}`
  return (
    <div className="relative">
      <FormSearchIcon size="sm" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--ds-text-muted)]" />
      <input
        type="search"
        value={value}
        onChange={event => onChange(event.target.value)}
        placeholder={label}
        aria-label={label}
        className="h-12 w-full rounded-full border border-[var(--ds-border)] bg-[var(--ds-input)] pl-10 pr-12 text-sm text-[var(--ds-text-primary)] shadow-[var(--ds-elevation-inset),var(--ds-highlight-subtle)] placeholder:text-[var(--ds-text-muted)] focus:border-[var(--ds-border-focus)] focus:outline-none focus:shadow-[var(--ds-elevation-inset),0_0_0_3px_var(--ds-focus-ring)]"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label={`Clear ${kind} search`}
          className="absolute right-1 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full text-[var(--ds-text-muted)] transition-colors hover:bg-[var(--ds-bg-hover)] hover:text-[var(--ds-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]"
        >
          <FormCloseIcon size="sm" />
        </button>
      )}
    </div>
  )
}

export function SocialUserCard({
  user,
  actions,
}: {
  user: SocialUser
  actions: ReactNode
}) {
  const profilePath = `/profile/${encodeURIComponent(user.username || user.id)}`
  return (
    <li className="flex min-w-0 items-center gap-3 rounded-2xl border border-[var(--ds-border)] bg-[var(--ds-bg-surface)] p-3.5 shadow-[var(--ds-elevation-1),var(--ds-highlight-subtle)] transition-all hover:border-[rgba(242,56,104,0.35)] hover:bg-[var(--ds-bg-hover)] hover:shadow-[0_6px_20px_rgba(242,56,104,0.12)] md:p-4">
      <Link
        to={profilePath}
        aria-label={`Open ${user.name} profile`}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]"
      >
        <SocialAvatar src={user.avatar} name={user.name} size={48} />
        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="truncate text-sm font-bold text-[var(--ds-text-primary)]">{user.name}</span>
            {user.verified && <VerifiedIcon size="sm" className="shrink-0 text-[#F23868]" aria-label="Verified" />}
          </span>
          <span className="block truncate text-xs text-[var(--ds-text-muted)]">@{user.username || 'unknown'}</span>
          {user.followsYou && (
            <span className="mt-1 block w-fit rounded-full px-2 py-0.5 text-[10px] font-semibold" style={{background:'rgba(242,56,104,0.14)', border:'1px solid rgba(242,56,104,0.3)', color:'#FF8FAB'}}>
              Follows you
            </span>
          )}
          {user.bio && <span className="mt-1 line-clamp-2 block text-[11px] leading-relaxed text-[var(--ds-text-muted)]">{user.bio}</span>}
          {user.isBlocked && <span className="mt-1 block text-[11px] font-medium text-[var(--ds-text-muted)]">Blocked</span>}
        </span>
      </Link>
      <div className="flex shrink-0 items-center gap-1">{actions}</div>
    </li>
  )
}

export function SocialListSkeleton({ kind }: { kind: SocialListKind }) {
  return (
    <ul className="grid gap-2 min-[1280px]:grid-cols-2" aria-busy="true" aria-label={`Loading ${kind}`}>
      {Array.from({ length: 6 }, (_, index) => (
        <li key={index} className="flex items-center gap-3 rounded-2xl border border-[var(--ds-border)] bg-[var(--ds-bg-surface)] p-3.5 md:p-4">
          <div className="h-12 w-12 shrink-0 animate-pulse rounded-full bg-[var(--ds-surface-elevated)]" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-4 w-1/3 rounded bg-[var(--ds-surface-elevated)] animate-pulse" />
            <div className="h-3 w-1/2 rounded bg-[var(--ds-surface-elevated)] animate-pulse" />
          </div>
          <div className="h-9 w-20 shrink-0 animate-pulse rounded-full bg-[var(--ds-surface-elevated)]" />
        </li>
      ))}
    </ul>
  )
}

export function SocialListLayout({
  kind,
  target,
  username,
  users,
  filteredUsers,
  query,
  onQueryChange,
  initialLoading,
  loadingMore,
  error,
  loadMoreError,
  needsAuth,
  hasMore,
  onBack,
  onRefresh,
  onRetry,
  onLoadMore,
  onLogin,
  onSelectTab,
  emptyState,
  renderActions,
  children,
}: {
  kind: SocialListKind
  target: SocialTarget | null
  username: string | null
  users: SocialUser[]
  filteredUsers: SocialUser[]
  query: string
  onQueryChange: (value: string) => void
  initialLoading: boolean
  loadingMore: boolean
  error: string | null
  loadMoreError: string | null
  needsAuth: boolean
  hasMore: boolean
  onBack: () => void
  onRefresh: () => void
  onRetry: () => void
  onLoadMore: () => void
  onLogin: () => void
  onSelectTab: (kind: SocialListKind) => void
  emptyState: ReactNode
  renderActions: (user: SocialUser) => ReactNode
  children?: ReactNode
}) {
  const title = kind === 'followers' ? 'Followers' : 'Following'
  const count = kind === 'followers' ? target?.followerCount : target?.followingCount
  const subtitle = target
    ? `@${target.username} · ${formatCount(count ?? 0)} ${kind}`
    : username
      ? `@${username}`
      : `People ${kind === 'followers' ? 'who follow this account' : 'this account follows'}`
  const searching = !!query.trim()

  return (
    <SocialPage>
      <SocialHeader
        title={title}
        subtitle={subtitle}
        left={(
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to profile"
            className="grid h-11 w-11 place-items-center rounded-full transition-colors hover:bg-[var(--ds-bg-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]"
          >
            <BackIcon size="lg" />
          </button>
        )}
        right={(
          <button
            type="button"
            onClick={onRefresh}
            disabled={initialLoading || loadingMore}
            aria-label={`Refresh ${kind}`}
            className="grid h-11 w-11 place-items-center rounded-full transition-colors hover:bg-[var(--ds-bg-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshIcon size="sm" />
          </button>
        )}
      />

      {username && (
        <SocialTabs
          tabs={[{ id: 'followers', label: 'Followers' }, { id: 'following', label: 'Following' }]}
          active={kind}
          onChange={value => onSelectTab(value as SocialListKind)}
          label="Profile social lists"
        />
      )}

      <div className="px-3 pb-[calc(var(--ds-mobile-nav-height,64px)+var(--ds-safe-bottom,0px)+24px)] pt-4 md:px-6 md:pb-10">
        <SocialSearchField value={query} onChange={onQueryChange} kind={kind} />
        {users.length > 0 && (
          <p className="mb-3 mt-2 text-[11px] text-[var(--ds-text-muted)]">Search applies to profiles loaded on this page.</p>
        )}

        {initialLoading && <SocialListSkeleton kind={kind} />}

        {!initialLoading && error && (
          <SocialEmptyState
            title={`Couldn't load ${kind}`}
            description={error}
            action={needsAuth ? (
              <Button className="h-11" onClick={onLogin}>Log in</Button>
            ) : (
              <Button variant="secondary" className="h-11" onClick={onRetry}><RefreshIcon size="sm" /> Retry</Button>
            )}
          />
        )}

        {!initialLoading && !error && users.length === 0 && emptyState}

        {!initialLoading && !error && users.length > 0 && filteredUsers.length === 0 && (
          <SocialEmptyState
            compact
            title={`No matches in loaded ${kind}`}
            description={hasMore ? 'Try another name or load more profiles.' : 'Try a different name or username.'}
            action={<Button variant="secondary" className="h-11" onClick={() => onQueryChange('')}>Clear search</Button>}
          />
        )}

        {!initialLoading && !error && filteredUsers.length > 0 && (
          <ul className={clsx('grid gap-2 min-[1280px]:grid-cols-2')} aria-label={title} aria-busy={loadingMore}>
            {filteredUsers.map(user => (
              <SocialUserCard key={user.id} user={user} actions={renderActions(user)} />
            ))}
          </ul>
        )}

        {!initialLoading && !error && users.length > 0 && (
          <div className="mt-5 flex flex-col items-center gap-3">
            <p className="text-center text-[11px] text-[var(--ds-text-muted)]" aria-live="polite">
              {searching ? `${filteredUsers.length} matching · ${users.length} loaded` : `${users.length} loaded`}
            </p>
            {loadMoreError && (
              <div role="alert" className="flex w-full max-w-md flex-col items-center gap-3 rounded-xl border border-[var(--ds-error)]/25 bg-[var(--ds-error-muted)] p-3 text-center text-xs text-[var(--ds-error)]">
                <p>{loadMoreError}</p>
                <Button variant="secondary" className="h-10 px-4 text-xs" onClick={onLoadMore}>Try again</Button>
              </div>
            )}
            {hasMore && (
              <Button variant="secondary" className="h-11 min-w-32 px-5 text-sm" onClick={onLoadMore} loading={loadingMore}>
                Load more
              </Button>
            )}
          </div>
        )}
      </div>
      {children}
    </SocialPage>
  )
}
