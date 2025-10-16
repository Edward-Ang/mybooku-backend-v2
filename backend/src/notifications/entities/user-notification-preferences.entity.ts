import { typeid } from 'typeid-js';
import { User } from '../../users/entities/user.entity';
import { Business } from '../../business/entities/business.entity';
import {
  Entity,
  Column,
  CreateDateColumn,
  PrimaryColumn,
  BeforeInsert,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';

export interface InAppNotificationPreferences {
  enabled: boolean;
  bookingReminders: boolean;
  bookingCancellations: boolean;
  bookingCreated: boolean;
  reminderTiming: number; // minutes before appointment
}

@Entity('user_notification_preferences')
@Index(['businessId', 'userId'], { unique: true })
export class UserNotificationPreferences {
  @PrimaryColumn('uuid')
  id: string;

  @ManyToOne(() => Business, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'business_id' })
  business: Business;

  @Column({ name: 'business_id', type: 'uuid' })
  businessId: string;

  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @Column({
    type: 'jsonb',
    default: {
      enabled: false,
      bookingReminders: false,
      bookingCancellations: false,
      bookingCreated: false,
      reminderTiming: 60, // 60 minutes before appointment
    },
  })
  preferences: InAppNotificationPreferences;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz', precision: 3 })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz', precision: 3 })
  updatedAt: Date;

  @BeforeInsert()
  generateId() {
    this.id = typeid().toUUID();
  }
}
