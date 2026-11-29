import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  Index,
} from 'typeorm'

@Entity('hashtags')
@Index(['name'], { unique: true })
export class Hashtag {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('varchar', { length: 100, unique: true })
  name: string

  @Column('bigint', { default: 0 })
  usage_count: number

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date
}
