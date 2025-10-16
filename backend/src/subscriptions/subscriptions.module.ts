import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SubscriptionsController } from './subscriptions.controller';
import { SubscriptionsService } from './subscriptions.service';
import { BillingCronService } from './billing-cron.service';
import { BillingEmailService } from './billing-email.service';
import { PaymentNotificationService } from './payment-notification.service';
import { SubscriptionPlan, UserSubscription, PlanLimit, UsageTracking, Invoice } from './entities';
import { FeatureGuard, LimitGuard, PlanGuard } from './guards';
import { UsageIncrementInterceptor } from './interceptors/usage-increment.interceptor';
import { Business } from '../business/entities/business.entity';
import { Service } from '../services/entities/service.entity';
import { SubAccount } from '../sub-accounts/entities/sub-account.entity';
import { Booking } from '../bookings/entities/booking.entity';
import { StripeModule } from '../stripe/stripe.module';
import { UsersModule } from '../users/users.module';
import { CommonServicesModule } from '../common/services/common-services.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { NotificationsBullModule } from '../notifications/notifications-bull.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SubscriptionPlan,
      UserSubscription,
      PlanLimit,
      UsageTracking,
      Invoice,
      Business,
      Service,
      SubAccount,
      Booking,
    ]),
    forwardRef(() => StripeModule),
    UsersModule,
    CommonServicesModule,
    NotificationsModule,
    NotificationsBullModule, // Import to access email and in-app notification queues
  ],
  controllers: [SubscriptionsController],
  providers: [
    SubscriptionsService,
    BillingCronService,
    BillingEmailService,
    PaymentNotificationService,
    FeatureGuard,
    LimitGuard,
    PlanGuard,
    UsageIncrementInterceptor,
  ],
  exports: [
    SubscriptionsService,
    PaymentNotificationService,
    FeatureGuard,
    LimitGuard,
    PlanGuard,
    UsageIncrementInterceptor,
  ],
})
export class SubscriptionsModule {}
