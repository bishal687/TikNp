import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm'
import { Story } from './story.entity'
import { User } from '../../users/entities/user.entity'

@Entity('story_views')
@Index(['story_id', 'user_id'], { unique: true })
export class StoryView {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('bigint')
  story_id: number

  @ManyToOne(() => Story, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'story_id' })
  story: Story

  @Column('bigint')
  user_id: number

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User

  @CreateDateColumn({ type: 'timestamptz' })
  viewed_at: Date
}
