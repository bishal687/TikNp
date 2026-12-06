import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
} from 'typeorm'
import { AccountStatus } from '../../common/dto/enums.dto'

@Entity('users')
@Index(['username'], { unique: true })
@Index(['email'], { unique: true, where: 'email IS NOT NULL' })
@Index(['phone_number'], { unique: true, where: 'phone_number IS NOT NULL' })
export class User {
  @PrimaryGeneratedColumn('identity')
  id: number

  @Column('uuid', {
    default: () => 'gen_random_uuid()',
    unique: true,
    nullable: false,
  })
  public_id: string

  @Column('varchar', { length: 120, nullable: true })
  full_name: string | null

  @Column('varchar', { length: 30, unique: true })
  username: string

  @Column('varchar', { length: 255, unique: true, nullable: true })
  email: string | null

  @Column('varchar', { length: 20, unique: true, nullable: true })
  phone_number: string | null

  @Column('varchar', { length: 255 })
  password: string

  @Column('date', { nullable: true })
  date_of_birth: Date | null

  @Column('varchar', { length: 500, nullable: true })
  bio: string | null

  @Column('varchar', { length: 2048, nullable: true })
  website: string | null

  @Column('varchar', { length: 2048, nullable: true })
  facebook_url: string | null

  @Column('varchar', { length: 2048, nullable: true })
  youtube_url: string | null

  @Column('varchar', { length: 2048, nullable: true })
  instagram_url: string | null

  @Column('varchar', { length: 255, nullable: true })
  location: string | null

  @Column('text', { nullable: true })
  avatar_storage_key: string | null

  @Column('text', { nullable: true })
  cover_storage_key: string | null

  @Column('varchar', { length: 20, default: () => "'email'" })
  auth_provider: string

  @Column('varchar', { length: 30, default: () => "'active'" })
  account_status: string

  @Column('boolean', { default: false })
  is_verified: boolean

  @Column('boolean', { default: false })
  is_private: boolean

  @Column('timestamptz', { nullable: true })
  email_verified_at: Date | null

  @Column('timestamptz', { nullable: true })
  phone_verified_at: Date | null

  @Column('timestamptz', { nullable: true })
  last_login_at: Date | null

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date

  @DeleteDateColumn({ type: 'timestamptz', nullable: true })
  deleted_at: Date | null

  toDto() {
    const { password, email_verified_at, phone_verified_at, last_login_at, deleted_at, ...rest } = this
    return rest
  }
}
