import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, Index } from 'typeorm'

@Entity('live_session_analytics')
@Index(['session_id', 'bucket_start', 'bucket_granularity'], { unique: true })
export class LiveSessionAnalytics {
  @PrimaryGeneratedColumn('identity')
  id: string

  @Column('bigint')
  session_id: string

  @Column('timestamptz')
  bucket_start: Date

  @Column('varchar', { length: 20, default: 'minute' })
  bucket_granularity: string

  @Column('int', { default: 0 })
  concurrent_viewers: number

  @Column('int', { default: 0 })
  peak_viewers: number

  @Column('int', { default: 0 })
  joins: number

  @Column('int', { default: 0 })
  leaves: number

  @Column('int', { default: 0 })
  chat_count: number

  @Column('int', { default: 0 })
  gift_count: number

  @Column('bigint', { default: 0 })
  gift_coin_total: string

  @Column('jsonb', { nullable: true })
  error_counts: Record<string, any> | null

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date
}
