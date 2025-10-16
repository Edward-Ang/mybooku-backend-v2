import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  UseGuards,
  Request,
  Query,
  BadRequestException,
  Inject,
  forwardRef,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { SubscriptionsService } from './subscriptions.service';
import {
  CreateSubscriptionDto,
  UpdateSubscriptionDto,
  CheckLimitDto,
} from './dto';
import { PlanType, LimitType, FeatureType } from './enum';
import { ILimitCheckResult } from './interfaces';
import { StripeService } from '../stripe/stripe.service';

@Controller('subscriptions')
@UseGuards(JwtAuthGuard)
export class SubscriptionsController {
  constructor(
    private readonly subscriptionsService: SubscriptionsService,
    @Inject(forwardRef(() => StripeService))
    private readonly stripeService: StripeService,
  ) {}

  @Get('plans')
  async getAllPlans() {
    return this.subscriptionsService.getAllPlans();
  }

  @Get('plans/formatted')
  async getFormattedPlans() {
    return this.subscriptionsService.getFormattedPlans();
  }

  @Get('plans/:planType')
  async getPlanByType(@Param('planType') planType: PlanType) {
    return this.subscriptionsService.getPlanByType(planType);
  }

  @Post()
  async createSubscription(@Body() createDto: CreateSubscriptionDto) {
    return this.subscriptionsService.createSubscription(createDto);
  }

  @Post('stripe/create')
  async createSubscriptionWithStripe(
    @Request() req,
    @Body() body: {
      planType: PlanType;
      paymentMethodId?: string;
      billingCycle?: 'monthly' | 'yearly';
    },
  ) {
    const userId = req.user.userId;

    const result = await this.subscriptionsService.createSubscriptionWithStripe(
      userId,
      body.planType,
      body.billingCycle || 'monthly',
      body.paymentMethodId,
    );

    return result;
  }

  // Temporary endpoint for testing - manually sync subscription from Stripe
  @Post('sync-from-stripe')
  async syncFromStripe(@Request() req) {
    const userId = req.user.userId;

    // Get all Stripe subscriptions for this user
    const stripeSubscriptions = await this.stripeService.getCustomerSubscriptions(userId);

    if (stripeSubscriptions.length === 0) {
      throw new BadRequestException('No Stripe subscriptions found');
    }

    // Get the most recent active subscription
    const activeSubscription = stripeSubscriptions.find(sub => sub.status === 'active') || stripeSubscriptions[0];

    // Get the plan type from metadata
    const planType = (activeSubscription as any).metadata?.planType as PlanType;
    if (!planType) {
      throw new BadRequestException('Subscription has no planType metadata');
    }

    // Check if subscription already exists locally
    const existingSubscription = await this.subscriptionsService.getSubscriptionByStripeId(activeSubscription.id);

    if (existingSubscription) {
      return { message: 'Subscription already synced', subscription: existingSubscription };
    }

    // Create the subscription
    const subscription = await this.subscriptionsService.createSubscription({
      userId,
      planType,
      billingCycle: ((activeSubscription as any).metadata?.billingCycle || 'monthly') as 'monthly' | 'yearly',
      stripeSubscriptionId: activeSubscription.id,
      expiresAt: (activeSubscription as any).current_period_end
        ? new Date((activeSubscription as any).current_period_end * 1000).toISOString()
        : undefined,
    });

    return { message: 'Subscription synced successfully', subscription };
  }

