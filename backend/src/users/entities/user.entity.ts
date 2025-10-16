import { typeid } from 'typeid-js';
import { UserRole } from '../enum/user.enum';
import {
  Entity,
  Column,
  CreateDateColumn,
  PrimaryColumn,
  BeforeInsert,
  UpdateDateColumn,
  DeleteDateColumn,
  OneToMany,
} from 'typeorm';

import { InAppNotification } from '../../notifications/entities/in-app-notification.entity';
import { UserSubscription } from '../../subscriptions/entities/user-subscription.entity';

@Entity('users')
export class User {
  @PrimaryColumn('uuid')
  id: string;

  @Column({ type: 'text' })
  name: string;

  @Column({ type: 'text', unique: true })
  email: string;

  @Column({ name: 'password_hash', type: 'text', nullable: true })
  passwordHash?: string;

  @Column({ type: 'text', nullable: true })
  phone?: string;

  @Column({ type: 'enum', enum: UserRole })
  role: UserRole;

  @Column({ name: 'time_zone', type: 'text', nullable: true })
  timeZone?: string;

  @Column({ name: 'time_zone_auto_detect', type: 'boolean', default: true })
  timeZoneAutoDetect: boolean;

  @Column({ name: 'google_id', type: 'text', nullable: true, unique: true })
  googleId?: string;

  @Column({ name: 'profile_picture', type: 'text', nullable: true })
  profilePicture?: string;

  @Column({ name: 'email_verified', type: 'boolean', default: false })
  emailVerified: boolean;

  @Column({
    name: 'auth_provider',
    type: 'enum',
    enum: ['local', 'google', 'both'],
    default: 'local',
  })
  authProvider: 'local' | 'google' | 'both';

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

  // Relationships

  @OneToMany(() => InAppNotification, (notification) => notification.user, {
    cascade: true,
  })
  notifications: InAppNotification[];

  @OneToMany(() => UserSubscription, (subscription) => subscription.user, {
    cascade: true,
  })
  subscriptions: UserSubscription[];

  @BeforeInsert()
  generateId() {
    this.id = typeid().toUUID();
  }
}
