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
import { PaymentMethod } from './payment-method.entity';
import { TYPEID_PREFIX } from '../../common/constants/typeid-prefix.constant';

@Entity('stripe_customers')
export class StripeCustomer {
  @PrimaryColumn('uuid')
  id: string;

  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @Column({
    name: 'stripe_customer_id',
    type: 'text',
    unique: true,
    comment: 'Stripe customer ID',
  })
  stripeCustomerId: string;

  @Column({
    name: 'email',
    type: 'text',
    comment: 'Customer email in Stripe',
  })
  email: string;

  @Column({
    name: 'name',
    type: 'text',
    nullable: true,
    comment: 'Customer name in Stripe',
  })
  name?: string;

  @Column({
    name: 'default_payment_method_id',
    type: 'text',
    nullable: true,
    comment: 'Default payment method ID in Stripe',
  })
  defaultPaymentMethodId?: string;

  @Column({
    name: 'metadata',
    type: 'jsonb',
    nullable: true,
    comment: 'Additional customer metadata',
  })
  metadata?: Record<string, any>;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz', precision: 3 })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz', precision: 3 })
  updatedAt: Date;

  @OneToMany(() => PaymentMethod, (paymentMethod) => paymentMethod.customer, {
    cascade: true,
  })
  paymentMethods: PaymentMethod[];

  @BeforeInsert()
  generateId() {
    const tid = typeid(TYPEID_PREFIX.STRIPE_CUSTOMER || 'strcust');
    this.id = tid.toUUID();
  }
}