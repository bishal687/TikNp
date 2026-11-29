import {
  Injectable,
  Logger,
} from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { Repository, DataSource, Like } from 'typeorm'
import { Post } from '../posts/entities/post.entity'
import { Hashtag } from '../posts/entities/hashtag.entity'
import { User } from '../users/entities/user.entity'
import { applyPostVisibility, applyUserSearchVisibility } from '../common/privacy/content-visibility'

@Injectable()
export class SearchService {
  private readonly logger = new Logger(SearchService.name)

  constructor(
    @InjectRepository(Post)
    private readonly postRepository: Repository<Post>,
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

    return {
      users: users.map((u) => ({ id: u.public_id, username: u.username, name: u.full_name, avatarUrl: u.avatar_storage_key, isVerified: u.is_verified })),
      hashtags: hashtags.map((h) => ({ tag: `#${h.name}`, name: h.name, usageCount: h.usage_count })),
      posts: posts.map((p) => ({ id: p.public_id, caption: p.caption, publishedAt: p.published_at })),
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
