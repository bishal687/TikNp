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

@Entity('stories')
@Index(['author_id', 'created_at'])
@Index(['expires_at'])
export class Story {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('uuid', { default: () => 'gen_random_uuid()', unique: true, nullable: false })
  public_id: string

  @Column('bigint')
  author_id: number

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'author_id' })
  author: User

  @Column('text')
  media_url: string

  @Column('varchar', { length: 300, default: () => "''" })
  caption: string

  @Column('timestamptz', { default: () => "now() + interval '24 hours'" })
  expires_at: Date

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date
}
