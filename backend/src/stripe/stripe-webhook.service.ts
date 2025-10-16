import { Injectable, Logger, Inject, forwardRef } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';
import { StripeCustomer, PaymentMethod } from './entities';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { PaymentNotificationService } from '../subscriptions/payment-notification.service';
import { UserSubscription, Invoice, InvoiceStatus } from '../subscriptions/entities';
import { SubscriptionStatus } from '../subscriptions/enum';
import { PaymentMethodType } from './enum/payment-method-type.enum';
import { User } from '../users/entities/user.entity';

@Injectable()
export class StripeWebhookService {
  private readonly logger = new Logger(StripeWebhookService.name);
  private stripe: Stripe;

  constructor(
    @InjectRepository(StripeCustomer)
    private stripeCustomerRepository: Repository<StripeCustomer>,
    @InjectRepository(PaymentMethod)
    private paymentMethodRepository: Repository<PaymentMethod>,
    @InjectRepository(UserSubscription)
    private userSubscriptionRepository: Repository<UserSubscription>,
    @InjectRepository(Invoice)
    private invoiceRepository: Repository<Invoice>,
    @InjectRepository(User)
    private userRepository: Repository<User>,
    @Inject(forwardRef(() => SubscriptionsService))
    private subscriptionsService: SubscriptionsService,
    @Inject(forwardRef(() => PaymentNotificationService))
    private paymentNotificationService: PaymentNotificationService,
    private configService: ConfigService,
  ) {
    const secretKey = this.configService.get<string>('STRIPE_SECRET_KEY');
    if (!secretKey) {
      throw new Error('STRIPE_SECRET_KEY is not configured');
    }
    this.stripe = new Stripe(secretKey, {
      apiVersion: '2025-08-27.basil',
    });
  }

  async handleWebhookEvent(event: Stripe.Event): Promise<void> {
    console.log('=== WEBHOOK EVENT RECEIVED ===');
    console.log('Event Type:', event.type);
    console.log('Event ID:', event.id);
    this.logger.log(`Processing webhook event: ${event.type}`);

    try {
      switch (event.type) {
        case 'customer.created':
          await this.handleCustomerCreated(event.data.object as Stripe.Customer);
          break;

        case 'customer.updated':
          await this.handleCustomerUpdated(event.data.object as Stripe.Customer);
          break;

        case 'customer.deleted':
          await this.handleCustomerDeleted(event.data.object as Stripe.Customer);
          break;

        case 'checkout.session.completed':
          await this.handleCheckoutSessionCompleted(event.data.object as Stripe.Checkout.Session);
          break;

        case 'payment_method.attached':
          await this.handlePaymentMethodAttached(event.data.object as Stripe.PaymentMethod);
          break;

        case 'customer.subscription.created':
          await this.handleSubscriptionCreated(event.data.object as Stripe.Subscription);
          break;

        case 'customer.subscription.updated':
          await this.handleSubscriptionUpdated(event.data.object as Stripe.Subscription);
          break;

        case 'customer.subscription.deleted':
          await this.handleSubscriptionDeleted(event.data.object as Stripe.Subscription);
          break;

        case 'invoice.created':
          await this.handleInvoiceCreated(event.data.object as Stripe.Invoice);
          break;

        case 'invoice.finalized':
          await this.handleInvoiceFinalized(event.data.object as Stripe.Invoice);
          break;

        case 'invoice.payment_succeeded':
          await this.handleInvoicePaymentSucceeded(event.data.object as Stripe.Invoice);
          break;

        case 'invoice.payment_failed':
          await this.handleInvoicePaymentFailed(event.data.object as Stripe.Invoice);
          break;

        case 'invoice.updated':
          await this.handleInvoiceUpdated(event.data.object as Stripe.Invoice);
          break;

        case 'subscription_schedule.updated':
          await this.handleSubscriptionScheduleUpdated(event.data.object as Stripe.SubscriptionSchedule);
          break;

        case 'subscription_schedule.canceled':
          await this.handleSubscriptionScheduleCanceled(event.data.object as Stripe.SubscriptionSchedule);
          break;

        case 'subscription_schedule.completed':
          await this.handleSubscriptionScheduleCompleted(event.data.object as Stripe.SubscriptionSchedule);
          break;

        case 'subscription_schedule.released':
          await this.handleSubscriptionScheduleReleased(event.data.object as Stripe.SubscriptionSchedule);
          break;

        case 'payment_intent.succeeded':
          await this.handlePaymentIntentSucceeded(event.data.object as Stripe.PaymentIntent);
          break;

        case 'payment_intent.payment_failed':
          await this.handlePaymentIntentFailed(event.data.object as Stripe.PaymentIntent);
          break;

        default:
          this.logger.warn(`Unhandled webhook event type: ${event.type}`);
      }
    } catch (error) {
      this.logger.error(`Error processing webhook event ${event.type}:`, error);
      throw error;
    }
  }

