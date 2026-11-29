import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm'
import { User } from '../../users/entities/user.entity'

@Entity('creator_earnings_sources')
@Index(['creator_id'])
@Index(['source_reference'], { unique: true })
export class CreatorEarningsSource {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('uuid', { default: () => 'gen_random_uuid()', unique: true, nullable: false })
  public_id: string

  @Column('bigint')
  creator_id: number

  @ManyToOne(() => User)
  @JoinColumn({ name: 'creator_id' })
  creator: User

  @Column('varchar', { length: 30 })
  source_type: string

  @Column('varchar', { length: 120 })
  source_reference: string

  @Column('bigint', { nullable: true })
  live_session_id: number | null

  @Column('bigint', { nullable: true })
  gift_id: number | null

  @Column('bigint')
  gift_coins: number

  @Column('timestamptz')
  source_timestamp: Date

  @Column('boolean', { default: false })
  processed: boolean

  @Column('jsonb', { nullable: true })
  metadata: Record<string, any> | null

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date
}
