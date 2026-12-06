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

@Entity('story_replies')
@Index(['story_id', 'created_at'])
export class StoryReply {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('uuid', { default: () => 'gen_random_uuid()', unique: true, nullable: false })
  public_id: string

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

  @Column('varchar', { length: 500 })
  text: string

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date
}
