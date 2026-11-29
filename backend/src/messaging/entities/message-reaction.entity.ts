import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, Index, ManyToOne, JoinColumn } from 'typeorm'
import { Message } from './message.entity'
import { User } from '../../users/entities/user.entity'

@Entity('message_reactions')
@Index(['message_id', 'user_id'], { unique: true })
export class MessageReaction {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('bigint')
  message_id: number

  @ManyToOne(() => Message, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'message_id' })
  message: Message

  @Column('bigint')
  user_id: number

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: User

  @Column('varchar', { length: 32 })
  reaction: string

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date
}