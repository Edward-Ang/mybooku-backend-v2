import { Injectable, Logger } from '@nestjs/common';
import { EmailTemplateService } from '../common/services/email-template.service';
import { GmailEmailService } from '../common/services/gmail-email.service';
import { UsersService } from '../users/users.service';
import { UserSubscription } from './entities/user-subscription.entity';
import { SubscriptionPlan } from './entities/subscription-plan.entity';
import { EMAIL_TEMPLATE_TYPES } from '../common/interfaces/email-template.interface';

export interface BillingEmailContext {
  userId: string;
  userName: string;
  userEmail: string;
  subscription: UserSubscription;
  plan: SubscriptionPlan;
}

@Injectable()
export class BillingEmailService {
  private readonly logger = new Logger(BillingEmailService.name);
  private readonly frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';

  constructor(
    private readonly emailTemplateService: EmailTemplateService,
    private readonly gmailEmailService: GmailEmailService,
    private readonly usersService: UsersService,
  ) {}

  /**
   * Send subscription expiration reminder email
   */
  async sendExpirationReminderEmail(
    context: BillingEmailContext,
  ): Promise<void> {
    try {
      const daysUntilExpiration = this.calculateDaysUntilExpiration(
        context.subscription.expiresAt || null,
      );

      const expirationDate = context.subscription.expiresAt
        ? new Date(context.subscription.expiresAt).toLocaleDateString('en-US', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          })
        : 'Unknown';

      const templateData = {
        userName: context.userName,
        planName: context.plan.name,
        daysUntilExpiration,
        expirationDate,
        renewUrl: `${this.frontendUrl}/settings/subscription`,
        year: new Date().getFullYear(),
      };

      const htmlContent = await this.emailTemplateService.renderTemplate(
        EMAIL_TEMPLATE_TYPES.SUBSCRIPTION_EXPIRING,
        templateData,
      );

      await this.gmailEmailService.sendTransactionalEmail({
        to: {
          email: context.userEmail,
          name: context.userName,
        },
        subject: `Your ${context.plan.name} subscription expires in ${daysUntilExpiration} days`,
        html: htmlContent,
      });

      this.logger.log(
        `Expiration reminder email sent to user ${context.userId}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to send expiration reminder email to user ${context.userId}:`,
        error,
      );
      // Don't throw - email failures shouldn't break the cron job
    }
  }

  /**
   * Send subscription expired notification
   */
  async sendSubscriptionExpiredEmail(
    context: BillingEmailContext,
  ): Promise<void> {
    try {
      const templateData = {
        userName: context.userName,
        planName: context.plan.name,
        renewUrl: `${this.frontendUrl}/settings/subscription`,
        year: new Date().getFullYear(),
      };

      const htmlContent = await this.emailTemplateService.renderTemplate(
        EMAIL_TEMPLATE_TYPES.SUBSCRIPTION_EXPIRED,
        templateData,
      );

      await this.gmailEmailService.sendTransactionalEmail({
        to: {
          email: context.userEmail,
          name: context.userName,
        },
        subject: `Your ${context.plan.name} subscription has expired`,
        html: htmlContent,
      });

      this.logger.log(
        `Subscription expired email sent to user ${context.userId}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to send subscription expired email to user ${context.userId}:`,
        error,
      );
    }
  }

  /**
   * Send payment failed notification
   */
  async sendPaymentFailedEmail(
    context: BillingEmailContext,
  ): Promise<void> {
    try {
      const templateData = {
        userName: context.userName,
        planName: context.plan.name,
        billingUrl: `${this.frontendUrl}/settings/billing`,
        year: new Date().getFullYear(),
      };

      const htmlContent = await this.emailTemplateService.renderTemplate(
        EMAIL_TEMPLATE_TYPES.PAYMENT_FAILED,
        templateData,
      );

      await this.gmailEmailService.sendTransactionalEmail({
        to: {
          email: context.userEmail,
          name: context.userName,
        },
        subject: `Payment failed for your ${context.plan.name} subscription`,
        html: htmlContent,
      });

      this.logger.log(`Payment failed email sent to user ${context.userId}`);
    } catch (error) {
      this.logger.error(
        `Failed to send payment failed email to user ${context.userId}:`,
        error,
      );
    }
  }

  /**
   * Send payment success notification
   */
  async sendPaymentSuccessEmail(
    context: BillingEmailContext,
    amount: number,
  ): Promise<void> {
    try {
      const nextBillingDate = context.subscription.expiresAt
        ? new Date(context.subscription.expiresAt).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          })
        : 'N/A';

      const templateData = {
        userName: context.userName,
        planName: context.plan.name,
        amount: (amount / 100).toFixed(2),
        nextBillingDate,
        subscriptionUrl: `${this.frontendUrl}/settings/subscription`,
        year: new Date().getFullYear(),
      };

      const htmlContent = await this.emailTemplateService.renderTemplate(
        EMAIL_TEMPLATE_TYPES.PAYMENT_SUCCESS,
        templateData,
      );

      await this.gmailEmailService.sendTransactionalEmail({
        to: {
          email: context.userEmail,
          name: context.userName,
        },
        subject: `Payment received for your ${context.plan.name} subscription`,
        html: htmlContent,
      });

      this.logger.log(`Payment success email sent to user ${context.userId}`);
    } catch (error) {
      this.logger.error(
        `Failed to send payment success email to user ${context.userId}:`,
        error,
      );
    }
  }

  /**
   * Send subscription upgraded notification
   */
  async sendSubscriptionUpgradedEmail(
    context: BillingEmailContext,
    oldPlanName: string,
  ): Promise<void> {
    try {
      const templateData = {
        userName: context.userName,
        oldPlanName,
        newPlanName: context.plan.name,
        featuresUrl: `${this.frontendUrl}/settings/subscription`,
        year: new Date().getFullYear(),
      };

      const htmlContent = await this.emailTemplateService.renderTemplate(
        EMAIL_TEMPLATE_TYPES.SUBSCRIPTION_UPGRADED,
        templateData,
      );

      await this.gmailEmailService.sendTransactionalEmail({
        to: {
          email: context.userEmail,
          name: context.userName,
        },
        subject: `Subscription upgraded to ${context.plan.name}`,
        html: htmlContent,
      });

      this.logger.log(
        `Subscription upgraded email sent to user ${context.userId}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to send subscription upgraded email to user ${context.userId}:`,
        error,
      );
    }
  }

  /**
   * Send subscription cancelled notification
   */
  async sendSubscriptionCancelledEmail(
    context: BillingEmailContext,
  ): Promise<void> {
    try {
      const templateData = {
        userName: context.userName,
        planName: context.plan.name,
        reactivateUrl: `${this.frontendUrl}/settings/subscription`,
        year: new Date().getFullYear(),
      };

      const htmlContent = await this.emailTemplateService.renderTemplate(
        EMAIL_TEMPLATE_TYPES.SUBSCRIPTION_CANCELLED,
        templateData,
      );

      await this.gmailEmailService.sendTransactionalEmail({
        to: {
          email: context.userEmail,
          name: context.userName,
        },
        subject: `Your ${context.plan.name} subscription has been cancelled`,
        html: htmlContent,
      });

      this.logger.log(
        `Subscription cancelled email sent to user ${context.userId}`,
      );
    } catch (error) {
      this.logger.error(
        `Failed to send subscription cancelled email to user ${context.userId}:`,
        error,
      );
    }
  }

  // Helper Methods

  private calculateDaysUntilExpiration(expiresAt: Date | null): number {
    if (!expiresAt) return 0;
    const now = new Date();
    const expiration = new Date(expiresAt);
    const diffTime = expiration.getTime() - now.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  }
}