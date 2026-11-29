import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, Index } from 'typeorm'

@Entity('live_reports')
@Index(['session_id', 'status'])
export class LiveReport {
  @PrimaryGeneratedColumn('identity')
  id: string

  @Column('uuid', { default: () => 'gen_random_uuid()', unique: true })
  public_id: string

  @Column('bigint', { name: 'session_id' })
  session_id: string

  @Column('bigint', { name: 'reporter_id' })
  reporter_id: string

  @Column('bigint', { name: 'target_user_id', nullable: true })
  target_user_id: string | null

  @Column('bigint', { name: 'chat_message_id', nullable: true })
  chat_message_id: string | null

  @Column('varchar', { length: 30 })
  category: string

  @Column('text', { nullable: true })
  description: string | null

  @Column('varchar', { length: 20, default: 'OPEN' })
  status: string

  @Column('bigint', { name: 'assigned_moderator_id', nullable: true })
  assigned_moderator_id: string | null

  @Column('text', { nullable: true })
  resolution_reason: string | null

  @Column('timestamptz', { nullable: true })
  resolved_at: Date | null

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date
}
