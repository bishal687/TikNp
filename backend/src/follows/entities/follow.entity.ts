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
import { FollowStatus } from '../../common/dto/enums.dto'

@Entity('follows')
@Index(['follower_id', 'following_id'], { unique: true })
@Index(['following_id'])
@Index(['follower_id'])
@Index(['follower_id', 'status'])
export class Follow {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('bigint')
  follower_id: number

  @ManyToOne(() => User)
  @JoinColumn({ name: 'follower_id' })
  follower: User

  @Column('bigint')
  following_id: number

  @ManyToOne(() => User)
  @JoinColumn({ name: 'following_id' })
  following: User

  @Column('varchar', { length: 30, default: () => "'accepted'" })
  status: string

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date
}
