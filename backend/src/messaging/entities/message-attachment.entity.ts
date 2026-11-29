import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm'
import { Message } from './message.entity'

@Entity('message_attachments')
@Index(['message_id'])
@Index(['storage_key'], { unique: true })
@Index(['source_storage_key'], { unique: true, where: 'source_storage_key IS NOT NULL' })
export class MessageAttachment {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('uuid', {
    default: () => 'gen_random_uuid()',
    unique: true,
    nullable: false,
  })
  public_id: string

  @Column('bigint')
  message_id: number

  @ManyToOne(() => Message, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'message_id' })
  message: Message

  @Column('varchar', { length: 20 })
  media_type: string

  @Column('text')
  storage_key: string

  @Column('text', { nullable: true })
  source_storage_key: string | null

  @Column('varchar', { length: 120, nullable: true })
  mime_type: string | null

  @Column('bigint', { nullable: true })
  file_size_bytes: number | null

  @Column('int', { nullable: true })
  width: number | null

  @Column('int', { nullable: true })
  height: number | null

  @Column('numeric', { precision: 10, scale: 2, nullable: true })
  duration_seconds: string | null

  @Column('text', { nullable: true })
  thumbnail_key: string | null

  @Column('int', { default: 0 })
  display_order: number

  @Column('varchar', { length: 20, default: () => "'pending'" })
  processing_status: string

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date
}
