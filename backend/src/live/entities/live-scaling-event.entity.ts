import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, Index } from 'typeorm'

@Entity('live_scaling_events')
export class LiveScalingEvent {
  @PrimaryGeneratedColumn('identity')
  id: string

  @Column('uuid', { default: () => 'gen_random_uuid()', unique: true })
  public_id: string

  @Column('varchar', { length: 20, default: 'manual' })
  trigger: string

  @Column('varchar', { length: 20, default: 'none' })
  direction: string

  @Column('varchar', { length: 60, nullable: true })
  pool: string | null

  @Column('varchar', { length: 60, nullable: true })
  region: string | null

  @Column('int', { nullable: true })
  from_count: number | null

  @Column('int', { nullable: true })
  to_count: number | null

  @Column('varchar', { length: 30, default: 'planned' })
  status: string

  @Column('text', { nullable: true })
  reason: string | null

  @Column('jsonb', { nullable: true })
  metrics_snapshot: Record<string, any> | null

  @Column('varchar', { length: 120, nullable: true })
  actor: string | null

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date
}
