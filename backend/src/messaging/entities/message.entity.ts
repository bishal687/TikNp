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
import { Conversation } from './conversation.entity'
import { Post } from '../../posts/entities/post.entity'

@Entity('messages')
@Index(['conversation_id', 'created_at'])
@Index(['sender_id'])
@Index(['conversation_id', 'id'])
export class Message {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('uuid', {
    default: () => 'gen_random_uuid()',
    unique: true,
    nullable: false,
  })
  public_id: string

  @Column('bigint')
  conversation_id: number

  @ManyToOne(() => Conversation)
  @JoinColumn({ name: 'conversation_id' })
  conversation: Conversation

  @Column('bigint')
  sender_id: number

  @ManyToOne(() => User)
  @JoinColumn({ name: 'sender_id' })
  sender: User

  @Column('varchar', { length: 20 })
  type: string

  @Column('text', { nullable: true })
  content: string | null

  @Column('bigint', { nullable: true })
  shared_post_id: number | null

  @ManyToOne(() => Post, { nullable: true })
  @JoinColumn({ name: 'shared_post_id' })
  shared_post: Post | null

  @Column('uuid', { nullable: true })
  client_message_id: string | null

  @Column('varchar', { length: 10, default: () => "'SENT'" })
  delivery_status: string

  @Column('varchar', { length: 20, default: () => "'active'" })
  status: string

  @Column('timestamptz', { nullable: true })
  edited_at: Date | null

  @Column('timestamptz', { nullable: true })
  unsent_at: Date | null

  @Column('timestamptz', { nullable: true })
  delivered_at: Date | null

  @Column('timestamptz', { nullable: true })
  read_at: Date | null

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date

  @DeleteDateColumn({ type: 'timestamptz', nullable: true })
  deleted_at: Date | null
}
