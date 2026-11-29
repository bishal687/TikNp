import {
  Entity,
  Column,
  PrimaryColumn,
  CreateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm'
import { Post } from './post.entity'
import { Hashtag } from './hashtag.entity'

@Entity('post_hashtags')
@Index(['post_id', 'hashtag_id'], { unique: true })
@Index(['hashtag_id'])
export class PostHashtag {
  @PrimaryColumn('bigint')
  post_id: number

  @ManyToOne(() => Post)
  @JoinColumn({ name: 'post_id' })
  post: Post

  @PrimaryColumn('bigint')
  hashtag_id: number

  @ManyToOne(() => Hashtag)
  @JoinColumn({ name: 'hashtag_id' })
  hashtag: Hashtag

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date
}
