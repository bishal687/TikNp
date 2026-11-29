import {
  Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, Index, ManyToOne, JoinColumn, VersionColumn,
} from 'typeorm'
import { User } from '../../users/entities/user.entity'
import { LiveSessionStatus } from '../enums/live.enums'

@Entity('live_sessions')
@Index(['status'])
@Index(['creator_id'])
@Index(['started_at'])
export class LiveSession {
  @PrimaryGeneratedColumn('identity')
  id: string

  @Column('uuid', { default: () => 'gen_random_uuid()', unique: true })
  public_id: string

  @Column('bigint', { name: 'creator_id' })
  creator_id: string

  @ManyToOne(() => User)
  @JoinColumn({ name: 'creator_id' })
  creator: User

  @Column('varchar', { length: 120 })
  title: string

  @Column('text', { nullable: true })
  description: string | null

  @Column('varchar', { length: 20, default: LiveSessionStatus.CREATED })
  status: string

  @Column('varchar', { length: 120, nullable: true })
  stream_key: string | null

  @Column('varchar', { length: 120, nullable: true })
  stream_path: string | null

  @Column('timestamptz', { nullable: true })
  started_at: Date | null

  @Column('timestamptz', { nullable: true })
  ended_at: Date | null

  @Column('timestamptz', { nullable: true })
  scheduled_at: Date | null

  @Column('int', { default: 0 })
  total_hearts: number

  @Column('int', { default: 0 })
  peak_viewers: number

  @Column('int', { default: 0 })
  total_comments: number

  @Column('int', { default: 0 })
  total_gifts: number

  @Column('text', { nullable: true })
  failure_reason: string | null

  @Column('timestamptz', { nullable: true })
  last_activity_at: Date | null

  @Column('varchar', { length: 128, nullable: true })
  publish_token_hash: string | null

  @Column('timestamptz', { nullable: true })
  publish_token_created_at: Date | null

  @Column('timestamptz', { nullable: true })
  publish_token_expires_at: Date | null

  @Column('timestamptz', { nullable: true })
  publish_token_revoked_at: Date | null

  @Column('varchar', { length: 30, default: 'public', nullable: true })
  visibility: string | null

  @Column('jsonb', { nullable: true })
  config: Record<string, any> | null

  @Column('int', { default: 16 })
  max_video_participants: number

  @Column('varchar', { length: 128, nullable: true })
  sfu_room_id: string | null

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date

  @VersionColumn()
  version: number
}
