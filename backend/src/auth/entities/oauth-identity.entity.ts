import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm'
import { User } from '../../users/entities/user.entity'

@Entity('oauth_identities')
@Index(['provider', 'provider_user_id'], { unique: true })
@Index(['user_id', 'provider'], { unique: true })
export class OAuthIdentity {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('bigint')
  user_id: number

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User

  @Column('varchar', { length: 20 })
  provider: 'google' | 'facebook'

  @Column('varchar', { length: 191 })
  provider_user_id: string

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date
}
