import { typeid } from 'typeid-js';
import {
  Entity,
  Column,
  PrimaryColumn,
  BeforeInsert,
  ManyToOne,
  JoinColumn,
  OneToMany,
} from 'typeorm';
import { Business } from '../../business/entities/business.entity';
import { AvailabilityPeriod } from './availability-period.entity';

@Entity('availability')
export class Availability {
  @PrimaryColumn('uuid')
  id: string;

  @ManyToOne(() => Business, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'business_id' })
  business: Business;

  @Column({ name: 'business_id', type: 'uuid' })
  businessId: string;

  @Column({ name: 'day_of_week', type: 'int' })
  dayOfWeek: number;

  @Column({ name: 'open_time', type: 'time', nullable: true })
  openTime?: string;

  @Column({ name: 'close_time', type: 'time', nullable: true })
  closeTime?: string;

  @Column({ name: 'is_closed', type: 'boolean', default: false })
  isClosed: boolean;

  @OneToMany(() => AvailabilityPeriod, (period) => period.availability, {
    cascade: true,
    eager: true,
  })
  periods: AvailabilityPeriod[];

  @BeforeInsert()
  generateId() {
    this.id = typeid().toUUID();
  }
}
