import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, Index, ManyToOne, JoinColumn } from 'typeorm'
import { LiveBattle } from './live-battle.entity'

/**
 * Unreleased claim reserving a user and a LIVE session for a battle.
 * Partial unique indexes (user_id / session_id WHERE released_at IS NULL)
 * enforce one-battle-per-creator and one-battle-per-session at the DB level.
 */
@Entity('live_battle_claims')
@Index(['battle_id'])
export class LiveBattleClaim {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('bigint', { name: 'battle_id' })
  battle_id: number

  @ManyToOne(() => LiveBattle, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'battle_id' })
  battle: LiveBattle

  @Column('bigint', { name: 'user_id' })
  user_id: number

  @Column('bigint', { name: 'session_id' })
  session_id: number

  @Column('varchar', { length: 1 })
  side: 'a' | 'b'

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  created_at: Date

  @Column('timestamptz', { name: 'released_at', nullable: true })
  released_at: Date | null
}
