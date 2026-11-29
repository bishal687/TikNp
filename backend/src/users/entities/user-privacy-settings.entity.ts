import {
  Entity,
  Column,
  PrimaryColumn,
  CreateDateColumn,
  UpdateDateColumn,
  OneToOne,
  JoinColumn,
} from 'typeorm'
import { User } from './user.entity'

@Entity('user_privacy_settings')
export class UserPrivacySettings {
  @PrimaryColumn('bigint')
  user_id: number

  @OneToOne(() => User)
  @JoinColumn({ name: 'user_id' })
  user: User

  @Column('boolean', { default: false })
  is_private: boolean

  @Column('varchar', { length: 30, default: () => "'everyone'" })
  who_can_message: string

  @Column('varchar', { length: 30, default: () => "'everyone'" })
  who_can_comment: string

  @Column('varchar', { length: 30, default: () => "'everyone'" })
  who_can_mention: string

  @Column('boolean', { default: true })
  show_activity_status: boolean

  @Column('boolean', { default: true })
  show_following_list: boolean

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date
}
