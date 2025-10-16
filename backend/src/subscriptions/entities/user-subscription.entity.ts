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
  OneToMany,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { SubscriptionPlan } from './subscription-plan.entity';
import { SubscriptionStatus } from '../enum';
import { UsageTracking } from './usage-tracking.entity';
import { TYPEID_PREFIX } from '../../common/constants/typeid-prefix.constant';

@Entity('user_subscriptions')
export class UserSubscription {
  @PrimaryColumn('uuid')
  id: string;

  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @ManyToOne(() => SubscriptionPlan, { nullable: false })
  @JoinColumn({ name: 'plan_id' })
  plan: SubscriptionPlan;

  @Column({ name: 'plan_id', type: 'uuid' })
  planId: string;

  @Column({
    type: 'enum',
    enum: SubscriptionStatus,
    default: SubscriptionStatus.ACTIVE,
  })
  status: SubscriptionStatus;

  @Column({ name: 'started_at', type: 'timestamptz', precision: 3 })
  startedAt: Date;

  @Column({
    name: 'expires_at',
    type: 'timestamptz',
    precision: 3,
    nullable: true,
    comment: 'null for lifetime subscriptions',
  })
  expiresAt?: Date | null;

  @Column({
    name: 'cancelled_at',
    type: 'timestamptz',
    precision: 3,
    nullable: true,
  })
  cancelledAt?: Date | null;

  @Column({
    name: 'cancel_at_period_end',
    type: 'boolean',
    default: false,
    comment: 'True if subscription is set to cancel at the end of the billing period',
  })
  cancelAtPeriodEnd: boolean;

  @Column({
    name: 'scheduled_downgrade_plan_id',
    type: 'uuid',
    nullable: true,
    comment: 'Plan to downgrade to at end of billing period',
  })
  scheduledDowngradePlanId?: string | null;

  @Column({
    name: 'scheduled_downgrade_at',
    type: 'timestamptz',
    precision: 3,
    nullable: true,
    comment: 'When the scheduled downgrade will take effect',
  })
  scheduledDowngradeAt?: Date | null;

  @Column({
    name: 'billing_cycle',
    type: 'enum',
    enum: ['monthly', 'yearly'],
    default: 'monthly',
  })
  billingCycle: 'monthly' | 'yearly';

  // TODO: Future development - billing integration
  @Column({
    name: 'stripe_subscription_id',
    type: 'text',
    nullable: true,
    comment: 'TODO: Stripe integration for billing',
  })
  stripeSubscriptionId?: string;

  // Payment failure tracking
  @Column({
    name: 'payment_failed_at',
    type: 'timestamptz',
    precision: 3,
    nullable: true,
    comment: 'When the first payment failure occurred',
  })
  paymentFailedAt?: Date | null;

  @Column({
    name: 'payment_failure_count',
    type: 'int',
    default: 0,
    comment: 'Number of consecutive payment failures',
  })
  paymentFailureCount: number;

  @Column({
    name: 'last_payment_attempt_at',
    type: 'timestamptz',
    precision: 3,
    nullable: true,
    comment: 'Last time a payment was attempted',
  })
  lastPaymentAttemptAt?: Date | null;

  @Column({
    name: 'grace_period_ends_at',
    type: 'timestamptz',
    precision: 3,
    nullable: true,
    comment: 'When the grace period ends (14 days after Stripe final retry)',
  })
  gracePeriodEndsAt?: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz', precision: 3 })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz', precision: 3 })
  updatedAt: Date;

  @OneToMany(() => UsageTracking, (usage) => usage.subscription, {
    cascade: true,
  })
  usageTracking: UsageTracking[];

  @BeforeInsert()
  generateId() {
    const tid = typeid(TYPEID_PREFIX.USER_SUBSCRIPTION || 'usersub');
    this.id = tid.toUUID();
  }

  @BeforeInsert()
  setStartDate() {
    if (!this.startedAt) {
      this.startedAt = new Date();
    }
  }
}
