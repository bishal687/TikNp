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
import { Gift } from './gift.entity'

@Entity('gift_sends')
@Index(['session_id', 'created_at'])
@Index(['sender_id', 'created_at'])
@Index(['idempotency_key'], { unique: true })
export class GiftSend {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('uuid', { default: () => 'gen_random_uuid()', unique: true, nullable: false })
  public_id: string

  @Column('bigint', { nullable: true })
  session_id: number | null

  @Column('bigint', { nullable: true })
  post_id: number | null

  @Column('bigint')
  sender_id: number

  @ManyToOne(() => User)
  @JoinColumn({ name: 'sender_id' })
  sender: User

  @Column('bigint')
  creator_id: number

  @ManyToOne(() => User)
  @JoinColumn({ name: 'creator_id' })
  creator: User

  @Column('bigint')
  gift_id: number

  @ManyToOne(() => Gift)
  @JoinColumn({ name: 'gift_id' })
  gift: Gift

  @Column('bigint')
  coin_amount: number

  @Column('varchar', { length: 64, nullable: true })
  idempotency_key: string | null

  @Column('varchar', { length: 64, nullable: true })
  transaction_reference: string | null

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date
}
