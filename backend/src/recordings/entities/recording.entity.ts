import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm'
import { User } from '../../users/entities/user.entity'

export interface RecordingHighlight {
  id: string
  atSec: number
  label: string
  createdAt: string
}

@Entity('recordings')
@Index(['creator_id', 'created_at'])
export class Recording {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('uuid', { default: () => 'gen_random_uuid()', unique: true, nullable: false })
  public_id: string

  @Column('bigint')
  creator_id: number

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'creator_id' })
  creator: User

  @Column('varchar', { length: 80, nullable: true })
  room_public_id: string | null

  @Column('varchar', { length: 160 })
  title: string

  @Column('varchar', { length: 80, default: () => "''" })
  game_category: string

  @Column('varchar', { length: 32, default: () => "'browser_camera'" })
  capture_source: string

  @Column('varchar', { length: 100, default: () => "'video/webm'" })
  mime_type: string

  @Column('int', { default: 0 })
  duration_sec: number

  @Column('bigint', { default: 0 })
  size_bytes: string

  @Column('varchar', { length: 255 })
  local_blob_key: string

  @Column('boolean', { default: true })
  verified: boolean

  @Column('int', { default: 7 })
  retention_days: number

  @Column('jsonb', { default: () => "'[]'::jsonb" })
  highlights: RecordingHighlight[]

  @Column('int', { default: 0 })
  clip_start_sec: number

  @Column('int', { default: 0 })
  clip_end_sec: number

  @Column('uuid', { nullable: true })
  published_post_id: string | null

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date
}
