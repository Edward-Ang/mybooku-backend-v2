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
} from 'typeorm';
import { StripeCustomer } from './customer.entity';
import { PaymentMethodType } from '../enum/payment-method-type.enum';
import { TYPEID_PREFIX } from '../../common/constants/typeid-prefix.constant';

@Entity('stripe_payment_methods')
export class PaymentMethod {
  @PrimaryColumn('uuid')
  id: string;

  @ManyToOne(() => StripeCustomer, (customer) => customer.paymentMethods, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'customer_id' })
  customer: StripeCustomer;

  @Column({ name: 'customer_id', type: 'uuid' })
  customerId: string;

  @Column({
    name: 'stripe_payment_method_id',
    type: 'text',
    unique: true,
    comment: 'Stripe payment method ID',
  })
  stripePaymentMethodId: string;

  @Column({
    name: 'type',
    type: 'enum',
    enum: PaymentMethodType,
    comment: 'Payment method type (card, etc.)',
  })
  type: PaymentMethodType;

  @Column({
    name: 'card_last4',
    type: 'text',
    nullable: true,
    comment: 'Last 4 digits of card (for card payments)',
  })
  cardLast4?: string;

  @Column({
    name: 'card_brand',
    type: 'text',
    nullable: true,
    comment: 'Card brand (visa, mastercard, etc.)',
  })
  cardBrand?: string;

  @Column({
    name: 'card_exp_month',
    type: 'integer',
    nullable: true,
    comment: 'Card expiration month',
  })
  cardExpMonth?: number;

  @Column({
    name: 'card_exp_year',
    type: 'integer',
    nullable: true,
    comment: 'Card expiration year',
  })
  cardExpYear?: number;

  @Column({
    name: 'metadata',
    type: 'jsonb',
    nullable: true,
    comment: 'Additional payment method metadata',
  })
  metadata?: Record<string, any>;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz', precision: 3 })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz', precision: 3 })
  updatedAt: Date;

  @BeforeInsert()
  generateId() {
    const tid = typeid(TYPEID_PREFIX.PAYMENT_METHOD || 'paymethod');
    this.id = tid.toUUID();
  }
}