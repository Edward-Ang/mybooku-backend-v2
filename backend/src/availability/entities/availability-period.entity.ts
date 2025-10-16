import { typeid } from 'typeid-js';
import {
  Entity,
  Column,
  PrimaryColumn,
  BeforeInsert,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { Availability } from './availability.entity';

@Entity('availability_period')
export class AvailabilityPeriod {
  @PrimaryColumn('uuid')
  id: string;

  @ManyToOne(() => Availability, (availability) => availability.periods, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'availability_id' })
  availability: Availability;

  @Column({ name: 'availability_id', type: 'uuid' })
  availabilityId: string;

  @Column({ name: 'open_time', type: 'time' })
  openTime: string;

  @Column({ name: 'close_time', type: 'time' })
  closeTime: string;

  @Column({ name: 'period_order', type: 'int', default: 0 })
  order: number;

  @BeforeInsert()
  generateId() {
    this.id = typeid().toUUID();
  }
}
