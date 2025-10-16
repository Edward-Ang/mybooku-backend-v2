import { typeid } from 'typeid-js';
import { User } from '../../users/entities/user.entity';
import { Business } from '../../business/entities/business.entity';
import { Booking } from '../../bookings/entities/booking.entity';
import { NotificationType } from '../enum';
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

@Entity('in_app_notifications')
@Index(['businessId', 'userId', 'createdAt'])
@Index(['businessId', 'userId', 'read'])
@Index(['createdAt']) // For cleanup operations
export class InAppNotification {
  @PrimaryColumn('uuid')
  id: string;

  @ManyToOne(() => Business, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'business_id' })
  business: Business;

  @Column({ name: 'business_id', type: 'uuid' })
  businessId: string;

  @ManyToOne(() => User, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  @Column({ name: 'user_id', type: 'uuid', nullable: true })
  userId?: string;

  @ManyToOne(() => Booking, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'booking_id' })
  booking?: Booking;

  @Column({ name: 'booking_id', type: 'uuid', nullable: true })
  bookingId?: string;

  @Column({ name: 'customer_id', type: 'uuid', nullable: true })
  customerId?: string;

  @Column({ type: 'enum', enum: NotificationType })
  type: NotificationType;

  @Column({ type: 'varchar', length: 255 })
  title: string;

  @Column({ type: 'text' })
  message: string;

  @Column({
    type: 'jsonb',
    nullable: true,
  })
  data?: {
    customerName?: string;
    serviceName?: string;
    appointmentTime?: string;
    bookingReference?: string;
    [key: string]: any;
  };

  @Column({ type: 'boolean', default: false })
  read: boolean;

  @Column({
    name: 'read_at',
    type: 'timestamptz',
    precision: 3,
    nullable: true,
  })
  readAt?: Date;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz', precision: 3 })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz', precision: 3 })
  updatedAt: Date;

  @BeforeInsert()
  generateId() {
    this.id = typeid().toUUID();
  }
}
