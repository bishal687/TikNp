import { useState, useEffect, useCallback, useRef } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import clsx from 'clsx'
import { useAuth } from '../contexts/AuthContext'
import { useAuthModal } from '../contexts/AuthModalContext'
import { useRequireAuth } from '../hooks/useRequireAuth'
import { api } from '../services/api'
import { SupportersPanel } from '../components/SupportersPanel'
import { Avatar, Button, Dialog, Spinner, Toast } from '../components/ui'
import { ProfileActionMenu, type ProfileActionMenuItem } from '../components/profile/ProfileActionMenu'
import { ShareIcon, BookmarkIcon, FormCopyIcon, MapPinIcon, LinkIcon, FormCalendarIcon, CommentIcon, FormFlagIcon, FormUserXIcon, FormSuccessIcon, FormEyeIcon, FormExternalLinkIcon, FormEditIcon, FormImageIcon, PlayIcon, CameraIcon, FormCloseIcon, FormPlusIcon, FormUserCheckIcon, FormLockIcon, FormHeartIcon, FormCheckIcon, FormGridIcon, FormListIcon, FormClockIcon, TrendingIcon, WalletIcon, SettingsIcon, SaveIcon } from '../components/icons'
import { DraftLibrary } from '../features/create/DraftLibrary'
import { DraftDetails } from '../features/create/DraftDetails'
import { getServerDrafts, type ServerDraft } from '../features/create/drafts-api'

const panel3d = 'border border-[var(--ds-border)] bg-[var(--ds-bg-surface)] shadow-[var(--ds-elevation-2),var(--ds-highlight-subtle)]'
const card3d = 'border border-[var(--ds-border)] bg-[var(--ds-bg-surface)] shadow-[var(--ds-elevation-1),var(--ds-highlight-subtle)] transition-all duration-[var(--ds-motion-base)] ease-out hover:-translate-y-1 hover:shadow-[var(--ds-elevation-3),var(--ds-highlight-medium)] hover:border-[var(--ds-border-hover)] motion-reduce:transform-none motion-reduce:transition-none'

function formatCount(n: number): string {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1).replace('.0', '')}M`
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace('.0', '')}K`
  return String(n)
}

type ProfileData = {
  id: string
  username: string
  display_name: string | null
  bio: string | null
  avatar_url: string | null
  cover_url: string | null
  website: string | null
  location: string | null
  is_verified: boolean
  is_private: boolean
  account_status: string
  follower_count: number
  following_count: number
  post_count: number
  likes_count: number
  created_at: string | null
}

type UserPost = {
  id: string
  caption: string | null
  thumbnail: string | null
  videoUrl: string | null
  duration: string | null
  views: number
  likes: number
  comments: number
  createdAt: string | null
}

type FollowStatus = {
  status: string | null
  isFollowing: boolean
  isPrivate: boolean
  isBlocked: boolean
}

type SortOption = 'latest' | 'popular' | 'oldest'

