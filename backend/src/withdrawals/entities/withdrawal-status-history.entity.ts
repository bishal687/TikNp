import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm'
import { WithdrawalRequest } from './withdrawal-request.entity'
import { User } from '../../users/entities/user.entity'

@Entity('withdrawal_status_history')
@Index(['withdrawal_id', 'created_at'])
export class WithdrawalStatusHistory {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('bigint')
  withdrawal_id: number

  @ManyToOne(() => WithdrawalRequest, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'withdrawal_id' })
  withdrawal: WithdrawalRequest

  @Column('varchar', { length: 20 })
  from_status: string

  @Column('varchar', { length: 20 })
  to_status: string

  @Column('bigint', { nullable: true })
  actor_id: number | null

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'actor_id' })
  actor: User | null

  @Column('text', { nullable: true })
  reason: string | null

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date
}