  private async handleCustomerCreated(customer: Stripe.Customer): Promise<void> {
    this.logger.log(`Customer created: ${customer.id}`);

    const userId = customer.metadata?.userId;
    if (!userId) {
      this.logger.warn(`Customer ${customer.id} created without userId metadata`);
      return;
    }

    const existingCustomer = await this.stripeCustomerRepository.findOne({
      where: { stripeCustomerId: customer.id },
    });

    if (!existingCustomer) {
      this.logger.warn(`Local customer record not found for Stripe customer ${customer.id}`);
    }
  }

  private async handleCustomerUpdated(customer: Stripe.Customer): Promise<void> {
    console.log('=== CUSTOMER UPDATED ===');
    console.log('Customer ID:', customer.id);
    this.logger.log(`Customer updated: ${customer.id}`);

    const localCustomer = await this.stripeCustomerRepository.findOne({
      where: { stripeCustomerId: customer.id },
    });

    if (localCustomer) {
      localCustomer.email = customer.email || localCustomer.email;
      localCustomer.name = customer.name || localCustomer.name;

      const newDefaultPaymentMethodId = customer.invoice_settings?.default_payment_method as string;
      console.log('New default payment method ID from Stripe:', newDefaultPaymentMethodId);
      console.log('Current local default payment method ID:', localCustomer.defaultPaymentMethodId);

      // Update customer's default payment method ID
      if (newDefaultPaymentMethodId && newDefaultPaymentMethodId !== localCustomer.defaultPaymentMethodId) {
        console.log('🔄 Default payment method changed! Updating customer record...');
        localCustomer.defaultPaymentMethodId = newDefaultPaymentMethodId;
        console.log('✓ Updated customer default payment method ID');
        this.logger.log(`Updated default payment method for customer ${customer.id} to ${newDefaultPaymentMethodId}`);
      } else if (!newDefaultPaymentMethodId) {
        console.log('ℹ️ No default payment method set in Stripe');
      } else {
        console.log('ℹ️ Default payment method unchanged');
      }

      await this.stripeCustomerRepository.save(localCustomer);
      console.log('✅ Customer record updated');
    } else {
      console.log('❌ Local customer not found');
    }
  }

  private async handleCustomerDeleted(customer: Stripe.Customer): Promise<void> {
    this.logger.log(`Customer deleted: ${customer.id}`);

    const localCustomer = await this.stripeCustomerRepository.findOne({
      where: { stripeCustomerId: customer.id },
    });

    if (localCustomer) {
      await this.stripeCustomerRepository.remove(localCustomer);
    }
  }

  private async handleCheckoutSessionCompleted(session: Stripe.Checkout.Session): Promise<void> {
    console.log('=== CHECKOUT SESSION COMPLETED ===');
    console.log('Session ID:', session.id);
    console.log('Customer:', session.customer);
    console.log('Subscription:', session.subscription);
    console.log('Metadata:', session.metadata);
    this.logger.log(`Checkout session completed: ${session.id}`);

    const userId = session.metadata?.userId;
    if (!userId) {
      console.log('❌ No userId in metadata');
      this.logger.warn(`Checkout session ${session.id} completed without userId metadata`);
      return;
    }

    // The subscription will be created separately via the subscription.created webhook
    // This handler is mainly for logging and any additional business logic
    console.log(`✅ Checkout completed for user ${userId}, subscription: ${session.subscription}`);
    this.logger.log(`Checkout completed for user ${userId}, subscription: ${session.subscription}`);
  }

