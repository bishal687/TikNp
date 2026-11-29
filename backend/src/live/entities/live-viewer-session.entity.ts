import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, Index, ManyToOne, JoinColumn } from 'typeorm'
import { LiveSession } from './live-session.entity'
import { LiveStreamNode } from './live-stream-node.entity'
import { User } from '../../users/entities/user.entity'
import { LiveViewerState } from '../enums/live.enums'

@Entity('live_viewer_sessions')
@Index(['live_session_id', 'state', 'last_seen_at'])
@Index(['user_id', 'live_session_id'])
export class LiveViewerSession {
  @PrimaryGeneratedColumn('identity')
  id: string

  @Column('uuid', { default: () => 'gen_random_uuid()', unique: true })
  public_id: string

  @Column('bigint')
  live_session_id: string

  @ManyToOne(() => LiveSession)
  @JoinColumn({ name: 'live_session_id' })
  session: LiveSession

  @Column('bigint', { nullable: true })
  user_id: string | null

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: User | null

  @Column('timestamptz', { nullable: true })
  joined_at: Date | null

  @Column('timestamptz', { nullable: true })
  left_at: Date | null

  @Column('timestamptz', { nullable: true })
  last_seen_at: Date | null

  @Column('varchar', { length: 20, nullable: true })
  playback_mode: string | null

  @Column('bigint', { nullable: true })
  node_id: string | null

  @ManyToOne(() => LiveStreamNode)
  @JoinColumn({ name: 'node_id' })
  node: LiveStreamNode | null

  @Column('jsonb', { nullable: true })
  client_meta: Record<string, any> | null

  @Column('varchar', { length: 20, default: LiveViewerState.ACTIVE })
  state: string

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date
}
