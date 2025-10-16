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
import { User } from '../../users/entities/user.entity';
import { UserSubscription } from './user-subscription.entity';
import { TYPEID_PREFIX } from '../../common/constants/typeid-prefix.constant';

export enum InvoiceStatus {
  DRAFT = 'draft',
  OPEN = 'open',
  PAID = 'paid',
  UNCOLLECTIBLE = 'uncollectible',
  VOID = 'void',
}

@Entity('invoices')
export class Invoice {
  @PrimaryColumn('uuid')
  id: string;

  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @ManyToOne(() => UserSubscription, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'subscription_id' })
  subscription: UserSubscription;

  @Column({ name: 'subscription_id', type: 'uuid', nullable: true })
  subscriptionId?: string;

  @Column({ name: 'stripe_invoice_id', type: 'text', unique: true })
  stripeInvoiceId: string;

  @Column({ name: 'invoice_number', type: 'text', nullable: true })
  invoiceNumber?: string;

  @Column({ type: 'integer', comment: 'Amount in cents' })
  amount: number;

  @Column({ type: 'text', default: 'usd' })
  currency: string;

  @Column({
    type: 'enum',
    enum: InvoiceStatus,
    default: InvoiceStatus.DRAFT,
  })
  status: InvoiceStatus;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ name: 'invoice_pdf', type: 'text', nullable: true })
  invoicePdf?: string;

  @Column({ name: 'hosted_invoice_url', type: 'text', nullable: true })
  hostedInvoiceUrl?: string;

  @Column({ name: 'billing_reason', type: 'text', nullable: true })
  billingReason?: string;

  @Column({ name: 'period_start', type: 'timestamptz', precision: 3, nullable: true })
  periodStart?: Date;

  @Column({ name: 'period_end', type: 'timestamptz', precision: 3, nullable: true })
  periodEnd?: Date;

  @Column({ name: 'due_date', type: 'timestamptz', precision: 3, nullable: true })
  dueDate?: Date;

  @Column({ name: 'paid_at', type: 'timestamptz', precision: 3, nullable: true })
  paidAt?: Date;

  @Column({ name: 'created_at_stripe', type: 'timestamptz', precision: 3 })
  createdAtStripe: Date;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz', precision: 3 })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz', precision: 3 })
  updatedAt: Date;

  @BeforeInsert()
  generateId() {
    const tid = typeid(TYPEID_PREFIX.INVOICE || 'invoice');
    this.id = tid.toUUID();
  }
}