  private async handlePaymentMethodAttached(paymentMethod: Stripe.PaymentMethod): Promise<void> {
    console.log('=== PAYMENT METHOD ATTACHED ===');
    console.log('Payment Method ID:', paymentMethod.id);
    console.log('Customer:', paymentMethod.customer);
    console.log('Type:', paymentMethod.type);
    this.logger.log(`Payment method attached: ${paymentMethod.id}`);

    const customerId = paymentMethod.customer as string;
    if (!customerId) {
      console.log('❌ No customer ID in payment method');
      this.logger.warn(`Payment method ${paymentMethod.id} has no customer`);
      return;
    }

    // Find the local customer record
    const localCustomer = await this.stripeCustomerRepository.findOne({
      where: { stripeCustomerId: customerId },
    });

    if (!localCustomer) {
      console.log('❌ Local customer not found for Stripe customer:', customerId);
      this.logger.warn(`Local customer not found for Stripe customer ${customerId}`);
      return;
    }

    // Check if payment method already exists by Stripe ID
    const existingPaymentMethod = await this.paymentMethodRepository.findOne({
      where: { stripePaymentMethodId: paymentMethod.id },
    });

    if (existingPaymentMethod) {
      console.log('✅ Payment method already exists, skipping...');
      return;
    }

    // POLICY: One payment method per customer - delete all existing payment methods
    console.log('🗑️ Checking for existing payment methods to replace...');
    const existingPaymentMethods = await this.paymentMethodRepository.find({
      where: { customerId: localCustomer.id },
    });

    if (existingPaymentMethods.length > 0) {
      console.log(`Found ${existingPaymentMethods.length} existing payment method(s), removing them...`);

      // Detach from Stripe and remove from database
      for (const pm of existingPaymentMethods) {
        try {
          // Detach from Stripe if the payment method still exists
          await this.stripe.paymentMethods.detach(pm.stripePaymentMethodId);
          console.log(`✓ Detached payment method ${pm.stripePaymentMethodId} from Stripe`);
        } catch (error) {
          // Payment method might already be detached or deleted, that's fine
          console.log(`⚠️ Could not detach payment method ${pm.stripePaymentMethodId} (may already be detached):`, error.message);
        }
      }

      // Remove all from database
      await this.paymentMethodRepository.remove(existingPaymentMethods);
      console.log('✓ Removed all existing payment methods from database');
    } else {
      console.log('ℹ️ No existing payment methods found');
    }

    // Create the new payment method record (always the only one)
    const newPaymentMethod = this.paymentMethodRepository.create({
      customerId: localCustomer.id,
      stripePaymentMethodId: paymentMethod.id,
      type: this.mapPaymentMethodType(paymentMethod.type),
      cardLast4: paymentMethod.card?.last4,
      cardBrand: paymentMethod.card?.brand,
      cardExpMonth: paymentMethod.card?.exp_month,
      cardExpYear: paymentMethod.card?.exp_year,
      metadata: paymentMethod.metadata || {},
    });

    await this.paymentMethodRepository.save(newPaymentMethod);

    // Update customer's default payment method ID
    localCustomer.defaultPaymentMethodId = paymentMethod.id;
    await this.stripeCustomerRepository.save(localCustomer);

    console.log('✅ Payment method saved as the only payment method:', newPaymentMethod.id);
    this.logger.log(`Saved payment method ${paymentMethod.id} for customer ${customerId} as the only payment method`);
  }

