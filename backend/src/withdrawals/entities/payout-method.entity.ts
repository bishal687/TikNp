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

@Entity('payout_methods')
@Index(['creator_id'])
export class PayoutMethod {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('uuid', { default: () => 'gen_random_uuid()', unique: true, nullable: false })
  public_id: string

  @Column('bigint')
  creator_id: number

  @ManyToOne(() => User)
  @JoinColumn({ name: 'creator_id' })
  creator: User

  @Column('varchar', { length: 20 })
  method: string

  @Column('varchar', { length: 120 })
  account_identifier: string

  @Column('varchar', { length: 120, nullable: true })
  account_name: string | null

  @Column('boolean', { default: true })
  is_verified: boolean

  @Column('boolean', { default: true })
  is_active: boolean

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date
}
