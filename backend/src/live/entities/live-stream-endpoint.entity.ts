import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, Index, ManyToOne, JoinColumn } from 'typeorm'
import { LiveSession } from './live-session.entity'
import { LiveStreamNode } from './live-stream-node.entity'
import { LiveEndpointType } from '../enums/live.enums'

@Entity('live_stream_endpoints')
@Index(['session_id', 'type', 'is_active'])
export class LiveStreamEndpoint {
  @PrimaryGeneratedColumn('identity')
  id: string

  @Column('uuid', { default: () => 'gen_random_uuid()', unique: true })
  public_id: string

  @Column('bigint')
  session_id: string

  @ManyToOne(() => LiveSession)
  @JoinColumn({ name: 'session_id' })
  session: LiveSession

  @Column('bigint', { nullable: true })
  node_id: string | null

  @ManyToOne(() => LiveStreamNode)
  @JoinColumn({ name: 'node_id' })
  node: LiveStreamNode | null

  @Column('varchar', { length: 40 })
  type: string

  @Column('varchar', { length: 500, nullable: true })
  url_ref: string | null

  @Column('jsonb', { nullable: true })
  protocol_details: Record<string, any> | null

  @Column('timestamptz', { nullable: true })
  expires_at: Date | null

  @Column('boolean', { default: true })
  is_active: boolean

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date
}
