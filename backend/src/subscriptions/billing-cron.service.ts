import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, LessThan } from 'typeorm';
import { UserSubscription } from './entities/user-subscription.entity';
import { SubscriptionStatus } from './enum/subscription-status.enum';
import { BillingEmailService } from './billing-email.service';
import { UsersService } from '../users/users.service';
import { SubscriptionsService } from './subscriptions.service';

@Injectable()
export class BillingCronService {
  private readonly logger = new Logger(BillingCronService.name);

  constructor(
    @InjectRepository(UserSubscription)
    private userSubscriptionRepository: Repository<UserSubscription>,
    private billingEmailService: BillingEmailService,
    private usersService: UsersService,
    private subscriptionsService: SubscriptionsService,
  ) {}

  /**
   * Check for expired subscriptions every day at midnight
   * Updates subscription status when expiration date has passed
   */
  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async handleExpiredSubscriptions() {
    this.logger.log('Running expired subscriptions check...');

    try {
      const now = new Date();

      // Find all active subscriptions that have expired
      const expiredSubscriptions = await this.userSubscriptionRepository.find({
        where: {
          status: SubscriptionStatus.ACTIVE,
          expiresAt: LessThan(now),
        },
        relations: ['plan'],
      });

      this.logger.log(`Found ${expiredSubscriptions.length} expired subscriptions`);

      for (const subscription of expiredSubscriptions) {
        try {
          subscription.status = SubscriptionStatus.EXPIRED;
          subscription.cancelledAt = now;
          await this.userSubscriptionRepository.save(subscription);

          this.logger.log(
            `Expired subscription ${subscription.id} for user ${subscription.userId}`,
          );

          // Send expiration notification email
          const user = await this.usersService.findOne(subscription.userId);
          if (user) {
            await this.billingEmailService.sendSubscriptionExpiredEmail({
              userId: user.id,
              userName: user.name,
              userEmail: user.email,
              subscription,
              plan: subscription.plan,
            });
          }
        } catch (error) {
          this.logger.error(
            `Failed to expire subscription ${subscription.id}:`,
            error,
          );
        }
      }

      this.logger.log('Expired subscriptions check completed');
    } catch (error) {
      this.logger.error('Error in handleExpiredSubscriptions:', error);
    }
  }

