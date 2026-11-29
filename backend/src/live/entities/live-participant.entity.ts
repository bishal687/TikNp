import {
  Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, Index, ManyToOne, JoinColumn, VersionColumn,
} from 'typeorm'
import { User } from '../../users/entities/user.entity'

@Entity('live_participants')
@Index(['live_session_id', 'state'])
@Index(['user_id', 'live_session_id'])
export class LiveParticipant {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('uuid', { default: () => 'gen_random_uuid()', unique: true })
  public_id: string

  @Column('bigint', { name: 'live_session_id' })
  live_session_id: number

  @Column('bigint', { name: 'user_id' })
  user_id: number

  @Column('varchar', { length: 20, default: "'guest'" })
  role: string

  @Column('jsonb', { nullable: true })
  media_state: Record<string, any> | null

  @Column('varchar', { length: 20, default: "'active'" })
  state: string

  @Column('timestamptz', { nullable: true })
  joined_at: Date | null

  @Column('timestamptz', { nullable: true })
  left_at: Date | null

  @Column('timestamptz', { nullable: true })
  sfu_identity_at: Date | null

  @Column('varchar', { length: 64, nullable: true })
  media_token_hash: string | null

  @Column('timestamptz', { nullable: true })
  media_token_expires_at: Date | null

  @Column('timestamptz', { nullable: true })
  media_token_revoked_at: Date | null

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date

  @VersionColumn()
  version: number

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: User
}
