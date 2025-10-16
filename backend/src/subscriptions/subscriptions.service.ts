import {
  Injectable,
  NotFoundException,
  BadRequestException,
  Inject,
  forwardRef,
  Logger,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, MoreThan, In, Between } from 'typeorm';
import { SubscriptionPlan, UserSubscription, PlanLimit, UsageTracking, Invoice } from './entities';
import { CreateSubscriptionDto, UpdateSubscriptionDto } from './dto';
import { PlanType, SubscriptionStatus, FeatureType, LimitType } from './enum';
import { Business } from '../business/entities/business.entity';
import { Service } from '../services/entities/service.entity';
import { SubAccount } from '../sub-accounts/entities/sub-account.entity';
import { SubAccountStatus } from '../sub-accounts/enum/sub-account-status.enum';
import { Booking } from '../bookings/entities/booking.entity';

@Injectable()
export class SubscriptionsService {
  private readonly logger = new Logger(SubscriptionsService.name);
  private stripeService: any;

  constructor(
    @InjectRepository(SubscriptionPlan)
    private subscriptionPlanRepository: Repository<SubscriptionPlan>,
    @InjectRepository(UserSubscription)
    private userSubscriptionRepository: Repository<UserSubscription>,
    @InjectRepository(PlanLimit)
    private planLimitRepository: Repository<PlanLimit>,
    @InjectRepository(Business)
    private businessRepository: Repository<Business>,
    @InjectRepository(Service)
    private serviceRepository: Repository<Service>,
    @InjectRepository(SubAccount)
    private subAccountRepository: Repository<SubAccount>,
    @InjectRepository(Booking)
    private bookingRepository: Repository<Booking>,
    @InjectRepository(UsageTracking)
    private usageTrackingRepository: Repository<UsageTracking>,
    @InjectRepository(Invoice)
    private invoiceRepository: Repository<Invoice>,
  ) {}

  @Inject(forwardRef(() => require('../stripe/stripe.service').StripeService))
  setStripeService(stripeService: any) {
    this.stripeService = stripeService;
  }

  // Plan Management
  async getAllPlans(): Promise<SubscriptionPlan[]> {
    return this.subscriptionPlanRepository.find({
      where: { isActive: true },
      relations: ['limits'],
      order: { sortOrder: 'ASC' },
    });
  }

  async getFormattedPlans() {
    const plans = await this.getAllPlans();

    return plans.map(plan => ({
      id: plan.planType.toLowerCase(),
      type: plan.planType,
      name: this.getPlanDisplayName(plan.planType),
      subtitle: this.getPlanSubtitle(plan.planType),
      description: this.getPlanDescription(plan.planType),
      priceMonthly: plan.priceMonthly,
      popular: plan.planType === PlanType.PROFESSIONAL,
      inheritedFeatures: this.getInheritedFeatures(plan.planType),
      features: this.getFormattedFeatures(plan)
    }));
  }

  private getPlanDisplayName(planType: PlanType): string {
    switch (planType) {
      case PlanType.FREE:
        return 'Starter';
      case PlanType.PROFESSIONAL:
        return 'Business';
      case PlanType.ENTERPRISE:
        return 'Scale';
      default:
        return planType;
    }
  }

  private getPlanSubtitle(planType: PlanType): string {
    switch (planType) {
      case PlanType.FREE:
        return 'Free Plan';
      case PlanType.PROFESSIONAL:
        return 'Professional Plan';
      case PlanType.ENTERPRISE:
        return 'Enterprise Plan';
      default:
        return '';
    }
  }

  private getPlanDescription(planType: PlanType): string {
    switch (planType) {
      case PlanType.FREE:
        return 'Individual service providers, freelancers';
      case PlanType.PROFESSIONAL:
        return 'Small to medium businesses';
      case PlanType.ENTERPRISE:
        return 'Large businesses, chains, agencies';
      default:
        return '';
    }
  }

  private getInheritedFeatures(planType: PlanType): string | undefined {
    switch (planType) {
      case PlanType.PROFESSIONAL:
        return 'Everything in Starter and:';
      case PlanType.ENTERPRISE:
        return 'Everything in Business and:';
      default:
        return undefined;
    }
  }

  private getFormattedFeatures(plan: SubscriptionPlan): string[] {
    const features: string[] = [];

    // Get limits for dynamic numbers
    const limitsMap = new Map(
      plan.limits.map(limit => [limit.limitType, limit.limitValue])
    );

    switch (plan.planType) {
      case PlanType.FREE:
        features.push('1 business account');

        const freeBookings = limitsMap.get(LimitType.BOOKINGS_PER_MONTH) || 100;
        features.push(`Up to ${freeBookings} bookings per month`);

        const freeServices = limitsMap.get(LimitType.SERVICES_TOTAL) || 5;
        features.push(`Up to ${freeServices} services`);

        const freeHistoryDays = limitsMap.get(LimitType.BOOKING_HISTORY_DAYS) || 30;
        features.push(`${freeHistoryDays}-day booking history`);

        features.push('Email notifications');
        break;

      case PlanType.PROFESSIONAL:
        const proBookings = limitsMap.get(LimitType.BOOKINGS_PER_MONTH) || 600;
        features.push(`Up to ${proBookings} bookings per month`);

        features.push('Unlimited services');
        features.push('Unlimited booking history');

        const proSubAccounts = limitsMap.get(LimitType.SUB_ACCOUNTS_TOTAL) || 5;
        features.push(`Up to ${proSubAccounts} sub-accounts`);

        features.push('Payment processing integration');
        features.push('Google Calendar sync');
        features.push('Analytics dashboard');
        break;

      case PlanType.ENTERPRISE:
        const entBusinesses = limitsMap.get(LimitType.BUSINESSES_TOTAL) || 5;
        features.push(`Up to ${entBusinesses} business accounts`);

        features.push('Unlimited bookings');
        features.push('Unlimited sub-accounts');
        features.push('Advanced analytics & reporting');
        break;
    }

    return features;
  }

  async getPlanByType(planType: PlanType): Promise<SubscriptionPlan> {
    const plan = await this.subscriptionPlanRepository.findOne({
      where: { planType, isActive: true },
      relations: ['limits'],
    });

    if (!plan) {
      throw new NotFoundException(`Plan type ${planType} not found`);
    }

    return plan;
  }

  async findPlanByStripePriceId(stripePriceId: string): Promise<SubscriptionPlan | null> {
    return await this.subscriptionPlanRepository.findOne({
      where: [
        { stripePriceIdMonthly: stripePriceId },
        { stripePriceIdYearly: stripePriceId },
      ],
      relations: ['limits'],
    });
  }

