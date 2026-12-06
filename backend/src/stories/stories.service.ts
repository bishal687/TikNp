import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common'
import { InjectRepository } from '@nestjs/typeorm'
import { In, Repository } from 'typeorm'
import { Story } from './entities/story.entity'
import { StoryView } from './entities/story-view.entity'
import { StoryReply } from './entities/story-reply.entity'
import { User } from '../users/entities/user.entity'
import { Follow } from '../follows/entities/follow.entity'

@Injectable()
export class StoriesService {
  constructor(
    @InjectRepository(Story)
    private readonly storyRepository: Repository<Story>,
    @InjectRepository(StoryView)
    private readonly viewRepository: Repository<StoryView>,
    @InjectRepository(StoryReply)
    private readonly replyRepository: Repository<StoryReply>,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Follow)
    private readonly followRepository: Repository<Follow>,
  ) {}

  async listStories(viewerId: number | null) {
    const stories = await this.storyRepository
      .createQueryBuilder('s')
      .innerJoinAndSelect('s.author', 'author')
      .where('s.expires_at > now()')
      .andWhere('author.account_status = :status', { status: 'active' })
      .andWhere('author.deleted_at IS NULL')
      .orderBy('s.created_at', 'DESC')
      .limit(100)
      .getMany()

    if (stories.length === 0) return { stories: [] }

    const authorIds = [...new Set(stories.map((s) => Number(s.author_id)))]
    const counts = await this.followerCounts(authorIds)

    const storyIds = stories.map((s) => s.id)
    const ownedIds = viewerId
      ? stories.filter((s) => Number(s.author_id) === viewerId).map((s) => s.id)
      : []
    const [viewsByStory, repliesByStory] = await Promise.all([
      ownedIds.length
        ? this.viewRepository.find({ where: { story_id: In(ownedIds) }, relations: { user: true }, order: { viewed_at: 'DESC' } })
        : Promise.resolve([] as StoryView[]),
      ownedIds.length
        ? this.replyRepository.find({ where: { story_id: In(ownedIds) }, relations: { user: true }, order: { created_at: 'ASC' } })
        : Promise.resolve([] as StoryReply[]),
    ])

    const mapped = stories.map((story) => {
      const owner = viewerId !== null && Number(story.author_id) === viewerId
      return this.toDto(
        story,
        counts.get(Number(story.author_id)) ?? 0,
        owner ? viewsByStory.filter((v) => Number(v.story_id) === story.id) : [],
        owner ? repliesByStory.filter((r) => Number(r.story_id) === story.id) : [],
      )
    })

    return { stories: mapped }
  }

  async createStory(userId: number, mediaUrl: string, caption?: string) {
    if (typeof mediaUrl !== 'string' || !mediaUrl.trim()) {
      throw new BadRequestException('A media URL is required')
    }
    if (mediaUrl.length > 2048) {
      throw new BadRequestException('Media URL is too long')
    }
    const story = this.storyRepository.create({
      author_id: userId,
      media_url: mediaUrl.trim(),
      caption: (caption ?? '').slice(0, 300),
    })
    const saved = await this.storyRepository.save(story)
    const author = await this.userRepository.findOne({ where: { id: userId } })
    if (!author) throw new NotFoundException('User not found')
    const counts = await this.followerCounts([userId])
    return { story: this.toDto({ ...saved, author }, counts.get(userId) ?? 0, [], []) }
  }

  async deleteStory(userId: number, storyPublicId: string) {
    const story = await this.storyRepository.findOne({ where: { public_id: storyPublicId, author_id: userId } })
    if (!story) throw new NotFoundException('Story not found')
    await this.storyRepository.delete({ id: story.id })
    return { ok: true }
  }

  async viewStory(userId: number, storyPublicId: string) {
    const story = await this.getStoryByPublicId(storyPublicId)
    if (Number(story.author_id) !== userId) {
      await this.viewRepository
        .createQueryBuilder()
        .insert()
        .into(StoryView)
        .values({ story_id: story.id, user_id: userId })
        .orIgnore()
        .execute()
    }
    const viewsCount = await this.viewRepository.count({ where: { story_id: story.id } })
    return { ok: true, viewsCount }
  }

  async replyToStory(userId: number, storyPublicId: string, text: string) {
    const trimmed = typeof text === 'string' ? text.trim() : ''
    if (!trimmed) throw new BadRequestException('Reply text is required')
    if (trimmed.length > 500) throw new BadRequestException('Reply is too long')
    const story = await this.getStoryByPublicId(storyPublicId)
    if (Number(story.author_id) === userId) {
      throw new BadRequestException('You cannot reply to your own story')
    }
    const reply = await this.replyRepository.save(
      this.replyRepository.create({ story_id: story.id, user_id: userId, text: trimmed }),
    )
    const user = await this.userRepository.findOne({ where: { id: userId } })
    return {
      ok: true,
      reply: {
        id: reply.public_id,
        userId: user?.public_id ?? String(userId),
        username: user?.username ?? '',
        displayName: user?.full_name ?? user?.username ?? '',
        text: reply.text,
        at: reply.created_at.toISOString(),
      },
    }
  }

  private async getStoryByPublicId(storyPublicId: string): Promise<Story> {
    const story = await this.storyRepository.findOne({ where: { public_id: storyPublicId } })
    if (!story) throw new NotFoundException('Story not found')
    return story
  }

  private async followerCounts(authorIds: number[]): Promise<Map<number, number>> {
    if (authorIds.length === 0) return new Map()
    const rows = await this.followRepository
      .createQueryBuilder('f')
      .select('f.following_id', 'following_id')
      .addSelect('COUNT(*)', 'count')
      .where('f.following_id IN (:...authorIds)', { authorIds })
      .andWhere('f.status = :status', { status: 'accepted' })
      .groupBy('f.following_id')
      .getRawMany<{ following_id: string; count: string }>()
    return new Map(rows.map((r) => [Number(r.following_id), Number(r.count)]))
  }

  private toDto(story: Story, followersCount: number, views: StoryView[], replies: StoryReply[]) {
    return {
      id: story.public_id,
      authorId: story.author?.public_id ?? String(story.author_id),
      mediaUrl: story.media_url,
      caption: story.caption ?? '',
      createdAt: story.created_at.toISOString(),
      expiresAt: story.expires_at.toISOString(),
      author: this.toAuthorDto(story.author, followersCount),
      views: views.map((v) => ({
        userId: v.user?.public_id ?? String(v.user_id),
        username: v.user?.username ?? '',
        displayName: v.user?.full_name ?? v.user?.username ?? '',
        at: v.viewed_at.toISOString(),
      })),
      replies: replies.map((r) => ({
        id: r.public_id,
        userId: r.user?.public_id ?? String(r.user_id),
        username: r.user?.username ?? '',
        displayName: r.user?.full_name ?? r.user?.username ?? '',
        text: r.text,
        at: r.created_at.toISOString(),
      })),
    }
  }

  private toAuthorDto(author: User, followersCount: number) {
    return {
      id: author.public_id,
      username: author.username,
      email: '',
      displayName: author.full_name ?? author.username,
      avatarUrl: author.avatar_storage_key ? `/api/v1/media/${author.avatar_storage_key}` : null,
      bio: author.bio ?? '',
      role: 'user',
      followersCount,
      followingCount: 0,
      isVerified: author.is_verified,
      createdAt: author.created_at.toISOString(),
    }
  }
}
