export type Creator = {
  id: string
  username: string
  displayName: string | null
  avatarUrl: string | null
  isVerified: boolean
}

export type MediaItem = {
  id: string
  type: string
  url: string | null
  thumbnailUrl: string | null
  width: number | null
  height: number | null
  duration: string | number | null
  position: number
}

export type FollowingPost = {
  id: string
  user: {
    name: string
    username: string
    avatar: string | null
    verified: boolean
  }
  title: string | null
  caption: string | null
  hashtags: string[]
  views: number
  likes: number
  comments: number
  saves: number
  shares: number
  sound: string | null
  media: MediaItem[]
  videoUrl: string | null
  thumbnail: string | null
  isLiked: boolean
  isSaved: boolean
  isFollowing: boolean
  creatorId: string
  publishedAt: string | null
}

export type RawFeedPost = any

export function normalizePost(p: RawFeedPost): FollowingPost {
  const c = p?.creator || p?.user || {}
  const mediaArr = Array.isArray(p?.media) ? p.media : []
  const media: MediaItem[] = mediaArr.map((m: any, i: number) => ({
    id: String(m?.id ?? i),
    type: String(m?.type ?? m?.mediaType ?? 'video').toLowerCase(),
    url: m?.url ?? null,
    thumbnailUrl: m?.thumbnailUrl ?? m?.thumbnail ?? null,
    width: m?.width ?? null,
    height: m?.height ?? null,
    duration: m?.duration ?? m?.durationSeconds ?? null,
    position: m?.position ?? m?.displayOrder ?? i,
  }))
  const firstMedia = media[0] || {}
  const videoMedia = media.find(item => item.type === 'video' && item.url)
  return {
    id: String(p?.id ?? ''),
    user: {
      name: c.displayName || c.name || c.username || 'Creator',
      username: c.username || '',
      avatar: c.avatarUrl || c.avatar || null,
      verified: !!(c.isVerified ?? c.verified),
    },
    title: p?.title ?? null,
    caption: p?.caption ?? null,
    hashtags: Array.isArray(p?.hashtags) ? p.hashtags : [],
    views: Number(p?.viewsCount ?? p?.views ?? 0),
    likes: Number(p?.likesCount ?? p?.likes ?? 0),
    comments: Number(p?.commentsCount ?? p?.comments ?? 0),
    saves: Number(p?.savesCount ?? p?.saves ?? 0),
    shares: Number(p?.sharesCount ?? p?.shares ?? 0),
    sound: p?.sound ?? null,
    media,
    videoUrl: videoMedia?.url || p?.videoUrl || null,
    thumbnail: firstMedia?.thumbnailUrl || p?.thumbnail || null,
    isLiked: !!(p?.isLiked ?? p?.liked),
    isSaved: !!(p?.isSaved ?? p?.saved),
    isFollowing: !!p?.isFollowing,
    creatorId: String(c?.id ?? p?.creatorId ?? ''),
    publishedAt: p?.publishedAt ?? p?.createdAt ?? null,
  }
}

export function dedupeById<T extends { id: string }>(existing: T[], incoming: T[]): T[] {
  const ids = new Set(existing.map((x) => x.id))
  return incoming.filter((x) => !ids.has(x.id))
}

export type PaginationResult<T extends { id: string }> = {
  posts: T[]
  nextCursor: string | null
  hasMore: boolean
}

export function appendPage<T extends { id: string }>(
  existing: T[],
  incoming: T[],
  nextCursor: string | null,
  hasMore: boolean
): PaginationResult<T> {
  const fresh = dedupeById(existing, incoming)
  return {
    posts: [...existing, ...fresh],
    nextCursor,
    hasMore: hasMore && fresh.length > 0,
  }
}
