import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InAppNotification, UserNotificationPreferences } from './entities';
import {
  InAppNotificationService,
  BookingNotificationService,
  NotificationCleanupService,
} from './';
import { BookingEmailService } from './booking-email.service';
import { InAppNotificationController } from './in-app-notification.controller';
import { EmailController } from './email.controller';
import { BusinessModule } from '../business/business.module';
import { ServicesModule } from '../services/services.module';
import { UsersModule } from '../users/users.module';
import { CommonModule } from '../common/common.module';
import { CommonServicesModule } from '../common/services/common-services.module';
import { NotificationsBullModule } from './notifications-bull.module';
import { EmailNotificationProcessor } from '../bull/processors/email-notification.processor';
import { InAppNotificationProcessor } from '../bull/processors/in-app-notification.processor';

@Module({
  imports: [
    TypeOrmModule.forFeature([InAppNotification, UserNotificationPreferences]),
    BusinessModule,
    ServicesModule,
    UsersModule,
    CommonModule,
    CommonServicesModule,
    NotificationsBullModule,
  ],
  controllers: [InAppNotificationController, EmailController],
  providers: [
    InAppNotificationService,
    BookingNotificationService,
    NotificationCleanupService,
    BookingEmailService,
    // BullMQ processors - registered here so they can access services
    EmailNotificationProcessor,
    InAppNotificationProcessor,
  ],
  exports: [
    InAppNotificationService,
    BookingNotificationService,
    NotificationCleanupService,
    BookingEmailService,
    TypeOrmModule,
  ],
})
export class NotificationsModule {}
