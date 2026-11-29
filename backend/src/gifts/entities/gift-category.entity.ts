import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, Index } from 'typeorm'

@Entity('gift_categories')
@Index(['slug'], { unique: true })
export class GiftCategory {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('uuid', { default: () => 'gen_random_uuid()', unique: true, nullable: false })
  public_id: string

  @Column('varchar', { length: 80 })
  name: string

  @Column('varchar', { length: 80 })
  slug: string

  @Column('text', { nullable: true })
  description: string | null

  @Column('varchar', { length: 500, name: 'icon_url', nullable: true })
  icon_url: string | null

  @Column('int', { default: 0, name: 'sort_order' })
  sort_order: number

  @Column('boolean', { default: true, name: 'is_active' })
  is_active: boolean

  @CreateDateColumn({ type: 'timestamptz', name: 'created_at' })
  created_at: Date

  @UpdateDateColumn({ type: 'timestamptz', name: 'updated_at' })
  updated_at: Date
}
