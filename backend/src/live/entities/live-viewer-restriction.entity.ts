import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, Index } from 'typeorm'

@Entity('live_viewer_restrictions')
@Index(['session_id', 'user_id', 'restriction_type'])
export class LiveViewerRestriction {
  @PrimaryGeneratedColumn('identity')
  id: string

  @Column('bigint', { name: 'session_id' })
  session_id: string

  @Column('bigint', { name: 'user_id' })
  user_id: string

  @Column('varchar', { length: 20 })
  restriction_type: 'muted' | 'banned'

  @Column('timestamptz', { nullable: true })
  expires_at: Date | null

  @Column('boolean', { default: true })
  is_active: boolean

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date
}
