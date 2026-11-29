import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm'

@Entity('coin_packages')
@Index(['is_active'])
export class CoinPackage {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('uuid', { default: () => 'gen_random_uuid()', unique: true, nullable: false })
  public_id: string

  @Column('varchar', { length: 80 })
  name: string

  @Column('bigint')
  coins: number

  @Column('bigint', { default: 0 })
  bonus_coins: number

  @Column('bigint')
  price_npr: number

  @Column('text', { nullable: true })
  description: string | null

  @Column('boolean', { default: true })
  is_active: boolean

  @Column('int', { default: 0 })
  sort_order: number

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date
}
