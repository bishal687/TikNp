import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, Index } from 'typeorm'

@Entity('live_moderation_actions')
@Index(['session_id', 'created_at'])
export class LiveModerationAction {
  @PrimaryGeneratedColumn('identity')
  id: string

  @Column('uuid', { default: () => 'gen_random_uuid()', unique: true })
  public_id: string

  @Column('bigint', { name: 'session_id' })
  session_id: string

  @Column('bigint', { name: 'actor_id' })
  actor_id: string

  @Column('bigint', { name: 'target_user_id', nullable: true })
  target_user_id: string | null

  @Column('bigint', { name: 'chat_message_id', nullable: true })
  chat_message_id: string | null

  @Column('varchar', { length: 30 })
  action_type: string

  @Column('text', { nullable: true })
  reason: string | null

  @Column('int', { nullable: true })
  duration_seconds: number | null

  @Column('jsonb', { nullable: true })
  metadata: Record<string, any> | null

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date
}
