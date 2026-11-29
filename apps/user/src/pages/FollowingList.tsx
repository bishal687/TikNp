import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Button, Dialog } from '../components/ui'
import { SocialListLayout } from '../components/social/SocialList'
import { SocialEmptyState } from '../components/social-ui'
import { ProfileActionMenu, type ProfileActionMenuItem } from '../components/profile/ProfileActionMenu'
import { useAuth } from '../contexts/AuthContext'
import { useAuthModal } from '../contexts/AuthModalContext'
import { useRequireAuth } from '../hooks/useRequireAuth'
import { useSocialList, type SocialUser } from '../hooks/useSocialList'
import { parseFollowState } from '../lib/follow-state'
import { api } from '../services/api'
import {
  FormCopyIcon, FormFlagIcon, FormUserIcon, FormUserXIcon, LoadingIcon,
  ShareIcon, ShieldOffIcon,
} from '../components/icons'

type FollowActionResponse = {
  status?: string
  data?: { status?: string }
}

export default function FollowingList() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user: authUser } = useAuth()
  const { openAuthModal } = useAuthModal()
  const { requireAuth } = useRequireAuth()
  const social = useSocialList('following', id)

  const [query, setQuery] = useState('')
  const [processing, setProcessing] = useState<Set<string>>(new Set())
  const [unfollowTarget, setUnfollowTarget] = useState<SocialUser | null>(null)
  const [blockTarget, setBlockTarget] = useState<SocialUser | null>(null)
  const [blockLoading, setBlockLoading] = useState(false)
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    if (!toast) return
    const timeout = window.setTimeout(() => setToast(null), 2400)
    return () => window.clearTimeout(timeout)
  }, [toast])

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return social.users
    return social.users.filter(user => user.name.toLowerCase().includes(term) || user.username.toLowerCase().includes(term))
  }, [query, social.users])

  const setRowProcessing = (userId: string, value: boolean) => {
    setProcessing(previous => {
      const next = new Set(previous)
      if (value) next.add(userId)
      else next.delete(userId)
      return next
    })
  }

  const confirmUnfollow = async () => {
    if (!unfollowTarget || !requireAuth({ action: 'unfollow this account' })) return
    const user = unfollowTarget
    setRowProcessing(user.id, true)
    try {
      await api.delete(`/users/${encodeURIComponent(user.id)}/follow`)
      social.removeUser(user.id, true)
      setToast(`Unfollowed ${user.name}.`)
      setUnfollowTarget(null)
    } catch (unfollowError: any) {
      setToast(unfollowError?.message ?? 'Failed to unfollow')
    } finally {
      setRowProcessing(user.id, false)
    }
  }

  const toggleFollow = async (user: SocialUser) => {
    if (user.isSelf || user.isBlocked || social.statusPending.has(user.id)) return
    if (!requireAuth({ action: 'follow this account' }) || processing.has(user.id)) return
    if (social.target?.isMe && user.followState === 'following') {
      setUnfollowTarget(user)
      return
    }

    const wasFollowing = user.followState === 'following' || user.followState === 'requested'
    setRowProcessing(user.id, true)
    try {
      const response = await (wasFollowing
        ? api.delete<FollowActionResponse>(`/users/${encodeURIComponent(user.id)}/follow`)
        : api.post<FollowActionResponse>(`/users/${encodeURIComponent(user.id)}/follow`, { userId: user.id }))
      const payload = response?.data ?? response
      social.updateFollowState(user.id, wasFollowing ? 'not-following' : parseFollowState(payload))
    } catch (followError: any) {
      setToast(followError?.message ?? 'Could not update follow status')
    } finally {
      setRowProcessing(user.id, false)
    }
  }

  const confirmBlock = async () => {
    if (!blockTarget || !requireAuth({ action: 'block this account' })) return
    setBlockLoading(true)
    try {
      await api.post(`/users/${encodeURIComponent(blockTarget.id)}/block`, {})
      social.removeUser(blockTarget.id)
      setToast(`Blocked @${blockTarget.username}.`)
      setBlockTarget(null)
    } catch (blockError: any) {
      setToast(blockError?.message ?? 'Could not block this account')
    } finally {
      setBlockLoading(false)
    }
  }

  const profileUrl = (user: SocialUser) => `${window.location.origin}/profile/${encodeURIComponent(user.username || user.id)}`

  const handleShare = async (user: SocialUser) => {
    const url = profileUrl(user)
    if (navigator.share) {
      try {
        await navigator.share({ title: user.name, text: user.bio || undefined, url })
        return
      } catch (shareError: any) {
        if (shareError?.name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      setToast('Profile link copied.')
    } catch {
      setToast('Could not copy the profile link.')
    }
  }

  const copyLink = async (user: SocialUser) => {
    try {
      await navigator.clipboard.writeText(profileUrl(user))
      setToast('Profile link copied.')
    } catch {
      setToast('Could not copy the profile link.')
    }
  }

  const backToProfile = () => {
    if (social.target?.isMe) {
      navigate('/profile')
      return
    }
    const username = social.target?.username ?? (id && id !== 'me' ? id : null)
    navigate(username ? `/profile/${encodeURIComponent(username)}` : '/profile')
  }

  const selectTab = (kind: 'followers' | 'following') => {
    if (social.resolvedUsername) navigate(`/${kind}/${encodeURIComponent(social.resolvedUsername)}`)
  }

  const followLabel = (user: SocialUser) => {
    if (user.isSelf) return 'You'
    if (user.isBlocked) return 'Blocked'
    if (user.followState === 'requested') return 'Requested'
    if (user.followState === 'following') return 'Following'
    if (social.isAuthenticated && social.statusPending.has(user.id)) return 'Checking'
    return 'Follow'
  }

  const renderActions = (user: SocialUser) => {
    const isSelf = !!authUser && (user.id === authUser.id || user.username === authUser.username)
    const isProcessing = processing.has(user.id)
    const statusPending = social.statusPending.has(user.id)
    const items: ProfileActionMenuItem[] = [
      { label: 'View profile', icon: <FormUserIcon size={16} />, onClick: () => navigate(`/profile/${encodeURIComponent(user.username || user.id)}`) },
      { label: 'Share profile', icon: <ShareIcon size={16} />, onClick: () => void handleShare(user) },
      { label: 'Copy profile link', icon: <FormCopyIcon size={16} />, onClick: () => void copyLink(user) },
      { label: 'Report account (unavailable)', icon: <FormFlagIcon size={16} />, danger: true, separated: true, disabled: true, description: 'Account reporting is not supported by the backend yet.' },
      ...(social.target?.isMe && !isSelf ? [{
        label: 'Unfollow',
        icon: <FormUserXIcon size={16} />,
        danger: true,
        onClick: () => setUnfollowTarget(user),
      }] : []),
      ...(!isSelf ? [{
        label: 'Block account',
        icon: <ShieldOffIcon size={16} />,
        danger: true,
        onClick: () => setBlockTarget(user),
      }] : []),
    ]

    return (
      <>
        {!isSelf && (
          <Button
            variant={user.followState === 'following' || user.followState === 'requested' ? 'secondary' : 'primary'}
            onClick={() => void toggleFollow(user)}
            disabled={isProcessing || statusPending || user.isBlocked}
            aria-pressed={user.followState === 'following' || user.followState === 'requested'}
            title={social.statusUnavailable.has(user.id) ? 'Follow status is unavailable. Select Follow to try again.' : undefined}
            className="h-9 min-w-[78px] rounded-full !px-3 !py-0 text-xs font-bold"
          >
            {isProcessing ? <LoadingIcon size="sm" className="animate-spin" /> : followLabel(user)}
          </Button>
        )}
        <ProfileActionMenu items={items} ariaLabel={`Actions for ${user.name}`} triggerClassName="h-9 w-9 shrink-0" />
      </>
    )
  }

  return (
    <SocialListLayout
      kind="following"
      target={social.target}
      username={social.resolvedUsername}
      users={social.users}
      filteredUsers={filtered}
      query={query}
      onQueryChange={setQuery}
      initialLoading={social.initialLoading}
      loadingMore={social.loadingMore}
      error={social.error}
      loadMoreError={social.loadMoreError}
      needsAuth={social.needsAuth}
      hasMore={social.hasMore}
      onBack={backToProfile}
      onRefresh={() => void social.refresh()}
      onRetry={() => void social.refresh()}
      onLoadMore={() => void social.loadMore()}
      onLogin={() => openAuthModal('login', { message: 'Please log in to view following.' })}
      onSelectTab={selectTab}
      emptyState={social.target?.isMe ? (
        <SocialEmptyState
          artwork="/assets/redesign/empty-activity-orbit-v1.png"
          title="Not following anyone yet"
          description="Discover creators to build your feed."
          action={<Button className="h-11" onClick={() => navigate('/explore')}>Discover creators</Button>}
        />
      ) : (
        <SocialEmptyState
          artwork="/assets/redesign/empty-activity-orbit-v1.png"
          title="Not following anyone yet"
          description={`@${social.target?.username ?? social.resolvedUsername ?? 'This account'} is not following anyone yet.`}
        />
      )}
      renderActions={renderActions}
    >
      <Dialog open={!!unfollowTarget} onClose={() => { if (!(unfollowTarget && processing.has(unfollowTarget.id))) setUnfollowTarget(null) }} title="Unfollow account?">
        <p className="mb-4 text-sm text-[var(--ds-text-secondary)]">{unfollowTarget ? `You will no longer follow ${unfollowTarget.name}.` : ''}</p>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setUnfollowTarget(null)} disabled={!!unfollowTarget && processing.has(unfollowTarget.id)}>Cancel</Button>
          <Button variant="danger" onClick={() => void confirmUnfollow()} loading={!!unfollowTarget && processing.has(unfollowTarget.id)}>Unfollow</Button>
        </div>
      </Dialog>

      <Dialog open={!!blockTarget} onClose={() => { if (!blockLoading) setBlockTarget(null) }} title="Block account?">
        <p className="mb-4 text-sm text-[var(--ds-text-secondary)]">{blockTarget ? `You will no longer see content from @${blockTarget.username}.` : ''}</p>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setBlockTarget(null)} disabled={blockLoading}>Cancel</Button>
          <Button variant="danger" onClick={() => void confirmBlock()} loading={blockLoading}>Block</Button>
        </div>
      </Dialog>

      {toast && (
        <div role="status" aria-live="polite" className="fixed bottom-[calc(var(--ds-mobile-nav-height,64px)+var(--ds-safe-bottom,0px)+12px)] left-1/2 z-[90] flex max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-2 rounded-full bg-[var(--ds-text-primary)] px-4 py-2 text-[var(--ds-bg)] shadow-xl md:bottom-6">
          <span className="min-w-0 break-words text-xs font-semibold">{toast}</span>
          <button type="button" onClick={() => setToast(null)} aria-label="Dismiss notification" className="grid h-9 w-9 shrink-0 place-items-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]">×</button>
        </div>
      )}
    </SocialListLayout>
  )
}
