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
import { Wallet } from './wallet.entity'
import { CoinPackage } from './coin-package.entity'

@Entity('payment_orders')
@Index(['user_id'])
@Index(['idempotency_key'], { unique: true })
@Index(['provider_reference'], { unique: true, where: 'provider_reference IS NOT NULL' })
export class PaymentOrder {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('uuid', { default: () => 'gen_random_uuid()', unique: true, nullable: false })
  public_id: string

  @Column('bigint')
  user_id: number

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: User

  @Column('bigint')
  wallet_id: number

  @ManyToOne(() => Wallet)
  @JoinColumn({ name: 'wallet_id' })
  wallet: Wallet

  @Column('bigint')
  package_id: number

  @ManyToOne(() => CoinPackage)
  @JoinColumn({ name: 'package_id' })
  package: CoinPackage

  @Column('varchar', { length: 20 })
  provider: string

  @Column('varchar', { length: 20, default: () => "'CREATED'" })
  status: string

  @Column('bigint')
  amount_npr: number

  @Column('bigint', { default: 0 })
  fee_npr: number

  @Column('bigint')
  net_npr: number

  @Column('bigint')
  coins_to_grant: number

  @Column('varchar', { length: 80 })
  idempotency_key: string

  @Column('varchar', { length: 120, nullable: true })
  provider_reference: string | null

  @Column('varchar', { length: 120, nullable: true })
  provider_transaction_id: string | null

  @Column('text', { nullable: true })
  redirect_url: string | null

  @Column('timestamptz', { nullable: true })
  verified_at: Date | null

  @Column('jsonb', { nullable: true })
  metadata: Record<string, any> | null

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date
}
