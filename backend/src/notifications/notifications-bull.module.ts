import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { EMAIL_NOTIFICATION_QUEUE } from '../bull/queues/email-notification.queue';
import { IN_APP_NOTIFICATION_QUEUE } from '../bull/queues/in-app-notification.queue';
import { EmailNotificationQueue } from '../bull/queues/email-notification.queue';
import { InAppNotificationQueue } from '../bull/queues/in-app-notification.queue';
import { EmailNotificationProcessor } from '../bull/processors/email-notification.processor';
import { InAppNotificationProcessor } from '../bull/processors/in-app-notification.processor';

/**
 * BullMQ module for notification queues and processors.
 * Note: Processors are NOT included here because they need services from NotificationsModule.
 * They will be registered as providers in the parent NotificationsModule.
 */
@Module({
  imports: [
    BullModule.registerQueue(
      {
        name: EMAIL_NOTIFICATION_QUEUE,
      },
      {
        name: IN_APP_NOTIFICATION_QUEUE,
      },
    ),
  ],
  providers: [
    EmailNotificationQueue,
    InAppNotificationQueue,
  ],
  exports: [EmailNotificationQueue, InAppNotificationQueue],
})
export class NotificationsBullModule {}
