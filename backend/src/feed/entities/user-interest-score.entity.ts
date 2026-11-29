import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm'
import { User } from '../../users/entities/user.entity'

export type InterestDimension = 'category' | 'hashtag' | 'creator' | 'language'

@Entity('user_interest_scores')
@Index(['user_id', 'dimension', 'dimension_key'], { unique: true })
@Index(['user_id'])
export class UserInterestScore {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('bigint')
  user_id: number

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User

  @Column('varchar', { length: 20 })
  dimension: InterestDimension

  @Column('varchar', { length: 120 })
  dimension_key: string

  @Column('numeric', { precision: 10, scale: 4, default: 0 })
  score: string

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date
}
