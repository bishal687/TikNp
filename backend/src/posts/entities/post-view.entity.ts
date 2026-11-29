import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm'
import { User } from '../../users/entities/user.entity'
import { Post } from './post.entity'

@Entity('post_views')
@Index(['post_id'])
@Index(['user_id'])
@Index(['session_id'])
export class PostView {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('bigint')
  post_id: number

  @ManyToOne(() => Post)
  @JoinColumn({ name: 'post_id' })
  post: Post

  @Column('bigint', { nullable: true })
  user_id: number | null

  @Column('uuid', { nullable: true })
  session_id: string | null

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'user_id' })
  user: User | null

  @CreateDateColumn({ type: 'timestamptz' })
  viewed_at: Date

  @Column('numeric', { precision: 10, scale: 3, nullable: true })
  watch_duration_seconds: string | null

  @Column('numeric', { precision: 5, scale: 2, nullable: true })
  completion_percentage: string | null
}
