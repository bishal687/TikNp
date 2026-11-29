import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, Index, ManyToOne, JoinColumn } from 'typeorm'
import { LiveBattle } from './live-battle.entity'

/**
 * Durable gift→battle score attribution.
 * UNIQUE(gift_send_public_id) guarantees a successful gift transaction
 * can contribute to battle scoring at most once, enforced by the database.
 */
@Entity('live_battle_gift_credits')
@Index(['battle_id'])
export class LiveBattleGiftCredit {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('bigint', { name: 'battle_id' })
  battle_id: number

  @ManyToOne(() => LiveBattle, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'battle_id' })
  battle: LiveBattle

  @Column('varchar', { length: 64, name: 'gift_send_public_id' })
  gift_send_public_id: string

  @Column('bigint', { name: 'session_id' })
  session_id: number

  @Column('varchar', { length: 1 })
  side: 'a' | 'b'

  @Column('bigint')
  coins: number

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  created_at: Date
}