  private async handleSubscriptionCreated(subscription: Stripe.Subscription): Promise<void> {
    console.log('=== SUBSCRIPTION CREATED ===');
    console.log('Subscription ID:', subscription.id);
    console.log('Status:', subscription.status);
    console.log('Customer:', subscription.customer);
    console.log('Metadata:', subscription.metadata);
    this.logger.log(`Subscription created: ${subscription.id}`);

    const userId = subscription.metadata?.userId;
    if (!userId) {
      console.log('❌ No userId in subscription metadata');
      this.logger.warn(`Subscription ${subscription.id} created without userId metadata`);
      return;
    }

    // Find the subscription plan based on the Stripe price ID
    const priceId = subscription.items.data[0]?.price?.id;
    if (!priceId) {
      console.log('❌ No price ID in subscription');
      this.logger.warn(`Subscription ${subscription.id} has no price ID`);
      return;
    }

    console.log('Price ID:', priceId);

    try {
      // Try to sync existing subscription first
      console.log('Checking for existing subscription...');
      const existingSubscription = await this.subscriptionsService.getSubscriptionByStripeId(subscription.id);

      if (existingSubscription) {
        console.log('✅ Found existing subscription, syncing...');
        // Try to get current_period_end from subscription or first item
        const currentPeriodStart = (subscription as any).current_period_start
          || subscription.items?.data?.[0]?.current_period_start;
        const currentPeriodEnd = (subscription as any).current_period_end
          || subscription.items?.data?.[0]?.current_period_end;

        await this.subscriptionsService.syncStripeSubscription(subscription.id, {
          status: subscription.status,
          currentPeriodStart: currentPeriodStart,
          currentPeriodEnd: currentPeriodEnd || undefined,
          canceledAt: (subscription as any).canceled_at || undefined,
          cancelAtPeriodEnd: (subscription as any).cancel_at_period_end || false,
        });
        console.log('✅ Subscription synced successfully');
      } else {
        // If no existing subscription, create a new one
        console.log('No existing subscription found, creating new one...');

        const planType = subscription.metadata?.planType;
        if (!planType) {
          console.log('❌ No planType in subscription metadata');
          this.logger.warn(`Subscription ${subscription.id} created without planType metadata`);
          return;
        }

        console.log('Plan Type:', planType);
        const billingCycle = subscription.metadata?.billingCycle || 'monthly';
        console.log('Billing Cycle:', billingCycle);

        try {
          // Try to get current_period_end from subscription or first item
          const currentPeriodEnd = (subscription as any).current_period_end
            || subscription.items?.data?.[0]?.current_period_end;

          const newSubscription = await this.subscriptionsService.createSubscription({
            userId,
            planType: planType as any,
            billingCycle: billingCycle as 'monthly' | 'yearly',
            stripeSubscriptionId: subscription.id,
            expiresAt: currentPeriodEnd
              ? new Date(currentPeriodEnd * 1000).toISOString()
              : undefined,
          });

          console.log('✅ New subscription created:', newSubscription.id);
          console.log('User:', userId, 'Plan:', planType);
          this.logger.log(`Created new subscription for user ${userId} with plan ${planType}`);
        } catch (error) {
          // If user already has a subscription, try to upgrade/replace it
          if (error.message?.includes('already has an active subscription')) {
            console.log('⚠️ User has existing subscription, attempting to upgrade...');
            const currentSubscription = await this.subscriptionsService.getCurrentSubscription(userId);

            if (currentSubscription) {
              console.log('Canceling old subscription:', currentSubscription.id);
              await this.userSubscriptionRepository.update(
                { id: currentSubscription.id },
                { status: SubscriptionStatus.CANCELLED, cancelledAt: new Date() }
              );

              // Now create the new subscription
              // Try to get current_period_end from subscription or first item
              const currentPeriodEnd = (subscription as any).current_period_end
                || subscription.items?.data?.[0]?.current_period_end;

              const newSubscription = await this.subscriptionsService.createSubscription({
                userId,
                planType: planType as any,
                billingCycle: billingCycle as 'monthly' | 'yearly',
                stripeSubscriptionId: subscription.id,
                expiresAt: currentPeriodEnd
                  ? new Date(currentPeriodEnd * 1000).toISOString()
                  : undefined,
              });

              console.log('✅ Old subscription cancelled and new one created:', newSubscription.id);
              this.logger.log(`Upgraded subscription for user ${userId} to plan ${planType}`);
            }
          } else {
            throw error;
          }
        }
      }
    } catch (error) {
      console.log('❌ ERROR creating/syncing subscription:', error);
      this.logger.error(`Error handling subscription created for user ${userId}:`, error);
    }
  }

