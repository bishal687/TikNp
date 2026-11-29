import { resolveApiRelativeUrl } from '../../lib/api-url.ts'
import type { DiscoverVideo } from './DiscoverVideoCard'

export const DISCOVERY_EMPTY_ARTWORK = '/assets/redesign/empty-activity-orbit-v1.png'

export interface DiscoveryCreator {
    id: string
    username: string
    name: string | null
    avatarUrl: string | null
    isVerified: boolean
    followersCount: number
    isFollowing: boolean
    isRequested: boolean
}

export interface DiscoveryHashtag {
    tag: string
    name: string
    usageCount: number
}

export interface DiscoveryPagination {
    nextCursor: string | null
    hasMore: boolean
}

export interface DiscoveryPostPage {
    items: DiscoverVideo[]
    pagination: DiscoveryPagination
}

export interface ExploreOverview {
    trendingPosts: DiscoverVideo[]
    trendingHashtags: DiscoveryHashtag[]
    popularCreators: DiscoveryCreator[]
}

export interface SearchPost {
    id: string
    caption: string | null
    publishedAt: string | null
}

export interface SearchResults {
    users: DiscoveryCreator[]
    posts: SearchPost[]
    hashtags: DiscoveryHashtag[]
}

export interface HashtagSummary {
    id: string
    name: string
    displayName: string
    usageCount: number
    postCount: number
    isTrending: boolean
}

export interface RelatedHashtag extends DiscoveryHashtag {
    id: string
    displayName: string
    coOccurrenceCount: number
}

export interface HashtagDetailData {
    hashtag: HashtagSummary
    recentPosts: DiscoveryPostPage
    popularPosts: DiscoveryPostPage
    relatedHashtags: RelatedHashtag[]
}

function asRecord(value: unknown): Record<string, unknown> | null {
    return value !== null && typeof value === 'object' && !Array.isArray(value)
        ? value as Record<string, unknown>
        : null
}

function unwrapData(value: unknown): unknown {
    const record = asRecord(value)
    return asRecord(record?.data) ?? value
}

function readString(...values: unknown[]): string {
    for (const value of values) {
        if (typeof value === 'string' && value.trim()) return value.trim()
        if (typeof value === 'number' && Number.isFinite(value)) return String(value)
    }
    return ''
}

function nullableString(...values: unknown[]): string | null {
    return readString(...values) || null
}

function readNumber(...values: unknown[]): number {
    for (const value of values) {
        if (typeof value === 'number' && Number.isFinite(value)) return value
        if (typeof value === 'string' && value.trim()) {
            const parsed = Number(value)
            if (Number.isFinite(parsed)) return parsed
        }
    }
    return 0
}

function nullableNumber(...values: unknown[]): number | null {
    for (const value of values) {
        if (typeof value === 'number' && Number.isFinite(value)) return value
        if (typeof value === 'string' && value.trim()) {
            const parsed = Number(value)
            if (Number.isFinite(parsed)) return parsed
        }
    }
    return null
}

function readBoolean(value: unknown, fallback = false): boolean {
    if (typeof value === 'boolean') return value
    if (value === 'true' || value === 1 || value === '1') return true
    if (value === 'false' || value === 0 || value === '0') return false
    return fallback
}

