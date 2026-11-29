import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm'
import { User } from '../../users/entities/user.entity'

export type WithdrawalStatus = 'REQUESTED' | 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED' | 'PROCESSING' | 'PAID' | 'FAILED' | 'CANCELLED'

@Entity('withdrawal_requests')
@Index(['creator_id', 'created_at'])
@Index(['status'])
export class WithdrawalRequest {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('uuid', { default: () => 'gen_random_uuid()', unique: true, nullable: false })
  public_id: string

  @Column('bigint')
  creator_id: number

  @ManyToOne(() => User)
  @JoinColumn({ name: 'creator_id' })
  creator: User

  @Column('bigint')
  amount_minor: number

  @Column('varchar', { length: 10, default: () => "'NPR'" })
  currency: string

  @Column('varchar', { length: 20 })
  method: string

  @Column('bigint', { nullable: true })
  payout_method_id: number | null

  @Column('varchar', { length: 20, default: () => "'REQUESTED'" })
  status: WithdrawalStatus

  @Column('varchar', { length: 80, nullable: true })
  idempotency_key: string | null

  @Column('text', { nullable: true })
  review_reason: string | null

  @Column('bigint', { nullable: true })
  reviewer_id: number | null

  @Column('timestamptz', { nullable: true })
  reviewed_at: Date | null

  @Column('varchar', { length: 120, nullable: true })
  provider_reference: string | null

  @Column('jsonb', { nullable: true })
  metadata: Record<string, any> | null

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date
}
