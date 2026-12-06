import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from 'typeorm'
import { User } from '../../users/entities/user.entity'

@Entity('gifts')
@Index(['is_active', 'sort_order'])
export class Gift {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('uuid', { default: () => 'gen_random_uuid()', unique: true, nullable: false })
  public_id: string

  @Index('uq_gifts_code', ['code'], { unique: true })
  @Column('varchar', { length: 80, nullable: true })
  code: string | null

  @Column('varchar', { length: 80 })
  name: string

  @Column('text', { nullable: true })
  description: string | null

  @Column('bigint')
  coin_price: number

  @Column('varchar', { length: 500, nullable: true })
  image_url: string | null

  @Column('varchar', { length: 500, nullable: true })
  animation_url: string | null

  @Column('varchar', { length: 40, default: () => "'general'" })
  category: string

  /** Normalized category FK (nullable for legacy rows). */
  @Column('bigint', { name: 'category_id', nullable: true })
  category_id: number | null

  @Column('varchar', { length: 20, default: () => "'common'" })
  rarity: 'common' | 'rare' | 'epic' | 'legendary' | 'exclusive' | string

  @Column('boolean', { default: false, name: 'is_limited' })
  is_limited: boolean

  @Column('timestamptz', { name: 'available_from', nullable: true })
  available_from: Date | null

  @Column('timestamptz', { name: 'available_until', nullable: true })
  available_until: Date | null

  @Column('varchar', { length: 80, nullable: true })
  collection: string | null

  @Column('boolean', { default: true })
  is_active: boolean

  @Column('int', { default: 0 })
  sort_order: number

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date
}
