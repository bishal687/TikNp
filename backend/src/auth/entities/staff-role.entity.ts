import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryColumn, UpdateDateColumn } from 'typeorm'
import { User } from '../../users/entities/user.entity'

export type StaffRoleName = 'SUPER_ADMIN' | 'WITHDRAWAL_ADMIN' | 'MODERATOR'

@Entity('staff_roles')
export class StaffRole {
  @PrimaryColumn('bigint')
  user_id: number

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User

  @Column('varchar', { length: 30 })
  role: StaffRoleName

  @CreateDateColumn({ type: 'timestamptz' })
  created_at: Date

  @UpdateDateColumn({ type: 'timestamptz' })
  updated_at: Date
}
