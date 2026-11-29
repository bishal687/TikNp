import { useState, useEffect, useCallback, useMemo } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import clsx from 'clsx'
import {
  FormBellIcon, LikeIcon, CommentIcon, FollowIcon, FormAtSignIcon, FormGiftIcon, LiveMainIcon,
  VerifiedIcon, FormCheckCheckIcon, FormSettingsIcon, FormCloseIcon, RefreshIcon,
} from '../components/icons'
import { useAuth } from '../contexts/AuthContext'
import { useAuthModal } from '../contexts/AuthModalContext'
import { useRequireAuth } from '../hooks/useRequireAuth'
import { useSidebarData } from '../contexts/SidebarDataContext'
import { api } from '../services/api'
import { Avatar } from '../components/ui'
import { SocialEmptyState, SocialHeader, SocialPage, SocialTabs } from '../components/social-ui'

type NType = 'like' | 'comment' | 'follow' | 'mention' | 'comment_reply' | 'follow_request' | 'follow_accepted' | 'gift' | 'live_started'

type Actor = { name: string; username: string; avatar: string; verified?: boolean }

type Notification = {
  id: string
  type: NType
  actor: Actor
  text: string
  time: string
  ts: number
  unread: boolean
  thumbnail?: string
  contentId?: string
  liveSessionId?: string
}

const categories = [
  { id: 'all', label: 'All' },
  { id: 'like', label: 'Likes' },
  { id: 'comment', label: 'Comments' },
  { id: 'follow', label: 'Followers' },
  { id: 'live_started', label: 'LIVE' },
  { id: 'mention', label: 'Mentions' },
] as const

const actionButton = 'grid h-9 w-9 shrink-0 place-items-center rounded-full text-[var(--ds-text-secondary)] transition-colors hover:bg-[var(--ds-bg-hover)] hover:text-[var(--ds-text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]'

function typeMeta(t: NType) {
  switch (t) {
    case 'like':
      return {
        icon: <LikeIcon size={15} className="text-[#F23868]" aria-hidden="true" />,
        shell: 'bg-[var(--ds-accent-muted)] border-[color-mix(in_srgb,var(--ds-accent)_22%,transparent)]',
      }
    case 'comment':
    case 'comment_reply':
      return {
        icon: <CommentIcon size={15} className="text-[#25F4EE]" aria-hidden="true" />,
        shell: 'bg-[var(--ds-info-muted)] border-[color-mix(in_srgb,var(--ds-info)_22%,transparent)]',
      }
    case 'follow':
    case 'follow_request':
    case 'follow_accepted':
      return {
        icon: <FollowIcon size={15} className="text-[#34D399]" aria-hidden="true" />,
        shell: 'bg-[var(--ds-success-muted)] border-[color-mix(in_srgb,var(--ds-success)_22%,transparent)]',
      }
    case 'mention':
      return {
        icon: <FormAtSignIcon size={15} className="text-[#FFD97A]" aria-hidden="true" />,
        shell: 'bg-[var(--ds-warning-muted)] border-[color-mix(in_srgb,var(--ds-warning)_22%,transparent)]',
      }
    case 'live_started':
      return {
        icon: <LiveMainIcon size={15} className="text-[#F23868]" aria-hidden="true" />,
        shell: 'bg-[var(--ds-accent-muted)] border-[color-mix(in_srgb,var(--ds-accent)_22%,transparent)]',
      }
    case 'gift':
      return {
        icon: <FormGiftIcon size={15} className="text-[#FFD97A]" aria-hidden="true" />,
        shell: 'bg-[var(--ds-accent-muted)] border-[color-mix(in_srgb,var(--ds-accent)_22%,transparent)]',
      }
    default:
      return {
        icon: <FormBellIcon size={15} className="text-[var(--ds-text-secondary)]" aria-hidden="true" />,
        shell: 'bg-[var(--ds-surface-elevated)] border-[var(--ds-border)]',
      }
  }
}

function textFor(n: any): string {
  switch (n.type) {
    case 'like': return 'liked your post'
    case 'comment': return 'commented on your post'
    case 'comment_reply': return 'replied to your comment'
    case 'follow': return 'started following you'
    case 'follow_request': return 'requested to follow you'
    case 'follow_accepted': return 'accepted your follow request'
    case 'mention': return 'mentioned you'
    case 'live_started': return 'started a LIVE session'
    case 'gift': return 'sent you a gift'
    default: return 'interacted with your content'
  }
}

function toNotification(n: any): Notification {
  const actor = n.actor
  const created = n.created_at ? new Date(n.created_at) : new Date()
  return {
    id: n.id,
    type: n.type as NType,
    actor: {
      name: actor?.name ?? actor?.username ?? 'Someone',
      username: actor?.username ?? 'someone',
      avatar: actor?.avatarUrl ?? `https://i.pravatar.cc/100?u=${actor?.username ?? 'x'}`,
      verified: Boolean(actor?.isVerified),
    },
    text: textFor(n),
    time: created.toLocaleString(),
    ts: created.getTime(),
    unread: !n.read,
    thumbnail: typeof n.thumbnail === 'string' ? n.thumbnail : typeof n.metadata?.thumbnailUrl === 'string' ? n.metadata.thumbnailUrl : undefined,
    contentId: typeof n.contentId === 'string' ? n.contentId : undefined,
    liveSessionId: typeof n.metadata?.session_public_id === 'string' ? n.metadata.session_public_id : undefined,
  }
}

