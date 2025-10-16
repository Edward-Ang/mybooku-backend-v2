import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { EmailTemplateService } from '../common/services/email-template.service';
import { UserSubscription } from './entities/user-subscription.entity';
import { Business } from '../business/entities/business.entity';
import { InAppNotificationService } from '../notifications/in-app-notification.service';
import { NotificationType } from '../notifications/enum';
import { EmailNotificationQueue } from '../bull/queues/email-notification.queue';
import { InAppNotificationQueue } from '../bull/queues/in-app-notification.queue';

export enum PaymentFailureStage {
  FIRST_ATTEMPT = 'first_attempt',
  SECOND_ATTEMPT = 'second_attempt',
  THIRD_ATTEMPT = 'third_attempt',
  FINAL_ATTEMPT = 'final_attempt',
  GRACE_PERIOD_WARNING = 'grace_period_warning',
  FINAL_DOWNGRADE = 'final_downgrade',
}

@Injectable()
export class PaymentNotificationService {
  private readonly logger = new Logger(PaymentNotificationService.name);

  constructor(
    private readonly emailTemplateService: EmailTemplateService,
    private readonly configService: ConfigService,
    private readonly inAppNotificationService: InAppNotificationService,
    private readonly emailNotificationQueue: EmailNotificationQueue,
    private readonly inAppNotificationQueue: InAppNotificationQueue,
    @InjectRepository(Business)
    private readonly businessRepository: Repository<Business>,
  ) {}

