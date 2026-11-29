import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import clsx from 'clsx'
import { VerifiedIcon } from '../icons'
import { useAuth } from '../../contexts/AuthContext'
import { useRequireAuth } from '../../hooks/useRequireAuth'
import { parseFollowState } from '../../lib/follow-state'
import { api } from '../../services/api'
import { DISCOVERY_POSTER_ARTWORK, formatDiscoverCount } from './DiscoverVideoCard'
import {
    DISCOVERY_EMPTY_ARTWORK,
    getDiscoveryErrorMessage,
    isUnauthorizedError,
    type DiscoveryCreator,
} from './discovery-data'

function responsePayload(response: unknown): Record<string, unknown> | null {
    if (response === null || typeof response !== 'object') return null
    const record = response as Record<string, unknown>
    if (record.data !== null && typeof record.data === 'object') return record.data as Record<string, unknown>
    return record
}

export function DiscoveryCreatorCard({ creator, className = '' }: { creator: DiscoveryCreator; className?: string }) {
    const { user: currentUser } = useAuth()
    const { requireAuth } = useRequireAuth()
    const [following, setFollowing] = useState(creator.isFollowing)
    const [requested, setRequested] = useState(creator.isRequested)
    const [pending, setPending] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const isSelf = !!currentUser && (currentUser.id === creator.id || currentUser.username === creator.username)
    const displayName = creator.name || creator.username
    const active = following || requested

    useEffect(() => {
        setFollowing(creator.isFollowing)
        setRequested(creator.isRequested)
    }, [creator.id, creator.isFollowing, creator.isRequested])

    const toggleFollow = async () => {
        if (isSelf || pending || !requireAuth({ action: 'follow this creator' })) return
        setPending(true)
        setError(null)
        try {
            const response = active
                ? await api.delete<unknown>(`/users/${encodeURIComponent(creator.id)}/follow`)
                : await api.post<unknown>(`/users/${encodeURIComponent(creator.id)}/follow`, { userId: creator.id })
            const followState = parseFollowState(responsePayload(response))
            if (active) {
                setFollowing(false)
                setRequested(false)
            } else {
                setRequested(followState === 'requested')
                setFollowing(followState === 'following')
            }
        } catch (actionError) {
            if (!isUnauthorizedError(actionError)) {
                setError(getDiscoveryErrorMessage(actionError, 'Could not update follow status.'))
            }
        } finally {
            setPending(false)
        }
    }

    return (
        <article className={clsx('live-v1 group min-w-0 rounded-2xl p-3 backdrop-blur-md transition-all duration-300 hover:-translate-y-1 sm:p-4', className)} style={{border:'1px solid rgba(255,255,255,0.09)', background:'linear-gradient(160deg, rgba(21,24,36,0.8), rgba(12,14,22,0.9))', boxShadow:'0 6px 24px rgba(0,0,0,0.35), 0 0 0 1px rgba(255,255,255,0.04)'}}>
            <div className="flex min-w-0 items-center gap-3">
                <Link
                    to={`/profile/${encodeURIComponent(creator.username || creator.id)}`}
                    aria-label={`Open ${displayName}'s profile`}
                    className="shrink-0 rounded-full p-[2px] transition-transform duration-300 group-hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]"
                    style={{background:'conic-gradient(from 210deg, #F23868, #FF5C9E, #B388FF, #25F4EE, #F23868)', boxShadow:'0 0 14px rgba(242,56,104,0.35)'}}
                >
                    <img
                        src={creator.avatarUrl || DISCOVERY_EMPTY_ARTWORK}
                        alt=""
                        className="h-12 w-12 rounded-full border-2 border-[#0a0714] bg-[var(--ds-bg-hover)] object-cover sm:h-14 sm:w-14"
                        style={{borderColor:'#0a0714'}}
                        onError={event => {
                            event.currentTarget.onerror = null
                            event.currentTarget.src = DISCOVERY_EMPTY_ARTWORK
                        }}
                    />
                </Link>
                <div className="min-w-0 flex-1">
                    <Link
                        to={`/profile/${encodeURIComponent(creator.username || creator.id)}`}
                        className="flex min-w-0 items-center gap-1.5 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]"
                    >
                        <span className="truncate text-sm font-black text-white transition-colors group-hover:text-[#FF8FAB]">{displayName}</span>
                        {creator.isVerified ? <VerifiedIcon size="sm" color="accent" className="shrink-0" aria-hidden="true" /> : null}
                    </Link>
                    <p className="truncate text-xs font-semibold text-white/50">@{creator.username}</p>
                    <p className="mt-1 truncate text-[11px] font-bold" style={{color:'#FFD97A'}}>
                        {creator.followersCount > 0 ? `${formatDiscoverCount(creator.followersCount)} followers` : 'Creator on TikNP'}
                    </p>
                </div>
                {isSelf ? (
                    <span className="shrink-0 rounded-xl border border-white/10 px-3 py-2 text-xs font-bold text-white/40">You</span>
                ) : (
                    <button
                        type="button"
                        onClick={() => void toggleFollow()}
                        disabled={pending}
                        aria-pressed={active}
                        aria-label={requested ? `Cancel follow request for ${displayName}` : `${following ? 'Unfollow' : 'Follow'} ${displayName}`}
                        className={clsx(
                            'min-h-11 shrink-0 rounded-xl px-4 text-xs font-black transition-all duration-[var(--ds-motion-fast)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)] disabled:cursor-not-allowed disabled:opacity-60',
                            active
                                ? 'border border-white/15 bg-white/[0.06] text-white/70 hover:bg-white/[0.1]'
                                : 'border-0 text-white',
                        )}
                        style={!active ? {background:'linear-gradient(135deg, #F23868, #FF5C9E 55%, #B388FF)', boxShadow:'0 4px 16px rgba(242,56,104,0.45), inset 0 1px 0 rgba(255,255,255,0.2)'} : undefined}
                    >
                        {pending ? 'Saving…' : requested ? 'Requested' : following ? 'Following' : 'Follow'}
                    </button>
                )}
            </div>
            {error ? <p className="mt-2 text-xs text-[var(--ds-error)]" role="alert">{error}</p> : null}
        </article>
    )
}

export function DiscoveryCreatorAvatar({ creator, size = 40 }: { creator: DiscoveryCreator; size?: number }) {
    return (
        <img
            src={creator.avatarUrl || DISCOVERY_POSTER_ARTWORK}
            alt=""
            width={size}
            height={size}
            className="shrink-0 rounded-full border-2 border-[var(--ds-border)] bg-[var(--ds-bg-hover)] object-cover"
            onError={event => {
                event.currentTarget.onerror = null
                event.currentTarget.src = DISCOVERY_POSTER_ARTWORK
            }}
        />
    )
}
