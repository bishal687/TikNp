import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, Index } from 'typeorm'

@Entity('admin_audit_logs')
@Index(['actor_id', 'created_at'])
  @Index(['entity_type', 'entity_ref'])
export class AdminAuditLog {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('bigint', { name: 'actor_id' })
  actor_id: number

  @Column('varchar', { length: 60, name: 'action' })
  action: string

  @Column('varchar', { length: 40, name: 'entity_type' })
  entity_type: string

  @Column('varchar', { length: 80, name: 'entity_ref' })
  entity_ref: string

  @Column('jsonb', { nullable: true })
  before: Record<string, any> | null

  @Column('jsonb', { nullable: true })
  after: Record<string, any> | null

  @Column('text', { nullable: true })
  reason: string | null

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  created_at: Date
}
