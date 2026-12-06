import {
  Injectable,
  Logger,
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository, DataSource, Like, In } from 'typeorm'
import { Post } from '../posts/entities/post.entity'
import { PostMedia } from '../posts/entities/post-media.entity'
import { Hashtag } from '../posts/entities/hashtag.entity'
import { User } from '../users/entities/user.entity'
import { applyPostVisibility, applyUserSearchVisibility } from '../common/privacy/content-visibility'

@Injectable()
export class SearchService {
  private readonly logger = new Logger(SearchService.name)

  constructor(
    @InjectRepository(Post)
    private readonly postRepository: Repository<Post>,
    @InjectRepository(PostMedia)
    private readonly postMediaRepository: Repository<PostMedia>,
    @InjectRepository(Hashtag)
    private readonly hashtagRepository: Repository<Hashtag>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly dataSource: DataSource,
  ) {}

  async search(query: string, type?: string, limit = 20, viewerId?: number) {
    const q = (query ?? '').trim()
    if (!q) return { users: [], posts: [], hashtags: [] }

    const take = Math.min(Math.max(Number.isInteger(limit) ? limit : 20, 1), 50)
    const like = `%${q}%`

    let users: User[] = []
    if (!type || type === 'users') {
      const userQuery = this.dataSource.createQueryBuilder(User, 'u')
        .where('(u.username LIKE :q OR u.full_name LIKE :q)', { q: like })
      applyUserSearchVisibility(userQuery, 'u', viewerId)
      users = await userQuery.orderBy('u.created_at', 'DESC').take(take).getMany()
    }

    const hashtags = type && type !== 'hashtags' ? [] : await this.hashtagRepository.find({
      where: { name: Like(like) },
      take,
      order: { usage_count: 'DESC' },
    })

    let posts: Post[] = []
    if (!type || type === 'posts') {
      const postQuery = this.dataSource.createQueryBuilder(Post, 'p')
        .leftJoin(User, 'u', 'u.id = p.user_id')
        .where('p.caption ILIKE :q', { q: like })
      applyPostVisibility(postQuery, 'p', 'u', viewerId)
      posts = await postQuery.orderBy('p.published_at', 'DESC').take(take).getMany()
    }

    // Enrich posts with creator + media so results are playable in the feed mapper.
    const postIds = posts.map((p) => p.id)
    const creatorIds = [...new Set(posts.map((p) => p.user_id))]
    const [mediaRows, creatorRows] = await Promise.all([
      postIds.length
        ? this.postMediaRepository.find({ where: { post_id: In(postIds) }, order: { display_order: 'ASC' } }).catch(() => [])
        : Promise.resolve([]),
      creatorIds.length
        ? this.userRepository.find({ where: { id: In(creatorIds) } }).catch(() => [])
        : Promise.resolve([]),
    ])
    const mediaByPost = new Map<number, PostMedia[]>()
    for (const m of mediaRows) {
      if (!mediaByPost.has(m.post_id)) mediaByPost.set(m.post_id, [])
      mediaByPost.get(m.post_id)!.push(m)
    }
    const creatorById = new Map<number, User>(creatorRows.map((u) => [u.id, u]))

    return {
      users: users.map((u) => ({
        id: u.public_id,
        username: u.username,
        name: u.full_name,
        displayName: u.full_name,
        avatarUrl: u.avatar_storage_key ? `/api/v1/media/${u.avatar_storage_key}` : null,
        isVerified: u.is_verified,
      })),
      hashtags: hashtags.map((h) => ({ tag: `#${h.name}`, name: h.name, usageCount: h.usage_count })),
      posts: posts.map((p) => {
        const creator = creatorById.get(p.user_id)
        return {
          id: p.public_id,
          caption: p.caption,
          publishedAt: p.published_at,
          visibility: p.visibility,
          likesCount: p.likes_count,
          commentsCount: p.comments_count,
          viewsCount: p.views_count,
          creator: creator
            ? {
                id: creator.public_id,
                username: creator.username,
                name: creator.full_name,
                displayName: creator.full_name,
                avatarUrl: creator.avatar_storage_key ? `/api/v1/media/${creator.avatar_storage_key}` : null,
                isVerified: creator.is_verified,
              }
            : null,
          media: (mediaByPost.get(p.id) ?? []).map((m) => ({
            id: m.public_id,
            type: m.media_type,
            url: m.storage_key ? `/api/v1/media/${m.storage_key}` : null,
            thumbnailUrl: m.thumbnail_key ? `/api/v1/media/${m.thumbnail_key}` : null,
            width: m.width,
            height: m.height,
            duration: m.duration_seconds ? Number(m.duration_seconds) : null,
            durationSeconds: m.duration_seconds ? Number(m.duration_seconds) : null,
            position: m.display_order,
            displayOrder: m.display_order,
          })),
        }
      }),
    }
  }

  async trendingHashtags(limit = 10) {
    return this.hashtagRepository.find({
      where: {},
      order: { usage_count: 'DESC' },
      take: limit,
    }).then((hs) => hs.map((h) => ({ tag: `#${h.name}`, name: h.name, usageCount: h.usage_count })))
  }

  async suggestions(q: string, limit = 8, viewerId?: number) {
    const query = (q ?? '').trim()
    if (!query) return []
    const take = Math.min(Math.max(Number.isInteger(limit) ? limit : 8, 1), 20)
    const userQuery = this.dataSource.createQueryBuilder(User, 'u')
      .where('u.username LIKE :q', { q: `${query}%` })
    applyUserSearchVisibility(userQuery, 'u', viewerId)
    const users = await userQuery.orderBy('u.created_at', 'DESC').take(take).getMany()
    return users.map((u) => u.username)
  }
}
