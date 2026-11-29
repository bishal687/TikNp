import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, Index, ManyToOne, JoinColumn } from 'typeorm'
import { LiveSession } from './live-session.entity'
import { LiveStreamNode } from './live-stream-node.entity'
import { LiveAssignmentRole, LiveAssignmentStatus } from '../enums/live.enums'

@Entity('live_stream_assignments')
@Index(['session_id', 'status'])
@Index(['node_id', 'status'])
export class LiveStreamAssignment {
  @PrimaryGeneratedColumn('identity')
  id: string

  @Column('uuid', { default: () => 'gen_random_uuid()', unique: true })
  public_id: string

  @Column('bigint')
  session_id: string

  @ManyToOne(() => LiveSession)
  @JoinColumn({ name: 'session_id' })
  session: LiveSession

  @Column('bigint')
  node_id: string

  @ManyToOne(() => LiveStreamNode)
  @JoinColumn({ name: 'node_id' })
  node: LiveStreamNode

  @Column('varchar', { length: 30, default: LiveAssignmentRole.INGEST_ORIGIN })
  role: string

  @Column('varchar', { length: 20, default: LiveAssignmentStatus.ACTIVE })
  status: string

  @Column('timestamptz', { default: () => 'now()' })
  assigned_at: Date

  @Column('timestamptz', { nullable: true })
  released_at: Date | null

  @Column('text', { nullable: true })
  reason: string | null

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date
}
