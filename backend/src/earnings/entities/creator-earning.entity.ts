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
import { CreatorEarningsSource } from './creator-earnings-source.entity'

@Entity('creator_earnings')
@Index(['creator_id', 'created_at'])
@Index(['source_id'], { unique: true })
export class CreatorEarning {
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
  source_id: number

  @ManyToOne(() => CreatorEarningsSource, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'source_id' })
  source: CreatorEarningsSource

  @Column('varchar', { length: 30 })
  allocation_type: string

  @Column('varchar', { length: 30, default: () => "'pending_policy'" })
  status: string

  @Column('bigint', { default: 0 })
  allocated_coins: number

  @Column('bigint', { nullable: true })
  allocated_npr_minor: number | null

  @Column('varchar', { length: 40, nullable: true })
  policy_version: string | null

  @Column('text', { nullable: true })
  notes: string | null

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date
}
