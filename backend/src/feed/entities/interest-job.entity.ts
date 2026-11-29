import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm'

/**
 * Durable outbox for interest-score work. A job row is written in the same
 * request flow as the confirmed interaction; a sweeper processes pending
 * jobs transactionally (score bump + processed mark atomic). Survives
 * restarts; duplicate delivery is impossible via deterministic job_key.
 */
@Entity('interest_jobs')
@Index(['status', 'created_at'])
@Index(['job_key'], { unique: true })
export class InterestJob {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('varchar', { length: 64, unique: true })
  job_key: string

  @Column('bigint')
  user_id: number

  @Column('varchar', { length: 20 })
  signal: string // like|share|save|comment|followCreator|complete|replay|skip|not_interested

  @Column('bigint', { nullable: true })
  post_id: number | null

  @Column('bigint', { nullable: true })
  creator_id: number | null

  @Column('numeric', { precision: 10, scale: 4, nullable: true })
  weight: string | null

  @Column('varchar', { length: 20, default: 'pending' })
  status: 'pending' | 'processed' | 'failed'

  @Column('integer', { default: 0 })
  attempts: number

  @Column('text', { nullable: true })
  last_error: string | null

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date

  @Column('timestamptz', { nullable: true })
  processed_at: Date | null
}
