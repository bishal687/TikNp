import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm'
import { Wallet } from './wallet.entity'
import { PaymentOrder } from './payment-order.entity'

@Entity('wallet_ledger')
@Index(['wallet_id', 'created_at'])
@Index(['payment_order_id'])
export class WalletLedger {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('uuid', { default: () => 'gen_random_uuid()', unique: true, nullable: false })
  public_id: string

  @Column('bigint')
  wallet_id: number

  @ManyToOne(() => Wallet)
  @JoinColumn({ name: 'wallet_id' })
  wallet: Wallet

  @Column('varchar', { length: 30 })
  transaction_type: string

  @Column('varchar', { length: 10 })
  direction: string

  @Column('bigint')
  coin_amount: number

  @Column('bigint', { nullable: true })
  gross_amount_npr: number | null

  @Column('bigint', { nullable: true })
  fee_amount_npr: number | null

  @Column('bigint', { nullable: true })
  net_amount_npr: number | null

  @Column('bigint', { nullable: true })
  payment_order_id: number | null

  @ManyToOne(() => PaymentOrder, { nullable: true })
  @JoinColumn({ name: 'payment_order_id' })
  payment_order: PaymentOrder | null

  @Column('varchar', { length: 40, nullable: true })
  provider_reference: string | null

  @Column('varchar', { length: 40, nullable: true })
  idempotency_key: string | null

  @Column('varchar', { length: 20, default: () => "'completed'" })
  status: string

  @Column('text', { nullable: true })
  description: string | null

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date
}
