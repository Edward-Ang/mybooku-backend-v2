import { Injectable, BadRequestException, NotFoundException, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import Stripe from 'stripe';
import { StripeCustomer, PaymentMethod } from './entities';
import { CreateCustomerDto, CreateSubscriptionDto, AttachPaymentMethodDto } from './dto';
import { PaymentMethodType } from './enum';
import { User } from '../users/entities/user.entity';

@Injectable()
export class StripeService {
  private stripe: Stripe;

  constructor(
    @InjectRepository(StripeCustomer)
    private stripeCustomerRepository: Repository<StripeCustomer>,
    @InjectRepository(PaymentMethod)
    private paymentMethodRepository: Repository<PaymentMethod>,
    @InjectRepository(User)
    private userRepository: Repository<User>,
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

  async createCustomer(userId: string, createCustomerDto: CreateCustomerDto): Promise<StripeCustomer> {
    try {
      const user = await this.userRepository.findOne({ where: { id: userId } });
      if (!user) {
        throw new NotFoundException('User not found');
      }

      const existingCustomer = await this.stripeCustomerRepository.findOne({
        where: { userId },
      });
      if (existingCustomer) {
        throw new BadRequestException('Customer already exists for this user');
      }

      const stripeCustomer = await this.stripe.customers.create({
        email: createCustomerDto.email,
        name: createCustomerDto.name,
        metadata: {
          userId,
          ...createCustomerDto.metadata,
        },
      });

      const customer = this.stripeCustomerRepository.create({
        userId,
        user,
        stripeCustomerId: stripeCustomer.id,
        email: createCustomerDto.email,
        name: createCustomerDto.name,
        metadata: createCustomerDto.metadata,
      });

      return await this.stripeCustomerRepository.save(customer);
    } catch (error) {
      if (error instanceof BadRequestException || error instanceof NotFoundException) {
        throw error;
      }
      throw new InternalServerErrorException('Failed to create customer');
    }
  }

  async getCustomer(userId: string): Promise<StripeCustomer | null> {
    return await this.stripeCustomerRepository.findOne({
      where: { userId },
      relations: ['user', 'paymentMethods'],
    });
  }

  async getOrCreateCustomer(userId: string): Promise<StripeCustomer> {
    console.log('getOrCreateCustomer called for userId:', userId);
    let customer = await this.getCustomer(userId);

    if (!customer) {
      console.log('No customer found, creating new one...');
      const user = await this.userRepository.findOne({ where: { id: userId } });
      if (!user) {
        throw new NotFoundException('User not found');
      }

      console.log('User found for customer creation:', {
        id: user.id,
        email: user.email,
        name: user.name,
      });

      customer = await this.createCustomer(userId, {
        email: user.email,
        name: user.name,
      });
    } else {
      console.log('Existing customer found:', {
        id: customer.id,
        userId: customer.userId,
        email: customer.email,
        stripeCustomerId: customer.stripeCustomerId,
      });
    }

    return customer;
  }

  async attachPaymentMethod(attachPaymentMethodDto: AttachPaymentMethodDto): Promise<PaymentMethod> {
    try {
      const customer = await this.stripeCustomerRepository.findOne({
        where: { id: attachPaymentMethodDto.customerId },
      });
      if (!customer) {
        throw new NotFoundException('Customer not found');
      }

      // POLICY: One payment method per customer - remove all existing payment methods first
      const existingPaymentMethods = await this.paymentMethodRepository.find({
        where: { customerId: customer.id },
      });

      if (existingPaymentMethods.length > 0) {
        console.log(`Removing ${existingPaymentMethods.length} existing payment method(s) for customer ${customer.id}`);

        // Detach from Stripe and remove from database
        for (const pm of existingPaymentMethods) {
          try {
            await this.stripe.paymentMethods.detach(pm.stripePaymentMethodId);
            console.log(`Detached payment method ${pm.stripePaymentMethodId} from Stripe`);
          } catch (error) {
            console.log(`Could not detach payment method ${pm.stripePaymentMethodId}:`, error.message);
          }
        }

        await this.paymentMethodRepository.remove(existingPaymentMethods);
        console.log('Removed all existing payment methods from database');
      }

      // Attach the new payment method
      const stripePaymentMethod = await this.stripe.paymentMethods.attach(
        attachPaymentMethodDto.paymentMethodId,
        {
          customer: customer.stripeCustomerId,
        }
      );

      // Always set as customer's default payment method
      await this.stripe.customers.update(customer.stripeCustomerId, {
        invoice_settings: {
          default_payment_method: stripePaymentMethod.id,
        },
      });

      // Update all active subscriptions to use the new payment method
      const subscriptions = await this.stripe.subscriptions.list({
        customer: customer.stripeCustomerId,
        status: 'active',
      });

      console.log(`Updating ${subscriptions.data.length} active subscription(s) with new payment method`);
      for (const subscription of subscriptions.data) {
        await this.stripe.subscriptions.update(subscription.id, {
          default_payment_method: stripePaymentMethod.id,
        });
        console.log(`Updated subscription ${subscription.id} with payment method ${stripePaymentMethod.id}`);
      }

      const paymentMethod = this.paymentMethodRepository.create({
        customerId: customer.id,
        customer,
        stripePaymentMethodId: stripePaymentMethod.id,
        type: this.mapStripePaymentMethodType(stripePaymentMethod.type),
        cardLast4: stripePaymentMethod.card?.last4,
        cardBrand: stripePaymentMethod.card?.brand,
        cardExpMonth: stripePaymentMethod.card?.exp_month,
        cardExpYear: stripePaymentMethod.card?.exp_year,
      });

      return await this.paymentMethodRepository.save(paymentMethod);
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      throw new InternalServerErrorException('Failed to attach payment method');
    }
  }

  async detachPaymentMethod(paymentMethodId: string): Promise<void> {
    try {
      const paymentMethod = await this.paymentMethodRepository.findOne({
        where: { stripePaymentMethodId: paymentMethodId },
      });
      if (!paymentMethod) {
        throw new NotFoundException('Payment method not found');
      }

      await this.stripe.paymentMethods.detach(paymentMethodId);
      await this.paymentMethodRepository.remove(paymentMethod);
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      throw new InternalServerErrorException('Failed to detach payment method');
    }
  }

  async createSubscription(createSubscriptionDto: CreateSubscriptionDto): Promise<Stripe.Subscription> {
    try {
      const customer = await this.getOrCreateCustomer(createSubscriptionDto.userId);

      const subscriptionParams: Stripe.SubscriptionCreateParams = {
        customer: customer.stripeCustomerId,
        items: [
          {
            price: createSubscriptionDto.priceId,
          },
        ],
        payment_behavior: 'default_incomplete',
        expand: ['latest_invoice.payment_intent'],
        metadata: {
          userId: createSubscriptionDto.userId,
          billingCycle: createSubscriptionDto.billingCycle || 'monthly',
          ...createSubscriptionDto.metadata,
        },
      };

      if (createSubscriptionDto.paymentMethodId) {
        subscriptionParams.default_payment_method = createSubscriptionDto.paymentMethodId;
      }

      if (createSubscriptionDto.couponId) {
        subscriptionParams.discounts = [
          {
            coupon: createSubscriptionDto.couponId,
          },
        ];
      }

      const subscription = await this.stripe.subscriptions.create(subscriptionParams);

      return subscription;
    } catch (error) {
      throw new InternalServerErrorException('Failed to create subscription');
    }
  }

  async updateSubscription(subscriptionId: string, priceId: string): Promise<Stripe.Subscription> {
    try {
      const subscription = await this.stripe.subscriptions.retrieve(subscriptionId);

      const updatedSubscription = await this.stripe.subscriptions.update(subscriptionId, {
        items: [
          {
            id: subscription.items.data[0].id,
            price: priceId,
          },
        ],
        proration_behavior: 'create_prorations',
      });

      return updatedSubscription;
    } catch (error) {
      throw new InternalServerErrorException('Failed to update subscription');
    }
  }

  async cancelSubscription(subscriptionId: string, immediately: boolean = false): Promise<Stripe.Subscription> {
    try {
      if (immediately) {
        return await this.stripe.subscriptions.cancel(subscriptionId);
      } else {
        return await this.stripe.subscriptions.update(subscriptionId, {
          cancel_at_period_end: true,
        });
      }
    } catch (error) {
      throw new InternalServerErrorException('Failed to cancel subscription');
    }
  }

  async reactivateSubscription(subscriptionId: string): Promise<Stripe.Subscription> {
    try {
      return await this.stripe.subscriptions.update(subscriptionId, {
        cancel_at_period_end: false,
      });
    } catch (error) {
      throw new InternalServerErrorException('Failed to reactivate subscription');
    }
  }

  async scheduleSubscriptionDowngrade(subscriptionId: string, priceId: string): Promise<Stripe.Subscription> {
    try {
      const subscription = await this.stripe.subscriptions.retrieve(subscriptionId);

      // Check if subscription already has a schedule
      let schedule: Stripe.SubscriptionSchedule;
      let isExistingSchedule = false;

      if ((subscription as any).schedule) {
        // Subscription already has a schedule, retrieve it
        const scheduleId = typeof (subscription as any).schedule === 'string'
          ? (subscription as any).schedule
          : (subscription as any).schedule.id;
        schedule = await this.stripe.subscriptionSchedules.retrieve(scheduleId, {
          expand: ['phases.items.price'],
        });
        isExistingSchedule = true;
        console.log('Found existing schedule:', schedule.id);
        console.log('Schedule status:', schedule.status);
        console.log('Current phase index:', schedule.current_phase);
        console.log('Number of phases:', schedule.phases?.length);
      } else {
        // Create a new subscription schedule
        schedule = await this.stripe.subscriptionSchedules.create({
          from_subscription: subscriptionId,
        });
        console.log('Created new schedule:', schedule.id);
      }

      // Update the schedule to add the new price starting at period end
      const currentPeriodEnd = (subscription as any).current_period_end;
      const currentPeriodStart = (subscription as any).current_period_start;

      // Build phases - need both current and new phases
      const phases: Stripe.SubscriptionScheduleUpdateParams.Phase[] = [];

      if (isExistingSchedule) {
        // For existing schedules, we need to replace all phases
        // Get the current phase configuration from the existing schedule
        const currentPhaseIndex = typeof schedule.current_phase === 'number'
          ? schedule.current_phase
          : 0;
        const currentPhase = schedule.phases[currentPhaseIndex];

        if (!currentPhase) {
          throw new Error('Could not find current phase in existing schedule');
        }

        phases.push(
          {
            // Current phase - keep existing configuration until period end
            items: currentPhase.items.map(item => ({
              price: typeof item.price === 'string' ? item.price : item.price.id,
              quantity: item.quantity || 1,
            })),
            start_date: currentPhase.start_date,
            iterations: 1, // Run until end of current period
          },
          {
            // New phase - switch to new price at period end
            items: [
              {
                price: priceId,
                quantity: 1,
              },
            ],
            iterations: 1, // Run for 1 billing cycle then release
          }
        );
      } else {
        // For new schedules, need both current and new phases
        phases.push(
          {
            // Current phase - keep existing price until period end
            items: [
              {
                price: subscription.items.data[0].price.id as string,
                quantity: 1,
              },
            ],
            start_date: currentPeriodStart,
            iterations: 1,
          },
          {
            // New phase - switch to new price at period end
            items: [
              {
                price: priceId,
                quantity: 1,
              },
            ],
            iterations: 1,
          }
        );
      }

      console.log('Updating schedule with phases:', JSON.stringify(phases, null, 2));

      await this.stripe.subscriptionSchedules.update(schedule.id, {
        end_behavior: 'release', // Release subscription back to normal billing after phases complete
        phases,
      });

      console.log('Schedule updated successfully');

      // Return the updated subscription
      return await this.stripe.subscriptions.retrieve(subscriptionId);
    } catch (error) {
      console.error('Stripe schedule downgrade error:', error);
      throw new InternalServerErrorException(`Failed to schedule subscription downgrade: ${error.message}`);
    }
  }

  async cancelScheduledDowngrade(subscriptionId: string, currentPriceId: string): Promise<Stripe.Subscription> {
    try {
      // List all subscription schedules and find the one for this subscription
      const schedules = await this.stripe.subscriptionSchedules.list({
        limit: 100,
      });

      // Filter to find schedule for this subscription
      const schedule = schedules.data.find(s =>
        (typeof s.subscription === 'string' ? s.subscription : s.subscription?.id) === subscriptionId
      );

      if (schedule) {
        // Release the subscription from the schedule
        // This cancels the scheduled changes and returns the subscription to normal management
        await this.stripe.subscriptionSchedules.release(schedule.id);

        console.log(`Released subscription schedule ${schedule.id} for subscription ${subscriptionId}`);
      } else {
        console.log('No subscription schedule found to cancel');
      }

      // Also reset cancel_at_period_end flag if it was set
      const subscription = await this.stripe.subscriptions.retrieve(subscriptionId);
      if (subscription.cancel_at_period_end) {
        console.log('Resetting cancel_at_period_end flag');
        await this.stripe.subscriptions.update(subscriptionId, {
          cancel_at_period_end: false,
        });
      }

      // Return the updated subscription
      return await this.stripe.subscriptions.retrieve(subscriptionId);
    } catch (error) {
      console.error('Stripe cancel scheduled downgrade error:', error);
      throw new InternalServerErrorException(`Failed to cancel scheduled downgrade: ${error.message}`);
    }
  }

  async getSubscription(subscriptionId: string): Promise<Stripe.Subscription> {
    try {
      return await this.stripe.subscriptions.retrieve(subscriptionId);
    } catch (error) {
      throw new NotFoundException('Subscription not found');
    }
  }

  async getCustomerSubscriptions(userId: string): Promise<Stripe.Subscription[]> {
    try {
      const customer = await this.getCustomer(userId);
      if (!customer) {
        return [];
      }

      const subscriptions = await this.stripe.subscriptions.list({
        customer: customer.stripeCustomerId,
        status: 'all',
        expand: ['data.latest_invoice'],
      });

      return subscriptions.data;
    } catch (error) {
      throw new InternalServerErrorException('Failed to retrieve subscriptions');
    }
  }

  async createPaymentIntent(
    amount: number,
    currency: string = 'usd',
    customerId?: string,
    metadata?: Record<string, any>
  ): Promise<Stripe.PaymentIntent> {
    try {
      const params: Stripe.PaymentIntentCreateParams = {
        amount,
        currency,
        automatic_payment_methods: {
          enabled: true,
        },
        metadata,
      };

      if (customerId) {
        const customer = await this.stripeCustomerRepository.findOne({
          where: { id: customerId },
        });
        if (customer) {
          params.customer = customer.stripeCustomerId;
        }
      }

      return await this.stripe.paymentIntents.create(params);
    } catch (error) {
      throw new InternalServerErrorException('Failed to create payment intent');
    }
  }

  async retrievePaymentIntent(paymentIntentId: string): Promise<Stripe.PaymentIntent> {
    try {
      return await this.stripe.paymentIntents.retrieve(paymentIntentId);
    } catch (error) {
      throw new NotFoundException('Payment intent not found');
    }
  }

  async confirmPaymentIntent(paymentIntentId: string, paymentMethodId?: string): Promise<Stripe.PaymentIntent> {
    try {
      const params: Stripe.PaymentIntentConfirmParams = {};

      if (paymentMethodId) {
        params.payment_method = paymentMethodId;
      }

      return await this.stripe.paymentIntents.confirm(paymentIntentId, params);
    } catch (error) {
      throw new InternalServerErrorException('Failed to confirm payment intent');
    }
  }

  async createSetupIntent(customerId: string): Promise<Stripe.SetupIntent> {
    try {
      const customer = await this.stripeCustomerRepository.findOne({
        where: { id: customerId },
      });
      if (!customer) {
        throw new NotFoundException('Customer not found');
      }

      return await this.stripe.setupIntents.create({
        customer: customer.stripeCustomerId,
        payment_method_types: ['card'],
      });
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      throw new InternalServerErrorException('Failed to create setup intent');
    }
  }

  async createCheckoutSession(params: {
    userId: string;
    priceId: string;
    successUrl: string;
    cancelUrl: string;
    billingCycle?: 'monthly' | 'yearly';
    metadata?: Record<string, any>;
  }): Promise<Stripe.Checkout.Session> {
    try {
      const customer = await this.getOrCreateCustomer(params.userId);

      const sessionParams: Stripe.Checkout.SessionCreateParams = {
        customer: customer.stripeCustomerId,
        mode: 'subscription',
        payment_method_types: ['card'],
        line_items: [
          {
            price: params.priceId,
            quantity: 1,
          },
        ],
        success_url: params.successUrl,
        cancel_url: params.cancelUrl,
        metadata: {
          userId: params.userId,
          billingCycle: params.billingCycle || 'monthly',
          ...params.metadata,
        },
        subscription_data: {
          metadata: {
            userId: params.userId,
            billingCycle: params.billingCycle || 'monthly',
            ...params.metadata,
          },
        },
      };

      const session = await this.stripe.checkout.sessions.create(sessionParams);

      return session;
    } catch (error) {
      throw new InternalServerErrorException('Failed to create checkout session');
    }
  }

  async getPaymentMethods(customerId: string): Promise<PaymentMethod[]> {
    return await this.paymentMethodRepository.find({
      where: { customerId },
      relations: ['customer'],
    });
  }

  async verifyWebhookSignature(payload: string, signature: string): Promise<Stripe.Event> {
    try {
      const webhookSecret = this.configService.get<string>('STRIPE_WEBHOOK_SECRET');
      console.log('Webhook secret loaded:', webhookSecret ? `${webhookSecret.substring(0, 10)}...` : 'NOT FOUND');
      console.log('Signature received:', signature ? signature.substring(0, 20) + '...' : 'NO SIGNATURE');
      if (!webhookSecret) {
        throw new Error('STRIPE_WEBHOOK_SECRET is not configured');
      }
      return this.stripe.webhooks.constructEvent(payload, signature, webhookSecret);
    } catch (error) {
      console.log('Webhook verification error:', error.message);
      throw new BadRequestException('Invalid webhook signature');
    }
  }

  async getLatestUnpaidInvoice(subscriptionId: string): Promise<Stripe.Invoice | null> {
    try {
      const invoices = await this.stripe.invoices.list({
        subscription: subscriptionId,
        status: 'open',
        limit: 1,
      });

      return invoices.data[0] || null;
    } catch (error) {
      throw new InternalServerErrorException('Failed to get unpaid invoice');
    }
  }

  async payInvoice(invoiceId: string): Promise<Stripe.Invoice> {
    try {
      return await this.stripe.invoices.pay(invoiceId);
    } catch (error: any) {
      if (error.type === 'StripeCardError') {
        throw new BadRequestException(error.message || 'Card payment failed');
      }
      throw new InternalServerErrorException('Failed to process payment');
    }
  }

  async createBillingPortalSession(userId: string, returnUrl: string): Promise<string> {
    try {
      console.log('=== CREATE BILLING PORTAL SESSION ===');
      console.log('User ID from request:', userId);

      const customer = await this.getOrCreateCustomer(userId);

      console.log('Customer found/created:');
      console.log('  - Customer ID:', customer.id);
      console.log('  - User ID:', customer.userId);
      console.log('  - Stripe Customer ID:', customer.stripeCustomerId);
      console.log('  - Email:', customer.email);
      console.log('  - Name:', customer.name);
      console.log('Return URL:', returnUrl);

      let session;

      try {
        // Get active subscriptions to open portal directly to subscription management
        const subscriptions = await this.stripe.subscriptions.list({
          customer: customer.stripeCustomerId,
          status: 'active',
          limit: 1,
        });

        // If user has an active subscription, try to open directly to subscription update flow
        if (subscriptions.data.length > 0) {
          console.log('Attempting to open portal to subscription update for:', subscriptions.data[0].id);

          session = await this.stripe.billingPortal.sessions.create({
            customer: customer.stripeCustomerId,
            return_url: returnUrl,
            flow_data: {
              type: 'subscription_update',
              subscription_update: {
                subscription: subscriptions.data[0].id,
              },
            },
          });
        } else {
          // No active subscription, open default portal
          session = await this.stripe.billingPortal.sessions.create({
            customer: customer.stripeCustomerId,
            return_url: returnUrl,
          });
        }
      } catch (flowError: any) {
        // If flow_data fails (e.g., subscription update disabled in portal config),
        // fall back to default portal without flow_data
        console.log('Flow-based portal creation failed, falling back to default portal:', flowError.message);

        session = await this.stripe.billingPortal.sessions.create({
          customer: customer.stripeCustomerId,
          return_url: returnUrl,
        });
      }

      console.log('Billing portal session created:', session.url);

      return session.url;
    } catch (error: any) {
      console.error('Failed to create billing portal session:', error.message);
      console.error('Error details:', error);
      throw new InternalServerErrorException(
        `Failed to create billing portal session: ${error.message}`
      );
    }
  }

  private mapStripePaymentMethodType(stripeType: string): PaymentMethodType {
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
}