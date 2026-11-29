import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, Index, ManyToOne, JoinColumn } from 'typeorm'
import { Conversation } from './conversation.entity'
import { User } from '../../users/entities/user.entity'

@Entity('conversation_user_settings')
@Index(['conversation_id', 'user_id'], { unique: true })
export class ConversationUserSettings {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('bigint')
  conversation_id: number

  @ManyToOne(() => Conversation, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'conversation_id' })
  conversation: Conversation

  @Column('bigint')
  user_id: number

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: User

  @Column('timestamptz', { nullable: true })
  pinned_at: Date | null

  @Column('timestamptz', { nullable: true })
  muted_until: Date | null

  @Column('timestamptz', { nullable: true })
  archived_at: Date | null

  @Column('timestamptz', { nullable: true })
  deleted_at: Date | null

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date
}