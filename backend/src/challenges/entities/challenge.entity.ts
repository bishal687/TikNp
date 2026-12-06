import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  Index,
} from 'typeorm'

@Entity('challenges')
@Index(['hashtag'], { unique: true })
@Index(['ends_at'])
export class Challenge {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('uuid', { default: () => 'gen_random_uuid()', unique: true, nullable: false })
  public_id: string

  @Column('varchar', { length: 64 })
  hashtag: string

  @Column('varchar', { length: 160 })
  title: string

  @Column('varchar', { length: 300, default: () => "''" })
  subtitle: string

  @Column('varchar', { length: 120, default: () => "''" })
  sponsor_label: string

  @Column('varchar', { length: 120, default: () => "''" })
  prize_pool_label: string

  @Column('varchar', { length: 120, default: () => "''" })
  province_focus: string

  @Column('varchar', { length: 80, default: () => "''" })
  genre_key: string

  @Column('jsonb', { default: () => "'[]'::jsonb" })
  rules: string[]

  @Column('text', { default: () => "''" })
  eligibility: string

  @Column('timestamptz')
  ends_at: Date

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date
}