  private async handleSubscriptionUpdated(subscription: Stripe.Subscription): Promise<void> {
    console.log('=== SUBSCRIPTION UPDATED ===');
    console.log('Subscription ID:', subscription.id);
    console.log('Status:', subscription.status);
    this.logger.log(`Subscription updated: ${subscription.id}`);

    // Check if the price has changed (this happens when a scheduled downgrade takes effect)
    const currentPriceId = subscription.items.data[0]?.price?.id;
    if (currentPriceId) {
      console.log('Current Price ID:', currentPriceId);

      // Get the local subscription
      const localSubscription = await this.subscriptionsService.getSubscriptionByStripeId(subscription.id);

      if (localSubscription) {
        console.log('Local subscription found:', localSubscription.id);
        console.log('Current plan:', localSubscription.plan.planType);

        // Check if this price ID matches a different plan
        const newPlan = await this.subscriptionsService.findPlanByStripePriceId(currentPriceId);

        if (newPlan && newPlan.id !== localSubscription.planId) {
          console.log('🔄 Price changed! Updating to new plan:', newPlan.planType);

          // Process the downgrade immediately when webhook arrives
          try {
            // 1. Deactivate resources that exceed new plan limits
            console.log('Deactivating resources exceeding new plan limits...');
            await this.subscriptionsService.deactivateExceedingResources(
              localSubscription.userId,
              newPlan
            );

            // 2. Update the subscription to the new plan
            await this.userSubscriptionRepository.update(
              { id: localSubscription.id },
              {
                planId: newPlan.id,
                scheduledDowngradePlanId: null,
                scheduledDowngradeAt: null,
              }
            );

            // 3. Reset monthly usage tracking
            await this.subscriptionsService.resetMonthlyUsageTracking(localSubscription.id);

            console.log('✅ Plan downgraded and resources enforced immediately');
            this.logger.log(`Subscription ${subscription.id} downgraded to ${newPlan.planType} with resource enforcement`);
          } catch (error) {
            console.error('❌ Error processing downgrade in webhook:', error);
            this.logger.error(`Failed to process downgrade for subscription ${subscription.id}:`, error);
            // Don't throw - allow cron job to retry
          }
        } else {
          console.log('Price unchanged or plan not found');
        }
      }
    }

    // Sync status and dates
    // Try to get current_period_end from subscription or first item
    const currentPeriodStart = (subscription as any).current_period_start
      || subscription.items?.data?.[0]?.current_period_start;
    const currentPeriodEnd = (subscription as any).current_period_end
      || subscription.items?.data?.[0]?.current_period_end;

    const result = await this.subscriptionsService.syncStripeSubscription(subscription.id, {
      status: subscription.status,
      currentPeriodStart: currentPeriodStart,
      currentPeriodEnd: currentPeriodEnd || undefined,
      canceledAt: (subscription as any).canceled_at || undefined,
      cancelAtPeriodEnd: (subscription as any).cancel_at_period_end || false,
    });

    if (!result) {
      this.logger.warn(`Local subscription not found for Stripe subscription ${subscription.id}`);
    }
  }

  private async handleSubscriptionDeleted(subscription: Stripe.Subscription): Promise<void> {
    this.logger.log(`Subscription deleted: ${subscription.id}`);

    await this.subscriptionsService.updateSubscriptionStatus(
      subscription.id,
      SubscriptionStatus.CANCELLED,
      { cancelledAt: new Date() }
    );
  }

  private async handleInvoiceCreated(invoice: Stripe.Invoice): Promise<void> {
    console.log('=== INVOICE CREATED ===');
    console.log('Invoice ID:', invoice.id);
    console.log('Customer:', invoice.customer);
    console.log('Amount:', invoice.amount_due);
    this.logger.log(`Invoice created: ${invoice.id}`);

    await this.saveOrUpdateInvoice(invoice);
  }

  private async handleInvoiceFinalized(invoice: Stripe.Invoice): Promise<void> {
    console.log('=== INVOICE FINALIZED ===');
    console.log('Invoice ID:', invoice.id);
    console.log('Invoice Number:', invoice.number);
    console.log('Invoice PDF:', invoice.invoice_pdf);
    this.logger.log(`Invoice finalized: ${invoice.id}`);

    await this.saveOrUpdateInvoice(invoice);
  }

  private async handleInvoiceUpdated(invoice: Stripe.Invoice): Promise<void> {
    console.log('=== INVOICE UPDATED ===');
    console.log('Invoice ID:', invoice.id);
    console.log('Status:', invoice.status);
    this.logger.log(`Invoice updated: ${invoice.id}`);

    await this.saveOrUpdateInvoice(invoice);
  }

  private async handleInvoicePaymentSucceeded(invoice: Stripe.Invoice): Promise<void> {
    console.log('=== INVOICE PAYMENT SUCCEEDED ===');
    console.log('Invoice ID:', invoice.id);
    console.log('Amount Paid:', invoice.amount_paid);
    this.logger.log(`Invoice payment succeeded: ${invoice.id}`);

    await this.saveOrUpdateInvoice(invoice);

    if ((invoice as any).subscription) {
      const subscriptionId = (invoice as any).subscription as string;

      await this.subscriptionsService.updateSubscriptionStatus(
        subscriptionId,
        SubscriptionStatus.ACTIVE
      );

      // Get subscription to check if this was a recovery from failed payment
      const subscription = await this.userSubscriptionRepository.findOne({
        where: { stripeSubscriptionId: subscriptionId },
        relations: ['plan'],
      });

      if (subscription) {
        const wasInFailure = subscription.paymentFailedAt !== null;

        // Reset payment failure tracking
        subscription.paymentFailedAt = null;
        subscription.paymentFailureCount = 0;
        subscription.lastPaymentAttemptAt = null;
        subscription.gracePeriodEndsAt = null;

        await this.userSubscriptionRepository.save(subscription);

        // If this was a recovery, send success notification
        if (wasInFailure) {
          const user = await this.userRepository.findOne({
            where: { id: subscription.userId },
          });

          if (user) {
            await this.paymentNotificationService.sendPaymentRecoveredNotification(
              user.email,
              user.name || user.email,
              subscription.plan.name
            );
            console.log('✅ Payment recovered! Sent success notification');
          }
        }
      }
    }
  }

