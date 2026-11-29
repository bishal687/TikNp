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

@Entity('reports')
@Index(['reporter_id', 'post_id'], { unique: true })
@Index(['post_id'])
@Index(['status'])
export class Report {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('bigint')
  reporter_id: number

  @ManyToOne(() => User)
  @JoinColumn({ name: 'reporter_id' })
  reporter: User

  @Column('bigint')
  post_id: number

  @ManyToOne(() => Post)
  @JoinColumn({ name: 'post_id' })
  post: Post

  @Column('varchar', { length: 100 })
  reason: string

  @Column('varchar', { length: 20, default: () => "'pending'" })
  status: string

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date
}
