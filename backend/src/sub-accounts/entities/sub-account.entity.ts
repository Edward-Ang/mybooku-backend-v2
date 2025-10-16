import { typeid } from 'typeid-js';
import { User } from '../../users/entities/user.entity';
import { Business } from '../../business/entities/business.entity';
import { UserRole } from '../../users/enum/user.enum';
import { SubAccountStatus } from '../enum/sub-account-status.enum';
import {
  Entity,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  PrimaryColumn,
  BeforeInsert,
  ManyToOne,
  JoinColumn,
} from 'typeorm';

@Entity('sub_accounts')
export class SubAccount {
  @PrimaryColumn('uuid')
  id: string;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'user_id' })
  user: User | null;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @ManyToOne(() => Business, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'business_id' })
  business: Business;

  @Column({ name: 'business_id', type: 'uuid' })
  businessId: string;

  @ManyToOne(() => User, { nullable: false })
  @JoinColumn({ name: 'parent_account_id' })
  parentAccount: User;

  @Column({ name: 'parent_account_id', type: 'uuid' })
  parentAccountId: string;

  @Column({
    type: 'enum',
    enum: SubAccountStatus,
    default: SubAccountStatus.ACTIVE,
  })
  status: SubAccountStatus;

  @Column({ name: 'access_level', type: 'enum', enum: UserRole })
  accessLevel: UserRole.MANAGER | UserRole.STAFF;

  @Column({ type: 'text', nullable: true })
  bio?: string;

  @Column({ type: 'text', nullable: true })
  specializations?: string;

  @Column({ name: 'profile_image_url', type: 'text', nullable: true })
  profileImageUrl?: string;

  @Column({ name: 'last_login_at', type: 'timestamptz', nullable: true })
  lastLoginAt?: Date;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz', precision: 3 })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz', precision: 3 })
  updatedAt: Date;

  @DeleteDateColumn({
    name: 'deleted_at',
    type: 'timestamptz',
    precision: 3,
    nullable: true,
  })
  deletedAt?: Date | null;

  @BeforeInsert()
  generateId() {
    this.id = typeid().toUUID();
  }
}
