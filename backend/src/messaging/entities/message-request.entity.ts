import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, Index, ManyToOne, JoinColumn } from 'typeorm'
import { Conversation } from './conversation.entity'
import { User } from '../../users/entities/user.entity'
import { Message } from './message.entity'

@Entity('message_requests')
@Index(['recipient_id', 'status', 'created_at'])
export class MessageRequest {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('uuid', { unique: true, default: () => 'gen_random_uuid()' })
  public_id: string

  @Column('bigint')
  conversation_id: number

  @ManyToOne(() => Conversation, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'conversation_id' })
  conversation: Conversation

  @Column('bigint')
  sender_id: number

  @ManyToOne(() => User)
  @JoinColumn({ name: 'sender_id' })
  sender: User

  @Column('bigint')
  recipient_id: number

  @ManyToOne(() => User)
  @JoinColumn({ name: 'recipient_id' })
  recipient: User

  @Column('varchar', { length: 20, default: () => "'pending'" })
  status: string

  @Column('bigint', { nullable: true })
  first_message_id: number | null

  @ManyToOne(() => Message, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'first_message_id' })
  first_message: Message | null

  @Column('timestamptz', { nullable: true })
  decided_at: Date | null

  @Column('timestamptz', { default: () => "now() + interval '30 days'" })
  expires_at: Date

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date
}