  /**
   * Send payment failure notification based on the stage
   */
  async sendPaymentFailureNotification(
    subscription: UserSubscription,
    userEmail: string,
    userName: string,
    stage: PaymentFailureStage,
    attemptCount: number,
  ): Promise<void> {
    try {
      const frontendUrl = this.configService.get<string>('FRONTEND_URL') || 'http://localhost:3000';

      let emailData;
      let subject: string;

      switch (stage) {
        case PaymentFailureStage.FIRST_ATTEMPT:
          subject = "We couldn't process your payment";
          emailData = {
            userName,
            planName: subscription.plan.name,
            attemptCount,
            message: "We weren't able to process your recent payment. Don't worry, we'll automatically retry in a few days.",
            tone: 'reassuring',
            updatePaymentUrl: `${frontendUrl}/billing?action=update-payment`,
            showRetryInfo: true,
            retryMessage: "We'll automatically retry your payment in 1-3 days.",
          };
          break;

        case PaymentFailureStage.SECOND_ATTEMPT:
          subject = "Payment retry unsuccessful";
          emailData = {
            userName,
            planName: subscription.plan.name,
            attemptCount,
            message: "We tried processing your payment again, but it didn't go through. We'll keep trying, but you can also update your payment method now.",
            tone: 'concerned',
            updatePaymentUrl: `${frontendUrl}/billing?action=update-payment`,
            showRetryInfo: true,
            retryMessage: "We'll retry again in 3-5 days.",
          };
          break;

        case PaymentFailureStage.THIRD_ATTEMPT:
          subject = "Action needed: Update your payment method";
          emailData = {
            userName,
            planName: subscription.plan.name,
            attemptCount,
            message: "We've tried processing your payment multiple times without success. Please update your payment method to avoid service interruption.",
            tone: 'urgent',
            updatePaymentUrl: `${frontendUrl}/billing?action=update-payment`,
            showRetryInfo: true,
            retryMessage: "We'll make one final attempt in 5-7 days.",
            ctaText: 'Update Payment Method Now',
          };
          break;

        case PaymentFailureStage.FINAL_ATTEMPT:
          subject = "Final attempt: Update payment to keep your subscription";
          emailData = {
            userName,
            planName: subscription.plan.name,
            attemptCount,
            message: "This is our final attempt to process your payment. Please update your payment method immediately to maintain your subscription.",
            tone: 'final',
            updatePaymentUrl: `${frontendUrl}/billing?action=update-payment`,
            showRetryInfo: false,
            gracePeriodDays: 14,
            ctaText: 'Update Payment Method',
          };
          break;

        case PaymentFailureStage.GRACE_PERIOD_WARNING:
          const daysLeft = subscription.gracePeriodEndsAt
            ? Math.ceil((subscription.gracePeriodEndsAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
            : 7;
          subject = `${daysLeft} days left: Update payment to keep full access`;
          emailData = {
            userName,
            planName: subscription.plan.name,
            message: `Your payment method needs attention. You have ${daysLeft} days to update it before we need to downgrade your account to the free plan.`,
            tone: 'urgent',
            updatePaymentUrl: `${frontendUrl}/billing?action=update-payment`,
            daysLeft,
            showGracePeriodWarning: true,
            ctaText: 'Update Payment Method',
          };
          break;

        case PaymentFailureStage.FINAL_DOWNGRADE:
          subject = "Your account has been downgraded to the free plan";
          emailData = {
            userName,
            oldPlanName: subscription.plan.name,
            newPlanName: 'Free',
            message: "We had to downgrade your account to the free plan because we couldn't process your payment. Don't worry - you can restore full access anytime by updating your payment method.",
            tone: 'empathetic',
            updatePaymentUrl: `${frontendUrl}/billing?action=update-payment`,
            showRestoreInfo: true,
            ctaText: 'Restore Full Access',
          };
          break;
      }

      // Queue payment failure email (can be enabled when custom templates are ready)
      // For now, Stripe handles email notifications automatically
      // Uncomment below when ready to send custom emails:
      /*
      await this.emailNotificationQueue.sendPaymentFailure({
        to: userEmail,
        subject,
        ...emailData,
      }, 7);
      this.logger.log(`Queued ${stage} payment failure email to ${userEmail}`);
      */

      this.logger.log(`[Email handled by Stripe] Would queue ${stage} email to ${userEmail}`);
      this.logger.log(`Subject: ${subject}`);

      // Create in-app notification
      try {
        const business = await this.businessRepository.findOne({
          where: { ownerId: subscription.userId },
        });

        if (business) {
          const notificationTitle = this.getNotificationTitle(stage, attemptCount);
          const notificationMessage = this.getNotificationMessage(stage, attemptCount);

          // Queue in-app notification instead of creating directly
          await this.inAppNotificationQueue.createNotification({
            businessId: business.id,
            userId: subscription.userId,
            type: NotificationType.PAYMENT_FAILURE,
            title: notificationTitle,
            message: notificationMessage,
            data: {
              attemptCount,
              link: '/dashboard/billing',
            },
          }, 7);

          this.logger.log(`Queued in-app notification for user ${subscription.userId}`);
        } else {
          this.logger.warn(`No business found for user ${subscription.userId}, skipping in-app notification`);
        }
      } catch (notificationError) {
        this.logger.error(`Failed to create in-app notification: ${notificationError.message}`, notificationError.stack);
      }

    } catch (error) {
      this.logger.error(`Failed to send payment failure notification: ${error.message}`, error.stack);
    }
  }

  /**
   * Send card expiring notification
   */
  async sendCardExpiringNotification(
    userEmail: string,
    userName: string,
    cardLast4: string,
    expiryMonth: number,
    expiryYear: number,
  ): Promise<void> {
    try {
      const frontendUrl = this.configService.get<string>('FRONTEND_URL') || 'http://localhost:3000';
      const subject = 'Your payment card is about to expire';

      const emailData = {
        userName,
        cardLast4,
        expiryMonth: expiryMonth.toString().padStart(2, '0'),
        expiryYear,
        message: `Your card ending in ${cardLast4} will expire soon. Please update your payment method to avoid interruption.`,
        updatePaymentUrl: `${frontendUrl}/billing?action=update-payment`,
      };

      // Queue card expiring email (can be enabled when custom templates are ready)
      /*
      await this.emailNotificationQueue.sendCardExpiring({
        to: userEmail,
        subject,
        ...emailData,
      }, 5);
      this.logger.log(`Queued card expiring email to ${userEmail}`);
      */

      this.logger.log(`[Email handled by Stripe] Would queue card expiring email to ${userEmail}`);

    } catch (error) {
      this.logger.error(`Failed to send card expiring notification: ${error.message}`, error.stack);
    }
  }

  /**
   * Send payment successful notification after recovery
   */
  async sendPaymentRecoveredNotification(
    userEmail: string,
    userName: string,
    planName: string,
  ): Promise<void> {
    try {
      const subject = 'Payment successful - your subscription is active!';

      const emailData = {
        userName,
        planName,
        message: "Great news! We successfully processed your payment and your subscription is now active.",
        tone: 'positive',
      };

      // Queue payment recovered email (can be enabled when custom templates are ready)
      /*
      await this.emailNotificationQueue.sendPaymentRecovered({
        to: userEmail,
        subject,
        ...emailData,
      }, 6);
      this.logger.log(`Queued payment recovered email to ${userEmail}`);
      */

      this.logger.log(`[Email handled by Stripe] Would queue payment recovered email to ${userEmail}`);

    } catch (error) {
      this.logger.error(`Failed to send payment recovered notification: ${error.message}`, error.stack);
    }
  }

  /**
   * Determine the stage based on failure count and context
   */
  determinePaymentFailureStage(
    failureCount: number,
    isGracePeriod: boolean,
    gracePeriodEndsAt?: Date,
  ): PaymentFailureStage {
    if (isGracePeriod && gracePeriodEndsAt) {
      const daysLeft = Math.ceil((gracePeriodEndsAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
      if (daysLeft <= 3) {
        return PaymentFailureStage.GRACE_PERIOD_WARNING;
      }
    }

    switch (failureCount) {
      case 1:
        return PaymentFailureStage.FIRST_ATTEMPT;
      case 2:
        return PaymentFailureStage.SECOND_ATTEMPT;
      case 3:
        return PaymentFailureStage.THIRD_ATTEMPT;
      case 4:
      default:
        return PaymentFailureStage.FINAL_ATTEMPT;
    }
  }

  /**
   * Get notification title based on stage
   */
  private getNotificationTitle(stage: PaymentFailureStage, attemptCount: number): string {
    switch (stage) {
      case PaymentFailureStage.FIRST_ATTEMPT:
        return "Payment Failed";
      case PaymentFailureStage.SECOND_ATTEMPT:
        return "Payment Retry Unsuccessful";
      case PaymentFailureStage.THIRD_ATTEMPT:
        return "Action Needed: Update Payment";
      case PaymentFailureStage.FINAL_ATTEMPT:
        return "Final Attempt: Update Payment";
      case PaymentFailureStage.GRACE_PERIOD_WARNING:
        return "Grace Period: Update Payment";
      case PaymentFailureStage.FINAL_DOWNGRADE:
        return "Account Downgraded";
      default:
        return "Payment Issue";
    }
  }

  /**
   * Get notification message based on stage
   */
  private getNotificationMessage(stage: PaymentFailureStage, attemptCount: number): string {
    switch (stage) {
      case PaymentFailureStage.FIRST_ATTEMPT:
        return "We couldn't process your payment. Please update your payment method.";
      case PaymentFailureStage.SECOND_ATTEMPT:
        return "Payment retry unsuccessful. Please update your payment method to avoid service interruption.";
      case PaymentFailureStage.THIRD_ATTEMPT:
        return "Multiple payment attempts failed. Please update your payment method immediately.";
      case PaymentFailureStage.FINAL_ATTEMPT:
        return "This is our final attempt. Please update your payment method now to avoid service suspension.";
      case PaymentFailureStage.GRACE_PERIOD_WARNING:
        return "Your payment method needs attention. Update it to keep full access to your subscription.";
      case PaymentFailureStage.FINAL_DOWNGRADE:
        return "Your account has been downgraded to the free plan. Update your payment method to restore full access.";
      default:
        return "There's an issue with your payment. Please check your billing settings.";
    }
  }
}
