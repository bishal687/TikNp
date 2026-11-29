import {
  Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, Index,
} from 'typeorm'

@Entity('live_stream_nodes')
@Index(['status', 'region', 'role'])
export class LiveStreamNode {
  @PrimaryGeneratedColumn('identity')
  id: string

  @Column('uuid', { default: () => 'gen_random_uuid()', unique: true })
  public_id: string

  @Column('varchar', { length: 120 })
  name: string

  @Column('varchar', { length: 60, nullable: true })
  region: string | null

  @Column('varchar', { length: 60, nullable: true })
  provider: string | null

  @Column('varchar', { length: 30, default: 'mixed' })
  role: string

  @Column('varchar', { length: 255, nullable: true })
  base_url_internal: string | null

  @Column('jsonb', { nullable: true })
  public_urls: Record<string, any> | null

  @Column('jsonb', { nullable: true })
  capabilities: Record<string, any> | null

  @Column('varchar', { length: 30, default: 'PROVISIONING' })
  status: string

  @Column('jsonb', { nullable: true })
  capacity: Record<string, any> | null

  @Column('timestamptz', { nullable: true })
  last_heartbeat_at: Date | null

  @Column('varchar', { length: 60, nullable: true })
  version: string | null

  @Column('varchar', { length: 120, nullable: true })
  config_hash: string | null

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date
}
