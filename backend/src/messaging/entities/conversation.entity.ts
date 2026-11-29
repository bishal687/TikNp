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
import { User } from '../../users/entities/user.entity'

export const MESSAGE_TYPES = [
  'TEXT',
  'IMAGE',
  'VIDEO',
  'SHARED_POST',
  'SHARED_VIDEO',
] as const

export type MessageType = (typeof MESSAGE_TYPES)[number]

export type DeliveryStatus = 'SENT' | 'DELIVERED' | 'READ'

@Entity('conversations')
@Index(['participant_one_id', 'participant_two_id'], { unique: true })
@Index(['participant_one_id'])
@Index(['participant_two_id'])
@Index(['last_message_at'])
export class Conversation {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('uuid', {
    default: () => 'gen_random_uuid()',
    unique: true,
    nullable: false,
  })
  public_id: string

  @Column('bigint')
  participant_one_id: number

  @ManyToOne(() => User)
  @JoinColumn({ name: 'participant_one_id' })
  participant_one: User

  @Column('bigint')
  participant_two_id: number

  @ManyToOne(() => User)
  @JoinColumn({ name: 'participant_two_id' })
  participant_two: User

  @Column('bigint', { nullable: true })
  last_message_id: number | null

  @Column('timestamptz', { nullable: true })
  last_message_at: Date | null

  @Column('varchar', { length: 20, default: () => "'active'" })
  status: string

  @Column('boolean', { default: false })
  archived_by_one: boolean

  @Column('boolean', { default: false })
  archived_by_two: boolean

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date
}
