import { typeid } from 'typeid-js';
import { User } from '../../users/entities/user.entity';
import {
  Entity,
  Column,
  CreateDateColumn,
  PrimaryColumn,
  BeforeInsert,
  UpdateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
  DeleteDateColumn,
} from 'typeorm';
import { TYPEID_PREFIX } from '../../common/constants/typeid-prefix.constant';
import { Booking } from '../../bookings/entities/booking.entity';
import { Service } from '../../services/entities/service.entity';
import { Availability } from '../../availability/entities/availability.entity';
import { SubAccount } from '../../sub-accounts/entities/sub-account.entity';

import { InAppNotification } from '../../notifications/entities/in-app-notification.entity';
import { BusinessPhoto } from './business-photo.entity';

@Entity('businesses')
export class Business {
  @PrimaryColumn('uuid')
  id: string;

  @ManyToOne(() => User, { nullable: false })
  @JoinColumn({ name: 'owner_id' })
  owner: User;

  @Column({ name: 'owner_id', type: 'uuid' })
  ownerId: string;

  @Column({ type: 'varchar', length: 100 })
  name: string;

  @Column({ type: 'text', unique: true })
  slug: string;

  @Column({ name: 'logo_url', type: 'text', nullable: true })
  logoUrl?: string;

  @Column({ type: 'varchar', length: 1000})
  description: string;

  @Column({ type: 'text' })
  phone: string;

  @Column({ type: 'text' })
  email: string;

  @Column({ name: 'street_address', type: 'text' })
  streetAddress: string;

  @Column({ type: 'text' })
  city: string;

  @Column({ name: 'state_province', type: 'text' })
  stateProvince: string;

  @Column({ name: 'postal_code', type: 'text' })
  postalCode: string;

  @Column({ type: 'text' })
  country: string;

  @Column({ type: 'decimal', precision: 10, scale: 7, nullable: true })
  latitude?: number;

  @Column({ type: 'decimal', precision: 10, scale: 7, nullable: true })
  longitude?: number;

  @Column({ type: 'text' })
  currency: string;

  @Column({ name: 'time_zone', type: 'text' })
  timeZone: string;

  @Column({ name: 'max_concurrent_bookings', type: 'int', default: 1 })
  maxConcurrentBookings: number;

  @Column({ name: 'max_photos', type: 'int', default: 9 })
  maxPhotos: number;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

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

  // Relationships - these will be automatically deleted when business is deleted
  @OneToMany(() => Booking, (booking) => booking.business, { cascade: true })
  bookings: Booking[];

  @OneToMany(() => Service, (service) => service.business, { cascade: true })
  services: Service[];

  @OneToMany(() => Availability, (availability) => availability.business, {
    cascade: true,
  })
  availability: Availability[];

  @OneToMany(() => SubAccount, (subAccount) => subAccount.business, {
    cascade: true,
  })
  subAccounts: SubAccount[];

  @OneToMany(() => InAppNotification, (notification) => notification.business, {
    cascade: true,
  })
  notifications: InAppNotification[];

  @OneToMany(() => BusinessPhoto, (photo) => photo.business, {
    cascade: true,
  })
  photos: BusinessPhoto[];

  @BeforeInsert()
  generateId() {
    const tid = typeid(TYPEID_PREFIX.BUSINESS);
    this.slug = tid.toString();
    this.id = tid.toUUID();
  }
}
