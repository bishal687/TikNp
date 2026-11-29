import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm'
import { Post } from './post.entity'

@Entity('post_media')
@Index(['post_id'])
@Index(['post_id', 'display_order'], { unique: true })
export class PostMedia {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('uuid', {
    default: () => 'gen_random_uuid()',
    unique: true,
    nullable: false,
  })
  public_id: string

  @Column('bigint')
  post_id: number

  @ManyToOne(() => Post)
  @JoinColumn({ name: 'post_id' })
  post: Post

  @Column('varchar', { length: 20 })
  media_type: string

  @Column('varchar', { length: 50 })
  storage_disk: string

  @Column('text')
  storage_key: string

  @Column('text', { nullable: true })
  thumbnail_key: string | null

  @Column('varchar', { length: 120 })
  mime_type: string

  @Column('bigint')
  file_size_bytes: number

  @Column('numeric', { precision: 10, scale: 3, nullable: true })
  duration_seconds: string | null

  @Column('integer', { nullable: true })
  width: number | null

  @Column('integer', { nullable: true })
  height: number | null

  @Column('smallint')
  display_order: number

  @Column('varchar', { length: 20, default: () => "'pending'" })
  processing_status: string

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date
}