  // Subscription Management
  async createSubscription(
    createDto: CreateSubscriptionDto,
  ): Promise<UserSubscription> {
    const plan = await this.getPlanByType(createDto.planType);

    // Check if user already has an active subscription
    const existingSubscription = await this.getCurrentSubscription(
      createDto.userId,
    );
    if (existingSubscription) {
      throw new BadRequestException('User already has an active subscription');
    }

    const subscription = this.userSubscriptionRepository.create({
      userId: createDto.userId,
      planId: plan.id,
      billingCycle: createDto.billingCycle || 'monthly',
      expiresAt: createDto.expiresAt ? new Date(createDto.expiresAt) : null,
      stripeSubscriptionId: createDto.stripeSubscriptionId,
      status: SubscriptionStatus.ACTIVE,
    });

    const savedSubscription =
      await this.userSubscriptionRepository.save(subscription);

    const result = await this.userSubscriptionRepository.findOne({
      where: { id: savedSubscription.id },
      relations: ['plan', 'plan.limits'],
    });

    if (!result) {
      throw new NotFoundException('Failed to create subscription');
    }

    return result;
  }

  async createSubscriptionWithStripe(
    userId: string,
    planType: PlanType,
    billingCycle: 'monthly' | 'yearly' = 'monthly',
    paymentMethodId?: string,
  ): Promise<{ subscription: UserSubscription; clientSecret?: string }> {
    const plan = await this.getPlanByType(planType);

    // Check if user already has an active subscription
    const existingSubscription = await this.getCurrentSubscription(userId);
    if (existingSubscription) {
      throw new BadRequestException('User already has an active subscription');
    }

    // Skip Stripe for free plan
    if (plan.planType === PlanType.FREE) {
      const subscription = await this.createSubscription({
        userId,
        planType,
        billingCycle,
      });
      return { subscription };
    }

    // Get the appropriate Stripe price ID
    const stripePriceId = billingCycle === 'monthly'
      ? plan.stripePriceIdMonthly
      : plan.stripePriceIdYearly;

    if (!stripePriceId) {
      throw new BadRequestException(
        `No Stripe price configured for ${planType} ${billingCycle} plan`
      );
    }

    if (!this.stripeService) {
      throw new BadRequestException('Stripe integration not configured');
    }

    // Create Stripe subscription
    const stripeSubscription = await this.stripeService.createSubscription({
      userId,
      priceId: stripePriceId,
      paymentMethodId,
      billingCycle,
      metadata: {
        planType,
      },
    });

    // Create local subscription record
    const subscription = this.userSubscriptionRepository.create({
      userId,
      planId: plan.id,
      billingCycle,
      stripeSubscriptionId: stripeSubscription.id,
      status: this.mapStripeStatus(stripeSubscription.status),
      startedAt: new Date((stripeSubscription as any).current_period_start * 1000),
      expiresAt: (stripeSubscription as any).current_period_end
        ? new Date((stripeSubscription as any).current_period_end * 1000)
        : null,
    });

    const savedSubscription = await this.userSubscriptionRepository.save(subscription);

    const result = await this.userSubscriptionRepository.findOne({
      where: { id: savedSubscription.id },
      relations: ['plan', 'plan.limits'],
    });

    if (!result) {
      throw new NotFoundException('Failed to create subscription');
    }

    // Extract client secret for payment confirmation
    const clientSecret = (stripeSubscription.latest_invoice as any)?.payment_intent?.client_secret;

    return { subscription: result, clientSecret };
  }

