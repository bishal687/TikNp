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

@Entity('refresh_tokens')
@Index(['user_id'])
@Index('IDX_refresh_tokens_hash_unique', ['token_hash'], { unique: true })
export class RefreshToken {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('uuid', { default: () => 'gen_random_uuid()', unique: true, nullable: false })
  public_id: string

  @Column('bigint')
  user_id: number

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User

  @Column('varchar', { length: 255 })
  token_hash: string

  @Column('timestamptz')
  expires_at: Date

  @Column('boolean', { default: false })
  revoked: boolean

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date
}