function normalizeMediaUrl(value: unknown): string | null {
    const url = nullableString(value)
    if (!url) return null
    if (/^(?:https?:)?\/\//i.test(url) || /^(?:data|blob):/i.test(url)) return url
    const mediaPath = url.startsWith('/') ? url : `/api/v1/media/${url.replace(/^\/+/, '')}`
    return resolveApiRelativeUrl(mediaPath)
}

export function normalizeDiscoveryCreator(value: unknown): DiscoveryCreator | null {
    const source = asRecord(value)
    if (!source) return null
    const id = readString(source.id, source.public_id, source.user_id)
    const username = readString(source.username)
    if (!id || !username) return null
    const status = readString(source.status, source.follow_status).toLowerCase()
    return {
        id,
        username,
        name: nullableString(source.name, source.full_name, source.fullName, source.display_name, source.displayName),
        avatarUrl: normalizeMediaUrl(source.avatarUrl ?? source.avatar_url ?? source.avatar_storage_key),
        isVerified: readBoolean(source.isVerified ?? source.is_verified ?? source.verified),
        followersCount: readNumber(source.followersCount, source.followers_count, source.followerCount, source.follower_count),
        isFollowing: status === 'accepted' || readBoolean(source.isFollowing ?? source.is_following),
        isRequested: status === 'pending' || status === 'requested' || readBoolean(source.isRequested ?? source.is_requested),
    }
}

export function normalizeDiscoveryHashtag(value: unknown): DiscoveryHashtag | null {
    const source = asRecord(value)
    if (!source) return null
    const rawTag = readString(source.tag, source.name)
    const name = readString(source.name) || rawTag.replace(/^#+/, '')
    if (!name) return null
    return {
        tag: rawTag.startsWith('#') ? rawTag : `#${name}`,
        name,
        usageCount: readNumber(source.usageCount, source.usage_count, source.postCount, source.post_count),
    }
}

export function normalizeDiscoverVideo(value: unknown): DiscoverVideo | null {
    const source = asRecord(value)
    if (!source) return null
    const id = readString(source.id, source.public_id)
    if (!id) return null

    const creator = normalizeDiscoveryCreator(source.creator ?? source.user) ?? {
        id: readString(source.creator_id, source.creatorId, source.user_id),
        username: readString(source.creator_username, source.username) || 'creator',
        name: null,
        avatarUrl: null,
        isVerified: false,
        followersCount: 0,
        isFollowing: false,
        isRequested: false,
    }

    const media = Array.isArray(source.media)
        ? source.media.map((item, index) => {
            const record = asRecord(item)
            if (!record) return null
            return {
                id: readString(record.id, record.public_id) || `${id}-media-${index}`,
                type: readString(record.type, record.media_type, record.mimeType, record.mime_type).toLowerCase() || 'unknown',
                url: normalizeMediaUrl(record.url ?? record.storage_key),
                thumbnailUrl: normalizeMediaUrl(record.thumbnailUrl ?? record.thumbnail_url ?? record.thumbnail_key),
                width: nullableNumber(record.width),
                height: nullableNumber(record.height),
                durationSeconds: nullableNumber(record.durationSeconds, record.duration_seconds, record.duration),
                displayOrder: readNumber(record.displayOrder, record.display_order, record.position),
                processingStatus: nullableString(record.processingStatus, record.processing_status),
            }
        }).filter((item): item is NonNullable<typeof item> => item !== null)
            .sort((left, right) => left.displayOrder - right.displayOrder)
        : []

    return {
        id,
        caption: nullableString(source.caption),
        createdAt: nullableString(source.createdAt, source.created_at),
        publishedAt: nullableString(source.publishedAt, source.published_at),
        viewsCount: readNumber(source.viewsCount, source.views_count),
        likesCount: readNumber(source.likesCount, source.likes_count),
        commentsCount: readNumber(source.commentsCount, source.comments_count),
        isLiked: readBoolean(source.isLiked ?? source.is_liked),
        creator: {
            id: creator.id,
            username: creator.username,
            displayName: creator.name,
            avatarUrl: creator.avatarUrl,
            isVerified: creator.isVerified,
        },
        media,
    }
}

export function normalizeDiscoveryPostPage(value: unknown): DiscoveryPostPage {
    if (Array.isArray(value)) {
        return {
            items: value.map(normalizeDiscoverVideo).filter((item): item is DiscoverVideo => item !== null),
            pagination: { nextCursor: null, hasMore: false },
        }
    }

    const root = asRecord(unwrapData(value))
    const nested = asRecord(root?.data)
    const page = Array.isArray(root?.items) ? root : Array.isArray(nested?.items) ? nested : root
    const pagination = asRecord(page?.pagination) ?? page
    const nextCursor = nullableString(pagination?.nextCursor, pagination?.next_cursor)
    return {
        items: Array.isArray(page?.items)
            ? page.items.map(normalizeDiscoverVideo).filter((item): item is DiscoverVideo => item !== null)
            : [],
        pagination: {
            nextCursor,
            hasMore: readBoolean(pagination?.hasMore, Boolean(nextCursor)),
        },
    }
}

export function normalizeExploreOverview(value: unknown): ExploreOverview {
    const root = asRecord(unwrapData(value))
    return {
        trendingPosts: Array.isArray(root?.trendingPosts)
            ? root.trendingPosts.map(normalizeDiscoverVideo).filter((item): item is DiscoverVideo => item !== null)
            : [],
        trendingHashtags: Array.isArray(root?.trendingHashtags)
            ? root.trendingHashtags.map(normalizeDiscoveryHashtag).filter((item): item is DiscoveryHashtag => item !== null)
            : [],
        popularCreators: Array.isArray(root?.popularCreators)
            ? root.popularCreators.map(normalizeDiscoveryCreator).filter((item): item is DiscoveryCreator => item !== null)
            : [],
    }
}

export function normalizeSearchResults(value: unknown): SearchResults {
    const root = asRecord(unwrapData(value))
    return {
        users: Array.isArray(root?.users)
            ? root.users.map(normalizeDiscoveryCreator).filter((item): item is DiscoveryCreator => item !== null)
            : [],
        posts: Array.isArray(root?.posts)
            ? root.posts.map(item => {
                const source = asRecord(item)
                const id = source ? readString(source.id, source.public_id) : ''
                if (!source || !id) return null
                return {
                    id,
                    caption: nullableString(source.caption),
                    publishedAt: nullableString(source.publishedAt, source.published_at),
                }
            }).filter((item): item is SearchPost => item !== null)
            : [],
        hashtags: Array.isArray(root?.hashtags)
            ? root.hashtags.map(normalizeDiscoveryHashtag).filter((item): item is DiscoveryHashtag => item !== null)
            : [],
    }
}

export function normalizeHashtagList(value: unknown): DiscoveryHashtag[] {
    const root = asRecord(unwrapData(value))
    const items = Array.isArray(root?.items) ? root.items : Array.isArray(root) ? root : []
    return items.map(normalizeDiscoveryHashtag).filter((item): item is DiscoveryHashtag => item !== null)
}

export function normalizeStringList(value: unknown): string[] {
    const root = asRecord(unwrapData(value))
    const items = Array.isArray(root?.items) ? root.items : Array.isArray(root) ? root : []
    return items.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
}

export function normalizeHashtagDetail(value: unknown): HashtagDetailData | null {
    const root = asRecord(unwrapData(value))
    const source = asRecord(root?.hashtag)
    if (!root || !source) return null
    const name = readString(source.name) || readString(source.displayName, source.display_name).replace(/^#+/, '')
    if (!name) return null
    return {
        hashtag: {
            id: readString(source.id),
            name,
            displayName: readString(source.displayName, source.display_name) || `#${name}`,
            usageCount: readNumber(source.usageCount, source.usage_count),
            postCount: readNumber(source.postCount, source.post_count, source.usageCount, source.usage_count),
            isTrending: readBoolean(source.isTrending ?? source.is_trending),
        },
        recentPosts: normalizeDiscoveryPostPage(root.recentPosts),
        popularPosts: normalizeDiscoveryPostPage(root.popularPosts),
        relatedHashtags: Array.isArray(root.relatedHashtags)
            ? root.relatedHashtags.map(item => {
                const hashtag = normalizeDiscoveryHashtag(item)
                const record = asRecord(item)
                if (!hashtag || !record) return null
                return {
                    ...hashtag,
                    id: readString(record.id),
                    displayName: readString(record.displayName, record.display_name) || hashtag.tag,
                    coOccurrenceCount: readNumber(record.coOccurrenceCount, record.co_occurrence_count),
                }
            }).filter((item): item is RelatedHashtag => item !== null)
            : [],
    }
}

export function mergeUniqueVideos(current: DiscoverVideo[], incoming: DiscoverVideo[]): DiscoverVideo[] {
    const ids = new Set(current.map(item => item.id))
    return [...current, ...incoming.filter(item => {
        if (ids.has(item.id)) return false
        ids.add(item.id)
        return true
    })]
}

export function isUnauthorizedError(error: unknown): boolean {
    const record = asRecord(error)
    return record?.statusCode === 401 || record?.status === 401
}

export function getDiscoveryErrorMessage(error: unknown, fallback: string): string {
    if (error instanceof Error && error.message) return error.message
    const message = asRecord(error)?.message
    return typeof message === 'string' && message.trim() ? message : fallback
}