  private mapStripeStatus(stripeStatus: string): SubscriptionStatus {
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
      default:
        return SubscriptionStatus.PENDING;
    }
  }

  async getCurrentSubscription(
    userId: string,
  ): Promise<UserSubscription | null> {
    // Get active subscription (including those with scheduled downgrade and past_due)
    // User should still see their plan until it actually downgrades
    // Past_due subscriptions should still show so users can see payment failure banners
    return this.userSubscriptionRepository
      .createQueryBuilder('subscription')
      .leftJoinAndSelect('subscription.plan', 'plan')
      .leftJoinAndSelect('plan.limits', 'limits')
      .where('subscription.userId = :userId', { userId })
      .andWhere('subscription.status IN (:...statuses)', {
        statuses: [SubscriptionStatus.ACTIVE, SubscriptionStatus.PAST_DUE, SubscriptionStatus.TRIAL]
      })
      .orderBy('subscription.createdAt', 'DESC')
      .getOne();
  }

  async updateSubscription(
    subscriptionId: string,
    updateDto: UpdateSubscriptionDto,
  ): Promise<UserSubscription> {
    const subscription = await this.userSubscriptionRepository.findOne({
      where: { id: subscriptionId },
      relations: ['plan'],
    });

    if (!subscription) {
      throw new NotFoundException('Subscription not found');
    }

    // Handle plan changes
    if (
      updateDto.planType &&
      updateDto.planType !== subscription.plan.planType
    ) {
      const newPlan = await this.getPlanByType(updateDto.planType);
      subscription.planId = newPlan.id;
    }

    // Update other fields
    if (updateDto.status) subscription.status = updateDto.status;
    if (updateDto.billingCycle)
      subscription.billingCycle = updateDto.billingCycle;
    if (updateDto.expiresAt)
      subscription.expiresAt = new Date(updateDto.expiresAt);
    if (updateDto.cancelledAt)
      subscription.cancelledAt = new Date(updateDto.cancelledAt);

    await this.userSubscriptionRepository.save(subscription);

    const result = await this.userSubscriptionRepository.findOne({
      where: { id: subscriptionId },
      relations: ['plan', 'plan.limits'],
    });

    if (!result) {
      throw new NotFoundException('Failed to update subscription');
    }

    return result;
  }

  // Feature Access Control
  async hasFeature(userId: string, feature: FeatureType): Promise<boolean> {
    const subscription = await this.getCurrentSubscription(userId);

    if (!subscription) {
      // Default to free plan features for users without subscriptions
      const freePlan = await this.getPlanByType(PlanType.FREE);
      return freePlan.features.includes(feature);
    }

    return subscription.plan.features.includes(feature);
  }

  // Limit Checking Methods
  async checkBusinessLimit(userId: string): Promise<{
    allowed: boolean;
    message?: string;
    currentCount?: number;
    limit?: number | null;
    planType?: PlanType;
  }> {
    const subscription = await this.getCurrentSubscription(userId);
    const plan =
      subscription?.plan || (await this.getPlanByType(PlanType.FREE));

    const businessLimit = plan.limits.find(
      (limit) => limit.limitType === LimitType.BUSINESSES_TOTAL,
    );
    const currentCount = await this.businessRepository.count({
      where: { ownerId: userId },
    });

    if (!businessLimit || businessLimit.limitValue === null) {
      return {
        allowed: true,
        currentCount,
        limit: null,
        planType: plan.planType,
      };
    }

    const allowed = currentCount < (businessLimit.limitValue || 0);

    return {
      allowed,
      currentCount,
      limit: businessLimit.limitValue,
      planType: plan.planType,
      message: allowed
        ? undefined
        : `You have reached the maximum number of businesses (${businessLimit.limitValue}) for your current plan.`,
    };
  }

  async checkServiceLimit(
    businessId: string,
    userId: string,
  ): Promise<{
    allowed: boolean;
    message?: string;
    currentCount?: number;
    limit?: number | null;
    planType?: PlanType;
  }> {
    const subscription = await this.getCurrentSubscription(userId);
    const plan =
      subscription?.plan || (await this.getPlanByType(PlanType.FREE));

    const serviceLimit = plan.limits.find(
      (limit) => limit.limitType === LimitType.SERVICES_TOTAL,
    );
    // Count only active services (isActive = true)
    const currentCount = await this.serviceRepository.count({
      where: {
        businessId,
        isActive: true,
      },
    });

    if (!serviceLimit || serviceLimit.limitValue === null) {
      return {
        allowed: true,
        currentCount,
        limit: null,
        planType: plan.planType,
      };
    }

    const allowed = currentCount < (serviceLimit.limitValue || 0);

    return {
      allowed,
      currentCount,
      limit: serviceLimit.limitValue,
      planType: plan.planType,
      message: allowed
        ? undefined
        : `You have reached the maximum number of active services (${serviceLimit.limitValue}) for your current plan.`,
    };
  }

  async checkSubAccountLimit(
    businessId: string,
    userId: string,
  ): Promise<{
    allowed: boolean;
    message?: string;
    currentCount?: number;
    limit?: number | null;
    planType?: PlanType;
  }> {
    const subscription = await this.getCurrentSubscription(userId);
    const plan =
      subscription?.plan || (await this.getPlanByType(PlanType.FREE));

    const subAccountLimit = plan.limits.find(
      (limit) => limit.limitType === LimitType.SUB_ACCOUNTS_TOTAL,
    );
    // Count only active sub-accounts (status = ACTIVE)
    const currentCount = await this.subAccountRepository.count({
      where: {
        businessId,
        status: SubAccountStatus.ACTIVE,
      },
    });

    if (!subAccountLimit || subAccountLimit.limitValue === null) {
      return {
        allowed: true,
        currentCount,
        limit: null,
        planType: plan.planType,
      };
    }

    const allowed = currentCount < (subAccountLimit.limitValue || 0);

    return {
      allowed,
      currentCount,
      limit: subAccountLimit.limitValue,
      planType: plan.planType,
      message: allowed
        ? undefined
        : `You have reached the maximum number of active sub-accounts (${subAccountLimit.limitValue}) for your current plan.`,
    };
  }

  async getLimitInfo(
    userId: string,
    limitType: LimitType,
  ): Promise<{
    currentCount: number;
    limit: number | null;
    planType: PlanType;
  }> {
    const subscription = await this.getCurrentSubscription(userId);
    const plan =
      subscription?.plan || (await this.getPlanByType(PlanType.FREE));

    const planLimit = plan.limits.find(
      (limit) => limit.limitType === limitType,
    );
    let currentCount = 0;

    switch (limitType) {
      case LimitType.BUSINESSES_TOTAL:
        currentCount = await this.businessRepository.count({
          where: { ownerId: userId },
        });
        break;
      case LimitType.SERVICES_TOTAL:
        // For services, count only active services across all user's businesses
        const userBusinesses = await this.businessRepository.find({
          where: { ownerId: userId },
          select: ['id'],
        });
        if (userBusinesses.length > 0) {
          currentCount = await this.serviceRepository.count({
            where: {
              businessId: In(userBusinesses.map((b) => b.id)),
              isActive: true,
            },
          });
        }
        break;
      case LimitType.SUB_ACCOUNTS_TOTAL:
        // For sub-accounts, count only active sub-accounts across all user's businesses
        const businesses = await this.businessRepository.find({
          where: { ownerId: userId },
          select: ['id'],
        });
        if (businesses.length > 0) {
          currentCount = await this.subAccountRepository.count({
            where: {
              businessId: In(businesses.map((b) => b.id)),
              status: SubAccountStatus.ACTIVE,
            },
          });
        }
        break;
    }

    return {
      currentCount,
      limit: planLimit?.limitValue || null,
      planType: plan.planType,
    };
  }

  // Subscription plan change with validation and usage tracking management
  async handleSubscriptionUpgrade(
    userId: string,
    newPlanType: PlanType,
  ): Promise<UserSubscription> {
    const subscription = await this.getCurrentSubscription(userId);
    if (!subscription) {
      throw new NotFoundException('No active subscription found');
    }

    const newPlan = await this.getPlanByType(newPlanType);
    if (!newPlan) {
      throw new NotFoundException(`Plan type ${newPlanType} not found`);
    }

    // Check if this is actually a change
    if (subscription.plan.planType === newPlanType) {
      throw new BadRequestException('User is already on this plan');
    }

    // Validate plan transition (prevent downgrades if usage exceeds new limits)
    await this.validatePlanTransition(subscription, newPlan);

    // Update the subscription
    const updatedSubscription = await this.updateSubscription(subscription.id, {
      planType: newPlanType,
    });

    // Reset usage tracking for monthly limits on plan change
    await this.resetMonthlyUsageTracking(subscription.id);

    return updatedSubscription;
  }

  // Helper method to validate if a plan transition is allowed
  private async validatePlanTransition(
    currentSubscription: UserSubscription,
    newPlan: SubscriptionPlan,
  ): Promise<void> {
    const userId = currentSubscription.userId;

    // Check current usage against new plan limits
    for (const newLimit of newPlan.limits) {
      if (newLimit.limitValue === null) continue; // Unlimited, no need to check

      let currentUsage = 0;

      // Calculate current usage based on limit type
      switch (newLimit.limitType) {
        case LimitType.BUSINESSES_TOTAL:
          currentUsage = await this.businessRepository.count({
            where: { ownerId: userId },
          });
          break;

        case LimitType.SERVICES_TOTAL:
          const userBusinesses = await this.businessRepository.find({
            where: { ownerId: userId },
            select: ['id'],
          });
          if (userBusinesses.length > 0) {
            currentUsage = await this.serviceRepository.count({
              where: {
                businessId: In(userBusinesses.map((b) => b.id)),
                isActive: true,
              },
            });
          }
          break;

        case LimitType.SUB_ACCOUNTS_TOTAL:
          const businesses = await this.businessRepository.find({
            where: { ownerId: userId },
            select: ['id'],
          });
          if (businesses.length > 0) {
            currentUsage = await this.subAccountRepository.count({
              where: {
                businessId: In(businesses.map((b) => b.id)),
                status: SubAccountStatus.ACTIVE,
              },
            });
          }
          break;

        // For BOOKINGS_PER_MONTH, we allow the transition since it's monthly
        case LimitType.BOOKINGS_PER_MONTH:
          continue;

        default:
          continue;
      }

      // Check if current usage exceeds new plan limits
      if (newLimit.limitValue !== undefined && currentUsage > newLimit.limitValue) {
        throw new BadRequestException(
          `Cannot downgrade to ${newPlan.planType} plan. Current ${newLimit.limitType} usage (${currentUsage}) exceeds the new plan limit (${newLimit.limitValue})`,
        );
      }
    }
  }

  // Helper method to reset monthly usage tracking on plan changes
  async resetMonthlyUsageTracking(subscriptionId: string): Promise<void> {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

    // Reset BOOKINGS_PER_MONTH tracking for the current month
    const existingUsage = await this.usageTrackingRepository.findOne({
      where: {
        subscriptionId,
        limitType: LimitType.BOOKINGS_PER_MONTH,
        periodStart: startOfMonth,
        periodEnd: endOfMonth,
      },
    });

    if (existingUsage) {
      existingUsage.resetUsage();
      await this.usageTrackingRepository.save(existingUsage);
    }
  }

  // Convenience methods for upgrades and downgrades
  async upgradeSubscription(
    userId: string,
    newPlanType: PlanType,
  ): Promise<UserSubscription> {
    return this.handleSubscriptionUpgrade(userId, newPlanType);
  }

  async downgradeSubscription(
    userId: string,
    newPlanType: PlanType,
  ): Promise<UserSubscription> {
    return this.handleSubscriptionUpgrade(userId, newPlanType);
  }

  // Schedule a downgrade to happen at end of billing period
  async scheduleDowngrade(
    userId: string,
    newPlanType: PlanType,
  ): Promise<UserSubscription> {
    const subscription = await this.getCurrentSubscription(userId);
    if (!subscription) {
      throw new NotFoundException('No active subscription found');
    }

    const newPlan = await this.getPlanByType(newPlanType);
    if (!newPlan) {
      throw new NotFoundException(`Plan type ${newPlanType} not found`);
    }

    // Check if this is actually a change
    if (subscription.plan.planType === newPlanType) {
      throw new BadRequestException('User is already on this plan');
    }

    // For downgrades, schedule it for the end of the billing period
    const downgradeDate = subscription.expiresAt || new Date();

    // Update subscription with scheduled downgrade info
    subscription.scheduledDowngradePlanId = newPlan.id;
    subscription.scheduledDowngradeAt = downgradeDate;

    return this.userSubscriptionRepository.save(subscription);
  }

  // Cancel a scheduled downgrade
  async cancelScheduledDowngrade(userId: string): Promise<UserSubscription> {
    const subscription = await this.getCurrentSubscription(userId);
    if (!subscription) {
      throw new NotFoundException('No active subscription found');
    }

    if (!subscription.scheduledDowngradePlanId) {
      throw new BadRequestException('No scheduled downgrade found');
    }

    subscription.scheduledDowngradePlanId = null;
    subscription.scheduledDowngradeAt = null;

    return this.userSubscriptionRepository.save(subscription);
  }

  // Process scheduled downgrades (called by cron job)
  async processScheduledDowngrades(): Promise<void> {
    const now = new Date();

    // Find subscriptions with scheduled downgrades that should be processed
    const subscriptions = await this.userSubscriptionRepository.find({
      where: {
        status: SubscriptionStatus.ACTIVE,
      },
      relations: ['plan'],
    });

    const subscriptionsToDowngrade = subscriptions.filter(
      sub => sub.scheduledDowngradeAt && sub.scheduledDowngradeAt <= now && sub.scheduledDowngradePlanId
    );

    for (const subscription of subscriptionsToDowngrade) {
      try {
        // Ensure we have a valid ID to query
        if (!subscription.scheduledDowngradePlanId) {
          console.error(`No scheduled downgrade plan ID for subscription ${subscription.id}`);
          continue;
        }

        const newPlan = await this.subscriptionPlanRepository.findOne({
          where: { id: subscription.scheduledDowngradePlanId },
        });

        if (!newPlan) {
          console.error(`Scheduled downgrade plan not found for subscription ${subscription.id}`);
          continue;
        }

        // Deactivate resources that exceed the new plan's limits
        await this.deactivateExceedingResources(subscription.userId, newPlan);

        // Update the subscription to the new plan
        subscription.planId = newPlan.id;
        subscription.plan = newPlan;
        subscription.scheduledDowngradePlanId = null;
        subscription.scheduledDowngradeAt = null;

        await this.userSubscriptionRepository.save(subscription);

        // Reset usage tracking
        await this.resetMonthlyUsageTracking(subscription.id);

        console.log(`Successfully processed downgrade for subscription ${subscription.id} to plan ${newPlan.planType}`);
      } catch (error) {
        console.error(`Error processing downgrade for subscription ${subscription.id}:`, error);
      }
    }
  }

  // Deactivate resources that exceed new plan limits
  async deactivateExceedingResources(
    userId: string,
    newPlan: SubscriptionPlan,
  ): Promise<void> {
    const planLimits = await this.planLimitRepository.find({
      where: { planId: newPlan.id },
    });

    for (const limit of planLimits) {
      if (limit.limitValue === null || limit.limitValue === undefined) continue; // Unlimited or no limit

      switch (limit.limitType) {
        case LimitType.BUSINESSES_TOTAL:
          await this.deactivateExcessBusinesses(userId, limit.limitValue);
          break;
        case LimitType.SERVICES_TOTAL:
          await this.deactivateExcessServices(userId, limit.limitValue);
          break;
        case LimitType.SUB_ACCOUNTS_TOTAL:
          await this.deactivateExcessSubAccounts(userId, limit.limitValue);
          break;
      }
    }
  }

  private async deactivateExcessBusinesses(userId: string, limit: number): Promise<void> {
    const businesses = await this.businessRepository.find({
      where: { ownerId: userId },
      order: { createdAt: 'DESC' }, // Keep newest, deactivate oldest
    });

    if (businesses.length > limit) {
      const businessesToDeactivate = businesses.slice(limit);
      for (const business of businessesToDeactivate) {
        business.isActive = false;
        await this.businessRepository.save(business);
      }
    }
  }

  private async deactivateExcessServices(userId: string, limit: number): Promise<void> {
    const businesses = await this.businessRepository.find({
      where: { ownerId: userId },
      select: ['id'],
    });

    if (businesses.length === 0) return;

    const services = await this.serviceRepository.find({
      where: {
        businessId: In(businesses.map((b) => b.id)),
        isActive: true,
      },
      order: { createdAt: 'DESC' }, // Keep newest, deactivate oldest
    });

    if (services.length > limit) {
      const servicesToDeactivate = services.slice(limit);
      for (const service of servicesToDeactivate) {
        service.isActive = false;
        await this.serviceRepository.save(service);
      }
    }
  }

  private async deactivateExcessSubAccounts(userId: string, limit: number): Promise<void> {
    const businesses = await this.businessRepository.find({
      where: { ownerId: userId },
      select: ['id'],
    });

    if (businesses.length === 0) return;

    const subAccounts = await this.subAccountRepository.find({
      where: {
        businessId: In(businesses.map((b) => b.id)),
        status: SubAccountStatus.ACTIVE,
      },
      order: { createdAt: 'DESC' }, // Keep newest, deactivate oldest
    });

    if (subAccounts.length > limit) {
      const subAccountsToDeactivate = subAccounts.slice(limit);
      for (const subAccount of subAccountsToDeactivate) {
        subAccount.status = SubAccountStatus.INACTIVE;
        await this.subAccountRepository.save(subAccount);
      }
    }
  }

  // Get available upgrade/downgrade options for a user
  async getAvailableUpgrades(userId: string): Promise<SubscriptionPlan[]> {
    const currentSubscription = await this.getCurrentSubscription(userId);
    if (!currentSubscription) {
      return this.getAllPlans();
    }

    const allPlans = await this.getAllPlans();
    return allPlans.filter(plan => plan.planType !== currentSubscription.plan.planType);
  }

  async cancelSubscription(userId: string): Promise<UserSubscription> {
    const subscription = await this.getCurrentSubscription(userId);
    if (!subscription) {
      throw new NotFoundException('No active subscription found');
    }

    // If user is already on FREE plan, just mark as cancelled
    if (subscription.plan.planType === PlanType.FREE) {
      return this.updateSubscription(subscription.id, {
        status: SubscriptionStatus.CANCELLED,
        cancelledAt: new Date().toISOString(),
      });
    }

    // For paid plans, schedule downgrade to FREE plan at period end
    const freePlan = await this.getPlanByType(PlanType.FREE);
    if (!freePlan) {
      throw new NotFoundException('Free plan not found');
    }

    const downgradeDate = subscription.expiresAt
      ? new Date(subscription.expiresAt)
      : new Date();

    subscription.scheduledDowngradePlanId = freePlan.id;
    subscription.scheduledDowngradeAt = downgradeDate;

    return this.userSubscriptionRepository.save(subscription);
  }

  // Helper method to get tracked usage for a specific limit type
  private async getTrackedUsage(
    subscriptionId: string,
    limitType: LimitType,
    periodStart: Date,
    periodEnd: Date,
  ): Promise<number | null> {
    const usage = await this.usageTrackingRepository.findOne({
      where: {
        subscriptionId,
        limitType,
        periodStart,
        periodEnd,
      },
    });

    return usage ? usage.currentUsage : null;
  }

  // User Usage Tracking
  async getUserUsage(userId: string): Promise<{
    limitType: LimitType;
    currentUsage: number;
    limitValue: number | null;
    isLimitReached: boolean;
    periodStart: Date;
    periodEnd: Date;
  }[]> {
    const subscription = await this.getCurrentSubscription(userId);
    const plan = subscription?.plan || (await this.getPlanByType(PlanType.FREE));

    const usageData: {
      limitType: LimitType;
      currentUsage: number;
      limitValue: number | null;
      isLimitReached: boolean;
      periodStart: Date;
      periodEnd: Date;
    }[] = [];

    // Get all limit types and calculate usage for each
    for (const planLimit of plan.limits) {
      try {
        let currentUsage = 0;
        let periodStart = new Date();
        let periodEnd = new Date();

        switch (planLimit.limitType) {
          case LimitType.BUSINESSES_TOTAL:
            currentUsage = await this.businessRepository.count({
              where: { ownerId: userId },
            });
            // For total limits, period covers all time
            periodStart = new Date(0); // Beginning of time
            periodEnd = new Date(); // Now
            break;

          case LimitType.SERVICES_TOTAL:
            const userBusinesses = await this.businessRepository.find({
              where: { ownerId: userId },
              select: ['id'],
            });
            if (userBusinesses.length > 0) {
              currentUsage = await this.serviceRepository.count({
                where: {
                  businessId: In(userBusinesses.map((b) => b.id)),
                  isActive: true,
                },
              });
            }
            // For total limits, period covers all time
            periodStart = new Date(0);
            periodEnd = new Date();
            break;

          case LimitType.SUB_ACCOUNTS_TOTAL:
            const businesses = await this.businessRepository.find({
              where: { ownerId: userId },
              select: ['id'],
            });
            if (businesses.length > 0) {
              currentUsage = await this.subAccountRepository.count({
                where: {
                  businessId: In(businesses.map((b) => b.id)),
                  status: SubAccountStatus.ACTIVE,
                },
              });
            }
            // For total limits, period covers all time
            periodStart = new Date(0);
            periodEnd = new Date();
            break;

          case LimitType.BOOKINGS_PER_MONTH:
            const now = new Date();
            periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
            periodEnd = new Date(
              now.getFullYear(),
              now.getMonth() + 1,
              0,
              23,
              59,
              59,
              999,
            );

            // Try to get tracked usage first (only if subscription exists)
            const trackedUsage = subscription ? await this.getTrackedUsage(
              subscription.id,
              LimitType.BOOKINGS_PER_MONTH,
              periodStart,
              periodEnd,
            ) : null;

            if (trackedUsage !== null) {
              currentUsage = trackedUsage;
            } else {
              // Fall back to calculated usage
              const businessesForBookings = await this.businessRepository.find({
                where: { ownerId: userId },
                select: ['id'],
              });

              if (businessesForBookings.length > 0) {
                currentUsage = await this.bookingRepository.count({
                  where: {
                    businessId: In(businessesForBookings.map((b) => b.id)),
                    createdAt: Between(periodStart, periodEnd),
                  },
                });
              }
            }
            break;

          case LimitType.BOOKING_HISTORY_DAYS:
            // This is a time-based limit, not a count
            currentUsage = 0;
            periodStart = new Date();
            periodEnd = new Date();
            break;

          default:
            currentUsage = 0;
            periodStart = new Date();
            periodEnd = new Date();
            break;
        }

        const isLimitReached =
          planLimit.limitValue !== null &&
          currentUsage >= (planLimit.limitValue || 0);

        usageData.push({
          limitType: planLimit.limitType,
          currentUsage,
          limitValue: planLimit.limitValue ?? null,
          isLimitReached,
          periodStart,
          periodEnd,
        });
      } catch (error) {
        console.error(`Error calculating usage for ${planLimit.limitType}:`, error);
        // Add fallback data to prevent API failure
        usageData.push({
          limitType: planLimit.limitType,
          currentUsage: 0,
          limitValue: planLimit.limitValue ?? null,
          isLimitReached: false,
          periodStart: new Date(),
          periodEnd: new Date(),
        });
      }
    }

    return usageData;
  }

  async checkLimit(
    userId: string,
    limitType: LimitType,
    businessId?: string,
  ): Promise<{
    allowed: boolean;
    currentUsage: number;
    limitValue: number | null;
    message?: string;
  }> {
    const subscription = await this.getCurrentSubscription(userId);

    if (!subscription) {
      return {
        allowed: false,
        currentUsage: 0,
        limitValue: null,
        message: 'No active subscription found',
      };
    }

    // Find the limit for this feature in the user's plan
    const planLimit = subscription.plan.limits.find(
      (limit) => limit.limitType === limitType,
    );

    if (!planLimit) {
      // If no limit is defined for this feature, allow unlimited usage
      return {
        allowed: true,
        currentUsage: 0,
        limitValue: null,
        message: 'No limit defined - unlimited usage',
      };
    }

    // If limitValue is null, it means unlimited
    if (planLimit.limitValue === null) {
      return {
        allowed: true,
        currentUsage: 0,
        limitValue: null,
        message: 'Unlimited usage allowed',
      };
    }

    // Check current usage based on limit type
    let currentUsage = 0;

    try {
      switch (limitType) {
        case LimitType.BUSINESSES_TOTAL:
          currentUsage = await this.businessRepository.count({
            where: { ownerId: userId },
          });
          break;

        case LimitType.SERVICES_TOTAL:
          if (businessId) {
            currentUsage = await this.serviceRepository.count({
              where: { businessId },
            });
          } else {
            // Count across all user's businesses
            const businesses = await this.businessRepository.find({
              where: { ownerId: userId },
              select: ['id'],
            });
            const businessIds = businesses.map((b) => b.id);
            if (businessIds.length > 0) {
              currentUsage = await this.serviceRepository.count({
                where: { businessId: In(businessIds) },
              });
            }
          }
          break;

        case LimitType.SUB_ACCOUNTS_TOTAL:
          if (businessId) {
            currentUsage = await this.subAccountRepository.count({
              where: {
                businessId,
                status: In([
                  SubAccountStatus.ACTIVE,
                  SubAccountStatus.PENDING_ACTIVATION,
                ]),
              },
            });
          } else {
            // Count across all user's businesses
            const businesses = await this.businessRepository.find({
              where: { ownerId: userId },
              select: ['id'],
            });
            const businessIds = businesses.map((b) => b.id);
            if (businessIds.length > 0) {
              currentUsage = await this.subAccountRepository.count({
                where: {
                  businessId: In(businessIds),
                  status: In([
                    SubAccountStatus.ACTIVE,
                    SubAccountStatus.PENDING_ACTIVATION,
                  ]),
                },
              });
            }
          }
          break;

        case LimitType.BOOKINGS_PER_MONTH:
          const now = new Date();
          const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
          const endOfMonth = new Date(
            now.getFullYear(),
            now.getMonth() + 1,
            0,
            23,
            59,
            59,
            999,
          );

          // Try to get tracked usage first for real-time enforcement
          const monthlyTrackedUsage = await this.getTrackedUsage(
            subscription.id,
            LimitType.BOOKINGS_PER_MONTH,
            startOfMonth,
            endOfMonth,
          );

          if (monthlyTrackedUsage !== null) {
            currentUsage = monthlyTrackedUsage;
          } else {
            // Fall back to calculated usage
            if (businessId) {
              currentUsage = await this.bookingRepository.count({
                where: {
                  businessId,
                  createdAt: Between(startOfMonth, endOfMonth),
                },
              });
            } else {
              // Count across all user's businesses for current month
              const businesses = await this.businessRepository.find({
                where: { ownerId: userId },
                select: ['id'],
              });

              if (businesses.length > 0) {
                currentUsage = await this.bookingRepository.count({
                  where: {
                    businessId: In(businesses.map((b) => b.id)),
                    createdAt: Between(startOfMonth, endOfMonth),
                  },
                });
              }
            }
          }
          break;

        case LimitType.BOOKING_HISTORY_DAYS:
          // This is a time-based limit, not a count limit
          return {
            allowed: true,
            currentUsage: 0,
            limitValue: planLimit.limitValue ?? null,
            message: 'History limit applied at query time',
          };

        default:
          return {
            allowed: true,
            currentUsage: 0,
            limitValue: planLimit.limitValue ?? null,
            message: 'Unknown limit type',
          };
      }

      const allowed = currentUsage < (planLimit.limitValue ?? 0);

      return {
        allowed,
        currentUsage,
        limitValue: planLimit.limitValue ?? null,
        message: allowed
          ? `Usage: ${currentUsage}/${planLimit.limitValue ?? 'unlimited'}`
          : `Limit exceeded: ${currentUsage}/${planLimit.limitValue ?? 'unlimited'}`,
      };
    } catch (error) {
      // Log error but don't block the operation
      console.error('Error checking subscription limit:', error);
      return {
        allowed: true,
        currentUsage: 0,
        limitValue: planLimit.limitValue ?? null,
        message: 'Error checking limit - allowing operation',
      };
    }
  }

  // Real-time limit enforcement - checks and potentially increments usage
  async enforceLimit(
    userId: string,
    limitType: LimitType,
    businessId?: string,
    incrementBy: number = 1,
  ): Promise<{
    allowed: boolean;
    currentUsage: number;
    limitValue: number | null;
    message?: string;
    wouldExceedLimit?: boolean;
  }> {
    const limitCheck = await this.checkLimit(userId, limitType, businessId);

    if (!limitCheck.allowed) {
      return {
        ...limitCheck,
        wouldExceedLimit: false,
      };
    }

    // Check if the proposed increment would exceed the limit
    const wouldExceedLimit =
      limitCheck.limitValue !== null &&
      (limitCheck.currentUsage + incrementBy) > limitCheck.limitValue;

    if (wouldExceedLimit) {
      return {
        allowed: false,
        currentUsage: limitCheck.currentUsage,
        limitValue: limitCheck.limitValue,
        wouldExceedLimit: true,
        message: `This action would exceed your ${limitType} limit of ${limitCheck.limitValue}. Current usage: ${limitCheck.currentUsage}`,
      };
    }

    // If we're here, the action is allowed and within limits
    // For tracked usage types, increment the usage
    if (limitType === LimitType.BOOKINGS_PER_MONTH) {
      try {
        await this.incrementUsage(userId, limitType, businessId, incrementBy);
      } catch (error) {
        // If increment fails, still allow the action but log the error
        console.error('Failed to increment usage tracking:', error);
      }
    }

    return {
      allowed: true,
      currentUsage: limitCheck.currentUsage + incrementBy,
      limitValue: limitCheck.limitValue,
      wouldExceedLimit: false,
      message: 'Action allowed',
    };
  }

  async incrementUsage(
    userId: string,
    limitType: LimitType,
    businessId?: string,
    incrementBy: number = 1,
  ): Promise<void> {
    const subscription = await this.getCurrentSubscription(userId);
    if (!subscription) {
      throw new NotFoundException('User subscription not found');
    }

    // Get the current period based on billing cycle
    const now = new Date();
    let periodStart: Date, periodEnd: Date;

    if (subscription.billingCycle === 'monthly') {
      periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
      periodEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
    } else {
      // Yearly billing cycle
      periodStart = new Date(now.getFullYear(), 0, 1);
      periodEnd = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
    }

    // Find or create usage tracking record for this period
    let usage = await this.usageTrackingRepository.findOne({
      where: {
        subscriptionId: subscription.id,
        limitType,
        periodStart,
        periodEnd,
      },
    });

    if (!usage) {
      // Create new usage tracking record
      usage = this.usageTrackingRepository.create({
        subscriptionId: subscription.id,
        limitType,
        currentUsage: 0,
        periodStart,
        periodEnd,
        metadata: businessId ? { businessId } : undefined,
      });
    }

    // Check if we need to reset for a new period
    if (usage.shouldResetForNewPeriod()) {
      usage.setNewPeriod(periodStart, periodEnd);
    }

    // Increment usage
    usage.incrementUsage(incrementBy);

    // Save the updated usage
    await this.usageTrackingRepository.save(usage);
  }

  // Admin Analytics
  async getSubscriptionAnalytics(): Promise<{
    totalSubscriptions: number;
    activeSubscriptions: number;
    subscriptionsByPlan: { planType: string; count: number }[];
    subscriptionsByStatus: { status: string; count: number }[];
    recentSubscriptions: number;
    churnRate: number;
  }> {
    const totalSubscriptions = await this.userSubscriptionRepository.count();

    const activeSubscriptions = await this.userSubscriptionRepository.count({
      where: {
        status: SubscriptionStatus.ACTIVE,
        expiresAt: MoreThan(new Date()),
      },
    });

    // Subscriptions by plan type
    const subscriptionsByPlan = await this.userSubscriptionRepository
      .createQueryBuilder('subscription')
      .leftJoin('subscription.plan', 'plan')
      .select('plan.planType', 'planType')
      .addSelect('COUNT(*)', 'count')
      .groupBy('plan.planType')
      .getRawMany();

    // Subscriptions by status
    const subscriptionsByStatus = await this.userSubscriptionRepository
      .createQueryBuilder('subscription')
      .select('subscription.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .groupBy('subscription.status')
      .getRawMany();

    // Recent subscriptions (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const recentSubscriptions = await this.userSubscriptionRepository.count({
      where: {
        createdAt: MoreThan(thirtyDaysAgo),
      },
    });

    // Simple churn rate calculation (cancelled in last 30 days / total active at start of period)
    const cancelledRecently = await this.userSubscriptionRepository.count({
      where: {
        status: SubscriptionStatus.CANCELLED,
        cancelledAt: MoreThan(thirtyDaysAgo),
      },
    });

    const churnRate =
      activeSubscriptions > 0
        ? (cancelledRecently / activeSubscriptions) * 100
        : 0;

    return {
      totalSubscriptions,
      activeSubscriptions,
      subscriptionsByPlan: subscriptionsByPlan.map((item) => ({
        planType: item.planType,
        count: parseInt(item.count, 10),
      })),
      subscriptionsByStatus: subscriptionsByStatus.map((item) => ({
        status: item.status,
        count: parseInt(item.count, 10),
      })),
      recentSubscriptions,
      churnRate: Math.round(churnRate * 100) / 100, // Round to 2 decimal places
    };
  }

  // Stripe Integration Methods
  async updateSubscriptionStatus(
    stripeSubscriptionId: string,
    status: SubscriptionStatus,
    metadata?: {
      cancelledAt?: Date;
      expiresAt?: Date;
      startedAt?: Date;
    }
  ): Promise<UserSubscription | null> {
    const subscription = await this.userSubscriptionRepository.findOne({
      where: { stripeSubscriptionId },
    });

    if (!subscription) {
      return null;
    }

    subscription.status = status;

    if (metadata) {
      if (metadata.cancelledAt) {
        subscription.cancelledAt = metadata.cancelledAt;
      }
      if (metadata.expiresAt) {
        subscription.expiresAt = metadata.expiresAt;
      }
      if (metadata.startedAt) {
        subscription.startedAt = metadata.startedAt;
      }
    }

    return await this.userSubscriptionRepository.save(subscription);
  }

  async getSubscriptionByStripeId(stripeSubscriptionId: string): Promise<UserSubscription | null> {
    return await this.userSubscriptionRepository.findOne({
      where: { stripeSubscriptionId },
      relations: ['plan', 'plan.limits'],
    });
  }

  async syncStripeSubscription(
    stripeSubscriptionId: string,
    stripeData: {
      status: string;
      currentPeriodStart: number;
      currentPeriodEnd?: number;
      canceledAt?: number;
      cancelAtPeriodEnd?: boolean;
    }
  ): Promise<UserSubscription | null> {
    const subscription = await this.getSubscriptionByStripeId(stripeSubscriptionId);

    if (!subscription) {
      return null;
    }

    // Map Stripe status to local status
    let localStatus: SubscriptionStatus;
    switch (stripeData.status) {
      case 'active':
        localStatus = SubscriptionStatus.ACTIVE;
        break;
      case 'past_due':
        localStatus = SubscriptionStatus.PAST_DUE;
        break;
      case 'canceled':
      case 'unpaid':
        localStatus = SubscriptionStatus.CANCELLED;
        break;
      case 'trialing':
        localStatus = SubscriptionStatus.TRIAL;
        break;
      case 'incomplete':
      case 'incomplete_expired':
        localStatus = SubscriptionStatus.PENDING;
        break;
      default:
        localStatus = SubscriptionStatus.PENDING;
    }

    // Don't change status to CANCELLED if we have a scheduled downgrade pending
    // (keep it ACTIVE until the scheduled date arrives)
    if (localStatus === SubscriptionStatus.CANCELLED && subscription.scheduledDowngradePlanId) {
      // Keep as ACTIVE until scheduled downgrade is processed
      localStatus = SubscriptionStatus.ACTIVE;
    }

    subscription.status = localStatus;

    // Only update startedAt if we have a valid timestamp
    if (stripeData.currentPeriodStart && !isNaN(stripeData.currentPeriodStart)) {
      subscription.startedAt = new Date(stripeData.currentPeriodStart * 1000);
    }

    if (stripeData.currentPeriodEnd && !isNaN(stripeData.currentPeriodEnd)) {
      subscription.expiresAt = new Date(stripeData.currentPeriodEnd * 1000);
    }

    // Only update cancelledAt if status is actually CANCELLED (not scheduled downgrade)
    if (stripeData.canceledAt && !isNaN(stripeData.canceledAt) && !subscription.scheduledDowngradePlanId) {
      subscription.cancelledAt = new Date(stripeData.canceledAt * 1000);
    } else if (localStatus === SubscriptionStatus.CANCELLED && !subscription.cancelledAt && !subscription.scheduledDowngradePlanId) {
      subscription.cancelledAt = new Date();
    } else if (localStatus !== SubscriptionStatus.CANCELLED && !subscription.scheduledDowngradePlanId) {
      subscription.cancelledAt = null;
    }

    // Update cancel_at_period_end flag
    subscription.cancelAtPeriodEnd = stripeData.cancelAtPeriodEnd ?? false;

    return await this.userSubscriptionRepository.save(subscription);
  }

  async getBillingHistory(userId: string): Promise<{
    id: string;
    date: string;
    description: string;
    amount: number;
    status: 'paid' | 'pending' | 'failed';
    planName: string;
    billingCycle: 'monthly' | 'yearly';
  }[]> {
    // Get all subscriptions for the user (including expired ones)
    const subscriptions = await this.userSubscriptionRepository.find({
      where: { userId },
      relations: ['plan'],
      order: { createdAt: 'DESC' },
    });

    // Map subscriptions to billing history records
    const billingHistory = subscriptions.map(subscription => {
      const planName = this.getPlanDisplayName(subscription.plan.planType);
      const amount = (subscription.billingCycle === 'yearly'
        ? subscription.plan.priceYearly
        : subscription.plan.priceMonthly) || 0;

      // Determine status based on subscription status
      let status: 'paid' | 'pending' | 'failed';
      switch (subscription.status) {
        case SubscriptionStatus.ACTIVE:
          status = 'paid';
          break;
        case SubscriptionStatus.PAST_DUE:
          status = 'pending';
          break;
        case SubscriptionStatus.CANCELLED:
          status = subscription.cancelledAt ? 'paid' : 'failed';
          break;
        default:
          status = 'pending';
      }

      return {
        id: subscription.id,
        date: subscription.startedAt.toISOString(),
        description: `${planName} Plan - ${subscription.billingCycle === 'yearly' ? 'Annual' : 'Monthly'} billing`,
        amount,
        status,
        planName,
        billingCycle: subscription.billingCycle,
      };
    });

    return billingHistory;
  }

  async getInvoices(userId: string): Promise<Invoice[]> {
    return this.invoiceRepository.find({
      where: { userId },
      order: { createdAtStripe: 'DESC' },
    });
  }

  async getInvoice(invoiceId: string, userId: string): Promise<Invoice> {
    const invoice = await this.invoiceRepository.findOne({
      where: { id: invoiceId, userId },
    });

    if (!invoice) {
      throw new NotFoundException('Invoice not found');
    }

    return invoice;
  }

  // Payment Failure and Grace Period Management
  async processGracePeriodExpiration(): Promise<void> {
    const now = new Date();

    // Find subscriptions where grace period has expired
    const expiredGracePeriodSubscriptions = await this.userSubscriptionRepository
      .createQueryBuilder('subscription')
      .leftJoinAndSelect('subscription.plan', 'plan')
      .where('subscription.gracePeriodEndsAt IS NOT NULL')
      .andWhere('subscription.gracePeriodEndsAt <= :now', { now })
      .andWhere('subscription.status = :status', { status: SubscriptionStatus.PAST_DUE })
      .getMany();

    this.logger.log(`Processing ${expiredGracePeriodSubscriptions.length} subscriptions with expired grace periods`);

    for (const subscription of expiredGracePeriodSubscriptions) {
      try {
        await this.downgradeToFreePlan(subscription.userId, subscription);
      } catch (error) {
        this.logger.error(`Failed to process grace period expiration for subscription ${subscription.id}:`, error);
      }
    }
  }

  async downgradeToFreePlan(userId: string, subscription?: UserSubscription | null): Promise<void> {
    if (!subscription) {
      subscription = await this.getCurrentSubscription(userId);
    }

    if (!subscription) {
      this.logger.warn(`No subscription found for user ${userId}`);
      return;
    }

    const freePlan = await this.getPlanByType(PlanType.FREE);

    // Deactivate resources that exceed free plan limits
    await this.deactivateExceedingResources(userId, freePlan);

    // Update subscription to free plan
    subscription.planId = freePlan.id;
    subscription.status = SubscriptionStatus.ACTIVE;
    subscription.paymentFailedAt = null;
    subscription.paymentFailureCount = 0;
    subscription.lastPaymentAttemptAt = null;
    subscription.gracePeriodEndsAt = null;
    subscription.expiresAt = null; // Free plan doesn't expire

    await this.userSubscriptionRepository.save(subscription);

    this.logger.log(`Downgraded user ${userId} to free plan due to payment failure`);

    // TODO: Send downgrade notification email via PaymentNotificationService
  }

  async sendGracePeriodWarnings(): Promise<void> {
    const now = new Date();
    const threeDaysFromNow = new Date(now);
    threeDaysFromNow.setDate(threeDaysFromNow.getDate() + 3);

    // Find subscriptions with grace period ending in 3 days
    const subscriptionsNearingExpiration = await this.userSubscriptionRepository
      .createQueryBuilder('subscription')
      .leftJoinAndSelect('subscription.plan', 'plan')
      .where('subscription.gracePeriodEndsAt IS NOT NULL')
      .andWhere('subscription.gracePeriodEndsAt > :now', { now })
      .andWhere('subscription.gracePeriodEndsAt <= :threeDays', { threeDays: threeDaysFromNow })
      .andWhere('subscription.status = :status', { status: SubscriptionStatus.PAST_DUE })
      .getMany();

    this.logger.log(`Sending grace period warnings to ${subscriptionsNearingExpiration.length} subscriptions`);

    for (const subscription of subscriptionsNearingExpiration) {
      try {
        // TODO: Send warning email via PaymentNotificationService
        this.logger.log(`Would send grace period warning for subscription ${subscription.id}`);
      } catch (error) {
        this.logger.error(`Failed to send grace period warning for subscription ${subscription.id}:`, error);
      }
    }
  }
}