function formatDuration(seconds: number | null): string {
  if (!seconds) return '0:00'
  const total = Math.floor(seconds)
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

const SORT_OPTIONS: { value: SortOption; label: string; icon: React.ReactNode }[] = [
  { value: 'latest', label: 'Latest', icon: <FormClockIcon size={14} /> },
  { value: 'popular', label: 'Popular', icon: <TrendingIcon size={14} /> },
  { value: 'oldest', label: 'Oldest', icon: <FormClockIcon size={14} className="rotate-180" /> },
]

const TABS = [
  { id: 'Videos', label: 'Videos', Icon: FormGridIcon, countKey: 'post_count' as keyof ProfileData },
  { id: 'Favorites', label: 'Favorites', Icon: BookmarkIcon, countKey: null },
  { id: 'Liked', label: 'Liked', Icon: FormHeartIcon, countKey: null },
] as const

const DRAFTS_TAB = { id: 'Drafts', label: 'Drafts', Icon: SaveIcon, countKey: null } as const

export default function Profile() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user: authUser, isAuthenticated } = useAuth()
  const { openAuthModal } = useAuthModal()
  const { requireAuth } = useRequireAuth()

  const targetUsername = id && id !== 'me' ? id : (authUser?.username ?? '')
  const isOwn = !id || id === 'me' || id === authUser?.id || (!!authUser && targetUsername.toLowerCase() === authUser.username.toLowerCase())

  const [profile, setProfile] = useState<ProfileData | null>(null)
  const [profileLoading, setProfileLoading] = useState(true)
  const [profileError, setProfileError] = useState<string | null>(null)
  const [followStatus, setFollowStatus] = useState<FollowStatus | null>(null)
  const [posts, setPosts] = useState<UserPost[]>([])
  const [postsLoading, setPostsLoading] = useState(false)
  const [postsError, setPostsError] = useState<string | null>(null)
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [hasMore, setHasMore] = useState(false)
  const [tab, setTab] = useState<'Videos' | 'Favorites' | 'Liked' | 'Drafts'>('Videos')
  const [selectedDraft, setSelectedDraft] = useState<ServerDraft | null>(null)
  const [draftRefreshKey, setDraftRefreshKey] = useState(0)
  const [draftCount, setDraftCount] = useState(0)
  const [sort, setSort] = useState<SortOption>('latest')
  const [shareCopied, setShareCopied] = useState(false)
  const [blockOpen, setBlockOpen] = useState(false)
  const [blockLoading, setBlockLoading] = useState(false)
  const [actionNotice, setActionNotice] = useState<{ message: string; variant: 'success' | 'error' } | null>(null)
  const [followLoading, setFollowLoading] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')

  const loadProfile = useCallback(async () => {
    if (!targetUsername) {
      setProfileLoading(false)
      return
    }
    setProfileLoading(true)
    setProfileError(null)
    try {
      const res = await api.get<{ data: ProfileData }>(`/users/${targetUsername}`)
      setProfile(res.data)
    } catch (err: any) {
      if (err?.statusCode === 401 || err?.status === 401) {
        openAuthModal('login', { message: 'Please log in to view this profile.' })
      } else {
        setProfileError(err?.message ?? 'Failed to load profile')
      }
    } finally {
      setProfileLoading(false)
    }
  }, [targetUsername, openAuthModal])

  const loadFollowStatus = useCallback(async () => {
    if (!isAuthenticated || !profile?.id) return
    try {
      const res = await api.get<any>(`/users/${profile.id}/follow-status`)
      const status = res?.data ?? res
      setFollowStatus({
        status: status?.status ?? null,
        isFollowing: !!status?.isFollowing,
        isPrivate: !!status?.isPrivate,
        isBlocked: !!status?.isBlocked,
      })
    } catch {
      // Follow status is non-critical; fail silently
    }
  }, [isAuthenticated, profile?.id])

  const loadPosts = useCallback(async (cursor?: string) => {
    if (!targetUsername) {
      setPostsLoading(false)
      return
    }
    setPostsLoading(true)
    setPostsError(null)
    try {
      const endpoint = tab === 'Videos'
        ? `/users/${targetUsername}/posts`
        : tab === 'Liked'
        ? `/users/${targetUsername}/liked-posts`
        : `/users/${targetUsername}/favorites`
      const res = await api.get<any>(
        `${endpoint}?limit=24${cursor ? `&cursor=${cursor}` : ''}`
      )
      const payload = res?.data ?? res
      const items = Array.isArray(payload?.items) ? payload.items : []
      const pagination = payload?.pagination ?? {}
      const mapped: UserPost[] = items.map((p: any) => {
        const media = p.media?.[0]
        return {
          id: p.id,
          caption: p.caption ?? null,
          thumbnail: media?.thumbnailUrl ?? null,
          videoUrl: media?.url ?? null,
          duration: media?.durationSeconds ? formatDuration(media.durationSeconds) : null,
          views: p.viewsCount ?? 0,
          likes: p.likesCount ?? 0,
          comments: p.commentsCount ?? 0,
          createdAt: p.publishedAt ?? null,
        }
      })
      if (cursor) {
        setPosts(prev => [...prev, ...mapped])
      } else {
        setPosts(mapped)
      }
      setNextCursor(pagination.nextCursor ?? pagination.next_cursor ?? null)
      setHasMore(!!(pagination.hasMore ?? pagination.has_more))
    } catch (err: any) {
      if (err?.statusCode === 401 || err?.status === 401) {
        openAuthModal('login', { message: 'Please log in to view this profile.' })
      } else {
        setPostsError(err?.message ?? 'Failed to load posts')
      }
    } finally {
      setPostsLoading(false)
    }
  }, [targetUsername, tab, sort, openAuthModal])

  useEffect(() => {
    let cancelled = false
    async function init() {
      await loadProfile()
      await loadPosts()
    }
    if (!cancelled) init()
    return () => { cancelled = true }
  }, [loadProfile, loadPosts])

  useEffect(() => {
    loadFollowStatus()
  }, [loadFollowStatus, profile?.id])

  useEffect(() => {
    setPosts([])
    setNextCursor(null)
    setHasMore(false)
    loadPosts()
  }, [tab, sort, loadPosts])

  const loadMorePosts = useCallback(async () => {
    if (postsLoading || !hasMore || !nextCursor) return
    await loadPosts(nextCursor)
  }, [postsLoading, hasMore, nextCursor, loadPosts])

  const base = profile ? {
    ...profile,
    follower_count: profile.follower_count ?? 0,
    following_count: profile.following_count ?? 0,
    post_count: profile.post_count ?? 0,
    likes_count: profile.likes_count ?? 0,
  } : {
    id: '',
    username: targetUsername,
    display_name: null,
    bio: null,
    avatar_url: null,
    cover_url: null,
    website: null,
    location: null,
    is_verified: false,
    is_private: false,
    account_status: 'active',
    follower_count: 0,
    following_count: 0,
    post_count: 0,
    likes_count: 0,
    created_at: null,
  }

  const isFollowing = followStatus?.isFollowing ?? false
  const isBlocked = followStatus?.isBlocked ?? false
  const isPrivate = base.is_private
  const canViewLists = isOwn || !isPrivate
  const visibleTabs = isOwn ? [DRAFTS_TAB, ...TABS] : [...TABS]

  useEffect(() => {
    if (!isOwn || !isAuthenticated) { setDraftCount(0); return }
    let cancelled = false
    void getServerDrafts()
      .then(drafts => { if (!cancelled) setDraftCount(drafts.length) })
      .catch(() => { if (!cancelled) setDraftCount(0) })
    return () => { cancelled = true }
  }, [isOwn, isAuthenticated, draftRefreshKey])

  const observerRef = useRef<IntersectionObserver | null>(null)
  const loadMoreRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (observerRef.current) {
      observerRef.current.disconnect()
    }
    observerRef.current = new IntersectionObserver((entries) => {
      const target = entries[0]
      if (target.isIntersecting && hasMore && !postsLoading) {
        loadMorePosts()
      }
    }, { threshold: 0.1, rootMargin: '100px' })

    if (loadMoreRef.current) {
      observerRef.current.observe(loadMoreRef.current)
    }
    return () => {
      if (observerRef.current) {
        observerRef.current.disconnect()
      }
    }
  }, [hasMore, postsLoading, loadMorePosts])

  useEffect(() => {
    if (!actionNotice) return
    const timeout = window.setTimeout(() => setActionNotice(null), 3500)
    return () => window.clearTimeout(timeout)
  }, [actionNotice])

  const toggleFollow = async () => {
    if (!requireAuth({ action: 'follow this creator' })) return
    if (!base.id || followLoading) return
    setFollowLoading(true)
    try {
      if (isFollowing) {
        const res = await api.delete<any>(`/users/${base.id}/follow`)
        const payload = res?.data ?? res
        const nextFollowing = payload?.status === 'accepted' || payload?.status === 'pending' ? true : false
        setFollowStatus(prev => prev ? { ...prev, status: payload?.status ?? 'unfollowed', isFollowing: nextFollowing } : null)
        setProfile(prev => prev ? {
          ...prev,
          follower_count: Math.max(0, prev.follower_count - 1)
        } : prev)
      } else {
        const res = await api.post<any>(`/users/${base.id}/follow`, { userId: base.id })
        const payload = res?.data ?? res
        const status = payload?.status ?? 'accepted'
        const nextFollowing = status === 'accepted'
        setFollowStatus(prev => prev ? { ...prev, status, isFollowing: nextFollowing } : { status, isFollowing: nextFollowing, isPrivate: base.is_private, isBlocked: false })
        if (nextFollowing) {
          setProfile(prev => prev ? { ...prev, follower_count: prev.follower_count + 1 } : prev)
        }
      }
    } catch (err: any) {
      console.error('Follow failed:', err?.message ?? err)
    } finally {
      setFollowLoading(false)
    }
  }

  const profilePath = `/profile/${base.username || targetUsername}`
  const handleShare = async () => {
    const url = `${window.location.origin}${profilePath}`
    if (navigator.share) {
      try {
        await navigator.share({ title: base.display_name ?? base.username, text: base.bio ?? '', url })
      } catch (err: any) {
        if (err?.name !== 'AbortError') setActionNotice({ message: 'Could not share this profile. Try copying the link instead.', variant: 'error' })
      }
    } else {
      await copyLink()
    }
  }

  const copyLink = async () => {
    const url = `${window.location.origin}${profilePath}`
    try {
      await navigator.clipboard.writeText(url)
      setShareCopied(true)
      setActionNotice({ message: 'Profile link copied', variant: 'success' })
      setTimeout(() => setShareCopied(false), 1500)
    } catch {
      setActionNotice({ message: 'Could not copy the profile link. Please try again.', variant: 'error' })
    }
  }

  const blockAccount = async () => {
    if (!requireAuth({ action: 'block this account' })) return
    if (!base.id || blockLoading) return
    setBlockLoading(true)
    try {
      await api.post(`/users/${base.id}/block`, {})
      setFollowStatus(prev => prev
        ? { ...prev, isBlocked: true, isFollowing: false, status: 'blocked' }
        : { status: 'blocked', isFollowing: false, isPrivate: base.is_private, isBlocked: true })
      setBlockOpen(false)
      setActionNotice({ message: `@${base.username} has been blocked`, variant: 'success' })
    } catch (err: any) {
      if (err?.statusCode === 401 || err?.status === 401) {
        openAuthModal('login', { message: 'Please log in to block this account.' })
      } else {
        setActionNotice({ message: err?.message ?? 'Could not block this account. Please try again.', variant: 'error' })
      }
    } finally {
      setBlockLoading(false)
    }
  }

  const profileActions: ProfileActionMenuItem[] = isOwn ? [
    { label: 'Settings', icon: <SettingsIcon size={16} />, onClick: () => navigate('/settings') },
    { label: 'Privacy & safety', icon: <FormLockIcon size={16} />, onClick: () => navigate('/settings/privacy') },
  ] : [
    { label: shareCopied ? 'Copied!' : 'Copy profile link', icon: <FormCopyIcon size={16} />, onClick: () => copyLink() },
    {
      label: 'Report account (unavailable)',
      icon: <FormFlagIcon size={16} />,
      danger: true,
      separated: true,
      disabled: true,
      description: 'Account reporting is not supported by the backend yet.',
    },
    {
      label: blockLoading ? 'Blocking…' : isBlocked ? 'Account blocked' : 'Block account',
      icon: <FormUserXIcon size={16} />,
      danger: true,
      disabled: isBlocked || blockLoading,
      onClick: () => setBlockOpen(true),
    },
    { label: 'Share profile', icon: <ShareIcon size={16} />, onClick: () => handleShare() },
  ]

  return (
    <div className="min-h-screen bg-[var(--ds-bg)] text-[var(--ds-text-primary)] max-md:h-dvh max-md:overflow-hidden max-md:flex max-md:flex-col" style={{ backgroundImage: 'var(--ds-gradient-surface)' }}>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-64 md:h-72" style={{background:'radial-gradient(ellipse at top, rgba(242,56,104,0.16), transparent 70%), radial-gradient(ellipse at top right, rgba(179,136,255,0.08), transparent 50%)'}} aria-hidden="true" />
      <div className="mobile-page max-md:min-h-0 max-md:flex-1 max-md:overflow-y-auto max-md:overscroll-contain lv-scroll max-md:px-0 md:max-w-screen-2xl md:mx-auto md:px-6 lg:px-8">
        {/* Profile Header */}
        {profile && (
          <div className="relative py-3 md:py-6 max-md:pt-0">
            <div className="relative flex h-14 items-center justify-center border-b border-[var(--ds-border)] px-3 md:h-16 md:border-b-0 md:px-6">
              <div className="absolute left-1/2 flex max-w-[70%] -translate-x-1/2 items-center gap-1" aria-label={`${base.display_name ?? 'User'} profile`}>
                <h1 className="truncate text-[15px] font-bold tracking-[-0.01em] text-[var(--ds-text-primary)] md:text-lg">
                  {base.display_name ?? 'User'}
                </h1>
                <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-[var(--ds-text-secondary)]" fill="currentColor" aria-hidden="true">
                  <path d="m7 10 5 5 5-5z" />
                </svg>
              </div>
              <div className="ml-auto">
                <ProfileActionMenu items={profileActions} ariaLabel="More profile actions" />
              </div>
            </div>
          <div className={clsx('relative mx-auto mt-4 max-w-4xl px-4 text-center max-md:border-0 max-md:bg-transparent max-md:shadow-none md:mt-2 md:rounded-[28px] md:px-10 md:py-8', panel3d)}>
            <div className="pointer-events-none absolute inset-0 hidden overflow-hidden rounded-[28px] bg-[linear-gradient(135deg,var(--ds-highlight-subtle),transparent_48%)] md:block" aria-hidden="true" />
            <div className="relative">
                <div className="relative mx-auto w-fit">
                  <div
                    className="rounded-full p-[3px] md:p-1"
                    style={{
                      background: 'conic-gradient(from 210deg, #F23868, #FF5C9E, #B388FF, #25F4EE, #F23868)',
                      boxShadow: '0 0 30px rgba(242,56,104,0.4), 0 0 60px rgba(179,136,255,0.15)',
                    }}
                  >
                    <div className="rounded-full bg-[var(--ds-bg)] p-[3px] md:p-1">
                      <Avatar
                        src={base.avatar_url || 'https://i.pravatar.cc/100?img=1'}
                        size={96}
                        alt={base.display_name ?? base.username}
                        className="[&_img]:!h-[82px] [&_img]:!w-[82px] [&_img]:!rounded-full md:[&_img]:!h-[96px] md:[&_img]:!w-[96px]"
                      />
                    </div>
                  </div>
                  {isOwn && (
                    <button
                      type="button"
                      onClick={() => setShowEditModal(true)}
                      aria-label="Edit profile photo"
                      className="absolute bottom-0 right-0 grid h-8 w-8 place-items-center rounded-full border-2 text-white transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] md:h-9 md:w-9"
                      style={{
                        borderColor: 'var(--ds-bg)',
                        background: 'linear-gradient(135deg, #F23868, #B388FF)',
                        boxShadow: '0 0 16px rgba(242,56,104,0.55)',
                      }}
                    >
                      <CameraIcon size={14} />
                    </button>
                  )}
                  {base.is_verified && (
                    <span
                      className="absolute bottom-1 left-0 grid h-6 w-6 place-items-center rounded-full border-2 text-white shadow-[0_0_14px_rgba(242,56,104,0.6)] md:h-7 md:w-7"
                      style={{
                        borderColor: 'var(--ds-bg)',
                        background: 'linear-gradient(135deg, #F23868, #B388FF)',
                      }}
                      aria-label="Verified account"
                    >
                      <FormCheckIcon size={13} />
                    </span>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 md:mt-4">
                  <p className="text-sm font-semibold text-[var(--ds-text-primary)] md:text-base">@{base.username}</p>
                  {base.is_private && (
                    <span className="inline-flex items-center text-[var(--ds-text-secondary)]" aria-label="Private account" title="Private account">
                      <FormLockIcon size={12} />
                    </span>
                  )}
                  {base.is_verified && (
                    <span className="inline-flex items-center text-[#FF8FAB]" aria-label="Verified" style={{filter:'drop-shadow(0 0 6px rgba(242,56,104,0.6))'}}>
                      <FormCheckIcon size={13} />
                    </span>
                  )}
                </div>

                {base.bio && (
                  <p className="mx-auto mt-2 line-clamp-3 max-w-md whitespace-pre-wrap break-words text-[13px] leading-[1.45] text-[var(--ds-text-secondary)] md:mt-3 md:line-clamp-none md:text-sm">
                    {base.bio}
                  </p>
                )}

                <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-[var(--ds-text-muted)] md:mt-3 md:text-xs">
                  {base.location && (
                    <span className="inline-flex min-w-0 max-w-full items-center gap-1">
                      <MapPinIcon size={12} className="shrink-0" /> <span className="truncate">{base.location}</span>
                    </span>
                  )}
                  {base.website && (
                    <a
                      href={base.website.startsWith('http') ? base.website : `https://${base.website}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-w-0 max-w-full items-center gap-1 font-medium text-[var(--ds-text-secondary)] transition-colors hover:text-[var(--ds-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]"
                    >
                      <LinkIcon size={12} className="shrink-0" />
                      <span className="truncate">{base.website.replace(/^https?:\/\//, '')}</span>
                      <FormExternalLinkIcon size={10} className="shrink-0 opacity-60" />
                    </a>
                  )}
                  {base.created_at && (
                    <span className="inline-flex items-center gap-1">
                      <FormCalendarIcon size={12} /> Joined {new Date(base.created_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                    </span>
                  )}
                </div>
              </div>
            </div>

          <div className="mx-auto mt-4 grid w-full max-w-sm grid-cols-3 px-4 md:mt-5 md:max-w-md md:px-0">
            {[{ label: 'Following', value: base.following_count, onClick: () => canViewLists && navigate(`/following/${base.username || targetUsername}`), aria: 'View following' }, { label: 'Followers', value: base.follower_count, onClick: () => canViewLists && navigate(`/followers/${base.username || targetUsername}`), aria: 'View followers' }, { label: 'Likes', value: base.likes_count, onClick: () => canViewLists && navigate(`/likes/${base.username || targetUsername}`), aria: 'View likes' }].map(stat => (
              <button
                key={stat.label}
                type="button"
                onClick={stat.onClick}
                disabled={!canViewLists}
                aria-label={stat.aria}
                className="group flex min-w-0 flex-col items-center gap-0.5 rounded-lg px-2 py-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] disabled:cursor-not-allowed disabled:opacity-50 md:py-2"
              >
                <span className="tn-nums text-[17px] font-black leading-tight text-[var(--ds-text-primary)] transition-colors group-hover:text-[#FF8FAB] md:text-xl" style={{textShadow:'0 0 20px rgba(242,56,104,0.15)'}}>{formatCount(stat.value)}</span>
                <span className="text-xs font-semibold text-[var(--ds-text-secondary)] transition-colors group-hover:text-[var(--ds-text-primary)]">{stat.label}</span>
              </button>
            ))}
          </div>

          <div className={clsx('mx-auto mt-4 grid w-full max-w-sm gap-2 px-4 md:flex md:max-w-none md:flex-wrap md:justify-center md:px-0', isOwn ? 'grid-cols-[1fr_44px_44px]' : isBlocked ? 'grid-cols-[1fr_44px]' : 'grid-cols-[1fr_1fr_44px]')}>
            {isOwn ? (
              <>
                <Button variant="primary" onClick={() => setShowEditModal(true)} className="h-10 min-w-0 w-full rounded-lg px-3 text-[13px] font-bold md:h-11 md:rounded-xl md:px-5 md:text-sm" style={{background:'linear-gradient(135deg, #F23868, #FF5C9E 55%, #B388FF)', boxShadow:'0 6px 22px rgba(242,56,104,0.4), inset 0 1px 0 rgba(255,255,255,0.2)', border:'none'}}>
                  <FormEditIcon size={13} /> Edit profile
                </Button>
                <Button variant="secondary" onClick={handleShare} aria-label="Share profile" className="h-10 w-11 min-w-0 rounded-lg !px-0 !py-0 text-[13px] font-semibold md:inline-flex md:h-11 md:w-auto md:rounded-xl md:!px-5 md:!py-3.5 md:text-sm" style={{borderColor:'rgba(255,255,255,0.14)', background:'rgba(255,255,255,0.05)', backdropFilter:'blur(12px)'}}>
                  <ShareIcon size={15} className="shrink-0" /> <span className="hidden md:inline">Share</span>
                </Button>
                <Button variant="secondary" onClick={() => navigate('/wallet')} aria-label="Wallet" className="h-10 w-11 min-w-0 rounded-lg !px-0 !py-0 text-[13px] font-semibold md:inline-flex md:h-11 md:w-auto md:rounded-xl md:!px-5 md:!py-3.5 md:text-sm" style={{borderColor:'rgba(242,56,104,0.3)', background:'rgba(242,56,104,0.1)', color:'#FF8FAB', backdropFilter:'blur(12px)'}}>
                  <WalletIcon size={15} className="shrink-0" /> <span className="hidden md:inline">Wallet</span>
                </Button>
              </>
            ) : isBlocked ? (
              <Button variant="secondary" disabled className="h-10 min-w-0 w-full rounded-lg px-3 text-[13px] font-semibold md:h-11 md:rounded-xl md:px-5 md:text-sm">
                Blocked
              </Button>
            ) : (
              <Button onClick={toggleFollow} variant={isFollowing ? 'secondary' : 'primary'} loading={followLoading} className="h-10 min-w-0 w-full rounded-lg px-2 text-[13px] font-semibold md:h-11 md:rounded-xl md:px-5 md:text-sm" style={!isFollowing ? {background:'linear-gradient(135deg, #F23868, #FF5C9E 55%, #B388FF)', boxShadow:'0 6px 22px rgba(242,56,104,0.4), inset 0 1px 0 rgba(255,255,255,0.2)', border:'none'} : undefined}>
                {isFollowing ? 'Following' : 'Follow'}
              </Button>
            )}
            {!isOwn && !isBlocked && (
              <Button variant="secondary" onClick={() => navigate('/inbox')} className="h-10 min-w-0 w-full rounded-lg px-2 text-[13px] font-semibold md:h-11 md:rounded-xl md:px-5 md:text-sm" style={{borderColor:'rgba(37,244,238,0.3)', background:'rgba(37,244,238,0.08)', color:'#7DF9F4'}}>
                <CommentIcon size={13} /> <span className="truncate">Message</span>
              </Button>
            )}
            {!isOwn && (
              <Button variant="secondary" onClick={handleShare} aria-label="Share profile" className="h-10 w-11 min-w-0 rounded-lg !px-0 !py-0 text-[13px] font-semibold md:h-11 md:w-auto md:rounded-xl md:!px-5 md:!py-3.5 md:text-sm">
                <ShareIcon size={15} className="shrink-0" /> <span className="hidden md:inline">Share</span>
              </Button>
            )}
          </div>

          {isOwn && base.id && (
            <div className="mx-auto mt-4 max-w-2xl px-4 md:mt-5 md:px-0">
              <SupportersPanel creatorPublicId={String(base.id)} />
            </div>
          )}
        </div>
      )}

        {/* Content Area */}
        <div className="relative py-3 pb-4 md:py-4 md:pb-8">
        {profileLoading && !profile && (
          <div className={clsx('flex flex-col items-center justify-center py-16 md:py-20 rounded-2xl md:rounded-[28px]', panel3d)}>
            <Spinner size={32} />
            <p className="tn-body-sm text-[var(--ds-text-muted)] mt-3">Loading profile...</p>
          </div>
        )}

        {!profileLoading && profileError && !profile && (
          <div className={clsx('text-center py-12 md:py-16 px-4 md:px-6 space-y-3 md:space-y-4 rounded-2xl md:rounded-[28px]', panel3d)}>
            <div className="mx-auto w-12 h-12 md:w-14 md:h-14 rounded-2xl bg-[var(--ds-error-muted)] border border-[var(--ds-error)]/20 flex items-center justify-center text-[var(--ds-error)] shadow-[var(--ds-elevation-1)]"><FormFlagIcon size={20} /></div>
            <div>
              <h3 className="tn-h4 text-[var(--ds-text-primary)]">Unable to load profile</h3>
              <p className="tn-body-sm text-[var(--ds-text-muted)] mt-1">{profileError}</p>
            </div>
            <Button variant="secondary" onClick={() => window.location.reload()}>Retry</Button>
          </div>
        )}

        {!profileLoading && !profileError && !profile && (
          <div className={clsx('text-center py-12 md:py-16 rounded-2xl md:rounded-[28px]', panel3d)}>
            <p className="tn-body text-[var(--ds-text-muted)]">Profile not available.</p>
          </div>
        )}

        {profile && (
          <>
            {/* Tab Navigation + Sort Controls */}
              <div className="mt-3 border-b border-[var(--ds-border)] md:mt-6 md:flex md:items-center md:justify-between md:rounded-2xl md:p-2 md:shadow-[var(--ds-elevation-1)]" style={{borderColor:'rgba(242,56,104,0.15)', background:'linear-gradient(180deg, rgba(21,24,36,0.7), rgba(14,16,25,0.7))', backdropFilter:'blur(14px)'}}>
              <div
                className="flex w-full min-w-0 md:w-auto md:flex-1 md:justify-center"
                role="tablist"
                aria-label="Profile content sections"
                onKeyDown={event => {
                  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
                  event.preventDefault()
                  const current = visibleTabs.findIndex(t => t.id === tab)
                  const next = event.key === 'Home' ? 0 : event.key === 'End' ? visibleTabs.length - 1 : (current + (event.key === 'ArrowRight' ? 1 : -1) + visibleTabs.length) % visibleTabs.length
                  setTab(visibleTabs[next].id as typeof tab)
                  setSort('latest')
                  requestAnimationFrame(() => document.getElementById(`profile-tab-${visibleTabs[next].id}`)?.focus())
                }}
              >
                {visibleTabs.map(t => {
                  const Icon = t.Icon
                  const active = tab === t.id
                  const count = t.id === 'Drafts' ? draftCount : t.countKey ? (base[t.countKey] as number) : null
                  return (
                    <button
                      key={t.id}
                      id={`profile-tab-${t.id}`}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      aria-controls="profile-content-panel"
                      tabIndex={active ? 0 : -1}
                      onClick={() => { setTab(t.id); setSort('latest') }}
                      className={clsx('relative flex h-12 min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap px-2 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ds-ring)] md:h-10 md:flex-none md:rounded-lg md:px-5 md:text-sm', active ? 'text-[var(--ds-text-primary)] md:bg-[var(--ds-bg-hover)]' : 'text-[var(--ds-text-secondary)] hover:text-[var(--ds-text-primary)]')}
                    >
                      <Icon size={15} aria-hidden="true" />
                      <span>{t.label}</span>
                      {count !== null && count > 0 && (
                        <span className="tn-nums text-[10px] font-semibold text-[var(--ds-text-muted)]">{formatCount(count)}</span>
                      )}
                      {active && <span className="absolute inset-x-3 bottom-[-1px] h-0.5 rounded-full md:inset-x-5 md:bottom-1" style={{background:'linear-gradient(90deg, #F23868, #FF5C9E 55%, #B388FF)', boxShadow:'0 0 10px rgba(242,56,104,0.7)'}} aria-hidden="true" />}
                    </button>
                  )
                })}
              </div>

              {tab === 'Videos' && (
                <div className="flex items-center gap-1 md:gap-2 w-full md:w-auto max-md:hidden">
                  <select
                    value={sort}
                    onChange={e => setSort(e.target.value as SortOption)}
                    className="h-10 w-full md:w-auto rounded-lg border px-3 tn-body-sm font-semibold text-[var(--ds-text-primary)] focus:outline-none cursor-pointer"
                    style={{borderColor:'rgba(255,255,255,0.12)', background:'rgba(255,255,255,0.05)'}}
                    aria-label="Sort videos"
                  >
                    {SORT_OPTIONS.map(opt => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>

                  <div className="flex items-center gap-0.5 rounded-lg md:rounded-xl p-1" style={{border:'1px solid rgba(255,255,255,0.1)', background:'rgba(255,255,255,0.04)', backdropFilter:'blur(10px)'}}>
                    <button
                      type="button"
                      onClick={() => setViewMode('grid')}
                      aria-label="Grid view"
                      aria-pressed={viewMode === 'grid'}
                      className={clsx('p-1.5 rounded-md transition-all duration-[var(--ds-motion-fast)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]', 
                        viewMode === 'grid' ? 'text-white' : 'text-[var(--ds-text-secondary)] hover:text-[var(--ds-text-primary)] hover:bg-white/[0.06]')}
                      style={viewMode === 'grid' ? {background:'linear-gradient(135deg, #F23868, #B388FF)', boxShadow:'0 0 12px rgba(242,56,104,0.4)'} : undefined}
                    >
                      <FormGridIcon size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('list')}
                      aria-label="List view"
                      aria-pressed={viewMode === 'list'}
                      className={clsx('p-1.5 rounded-md transition-all duration-[var(--ds-motion-fast)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]', 
                        viewMode === 'list' ? 'text-white' : 'text-[var(--ds-text-secondary)] hover:text-[var(--ds-text-primary)] hover:bg-white/[0.06]')}
                      style={viewMode === 'list' ? {background:'linear-gradient(135deg, #F23868, #B388FF)', boxShadow:'0 0 12px rgba(242,56,104,0.4)'} : undefined}
                    >
                      <FormListIcon size={12} />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Video Gallery */}
            <div id="profile-content-panel" role="tabpanel" aria-labelledby={`profile-tab-${tab}`} className="mt-2 md:mt-4">
              {tab === 'Videos' && (
                <>
                  {postsLoading && posts.length === 0 ? (
                    <div className="grid grid-cols-3 gap-px md:grid-cols-4 md:gap-3 xl:grid-cols-5" role="list" aria-label="Video grid loading">
                      {[...Array(12)].map((_, i) => (
                        <div key={i} className="aspect-[9/16] animate-pulse bg-[var(--ds-bg-hover)] motion-reduce:animate-none md:rounded-2xl md:border md:border-[var(--ds-border)]" role="listitem" />
                      ))}
                    </div>
                  ) : postsError && posts.length === 0 ? (
                    <div className={clsx('rounded-lg md:rounded-[24px] p-6 md:p-8 text-center space-y-2 md:space-y-3', panel3d)}>
                      <div className="w-11 h-11 md:w-12 md:h-12 rounded-xl md:rounded-2xl bg-[var(--ds-error-muted)] border border-[var(--ds-error)]/20 flex items-center justify-center mx-auto text-[var(--ds-error)] shadow-[var(--ds-elevation-1)]">
                        <FormFlagIcon size={18} />
                      </div>
                      <h3 className="tn-h4">Unable to load videos</h3>
                      <p className="tn-body-sm text-[var(--ds-text-muted)] max-w-sm mx-auto">{postsError}</p>
                      <Button variant="secondary" onClick={() => loadPosts()} className="h-9 md:h-10 px-3 md:px-4 text-xs md:text-sm">Retry</Button>
                    </div>
                  ) : posts.length === 0 ? (
                    <div className={clsx('mx-4 mt-4 rounded-2xl p-8 text-center md:mx-0 md:mt-0 md:rounded-[24px] md:p-10', panel3d)}>
                      <div className="h-12 w-12 md:h-14 md:w-14 rounded-xl md:rounded-2xl flex items-center justify-center mx-auto mb-3 md:mb-4 text-[var(--ds-accent)]" style={{background:'linear-gradient(135deg, rgba(242,56,104,0.18), rgba(179,136,255,0.12))', border:'1px solid rgba(242,56,104,0.3)', boxShadow:'0 0 24px rgba(242,56,104,0.15)'}}>
                        <FormImageIcon size={22} />
                      </div>
                      <h3 className="tn-h4">No videos yet</h3>
                      <p className="tn-body-sm text-[var(--ds-text-muted)] mt-2 max-w-sm mx-auto">
                        {isOwn ? "You haven't posted any videos yet. Share your first creation!" : "This creator hasn't posted any videos."}
                      </p>
                      {isOwn && (
                        <Button onClick={() => navigate('/create')} className="mt-4 md:mt-5 px-4 md:px-5 py-2 md:py-2.5 text-xs md:text-sm">
                          <FormPlusIcon size={13} /> Upload
                        </Button>
                      )}
                    </div>
                  ) : (
                    <>
                      {viewMode === 'grid' ? (
                        <div className="flex gap-2 overflow-x-auto pb-3 snap-x snap-mandatory lv-scroll md:gap-3" role="list" aria-label="Video gallery">
                          {posts.map(v => (
                            <button
                              key={v.id}
                              type="button"
                              onClick={() => navigate(`/watch/${v.id}`)}
                              className="group relative w-[34vw] max-w-[160px] shrink-0 snap-start overflow-hidden text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ds-ring)] md:w-[190px] md:rounded-2xl md:transition-all md:duration-[var(--ds-motion-base)] md:hover:-translate-y-1 motion-reduce:md:transform-none motion-reduce:md:transition-none"
                              style={{boxShadow:'0 0 0 1px rgba(255,255,255,0.06), 0 4px 16px rgba(0,0,0,0.25)'}}
                              onMouseEnter={e => { e.currentTarget.style.boxShadow = '0 0 0 1px rgba(242,56,104,0.45), 0 8px 28px rgba(242,56,104,0.18), 0 12px 32px rgba(0,0,0,0.4)' }}
                              onMouseLeave={e => { e.currentTarget.style.boxShadow = '0 0 0 1px rgba(255,255,255,0.06), 0 4px 16px rgba(0,0,0,0.25)' }}
                              role="listitem"
                              aria-label={v.caption ? `Watch: ${v.caption.substring(0, 50)}` : 'Watch video'}
                            >
                              <div className="relative aspect-[9/16] overflow-hidden bg-[var(--ds-bg-hover)]">
                                <img
                                  src={v.thumbnail ?? 'https://picsum.photos/seed/fallback/600/900'}
                                  alt=""
                                  loading="lazy"
                                  className="w-full h-full object-cover transition-transform duration-[var(--ds-motion-slow)] ease-out group-hover:scale-[1.05] motion-reduce:transform-none"
                                />
                                <div className="absolute inset-0 bg-gradient-to-t from-[rgba(0,0,0,0.65)] via-transparent to-transparent" />
                                <div className="absolute right-1.5 top-1.5 rounded-md px-1.5 py-0.5 text-[9px] font-black tabular-nums text-white backdrop-blur-sm md:right-2 md:top-2 md:px-2 md:py-1 md:text-[10px]" style={{background:'linear-gradient(135deg, rgba(242,56,104,0.75), rgba(194,24,91,0.65))', boxShadow:'0 2px 10px rgba(242,56,104,0.35)'}}>
                                  {v.duration ?? '0:00'}
                                </div>
                                <div className="absolute inset-0 hidden items-center justify-center opacity-0 transition-opacity duration-[var(--ds-motion-base)] group-hover:opacity-100 md:flex">
                                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-full text-white backdrop-blur-md md:h-12 md:w-12" style={{background:'linear-gradient(135deg, rgba(242,56,104,0.85), rgba(179,136,255,0.75))', boxShadow:'0 0 24px rgba(242,56,104,0.55), inset 0 1px 0 rgba(255,255,255,0.25)'}}>
                                    <PlayIcon size={18} fill="currentColor" className="ml-0.5" />
                                  </span>
                                </div>
                                <div className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 text-[10px] font-bold text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] md:bottom-2.5 md:left-2.5 md:text-[11px]">
                                  <FormEyeIcon size={12} style={{color:'#FF8FAB'}} /> {formatCount(v.views)}
                                </div>
                              </div>
                              <div className="hidden p-1.5 md:block md:p-2.5">
                                <p className="text-xs md:text-sm font-bold leading-snug text-[var(--ds-text-primary)] line-clamp-2 group-hover:text-[#FF8FAB] transition-colors">{v.caption || 'Untitled'}</p>
                                <div className="text-[9px] md:text-[10px] mt-1 md:mt-1.5 flex items-center gap-1 md:gap-2">
                                  <span className="inline-flex items-center gap-0.5 md:gap-1 font-semibold text-[var(--ds-text-secondary)]"><FormHeartIcon size={9} style={{color:'#F23868'}} /> {formatCount(v.likes)}</span>
                                  <span className="inline-flex items-center gap-0.5 md:gap-1 font-semibold text-[var(--ds-text-secondary)]"><CommentIcon size={9} /> {formatCount(v.comments)}</span>
                                </div>
                              </div>
                            </button>
                          ))}
                          <div ref={loadMoreRef} className="w-px shrink-0 self-stretch" />
                          {hasMore && postsLoading && (
                            <div className="flex w-16 shrink-0 items-center justify-center">
                              <Spinner size={22} />
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-2 md:space-y-3" role="list" aria-label="Video list">
                          {posts.map(v => (
                            <button
                              key={v.id}
                              type="button"
                              onClick={() => navigate(`/watch/${v.id}`)}
                              className={clsx('group w-full text-left flex gap-2 md:gap-3 p-2 md:p-3 rounded-lg md:rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]', card3d)}
                              role="listitem"
                              aria-label={v.caption ? `Watch: ${v.caption.substring(0, 50)}` : 'Watch video'}
                            >
                              <div className="relative shrink-0 w-20 md:w-32 lg:w-44 aspect-video rounded-lg md:rounded-xl overflow-hidden bg-[var(--ds-bg-hover)] shadow-[var(--ds-elevation-1)]">
                                <img
                                  src={v.thumbnail ?? 'https://picsum.photos/seed/fallback/600/900'}
                                  alt=""
                                  loading="lazy"
                                  className="w-full h-full object-cover transition-transform duration-[var(--ds-motion-slow)] ease-out group-hover:scale-[1.03] motion-reduce:transform-none"
                                />
                                <div className="absolute bottom-1 right-1 md:bottom-2 md:right-2 px-1.5 py-0.5 md:px-2 md:py-1 rounded-md text-[8px] md:text-[10px] font-black tabular-nums text-white backdrop-blur-sm" style={{background:'linear-gradient(135deg, rgba(242,56,104,0.75), rgba(194,24,91,0.65))', boxShadow:'0 2px 10px rgba(242,56,104,0.35)'}}>
                                  {v.duration ?? '0:00'}
                                </div>
                                <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-[var(--ds-motion-base)]">
                                  <span className="inline-flex h-8 w-8 md:h-10 md:w-10 items-center justify-center rounded-full text-white backdrop-blur-md" style={{background:'linear-gradient(135deg, rgba(242,56,104,0.85), rgba(179,136,255,0.75))', boxShadow:'0 0 20px rgba(242,56,104,0.5)'}}>
                                    <PlayIcon size={14} fill="currentColor" className="ml-0.5" />
                                  </span>
                                </div>
                              </div>
                              <div className="flex-1 min-w-0 flex flex-col justify-center py-1">
                                <p className="text-xs md:text-sm font-bold text-[var(--ds-text-primary)] line-clamp-2 group-hover:text-[#FF8FAB] transition-colors">{v.caption || 'Untitled'}</p>
                                <div className="text-[11px] md:text-xs mt-1 md:mt-1.5 flex items-center gap-1.5 md:gap-2 flex-wrap">
                                  <span className="inline-flex items-center gap-0.5 md:gap-1 font-semibold text-[var(--ds-text-secondary)]"><FormEyeIcon size={11} style={{color:'#FF8FAB'}} /> {formatCount(v.views)}</span>
                                  <span className="inline-flex items-center gap-0.5 md:gap-1 font-semibold text-[var(--ds-text-secondary)]"><FormHeartIcon size={11} style={{color:'#F23868'}} /> {formatCount(v.likes)}</span>
                                  <span className="inline-flex items-center gap-0.5 md:gap-1 font-semibold text-[var(--ds-text-secondary)]"><CommentIcon size={11} /> {formatCount(v.comments)}</span>
                                  {v.createdAt && (
                                    <span className="inline-flex items-center gap-0.5 md:gap-1"><FormClockIcon size={11} /> {new Date(v.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
                                  )}
                                </div>
                              </div>
                            </button>
                          ))}
                          <div ref={loadMoreRef} />
                          {hasMore && postsLoading && (
                            <div className="flex items-center justify-center py-6 md:py-8">
                              <Spinner size={24} />
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </>
              )}

              {tab === 'Drafts' && isOwn && (
                <div className="mt-4 md:mt-6">
                  {selectedDraft ? (
                    <DraftDetails
                      draft={selectedDraft}
                      onBack={() => {
                        setSelectedDraft(null)
                        setDraftRefreshKey(key => key + 1)
                      }}
                    />
                  ) : (
                    <DraftLibrary
                      onResume={setSelectedDraft}
                      refreshKey={draftRefreshKey}
                    />
                  )}
                </div>
              )}

              {(tab === 'Favorites' || tab === 'Liked') && posts.length > 0 && (
                <div className="flex gap-2 overflow-x-auto pb-3 snap-x snap-mandatory lv-scroll md:gap-3" role="list" aria-label={tab === 'Favorites' ? 'Favorite videos' : 'Liked videos'}>
                  {posts.map(v => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => navigate(`/watch/${v.id}`)}
                      className="group relative w-[34vw] max-w-[160px] shrink-0 snap-start overflow-hidden text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--ds-ring)] md:w-[190px] md:rounded-2xl md:transition-all md:duration-[var(--ds-motion-base)] md:hover:-translate-y-1 motion-reduce:md:transform-none motion-reduce:md:transition-none"
                      style={{boxShadow:'0 0 0 1px rgba(255,255,255,0.06), 0 4px 16px rgba(0,0,0,0.25)'}}
                      onMouseEnter={e => { e.currentTarget.style.boxShadow = '0 0 0 1px rgba(242,56,104,0.45), 0 8px 28px rgba(242,56,104,0.18), 0 12px 32px rgba(0,0,0,0.4)' }}
                      onMouseLeave={e => { e.currentTarget.style.boxShadow = '0 0 0 1px rgba(255,255,255,0.06), 0 4px 16px rgba(0,0,0,0.25)' }}
                      role="listitem"
                      aria-label={v.caption ? `Watch: ${v.caption.substring(0, 50)}` : 'Watch video'}
                    >
                      <div className="relative aspect-[9/16] overflow-hidden bg-[var(--ds-bg-hover)]">
                        <img src={v.thumbnail ?? 'https://picsum.photos/seed/fallback/600/900'} alt="" loading="lazy" className="w-full h-full object-cover transition-transform duration-[var(--ds-motion-slow)] ease-out group-hover:scale-[1.05] motion-reduce:transform-none" />
                        <div className="absolute inset-0 bg-gradient-to-t from-[rgba(0,0,0,0.65)] via-transparent to-transparent" />
                        <div className="absolute right-1.5 top-1.5 rounded-md px-1.5 py-0.5 text-[9px] font-black tabular-nums text-white backdrop-blur-sm md:right-2 md:top-2 md:px-2 md:py-1 md:text-[10px]" style={{background:'linear-gradient(135deg, rgba(242,56,104,0.75), rgba(194,24,91,0.65))', boxShadow:'0 2px 10px rgba(242,56,104,0.35)'}}>
                          {v.duration ?? '0:00'}
                        </div>
                        <div className="absolute inset-0 hidden items-center justify-center opacity-0 transition-opacity duration-[var(--ds-motion-base)] group-hover:opacity-100 md:flex">
                          <span className="inline-flex h-11 w-11 items-center justify-center rounded-full text-white backdrop-blur-md md:h-12 md:w-12" style={{background:'linear-gradient(135deg, rgba(242,56,104,0.85), rgba(179,136,255,0.75))', boxShadow:'0 0 24px rgba(242,56,104,0.55), inset 0 1px 0 rgba(255,255,255,0.25)'}}>
                            <PlayIcon size={18} fill="currentColor" className="ml-0.5" />
                          </span>
                        </div>
                        <div className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 text-[10px] font-bold text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)] md:bottom-2.5 md:left-2.5 md:text-[11px]">
                          <FormEyeIcon size={12} style={{color:'#FF8FAB'}} /> {formatCount(v.views)}
                        </div>
                      </div>
                      <div className="hidden p-1.5 md:block md:p-2.5">
                        <p className="text-xs md:text-sm font-bold leading-snug text-[var(--ds-text-primary)] line-clamp-2 group-hover:text-[#FF8FAB] transition-colors">{v.caption || 'Untitled'}</p>
                        <div className="text-[9px] md:text-[10px] mt-1 md:mt-1.5 flex items-center gap-1 md:gap-2">
                          <span className="inline-flex items-center gap-0.5 md:gap-1 font-semibold text-[var(--ds-text-secondary)]"><FormHeartIcon size={9} style={{color:'#F23868'}} /> {formatCount(v.likes)}</span>
                          <span className="inline-flex items-center gap-0.5 md:gap-1 font-semibold text-[var(--ds-text-secondary)]"><CommentIcon size={9} /> {formatCount(v.comments)}</span>
                        </div>
                      </div>
                    </button>
                  ))}
                  <div ref={loadMoreRef} className="w-px shrink-0 self-stretch" />
                </div>
              )}

              {tab === 'Favorites' && posts.length === 0 && (
                <div className={clsx('mx-4 mt-4 rounded-2xl p-8 text-center md:mx-0 md:mt-0 md:rounded-[24px] md:p-10', panel3d)}>
                  <div className="h-12 md:h-14 w-12 md:w-14 rounded-xl md:rounded-2xl flex items-center justify-center mx-auto mb-3 md:mb-4 text-[var(--ds-accent)]" style={{background:'linear-gradient(135deg, rgba(242,56,104,0.18), rgba(179,136,255,0.12))', border:'1px solid rgba(242,56,104,0.3)', boxShadow:'0 0 24px rgba(242,56,104,0.15)'}}>
                    <FormHeartIcon size={22} />
                  </div>
                  <h3 className="tn-h4">Favorites</h3>
                  <p className="tn-body-sm text-[var(--ds-text-muted)] mt-2 max-w-sm mx-auto leading-relaxed">
                    {isOwn ? 'Your favorite videos will appear here.' : "This user's favorites are private."}
                  </p>
                </div>
              )}

              {tab === 'Liked' && posts.length === 0 && (
                <div className={clsx('mx-4 mt-4 rounded-2xl p-8 text-center md:mx-0 md:mt-0 md:rounded-[24px] md:p-10', panel3d)}>
                  <div className="h-12 md:h-14 w-12 md:w-14 rounded-xl md:rounded-2xl bg-[var(--ds-bg-hover)] border border-[var(--ds-border)] flex items-center justify-center mx-auto mb-3 md:mb-4 text-[var(--ds-text-muted)] shadow-[var(--ds-elevation-1)]">
                    <FormLockIcon size={22} />
                  </div>
                  <h3 className="tn-h4">Liked videos are private</h3>
                  <p className="tn-body-sm text-[var(--ds-text-muted)] mt-2 max-w-sm mx-auto leading-relaxed">
                    {isOwn ? 'Only you can see the videos you like.' : "This user's liked videos are private."}
                  </p>
                </div>
              )}
            </div>
          </>
        )}
        </div>
      </div>

      <Dialog open={blockOpen} onClose={() => { if (!blockLoading) setBlockOpen(false) }} title="Block account?">
        <p className="tn-body mb-4 text-[var(--ds-text-secondary)]">
          @{base.username} won&apos;t be able to message you, and you won&apos;t see their content. You can manage blocked accounts in Settings.
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setBlockOpen(false)} disabled={blockLoading}>Cancel</Button>
          <Button variant="danger" onClick={() => void blockAccount()} loading={blockLoading}>Block</Button>
        </div>
      </Dialog>

      {actionNotice && (
        <Toast
          message={actionNotice.message}
          variant={actionNotice.variant}
          onClose={() => setActionNotice(null)}
        />
      )}

      {showEditModal && (
        <EditProfileModal
          profile={base}
          onClose={() => setShowEditModal(false)}
          onSaved={() => {
            setShowEditModal(false)
            loadProfile()
          }}
          onRefresh={loadProfile}
        />
      )}
    </div>
  )
}

/* ===== Edit Profile Modal ===== */
function EditProfileModal({ profile, onClose, onSaved, onRefresh }: {
  profile: ProfileData
  onClose: () => void
  onSaved: () => void
  onRefresh?: () => Promise<void> | void
}) {
  const { user: authUser } = useAuth()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const coverInputRef = useRef<HTMLInputElement>(null)
  const [form, setForm] = useState({
    name: profile.display_name ?? '',
    username: profile.username,
    bio: profile.bio ?? '',
    website: profile.website ?? '',
    location: profile.location ?? '',
  })
  const initialForm = {
    name: profile.display_name ?? '',
    username: profile.username,
    bio: profile.bio ?? '',
    website: profile.website ?? '',
    location: profile.location ?? '',
  }
  const [avatarPreview, setAvatarPreview] = useState<string | null>(profile.avatar_url)
  const [coverPreview, setCoverPreview] = useState<string | null>(profile.cover_url)
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({})
  const [saving, setSaving] = useState(false)
  const [apiError, setApiError] = useState<string | null>(null)
  const [avatarError, setAvatarError] = useState('')
  const [coverError, setCoverError] = useState('')
  const [activeTab, setActiveTab] = useState<'profile' | 'cover'>('profile')
  const avatarPreviewRef = useRef(avatarPreview)
  const coverPreviewRef = useRef(coverPreview)
  const savingRef = useRef(saving)
  avatarPreviewRef.current = avatarPreview
  coverPreviewRef.current = coverPreview
  savingRef.current = saving

  const MAX_NAME = 50
  const MAX_BIO = 150
  const MAX_AVATAR_SIZE = 5 * 1024 * 1024
  const MAX_COVER_SIZE = 10 * 1024 * 1024

  const fieldInput = 'w-full rounded-[var(--ds-radius-md)] border border-[var(--ds-border)] bg-[var(--ds-bg)] px-3.5 py-2.5 tn-body text-[var(--ds-text-primary)] placeholder-[var(--ds-text-muted)] focus:outline-none focus:border-[var(--ds-accent)] focus:ring-2 focus:ring-[var(--ds-accent)]/20 transition-colors'

  function isValidUsername(u: string) {
    return /^[a-zA-Z0-9_.]{3,30}$/.test(u)
  }

  function isValidUrl(url: string) {
    if (!url.trim()) return true
    try {
      const u = new URL(url)
      return u.protocol === 'http:' || u.protocol === 'https:'
    } catch {
      return false
    }
  }

  const validate = (f: typeof form): Partial<Record<string, string>> => {
    const e: Partial<Record<string, string>> = {}
    if (!f.name.trim()) e.name = 'Display name is required.'
    else if (f.name.length > MAX_NAME) e.name = `Name must be ${MAX_NAME} characters or fewer.`
    if (!f.username.trim()) e.username = 'Username is required.'
    else if (!isValidUsername(f.username)) e.username = 'Username must be 3-30 characters, letters, numbers, dots, or underscores.'
    if (f.bio.length > MAX_BIO) e.bio = `Bio must be ${MAX_BIO} characters or fewer.`
    if (!isValidUrl(f.website)) e.website = 'Enter a valid URL (https://...).'
    return e
  }

  const avatarChanged = avatarPreview !== profile.avatar_url
  const coverChanged = coverPreview !== profile.cover_url
  const usernameChanged = form.username !== profile.username
  const supportedChanges = JSON.stringify({
    name: form.name,
    bio: form.bio,
    website: form.website,
    location: form.location,
  }) !== JSON.stringify({
    name: initialForm.name,
    bio: initialForm.bio,
    website: initialForm.website,
    location: initialForm.location,
  })
  const hasChanges = supportedChanges || avatarChanged || coverChanged || usernameChanged
  const hasPersistableChanges = supportedChanges

  const save = async () => {
    const errs = validate(form)
    setErrors(errs)
    if (Object.keys(errs).length) return
    if (!hasPersistableChanges) {
      setApiError('Only display name, bio, website, and location can be saved right now. Avatar/cover uploads and username changes are not yet supported by the backend.')
      return
    }
    setSaving(true)
    setApiError(null)
    try {
      await api.patch<{ data: ProfileData }>('/users/me/profile', {
        full_name: form.name.trim() || undefined,
        bio: form.bio.trim() || undefined,
        website: form.website.trim() || undefined,
        location: form.location.trim() || undefined,
      })
      if (avatarChanged || coverChanged || usernameChanged) {
        setApiError('Supported profile fields were saved. Avatar/cover uploads and username changes are not yet persisted by the backend.')
        await onRefresh?.()
        return
      }
      onSaved()
    } catch (err: any) {
      if (!(err?.statusCode === 401 || err?.status === 401)) {
        setApiError(err?.message ?? 'Failed to update profile')
      }
    } finally {
      setSaving(false)
    }
  }

  const handleChange = (field: keyof typeof form, value: string) => {
    const next = { ...form, [field]: value }
    setForm(next)
    setErrors(validate(next))
  }

  const handleAvatar = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setAvatarError('')
    if (!file.type.startsWith('image/')) {
      setAvatarError('Unsupported file type. Use JPG, PNG, or WebP.')
      e.target.value = ''
      return
    }
    if (file.size > MAX_AVATAR_SIZE) {
      setAvatarError(`File too large (max ${Math.round(MAX_AVATAR_SIZE / 1024 / 1024)}MB).`)
      e.target.value = ''
      return
    }
    const url = URL.createObjectURL(file)
    setAvatarPreview(url)
    e.target.value = ''
  }

  const handleCover = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setCoverError('')
    if (!file.type.startsWith('image/')) {
      setCoverError('Unsupported file type. Use JPG, PNG, or WebP.')
      e.target.value = ''
      return
    }
    if (file.size > MAX_COVER_SIZE) {
      setCoverError(`File too large (max ${Math.round(MAX_COVER_SIZE / 1024 / 1024)}MB).`)
      e.target.value = ''
      return
    }
    const url = URL.createObjectURL(file)
    setCoverPreview(url)
    e.target.value = ''
  }

  const removeAvatar = () => {
    if (avatarPreview && !profile.avatar_url) URL.revokeObjectURL(avatarPreview)
    setAvatarPreview(null)
    setApiError(null)
  }

  const removeCover = () => {
    if (coverPreview && !profile.cover_url) URL.revokeObjectURL(coverPreview)
    setCoverPreview(null)
    setApiError(null)
  }

  const cancel = useCallback(() => {
    if (avatarPreviewRef.current && !profile.avatar_url) URL.revokeObjectURL(avatarPreviewRef.current)
    if (coverPreviewRef.current && !profile.cover_url) URL.revokeObjectURL(coverPreviewRef.current)
    onClose()
  }, [profile.avatar_url, profile.cover_url, onClose])

  const closeDialog = useCallback(() => {
    if (!savingRef.current) cancel()
  }, [cancel])

  useEffect(() => {
    return () => {
      if (avatarPreview && !profile.avatar_url) URL.revokeObjectURL(avatarPreview)
      if (coverPreview && !profile.cover_url) URL.revokeObjectURL(coverPreview)
    }
  }, [])

  return (
    <div className="md:[&_.app-dialog-panel]:max-w-2xl md:[&_.app-dialog-panel]:max-h-[90vh] md:[&_.app-dialog-panel]:overflow-y-auto">
      <Dialog open onClose={closeDialog} title="Edit Profile">
      <p className="tn-body-sm text-[var(--ds-text-muted)] -mt-2 mb-4">Customize your TikNP profile</p>
      {/* Tabs */}
      <div className="flex gap-1 border-b border-[var(--ds-border)] bg-[var(--ds-surface-elevated)]/30 backdrop-blur-sm" role="tablist" aria-label="Edit profile sections">
          {(['profile', 'cover'] as const).map(t => {
            const active = activeTab === t
            return (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(t)}
                className={`relative inline-flex items-center gap-2 px-5 py-3 tn-body-sm font-medium border-b-2 transition-all duration-200 ${
                  active
                    ? 'border-[var(--ds-accent)] text-[var(--ds-accent)]'
                    : 'border-transparent text-[var(--ds-text-secondary)] hover:text-[var(--ds-text-primary)] hover:bg-[var(--ds-bg)] rounded-t-[var(--ds-radius-md)]'
                }`}
              >
                {t === 'profile' ? (
                  <>
                    <FormUserCheckIcon size={14} /> Profile
                  </>
                ) : (
                  <>
                    <FormImageIcon size={14} /> Cover
                  </>
                )}
                {active && (
                  <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-[var(--ds-accent)]" aria-hidden="true" />
                )}
              </button>
            )
          })}
        </div>

        {/* Content */}
        <div className="py-5 space-y-6">
          {activeTab === 'profile' && (
            <>
              {/* Profile photo */}
              <div className="bg-[var(--ds-bg)] rounded-[var(--ds-radius-lg)] p-4 sm:p-5 border border-[var(--ds-border)]">
                <div className="flex flex-col sm:flex-row items-start gap-4 sm:gap-5">
                  <div className="relative shrink-0">
                    <div className="relative">
                      <Avatar src={avatarPreview || (authUser?.avatarUrl ?? 'https://i.pravatar.cc/100?img=1')} size={96} alt={form.name} className="rounded-full ring-2 ring-[var(--ds-border)] [&_img]:!h-20 [&_img]:!w-20 sm:[&_img]:!h-24 sm:[&_img]:!w-24" />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        aria-label="Change profile photo"
                        className="absolute bottom-0 right-0 p-2 rounded-full bg-[var(--ds-accent)] text-[var(--ds-text-inverse)] hover:bg-[var(--ds-accent-hover)] transition-all duration-200 shadow-lg hover:shadow-xl border-4 border-[var(--ds-surface)]"
                      >
                        <CameraIcon size={16} />
                      </button>
                    </div>
                  </div>
                  <div className="space-y-3 flex-1 min-w-0">
                    <div className="flex flex-wrap gap-2">
                      <Button variant="secondary" onClick={() => fileInputRef.current?.click()} className="h-10 px-4 gap-2">
                        <CameraIcon size={15} /> Change Photo
                      </Button>
                      {(avatarPreview || profile.avatar_url) && (
                        <Button variant="outline" onClick={removeAvatar} className="h-10 px-4 gap-2">
                          <FormCloseIcon size={14} /> Remove
                        </Button>
                      )}
                    </div>
                    <p className="tn-body-sm text-[var(--ds-text-muted)] leading-relaxed">
                      JPG, PNG, or WebP. Max {Math.round(MAX_AVATAR_SIZE / 1024 / 1024)}MB. 
                      <span className="text-[var(--ds-text-secondary)]">Preview only: avatar upload persistence is not yet supported by the backend.</span>
                    </p>
                    {avatarError && <p className="tn-body-sm text-[var(--ds-error)] flex items-center gap-1"><FormFlagIcon size={12} /> {avatarError}</p>}
                  </div>
                </div>
                <input ref={fileInputRef} type="file" accept="image/*" onChange={handleAvatar} className="hidden" />
              </div>

              {/* Basic info */}
              <div className="space-y-5">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-[var(--ds-radius-sm)] bg-[var(--ds-accent)]/20 flex items-center justify-center">
                    <FormUserCheckIcon size={14} className="text-[var(--ds-accent)]" />
                  </div>
                  <span className="tn-body-sm font-medium text-[var(--ds-text-secondary)]">Basic Information</span>
                </div>

                <div className="grid sm:grid-cols-2 gap-5">
                  <div className="sm:col-span-2">
                    <label className="tn-body-sm text-[var(--ds-text-secondary)] block mb-1.5" htmlFor="ep-name">Display Name</label>
                    <input
                      id="ep-name"
                      value={form.name}
                      onChange={e => handleChange('name', e.target.value)}
                      maxLength={MAX_NAME}
                      className={`${fieldInput} h-11`}
                    />
                    <div className="flex justify-between mt-1.5">
                      {errors.name && <p className="tn-body-sm text-[var(--ds-error)] flex items-center gap-1"><FormFlagIcon size={11} /> {errors.name}</p>}
                      <span className="tn-body-sm text-[var(--ds-text-muted)] tn-nums">{form.name.length}/{MAX_NAME}</span>
                    </div>
                  </div>

                  <div>
                    <label className="tn-body-sm text-[var(--ds-text-secondary)] block mb-1.5" htmlFor="ep-username">Username</label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ds-text-muted)] font-medium">@</span>
                      <input
                        id="ep-username"
                        value={form.username}
                        onChange={e => handleChange('username', e.target.value)}
                        className={`${fieldInput} pl-8 h-11`}
                        readOnly
                      />
                    </div>
                    {errors.username && <p className="tn-body-sm text-[var(--ds-error)] mt-1 flex items-center gap-1"><FormFlagIcon size={11} /> {errors.username}</p>}
                    <p className="tn-body-sm text-[var(--ds-text-muted)] mt-1.5 flex items-center gap-1">
                      <FormLockIcon size={11} /> Username changes are not yet saved by the backend (read-only for now).
                    </p>
                  </div>
                </div>

                <div>
                  <label className="tn-body-sm text-[var(--ds-text-secondary)] block mb-1.5" htmlFor="ep-bio">Bio</label>
                  <textarea
                    id="ep-bio"
                    value={form.bio}
                    onChange={e => handleChange('bio', e.target.value)}
                    maxLength={MAX_BIO + 20}
                    rows={4}
                    className={`${fieldInput} resize-y min-h-[100px]`}
                  />
                  <div className="flex justify-between mt-1.5">
                    {errors.bio && <p className="tn-body-sm text-[var(--ds-error)] flex items-center gap-1"><FormFlagIcon size={11} /> {errors.bio}</p>}
                    <span className="tn-body-sm text-[var(--ds-text-muted)] tn-nums">{form.bio.length}/{MAX_BIO}</span>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-5">
                  <div>
                    <label className="tn-body-sm text-[var(--ds-text-secondary)] block mb-1.5" htmlFor="ep-website">Website</label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ds-text-muted)]"><LinkIcon size={15} /></span>
                      <input
                        id="ep-website"
                        value={form.website}
                        onChange={e => handleChange('website', e.target.value)}
                        placeholder="https://..."
                        className={`${fieldInput} pl-10 h-11`}
                      />
                    </div>
                    {errors.website && <p className="tn-body-sm text-[var(--ds-error)] mt-1.5 flex items-center gap-1"><FormFlagIcon size={11} /> {errors.website}</p>}
                    {isValidUrl(form.website) && form.website.trim() && (
                      <a href={form.website} target="_blank" rel="noreferrer" className="tn-body-sm text-[var(--ds-accent)] hover:underline mt-1.5 inline-flex items-center gap-1 group">
                        <FormExternalLinkIcon size={11} className="group-hover:translate-x-1 transition-transform" />
                        Preview link
                      </a>
                    )}
                  </div>

                  <div>
                    <label className="tn-body-sm text-[var(--ds-text-secondary)] block mb-1.5" htmlFor="ep-location">Location</label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ds-text-muted)]"><MapPinIcon size={15} /></span>
                      <input
                        id="ep-location"
                        value={form.location}
                        onChange={e => handleChange('location', e.target.value)}
                        placeholder="City, Country"
                        className={`${fieldInput} pl-10 h-11`}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Preview */}
              <div className="rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-gradient-to-br from-[var(--ds-bg)] to-[var(--ds-surface)] p-4 sm:p-5 relative overflow-hidden">
                <div className="absolute inset-0 bg-[var(--ds-accent)]/5" aria-hidden="true" />
                <p className="tn-body-sm font-medium text-[var(--ds-text-secondary)] mb-4 relative z-10">Live Preview</p>
                <div className="flex items-center gap-4 relative z-10">
                  <div className="relative shrink-0">
                    <Avatar src={avatarPreview || (authUser?.avatarUrl ?? 'https://i.pravatar.cc/100?img=1')} size={64} alt={form.name} className="rounded-full ring-2 ring-[var(--ds-border)] shadow-lg" />
                    {profile.is_verified && (
                      <span className="absolute bottom-0 right-0 inline-flex h-6 w-6 items-center justify-center rounded-full bg-[var(--ds-accent-2)] text-[var(--ds-bg)] ring-2 ring-[var(--ds-bg)]" aria-label="Verified">
                        <FormCheckIcon size={12} />
                      </span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="tn-body font-bold text-[var(--ds-text-primary)] truncate">{form.name || 'Your name'}</p>
                    <p className="tn-body-sm text-[var(--ds-text-muted)] truncate">@{form.username || 'username'}</p>
                    {form.bio && <p className="tn-body-sm text-[var(--ds-text-secondary)] mt-2 break-words leading-relaxed">{form.bio}</p>}
                    <div className="flex flex-wrap gap-3 mt-3 tn-body-sm text-[var(--ds-text-muted)]">
                      {form.location && <span className="inline-flex items-center gap-1.5"><MapPinIcon size={13} /> {form.location}</span>}
                      {form.website && isValidUrl(form.website) && <span className="inline-flex items-center gap-1.5"><LinkIcon size={13} /> {form.website.replace(/^https?:\/\//, '')}</span>}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {activeTab === 'cover' && (
            <>
              <div className="bg-[var(--ds-bg)] rounded-[var(--ds-radius-lg)] p-4 sm:p-5 border border-[var(--ds-border)]">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 mb-4">
                  <span className="tn-body-sm font-medium text-[var(--ds-text-secondary)]">Cover Photo</span>
                  <span className="tn-body-sm text-[var(--ds-text-muted)]">16:9 aspect ratio recommended</span>
                </div>
                <div className="relative aspect-video rounded-[var(--ds-radius-xl)] overflow-hidden border border-[var(--ds-border)] bg-[var(--ds-surface-elevated)] shadow-inner">
                  {coverPreview ? (
                    <img src={coverPreview} alt="Cover preview" className="w-full h-full object-cover transition-transform duration-300 hover:scale-[1.02]" />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-[var(--ds-text-muted)] bg-gradient-to-br from-[var(--ds-accent)]/20 via-transparent to-[var(--ds-accent-2)]/20">
                      <FormImageIcon size={48} />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 hover:opacity-100 transition-opacity duration-300 flex items-end justify-center p-4 pointer-events-none">
                    <span className="px-4 py-2 rounded-full bg-black/80 backdrop-blur-sm text-white text-sm font-medium border border-white/10">
                      <CameraIcon size={14} className="mr-1.5" /> Click to change cover
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-3 mt-4">
                  <Button variant="secondary" onClick={() => coverInputRef.current?.click()} className="h-10 px-5 gap-2">
                    <CameraIcon size={15} /> Change Cover
                  </Button>
                  {(coverPreview || profile.cover_url) && (
                    <Button variant="outline" onClick={removeCover} className="h-10 px-5 gap-2">
                      <FormCloseIcon size={14} /> Remove
                    </Button>
                  )}
                </div>
                <p className="tn-body-sm text-[var(--ds-text-muted)] mt-3 leading-relaxed">
                  JPG, PNG, or WebP. Max {Math.round(MAX_COVER_SIZE / 1024 / 1024)}MB. Recommended 16:9. 
                  <span className="text-[var(--ds-text-secondary)]">Preview only: cover upload persistence is not yet supported by the backend.</span>
                </p>
                {coverError && <p className="tn-body-sm text-[var(--ds-error)] mt-2 flex items-center gap-1"><FormFlagIcon size={12} /> {coverError}</p>}
                <input ref={coverInputRef} id="cover-input" type="file" accept="image/*" onChange={handleCover} className="hidden" />
              </div>

              {/* Preview */}
              <div className="rounded-[var(--ds-radius-xl)] border border-[var(--ds-border)] bg-gradient-to-br from-[var(--ds-bg)] to-[var(--ds-surface)] p-4 sm:p-5 relative overflow-hidden">
                <div className="absolute inset-0 bg-[var(--ds-accent)]/5" aria-hidden="true" />
                <p className="tn-body-sm font-medium text-[var(--ds-text-secondary)] mb-4 relative z-10">Live Preview</p>
                <div className="relative aspect-video rounded-[var(--ds-radius-lg)] overflow-hidden border border-[var(--ds-border)] bg-[var(--ds-surface-elevated)] relative z-10">
                  {coverPreview ? (
                    <img src={coverPreview} alt="Cover preview" className="w-full h-full object-cover" />
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-[var(--ds-text-muted)] bg-gradient-to-br from-[var(--ds-accent)]/20 via-transparent to-[var(--ds-accent-2)]/20">
                      <FormImageIcon size={40} />
                    </div>
                  )}
                  <div className="absolute bottom-4 left-4 flex items-center gap-3">
                    <Avatar src={avatarPreview || (authUser?.avatarUrl ?? 'https://i.pravatar.cc/100?img=1')} size={56} alt={form.name} className="rounded-full ring-2 ring-[var(--ds-bg)] shadow-lg" />
                    <div className="min-w-0">
                      <p className="tn-body font-bold text-[var(--ds-text-primary)] truncate">{form.name || 'Your name'}</p>
                      <p className="tn-body-sm text-[var(--ds-text-secondary)] truncate">@{profile.username}</p>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {apiError && (
            <div className="rounded-[var(--ds-radius-lg)] border border-[var(--ds-error)]/30 bg-[var(--ds-error)]/10 p-4 tn-body-sm text-[var(--ds-error)] flex items-start gap-3" role="alert">
              <FormFlagIcon size={16} className="mt-0.5 shrink-0" />
              <span>{apiError}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 sm:gap-3 mt-5 pt-5 border-t border-[var(--ds-border)]">
          <Button variant="secondary" onClick={cancel} disabled={saving} className="h-11 w-full sm:w-auto px-6">
            Cancel
          </Button>
          <Button onClick={save} disabled={!hasChanges || Object.keys(errors).length > 0 || saving} loading={saving} className="h-11 w-full sm:w-auto px-6 gap-2">
            <FormSuccessIcon size={16} /> Save Changes
          </Button>
        </div>
      </Dialog>
    </div>
  )
}
