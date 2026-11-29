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

@Entity('shares')
@Index(['post_id'])
@Index(['user_id'])
export class Share {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('bigint', { nullable: true })
  user_id: number | null

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'user_id' })
  user: User | null

  @Column('bigint')
  post_id: number

  @ManyToOne(() => Post)
  @JoinColumn({ name: 'post_id' })
  post: Post

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date
}
