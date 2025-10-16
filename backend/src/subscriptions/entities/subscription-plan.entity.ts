import { typeid } from 'typeid-js';
import {
  Entity,
  Column,
  CreateDateColumn,
  PrimaryColumn,
  BeforeInsert,
  UpdateDateColumn,
  OneToMany,
} from 'typeorm';
import { PlanType, FeatureType } from '../enum';
import { UserSubscription } from './user-subscription.entity';
import { PlanLimit } from './plan-limit.entity';
import { TYPEID_PREFIX } from '../../common/constants/typeid-prefix.constant';

@Entity('subscription_plans')
export class SubscriptionPlan {
  @PrimaryColumn('uuid')
  id: string;

  @Column({ type: 'enum', enum: PlanType, unique: true })
  planType: PlanType;

  @Column({ type: 'text' })
  name: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({
    name: 'price_monthly',
    type: 'decimal',
    precision: 10,
    scale: 2,
    transformer: {
      to: (value: number) => value,
      from: (value: string) => parseFloat(value),
    },
  })
  priceMonthly: number;

  @Column({
    name: 'price_yearly',
    type: 'decimal',
    precision: 10,
    scale: 2,
    nullable: true,
    transformer: {
      to: (value: number | null) => value,
      from: (value: string | null) => (value ? parseFloat(value) : null),
    },
  })
  priceYearly?: number | null;

  @Column({
    type: 'text',
    transformer: {
      to: (value: FeatureType[]) => JSON.stringify(value),
      from: (value: string) => {
        if (!value) return [];
        try {
          // Handle JSON array format: ["BASIC_BOOKING","EMAIL_NOTIFICATIONS"]
          return JSON.parse(value) as FeatureType[];
        } catch (e) {
          // Fallback: handle comma-separated format: BASIC_BOOKING,EMAIL_NOTIFICATIONS
          return value.split(',').filter((f) => f.trim()) as FeatureType[];
        }
      },
    },
  })
  features: FeatureType[];

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @Column({ name: 'sort_order', type: 'int', default: 0 })
  sortOrder: number;

  @Column({ name: 'stripe_price_id_monthly', type: 'text', nullable: true })
  stripePriceIdMonthly?: string;

  @Column({ name: 'stripe_price_id_yearly', type: 'text', nullable: true })
  stripePriceIdYearly?: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz', precision: 3 })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz', precision: 3 })
  updatedAt: Date;

  // Relationships
  @OneToMany(() => UserSubscription, (subscription) => subscription.plan)
  subscriptions: UserSubscription[];

  @OneToMany(() => PlanLimit, (limit) => limit.plan, { cascade: true })
  limits: PlanLimit[];

  @BeforeInsert()
  generateId() {
    const tid = typeid(TYPEID_PREFIX.SUBSCRIPTION_PLAN || 'subplan');
    this.id = tid.toUUID();
  }
}
