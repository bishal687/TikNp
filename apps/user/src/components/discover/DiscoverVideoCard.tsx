import { CommentIcon, LikeIcon, PlayIcon, VerifiedIcon } from '../icons'

export type DiscoverVideo = {
    id: string
    caption: string | null
    createdAt?: string | null
    publishedAt: string | null
    viewsCount: number
    likesCount: number
    commentsCount: number
    isLiked?: boolean
    creator: {
        id: string
        username: string
        displayName: string | null
        avatarUrl: string | null
        isVerified: boolean
    }
    media: Array<{
        id: string
        type: string
        url: string | null
        thumbnailUrl: string | null
        width: number | null
        height: number | null
        durationSeconds: number | null
        displayOrder: number
        processingStatus?: string | null
    }>
}

export const DISCOVERY_POSTER_ARTWORK = '/assets/redesign/empty-activity-orbit-v1.png'

export function formatDiscoverCount(count: number | null | undefined) {
    const value = count ?? 0
    if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`
    if (value >= 1_000) return `${(value / 1_000).toFixed(value >= 10_000 ? 0 : 1)}K`
    return value.toLocaleString()
}

export function discoverVideoThumbnail(video: DiscoverVideo) {
    const media = video.media.find(item => item.thumbnailUrl)
        ?? video.media.find(item => item.type === 'image' && item.url)
    return media?.thumbnailUrl || (media?.type === 'image' ? media.url : null) || video.creator.avatarUrl || DISCOVERY_POSTER_ARTWORK
}

export function formatPublishedAge(publishedAt: string | null) {
    if (!publishedAt) return null
    const published = new Date(publishedAt).getTime()
    if (!Number.isFinite(published)) return null

    const seconds = Math.max(0, Math.floor((Date.now() - published) / 1000))
    if (seconds < 60) return 'Just now'
    const minutes = Math.floor(seconds / 60)
    if (minutes < 60) return `${minutes}m ago`
    const hours = Math.floor(minutes / 60)
    if (hours < 24) return `${hours}h ago`
    const days = Math.floor(hours / 24)
    if (days < 7) return `${days}d ago`
    const weeks = Math.floor(days / 7)
    if (weeks < 5) return `${weeks}w ago`
    const months = Math.floor(days / 30)
    if (months < 12) return `${months}mo ago`
    return `${Math.floor(days / 365)}y ago`
}

export function DiscoverVideoCard({ video, onOpen }: { video: DiscoverVideo; onOpen: () => void }) {
    const age = formatPublishedAge(video.publishedAt)
    const username = `@${video.creator.username}`
    const description = video.caption || `Video by ${username}`
    const accessibleLabel = `Watch ${description} by ${username}, ${formatDiscoverCount(video.viewsCount)} views, ${formatDiscoverCount(video.likesCount)} likes, ${formatDiscoverCount(video.commentsCount)} comments${age ? `, published ${age.toLowerCase()}` : ''}`

    return (
        <button
            type="button"
            onClick={onOpen}
            aria-label={accessibleLabel}
            className="group relative isolate aspect-[9/16] min-w-0 overflow-hidden rounded-[14px] bg-[var(--ds-bg-surface)] text-left transition-all duration-[var(--ds-motion-base)] hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ds-ring)]"
            style={{boxShadow:'0 0 0 1px rgba(255,255,255,0.07), 0 4px 18px rgba(0,0,0,0.35)'}}
            onMouseEnter={e => { e.currentTarget.style.boxShadow = '0 0 0 1px rgba(242,56,104,0.5), 0 8px 28px rgba(242,56,104,0.18), 0 12px 32px rgba(0,0,0,0.45)' }}
            onMouseLeave={e => { e.currentTarget.style.boxShadow = '0 0 0 1px rgba(255,255,255,0.07), 0 4px 18px rgba(0,0,0,0.35)' }}
        >
            <img
                src={discoverVideoThumbnail(video)}
                alt={description}
                loading="lazy"
                decoding="async"
                onError={event => {
                    event.currentTarget.onerror = null
                    event.currentTarget.src = DISCOVERY_POSTER_ARTWORK
                }}
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-[var(--ds-motion-slow)] ease-out group-hover:scale-[1.035] motion-reduce:transform-none motion-reduce:transition-none"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-black/10" aria-hidden="true" />
            <div className="absolute inset-x-2 top-2 flex items-start justify-between gap-1.5 sm:inset-x-3 sm:top-3">
                <span className="inline-flex min-w-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black text-white backdrop-blur-sm sm:text-[11px]" style={{background:'linear-gradient(135deg, rgba(242,56,104,0.8), rgba(179,136,255,0.65))', boxShadow:'0 2px 10px rgba(242,56,104,0.4)'}}>
                    <PlayIcon size="sm" fill="currentColor" className="shrink-0" aria-hidden="true" />
                    <span className="truncate">{formatDiscoverCount(video.viewsCount)}</span>
                </span>
                {age ? (
                    <time dateTime={video.publishedAt ?? undefined} className="max-w-[48%] truncate rounded-full bg-black/35 px-1.5 py-1 text-[9px] font-semibold text-white/90 backdrop-blur-sm sm:text-[10px]">
                        {age}
                    </time>
                ) : null}
            </div>
            <div className="absolute inset-x-0 bottom-0 p-2.5 pt-8 sm:p-3">
                <div className="flex min-w-0 items-center gap-1">
                    <span className="truncate text-[11px] font-bold text-white sm:text-xs">{username}</span>
                    {video.creator.isVerified ? <VerifiedIcon size="sm" color="secondary" className="shrink-0" aria-hidden="true" /> : null}
                </div>
                <p className="mt-1 line-clamp-1 text-[10px] leading-4 text-white/85 sm:text-[11px]">{video.caption || 'Watch on TikNP'}</p>
                <div className="mt-1.5 flex items-center gap-2.5 text-[10px] font-bold text-white sm:gap-3 sm:text-[11px]">
                    <span className="inline-flex min-w-0 items-center gap-1" title={`${formatDiscoverCount(video.likesCount)} likes`}>
                        <LikeIcon size="sm" className="shrink-0" aria-hidden="true" />
                        <span>{formatDiscoverCount(video.likesCount)}</span>
                    </span>
                    <span className="inline-flex min-w-0 items-center gap-1" title={`${formatDiscoverCount(video.commentsCount)} comments`}>
                        <CommentIcon size="sm" className="shrink-0" aria-hidden="true" />
                        <span>{formatDiscoverCount(video.commentsCount)}</span>
                    </span>
                </div>
            </div>
        </button>
    )
}
