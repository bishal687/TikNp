import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm'
import { User } from '../../users/entities/user.entity'
import { Visibility, PostStatus } from '../../common/dto/enums.dto'

@Entity('posts')
@Index(['user_id'])
@Index(['status'])
@Index(['visibility'])
@Index(['published_at'])
export class Post {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('uuid', {
    default: () => 'gen_random_uuid()',
    unique: true,
    nullable: false,
  })
  public_id: string

  @Column('bigint')
  user_id: number

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: User

  @Column('varchar', { length: 4000, nullable: true })
  caption: string | null

  @Column('varchar', { length: 20, default: () => "'public'" })
  visibility: string

  @Column('varchar', { length: 20, default: () => "'draft'" })
  status: string

  @Column('boolean', { default: true })
  comments_enabled: boolean

  @Column('bigint', { default: 0 })
  likes_count: number

  @Column('bigint', { default: 0 })
  comments_count: number

  @Column('bigint', { default: 0 })
  views_count: number

  @Column('timestamptz', { nullable: true })
  published_at: Date | null

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date

  @DeleteDateColumn({ type: 'timestamptz', nullable: true })
  deleted_at: Date | null
}
