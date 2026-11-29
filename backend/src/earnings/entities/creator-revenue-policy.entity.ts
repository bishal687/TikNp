import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, Index } from 'typeorm'

@Entity('creator_revenue_policies')
@Index(['version'], { unique: true })
export class CreatorRevenuePolicy {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('uuid', { default: () => 'gen_random_uuid()', unique: true, nullable: false })
  public_id: string

  @Column('int', { unique: true })
  version: number

  @Column('numeric', { precision: 5, scale: 2 })
  revenue_share_percent: number

  @Column('timestamptz')
  effective_from: Date

  @Column('bigint', { nullable: true })
  approved_by: number | null

  @Column('timestamptz', { nullable: true })
  approved_at: Date | null

  @Column('varchar', { length: 20, default: () => "'pending'" })
  status: string

  @Column('text', { nullable: true })
  notes: string | null

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date
}
