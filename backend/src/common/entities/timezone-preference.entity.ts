import { typeid } from 'typeid-js';
import {
  Entity,
  Column,
  CreateDateColumn,
  PrimaryColumn,
  BeforeInsert,
  UpdateDateColumn,
  Index,
} from 'typeorm';

@Entity('timezone_preferences')
@Index(['userId'])
@Index(['sessionId'])
export class TimeZonePreference {
  @PrimaryColumn('uuid')
  id: string;

  @Column({ name: 'user_id', type: 'uuid', nullable: true })
  userId?: string;

  @Column({ name: 'session_id', type: 'text', nullable: true })
  sessionId?: string;

  @Column({ name: 'time_zone', type: 'text' })
  timeZone: string;

  @Column({ name: 'is_auto_detected', type: 'boolean', default: false })
  isAutoDetected: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz', precision: 3 })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz', precision: 3 })
  updatedAt: Date;

  @BeforeInsert()
  generateId() {
    this.id = typeid().toUUID();
  }
}
