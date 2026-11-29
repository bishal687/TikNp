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

export enum NotificationType {
  FOLLOW = 'follow',
  FOLLOW_REQUEST = 'follow_request',
  FOLLOW_ACCEPTED = 'follow_accepted',
  LIKE = 'like',
  COMMENT = 'comment',
  COMMENT_REPLY = 'comment_reply',
  MENTION = 'mention',
  LIVE_STARTED = 'live_started',
}

export type NotificationTargetType = 'post' | 'comment' | 'follow' | 'live' | null

@Entity('notifications')
@Index(['recipient_id', 'read', 'created_at'])
@Index(['recipient_id', 'created_at'])
@Index(['actor_id'])
@Index(['post_id'])
@Index(['comment_id'])
export class Notification {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('uuid', {
    default: () => 'gen_random_uuid()',
    unique: true,
    nullable: false,
  })
  public_id: string

  @Column('bigint')
  recipient_id: number

  @ManyToOne(() => User)
  @JoinColumn({ name: 'recipient_id' })
  recipient: User

  @Column('bigint', { nullable: true })
  actor_id: number | null

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'actor_id' })
  actor: User | null

  @Column('varchar', { length: 30 })
  type: NotificationType

  @Column('varchar', { length: 20, nullable: true })
  target_type: NotificationTargetType

  @Column('bigint', { nullable: true })
  target_id: number | null

  @Column('bigint', { nullable: true })
  post_id: number | null

  @Column('bigint', { nullable: true })
  comment_id: number | null

  @Column('bigint', { nullable: true })
  follow_id: number | null

  @Column('bigint', { nullable: true })
  live_session_id: number | null

  @Column('boolean', { default: false })
  read: boolean

  @Column('jsonb', { nullable: true })
  metadata: Record<string, any> | null

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date
}
