import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  Index,
  Unique,
} from 'typeorm'

@Entity('challenge_entries')
@Unique('UQ_challenge_entries_challenge_user', ['challenge_id', 'user_id'])
@Index(['challenge_id', 'created_at'])
export class ChallengeEntry {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('bigint')
  challenge_id: number

  @Column('bigint')
  user_id: number

  @Column('uuid', { nullable: true })
  post_public_id: string | null

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date
}
