import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, Index, ManyToOne, JoinColumn } from 'typeorm'
import { LiveSession } from './live-session.entity'
import { User } from '../../users/entities/user.entity'
import { GiftSend } from '../../gifts/entities/gift-send.entity'

@Entity('live_gift_goals')
@Index(['live_session_id', 'status'])
export class LiveGiftGoal {
  @PrimaryGeneratedColumn('identity') id: number
  @Column('uuid', { default: () => 'gen_random_uuid()', unique: true, nullable: false }) public_id: string
  @Column('bigint', { name: 'live_session_id' }) live_session_id: number
  @ManyToOne(() => LiveSession) @JoinColumn({ name: 'live_session_id' }) session: LiveSession
  @Column('bigint', { name: 'creator_id' }) creator_id: number
  @ManyToOne(() => User) @JoinColumn({ name: 'creator_id' }) creator: User
  @Column('varchar', { length: 20 }) goal_type: 'coins' | 'count'
  @Column('bigint') target: number
  @Column('bigint', { default: 0 }) progress: number
  @Column('varchar', { length: 20, default: () => "'active'" }) status: 'active' | 'completed' | 'cancelled' | 'expired'
  @Column('timestamptz', { name: 'expires_at', nullable: true }) expires_at: Date | null
  @Column('timestamptz', { name: 'completed_at', nullable: true }) completed_at: Date | null
  @Column('int', { default: 0 }) version: number
  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' }) created_at: Date
  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' }) updated_at: Date
}

@Entity('live_gift_goal_contributions')
@Index(['goal_id', 'created_at'])
@Index(['gift_send_id'], { unique: true })
export class LiveGiftGoalContribution {
  @PrimaryGeneratedColumn('identity') id: number
  @Column('uuid', { default: () => 'gen_random_uuid()', unique: true, nullable: false }) public_id: string
  @Column('bigint', { name: 'goal_id' }) goal_id: number
  @ManyToOne(() => LiveGiftGoal) @JoinColumn({ name: 'goal_id' }) goal: LiveGiftGoal
  @Column('bigint', { name: 'gift_send_id' }) gift_send_id: number
  @ManyToOne(() => GiftSend) @JoinColumn({ name: 'gift_send_id' }) gift_send: GiftSend
  @Column('bigint') amount: number
  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' }) created_at: Date
}

@Entity('live_goal_outbox')
@Index(['status', 'id'])
export class LiveGoalOutbox {
  @PrimaryGeneratedColumn('identity') id: number
  @Column('uuid', { default: () => 'gen_random_uuid()', unique: true, nullable: false }) public_id: string
  @Column('bigint', { name: 'live_session_id' }) live_session_id: number
  @Column('bigint', { name: 'gift_send_id' }) gift_send_id: number
  @Column('varchar', { length: 20, default: () => "'pending'" }) status: 'pending' | 'processed' | 'failed'
  @Column('int', { default: 0 }) attempts: number
  @Column('text', { name: 'last_error', nullable: true }) last_error: string | null
  @Column('timestamptz', { name: 'processed_at', nullable: true }) processed_at: Date | null
  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' }) created_at: Date
}
