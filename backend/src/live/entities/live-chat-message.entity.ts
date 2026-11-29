import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, Index, ManyToOne, JoinColumn } from 'typeorm'
import { LiveSession } from './live-session.entity'
import { User } from '../../users/entities/user.entity'

@Entity('live_chat_messages')
@Index(['session_id', 'created_at'])
export class LiveChatMessage {
  @PrimaryGeneratedColumn('identity')
  id: string

  @Column('uuid', { default: () => 'gen_random_uuid()', unique: true })
  public_id: string

  @Column('bigint')
  session_id: string

  @ManyToOne(() => LiveSession)
  @JoinColumn({ name: 'session_id' })
  session: LiveSession

  @Column('bigint')
  user_id: string

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: User

  @Column('text')
  content: string

  @Column('varchar', { length: 20, default: 'text' })
  type: string

  @Column('varchar', { length: 20, default: 'visible' })
  status: string

  @Column('jsonb', { nullable: true })
  metadata: Record<string, any> | null

  @Column('timestamptz', { nullable: true })
  pinned_at: Date | null

  @Column('bigint', { nullable: true })
  pinned_by_user_id: string | null

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date
}
