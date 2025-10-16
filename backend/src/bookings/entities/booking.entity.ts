import { typeid } from 'typeid-js';
import { User } from '../../users/entities/user.entity';
import { Service } from '../../services/entities/service.entity';
import { Business } from '../../business/entities/business.entity';
import { BookingStatus, PaymentStatus } from '../enum/booking.enum';
import {
  Entity,
  Column,
  CreateDateColumn,
  PrimaryColumn,
  BeforeInsert,
  ManyToOne,
  JoinColumn,
  UpdateDateColumn,
  OneToMany,
} from 'typeorm';
import { InAppNotification } from '../../notifications/entities/in-app-notification.entity';

@Entity('bookings')
export class Booking {
  @PrimaryColumn('uuid')
  id: string;

  @ManyToOne(() => Business, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'business_id' })
  business: Business;

  @Column({ name: 'business_id', type: 'uuid' })
  businessId: string;

  @ManyToOne(() => Service, { nullable: false })
  @JoinColumn({ name: 'service_id' })
  service: Service;

  @Column({ name: 'service_id', type: 'uuid' })
  serviceId: string;

  @ManyToOne(() => User, { nullable: true })
  @JoinColumn({ name: 'user_id' })
  user?: User;

  @Column({ name: 'user_id', type: 'uuid', nullable: true })
  userId?: string;

  @Column({ name: 'customer_name', type: 'text' })
  customerName: string;

  @Column({ name: 'customer_email', type: 'text' })
  customerEmail: string;

  @Column({ name: 'customer_phone', type: 'text' })
  customerPhone: string;

  @Column({ name: 'start_time', type: 'timestamptz', precision: 3 })
  startTime: Date;

  @Column({ name: 'end_time', type: 'timestamptz', precision: 3 })
  endTime: Date;

  @Column({ name: 'user_time_zone', type: 'text', nullable: true })
  userTimeZone?: string;

  @Column({ name: 'business_time_zone', type: 'text', nullable: true })
  businessTimeZone?: string;

  @Column({ type: 'enum', enum: BookingStatus, default: BookingStatus.APPROVED })
  status: BookingStatus;

  @Column({
    name: 'payment_status',
    type: 'enum',
    enum: PaymentStatus,
    default: PaymentStatus.UNPAID,
  })
  paymentStatus: PaymentStatus;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz', precision: 3 })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz', precision: 3 })
  updatedAt: Date;

  @Column({
    name: 'booking_number',
    type: 'text',
    unique: true,
    nullable: true,
  })
  bookingNumber?: string;

  // Relationships
  @OneToMany(() => InAppNotification, (notification) => notification.booking)
  notifications: InAppNotification[];

  @BeforeInsert()
  generateId() {
    this.id = typeid().toUUID();
  }

  @BeforeInsert()
  generateBookingNumber() {
    if (!this.bookingNumber) {
      const typeId = typeid();
      const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const shortCode = typeId.toString().slice(-6).toUpperCase();
      this.bookingNumber = `MBK-${dateStr}-${shortCode}`;
      console.log('✨ Generated booking number:', this.bookingNumber);
    }
  }
}