  private async handleInvoicePaymentFailed(invoice: Stripe.Invoice): Promise<void> {
    console.log('=== INVOICE PAYMENT FAILED ===');
    console.log('Invoice ID:', invoice.id);
    console.log('Attempt count:', invoice.attempt_count);
    this.logger.log(`Invoice payment failed: ${invoice.id}`);

    await this.saveOrUpdateInvoice(invoice);

    if ((invoice as any).subscription) {
      const subscriptionId = (invoice as any).subscription as string;

      // Update subscription status to PAST_DUE
      await this.subscriptionsService.updateSubscriptionStatus(
        subscriptionId,
        SubscriptionStatus.PAST_DUE
      );

      // Get the subscription with user details
      const subscription = await this.userSubscriptionRepository.findOne({
        where: { stripeSubscriptionId: subscriptionId },
        relations: ['plan'],
      });

      if (subscription) {
        const user = await this.userRepository.findOne({
          where: { id: subscription.userId },
        });

        if (user) {
          const attemptCount = invoice.attempt_count || 1;
          const now = new Date();

          // Track payment failure
          if (!subscription.paymentFailedAt) {
            subscription.paymentFailedAt = now;
          }
          subscription.paymentFailureCount = attemptCount;
          subscription.lastPaymentAttemptAt = now;

          // Set grace period after final Stripe retry (attempt 4)
          if (attemptCount >= 4 && !subscription.gracePeriodEndsAt) {
            const gracePeriodEnd = new Date(now);
            gracePeriodEnd.setDate(gracePeriodEnd.getDate() + 14); // 14 day grace period
            subscription.gracePeriodEndsAt = gracePeriodEnd;
            console.log(`Grace period set: ends at ${gracePeriodEnd.toISOString()}`);
          }

          await this.userSubscriptionRepository.save(subscription);

          // Send appropriate notification based on attempt count
          const stage = this.paymentNotificationService.determinePaymentFailureStage(
            attemptCount,
            attemptCount >= 4,
            subscription.gracePeriodEndsAt || undefined
          );

          await this.paymentNotificationService.sendPaymentFailureNotification(
            subscription,
            user.email,
            user.name || user.email,
            stage,
            attemptCount
          );

          console.log(`✅ Payment failure tracked and notification sent (attempt ${attemptCount})`);
        }
      }
    }
  }