function NotificationSkeleton() {
  return (
    <div className="flex items-start gap-3 border-b border-[var(--ds-border)] px-4 py-4 md:px-6" aria-hidden="true">
      <div className="h-12 w-12 shrink-0 rounded-full bg-[var(--ds-bg-hover)] animate-pulse" />
      <div className="min-w-0 flex-1 space-y-2 pt-1">
        <div className="h-3.5 w-3/4 max-w-[320px] rounded-full bg-[var(--ds-bg-hover)] animate-pulse" />
        <div className="h-3 w-28 rounded-full bg-[var(--ds-bg-hover)] animate-pulse" />
      </div>
    </div>
  )
}

export default function Notifications() {
  const navigate = useNavigate()
  const location = useLocation()
  const { isAuthenticated, isLoading } = useAuth()
  const { openAuthModal } = useAuthModal()
  const { requireAuth } = useRequireAuth()
  const { setNotificationsUnread, bumpNotifications, refresh: refreshSidebar } = useSidebarData()
  const [items, setItems] = useState<Notification[]>([])
  const [tab, setTab] = useState('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [unreadCount, setUnreadCount] = useState(0)
  const [followedBack, setFollowedBack] = useState<Record<string, boolean>>({})

  useEffect(() => {
    if (!isAuthenticated && !isLoading) {
      const from = location.pathname + location.search + location.hash
      openAuthModal('login', { message: 'Please log in to view notifications.' }, from)
    }
  }, [isAuthenticated, isLoading, openAuthModal, location])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const type = tab === 'all' ? undefined : tab
      const res = await api.get<{ data: { items: any[]; pagination: { hasMore: boolean; nextCursor: string | null }; unreadCount: number } }>(
        `/notifications${type ? `?type=${type}` : ''}`,
      )
      setItems(res.data.items.map(toNotification))
      setUnreadCount(res.data.unreadCount)
      setNotificationsUnread(res.data.unreadCount ?? 0)
    } catch (err: any) {
      if (!(err?.statusCode === 401 || err?.status === 401)) {
        setError(err?.message ?? 'Failed to load notifications')
      }
    } finally {
      setLoading(false)
    }
  }, [tab, setNotificationsUnread])

  useEffect(() => {
    if (isAuthenticated) void load()
  }, [isAuthenticated, load])

  const markRead = useCallback(async (id: string) => {
    const target = items.find(item => item.id === id)
    if (!target?.unread) return
    setItems(prev => prev.map(n => n.id === id ? { ...n, unread: false } : n))
    setUnreadCount(count => Math.max(0, count - 1))
    bumpNotifications(-1)
    try {
      await api.patch(`/notifications/${id}/read`)
      void refreshSidebar()
    } catch {
      void refreshSidebar()
    }
  }, [bumpNotifications, items, refreshSidebar])

  const markAllRead = useCallback(async () => {
    setItems(prev => prev.map(n => ({ ...n, unread: false })))
    setUnreadCount(0)
    setNotificationsUnread(0)
    try {
      await api.patch('/notifications/read-all')
      void refreshSidebar()
    } catch {
      void refreshSidebar()
    }
  }, [refreshSidebar, setNotificationsUnread])

  const remove = useCallback(async (id: string) => {
    setItems(prev => prev.filter(n => n.id !== id))
    try {
      await api.delete(`/notifications/${id}`)
      void refreshSidebar()
    } catch {
      void load()
    }
  }, [load, refreshSidebar])

  const openNotification = useCallback((n: Notification) => {
    if (n.unread) void markRead(n.id)
    if (n.type === 'live_started' && n.liveSessionId) {
      navigate(`/live/${encodeURIComponent(n.liveSessionId)}`)
      return
    }
    if (n.contentId) {
      navigate(`/watch/${n.contentId}`)
      return
    }
    if (n.type === 'follow' || n.type === 'follow_request' || n.type === 'follow_accepted') {
      navigate(`/profile/${n.actor.username}`)
    }
  }, [markRead, navigate])

  const subtitle = useMemo(() => unreadCount > 0
    ? `${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}`
    : "You're all caught up",
  [unreadCount])

  if (!isAuthenticated && !isLoading) return null

  return (
    <SocialPage>
      <SocialHeader
        title="All activity"
        subtitle={subtitle}
        right={(
          <>
            {unreadCount > 0 && (
              <button type="button" onClick={() => void markAllRead()} className={actionButton} aria-label="Mark all notifications read" title="Mark all read">
                <FormCheckCheckIcon size={18} aria-hidden="true" />
              </button>
            )}
            <button type="button" onClick={() => navigate('/settings/notifications')} className={actionButton} aria-label="Notification settings" title="Notification settings">
              <FormSettingsIcon size={18} aria-hidden="true" />
            </button>
          </>
        )}
      />

      <SocialTabs tabs={categories} active={tab} onChange={setTab} label="Notification filters" />

      <div className="px-4 md:px-6">
        {error && (
          <div className="my-4 flex items-center justify-between gap-3 rounded-xl border border-[color-mix(in_srgb,var(--ds-error)_28%,var(--ds-border))] p-3 text-sm" role="alert">
            <div className="min-w-0">
              <p className="font-semibold text-[var(--ds-error)]">Could not load notifications</p>
              <p className="mt-0.5 break-words text-xs text-[var(--ds-text-muted)]">{error}</p>
            </div>
            <button type="button" onClick={() => void load()} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[var(--ds-border)] px-3 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">
              <RefreshIcon size={14} aria-hidden="true" /> Retry
            </button>
          </div>
        )}

        {loading ? (
          <div role="status" aria-live="polite" aria-label="Loading notifications">
            <NotificationSkeleton />
            <NotificationSkeleton />
            <NotificationSkeleton />
            <NotificationSkeleton />
          </div>
        ) : items.length === 0 ? (
          <SocialEmptyState
            artwork="/assets/redesign/empty-activity-orbit-v1.png"
            title={tab === 'all' ? 'No activity yet' : `No ${categories.find(c => c.id === tab)?.label.toLowerCase() ?? ''} activity`}
            description={tab === 'all'
              ? 'When people interact with your content, you’ll see it here.'
              : 'Try another filter or check back after new activity arrives.'}
          />
        ) : (
          <div role="list" aria-label="Notifications">
            {items.map(n => {
              const meta = typeMeta(n.type)
              return (
                <article
                  key={n.id}
                  role="listitem"
                  className={clsx(
                    'group relative flex items-start gap-2 border-b border-[var(--ds-border)] px-1 py-4 transition-colors md:gap-3 md:px-2',
                    n.unread && 'bg-[color-mix(in_srgb,var(--ds-accent-muted)_32%,transparent)]',
                  )}
                >
                  <button
                    type="button"
                    onClick={() => openNotification(n)}
                    className="flex min-w-0 flex-1 items-start gap-3 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]"
                    aria-label={`${n.actor.name} ${n.text}. ${n.unread ? 'Unread.' : ''} ${n.time}`}
                  >
                    <div className="relative shrink-0">
                      <Avatar src={n.actor.avatar} size={44} alt={n.actor.name} />
                      <span className="absolute -bottom-1 -right-1 grid h-5 w-5 place-items-center rounded-full border-2 border-[var(--ds-bg)] bg-[var(--ds-bg-surface)]">
                        {meta.icon}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1 pt-0.5">
                      <p className={clsx('text-[13px] leading-snug break-words md:text-sm', n.unread ? 'text-[var(--ds-text-primary)]' : 'text-[var(--ds-text-secondary)]')}>
                        <span className="font-bold text-[var(--ds-text-primary)]">{n.actor.name}</span>
                        {n.actor.verified && <VerifiedIcon size={14} className="ml-1 inline-block -translate-y-[1px] text-[var(--ds-accent)]" aria-label="Verified" />}
                        <span className="font-normal"> {n.text}</span>
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <time className="text-[11px] text-[var(--ds-text-muted)]">{n.time}</time>
                        {n.unread && <span className="h-2 w-2 rounded-full" style={{background:'#F23868', boxShadow:'0 0 8px rgba(242,56,104,0.8)'}} aria-label="Unread" />}
                      </div>
                      {n.thumbnail && (
                        <img src={n.thumbnail} alt="" loading="lazy" className="mt-2 h-11 w-11 shrink-0 rounded-md object-cover bg-[var(--ds-bg-hover)] md:h-12 md:w-12" />
                      )}
                    </div>
                  </button>

                  {n.type === 'follow' && (
                    <button
                      type="button"
                      onClick={() => {
                        if (requireAuth({ action: 'follow this user' })) setFollowedBack(f => ({ ...f, [n.id]: !f[n.id] }))
                      }}
                      className={clsx(
                        'ml-[58px] -mt-2 min-h-8 rounded-md border px-3 text-[11px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]',
                        followedBack[n.id]
                          ? 'border-[var(--ds-border)] bg-[var(--ds-bg-surface)] text-[var(--ds-text-primary)]'
                          : 'border-transparent text-white',
                      )}
                      style={followedBack[n.id] ? undefined : {background:'linear-gradient(135deg, #F23868, #FF5C9E 55%, #B388FF)', boxShadow:'0 0 14px rgba(242,56,104,0.4)'}}
                    >
                      {followedBack[n.id] ? 'Following' : 'Follow back'}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => void remove(n.id)}
                    aria-label={`Dismiss notification from ${n.actor.name}`}
                    className={clsx(actionButton, 'h-8 w-8')}
                  >
                    <FormCloseIcon size={14} aria-hidden="true" />
                  </button>
                </article>
              )
            })}
          </div>
        )}
      </div>
    </SocialPage>
  )
}