import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, Index, ManyToOne, JoinColumn } from 'typeorm'
import { LiveSession } from './live-session.entity'
import { User } from '../../users/entities/user.entity'

@Entity('live_reactions')
@Index(['live_session_id', 'user_id', 'reaction'], { unique: true })
@Index(['live_session_id'])
export class LiveReaction {
  @PrimaryGeneratedColumn('identity')
  id: string

  @Column('uuid', { default: () => 'gen_random_uuid()', unique: true })
  public_id: string

  @Column('bigint', { name: 'live_session_id' })
  live_session_id: string

  @ManyToOne(() => LiveSession)
  @JoinColumn({ name: 'live_session_id' })
  session: LiveSession

  @Column('bigint', { name: 'user_id' })
  user_id: string

  @ManyToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: User

  @Column('varchar', { length: 20, default: 'heart' })
  reaction: string

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date
}