  /**
   * Check for subscriptions expiring soon (within 7 days)
   * Sends reminder emails to users
   * Runs every day at 9 AM
   */
  @Cron(CronExpression.EVERY_DAY_AT_9AM)
  async handleExpiringSubscriptions() {
    this.logger.log('Running expiring subscriptions check...');

    try {
      const now = new Date();
      const sevenDaysFromNow = new Date();
      sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);

      // Find active subscriptions expiring within 7 days
      const expiringSubscriptions = await this.userSubscriptionRepository
        .createQueryBuilder('subscription')
        .where('subscription.status = :status', {
          status: SubscriptionStatus.ACTIVE,
        })
        .andWhere('subscription.expiresAt > :now', { now })
        .andWhere('subscription.expiresAt <= :sevenDays', {
          sevenDays: sevenDaysFromNow,
        })
        .leftJoinAndSelect('subscription.plan', 'plan')
        .getMany();

      this.logger.log(
        `Found ${expiringSubscriptions.length} subscriptions expiring soon`,
      );

      for (const subscription of expiringSubscriptions) {
        try {
          // Send expiration reminder email
          const user = await this.usersService.findOne(subscription.userId);
          if (user) {
            await this.billingEmailService.sendExpirationReminderEmail({
              userId: user.id,
              userName: user.name,
              userEmail: user.email,
              subscription,
              plan: subscription.plan,
            });

            this.logger.log(
              `Reminder sent for subscription ${subscription.id} expiring on ${subscription.expiresAt}`,
            );
          }
        } catch (error) {
          this.logger.error(
            `Failed to send reminder for subscription ${subscription.id}:`,
            error,
          );
        }
      }

      this.logger.log('Expiring subscriptions check completed');
    } catch (error) {
      this.logger.error('Error in handleExpiringSubscriptions:', error);
    }
  }

  /**
   * Check for past due subscriptions
   * Runs every 6 hours
   */
  @Cron(CronExpression.EVERY_6_HOURS)
  async handlePastDueSubscriptions() {
    this.logger.log('Running past due subscriptions check...');

    try {
      // Find subscriptions that are past due
      const pastDueSubscriptions = await this.userSubscriptionRepository.find({
        where: {
          status: SubscriptionStatus.PAST_DUE,
        },
        relations: ['plan'],
      });

      this.logger.log(
        `Found ${pastDueSubscriptions.length} past due subscriptions`,
      );

      const gracePeriodDays = 3; // Grace period before cancellation
      const now = new Date();

      for (const subscription of pastDueSubscriptions) {
        try {
          // Check if grace period has expired
          if (subscription.updatedAt) {
            const daysPastDue = Math.floor(
              (now.getTime() - subscription.updatedAt.getTime()) /
                (1000 * 60 * 60 * 24),
            );

            if (daysPastDue >= gracePeriodDays) {
              // Cancel subscription after grace period
              subscription.status = SubscriptionStatus.CANCELLED;
              subscription.cancelledAt = now;
              await this.userSubscriptionRepository.save(subscription);

              this.logger.log(
                `Cancelled past due subscription ${subscription.id} after ${daysPastDue} days`,
              );

              // Send cancellation notification email
              const user = await this.usersService.findOne(subscription.userId);
              if (user) {
                await this.billingEmailService.sendSubscriptionCancelledEmail({
                  userId: user.id,
                  userName: user.name,
                  userEmail: user.email,
                  subscription,
                  plan: subscription.plan,
                });
              }
            } else {
              // Send payment reminder
              this.logger.log(
                `Sending payment reminder for subscription ${subscription.id} (${daysPastDue} days past due)`,
              );

              // Send payment reminder email
              const user = await this.usersService.findOne(subscription.userId);
              if (user) {
                await this.billingEmailService.sendPaymentFailedEmail({
                  userId: user.id,
                  userName: user.name,
                  userEmail: user.email,
                  subscription,
                  plan: subscription.plan,
                });
              }
            }
          }
        } catch (error) {
          this.logger.error(
            `Failed to process past due subscription ${subscription.id}:`,
            error,
          );
        }
      }

      this.logger.log('Past due subscriptions check completed');
    } catch (error) {
      this.logger.error('Error in handlePastDueSubscriptions:', error);
    }
  }

  /**
   * Sync subscription statuses with Stripe
   * Runs every hour
   */
  @Cron(CronExpression.EVERY_HOUR)
  async syncStripeSubscriptions() {
    this.logger.log('Running Stripe subscription sync...');

    try {
      // Find subscriptions with Stripe IDs
      const subscriptionsToSync = await this.userSubscriptionRepository.find({
        where: [
          { status: SubscriptionStatus.ACTIVE },
          { status: SubscriptionStatus.PENDING },
          { status: SubscriptionStatus.TRIAL },
        ],
        relations: ['plan'],
      });

      const stripeSubscriptions = subscriptionsToSync.filter(
        (sub) => sub.stripeSubscriptionId,
      );

      this.logger.log(
        `Found ${stripeSubscriptions.length} subscriptions to sync with Stripe`,
      );

      // TODO: Implement Stripe sync logic
      // This would require injecting StripeService and calling Stripe API
      // to check current subscription status

      this.logger.log('Stripe subscription sync completed');
    } catch (error) {
      this.logger.error('Error in syncStripeSubscriptions:', error);
    }
  }

  /**
   * Process scheduled downgrades
   * Runs every hour
   */
  @Cron(CronExpression.EVERY_HOUR)
  async processScheduledDowngrades() {
    this.logger.log('Running scheduled downgrades check...');

    try {
      await this.subscriptionsService.processScheduledDowngrades();
      this.logger.log('Scheduled downgrades processing completed');
    } catch (error) {
      this.logger.error('Error in processScheduledDowngrades:', error);
    }
  }

  /**
   * Process grace period expirations
   * Runs every 6 hours to check for expired grace periods
   */
  @Cron(CronExpression.EVERY_6_HOURS)
  async processGracePeriodExpirations() {
    this.logger.log('Running grace period expiration check...');

    try {
      await this.subscriptionsService.processGracePeriodExpiration();
      this.logger.log('Grace period expiration processing completed');
    } catch (error) {
      this.logger.error('Error in processGracePeriodExpirations:', error);
    }
  }

  /**
   * Send grace period warnings
   * Runs once a day to warn users about upcoming grace period expiration
   */
  @Cron(CronExpression.EVERY_DAY_AT_9AM)
  async sendGracePeriodWarnings() {
    this.logger.log('Running grace period warnings check...');

    try {
      await this.subscriptionsService.sendGracePeriodWarnings();
      this.logger.log('Grace period warnings sent');
    } catch (error) {
      this.logger.error('Error in sendGracePeriodWarnings:', error);
    }
  }

  /**
   * Clean up old cancelled subscriptions
   * Runs once a week on Sunday at 2 AM
   */
  @Cron('0 2 * * 0') // Every Sunday at 2 AM
  async cleanupOldSubscriptions() {
    this.logger.log('Running old subscriptions cleanup...');

    try {
      const sixMonthsAgo = new Date();
      sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

      // Find cancelled subscriptions older than 6 months
      const oldSubscriptions = await this.userSubscriptionRepository
        .createQueryBuilder('subscription')
        .where('subscription.status = :status', {
          status: SubscriptionStatus.CANCELLED,
        })
        .andWhere('subscription.cancelledAt < :sixMonthsAgo', { sixMonthsAgo })
        .getMany();

      this.logger.log(
        `Found ${oldSubscriptions.length} old cancelled subscriptions`,
      );

      // Archive or soft delete old subscriptions
      // For now, just log them
      for (const subscription of oldSubscriptions) {
        this.logger.log(
          `Old subscription found: ${subscription.id} cancelled on ${subscription.cancelledAt}`,
        );
        // TODO: Implement archival logic if needed
      }

      this.logger.log('Old subscriptions cleanup completed');
    } catch (error) {
      this.logger.error('Error in cleanupOldSubscriptions:', error);
    }
  }
}