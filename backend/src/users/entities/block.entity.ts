import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  Index,
} from 'typeorm'

@Entity('blocks')
@Index(['blocker_id', 'blocked_id'], { unique: true })
@Index(['blocked_id'])
@Index(['blocker_id'])
export class Block {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('bigint')
  blocker_id: number

  @Column('bigint')
  blocked_id: number

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date
}
