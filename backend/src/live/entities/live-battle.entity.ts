import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, Index, ManyToOne, JoinColumn } from 'typeorm'
import { LiveSession } from './live-session.entity'

@Entity('live_battles')
@Index(['live_session_id', 'status'])
export class LiveBattle {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('uuid', { default: () => 'gen_random_uuid()', unique: true })
  public_id: string

  @Column('bigint', { name: 'live_session_id' })
  live_session_id: number

  @ManyToOne(() => LiveSession, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'live_session_id' })
  session: LiveSession

  /** Cross-room pairing: challenger's LIVE session (defaults to live_session_id for legacy same-room rows). */
  @Column('bigint', { name: 'challenger_session_id' })
  challenger_session_id: number

  @ManyToOne(() => LiveSession, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'challenger_session_id' })
  challengerSession: LiveSession

  /** Cross-room pairing: opponent's LIVE session (defaults to live_session_id for legacy same-room rows). */
  @Column('bigint', { name: 'opponent_session_id' })
  opponent_session_id: number

  @ManyToOne(() => LiveSession, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'opponent_session_id' })
  opponentSession: LiveSession

  @Column('bigint', { name: 'invited_by_user_id', nullable: true })
  invited_by_user_id: number | null

  @Column('timestamptz', { name: 'invite_expires_at', nullable: true })
  invite_expires_at: Date | null

  @Column('timestamptz', { name: 'started_at', nullable: true })
  started_at: Date | null

  @Column('timestamptz', { name: 'ended_at', nullable: true })
  ended_at: Date | null

  @Column('varchar', { length: 30, name: 'ended_reason', nullable: true })
  ended_reason: string | null

  /** Monotonic version for client-side event ordering / gap detection. */
  @Column('int', { default: 0 })
  version: number

  @Column('bigint', { name: 'side_a_user_id' })
  side_a_user_id: number

  @Column('bigint', { name: 'side_b_user_id' })
  side_b_user_id: number

  @Column('bigint', { name: 'side_a_score', default: 0 })
  side_a_score: number

  @Column('bigint', { name: 'side_b_score', default: 0 })
  side_b_score: number

  @Column('varchar', { length: 20, default: "'pending'" })
  status: 'pending' | 'active' | 'ended' | 'cancelled'

  @Column('int', { name: 'duration_seconds', default: 300 })
  duration_seconds: number

  @Column('timestamptz', { name: 'ends_at', nullable: true })
  ends_at: Date | null

  @Column('varchar', { length: 1, name: 'winner_side', nullable: true })
  winner_side: 'a' | 'b' | null

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  created_at: Date

  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
  updated_at: Date
}