  private async saveOrUpdateInvoice(stripeInvoice: Stripe.Invoice): Promise<void> {
    try {
      // Get customer info to find userId
      const customerId = stripeInvoice.customer as string;
      if (!customerId) {
        this.logger.warn(`Invoice ${stripeInvoice.id} has no customer`);
        return;
      }

      const localCustomer = await this.stripeCustomerRepository.findOne({
        where: { stripeCustomerId: customerId },
      });

      if (!localCustomer) {
        this.logger.warn(`Local customer not found for Stripe customer ${customerId}`);
        return;
      }

      // Find or create invoice
      let invoice = await this.invoiceRepository.findOne({
        where: { stripeInvoiceId: stripeInvoice.id },
      });

      const invoiceData = {
        userId: localCustomer.userId,
        subscriptionId: ((stripeInvoice as any).subscription as string) || undefined,
        stripeInvoiceId: stripeInvoice.id,
        invoiceNumber: stripeInvoice.number || undefined,
        amount: stripeInvoice.amount_due || 0,
        currency: stripeInvoice.currency || 'usd',
        status: this.mapStripeInvoiceStatus(stripeInvoice.status),
        description: stripeInvoice.description || stripeInvoice.lines?.data[0]?.description || undefined,
        invoicePdf: stripeInvoice.invoice_pdf || undefined,
        hostedInvoiceUrl: stripeInvoice.hosted_invoice_url || undefined,
        billingReason: stripeInvoice.billing_reason || undefined,
        periodStart: (stripeInvoice as any).period_start
          ? new Date((stripeInvoice as any).period_start * 1000)
          : undefined,
        periodEnd: (stripeInvoice as any).period_end
          ? new Date((stripeInvoice as any).period_end * 1000)
          : undefined,
        dueDate: stripeInvoice.due_date
          ? new Date(stripeInvoice.due_date * 1000)
          : undefined,
        paidAt: stripeInvoice.status_transitions?.paid_at
          ? new Date(stripeInvoice.status_transitions.paid_at * 1000)
          : undefined,
        createdAtStripe: new Date(stripeInvoice.created * 1000),
      };

      if (invoice) {
        // Update existing invoice
        Object.assign(invoice, invoiceData);
        await this.invoiceRepository.save(invoice);
        console.log('✅ Invoice updated:', invoice.id);
      } else {
        // Create new invoice
        invoice = this.invoiceRepository.create(invoiceData);
        await this.invoiceRepository.save(invoice);
        console.log('✅ Invoice created:', invoice.id);
      }

      this.logger.log(`Saved invoice ${stripeInvoice.id} for user ${localCustomer.userId}`);
    } catch (error) {
      console.log('❌ ERROR saving invoice:', error);
      this.logger.error(`Error saving invoice ${stripeInvoice.id}:`, error);
      throw error;
    }
  }

  private mapStripeInvoiceStatus(stripeStatus: Stripe.Invoice.Status | null): InvoiceStatus {
    if (!stripeStatus) return InvoiceStatus.DRAFT;

    switch (stripeStatus) {
      case 'draft':
        return InvoiceStatus.DRAFT;
      case 'open':
        return InvoiceStatus.OPEN;
      case 'paid':
        return InvoiceStatus.PAID;
      case 'uncollectible':
        return InvoiceStatus.UNCOLLECTIBLE;
      case 'void':
        return InvoiceStatus.VOID;
      default:
        return InvoiceStatus.DRAFT;
    }
  }

  private async handlePaymentIntentSucceeded(paymentIntent: Stripe.PaymentIntent): Promise<void> {
    this.logger.log(`Payment intent succeeded: ${paymentIntent.id}`);
    // Handle one-time payments or subscription setup
  }

  private async handlePaymentIntentFailed(paymentIntent: Stripe.PaymentIntent): Promise<void> {
    this.logger.log(`Payment intent failed: ${paymentIntent.id}`);
    // Handle payment failures
  }

  private mapStripeStatusToLocal(stripeStatus: Stripe.Subscription.Status): SubscriptionStatus {
    switch (stripeStatus) {
      case 'active':
        return SubscriptionStatus.ACTIVE;
      case 'past_due':
        return SubscriptionStatus.PAST_DUE;
      case 'canceled':
      case 'unpaid':
        return SubscriptionStatus.CANCELLED;
      case 'trialing':
        return SubscriptionStatus.TRIAL;
      case 'incomplete':
      case 'incomplete_expired':
        return SubscriptionStatus.PENDING;
      default:
        return SubscriptionStatus.PENDING;
    }
  }

  private mapPaymentMethodType(stripeType: string): PaymentMethodType {
    switch (stripeType) {
      case 'card':
        return PaymentMethodType.CARD;
      case 'us_bank_account':
        return PaymentMethodType.ACH_DEBIT;
      case 'sepa_debit':
        return PaymentMethodType.SEPA_DEBIT;
      case 'paypal':
        return PaymentMethodType.PAYPAL;
      default:
        return PaymentMethodType.CARD;
    }
  }

