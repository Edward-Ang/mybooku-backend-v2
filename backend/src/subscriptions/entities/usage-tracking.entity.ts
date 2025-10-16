import { typeid } from 'typeid-js';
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
import { UserSubscription } from './user-subscription.entity';
import { LimitType } from '../enum';
import { TYPEID_PREFIX } from '../../common/constants/typeid-prefix.constant';

@Entity('usage_tracking')
@Index(['subscriptionId', 'limitType', 'periodStart'], { unique: false })
@Index(['subscriptionId', 'limitType', 'createdAt'], { unique: false })
export class UsageTracking {
  @PrimaryColumn('uuid')
  id: string;

  @ManyToOne(() => UserSubscription, (subscription) => subscription.usageTracking, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'subscription_id' })
  subscription: UserSubscription;

  @Column({ name: 'subscription_id', type: 'uuid' })
  subscriptionId: string;

  @Column({
    name: 'limit_type',
    type: 'enum',
    enum: LimitType,
  })
  limitType: LimitType;

  @Column({
    name: 'current_usage',
    type: 'integer',
    default: 0,
    comment: 'Current usage count for this limit type',
  })
  currentUsage: number;

  @Column({
    name: 'period_start',
    type: 'timestamptz',
    precision: 3,
    comment: 'Start of the current tracking period',
  })
  periodStart: Date;

  @Column({
    name: 'period_end',
    type: 'timestamptz',
    precision: 3,
    comment: 'End of the current tracking period',
  })
  periodEnd: Date;

  @Column({
    name: 'reset_count',
    type: 'integer',
    default: 0,
    comment: 'Number of times this usage has been reset',
  })
  resetCount: number;

  @Column({
    name: 'last_increment_at',
    type: 'timestamptz',
    precision: 3,
    nullable: true,
    comment: 'Timestamp of the last usage increment',
  })
  lastIncrementAt?: Date;

  @Column({
    name: 'metadata',
    type: 'jsonb',
    nullable: true,
    comment: 'Additional metadata for usage tracking',
  })
  metadata?: Record<string, any>;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz', precision: 3 })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz', precision: 3 })
  updatedAt: Date;

  @BeforeInsert()
  generateId() {
    const tid = typeid(TYPEID_PREFIX.USAGE_TRACKING);
    this.id = tid.toUUID();
  }

  @BeforeInsert()
  setDefaults() {
    if (!this.periodStart) {
      this.periodStart = new Date();
    }

    if (!this.periodEnd) {
      // Default to monthly period - this can be adjusted based on billing cycle
      const endDate = new Date(this.periodStart);
      endDate.setMonth(endDate.getMonth() + 1);
      this.periodEnd = endDate;
    }
  }

  // Helper methods for usage management
  incrementUsage(amount: number = 1): void {
    this.currentUsage += amount;
    this.lastIncrementAt = new Date();
  }

  resetUsage(): void {
    this.currentUsage = 0;
    this.resetCount += 1;
    this.lastIncrementAt = undefined;
  }

  isInCurrentPeriod(): boolean {
    const now = new Date();
    return now >= this.periodStart && now <= this.periodEnd;
  }

  shouldResetForNewPeriod(): boolean {
    const now = new Date();
    return now > this.periodEnd;
  }

  setNewPeriod(start: Date, end: Date): void {
    this.periodStart = start;
    this.periodEnd = end;
    this.resetUsage();
  }
}