import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm'
import { Post } from './post.entity'
import { User } from '../../users/entities/user.entity'

@Entity('mentions')
@Index(['post_id', 'mentioned_user_id'], { unique: true })
@Index(['mentioned_user_id'])
@Index(['post_id'])
export class Mention {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('bigint')
  post_id: number

  @ManyToOne(() => Post)
  @JoinColumn({ name: 'post_id' })
  post: Post

  @Column('bigint')
  mentioned_user_id: number

  @ManyToOne(() => User)
  @JoinColumn({ name: 'mentioned_user_id' })
  mentioned_user: User

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date
}
