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

@Entity('likes')
@Index(['user_id', 'post_id'], { unique: true })
@Index(['post_id'])
@Index(['user_id'])
export class Like {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('bigint')
  user_id: number

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: User

  @Column('bigint')
  post_id: number

  @ManyToOne(() => Post)
  @JoinColumn({ name: 'post_id' })
  post: Post

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date
}