  @Get('current')
  async getCurrentSubscription(@Request() req) {
    const userId = req.user.userId;
    const subscription = await this.subscriptionsService.getCurrentSubscription(userId);

    // If no subscription exists, return a default FREE plan subscription object
    if (!subscription) {
      const freePlan = await this.subscriptionsService.getPlanByType(PlanType.FREE);
      return {
        id: null,
        userId,
        planId: freePlan.id,
        status: 'active',
        billingCycle: 'monthly',
        startedAt: new Date(),
        plan: freePlan,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
    }

    return subscription;
  }

  @Get('invoices')
  async getInvoices(@Request() req) {
    const userId = req.user.userId;
    return this.subscriptionsService.getInvoices(userId);
  }

  @Get('invoices/:id')
  async getInvoice(@Request() req, @Param('id') id: string) {
    const userId = req.user.userId;
    return this.subscriptionsService.getInvoice(id, userId);
  }

  @Patch(':id')
  async updateSubscription(
    @Param('id') id: string,
    @Body() updateDto: UpdateSubscriptionDto,
  ) {
    return this.subscriptionsService.updateSubscription(id, updateDto);
  }

  @Get('usage')
  async getUserUsage(@Request() req) {
    const userId = req.user.userId;
    return this.subscriptionsService.getUserUsage(userId);
  }

  @Post('check-limit')
  async checkLimit(@Request() req, @Body() checkDto: CheckLimitDto) {
    const userId = req.user.userId;
    return this.subscriptionsService.checkLimit(
      userId,
      checkDto.limitType,
      checkDto.businessId,
    );
  }

  @Get('features/:feature')
  async hasFeature(@Request() req, @Param('feature') feature: FeatureType) {
    const userId = req.user.userId;
    const hasAccess = await this.subscriptionsService.hasFeature(
      userId,
      feature,
    );
    return { hasAccess, feature };
  }

  @Post('increment-usage')
  async incrementUsage(
    @Request() req,
    @Body()
    body: { limitType: LimitType; businessId?: string; incrementBy?: number },
  ) {
    const userId = req.user.userId;
    // TODO: Implement full usage tracking
    await this.subscriptionsService.incrementUsage(
      userId,
      body.limitType,
      body.businessId,
      body.incrementBy,
    );
    return { success: true };
  }

  // Specific limit checking endpoints
  @Get('limits/businesses')
  async checkBusinessLimit(@Request() req) {
    const userId = req.user.userId;
    return this.subscriptionsService.checkBusinessLimit(userId);
  }

  @Get('limits/services/:businessId')
  async checkServiceLimit(
    @Request() req,
    @Param('businessId') businessId: string,
  ) {
    const userId = req.user.userId;
    return this.subscriptionsService.checkServiceLimit(businessId, userId);
  }

  @Get('limits/sub-accounts/:businessId')
  async checkSubAccountLimit(
    @Request() req,
    @Param('businessId') businessId: string,
  ) {
    const userId = req.user.userId;
    return this.subscriptionsService.checkSubAccountLimit(businessId, userId);
  }

  @Get('limits/:limitType')
  async getLimitInfo(@Request() req, @Param('limitType') limitType: LimitType) {
    const userId = req.user.userId;
    return this.subscriptionsService.getLimitInfo(userId, limitType);
  }

  @Post('upgrade')
  async upgradeSubscription(
    @Request() req,
    @Body() body: { planType: PlanType; priceId: string },
  ) {
    const userId = req.user.userId;

    // Get current subscription to get Stripe subscription ID
    const currentSubscription = await this.subscriptionsService.getCurrentSubscription(userId);
    if (!currentSubscription || !currentSubscription.stripeSubscriptionId) {
      throw new BadRequestException('No active subscription found or subscription not linked to Stripe');
    }

    // Update the Stripe subscription with new price
    const stripeSubscription = await this.stripeService.updateSubscription(
      currentSubscription.stripeSubscriptionId,
      body.priceId,
    );

    // Update local subscription
    return this.subscriptionsService.handleSubscriptionUpgrade(
      userId,
      body.planType,
    );
  }

  @Post('downgrade')
  async scheduleDowngrade(
    @Request() req,
    @Body() body: { planType: PlanType; priceId: string },
  ) {
    const userId = req.user.userId;

    // Get current subscription to get Stripe subscription ID
    const currentSubscription = await this.subscriptionsService.getCurrentSubscription(userId);
    if (!currentSubscription || !currentSubscription.stripeSubscriptionId) {
      throw new BadRequestException('No active subscription found or subscription not linked to Stripe');
    }

    // Schedule the downgrade in Stripe (will take effect at period end)
    await this.stripeService.scheduleSubscriptionDowngrade(
      currentSubscription.stripeSubscriptionId,
      body.priceId,
    );

    // Schedule local subscription downgrade
    return this.subscriptionsService.scheduleDowngrade(
      userId,
      body.planType,
    );
  }

  @Post('downgrade/cancel')
  async cancelScheduledDowngrade(@Request() req) {
    const userId = req.user.userId;

    // Get current subscription
    const currentSubscription = await this.subscriptionsService.getCurrentSubscription(userId);
    if (!currentSubscription || !currentSubscription.stripeSubscriptionId) {
      throw new BadRequestException('No active subscription found');
    }

    // Get the current plan's Stripe price ID to revert the subscription
    if (currentSubscription.scheduledDowngradePlanId) {
      const currentPlan = currentSubscription.plan;
      const currentPriceId = currentSubscription.billingCycle === 'monthly'
        ? currentPlan.stripePriceIdMonthly
        : currentPlan.stripePriceIdYearly;

      if (!currentPriceId) {
        throw new BadRequestException('Current plan has no Stripe price ID');
      }

      // Cancel the scheduled downgrade in Stripe by reverting to current price
      await this.stripeService.cancelScheduledDowngrade(
        currentSubscription.stripeSubscriptionId,
        currentPriceId,
      );
    }

    // Cancel local scheduled downgrade
    return this.subscriptionsService.cancelScheduledDowngrade(userId);
  }

  @Post('cancel')
  async cancelSubscription(@Request() req) {
    const userId = req.user.userId;

    // Get current subscription
    const currentSubscription = await this.subscriptionsService.getCurrentSubscription(userId);
    if (!currentSubscription) {
      throw new BadRequestException('No active subscription found');
    }

    // If already on FREE plan, just mark as cancelled
    if (currentSubscription.plan.planType === PlanType.FREE) {
      return this.subscriptionsService.cancelSubscription(userId);
    }

    // For paid plans, schedule downgrade to FREE at period end
    if (!currentSubscription.stripeSubscriptionId) {
      throw new BadRequestException('Subscription not linked to Stripe');
    }

    // Cancel Stripe subscription at period end (cancel_at_period_end)
    await this.stripeService.cancelSubscription(
      currentSubscription.stripeSubscriptionId,
      false, // Don't cancel immediately
    );

    // Schedule local downgrade to FREE plan
    return this.subscriptionsService.cancelSubscription(userId);
  }

  // Admin endpoints (TODO: Add admin guard)
  @Get('admin/all')
  async getAllSubscriptions(@Query() query: { page?: number; limit?: number }) {
    // TODO: Implement pagination and admin guard
    throw new BadRequestException('Admin functionality not yet implemented');
  }

  @Get('admin/stats')
  async getSubscriptionStats() {
    return this.subscriptionsService.getSubscriptionAnalytics();
  }

  @Get('billing-history')
  async getBillingHistory(@Request() req) {
    const userId = req.user.userId;
    return this.subscriptionsService.getBillingHistory(userId);
  }

  // TODO: Remove before production - for testing only!
  @Post('test/simulate-payment-failure')
  async simulatePaymentFailure(
    @Request() req,
    @Body() body: { attemptCount?: number },
  ) {
    const userId = req.user.userId;

    // Get subscription repository
    const subscriptionRepo = this.subscriptionsService['userSubscriptionRepository'];

    // Load subscription with plan relation
    const subscription = await subscriptionRepo.findOne({
      where: { userId },
      relations: ['plan'],
      order: { createdAt: 'DESC' },
    });

    if (!subscription) {
      throw new BadRequestException('No subscription found');
    }

    const attemptCount = body.attemptCount ?? 1; // Use ?? instead of || to handle 0 correctly
    const now = new Date();

    // Reset to normal if attemptCount is 0
    if (attemptCount === 0) {
      subscription.status = 'active' as any;
      subscription.paymentFailedAt = null;
      subscription.paymentFailureCount = 0;
      subscription.lastPaymentAttemptAt = null;
      subscription.gracePeriodEndsAt = null;

      await subscriptionRepo.save(subscription);

      return {
        success: true,
        message: 'Payment status reset to normal',
        subscription: await subscriptionRepo.findOne({
          where: { id: subscription.id },
          relations: ['plan'],
        }),
      };
    }

    // Simulate payment failure
    subscription.status = 'past_due' as any;
    subscription.paymentFailedAt = subscription.paymentFailedAt || now;
    subscription.paymentFailureCount = attemptCount;
    subscription.lastPaymentAttemptAt = now;

    if (attemptCount >= 4) {
      const gracePeriodEnd = new Date(now);
      gracePeriodEnd.setDate(gracePeriodEnd.getDate() + 14);
      subscription.gracePeriodEndsAt = gracePeriodEnd;
    }

    await subscriptionRepo.save(subscription);

    // Return updated subscription with plan
    return {
      success: true,
      message: `Simulated payment failure (attempt ${attemptCount})`,
      subscription: await subscriptionRepo.findOne({
        where: { id: subscription.id },
        relations: ['plan'],
      }),
    };
  }

  @Post('retry-payment')
  async retryPayment(@Request() req) {
    const userId = req.user.userId;

    // Get current subscription
    const subscription = await this.subscriptionsService.getCurrentSubscription(userId);
    if (!subscription) {
      throw new BadRequestException('No active subscription found');
    }

    if (subscription.status !== 'past_due') {
      throw new BadRequestException('Subscription is not in past_due status');
    }

    if (!subscription.stripeSubscriptionId) {
      throw new BadRequestException('Subscription not linked to Stripe');
    }

    try {
      // Get the latest unpaid invoice for this subscription
      const latestInvoice = await this.stripeService.getLatestUnpaidInvoice(subscription.stripeSubscriptionId);

      if (!latestInvoice || !latestInvoice.id) {
        throw new BadRequestException('No unpaid invoice found');
      }

      // Attempt to pay the invoice
      const paidInvoice = await this.stripeService.payInvoice(latestInvoice.id);

      return {
        success: true,
        message: 'Payment retry successful',
        invoice: {
          id: paidInvoice.id,
          amount: paidInvoice.amount_paid,
          status: paidInvoice.status,
        },
      };
    } catch (error: any) {
      console.error('Payment retry failed:', error);
      throw new BadRequestException(
        error.message || 'Payment retry failed. Please update your payment method.'
      );
    }
  }
}