  // Subscription Schedule Webhook Handlers
  private async handleSubscriptionScheduleUpdated(schedule: Stripe.SubscriptionSchedule): Promise<void> {
    this.logger.log(`Subscription schedule updated: ${schedule.id}`);

    try {
      // Get the subscription ID from the schedule
      const subscriptionId = typeof schedule.subscription === 'string'
        ? schedule.subscription
        : schedule.subscription?.id;

      if (!subscriptionId) {
        this.logger.warn(`Schedule ${schedule.id} has no subscription`);
        return;
      }

      // Find local subscription
      const localSubscription = await this.userSubscriptionRepository.findOne({
        where: { stripeSubscriptionId: subscriptionId },
        relations: ['plan'],
      });

      if (!localSubscription) {
        this.logger.warn(`Local subscription not found for Stripe subscription ${subscriptionId}`);
        return;
      }

      // If schedule has phases, check if there's a downgrade scheduled
      if (schedule.phases && schedule.phases.length > 1) {
        const nextPhase = schedule.phases[schedule.phases.length - 1];
        const nextPhaseStartDate = new Date(nextPhase.start_date * 1000);

        // Get the price ID from the next phase
        const nextPriceId = nextPhase.items[0]?.price;

        if (nextPriceId && typeof nextPriceId === 'string') {
          // Find the plan that matches this price ID via SubscriptionsService
          const nextPlan = await this.subscriptionsService.findPlanByStripePriceId(nextPriceId);

          if (nextPlan && nextPlan.id !== localSubscription.planId) {
            // Update scheduled downgrade info
            localSubscription.scheduledDowngradePlanId = nextPlan.id;
            localSubscription.scheduledDowngradeAt = nextPhaseStartDate;
            await this.userSubscriptionRepository.save(localSubscription);

            this.logger.log(`Scheduled downgrade updated for subscription ${localSubscription.id} to plan ${nextPlan.planType} at ${nextPhaseStartDate}`);
          }
        }
      }
    } catch (error) {
      this.logger.error(`Error handling subscription schedule updated:`, error);
    }
  }

  private async handleSubscriptionScheduleCanceled(schedule: Stripe.SubscriptionSchedule): Promise<void> {
    this.logger.log(`Subscription schedule canceled: ${schedule.id}`);

    try {
      const subscriptionId = typeof schedule.subscription === 'string'
        ? schedule.subscription
        : schedule.subscription?.id;

      if (!subscriptionId) {
        return;
      }

      // Find local subscription and clear scheduled downgrade
      const localSubscription = await this.userSubscriptionRepository.findOne({
        where: { stripeSubscriptionId: subscriptionId },
      });

      if (localSubscription) {
        localSubscription.scheduledDowngradePlanId = null;
        localSubscription.scheduledDowngradeAt = null;
        await this.userSubscriptionRepository.save(localSubscription);

        this.logger.log(`Cleared scheduled downgrade for subscription ${localSubscription.id}`);
      }
    } catch (error) {
      this.logger.error(`Error handling subscription schedule canceled:`, error);
    }
  }

  private async handleSubscriptionScheduleCompleted(schedule: Stripe.SubscriptionSchedule): Promise<void> {
    this.logger.log(`Subscription schedule completed: ${schedule.id}`);

    try {
      const subscriptionId = typeof schedule.subscription === 'string'
        ? schedule.subscription
        : schedule.subscription?.id;

      if (!subscriptionId) {
        return;
      }

      // The subscription has transitioned to the new plan
      // Clear the scheduled downgrade fields as it's now complete
      const localSubscription = await this.userSubscriptionRepository.findOne({
        where: { stripeSubscriptionId: subscriptionId },
      });

      if (localSubscription && localSubscription.scheduledDowngradePlanId) {
        // The downgrade should have been processed by the cron job
        // Just clear the fields
        localSubscription.scheduledDowngradePlanId = null;
        localSubscription.scheduledDowngradeAt = null;
        await this.userSubscriptionRepository.save(localSubscription);

        this.logger.log(`Cleared completed scheduled downgrade for subscription ${localSubscription.id}`);
      }
    } catch (error) {
      this.logger.error(`Error handling subscription schedule completed:`, error);
    }
  }

  private async handleSubscriptionScheduleReleased(schedule: Stripe.SubscriptionSchedule): Promise<void> {
    this.logger.log(`Subscription schedule released: ${schedule.id}`);

    try {
      const subscriptionId = typeof schedule.subscription === 'string'
        ? schedule.subscription
        : schedule.subscription?.id;

      if (!subscriptionId) {
        return;
      }

      // Schedule was released (canceled), clear scheduled downgrade
      const localSubscription = await this.userSubscriptionRepository.findOne({
        where: { stripeSubscriptionId: subscriptionId },
      });

      if (localSubscription) {
        localSubscription.scheduledDowngradePlanId = null;
        localSubscription.scheduledDowngradeAt = null;
        await this.userSubscriptionRepository.save(localSubscription);

        this.logger.log(`Cleared scheduled downgrade after release for subscription ${localSubscription.id}`);
      }
    } catch (error) {
      this.logger.error(`Error handling subscription schedule released:`, error);
    }
  }
}