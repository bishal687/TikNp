import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm'
import { Post } from './post.entity'
import { User } from '../../users/entities/user.entity'

export type PostEventType = 'impression' | 'progress' | 'complete' | 'replay' | 'skip' | 'not_interested'

@Entity('post_events')
@Index(['post_id'])
@Index(['user_id', 'created_at'])
@Index(['session_id'])
export class PostEvent {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('uuid', { unique: true })
  event_id: string

  @Column('bigint')
  post_id: number

  @ManyToOne(() => Post)
  @JoinColumn({ name: 'post_id' })
  post: Post

  @Column('bigint', { nullable: true })
  user_id: number | null

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'user_id' })
  user: User | null

  @Column('uuid')
  session_id: string

  @Column('varchar', { length: 20 })
  type: PostEventType

  @Column('numeric', { precision: 10, scale: 3, nullable: true })
  watch_seconds: string | null

  @Column('numeric', { precision: 5, scale: 2, nullable: true })
  completion_pct: string | null

  @Column('numeric', { precision: 10, scale: 3, nullable: true })
  media_duration: string | null

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date
}
