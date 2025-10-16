import { Module, MiddlewareConsumer, RequestMethod } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookingsService } from './bookings.service';
import { BookingsController } from './bookings.controller';
import { PublicBookingsController } from './public-bookings.controller';
import { WebhookController } from './webhook.controller';

import { NotificationSchedulerService } from './notification-scheduler.service';
import { Booking } from './entities/booking.entity';
import { InAppNotification } from '../notifications/entities/in-app-notification.entity';
import { BusinessModule } from 'src/business/business.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { TimeZoneValidationMiddleware } from '../common/middleware/timezone-validation.middleware';
import { CommonServicesModule } from '../common/services/common-services.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
import { BookingsBullModule } from './bookings-bull.module';
import { BookingProcessor } from '../bull/processors/booking.processor';

@Module({
  imports: [
    TypeOrmModule.forFeature([Booking, InAppNotification]),
    BusinessModule,
    NotificationsModule,
    CommonServicesModule,
    SubscriptionsModule,
    BookingsBullModule,
  ],
  controllers: [BookingsController, PublicBookingsController, WebhookController],
  providers: [
    BookingsService,
    NotificationSchedulerService,
    TimeZoneValidationMiddleware,
    // BullMQ processor - registered here so it can access services
    BookingProcessor,
  ],
  exports: [BookingsService],
})
export class BookingsModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(TimeZoneValidationMiddleware)
      .forRoutes(
        { path: 'business/*/book', method: RequestMethod.POST },
        { path: 'public/business/*/book', method: RequestMethod.POST },
        { path: 'business/*/bookings/future', method: RequestMethod.GET },
        { path: 'business/*/bookings/past', method: RequestMethod.GET },
      );
  }
}
